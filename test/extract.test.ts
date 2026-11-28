import { describe, expect, it, vi } from "vitest";
import { buildSystemPrompt, extractPlace, htmlToText, quoteInText, ExtractionError, type LlmOutput, type ParseClient } from "@/lib/extract";

const HTML = `<!doctype html><html><head><title>架空の駅の記録 | テスト郷土史</title></head>
<body><nav>メニュー ホーム 一覧</nav><article><h1>架空の駅</h1>
<p>架空の駅は、テスト線の駅として1931年(昭和6年)10月10日に開業した。所在地は北海道夕張市本町である。</p>
<p>利用者の減少により、1987年(昭和62年)2月2日にテスト線の廃止とともに廃駅となった。駅舎は解体され、跡地は公園になっている。</p>
<p>地元では長く親しまれた駅であり、多くの写真が残されている。</p></article>
<footer>著作権表示</footer><script>var x = 1;</script></body></html>`;

function fakeClient(output: LlmOutput | null, stop_reason = "end_turn") {
  const parse = vi.fn().mockResolvedValue({ stop_reason, model: "claude-opus-5-5", parsed_output: output });
  return { client: { beta: { messages: { parse } } } as unknown as ParseClient, parse };
}

const goodOutput: LlmOutput = {
  isAboutLostPlace: true,
  place: {
    name: "架空の駅",
    aliases: [],
    category: "railway",
    region: "sorachi",
    municipality: "夕張市",
    address: "夕張市本町",
    coordinates: null,
    opened: "1931-10-10",
    closed: "1987-02-02",
    summary: "テスト線の駅。1987年に廃止された。",
    currentStatus: "跡地は公園。",
    timeline: [
      { date: "1931-10-10", label: "開業" },
      { date: "昭和の終わり", label: "日付の形でない出来事" },
    ],
  },
  evidence: [
    { field: "opened", quote: "1931年(昭和6年)10月10日に開業した" },
    { field: "closed", quote: "1990年に廃駅となった" },
  ],
  notes: [],
};

describe("本文の取り出し", () => {
  it("メニューやスクリプトを除いて本文を取り出す", () => {
    const page = htmlToText(HTML, "https://example.org/eki");
    expect(page.text).toContain("1931年(昭和6年)10月10日に開業した");
    expect(page.text).not.toContain("var x");
    expect(page.title).toContain("架空の駅");
  });

  it("抜粋が本文にあるかを空白の違いを無視して確かめる", () => {
    expect(quoteInText("跡地は 公園に なっている", "駅舎は解体され、跡地は公園になっている。")).toBe(true);
    expect(quoteInText("跡地は駐車場", "跡地は公園になっている")).toBe(false);
    expect(quoteInText("", "何か")).toBe(false);
  });
});

describe("LLM による構造化(API は呼ばずに偽のクライアントで確かめる)", () => {
  const page = htmlToText(HTML, "https://example.org/eki");

  it("結果を候補の形にし、根拠の抜粋を本文と照らし合わせる", async () => {
    const { client, parse } = fakeClient(goodOutput);
    const r = await extractPlace(page, "https://example.org/eki", { client, model: "claude-opus-5-5" });
    expect(r.extracted?.name).toBe("架空の駅");
    expect(r.evidence).toEqual([
      { field: "opened", quote: "1931年(昭和6年)10月10日に開業した", verified: true },
      { field: "closed", quote: "1990年に廃駅となった", verified: false },
    ]);
    // 日付の形でない出来事は外し、そのことをメモに残す
    expect(r.extracted?.timeline).toEqual([{ date: "1931-10-10", label: "開業" }]);
    expect(r.notes[0]).toContain("昭和の終わり");

    const req = parse.mock.calls[0][0];
    expect(req.model).toBe("claude-opus-5-5");
    expect(req.fallbacks).toBe("default");
    expect(req.messages[0].content).toContain("1931年(昭和6年)10月10日");
  });

  it("消えた場所の記事でなければ候補にしない", async () => {
    const { client } = fakeClient({ isAboutLostPlace: false, place: null, evidence: [], notes: ["観光案内のページ"] });
    const r = await extractPlace(page, "https://example.org/eki", { client });
    expect(r.extracted).toBeNull();
    expect(r.notes).toEqual(["観光案内のページ"]);
  });

  it("断られた・途中で切れた・読めなかったときはエラーにする", async () => {
    await expect(extractPlace(page, "u", { client: fakeClient(goodOutput, "refusal").client })).rejects.toThrow(ExtractionError);
    await expect(extractPlace(page, "u", { client: fakeClient(goodOutput, "max_tokens").client })).rejects.toThrow("上限");
    await expect(extractPlace(page, "u", { client: fakeClient(null).client })).rejects.toThrow("読み取れません");
  });

  it("長すぎる本文は黙って切り詰めず、エラーにする", async () => {
    const long = { ...page, text: "あ".repeat(120_001) };
    const { client, parse } = fakeClient(goodOutput);
    await expect(extractPlace(long, "u", { client })).rejects.toThrow("長すぎます");
    expect(parse).not.toHaveBeenCalled();
  });

  it("指示文には、本文にないことを書かない決まりが入っている", () => {
    expect(buildSystemPrompt()).toContain("本文に書かれていることだけを使う");
  });
});
