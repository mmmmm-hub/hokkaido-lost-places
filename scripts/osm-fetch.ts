/**
 * OpenStreetMap(Overpass API)から、北海道の廃線跡と「学校」の名前のついた地物を取ってくる。
 * 1度四方のマスごとに順番に取り、間をあける。取ったマスは .cache/osm/<種類>.jsonl に足していき、
 * 途中で止めても続きから取れる。
 *
 *   npm run osm:fetch            # 廃線跡と学校
 *   npm run osm:fetch -- rails   # 廃線跡だけ
 *
 * データは ODbL(© OpenStreetMap contributors)。使い方は NOTICE.md。
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const DIR = join(process.cwd(), ".cache", "osm");
const UA = "hokkaido-lost-places/0.1 (https://github.com/mmmmm-hub/hokkaido-lost-places)";
const ENDPOINTS = ["https://overpass-api.de/api/interpreter", "https://maps.mail.ru/osm/tools/overpass/api/interpreter"];
export const QUERIES: Record<string, string> = {
  rails: '[out:json][timeout:120];way["railway"~"^(abandoned|disused|razed)$"]({b});out geom tags;',
  schools: '[out:json][timeout:120];nwr["name"~"学校|分校"]({b});out center tags;',
};
const TILES: Array<[number, number]> = [];
for (let lat = 41; lat <= 45; lat++) for (let lng = 139; lng <= 145; lng++) TILES.push([lat, lng]);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
  mkdirSync(DIR, { recursive: true });
  const kinds = process.argv.slice(2).filter((k) => k in QUERIES);
  for (const kind of kinds.length ? kinds : Object.keys(QUERIES)) {
    const out = join(DIR, `${kind}.jsonl`);
    const done = new Set(
      existsSync(out)
        ? readFileSync(out, "utf8").split("\n").filter(Boolean).map((l) => String(JSON.parse(l).tile))
        : [],
    );
    for (const [lat, lng] of TILES) {
      if (done.has(String([lat, lng]))) continue;
      const data = QUERIES[kind].replace("{b}", `${lat},${lng},${lat + 1},${lng + 1}`);
      for (let i = 0; i < 6; i++) {
        try {
          const res = await fetch(ENDPOINTS[i % ENDPOINTS.length], {
            method: "POST",
            headers: { "user-agent": UA, "content-type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({ data }),
            signal: AbortSignal.timeout(150_000),
          });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const json = await res.json();
          appendFileSync(out, JSON.stringify({ tile: [lat, lng], elements: json.elements }) + "\n");
          console.log(kind, lat, lng, json.elements.length);
          break;
        } catch (e) {
          console.log(kind, lat, lng, "やり直し", String(e).slice(0, 60));
          await sleep(30_000 * (i + 1));
        }
      }
      await sleep(5_000);
    }
  }
}

main();
