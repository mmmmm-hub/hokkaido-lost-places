/**
 * 地域の区分。北海道の14の(総合)振興局を使う。
 * 市町村より粗く、「道東」「道央」のようなあいまいな区分より境界がはっきりしているため。
 */
export const REGION_IDS = [
  "sorachi",
  "ishikari",
  "shiribeshi",
  "iburi",
  "hidaka",
  "oshima",
  "hiyama",
  "kamikawa",
  "rumoi",
  "soya",
  "okhotsk",
  "tokachi",
  "kushiro",
  "nemuro",
] as const;
export type RegionId = (typeof REGION_IDS)[number];

export const REGIONS: Record<RegionId, { id: RegionId; label: string }> = {
  sorachi: { id: "sorachi", label: "空知" },
  ishikari: { id: "ishikari", label: "石狩" },
  shiribeshi: { id: "shiribeshi", label: "後志" },
  iburi: { id: "iburi", label: "胆振" },
  hidaka: { id: "hidaka", label: "日高" },
  oshima: { id: "oshima", label: "渡島" },
  hiyama: { id: "hiyama", label: "檜山" },
  kamikawa: { id: "kamikawa", label: "上川" },
  rumoi: { id: "rumoi", label: "留萌" },
  soya: { id: "soya", label: "宗谷" },
  okhotsk: { id: "okhotsk", label: "オホーツク" },
  tokachi: { id: "tokachi", label: "十勝" },
  kushiro: { id: "kushiro", label: "釧路" },
  nemuro: { id: "nemuro", label: "根室" },
};

export function isRegionId(value: string): value is RegionId {
  return (REGION_IDS as readonly string[]).includes(value);
}

/** 北海道(北方領土を除く本島と周辺の島)をおおまかに囲む範囲。座標の入力ミスを見つけるために使う。 */
export const HOKKAIDO_BOUNDS = {
  minLat: 41.3,
  maxLat: 45.6,
  minLng: 139.3,
  maxLng: 145.9,
} as const;
