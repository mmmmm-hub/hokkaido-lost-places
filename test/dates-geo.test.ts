import { describe, expect, it } from "vitest";
import { compareDates, decadeOf, formatJa, isValidPartialDate, parsePartialDate, spanYears, yearOf } from "@/lib/dates";
import { distanceKm, formatDistance } from "@/lib/geo";
import { coreName, compareNames, normalizeName, normalizeUrl } from "@/lib/normalize";

describe("部分日付", () => {
  it("年・年月・年月日を読める", () => {
    expect(parsePartialDate("1929")).toEqual({ year: 1929, month: undefined, day: undefined });
    expect(parsePartialDate("1929-11")).toEqual({ year: 1929, month: 11, day: undefined });
    expect(parsePartialDate("1929-11-02")).toEqual({ year: 1929, month: 11, day: 2 });
  });

  it("実在しない日付をはじく", () => {
    expect(isValidPartialDate("1987-02-30")).toBe(false);
    expect(isValidPartialDate("1987-13")).toBe(false);
    expect(isValidPartialDate("1987/02/02")).toBe(false);
    expect(isValidPartialDate("2024-02-29")).toBe(true);
  });

  it("日本語で表示する", () => {
    expect(formatJa("1987-02-02")).toBe("1987年2月2日");
    expect(formatJa("1997-10")).toBe("1997年10月");
    expect(formatJa("1900")).toBe("1900年");
  });

  it("月日が分からない日付は、その年の先頭として並ぶ", () => {
    expect(compareDates("1956", "1956-11-01")).toBeLessThan(0);
    expect(compareDates("1956-11", "1956-11-01")).toBeLessThan(0);
    expect(compareDates("1957", "1956-12-31")).toBeGreaterThan(0);
  });

  it("年・年数・年代", () => {
    expect(yearOf("1987-02-02")).toBe(1987);
    expect(yearOf(null)).toBeNull();
    expect(spanYears("1929-11-02", "1987-02-02")).toBe(58);
    expect(spanYears(null, "1987")).toBeNull();
    expect(decadeOf(1987)).toBe(1980);
  });
});

describe("距離", () => {
  it("帯広駅付近から幸福駅まではおよそ十数km", () => {
    const km = distanceKm({ lat: 42.9177, lng: 143.2043 }, { lat: 42.74525, lng: 143.161778 });
    expect(km).toBeGreaterThan(18);
    expect(km).toBeLessThan(21);
  });

  it("表示用の書き方", () => {
    expect(formatDistance(0)).toBe("ほぼ同じ位置");
    expect(formatDistance(0.42)).toBe("420m");
    expect(formatDistance(3.456)).toBe("3.5km");
    expect(formatDistance(42.4)).toBe("42km");
  });
});

describe("名前の正規化", () => {
  it("全角・空白・括弧の注記・カタカナをそろえる", () => {
    expect(normalizeName("カナディアンワールド (テーマパーク)")).toBe(normalizeName("かなでぃあんわーるど"));
    expect(normalizeName("北海道　夕張北高等学校")).toBe("北海道夕張北高等学校");
  });

  it("旧・跡・駅を外した中心部分", () => {
    expect(coreName("旧幸福駅跡")).toBe("幸福");
    expect(coreName("幸福駅")).toBe("幸福");
    // 1文字だけ残るほどは削らない
    expect(coreName("旧駅")).toBe("旧駅");
  });

  it("炭礦・炭砿・炭鉱を同じ字として扱う", () => {
    expect(compareNames(["幌内炭礦"], ["幌内炭鉱"])).toBe("exact");
  });

  it("一致の強さ", () => {
    expect(compareNames(["幸福駅"], ["幸福駅"])).toBe("exact");
    expect(compareNames(["旧幸福駅"], ["幸福駅"])).toBe("core");
    expect(compareNames(["三菱大夕張炭鉱"], ["大夕張"])).toBe("partial");
    expect(compareNames(["幸福駅"], ["愛国駅"])).toBe("none");
  });

  it("URL は http/https・末尾スラッシュ・#・utm_ を無視し、日本語パスをそろえる", () => {
    expect(normalizeUrl("https://ja.wikipedia.org/wiki/%E5%B9%B8%E7%A6%8F%E9%A7%85#history")).toBe(
      normalizeUrl("http://ja.wikipedia.org/wiki/幸福駅"),
    );
    expect(normalizeUrl("https://www.example.org/a/?utm_source=x")).toBe(normalizeUrl("https://example.org/a"));
    expect(normalizeUrl("https://example.org/a?id=1")).not.toBe(normalizeUrl("https://example.org/a?id=2"));
  });
});
