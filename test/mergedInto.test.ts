import { describe, expect, it } from "vitest";
import { mergedFrom, mergedIntoName, resolveMerge } from "@/lib/mergedInto";

const s = (id: string, name: string, summary: string, municipality = "札幌市") => ({ id, name, municipality, category: "school", summary });
const all = [
  s("a", "札幌市立豊羽小学校", "札幌市にあった小学校。2002年に閉校し、定山渓小に統合された。"),
  s("b", "札幌市立定山渓小学校", "札幌市にあった小学校。2010年に閉校し、新しい学校に統合された。"),
  s("c", "当別町立定山渓小学校", "当別町にあった小学校。1970年に閉校した。", "当別町"),
];

describe("統合先をたどる", () => {
  it("略した名前でも、同じ市町村の学校に結びつける", () => {
    expect(mergedIntoName(all[0].summary)).toBe("定山渓小");
    expect(resolveMerge(all[0], all)?.target?.id).toBe("b");
    expect(mergedFrom(all[1], all).map((p) => p.id)).toEqual(["a"]);
  });

  it("統合先が記録にないときは名前だけ", () => {
    expect(resolveMerge(all[1], all)).toEqual({ name: "新しい学校", target: null });
    expect(resolveMerge(all[2], all)).toBeNull();
  });
});
