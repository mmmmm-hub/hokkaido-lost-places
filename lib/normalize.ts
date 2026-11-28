/**
 * 名前の表記ゆれをそろえて比べるための正規化。
 * 例:「旧 幸福駅」「幸福駅跡」「こうふく駅」「幸福駅(広尾線)」を近いものとして扱えるようにする。
 */

const VARIANT_CHARS: Array<[RegExp, string]> = [
  [/[礦砿]/g, "鉱"],
  [/ヶ/g, "ケ"],
  [/[髙]/g, "高"],
  [/[﨑崎]/g, "崎"],
];

function katakanaToHiragana(s: string): string {
  return s.replace(/[ァ-ヶ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60));
}

/** 比較用に正規化した名前(NFKC・空白除去・括弧の注記除去・カナ→かな・異体字) */
export function normalizeName(name: string): string {
  let s = name.normalize("NFKC").toLowerCase();
  s = s.replace(/[(（[［【].*?[)）\]］】]/g, "");
  s = s.replace(/[\s・･,、。.「」『』"'"']/g, "");
  for (const [re, to] of VARIANT_CHARS) s = s.replace(re, to);
  s = katakanaToHiragana(s);
  return s;
}

const PREFIXES = ["旧", "元"];
const SUFFIXES = ["跡地", "跡", "遺構", "廃駅", "駅", "停車場", "仮乗降場"];

/** 「旧」「跡」「駅」などを外した中心部分。駅名と地名の比較に使う。 */
export function coreName(name: string): string {
  let s = normalizeName(name);
  let changed = true;
  while (changed) {
    changed = false;
    for (const p of PREFIXES) {
      if (s.startsWith(p) && s.length > p.length + 1) {
        s = s.slice(p.length);
        changed = true;
      }
    }
    for (const suf of SUFFIXES) {
      if (s.endsWith(suf) && s.length > suf.length + 1) {
        s = s.slice(0, -suf.length);
        changed = true;
      }
    }
  }
  return s;
}

export type NameMatch = "exact" | "core" | "partial" | "none";

/** 2つの名前の一致の強さ。aliases を含めて最も強いものを返す。 */
export function compareNames(aNames: string[], bNames: string[]): NameMatch {
  let best: NameMatch = "none";
  const rank: Record<NameMatch, number> = { exact: 3, core: 2, partial: 1, none: 0 };
  for (const a of aNames) {
    for (const b of bNames) {
      let m: NameMatch = "none";
      const na = normalizeName(a);
      const nb = normalizeName(b);
      if (na && na === nb) m = "exact";
      else {
        const ca = coreName(a);
        const cb = coreName(b);
        if (ca && ca === cb) m = "core";
        else if (ca.length >= 2 && cb.length >= 2 && (ca.includes(cb) || cb.includes(ca))) m = "partial";
      }
      if (rank[m] > rank[best]) best = m;
    }
  }
  return best;
}

/** URL の重複判定用の正規化(https/http・末尾スラッシュ・#以降・utm_* を無視、日本語パスはデコードしてそろえる) */
export function normalizeUrl(url: string): string {
  try {
    const u = new URL(url);
    u.hash = "";
    for (const key of [...u.searchParams.keys()]) {
      if (key.startsWith("utm_")) u.searchParams.delete(key);
    }
    let path = decodeURIComponent(u.pathname);
    if (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1);
    const host = u.host.toLowerCase().replace(/^www\./, "");
    const query = u.searchParams.toString();
    return `${host}${path}${query ? `?${query}` : ""}`;
  } catch {
    return url.trim();
  }
}

/** 名前から id の候補を作る。日本語だけの名前は ASCII にならないので、呼び出し側で必ず確認する。 */
export function slugify(input: string): string {
  return input
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}
