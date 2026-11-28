import { describe, expect, it } from "vitest";
import { parseSchoolList } from "@/lib/schoolList";

const WT = `== 石狩振興局 ==
=== 札幌市 ===
* [[札幌市立豊羽小学校]](2002年定山渓小へ統合)<ref name="a">x</ref>
* [[曙|札幌市立曙小学校]](同上)<ref name="a"/>
* 札幌市立白川小学校(休校中)
== 空知総合振興局 ==
=== 空知郡南幌町 ===
* 南幌町立夕張太小学校（1975年閉校）
=== 石狩郡（当別町、新篠津村） ===
; 当別町
* 当別町立太美小学校（2004年募集停止、2006年閉校）{{Sfn|x|1968}}
概要の文(1990年)
`;

describe("廃校の一覧の読み取り", () => {
  it("市町村・閉校年・統合先を読み、同上は直前を引き継ぎ、休校は除く", () => {
    expect(parseSchoolList(WT)).toEqual([
      { name: "札幌市立豊羽小学校", municipality: "札幌市", closed: "2002", mergedInto: "定山渓小" },
      { name: "札幌市立曙小学校", municipality: "札幌市", closed: "2002", mergedInto: "定山渓小" },
      { name: "南幌町立夕張太小学校", municipality: "南幌町", closed: "1975", mergedInto: null },
      { name: "当別町立太美小学校", municipality: "当別町", closed: "2006", mergedInto: null },
    ]);
  });
});
