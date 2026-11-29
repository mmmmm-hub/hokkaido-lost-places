/**
 * 「相談して探す」。質問を条件(市町村・地域・カテゴリ・年代・言葉)に直し、手元の記録から選ぶ。
 * AI(Gemini)を使う場合も、AI が返すのは条件だけで、場所や説明は作らせない(ビビバスと同じ考え方)。
 */
import { CATEGORIES, CATEGORY_IDS, type CategoryId } from "./categories";
import { decadeOf, yearOf } from "./dates";
import { sortPlaces } from "./filter";
import { normalizeName } from "./normalize";
import { REGIONS, REGION_IDS, type RegionId } from "./regions";
import type { PlaceSummary } from "./view";

export interface Intent {
  categories: CategoryId[];
  region: RegionId | null;
  municipality: string | null;
  decade: number | null;
  keyword: string | null;
}

const CATEGORY_WORDS: Record<CategoryId, string[]> = {
  railway: ["駅", "鉄道", "線路", "廃線"],
  mine: ["炭鉱", "炭坑", "鉱山", "金山", "ヤマ"],
  school: ["学校", "校舎", "廃校", "高校"],
  facility: ["施設", "テーマパーク", "遊園地", "記念館"],
  settlement: ["集落", "ダム"],
  town: ["旧市町村", "合併", "村", "町が消"],
};

/** AI がなくても動く読み取り(言葉の一致) */
export function readIntent(q: string, places: PlaceSummary[]): Intent {
  const text = q.normalize("NFKC");
  const categories = CATEGORY_IDS.filter((c) => CATEGORY_WORDS[c].some((w) => text.includes(w)));
  const municipality =
    [...new Set(places.map((p) => p.municipality))].find((m) => text.includes(m) || text.includes(m.slice(0, -1))) ?? null;
  const region = municipality ? null : (REGION_IDS.find((r) => text.includes(REGIONS[r].label)) ?? null);
  const year = /(19|20)\d\d/.exec(text);
  const showa = /昭和(\d{2})年代/.exec(text);
  const decade = year ? decadeOf(Number(year[0])) : showa ? decadeOf(1925 + Number(showa[1])) : null;
  // 地名・路線名など、種類や年代以外の言葉が残っていれば、それも検索語にする
  const keyword = places.flatMap((p) => p.tags).find((t) => text.includes(t)) ?? null;
  return { categories, region, municipality, decade, keyword };
}

export function isEmptyIntent(i: Intent): boolean {
  return !i.categories.length && !i.region && !i.municipality && i.decade === null && !i.keyword;
}

export function answer(intent: Intent, places: PlaceSummary[]): PlaceSummary[] {
  if (isEmptyIntent(intent)) return [];
  const key = intent.keyword ? normalizeName(intent.keyword) : "";
  const hit = places.filter((p) => {
    if (intent.categories.length && !intent.categories.includes(p.category)) return false;
    if (intent.region && p.region !== intent.region) return false;
    if (intent.municipality && p.municipality !== intent.municipality) return false;
    if (intent.decade !== null) {
      const y = yearOf(p.closed);
      if (y === null || decadeOf(y) !== intent.decade) return false;
    }
    if (key && !normalizeName([p.name, p.municipality, ...p.tags, ...p.aliases].join(" ")).includes(key)) return false;
    return true;
  });
  return sortPlaces(hit, "popular");
}

export function describeIntent(i: Intent): string {
  return [
    i.municipality,
    i.region ? REGIONS[i.region].label : null,
    i.decade !== null ? `${i.decade}年代に閉鎖` : null,
    i.categories.map((c) => CATEGORIES[c].label).join("・") || null,
    i.keyword,
  ]
    .filter(Boolean)
    .join(" / ");
}

/** AI の返答を、使ってよい値だけにする */
export function sanitizeIntent(raw: unknown): Intent | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 20) : null);
  return {
    categories: Array.isArray(r.categories) ? CATEGORY_IDS.filter((c) => (r.categories as unknown[]).includes(c)) : [],
    region: REGION_IDS.find((x) => x === r.region) ?? null,
    municipality: str(r.municipality),
    decade: typeof r.decade === "number" && r.decade >= 1860 && r.decade <= 2100 ? decadeOf(r.decade) : null,
    keyword: str(r.keyword),
  };
}

/** AI の中継(NEXT_PUBLIC_ASK_API)があれば使い、なければ言葉の一致で読む */
export async function askIntent(question: string, places: PlaceSummary[]): Promise<Intent> {
  const api = process.env.NEXT_PUBLIC_ASK_API ?? "";
  if (api) {
    try {
      const res = await fetch(api, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ q: question.slice(0, 100) }),
        signal: AbortSignal.timeout(10_000),
      });
      const intent = res.ok ? sanitizeIntent(await res.json()) : null;
      if (intent && !isEmptyIntent(intent)) return intent;
    } catch {
      // AI が使えないときは言葉の一致で読む
    }
  }
  return readIntent(question, places);
}
