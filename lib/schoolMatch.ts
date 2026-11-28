/**
 * 場所が市町村までしか分からない学校に、OpenStreetMap の「旧◯◯小学校」「◯◯小学校跡」などを当てる。
 * 名前がそろい、市町村の代表点から近く、候補がひとつに決まるときだけ当てる(迷うものは当てない)。
 */
import { distanceKm } from "./geo";
import { normalizeName } from "./normalize";

export type OsmPoint = { id: string; name: string; lat: number; lng: number };

/** 比べる用の学校名。「◯◯町立」「旧」「跡」「記念碑」などを外す */
export function schoolNameKey(name: string): string | null {
  const s = normalizeName(name)
    .replace(/^(北海道)?[^\s]{1,8}?(市|町|村|組合)立/, "")
    .replace(/^北海道/, "")
    .replace(/^旧/, "")
    .replace(/(閉校)?(記念)?(碑|之碑|の碑|跡地|跡|記念館|記念公園|記念広場)$/, "")
    .replace(/(閉校)?(記念)?(碑|跡)$/, "");
  if (!/(小学校|中学校|高等学校|分校|学校)$/.test(s)) return null;
  // 「小学校」だけ・「中学校」だけのような短すぎるものは外す
  if (s.replace(/(小学校|中学校|高等学校|分校|学校)$/, "").length < 2) return null;
  return s;
}

export function buildOsmIndex(points: OsmPoint[]): Map<string, OsmPoint[]> {
  const index = new Map<string, OsmPoint[]>();
  for (const p of points) {
    const key = schoolNameKey(p.name);
    if (!key) continue;
    index.set(key, [...(index.get(key) ?? []), p]);
  }
  return index;
}

/** 市町村の代表点 near から maxKm 以内の候補。ひとつに決まらない(1km より離れた候補が2つ以上)ときは null */
export function matchSchool(
  name: string,
  near: { lat: number; lng: number },
  index: Map<string, OsmPoint[]>,
  maxKm = 35,
): OsmPoint | null {
  const key = schoolNameKey(name);
  if (!key) return null;
  const cands = (index.get(key) ?? []).filter((p) => distanceKm(near, p) <= maxKm);
  if (!cands.length) return null;
  const first = cands[0];
  if (cands.some((c) => distanceKm(first, c) > 1)) return null;
  return first;
}
