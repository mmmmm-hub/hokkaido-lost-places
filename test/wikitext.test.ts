import { describe, expect, it } from "vitest";
import { cityCode, regionOfCode } from "@/lib/municipalities";
import { dateField, firstDate, infobox, kanaFromLead, plain } from "@/lib/wikitext";

const WT = `{{駅情報
|駅名 = 足寄駅
|よみがな = あしょろ
|所属路線 = {{color|#f00|■}}[[ふるさと銀河線]]
|開業年月日 = [[1910年]]（[[明治]]43年）[[9月22日]]
|廃止年月日 = {{start date|2006|4|21}}
}}
足寄駅（あしょろえき）は…`;

describe("記事の情報欄の読み取り", () => {
  it("項目と日付を読む(入れ子のテンプレート・和暦の注記・start date)", () => {
    const box = infobox(WT);
    expect(plain(box["所属路線"])).toBe("ふるさと銀河線");
    expect(dateField(box, ["開業"])).toBe("1910-09-22");
    expect(dateField(box, ["廃止"])).toBe("2006-04-21");
  });

  it("年だけ・年月だけの日付", () => {
    expect(firstDate("[[1950年]]")).toBe("1950");
    expect(firstDate("1976年（昭和51年）8月")).toBe("1976-08");
    expect(firstDate("不明")).toBeNull();
  });

  it("本文の冒頭から読みがな", () => {
    expect(kanaFromLead("足寄駅（あしょろえき）は")).toBe("あしょろえき");
  });
});

describe("市町村コードと振興局", () => {
  it("市・町村・札幌の区", () => {
    expect(regionOfCode(1209)).toBe("sorachi");
    expect(regionOfCode(1472)).toBe("kamikawa");
    expect(regionOfCode(1647)).toBe("tokachi");
    expect(cityCode(1105)).toBe(1100);
    expect(regionOfCode(1105)).toBe("ishikari");
    expect(regionOfCode(13101)).toBeNull();
  });
});
