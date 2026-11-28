// コメントと掲示板の Worker(Cloudflare Workers + D1)。
// 置き方は README.md。IP はそのまま保存せず、SALT を混ぜたハッシュだけを持つ。
import { LIMITS, REPORT_REASONS, THREAD_RE, checkComment, safeEqual } from "./rules.js";

const MAX_BODY_BYTES = 4096;

function cors(env, origin) {
  const allowed = String(env.ALLOWED_ORIGINS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!origin || !allowed.includes(origin)) return null;
  return {
    "access-control-allow-origin": origin,
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": "content-type",
    "access-control-max-age": "86400",
    vary: "origin",
  };
}

function json(data, status, headers) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "x-content-type-options": "nosniff",
      "cache-control": "no-store",
      ...headers,
    },
  });
}

async function hashIp(request, env) {
  const ip = request.headers.get("cf-connecting-ip") ?? "unknown";
  const day = new Date().toISOString().slice(0, 10);
  const data = new TextEncoder().encode(`${env.SALT}:${day}:${ip}`);
  const buf = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 32);
}

async function readJson(request) {
  if (!(request.headers.get("content-type") ?? "").startsWith("application/json")) return null;
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

async function list(env, thread, h) {
  const { results } = await env.DB.prepare(
    "SELECT id, name, body, created_at FROM comments WHERE thread = ? AND hidden = 0 ORDER BY id DESC LIMIT 100",
  )
    .bind(thread)
    .all();
  return json({ comments: results }, 200, { ...h, "cache-control": "public, max-age=30" });
}

async function post(request, env, h) {
  const input = await readJson(request);
  if (!input) return json({ error: "送れませんでした" }, 400, h);
  const checked = checkComment(input);
  if (!checked.ok) return json({ error: checked.reason }, 400, h);

  const ipHash = await hashIp(request, env);
  if (env.LIMITER) {
    const { success } = await env.LIMITER.limit({ key: ipHash });
    if (!success) return json({ error: "少し時間をおいてから送ってください" }, 429, h);
  }
  const today = await env.DB.prepare(
    "SELECT COUNT(*) AS n, SUM(body = ?) AS same FROM comments WHERE ip_hash = ? AND created_at > datetime('now', '-1 day')",
  )
    .bind(checked.body, ipHash)
    .first();
  if ((today?.n ?? 0) >= LIMITS.perDay) return json({ error: "今日はこれ以上書けません" }, 429, h);
  if ((today?.same ?? 0) > 0) return json({ error: "同じ内容はもう書かれています" }, 400, h);

  // MODERATION=pre なら、管理者が見るまで出さない
  const hidden = env.MODERATION === "pre" ? 1 : 0;
  await env.DB.prepare("INSERT INTO comments (thread, name, body, ip_hash, hidden) VALUES (?, ?, ?, ?, ?)")
    .bind(input.thread, checked.name, checked.body, ipHash, hidden)
    .run();
  return json({ ok: true, pending: hidden === 1 }, 201, h);
}

async function report(request, env, h) {
  const input = await readJson(request);
  const id = Number(input?.id);
  if (!Number.isInteger(id) || id <= 0 || !REPORT_REASONS.includes(input?.reason)) return json({ error: "送れませんでした" }, 400, h);
  const ipHash = await hashIp(request, env);
  if (env.LIMITER) {
    const { success } = await env.LIMITER.limit({ key: `r:${ipHash}` });
    if (!success) return json({ error: "少し時間をおいてから送ってください" }, 429, h);
  }
  // 同じ人の通報は1回だけ数える
  const added = await env.DB.prepare("INSERT OR IGNORE INTO reports (comment_id, ip_hash, reason) VALUES (?, ?, ?)")
    .bind(id, ipHash, input.reason)
    .run();
  if (added.meta?.changes) {
    await env.DB.prepare(
      "UPDATE comments SET hidden = 1 WHERE id = ? AND (SELECT COUNT(*) FROM reports WHERE comment_id = ?) >= ?",
    )
      .bind(id, id, LIMITS.hideAfterReports)
      .run();
  }
  return json({ ok: true }, 200, h);
}

/** 管理者だけ。Authorization: Bearer <ADMIN_TOKEN> */
async function admin(request, env, url) {
  const auth = request.headers.get("authorization") ?? "";
  if (!env.ADMIN_TOKEN || env.ADMIN_TOKEN.length < 24 || !safeEqual(auth, `Bearer ${env.ADMIN_TOKEN}`)) {
    return json({ error: "not found" }, 404);
  }
  if (request.method === "GET") {
    const { results } = await env.DB.prepare(
      `SELECT c.id, c.thread, c.name, c.body, c.hidden, c.created_at, COUNT(r.comment_id) AS reports
       FROM comments c LEFT JOIN reports r ON r.comment_id = c.id
       GROUP BY c.id HAVING c.hidden = 1 OR reports > 0 ORDER BY c.id DESC LIMIT 200`,
    ).all();
    return json({ comments: results }, 200);
  }
  const input = await readJson(request);
  const id = Number(input?.id);
  if (!Number.isInteger(id)) return json({ error: "bad id" }, 400);
  if (url.pathname === "/admin/hide") await env.DB.prepare("UPDATE comments SET hidden = 1 WHERE id = ?").bind(id).run();
  else if (url.pathname === "/admin/show") {
    await env.DB.prepare("UPDATE comments SET hidden = 0 WHERE id = ?").bind(id).run();
    await env.DB.prepare("DELETE FROM reports WHERE comment_id = ?").bind(id).run();
  } else if (url.pathname === "/admin/delete") await env.DB.prepare("DELETE FROM comments WHERE id = ?").bind(id).run();
  else return json({ error: "not found" }, 404);
  return json({ ok: true }, 200);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/admin/")) return admin(request, env, url);

    const h = cors(env, request.headers.get("origin"));
    // 決めたサイトから以外は受け付けない
    if (!h) return json({ error: "forbidden" }, 403);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: h });

    try {
      if (request.method === "GET" && url.pathname === "/comments") {
        const thread = url.searchParams.get("thread") ?? "";
        if (!THREAD_RE.test(thread)) return json({ error: "bad thread" }, 400, h);
        return await list(env, thread, h);
      }
      if (request.method === "POST" && url.pathname === "/comments") return await post(request, env, h);
      if (request.method === "POST" && url.pathname === "/report") return await report(request, env, h);
      return json({ error: "not found" }, 404, h);
    } catch {
      return json({ error: "うまくいきませんでした。時間をおいてお試しください" }, 500, h);
    }
  },
};
