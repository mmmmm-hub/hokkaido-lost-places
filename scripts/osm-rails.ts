/**
 * .cache/osm/rails.jsonl(npm run osm:fetch で取ったもの)から、地図に引く廃線跡 public/data/rails.geojson を作る。
 * - 北海道の外(青森)の線は外す
 * - 線の名前を、このサイトの路線名(駅の tags の先頭)にそろえて properties.line に入れる
 * - 点を間引いて、ファイルを小さくする
 *
 *   npm run osm:rails
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { placesDir, readJsonDir } from "../lib/files";
import type { Place } from "../lib/schema";
import { simplifyLine, lineNameOf, isHokkaido } from "../lib/rails";

const src = process.argv[2] ?? join(process.cwd(), ".cache", "osm", "rails.jsonl");
const lines = [...new Set(readJsonDir(placesDir(), "data/places").map((x) => x.data as Place).filter((p) => p.category === "railway" && p.tags[0]).map((p) => p.tags[0]))];

type Way = { id: number; tags?: Record<string, string>; geometry?: Array<{ lat: number; lon: number }> };
const seen = new Set<number>();
const features: object[] = [];
const named = new Map<string, number>();

for (const row of readFileSync(src, "utf8").split("\n").filter(Boolean)) {
  for (const way of JSON.parse(row).elements as Way[]) {
    if (seen.has(way.id) || !way.geometry || way.geometry.length < 2) continue;
    seen.add(way.id);
    const pts = way.geometry.map((g) => [g.lon, g.lat] as [number, number]);
    if (!isHokkaido(pts)) continue;
    const t = way.tags ?? {};
    // 路面電車・工場の引き込み線などは、名前が合わなくても引く(名前は付けない)
    const line = lineNameOf([t.name, t.old_name, t["was:name"], t["railway:historic:name"]], lines) ?? "";
    if (line) named.set(line, (named.get(line) ?? 0) + 1);
    features.push({
      type: "Feature",
      properties: { line },
      geometry: { type: "LineString", coordinates: simplifyLine(pts, 0.00015).map(([x, y]) => [Math.round(x * 1e5) / 1e5, Math.round(y * 1e5) / 1e5]) },
    });
  }
}

const out = join(process.cwd(), "public", "data", "rails.geojson");
mkdirSync(join(process.cwd(), "public", "data"), { recursive: true });
writeFileSync(out, JSON.stringify({ type: "FeatureCollection", features }));
console.log(`線 ${features.length} 本、路線名が付いたもの ${[...named.values()].reduce((a, b) => a + b, 0)} 本(${named.size} 路線)`);
console.log(`路線名が付かなかった路線: ${lines.filter((l) => !named.has(l)).join("、")}`);
