/**
 * 「年だけ」「年と月だけ」もある日付(部分日付)を扱う。
 * 形式は "YYYY" / "YYYY-MM" / "YYYY-MM-DD" の文字列。古い記録は日付まで分からないことが多いため。
 */
export const PARTIAL_DATE_PATTERN = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/;

export interface DateParts {
  year: number;
  month?: number;
  day?: number;
}

export function parsePartialDate(value: string): DateParts | null {
  const m = PARTIAL_DATE_PATTERN.exec(value);
  if (!m) return null;
  const year = Number(m[1]);
  const month = m[2] === undefined ? undefined : Number(m[2]);
  const day = m[3] === undefined ? undefined : Number(m[3]);
  if (month !== undefined && (month < 1 || month > 12)) return null;
  if (day !== undefined) {
    const last = new Date(Date.UTC(year, month!, 0)).getUTCDate();
    if (day < 1 || day > last) return null;
  }
  return { year, month, day };
}

export function isValidPartialDate(value: string): boolean {
  return parsePartialDate(value) !== null;
}

export function yearOf(value: string | null | undefined): number | null {
  if (!value) return null;
  return parsePartialDate(value)?.year ?? null;
}

/** "1987-02-02" → "1987年2月2日"、"1929" → "1929年" */
export function formatJa(value: string): string {
  const p = parsePartialDate(value);
  if (!p) return value;
  let s = `${p.year}年`;
  if (p.month !== undefined) s += `${p.month}月`;
  if (p.day !== undefined) s += `${p.day}日`;
  return s;
}

/** 並べ替え用のキー。分からない月日は先頭扱い("1929" は "1929-01-01" より前)。 */
export function sortKey(value: string): string {
  const p = parsePartialDate(value);
  if (!p) return value;
  const mm = p.month === undefined ? "00" : String(p.month).padStart(2, "0");
  const dd = p.day === undefined ? "00" : String(p.day).padStart(2, "0");
  return `${String(p.year).padStart(4, "0")}-${mm}-${dd}`;
}

export function compareDates(a: string, b: string): number {
  const ka = sortKey(a);
  const kb = sortKey(b);
  return ka < kb ? -1 : ka > kb ? 1 : 0;
}

/** 存在した年数(年単位のおおよそ)。どちらかが不明なら null。 */
export function spanYears(opened: string | null, closed: string | null): number | null {
  const a = yearOf(opened);
  const b = yearOf(closed);
  if (a === null || b === null || b < a) return null;
  return b - a;
}

export function decadeOf(year: number): number {
  return Math.floor(year / 10) * 10;
}

/** "2026-11-28" 形式(閲覧日)かどうか */
export function isIsoDay(value: string): boolean {
  const p = parsePartialDate(value);
  return p !== null && p.day !== undefined;
}
