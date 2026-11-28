import { describe, expect, it } from "vitest";
import { disputeConclusion, leadText } from "@/lib/view";
import { makePlace } from "./helpers";

describe("要約と結論", () => {
  it("名前・開設と閉鎖の年・今の状態を1〜2行にする", () => {
    expect(leadText(makePlace({ nowShort: "公園" }))).toBe("テスト駅。1900年開業、1980年廃止。現在：公園。");
  });

  it("一言がなければ現在のようすの最初の文を使う", () => {
    expect(leadText(makePlace({ currentStatus: "跡地は公園。碑がある。" }))).toContain("現在：跡地は公園。");
  });

  it("食い違いの結論は表示している値を先に書く", () => {
    const p = makePlace({
      disputes: [{ field: "closed", values: [{ value: "1980-03-31", sourceIds: ["s1"] }, { value: "1981", sourceIds: ["s1"] }] }],
    });
    expect(disputeConclusion(p)).toBe("廃止は1980年3月31日として表示(1981年とする出典もある)");
  });
});
