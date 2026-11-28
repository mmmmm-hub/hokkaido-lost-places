/**
 * 全国地方公共団体コード(北海道は 01xxx)から振興局を求める。
 * 町村はコードが振興局ごとに並んでいるので範囲で、市は一つずつ決める。
 */
import type { RegionId } from "./regions";

const CITIES: Record<number, RegionId> = {
  1100: "ishikari", 1202: "oshima", 1203: "shiribeshi", 1204: "kamikawa", 1205: "iburi", 1206: "kushiro", 1207: "tokachi",
  1208: "okhotsk", 1209: "sorachi", 1210: "sorachi", 1211: "okhotsk", 1212: "rumoi", 1213: "iburi", 1214: "soya", 1215: "sorachi",
  1216: "sorachi", 1217: "ishikari", 1218: "sorachi", 1219: "okhotsk", 1220: "kamikawa", 1221: "kamikawa", 1222: "sorachi",
  1223: "nemuro", 1224: "ishikari", 1225: "sorachi", 1226: "sorachi", 1227: "sorachi", 1228: "sorachi", 1229: "kamikawa",
  1230: "iburi", 1231: "ishikari", 1233: "iburi", 1234: "ishikari", 1235: "ishikari", 1236: "oshima",
};

const TOWN_RANGES: Array<[number, number, RegionId]> = [
  [1300, 1329, "ishikari"], [1330, 1359, "oshima"], [1360, 1389, "hiyama"], [1390, 1419, "shiribeshi"], [1420, 1449, "sorachi"],
  [1450, 1479, "kamikawa"], [1480, 1509, "rumoi"], [1510, 1539, "soya"], [1540, 1569, "okhotsk"], [1570, 1599, "iburi"],
  [1600, 1629, "hidaka"], [1630, 1659, "tokachi"], [1660, 1689, "kushiro"], [1690, 1699, "nemuro"],
];

/** 札幌市の区(1101〜1110)は札幌市にまとめたコードを返す */
export function cityCode(code: number): number {
  return code > 1100 && code < 1200 ? 1100 : code;
}

export function regionOfCode(code: number): RegionId | null {
  const c = cityCode(code);
  if (CITIES[c]) return CITIES[c];
  return TOWN_RANGES.find(([a, b]) => c >= a && c <= b)?.[2] ?? null;
}
