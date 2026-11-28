/**
 * 絞り込みとタイムマシン表示の判定。地図・一覧の両方で使う(画面ごとに別の判定を書かない)。
 */
import { CATEGORY_IDS, isCategoryId, type CategoryId } from "./categories";
import { isRegionId, type RegionId } from "./regions";
import { decadeOf, yearOf } from "./dates";
import { distanceKm } from "./geo";
import { normalizeName } from "./normalize";
import type { Place } from "./schema";

export interface Filters {
  categories: CategoryId[];
  regions: RegionId[];
  /** 閉鎖した年代(1980 なら 1980〜1989年)。null は指定なし */
  closedDecade: number | null;
  /** タイムマシン表示の年。null はオフ(すべて表示) */
  year: number | null;
  q: string;
  /** 市町村。空は指定なし */
  muni: string;
  /** 路線(駅の tags の先頭)。空は指定なし */
  line: string;
}

export const EMPTY_FILTERS: Filters = { categories: [], regions: [], closedDecade: null, year: null, q: "", muni: "", line: "" };

/** タイムマシンで選べる年の範囲 */
export const YEAR_MIN = 1870;
export const YEAR_MAX = new Date().getFullYear();

/**
 * その年に存在していたか。
 * - 開設年 ≦ 年 ≦ 閉鎖年 なら存在(閉鎖した年も「その年のうちはあった」と数える)
 * - 開設年が分からない場所は「それより前からあった」とみなす
 * - 閉鎖年が分からない場所は「まだ閉鎖が確認できていない」とみなす
 */
export function existedIn(place: Pick<Place, "opened" | "closed">, year: number): boolean {
  const opened = yearOf(place.opened);
  const closed = yearOf(place.closed);
  if (opened !== null && year < opened) return false;
  if (closed !== null && year > closed) return false;
  return true;
}

/** 絞り込みに要る項目(Place と、画面用の PlaceSummary のどちらでも使えるように) */
export type Filterable = Pick<Place, "category" | "region" | "opened" | "closed" | "name" | "kana" | "aliases" | "municipality" | "tags">;

export function matchesQuery(place: Filterable, q: string): boolean {
  const nq = normalizeName(q);
  if (!nq) return true;
  const haystack = [place.name, place.kana ?? "", ...place.aliases, place.municipality, ...place.tags]
    .map(normalizeName)
    .join("\n");
  return haystack.includes(nq);
}

export function filterPlaces<T extends Filterable>(places: T[], f: Filters): T[] {
  return places.filter((p) => {
    if (f.categories.length > 0 && !f.categories.includes(p.category)) return false;
    if (f.regions.length > 0 && !f.regions.includes(p.region)) return false;
    if (f.closedDecade !== null) {
      const y = yearOf(p.closed);
      if (y === null || decadeOf(y) !== f.closedDecade) return false;
    }
    if (f.year !== null && !existedIn(p, f.year)) return false;
    if (f.q && !matchesQuery(p, f.q)) return false;
    if (f.muni && p.municipality !== f.muni) return false;
    if (f.line && (p.category !== "railway" || p.tags[0] !== f.line)) return false;
    return true;
  });
}

export function hasActiveFilters(f: Filters): boolean {
  return f.categories.length > 0 || f.regions.length > 0 || f.closedDecade !== null || f.year !== null || f.q !== "" || f.muni !== "" || f.line !== "";
}

/** データに含まれる閉鎖年代の一覧(新しい順ではなく古い順) */
export function closedDecades(places: Pick<Place, "closed">[]): number[] {
  const set = new Set<number>();
  for (const p of places) {
    const y = yearOf(p.closed);
    if (y !== null) set.add(decadeOf(y));
  }
  return [...set].sort((a, b) => a - b);
}

/* ---------- URL のクエリとの相互変換(絞り込みを共有できるように) ---------- */

type ParamSource = { get(name: string): string | null };

