/**
 * 廃校の一覧記事から学校を取り込む: npm run harvest:schools -- [--dry-run]
 *
 * 一覧には座標がないので、位置は推測しない。coordinates には市町村の代表点を入れ、
 * precision を "municipality" にする(地図にピンを立てず、市町村・検索・一覧から探せる)。
 */
import { createHash } from "node:crypto";
import path from "node:path";
import { placesDir, readJsonDir, todayJst, writeJson } from "../lib/files";
import { normalizeName } from "../lib/normalize";
import { cityCode, regionOfCode } from "../lib/municipalities";
import { placeSchema } from "../lib/schema";
import { parseSchoolList } from "../lib/schoolList";
import { validatePlaces } from "../lib/validate";

const UA = { "user-agent": "hokkaido-lost-places-harvester/0.1 (https://github.com/mmmmm-hub/hokkaido-lost-places)" };
const LISTS = [
  { title: "北海道小学校の廃校一覧", kind: "小学校" },
  { title: "北海道中学校の廃校一覧", kind: "中学校" },
  { title: "北海道高等学校の廃校一覧", kind: "高校" },
];
const dryRun = process.argv.includes("--dry-run");
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function get(url: string): Promise<Response> {
  for (let i = 0; i < 6; i++) {
    await sleep(1100);
    const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(30_000) }).catch(() => null);
    if (res?.ok) return res;
    await sleep(5000 * (i + 1));
  }
  throw new Error(`取得できません: ${url}`);
}

/** 市町村名 → コードと代表点(国土地理院) */
async function municipalityTable() {
  const js = await (await get("https://maps.gsi.go.jp/js/muni.js")).text();
  const table = new Map<string, number>();
  for (const m of js.matchAll(/'1,北海道,(\d+),([^']+)'/g)) {
    const code = cityCode(Number(m[1]));
    table.set(code === 1100 ? "札幌市" : m[2].replace(/\s/g, "").replace(/^.*郡/, ""), code);
  }
  return table;
}

async function main() {
  const today = todayJst();
  const { places: existing } = validatePlaces(readJsonDir(placesDir(), "places"), today);
  const known = new Set(existing.filter((p) => p.category === "school").map((p) => `${p.municipality}|${normalizeName(p.name)}`));
  const codes = await municipalityTable();
  const points = new Map<string, { lat: number; lng: number }>();
  let added = 0;
  const skipped: Record<string, number> = {};
  const skip = (why: string) => (skipped[why] = (skipped[why] ?? 0) + 1);

  for (const list of LISTS) {
    const api = `https://ja.wikipedia.org/w/api.php?${new URLSearchParams({ action: "parse", page: list.title, prop: "wikitext", redirects: "1", format: "json", formatversion: "2" })}`;
    const schools = parseSchoolList((await (await get(api)).json()).parse.wikitext);
    console.log(`${list.title}: ${schools.length} 校を読み取り`);
    for (const s of schools) {
      const code = codes.get(s.municipality);
      const region = code ? regionOfCode(code) : null;
      if (!region) {
        skip("市町村が分からない");
        continue;
      }
      const key = `${s.municipality}|${normalizeName(s.name)}`;
      if (known.has(key)) {
        skip("登録済み・同名");
        continue;
      }
      let point = points.get(s.municipality);
      if (!point) {
        const found = await (await get(`https://msearch.gsi.go.jp/address-search/AddressSearch?q=${encodeURIComponent(`北海道${s.municipality}`)}`)).json();
        const c = found[0]?.geometry?.coordinates;
        if (!c) {
          skip("市町村の位置が分からない");
          continue;
        }
        point = { lat: Math.round(c[1] * 1e4) / 1e4, lng: Math.round(c[0] * 1e4) / 1e4 };
        points.set(s.municipality, point);
      }
      known.add(key);
      const id = `school-l${createHash("sha1").update(key).digest("hex").slice(0, 10)}`;
      const merged = s.mergedInto ? `し、${s.mergedInto}に統合された` : "した";
      const place = placeSchema.parse({
        id,
        name: s.name,
        category: "school",
        region,
        municipality: s.municipality,
        coordinates: { ...point, precision: "municipality" },
        opened: null,
        closed: s.closed,
        summary: `${s.municipality}にあった${s.name.endsWith("分校") ? "分校" : list.kind}。${s.closed}年に閉校${merged}。`,
        currentStatus: "今のようすは、まだ確認していません。",
        timeline: [{ date: s.closed, label: s.mergedInto ? `閉校(${s.mergedInto}に統合)` : "閉校", sourceIds: ["s1"] }],
        sources: [{ id: "s1", title: `${list.title} - Wikipedia`, url: `https://ja.wikipedia.org/wiki/${list.title}`, publisher: "ウィキペディア日本語版", accessed: today }],
        tags: [list.kind],
        review: "auto",
        createdAt: today,
        updatedAt: today,
      });
      if (!dryRun) writeJson(path.join(placesDir(), `${id}.json`), place);
      added++;
    }
  }
  console.log(`追加 ${added} 校${dryRun ? "(--dry-run)" : ""}`);
  console.log("見送り:", skipped);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
