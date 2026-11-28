import { describe, expect, it } from "vitest";
import { isHokkaido, lineNameOf, simplifyLine } from "@/lib/rails";

describe("廃線跡", () => {
  const lines = ["江差線", "松前線", "士幌線", "函館本線"];
  it("OSM の名前をサイトの路線名に当てる", () => {
    expect(lineNameOf(["JR江差線"], lines)).toBe("江差線");
    expect(lineNameOf(["旧松前線"], lines)).toBe("松前線");
    expect(lineNameOf([undefined, "国鉄士幌線"], lines)).toBe("士幌線");
    expect(lineNameOf(["函館市電本線"], lines)).toBeNull();
    expect(lineNameOf(["旧貨物線"], lines)).toBeNull();
  });
  it("青森の線を外す", () => {
    expect(isHokkaido([[140.37, 41.25]])).toBe(false); // 津軽半島
    expect(isHokkaido([[140.9, 41.52]])).toBe(false); // 大間
    expect(isHokkaido([[140.1, 41.43]])).toBe(true); // 松前
    expect(isHokkaido([[143.2, 43.3]])).toBe(true);
  });
  it("まっすぐな所の点を間引く", () => {
    const pts: Array<[number, number]> = [[0, 0], [1, 0.00001], [2, 0], [3, 1]];
    expect(simplifyLine(pts, 0.001)).toEqual([[0, 0], [2, 0], [3, 1]]);
  });
});
