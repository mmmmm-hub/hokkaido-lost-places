/**
 * 場所が市町村までしか分からない学校(precision: municipality)に、OpenStreetMap の
 * 「旧◯◯小学校」「◯◯小学校跡」「閉校記念碑」などの位置を当てる。当てたものは approximate にし、
 * 出典に OpenStreetMap の地物を足す。
 *
 *   npm run osm:fetch -- schools
 *   npm run osm:schools            # 書き換える
 *   npm run osm:schools -- --dry   # 数だけ見る
 *
 * 今も使われている学校(amenity=school で「旧」「跡」などが付かないもの)には当てない。
 * 統合で同じ名前の学校が今もあることがあり、取り違えるため。
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { placesDir, readJsonDir, todayJst } from "../lib/files";
import type { Place } from "../lib/schema";
import { buildOsmIndex, matchSchool, type OsmPoint } from "../lib/schoolMatch";

const dry = process.argv.includes("--dry");
const src = process.argv.find((a) => a.endsWith(".jsonl")) ?? join(process.cwd(), ".cache", "osm", "schools.jsonl");

type El = { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> };

/** 閉じた学校の跡らしい地物か */
function closedLike(tags: Record<string, string>): boolean {
  const name = tags.name ?? "";
  if (/^旧|跡|碑|記念|閉校|廃校/.test(name)) return true;
  if (tags.historic || tags["disused:amenity"] || tags["abandoned:amenity"] || tags["was:amenity"]) return true;
  // 学校として使われていない建物(公民館・体験施設など)に元の名前が残っているもの
  return Boolean(tags.amenity && tags.amenity !== "school" && tags.amenity !== "kindergarten" && tags.amenity !== "college");
}

const seen = new Set<string>();
const points: OsmPoint[] = [];
for (const row of readFileSync(src, "utf8").split("\n").filter(Boolean)) {
  for (const el of JSON.parse(row).elements as El[]) {
    const id = `${el.type}/${el.id}`;
    const pos = el.center ?? (el.lat !== undefined && el.lon !== undefined ? { lat: el.lat, lon: el.lon } : null);
    if (seen.has(id) || !pos || !el.tags?.name || !closedLike(el.tags)) continue;
    seen.add(id);
    points.push({ id, name: el.tags.name, lat: pos.lat, lng: pos.lon });
  }
}
const index = buildOsmIndex(points);

const today = todayJst();
const used = new Map<string, string>();
let matched = 0;
const records = readJsonDir(placesDir(), "data/places").map((r) => ({ file: r.file, place: r.data as Place }));
const targets = records.filter((r) => r.place.category === "school" && r.place.coordinates.precision === "municipality");
const hits: Array<{ file: string; place: Place; osm: OsmPoint }> = [];
for (const r of targets) {
  const osm = matchSchool(r.place.name, r.place.coordinates, index);
  if (!osm) continue;
  // 同じ地物を2つの学校に当てない(どちらが正しいか分からないので、両方やめる)
  if (used.has(osm.id)) {
    used.set(osm.id, "");
    continue;
  }
  used.set(osm.id, r.place.id);
  hits.push({ ...r, osm });
}

for (const { file, place, osm } of hits) {
  if (used.get(osm.id) !== place.id) continue;
  matched++;
  if (dry) continue;
  const sid = `s${place.sources.length + 1}`;
  const next: Place = {
    ...place,
    coordinates: { lat: Math.round(osm.lat * 1e5) / 1e5, lng: Math.round(osm.lng * 1e5) / 1e5, precision: "approximate" },
    sources: [
      ...place.sources,
      {
        id: sid,
        title: `${osm.name} - OpenStreetMap`,
        url: `https://www.openstreetmap.org/${osm.id}`,
        publisher: "OpenStreetMap",
        accessed: today,
        note: "位置",
      },
    ],
    updatedAt: today,
  };
  writeFileSync(join(process.cwd(), file), JSON.stringify(next, null, 2) + "\n");
}

console.log(`OSM の跡らしい地物 ${points.length} 件 / 市町村までの学校 ${targets.length} 件 / 位置を当てた ${matched} 件${dry ? "(--dry なので書き換えていない)" : ""}`);
