import { describe, expect, it } from "vitest";
import { buildOsmIndex, matchSchool, schoolNameKey } from "@/lib/schoolMatch";

describe("学校の位置の当てはめ", () => {
  it("名前をそろえる", () => {
    expect(schoolNameKey("網走市立音根内中学校")).toBe(schoolNameKey("旧音根内中学校"));
    expect(schoolNameKey("旧 川来小学校")).toBe(schoolNameKey("川来小学校"));
    expect(schoolNameKey("川来小学校跡")).toBe(schoolNameKey("川来小学校"));
    expect(schoolNameKey("川来小学校閉校記念碑")).toBe(schoolNameKey("川来小学校"));
    expect(schoolNameKey("東中学校")).toBeNull();
    expect(schoolNameKey("川来郵便局")).toBeNull();
  });

  const index = buildOsmIndex([
    { id: "node/1", name: "旧川来小学校", lat: 43.0, lng: 144.0 },
    { id: "node/2", name: "旧桜小学校", lat: 43.0, lng: 144.0 },
    { id: "node/3", name: "旧桜小学校", lat: 43.2, lng: 144.0 },
  ]);
  it("近くにひとつだけあれば当てる", () => {
    expect(matchSchool("川来小学校", { lat: 43.1, lng: 144.0 }, index)?.id).toBe("node/1");
  });
  it("遠すぎるものは当てない", () => {
    expect(matchSchool("川来小学校", { lat: 44.0, lng: 144.0 }, index)).toBeNull();
  });
  it("候補が2か所に分かれたら当てない", () => {
    expect(matchSchool("桜小学校", { lat: 43.1, lng: 144.0 }, index)).toBeNull();
  });
});
