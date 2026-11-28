// コメントの入力チェック。Worker と テスト(test/commentRules.test.ts)の両方から読む。
// ここで落とすのは「荒らし・宣伝・個人の特定」につながる書き込み。文の上手下手は見ない。

export const LIMITS = {
  bodyMin: 2,
  bodyMax: 400,
  nameMax: 20,
  /** フォームを開いてから送るまでの最短時間(機械的な連投よけ) */
  minFillMs: 3000,
  /** 同じ人(IPのハッシュ)が1日に書ける数 */
  perDay: 10,
  /** この数の通報が集まったら、管理者が見るまで隠す */
  hideAfterReports: 3,
};

/** コメントを付けられる場所。place の id か、全体の掲示板 "board" */
export const THREAD_RE = /^(board|[a-z0-9][a-z0-9-]{0,79})$/;

// 悪口・差別・脅しの言葉。地名や普通の文に出る語(「部落」「少しね」の「しね」など)は入れない
const NG_WORDS = [
  "死ね", "氏ね", "殺す", "ころす", "殺せ", "消えろ", "きえろ", "ガイジ", "がいじ", "池沼",
  "きちがい", "キチガイ", "基地外", "かたわ", "めくら", "つんぼ", "エタ非人", "穢多", "非人",
  "支那", "土人", "ニガー", "レイプ", "fuck", "shit", "nigger",
];

export function normalize(text) {
  return String(text ?? "")
    .normalize("NFKC")
    // 制御文字と、見えない文字(ゼロ幅・向きの切り替え)を消す
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f​-‏‪-‮⁠-⁤﻿]/g, "")
    .replace(/\r\n?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** 比べる用に、小文字にして空白と記号を抜く(「死 ね」「死_ね」も同じに見る) */
function squash(text) {
  return text.toLowerCase().replace(/[\s\p{P}\p{S}]/gu, "");
}

/**
 * 書き込みを調べる。問題がなければ { ok: true, name, body }、
 * だめなら { ok: false, reason }(reason は画面にそのまま出せる短い文)
 */
export function checkComment(input) {
  const body = normalize(input?.body);
  const name = normalize(input?.name).replace(/\n/g, " ").slice(0, 100) || "名無し";

  // 人には見えない欄(honeypot)に何か入っていたら機械
  if (normalize(input?.website)) return { ok: false, reason: "送れませんでした" };
  const elapsed = Number(input?.elapsed);
  if (!Number.isFinite(elapsed) || elapsed < LIMITS.minFillMs) return { ok: false, reason: "少し待ってから送ってください" };

  if (!THREAD_RE.test(String(input?.thread ?? ""))) return { ok: false, reason: "送れませんでした" };
  if (body.length < LIMITS.bodyMin) return { ok: false, reason: "本文が短すぎます" };
  if (body.length > LIMITS.bodyMax) return { ok: false, reason: `本文は${LIMITS.bodyMax}字までです` };
  if (name.length > LIMITS.nameMax) return { ok: false, reason: `名前は${LIMITS.nameMax}字までです` };

  const all = `${name}\n${body}`;
  // リンクは貼れない(宣伝と、危ないページへの誘導をふせぐ)
  if (/(https?:|ftp:|www\.|\b[a-z0-9-]+\.(com|net|org|jp|io|info|xyz|top|ru|cn|me|ly|be|gl)\b|<a\s|\[url)/i.test(all)) {
    return { ok: false, reason: "リンクは貼れません" };
  }
  // 連絡先は書けない(書いた人と、ほかの人を守るため)
  if (/[\w.+-]+@[\w-]+\.[\w.]+/.test(all)) return { ok: false, reason: "メールアドレスは書けません" };
  if (/(\d[\s-]?){10,11}/.test(all.replace(/[年月日]/g, " "))) return { ok: false, reason: "電話番号のような数字は書けません" };
  if (/(line|ライン|LINE)\s*(id|ID|ＩＤ)/i.test(all)) return { ok: false, reason: "連絡先は書けません" };

  const sq = squash(all);
  if (NG_WORDS.some((w) => sq.includes(squash(w)))) return { ok: false, reason: "使えない言葉が入っています" };
  // 同じ文字の繰り返し(「ああああああ」「wwwwww」)
  if (/(.)\1{9,}/u.test(body)) return { ok: false, reason: "同じ文字が続きすぎています" };
  // 日本語がほとんどない長文は、ほぼ海外の宣伝
  const jp = (body.match(/[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/gu) ?? []).length;
  if (body.length >= 20 && jp / body.length < 0.2) return { ok: false, reason: "日本語で書いてください" };

  return { ok: true, name, body };
}

/** 通報の理由。決まったものだけ受け付ける */
export const REPORT_REASONS = ["悪口・差別", "個人の情報", "宣伝", "うそ・誤り", "その他"];

/** 長さが違っても時間が変わらない比べ方(管理者の合言葉用) */
export function safeEqual(a, b) {
  const x = new TextEncoder().encode(String(a));
  const y = new TextEncoder().encode(String(b));
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}
