import { describe, expect, it } from "vitest";
import {
  EMPTY_FILTERS,
  closedDecades,
  existedIn,
  filterPlaces,
  filtersToQuery,
  hasActiveFilters,
  nearbyPlaces,
  parseFilters,
  sortPlaces,
  suggest,
} from "@/lib/filter";
import { makePlace } from "./helpers";

const station = makePlace({ id: "a-station", name: "A駅", opened: "1929-11-02", closed: "1987-02-02" });
const mine = makePlace({
  id: "b-mine",
  name: "B炭鉱",
  category: "mine",
  region: "kushiro",
  municipality: "釧路市",
  coordinates: { lat: 43.2, lng: 144.07, precision: "exact" },
  opened: "1919",
  closed: "1970-02",
  tags: ["阿寒"],
});
const unknownOpen = makePlace({ id: "c-school", name: "C小学校", category: "school", opened: null, closed: "1965" });
const all = [station, mine, unknownOpen];

describe("タイムマシン(その年に存在していたか)", () => {
  it("開設年〜閉鎖年のあいだは存在する。閉鎖した年も含む", () => {
    expect(existedIn(station, 1928)).toBe(false);
    expect(existedIn(station, 1929)).toBe(true);
    expect(existedIn(station, 1987)).toBe(true);
    expect(existedIn(station, 1988)).toBe(false);
  });

  it("開設年が分からなければ、それより前からあったとみなす", () => {
    expect(existedIn(unknownOpen, 1800)).toBe(true);
    expect(existedIn(unknownOpen, 1966)).toBe(false);
  });

  it("閉鎖年が分からなければ、今もあるとみなす", () => {
    expect(existedIn({ opened: "1950", closed: null }, 2026)).toBe(true);
  });
});

describe("絞り込み", () => {
  it("条件なしならすべて", () => {
    expect(filterPlaces(all, EMPTY_FILTERS)).toHaveLength(3);
    expect(hasActiveFilters(EMPTY_FILTERS)).toBe(false);
  });

  it("カテゴリ・地域・閉鎖年代・年・キーワードを組み合わせられる", () => {
    expect(filterPlaces(all, { ...EMPTY_FILTERS, categories: ["mine"] }).map((p) => p.id)).toEqual(["b-mine"]);
    expect(filterPlaces(all, { ...EMPTY_FILTERS, regions: ["sorachi"] }).map((p) => p.id)).toEqual(["a-station", "c-school"]);
    expect(filterPlaces(all, { ...EMPTY_FILTERS, closedDecade: 1980 }).map((p) => p.id)).toEqual(["a-station"]);
    expect(filterPlaces(all, { ...EMPTY_FILTERS, year: 1975 }).map((p) => p.id)).toEqual(["a-station"]);
    expect(filterPlaces(all, { ...EMPTY_FILTERS, q: "阿寒" }).map((p) => p.id)).toEqual(["b-mine"]);
    expect(filterPlaces(all, { ...EMPTY_FILTERS, categories: ["mine"], year: 1990 })).toEqual([]);
  });

  it("データにある閉鎖年代の一覧", () => {
    expect(closedDecades(all)).toEqual([1960, 1970, 1980]);
  });
});

describe("URL のクエリ", () => {
  it("行って戻ってきても同じ条件になる", () => {
    const f = { categories: ["mine" as const, "railway" as const], regions: ["sorachi" as const], closedDecade: 1980, year: 1975, q: "夕張", muni: "", line: "" };
    const q = filtersToQuery(f);
    expect(q).toBe("cat=railway%2Cmine&region=sorachi&decade=1980&year=1975&q=%E5%A4%95%E5%BC%B5");
    expect(parseFilters(new URLSearchParams(q))).toEqual({ ...f, categories: ["railway", "mine"] });
  });

  it("おかしな値は無視する", () => {
    const f = parseFilters(new URLSearchParams("cat=railway,ufo&region=mars&decade=1985&year=abc"));
    expect(f).toEqual({ ...EMPTY_FILTERS, categories: ["railway"] });
  });
});

describe("近くの場所と並べ替え", () => {
  it("自分を除き、近い順に、距離の上限まで", () => {
    const near = nearbyPlaces(station, all, 5, 60);
    expect(near.map((n) => n.place.id)).toEqual(["c-school"]);
    expect(nearbyPlaces(station, all, 5, 1000).map((n) => n.place.id)).toEqual(["c-school", "b-mine"]);
  });

  it("閉鎖の新しい順・古い順", () => {
    expect(sortPlaces(all, "closed-desc").map((p) => p.id)).toEqual(["a-station", "b-mine", "c-school"]);
    expect(sortPlaces(all, "closed-asc").map((p) => p.id)).toEqual(["c-school", "b-mine", "a-station"]);
  });
});

describe("検索の候補と市町村", () => {
  it("市町村を先に、続けて場所を出す", () => {
    const s = suggest(all, "釧路");
    expect(s.map((x) => (x.type === "muni" ? x.name : x.type === "place" ? x.place.id : x.type))).toEqual(["query", "釧路市", "b-mine"]);
    expect(suggest(all, "")).toEqual([]);
  });

  it("市町村で絞り込める", () => {
    expect(filterPlaces(all, { ...EMPTY_FILTERS, muni: "釧路市" }).map((p) => p.id)).toEqual(["b-mine"]);
  });
});
