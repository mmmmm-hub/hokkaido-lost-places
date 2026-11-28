/**
 * 収集支援: ページの本文から、場所の項目を LLM(Claude)で取り出して登録候補にする。
 * 取り出した結果はそのまま公開しない。data/queue に入れ、人が確かめてから data/places に移す。
 */
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { Readability } from "@mozilla/readability";
import { parseHTML } from "linkedom";
import { z } from "zod";
import { CATEGORIES, CATEGORY_IDS } from "./categories";
import { isValidPartialDate } from "./dates";
import { REGIONS, REGION_IDS } from "./regions";
import type { Extracted } from "./schema";

export const PROMPT_VERSION = "1";
export const DEFAULT_MODEL = "claude-opus-5-5";
/** これより長い本文は送らない(黙って切り詰めず、エラーにして人に判断してもらう) */
export const MAX_TEXT_CHARS = 120_000;

/* ---------- 本文の取り出し ---------- */

export interface PageText {
  title: string;
  siteName: string | null;
  text: string;
}

export function htmlToText(html: string, url: string): PageText {
  const { document } = parseHTML(html);
  const titleFallback = document.querySelector("title")?.textContent?.trim() ?? url;
  let article: ReturnType<Readability<string>["parse"]> = null;
  try {
    // Readability は document を書き換えるので、取り出し専用に作り直したものを渡す
    article = new Readability(parseHTML(html).document as unknown as Document).parse();
  } catch {
    article = null;
  }
  let text = article?.textContent ?? "";
  if (!text.trim()) {
    for (const el of document.querySelectorAll("script, style, noscript, nav, header, footer")) el.remove();
    text = document.body?.textContent ?? "";
  }
  text = text
    .replace(/\r/g, "")
    .replace(/[ \t　]+/g, " ")
    .replace(/\n\s*\n+/g, "\n\n")
    .trim();
  return { title: article?.title?.trim() || titleFallback, siteName: article?.siteName ?? null, text };
}

export async function fetchPage(url: string, fetchImpl: typeof fetch = fetch): Promise<string> {
  const res = await fetchImpl(url, {
    headers: {
      // 連絡先などの個人情報は入れない
      "user-agent": "hokkaido-lost-places-collector/0.1 (+https://github.com/)",
      accept: "text/html,application/xhtml+xml",
    },
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`ページを取得できませんでした: HTTP ${res.status} ${url}`);
  const type = res.headers.get("content-type") ?? "";
  if (!type.includes("html")) throw new Error(`HTML ではありません(${type})。本文をテキストで保存して --text-file で渡してください`);
  return await res.text();
}

/* ---------- LLM による構造化 ---------- */

/** LLM に返してもらう形。Structured Outputs で形を固定する */
export const llmOutputSchema = z.object({
  isAboutLostPlace: z.boolean().describe("本文が、北海道で閉鎖・廃止・消滅した特定の場所について書いているか"),
  place: z
    .object({
      name: z.string().describe("場所の名前(本文の表記どおり)"),
      aliases: z.array(z.string()).describe("本文に出てくる別名・旧名"),
      category: z.enum(CATEGORY_IDS),
      region: z.enum(REGION_IDS).nullable().describe("総合振興局。本文や市町村名から判断できなければ null"),
      municipality: z.string().nullable().describe("現在の市町村名"),
      address: z.string().nullable(),
      coordinates: z.object({ lat: z.number(), lng: z.number() }).nullable().describe("本文に座標が書かれている場合だけ"),
      opened: z.string().nullable().describe("開設日。YYYY / YYYY-MM / YYYY-MM-DD(西暦)"),
      closed: z.string().nullable().describe("閉鎖日。YYYY / YYYY-MM / YYYY-MM-DD(西暦)"),
      summary: z.string().describe("どんな場所だったかを2〜3文で。本文の文をそのまま写さず、自分の言葉でまとめる"),
      currentStatus: z.string().nullable().describe("現在どうなっているか。本文になければ null"),
      timeline: z.array(z.object({ date: z.string(), label: z.string() })).describe("日付のある出来事。日付は西暦の YYYY / YYYY-MM / YYYY-MM-DD"),
    })
    .nullable(),
  evidence: z
    .array(z.object({ field: z.string(), quote: z.string() }))
    .describe("各項目の根拠になった本文の抜粋。本文からそのまま、60字以内で"),
  notes: z.array(z.string()).describe("本文の中の食い違いや、判断に迷った点"),
});
export type LlmOutput = z.infer<typeof llmOutputSchema>;

export function buildSystemPrompt(): string {
  const cats = CATEGORY_IDS.map((id) => `${id}=${CATEGORIES[id].label}`).join(", ");
  const regions = REGION_IDS.map((id) => `${id}=${REGIONS[id].label}`).join(", ");
  return [
    "あなたは、北海道から姿を消した場所(閉校した学校、廃駅・廃線、閉山した炭鉱、閉鎖・解体された施設、無人になった集落)のアーカイブを作る手伝いをしています。",
    "渡されたページの本文から、1つの場所についての事実を取り出してください。取り出した結果は人が確認してから公開します。",
    "",
    "決まりごと:",
    "- 本文に書かれていることだけを使う。本文にないことは、知っていても書かず null にする。推測で埋めない。",
    "- 日付は西暦に直す(昭和62年 → 1987)。日まで分からなければ YYYY-MM か YYYY にする。",
    "- 本文の中で年や日付が食い違っていたら、本文の主な記述を採り、食い違いを notes に書く。",
    "- 座標は本文に数値で書かれているときだけ入れる。",
    "- summary と currentStatus は本文の文をそのまま写さず、短く自分の言葉でまとめる。",
    "- evidence には、名前・開設・閉鎖・所在地・現在の状態の根拠になった本文の抜粋を、本文の文字どおりに入れる。",
    "- 本文が特定の消えた場所の話でなければ isAboutLostPlace を false にし、place を null にする。",
    "",
    `category の値: ${cats}`,
    `region の値(総合振興局): ${regions}`,
  ].join("\n");
}

/** テストで差し替えられるよう、使うメソッドだけの形にしておく */
export type ParseClient = Pick<Anthropic, "beta">;

export interface ExtractResult {
  extracted: Extracted | null;
  evidence: Array<{ field: string; quote: string; verified: boolean }>;
  notes: string[];
  model: string;
}

export class ExtractionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ExtractionError";
  }
}

