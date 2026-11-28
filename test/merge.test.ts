import { describe, expect, it } from "vitest";
import { IncompleteCandidateError, candidateToPlace, findDuplicates, mergeIntoPlace, sameEventLabel } from "@/lib/merge";
import { makeCandidate, makePlace } from "./helpers";

const existing = makePlace();
const today = "2026-11-28";

describe("重複の検出", () => {
  it("同じ名前・同じカテゴリ・近い場所は「同じ場所の可能性が高い」", () => {
    const m = findDuplicates(
      { name: "旧テスト駅跡", aliases: [], category: "railway", municipality: "夕張市", coordinates: { lat: 43.0505, lng: 141.9705 } },
      [existing],
    );
    expect(m).toHaveLength(1);
    expect(m[0].level).toBe("likely");
    expect(m[0].reasons[0]).toContain("除いた名前が一致");
  });

  it("同じ名前でも遠く離れていれば候補にしない(同名の別の場所)", () => {
    const m = findDuplicates(
      { name: "テスト駅", aliases: [], category: "railway", municipality: "稚内市", coordinates: { lat: 45.4, lng: 141.7 } },
      [existing],
    );
    expect(m).toEqual([]);
  });

  it("同じ名前でカテゴリが違えば「可能性あり」にとどめる", () => {
    const m = findDuplicates(
      { name: "テスト駅", aliases: [], category: "facility", municipality: "夕張市", coordinates: { lat: 43.05, lng: 141.97 } },
      [existing],
    );
    expect(m[0].level).toBe("possible");
  });

  it("座標がなければ市町村で判断する", () => {
    const m = findDuplicates(
      { name: "テスト駅", aliases: [], category: "railway", municipality: "夕張市", coordinates: null },
      [existing],
    );
    expect(m[0].level).toBe("likely");
    expect(m[0].distanceKm).toBeNull();
  });

  it("別名(aliases)でも見つける", () => {
    const withAlias = makePlace({ aliases: ["中徳富駅"] });
    const m = findDuplicates(
      { name: "中徳富駅", aliases: [], category: "railway", municipality: "夕張市", coordinates: { lat: 43.05, lng: 141.97 } },
      [withAlias],
    );
    expect(m[0].level).toBe("likely");
  });
});

