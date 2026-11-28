/**
 * ウィキペディアの「北海道◯学校の廃校一覧」の本文(ウィキテキスト)を読む。
 * 見出しが市町村、箇条書きの1行が1校。括弧の中が閉校年と統合先。
 */
import { plain } from "./wikitext";

export interface ListedSchool {
  name: string;
  municipality: string;
  closed: string;
  /** 統合先(読み取れたときだけ) */
  mergedInto: string | null;
}

/** 行の最後の括弧の中身(入れ子の括弧に対応) */
function lastParen(text: string): { before: string; inside: string } | null {
  const t = text.trim();
  if (!/[)）]$/.test(t)) return null;
  let depth = 0;
  for (let i = t.length - 1; i >= 0; i--) {
    if (t[i] === ")" || t[i] === "）") depth++;
    else if (t[i] === "(" || t[i] === "（") {
      depth--;
      if (depth === 0) return { before: t.slice(0, i).trim(), inside: t.slice(i + 1, -1) };
    }
  }
  return null;
}

export function parseSchoolList(wikitext: string): ListedSchool[] {
  const out: ListedSchool[] = [];
  let municipality: string | null = null;
  let previous: { closed: string; mergedInto: string | null } | null = null;
  const body = wikitext.replace(/<ref[^>/]*\/>/g, "").replace(/<ref[\s\S]*?<\/ref>/g, "").replace(/<!--[\s\S]*?-->/g, "");

  for (const line of body.split("\n")) {
    const heading = /^(={2,5})\s*(.*?)\s*\1\s*$/.exec(line);
    if (heading) {
      const title = plain(heading[2]).replace(/[(（].*$/, "").trim();
      const m = /^(?:.*郡)?([^郡\s]+?[市町村])$/.exec(title);
      municipality = m ? m[1] : null;
      previous = null;
      continue;
    }
    if (!line.startsWith("*")) {
      // 郡の見出しの下の「; 当別町」や、「札幌市[[中央区]]」「[[函館市]]」のような区切りの行
      const label = plain(line.replace(/^[;:\s]+/, "")).replace(/\s/g, "");
      const sub = /^(?:[^郡]{1,6}郡)?([^郡。、、()()]{1,8}?[市町村])(?:[^区。]{1,4}区)?$/.exec(label);
      if (sub) {
        municipality = sub[1];
        previous = null;
      }
      continue;
    }
    if (!municipality) continue;
    const text = plain(line.replace(/^[*:#\s]+/, "")).normalize("NFC");
    const paren = lastParen(text);
    if (!paren || /休校/.test(paren.inside)) {
      previous = null;
      continue;
    }
    const name = paren.before.replace(/[(（][^)）]*[)）]$/, "").trim();
    if (!/(学校|分校|分教場|学園|学院)$/.test(name)) continue;

    let info: { closed: string; mergedInto: string | null } | null = null;
    // 募集停止の年などより、「閉校」の直前の年を優先する
    const year = /(19|20)\d{2}(?=年(?:\d{1,2}月(?:\d{1,2}日)?)?閉校)/.exec(paren.inside) ?? /(19|20)\d{2}(?=年)/.exec(paren.inside);
    if (year) {
      const merged = /([^、。年度に]{1,30}?(?:学校|小|中|高|校|学園))[へに](?:と)?統合/.exec(paren.inside.slice(year.index + 5));
      info = { closed: year[0], mergedInto: merged ? merged[1].replace(/^(?:\d{1,2}月)?(?:\d{1,2}日)?/, "").replace(/^.*(?:と共に|新設の|と)/, "") : null };
    } else if (/^同上/.test(paren.inside)) {
      info = previous;
    }
    previous = info;
    if (info) out.push({ name, municipality, ...info });
  }
  return out;
}
