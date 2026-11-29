/**
 * 画面に渡す軽い形と、表示用の文字列。ブラウザ側からも import してよい(fs を使わない)。
 */
import { CATEGORIES } from "./categories";
import { formatJa, spanYears } from "./dates";
import { REGIONS } from "./regions";
import type { DisputableField, Place } from "./schema";

/** 地図と一覧に渡す項目だけに絞ったもの(ページの重さを抑えるため) */
export interface PlaceSummary {
  id: string;
  name: string;
  kana?: string;
  aliases: string[];
  category: Place["category"];
  region: Place["region"];
  municipality: string;
  coordinates: Place["coordinates"];
  opened: string | null;
  closed: string | null;
  now: string;
  photo?: Place["photo"];
  tags: string[];
  hasDispute: boolean;
  auto?: boolean;
  /** 人気順に使う閲覧数(data/popularity.json)。ない場合は 0 */
  views?: number;
}

export function toSummary(p: Place): PlaceSummary {
  return {
    id: p.id,
    name: p.name,
    ...(p.kana ? { kana: p.kana } : {}),
    aliases: p.aliases,
    category: p.category,
    region: p.region,
    municipality: p.municipality,
    coordinates: p.coordinates,
    opened: p.opened,
    closed: p.closed,
    now: p.review === "auto" ? "" : nowText(p),
    ...(p.photo ? { photo: p.photo } : {}),
    tags: p.tags,
    hasDispute: p.disputes.length > 0,
    ...(p.review === "auto" ? { auto: true } : {}),
  };
}

/** 「1929年11月2日 – 1987年2月2日」 */
export function periodText(p: Pick<Place, "opened" | "closed">): string {
  const a = p.opened ? formatJa(p.opened) : "不明";
  const b = p.closed ? formatJa(p.closed) : "不明";
  return `${a} – ${b}`;
}

/** 「1929年 – 1987年(58年間)」 一覧向けの短い形 */
export function periodShort(p: Pick<Place, "opened" | "closed">): string {
  const y = (v: string | null) => (v ? `${v.slice(0, 4)}年` : "不明");
  if (!p.opened && !p.closed) return "年は不明";
  const span = spanYears(p.opened, p.closed);
  return `${y(p.opened)} – ${y(p.closed)}${span !== null ? `(${span}年間)` : ""}`;
}

export function locationText(p: Pick<Place, "region" | "municipality">): string {
  return `${REGIONS[p.region].label} ・ ${p.municipality}`;
}

export function closedLabel(p: Pick<Place, "category" | "closed">): string {
  return p.closed ? `${p.closed.slice(0, 4)}年${CATEGORIES[p.category].closedVerb}` : `${CATEGORIES[p.category].closedVerb}年不明`;
}

export const FIELD_LABELS: Record<DisputableField, string> = {
  opened: "開設",
  closed: "閉鎖",
  municipality: "市町村",
  address: "所在地",
  coordinates: "位置",
};

export function disputeValueText(field: DisputableField, value: string): string {
  if (field === "opened" || field === "closed") return formatJa(value);
  if (field === "coordinates") {
    const [lat, lng] = value.split(",");
    return `北緯${lat} 東経${lng}`;
  }
  return value;
}

/** 今の状態の一言。nowShort がなければ currentStatus の最初の文 */
export function nowText(p: Pick<Place, "nowShort" | "currentStatus">): string {
  return p.nowShort ?? p.currentStatus.split("。")[0];
}

/** 詳細ページの先頭に置く要約 */
export function leadText(p: Pick<Place, "name" | "category" | "opened" | "closed" | "nowShort" | "currentStatus">): string {
  const c = CATEGORIES[p.category];
  const y = (v: string | null, verb: string) => (v ? `${v.slice(0, 4)}年${verb}` : `${verb}の年は不明`);
  return `${p.name}。${y(p.opened, c.openedVerb)}、${y(p.closed, c.closedVerb)}。現在：${nowText(p)}。`;
}

/** 出典が食い違うときの結論の1行(このサイトがどの値を表示しているか) */
export function disputeConclusion(p: Pick<Place, "category" | "disputes">): string {
  const c = CATEGORIES[p.category];
  return p.disputes
    .map((d) => {
      const label = d.field === "opened" ? c.openedVerb : d.field === "closed" ? c.closedVerb : FIELD_LABELS[d.field];
      const [first, ...others] = d.values.map((v) => disputeValueText(d.field, v.value));
      return `${label}は${first}として表示(${others.join("、")}とする出典もある)`;
    })
    .join("。");
}

/** カードやチップの短い期間「1929年〜1987年」 */
export function yearsText(p: Pick<Place, "opened" | "closed">): string {
  const y = (v: string | null) => (v ? `${v.slice(0, 4)}年` : "不明");
  if (!p.opened && !p.closed) return "年は不明";
  return `${y(p.opened)}〜${y(p.closed)}`;
}