/** 抜粋が本文に実在するか(空白の違いは無視) */
export function quoteInText(quote: string, text: string): boolean {
  const squash = (s: string) => s.normalize("NFKC").replace(/\s+/g, "");
  const q = squash(quote);
  return q.length > 0 && squash(text).includes(q);
}

export async function extractPlace(
  page: PageText,
  url: string,
  opts: { client?: ParseClient; model?: string } = {},
): Promise<ExtractResult> {
  if (page.text.length > MAX_TEXT_CHARS) {
    throw new ExtractionError(
      `本文が長すぎます(${page.text.length.toLocaleString()}字、上限 ${MAX_TEXT_CHARS.toLocaleString()}字)。場所ごとのページを指定するか、必要な部分だけをテキストに保存して --text-file で渡してください`,
    );
  }
  if (page.text.trim().length < 50) throw new ExtractionError("本文がほとんど取り出せませんでした。--text-file で本文を渡してください");

  const client = opts.client ?? new Anthropic();
  const model = opts.model ?? process.env.HLP_MODEL ?? DEFAULT_MODEL;

  const response = await client.beta.messages.parse({
    model,
    max_tokens: 16000,
    // 安全分類で断られたときは、サーバー側で自動的に別のモデルでやり直す
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "medium", format: betaZodOutputFormat(llmOutputSchema) },
    system: buildSystemPrompt(),
    messages: [
      {
        role: "user",
        content: `ページのURL: ${url}\nページのタイトル: ${page.title}\n\n<本文>\n${page.text}\n</本文>`,
      },
    ],
  });

  if (response.stop_reason === "refusal") throw new ExtractionError("モデルがこのページの処理を断りました。別の情報源を使ってください");
  if (response.stop_reason === "max_tokens") throw new ExtractionError("出力が上限で途中で切れました。本文を短くしてやり直してください");
  const out = response.parsed_output;
  if (!out) throw new ExtractionError("モデルの出力を読み取れませんでした");

  const notes = [...out.notes];
  let extracted: Extracted | null = null;
  if (out.isAboutLostPlace && out.place) {
    const p = out.place;
    const cleanDate = (field: string, v: string | null) => {
      if (v === null || v === "") return null;
      if (isValidPartialDate(v)) return v;
      notes.push(`${field} の「${v}」は日付の形ではないため空にしました`);
      return null;
    };
    extracted = {
      ...p,
      opened: cleanDate("opened", p.opened),
      closed: cleanDate("closed", p.closed),
      timeline: p.timeline.filter((e) => {
        if (isValidPartialDate(e.date)) return true;
        notes.push(`年表の「${e.date} ${e.label}」は日付の形ではないため外しました`);
        return false;
      }),
    };
  }

  return {
    extracted,
    evidence: out.evidence.map((e) => ({ ...e, verified: quoteInText(e.quote, page.text) })),
    notes,
    model: response.model ?? model,
  };
}