describe("統合", () => {
  it("新しい出典を足し、同じ内容の出来事には出典だけを足す", () => {
    const { place, report } = mergeIntoPlace(existing, { source: makeCandidate().source, data: makeCandidate().extracted }, today);
    expect(report.addedSourceId).toBe("s2");
    expect(place.sources.map((s) => s.id)).toEqual(["s1", "s2"]);
    expect(place.timeline.find((e) => e.date === "1900-01-01")!.sourceIds).toEqual(["s1", "s2"]);
    expect(report.disputedFields).toEqual([]);
    expect(place.updatedAt).toBe(today);
    // 元のデータは変えない
    expect(existing.sources).toHaveLength(1);
  });

  it("同じ URL の出典は重ねて足さない", () => {
    const c = makeCandidate({ source: { url: "http://example.org/a/#top", title: "同じページ", accessed: today } });
    const { place, report } = mergeIntoPlace(existing, { source: c.source, data: c.extracted }, today);
    expect(report.addedSourceId).toBeNull();
    expect(place.sources).toHaveLength(1);
  });

  it("値が食い違えば、採用値はそのままにして両方を記録する(両論併記)", () => {
    const c = makeCandidate({}, { closed: "1981-04-01" });
    const { place, report } = mergeIntoPlace(existing, { source: c.source, data: c.extracted }, today);
    expect(place.closed).toBe("1980-03-31");
    expect(report.disputedFields).toEqual(["closed"]);
    expect(place.disputes).toEqual([
      {
        field: "closed",
        values: [
          { value: "1980-03-31", sourceIds: ["s1"] },
          { value: "1981-04-01", sourceIds: ["s2"] },
        ],
      },
    ]);
  });

  it("3つ目の出典は、既存の食い違いに加わる", () => {
    const c2 = makeCandidate({}, { closed: "1981-04-01" });
    const step1 = mergeIntoPlace(existing, { source: c2.source, data: c2.extracted }, today).place;
    const c3 = makeCandidate({ source: { url: "https://example.org/c", title: "3つ目", accessed: today } }, { closed: "1981-04-01" });
    const { place } = mergeIntoPlace(step1, { source: c3.source, data: c3.extracted }, today);
    expect(place.disputes[0].values[1]).toEqual({ value: "1981-04-01", sourceIds: ["s2", "s3"] });
  });

  it("近い座標は同じ位置とみなし、離れていれば食い違いにする", () => {
    const near = makeCandidate({}, { coordinates: { lat: 43.0502, lng: 141.9703 } });
    expect(mergeIntoPlace(existing, { source: near.source, data: near.extracted }, today).report.disputedFields).toEqual([]);
    const far = makeCandidate({}, { coordinates: { lat: 43.1, lng: 141.97 } });
    expect(mergeIntoPlace(existing, { source: far.source, data: far.extracted }, today).report.disputedFields).toEqual(["coordinates"]);
  });

  it("空の項目は埋め、日付として読めない値は取り込まない", () => {
    const noAddress = makePlace();
    const c = makeCandidate({}, { address: "夕張市本町1丁目", opened: "明治33年ごろ" });
    const { place, report } = mergeIntoPlace(noAddress, { source: c.source, data: c.extracted }, today);
    expect(place.address).toBe("夕張市本町1丁目");
    expect(report.filledFields).toContain("address");
    expect(report.skipped).toEqual(["opened: 明治33年ごろ"]);
  });

  it("同じ日付の出来事は、片方がもう片方を含めば同じとみなす", () => {
    expect(sameEventLabel("閉山", "南大夕張炭鉱が閉山")).toBe(true);
    expect(sameEventLabel("開業", "テスト線の開通に伴い開業")).toBe(true);
    expect(sameEventLabel("駅舎を解体", "跡地を公園にする")).toBe(false);
    // 1文字だけの一致では同じとしない
    expect(sameEventLabel("火", "朱鞠内大火で駅舎が全焼")).toBe(false);
  });

  it("別の名前は別名として残す", () => {
    const c = makeCandidate({}, { name: "旧テスト停車場", aliases: ["テスト駅"] });
    const { place } = mergeIntoPlace(existing, { source: c.source, data: c.extracted }, today);
    expect(place.aliases).toEqual(["旧テスト停車場"]);
  });
});

describe("候補から新しい場所を作る", () => {
  it("開設・閉鎖の出来事を年表に補い、座標は「おおよそ」にする", () => {
    const p = candidateToPlace(makeCandidate(), { id: "new-station" }, today);
    expect(p.id).toBe("new-station");
    expect(p.coordinates.precision).toBe("approximate");
    expect(p.timeline.map((e) => [e.date, e.label])).toEqual([
      ["1900-01-01", "開業"],
      ["1980-03-31", "廃止"],
    ]);
    expect(p.sources[0].id).toBe("s1");
    expect(p.currentStatus).toBe("(未確認)");
  });

  it("地域や座標が分からなければ、足りない項目を伝える", () => {
    const c = makeCandidate({}, { region: null, coordinates: null });
    expect(() => candidateToPlace(c, { id: "x" }, today)).toThrow(IncompleteCandidateError);
    try {
      candidateToPlace(c, { id: "x" }, today);
    } catch (e) {
      expect((e as IncompleteCandidateError).missing).toEqual(["地域(region)", "座標(coordinates)"]);
    }
    // 人が補えば登録できる
    const p = candidateToPlace(c, { id: "x", region: "sorachi", coordinates: { lat: 43, lng: 142 } }, today);
    expect(p.region).toBe("sorachi");
  });
});
