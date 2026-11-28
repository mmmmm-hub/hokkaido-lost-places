import { describe, expect, it } from "vitest";
// @ts-expect-error JS のモジュール
import worker from "../workers/comments/worker.js";

const ORIGIN = "https://mmmmm-hub.github.io";

/** D1 の代わり。呼ばれた SQL を覚え、決めた値を返す */
function fakeDb(first: Record<string, unknown> = { n: 0, same: 0 }) {
  const calls: Array<{ sql: string; args: unknown[] }> = [];
  return {
    calls,
    prepare(sql: string) {
      const stmt = {
        args: [] as unknown[],
        bind(...a: unknown[]) {
          stmt.args = a;
          return stmt;
        },
        async all() {
          calls.push({ sql, args: stmt.args });
          return { results: [{ id: 1, name: "名無し", body: "<b>こんにちは</b>", created_at: "2026-11-28 10:00:00" }] };
        },
        async first() {
          calls.push({ sql, args: stmt.args });
          return first;
        },
        async run() {
          calls.push({ sql, args: stmt.args });
          return { meta: { changes: 1 } };
        },
      };
      return stmt;
    },
  };
}

const env = (db = fakeDb()) => ({ DB: db, ALLOWED_ORIGINS: ORIGIN, SALT: "salt", ADMIN_TOKEN: "x".repeat(32), MODERATION: "post" });
const post = (body: unknown, origin = ORIGIN) =>
  new Request("https://w.example/comments", {
    method: "POST",
    headers: { origin, "content-type": "application/json", "cf-connecting-ip": "203.0.113.5" },
    body: JSON.stringify(body),
  });
const good = { thread: "board", name: "", body: "昔ここに住んでいました。", elapsed: 9000, website: "" };

describe("コメントの Worker", () => {
  it("決めたサイト以外からは受け付けない", async () => {
    const res = await worker.fetch(post(good, "https://evil.example"), env());
    expect(res.status).toBe(403);
  });

  it("普通の書き込みは入り、IP はハッシュだけを保存する", async () => {
    const db = fakeDb();
    const res = await worker.fetch(post(good), env(db));
    expect(res.status).toBe(201);
    const insert = db.calls.find((c) => c.sql.startsWith("INSERT INTO comments"));
    expect(insert?.args.slice(0, 3)).toEqual(["board", "名無し", good.body]);
    expect(JSON.stringify(insert?.args)).not.toContain("203.0.113.5");
  });

  it("1日の上限と同じ本文をはじく", async () => {
    expect((await worker.fetch(post(good), env(fakeDb({ n: 10, same: 0 })))).status).toBe(429);
    expect((await worker.fetch(post(good), env(fakeDb({ n: 1, same: 1 })))).status).toBe(400);
  });

  it("リンク入りや大きすぎる本文は入れない", async () => {
    const db = fakeDb();
    expect((await worker.fetch(post({ ...good, body: "見て https://spam.example" }), env(db))).status).toBe(400);
    expect((await worker.fetch(post({ ...good, body: "あ".repeat(5000) }), env(db))).status).toBe(400);
    expect(db.calls.some((c) => c.sql.startsWith("INSERT"))).toBe(false);
  });

  it("一覧は JSON で返し、HTML として読ませない", async () => {
    const res = await worker.fetch(new Request("https://w.example/comments?thread=board", { headers: { origin: ORIGIN } }), env());
    expect(res.headers.get("content-type")).toContain("application/json");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect((await worker.fetch(new Request("https://w.example/comments?thread=../x", { headers: { origin: ORIGIN } }), env())).status).toBe(400);
  });

  it("管理の入口は、合言葉がないと見えない", async () => {
    const r1 = await worker.fetch(new Request("https://w.example/admin/list"), env());
    expect(r1.status).toBe(404);
    const r2 = await worker.fetch(new Request("https://w.example/admin/list", { headers: { authorization: "Bearer wrong" } }), env());
    expect(r2.status).toBe(404);
    const r3 = await worker.fetch(new Request("https://w.example/admin/list", { headers: { authorization: `Bearer ${"x".repeat(32)}` } }), env());
    expect(r3.status).toBe(200);
  });

  it("通報の理由は決まったものだけ", async () => {
    const req = (reason: string) =>
      new Request("https://w.example/report", {
        method: "POST",
        headers: { origin: ORIGIN, "content-type": "application/json" },
        body: JSON.stringify({ id: 1, reason }),
      });
    expect((await worker.fetch(req("宣伝"), env())).status).toBe(200);
    expect((await worker.fetch(req("<script>"), env())).status).toBe(400);
  });
});