export function parseFilters(params: ParamSource): Filters {
  const list = (name: string) =>
    (params.get(name) ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  const num = (name: string): number | null => {
    const raw = params.get(name);
    if (raw === null || raw === "") return null;
    const n = Number(raw);
    return Number.isInteger(n) ? n : null;
  };
  const year = num("year");
  const decade = num("decade");
  return {
    categories: list("cat").filter(isCategoryId),
    regions: list("region").filter(isRegionId),
    closedDecade: decade !== null && decade % 10 === 0 ? decade : null,
    year: year !== null && year >= YEAR_MIN && year <= YEAR_MAX ? year : null,
    q: (params.get("q") ?? "").slice(0, 100),
    muni: (params.get("muni") ?? "").slice(0, 30),
    line: (params.get("line") ?? "").slice(0, 40),
  };
}

export function filtersToQuery(f: Filters): string {
  const p = new URLSearchParams();
  // カテゴリの順序を固定して、同じ条件なら同じ URL になるようにする
  const cats = CATEGORY_IDS.filter((c) => f.categories.includes(c));
  if (cats.length) p.set("cat", cats.join(","));
  if (f.regions.length) p.set("region", [...f.regions].sort().join(","));
  if (f.closedDecade !== null) p.set("decade", String(f.closedDecade));
  if (f.year !== null) p.set("year", String(f.year));
  if (f.q) p.set("q", f.q);
  if (f.muni) p.set("muni", f.muni);
  if (f.line) p.set("line", f.line);
  return p.toString();
}

/* ---------- 近くの消えた場所 ---------- */

export interface NearbyPlace {
  place: Place;
  distanceKm: number;
}

export function nearbyPlaces(target: Place, places: Place[], limit = 5, maxKm = 60): NearbyPlace[] {
  return places
    .filter((p) => p.id !== target.id && p.coordinates.precision !== "municipality" && target.coordinates.precision !== "municipality")
    .map((p) => ({ place: p, distanceKm: distanceKm(target.coordinates, p.coordinates) }))
    .filter((n) => n.distanceKm <= maxKm)
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, limit);
}

/* ---------- 並べ替え ---------- */

export type SortKey = "popular" | "closed-desc" | "closed-asc" | "name";

export function sortPlaces<T extends Pick<Place, "name" | "kana" | "closed"> & { views?: number }>(places: T[], key: SortKey): T[] {
  const copy = [...places];
  const byName = (a: T, b: T) => (a.kana ?? a.name).localeCompare(b.kana ?? b.name, "ja");
  // 閉鎖年が分からない場所は、どちらの並びでも最後に置く
  const byClosed = (dir: 1 | -1) => (a: T, b: T) => {
    const ya = yearOf(a.closed);
    const yb = yearOf(b.closed);
    if (ya === null && yb === null) return byName(a, b);
    if (ya === null) return 1;
    if (yb === null) return -1;
    return (ya - yb) * dir || byName(a, b);
  };
  if (key === "name") copy.sort(byName);
  if (key === "popular") copy.sort((a, b) => (b.views ?? 0) - (a.views ?? 0) || byName(a, b));
  if (key === "closed-asc") copy.sort(byClosed(1));
  if (key === "closed-desc") copy.sort(byClosed(-1));
  return copy;
}

/* ---------- 検索の候補と市町村 ---------- */

export function municipalityCounts(places: Pick<Place, "municipality">[]): Array<{ name: string; count: number }> {
  const m = new Map<string, number>();
  for (const p of places) m.set(p.municipality, (m.get(p.municipality) ?? 0) + 1);
  return [...m].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "ja"));
}

export type Suggestion<T> =
  | { type: "query"; text: string }
  | { type: "muni"; name: string; count: number }
  | { type: "line"; name: string; count: number }
  | { type: "place"; place: T };

/** 入力中に出す候補。先頭は「この言葉でさがす」、続いて市町村・路線・場所 */
export function suggest<T extends Filterable>(places: T[], q: string, limit = 9): Suggestion<T>[] {
  const nq = normalizeName(q);
  if (!nq) return [];
  const munis = municipalityCounts(places).filter((m) => normalizeName(m.name).includes(nq));
  const lineCounts = new Map<string, number>();
  for (const p of places) if (p.category === "railway" && p.tags[0]) lineCounts.set(p.tags[0], (lineCounts.get(p.tags[0]) ?? 0) + 1);
  const lines = [...lineCounts]
    .filter(([name]) => normalizeName(name).includes(nq))
    .sort((a, b) => b[1] - a[1])
    .map(([name, count]) => ({ type: "line" as const, name, count }));
  const hits = places.filter((p) => matchesQuery(p, q));
  return [
    { type: "query" as const, text: q.trim() },
    ...munis.map((m) => ({ type: "muni" as const, ...m })),
    ...lines,
    ...hits.map((place) => ({ type: "place" as const, place })),
  ].slice(0, limit);
}
