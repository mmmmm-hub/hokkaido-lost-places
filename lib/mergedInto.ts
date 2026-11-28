/**
 * 学校の統合先をたどる。概要の「◯◯に統合された」から統合先の名前を取り、同じ市町村の記録と結びつける。
 * 「定山渓小」のような略した名前も、「◯◯小学校」「◯◯中学校」の記録に当てる。
 */
import { normalizeName } from "./normalize";

type Item = { id: string; name: string; municipality: string; category: string; summary: string };

export function mergedIntoName(summary: string): string | null {
  const m = /([^、。]{1,40}?)に統合された/.exec(summary);
  return m ? m[1].replace(/^.*閉校し、/, "").trim() : null;
}

/** 「◯◯町立」「市立」などを外し、末尾の小・中・高を学校の種類にそろえた比較用の名前 */
function schoolKey(name: string): string {
  let s = normalizeName(name)
    .replace(/^.*?(?:市|町|村|道)立/, "")
    .replace(/^北海道/, "")
    .replace(/〈.*?〉/g, "");
  s = s.replace(/高等学校$|高校$|高$/, "#高").replace(/中学校$|中$/, "#中").replace(/小学校$|小$/, "#小");
  return s;
}

export function resolveMerge<T extends Item>(place: T, all: T[]): { name: string; target: T | null } | null {
  if (place.category !== "school") return null;
  const name = mergedIntoName(place.summary);
  if (!name) return null;
  const key = schoolKey(name);
  const target = all.find((p) => p.id !== place.id && p.category === "school" && p.municipality === place.municipality && schoolKey(p.name) === key) ?? null;
  return { name, target };
}

/** この学校に統合された学校 */
export function mergedFrom<T extends Item>(place: T, all: T[]): T[] {
  if (place.category !== "school") return [];
  return all.filter((p) => p.id !== place.id && p.municipality === place.municipality && resolveMerge(p, all)?.target?.id === place.id);
}

/** 全件の統合関係を一度だけ計算する(詳細ページを数千枚作るとき用) */
export function buildMergeIndex<T extends Item>(all: T[]) {
  const byMuni = new Map<string, T[]>();
  for (const p of all) if (p.category === "school") byMuni.set(p.municipality, [...(byMuni.get(p.municipality) ?? []), p]);
  const to = new Map<string, { name: string; target: T | null }>();
  const from = new Map<string, T[]>();
  for (const group of byMuni.values()) {
    for (const p of group) {
      const r = resolveMerge(p, group);
      if (!r) continue;
      to.set(p.id, r);
      if (r.target) from.set(r.target.id, [...(from.get(r.target.id) ?? []), p]);
    }
  }
  return { to, from };
}
