import { describe, expect, it } from "vitest";
// @ts-expect-error JS のモジュール(Worker と共有)
import { checkComment, normalize, safeEqual } from "../workers/comments/rules.js";

const ok = { thread: "yubari-mine", name: "", body: "小学生のころ、この炭鉱の近くに住んでいました。", elapsed: 8000, website: "" };

describe("コメントの入力チェック", () => {
  it("普通の書き込みは通り、名前がなければ「名無し」", () => {
    const r = checkComment(ok);
    expect(r).toEqual({ ok: true, name: "名無し", body: ok.body });
  });

  it("機械の送信(見えない欄・速すぎ)を落とす", () => {
    expect(checkComment({ ...ok, website: "x" }).ok).toBe(false);
    expect(checkComment({ ...ok, elapsed: 500 }).ok).toBe(false);
    expect(checkComment({ ...ok, elapsed: "abc" }).ok).toBe(false);
  });

  it("スレッド名は決まった形だけ", () => {
    expect(checkComment({ ...ok, thread: "board" }).ok).toBe(true);
    expect(checkComment({ ...ok, thread: "../admin" }).ok).toBe(false);
    expect(checkComment({ ...ok, thread: "<script>" }).ok).toBe(false);
  });

  it("リンク・連絡先を落とす。全角で書いても同じ", () => {
    for (const body of [
      "ここ見て https://example.com",
      "ｈｔｔｐｓ：／／ｅｘａｍｐｌｅ．ｃｏｍ",
      "www.example.jp に詳しく",
      "連絡は taro@example.com まで",
      "電話 090-1234-5678 です",
      "LINE ID おしえます",
      '<a href="x">here</a>',
    ]) {
      expect(checkComment({ ...ok, body }).ok, body).toBe(false);
    }
  });

  it("年号の数字は電話番号と見なさない", () => {
    expect(checkComment({ ...ok, body: "1971年11月1日に閉山したと聞きました" }).ok).toBe(true);
  });

  it("悪口を、空白や記号をはさんでも落とす", () => {
    expect(checkComment({ ...ok, body: "管理人 死 ね" }).ok).toBe(false);
    expect(checkComment({ ...ok, body: "少しね、さびしい" }).ok).toBe(true);
  });

  it("長さ・繰り返し・日本語でない長文", () => {
    expect(checkComment({ ...ok, body: "あ" }).ok).toBe(false);
    expect(checkComment({ ...ok, body: "あ".repeat(401) }).ok).toBe(false);
    expect(checkComment({ ...ok, body: "wwwwwwwwwwwwwww" }).ok).toBe(false);
    expect(checkComment({ ...ok, body: "Buy cheap watches now best price for you" }).ok).toBe(false);
    expect(checkComment({ ...ok, name: "あ".repeat(21) }).ok).toBe(false);
  });

  it("見えない文字と向きの切り替えを消す", () => {
    expect(normalize("a‮b​c\u0000")).toBe("abc");
    expect(normalize("a\n\n\n\nb")).toBe("a\n\nb");
  });

  it("合言葉の比べ方", () => {
    expect(safeEqual("abc", "abc")).toBe(true);
    expect(safeEqual("abc", "abd")).toBe(false);
    expect(safeEqual("abc", "abcd")).toBe(false);
  });
});
