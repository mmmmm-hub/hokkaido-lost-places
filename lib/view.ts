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
  summary: string;
  tags: string[];
  hasDispute: boolean;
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
    summary: p.summary,
    tags: p.tags,
    hasDispute: p.disputes.length > 0,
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
