import { describe, expect, it } from "vitest";
import path from "node:path";
import { placesDir, queueDir, readJsonDir } from "@/lib/files";
import { validateCandidates, validatePlaces } from "@/lib/validate";
import { makePlace } from "./helpers";

const today = "2026-11-28";
const rec = (data: unknown, file = "places/test-station.json") => ({ file, data });

describe("リポジトリのデータ", () => {
  const dataDir = path.join(process.cwd(), "data");

  it("data/places はすべて検査を通る(エラーも警告もない)", () => {
    const { places, issues } = validatePlaces(readJsonDir(placesDir(dataDir), "places"), today);
    expect(issues).toEqual([]);
    expect(places.length).toBeGreaterThanOrEqual(10);
    expect(places.length).toBeLessThanOrEqual(100);
  });

  it("サンプルには全カテゴリと、両論併記の例がある", () => {
    const { places } = validatePlaces(readJsonDir(placesDir(dataDir), "places"), today);
    expect(new Set(places.map((p) => p.category))).toEqual(new Set(["school", "railway", "mine", "facility", "settlement"]));
    expect(places.some((p) => p.disputes.length > 0)).toBe(true);
  });

  it("data/queue の候補は形が正しい", () => {
    expect(validateCandidates(readJsonDir(queueDir(dataDir), "queue"))).toEqual([]);
  });
});

describe("検査の決まりごと", () => {
  const messages = (data: unknown, file?: string) => validatePlaces([rec(data, file)], today).issues.map((i) => i.message);

  it("正しいデータは何も言わない", () => {
    expect(messages(makePlace())).toEqual([]);
  });

  it("id とファイル名の不一致", () => {
    expect(messages(makePlace(), "places/other.json")[0]).toContain("ファイル名が一致しません");
  });

  it("北海道の外の座標", () => {
    const p = makePlace({ coordinates: { lat: 35.68, lng: 139.76, precision: "exact" } });
    expect(messages(p).join()).toContain("北海道の範囲の外");
  });

  it("緯度と経度を取り違えた座標はスキーマで落ちる", () => {
    const p = { ...makePlace(), coordinates: { lat: 141.97, lng: 43.05, precision: "exact" } };
    expect(messages(p).join()).toContain("coordinates.lat");
  });

  it("開設が閉鎖より後", () => {
    const p = makePlace({ opened: "1990", closed: "1980-03-31", timeline: [{ date: "1980-03-31", label: "廃止", sourceIds: ["s1"] }] });
    expect(messages(p).join()).toContain("より後になっています");
  });

  it("存在しない出典の参照", () => {
    const p = makePlace({ timeline: [{ date: "1900-01-01", label: "開業", sourceIds: ["s9"] }, { date: "1980-03-31", label: "廃止", sourceIds: ["s1"] }] });
    expect(messages(p).join()).toContain('存在しない出典 "s9"');
  });

  it("出典のない場所はスキーマで落ちる", () => {
    const p = { ...makePlace(), sources: [] };
    expect(messages(p).join()).toContain("出典を1つ以上");
  });

  it("日付の形の誤り", () => {
    const p = { ...makePlace(), closed: "1980/03/31" };
    expect(messages(p).join()).toContain("YYYY");
  });

  it("年表にない開設・閉鎖は警告", () => {
    const p = makePlace({ closed: "1981" });
    const { issues } = validatePlaces([rec(p)], today);
    expect(issues).toEqual([{ file: "places/test-station.json", level: "warning", message: "閉鎖 1981 の出来事が年表にありません" }]);
  });

  it("同じ場所が2件あれば警告", () => {
    const a = makePlace();
    const b = makePlace({ id: "test-station-2", name: "旧テスト駅" });
    const { issues } = validatePlaces([rec(a), rec(b, "places/test-station-2.json")], today);
    expect(issues.map((i) => i.message).join()).toContain("同じ場所かもしれません");
  });

  it("食い違いに採用値が入っていなければ警告", () => {
    const p = makePlace({
      disputes: [
        {
          field: "closed",
          values: [
            { value: "1981", sourceIds: ["s1"] },
            { value: "1982", sourceIds: ["s1"] },
          ],
        },
      ],
    });
    expect(messages(p).join()).toContain("採用している値");
  });
});
