import { describe, expect, it } from "vitest";
import { answer, readIntent, sanitizeIntent } from "@/lib/ask";
import { toSummary } from "@/lib/view";
import { makePlace } from "./helpers";

const places = [
  toSummary(makePlace({ id: "a", name: "A炭鉱", category: "mine", municipality: "夕張市", closed: "1973" })),
  toSummary(makePlace({ id: "b", name: "B駅", municipality: "帯広市", region: "tokachi", closed: "1987-02-02", tags: ["広尾線"] })),
];

describe("相談してさがす", () => {
  it("市町村と種類を読み取る(市を省いても読む)", () => {
    const i = readIntent("夕張の炭鉱", places);
    expect([i.municipality, i.categories]).toEqual(["夕張市", ["mine"]]);
    expect(answer(i, places).map((p) => p.id)).toEqual(["a"]);
  });

  it("年代と路線名", () => {
    expect(answer(readIntent("昭和60年代に消えた広尾線", places), places).map((p) => p.id)).toEqual(["b"]);
  });

  it("何も読み取れなければ何も出さない", () => {
    expect(answer(readIntent("こんにちは", places), places)).toEqual([]);
  });

  it("AI の返答は使ってよい値だけ残す", () => {
    expect(sanitizeIntent({ categories: ["mine", "ufo"], region: "mars", decade: 1987, municipality: 3 })).toEqual({
      categories: ["mine"],
      region: null,
      municipality: null,
      decade: 1980,
      keyword: null,
    });
    expect(sanitizeIntent("x")).toBeNull();
  });
});
