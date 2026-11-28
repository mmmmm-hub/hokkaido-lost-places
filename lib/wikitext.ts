/**
 * ウィキペディアの記事の情報欄(Infobox)から、日付などを読み取る。取り込み(scripts/harvest.ts)で使う。
 */

/** [[a|b]] → b、{{lang|..|x}} などの飾りを外して、読める文字だけにする */
export function plain(v: string): string {
  return v
    .replace(/<ref[^>]*\/>/g, "")
    .replace(/<ref[\s\S]*?<\/ref>/g, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<br\s*\/?>/g, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/\{\{[^{}]*\}\}/g, "")
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1")
    .replace(/'''?/g, "")
    .trim();
}

/** 先頭の Infobox の「| 名前 = 値」を取り出す(入れ子のテンプレートは1段まで考える) */
export function infobox(wikitext: string): Record<string, string> {
  const out: Record<string, string> = {};
  const start = wikitext.indexOf("{{");
  if (start < 0) return out;
  let depth = 0;
  let end = start;
  for (let i = start; i < wikitext.length - 1; i++) {
    if (wikitext.startsWith("{{", i)) {
      depth++;
      i++;
    } else if (wikitext.startsWith("}}", i)) {
      depth--;
      i++;
      if (depth === 0) {
        end = i;
        break;
      }
    }
  }
  const body = wikitext.slice(start + 2, end - 1);
  // 上の階層の「|」だけで区切る
  const parts: string[] = [];
  let buf = "";
  let d = 0;
  for (let i = 0; i < body.length; i++) {
    const two = body.slice(i, i + 2);
    if (two === "{{" || two === "[[") {
      d++;
      buf += two;
      i++;
    } else if (two === "}}" || two === "]]") {
      d--;
      buf += two;
      i++;
    } else if (body[i] === "|" && d === 0) {
      parts.push(buf);
      buf = "";
    } else buf += body[i];
  }
  parts.push(buf);
  for (const p of parts.slice(1)) {
    const eq = p.indexOf("=");
    if (eq > 0) out[p.slice(0, eq).trim()] = p.slice(eq + 1).trim();
  }
  return out;
}

/** 値の中の最初の日付を YYYY / YYYY-MM / YYYY-MM-DD にする */
export function firstDate(value: string | undefined): string | null {
  if (!value) return null;
  const t = value.match(/\{\{\s*(?:start date|開始日|Start date)[^|]*\|\s*(\d{4})\s*(?:\|\s*(\d{1,2})\s*)?(?:\|\s*(\d{1,2})\s*)?/i);
  const s = plain(value).normalize("NFKC");
  const m = t ?? s.match(/(\d{4})年(?:\s*[(（][^)）]*[)）])?\s*(?:(\d{1,2})月(?:\s*(\d{1,2})日)?)?/);
  if (!m) return null;
  const pad = (x: string) => x.padStart(2, "0");
  return [m[1], m[2] && pad(m[2]), m[2] && m[3] && pad(m[3])].filter(Boolean).join("-");
}

/** 名前に keys のどれかを含む項目の値で、日付が読めた最初のもの */
export function dateField(box: Record<string, string>, keys: string[]): string | null {
  for (const [k, v] of Object.entries(box)) {
    if (keys.some((key) => k.includes(key))) {
      const d = firstDate(v);
      if (d) return d;
    }
  }
  return null;
}

/** 本文の冒頭の「名前(よみ)」から、ひらがなの読みを取る */
export function kanaFromLead(text: string): string | null {
  const m = text.match(/[（(]([ぁ-んー・\s]{2,40})[、,）)]/);
  return m ? m[1].replace(/[\s・]/g, "") : null;
}
