/**
 * ウィキペディア日本語版のカテゴリから、消えた場所の記録を一括で取り込む。
 *   npm run harvest -- [--limit 200] [--dry-run] [--wikidata]
 *   --wikidata: ウィキデータで「北海道内・廃止日あり・座標あり」の項目(学校・施設など)も候補に足す
 *
 * 取り込むのは「閉鎖の日付」と「北海道内の座標」が記事から読める場所だけ。
 * - 日付と路線名は記事の情報欄(Infobox)から読む
 * - 市町村と振興局は、座標から国土地理院の逆ジオコーダーで今の市町村を求める
 * - 写真は記事の代表画像のうち、Wikimedia Commons の自由なライセンスのものだけ(配布元の画像を直接表示する)
 * - 概要は日付と路線名から決まった形で作る(記事の文章は写さない)
 * - すでにある記録と同じ場所らしいものは取り込まない
 * 取り込んだ記録は review: "auto"(人の確認前)になる。
 */
import path from "node:path";
import { CATEGORIES, type CategoryId } from "../lib/categories";
import { compareDates, isValidPartialDate, yearOf } from "../lib/dates";
import { placesDir, readJsonDir, todayJst, writeJson } from "../lib/files";
import { findDuplicates } from "../lib/merge";
import { cityCode, regionOfCode } from "../lib/municipalities";
import { HOKKAIDO_BOUNDS } from "../lib/regions";
import { placeSchema, type Place } from "../lib/schema";
import { validatePlaces } from "../lib/validate";
import { dateField, infobox, kanaFromLead, plain } from "../lib/wikitext";

// Wikimedia の決まりに合わせ、何のための取得かが分かる名前を付ける
const UA = { "user-agent": "hokkaido-lost-places-harvester/0.1 (https://github.com/mmmmm-hub/hokkaido-lost-places)" };
/** noun は概要の「〇〇にあった□□」の□□。全国のカテゴリも、座標が北海道内のものだけが残る */
const SOURCES: Array<{ category: string; as: CategoryId; depth: number; noun?: string }> = [
  { category: "北海道の廃駅", as: "railway", depth: 2 },
  { category: "北海道の炭鉱", as: "mine", depth: 1 },
  { category: "北海道の鉱山", as: "mine", depth: 1 },
  { category: "日本の廃鉱山", as: "mine", depth: 1 },
  { category: "北海道の廃校", as: "school", depth: 2 },
  { category: "北海道の公立高等学校 (廃止)", as: "school", depth: 1, noun: "高校" },
  { category: "北海道の私立高等学校 (廃止)", as: "school", depth: 1, noun: "高校" },
  { category: "北海道の公立中学校 (廃止)", as: "school", depth: 1, noun: "中学校" },
  { category: "北海道の公立小学校 (廃止)", as: "school", depth: 1, noun: "小学校" },
  { category: "北海道の大学 (廃止)", as: "school", depth: 1, noun: "大学" },
  { category: "北海道の私立専修学校 (廃止)", as: "school", depth: 1, noun: "専修学校" },
  { category: "北海道の旧制教育機関", as: "school", depth: 1 },
  { category: "北海道の廃村", as: "settlement", depth: 1 },
  { category: "北海道の閉園した遊園地", as: "facility", depth: 1, noun: "遊園地" },
  { category: "北海道のテーマパーク", as: "facility", depth: 1, noun: "テーマパーク" },
  { category: "北海道の商業施設 (廃止)", as: "facility", depth: 1, noun: "商業施設" },
  { category: "北海道のショッピングセンター (廃止)", as: "facility", depth: 1, noun: "ショッピングセンター" },
  { category: "かつて存在した日本の百貨店", as: "facility", depth: 1, noun: "百貨店" },
  { category: "北海道の博物館 (廃止)", as: "facility", depth: 1, noun: "博物館" },
  { category: "北海道の博物館", as: "facility", depth: 1, noun: "博物館" },
  { category: "かつて存在した北海道の映画館", as: "facility", depth: 1, noun: "映画館" },
  { category: "かつて存在した北海道のホテル", as: "facility", depth: 1, noun: "ホテル" },
  { category: "かつて存在したスキー場", as: "facility", depth: 1, noun: "スキー場" },
  { category: "廃止された日本の空港", as: "facility", depth: 1, noun: "空港" },
  { category: "かつて存在した日本の劇場", as: "facility", depth: 1, noun: "劇場" },
  { category: "北海道の郵便局 (廃止)", as: "facility", depth: 1, noun: "郵便局" },
  { category: "日本の廃墟", as: "facility", depth: 1 },
  { category: "日本の廃橋", as: "facility", depth: 1, noun: "橋" },
  { category: "北海道の遊園地 (閉園)", as: "facility", depth: 1, noun: "遊園地" },
  { category: "北海道の医療機関 (廃止)", as: "facility", depth: 1, noun: "病院" },
  { category: "かつて存在した北海道のスキー場", as: "facility", depth: 1, noun: "スキー場" },
  { category: "かつて存在した北海道のショッピングセンター", as: "facility", depth: 1, noun: "ショッピングセンター" },
  { category: "かつて存在した北海道のスーパーマーケット", as: "facility", depth: 1, noun: "スーパー" },
  { category: "かつて存在した日本の映画館", as: "facility", depth: 2, noun: "映画館" },
  { category: "かつて存在した日本のホテル", as: "facility", depth: 2, noun: "ホテル" },
  { category: "北海道の学校 (廃止)", as: "school", depth: 2 },
  { category: "北海道の廃止された町・字", as: "settlement", depth: 1, noun: "集落" },
];
const OPEN_KEYS: Record<CategoryId, string[]> = {
  railway: ["開業"],
  mine: ["開山", "開坑", "開鉱", "操業開始", "開業", "設立"],
  school: ["開校", "設立", "創立", "設置"],
  facility: ["開園", "開業", "開館", "開設", "開店", "開場", "竣工", "供用開始", "設立"],
  settlement: ["成立", "設置"],
  town: [],
};
const CLOSE_KEYS: Record<CategoryId, string[]> = {
  railway: ["廃止"],
  mine: ["閉山", "閉鉱", "廃止", "閉鎖"],
  school: ["閉校", "廃校", "廃止", "閉学"],
  facility: ["閉園", "閉館", "閉鎖", "廃止", "閉店", "閉場", "営業終了", "解体", "供用終了"],
  settlement: ["廃村", "消滅", "無人"],
  town: [],
};
/** 冒頭の文から閉鎖の年を読むときの言葉 */
const LEAD_CLOSE: Record<CategoryId, string> = {
  railway: "廃止|廃駅",
  mine: "閉山",
  school: "閉校|廃校",
  facility: "閉園|閉館|閉店|閉鎖|営業を終了|廃止|解体",
  settlement: "無人|廃村|水没",
  town: "",
};
const FREE = /^(CC0|Public domain|PD|CC BY(-SA)? \d|CC-BY(-SA)?-\d|Attribution)/i;

const args = process.argv.slice(2);
const limit = Number(args[args.indexOf("--limit") + 1]) || Infinity;
const dryRun = args.includes("--dry-run");
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

let last = 0;
async function getJson(url: string): Promise<any> {
  for (let i = 0; i < 8; i++) {
    // 1秒に1回まで(並列にしない)
    const wait = last + 1000 - Date.now();
    if (wait > 0) await sleep(wait);
    last = Date.now();
    let retryAfter = 0;
    try {
      const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(30_000) });
      if (res.ok) return await res.json();
      retryAfter = Number(res.headers.get("retry-after")) || 0;
    } catch {
      // 通信の失敗はもう一度
    }
    await sleep(Math.max(retryAfter * 1000, 5000 * 2 ** i));
  }
  throw new Error(`取得できません: ${url}`);
}

const wiki = (p: Record<string, string | number>) =>
  getJson(`https://ja.wikipedia.org/w/api.php?${new URLSearchParams({ ...p, format: "json", formatversion: "2" } as Record<string, string>)}`);

interface WdFacts {
  qid: string;
  start: string | null;
  end: string | null;
}

/** ウィキデータの時刻を部分日付に(精度 9=年, 10=月, 11=日) */
function wdDate(value: string | undefined, precision: string | undefined): string | null {
  if (!value) return null;
  const m = /^\+?(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!m) return null;
  const p = Number(precision);
  return p >= 11 ? `${m[1]}-${m[2]}-${m[3]}` : p === 10 ? `${m[1]}-${m[2]}` : m[1];
}

/** 学校・施設などの候補(合併でなくなった市町村は除く) */
async function wikidataCandidates(): Promise<Array<{ title: string; as: CategoryId; wd: WdFacts }>> {
  const q = `SELECT ?item ?article ?typeLabel ?end ?endP ?start ?startP WHERE {
    ?item wdt:P131+ wd:Q1037393 ; wdt:P625 ?c ; p:P576/psv:P576 [ wikibase:timeValue ?end ; wikibase:timePrecision ?endP ] .
    OPTIONAL { ?item p:P571/psv:P571 [ wikibase:timeValue ?start ; wikibase:timePrecision ?startP ] }
    OPTIONAL { ?item wdt:P31 ?type }
    ?article schema:about ?item ; schema:isPartOf <https://ja.wikipedia.org/> .
    SERVICE wikibase:label { bd:serviceParam wikibase:language "ja". }
  }`;
  const d = await getJson(`https://query.wikidata.org/sparql?${new URLSearchParams({ query: q, format: "json" })}`);
  const byItem = new Map<string, { title: string; types: string[]; wd: WdFacts }>();
  for (const b of d.results.bindings) {
    const qid = b.item.value.split("/").pop();
    const title = decodeURIComponent(b.article.value.split("/wiki/")[1]).replace(/_/g, " ");
    const cur = byItem.get(qid) ?? {
      title,
      types: [] as string[],
      wd: { qid, start: wdDate(b.start?.value, b.startP?.value), end: wdDate(b.end?.value, b.endP?.value) },
    };
    if (b.typeLabel?.value) cur.types.push(b.typeLabel.value);
    byItem.set(qid, cur);
  }
  const out: Array<{ title: string; as: CategoryId; wd: WdFacts }> = [];
  for (const { title, types, wd } of byItem.values()) {
    const t = types.join(" ");
    if (/市区町村|自治体|郡/.test(t)) continue;
    const as: CategoryId = /学校|大学|学園|専修|カレッジ/.test(t) ? "school" : /駅|仮乗降場|信号場/.test(t) ? "railway" : /炭鉱|鉱山/.test(t) ? "mine" : "facility";
    out.push({ title, as, wd });
  }
  return out;
}

async function members(category: string, depth: number, seen = new Set<string>()): Promise<string[]> {
  if (seen.has(category)) return [];
  seen.add(category);
  const pages: string[] = [];
  let cont: Record<string, string> = {};
  for (;;) {
    const d = await wiki({ action: "query", list: "categorymembers", cmtitle: `Category:${category}`, cmlimit: 500, ...cont });
    for (const m of d.query?.categorymembers ?? []) {
      if (m.ns === 0) pages.push(m.title);
      else if (m.ns === 14 && depth > 0) pages.push(...(await members(m.title.replace(/^Category:/, ""), depth - 1, seen)));
    }
    if (!d.continue) break;
    cont = d.continue;
  }
  return pages;
}

let muniNames: Map<number, string> | null = null;
async function municipalityAt(lat: number, lng: number): Promise<{ name: string; code: number } | null> {
  if (!muniNames) {
    const js = await (await fetch("https://maps.gsi.go.jp/js/muni.js", { headers: UA })).text();
    muniNames = new Map();
    for (const m of js.matchAll(/'1,北海道,(\d+),([^']+)'/g)) muniNames.set(Number(m[1]), m[2].replace(/\s/g, ""));
  }
  const r = await getJson(`https://mreversegeocoder.gsi.go.jp/reverse-geocoder/LonLatToAddress?lat=${lat}&lon=${lng}`);
  const code = Number(r.results?.muniCd);
  if (!code || code < 1000 || code >= 2000) return null;
  const c = cityCode(code);
  const name = c === 1100 ? "札幌市" : muniNames.get(c);
  return name ? { name, code: c } : null;
}

async function main() {
  const today = todayJst();
  const { places: existing } = validatePlaces(readJsonDir(placesDir(), "places"), today);
  const usedIds = new Set(existing.map((p) => p.id));
  const knownUrls = new Set(existing.flatMap((p) => p.sources.map((s) => decodeURIComponent(s.url))));

  const queue: Array<{ title: string; as: CategoryId; noun?: string; wd?: WdFacts; mixed?: boolean }> = [];
  const seen = new Set<string>();
  for (const s of SOURCES) {
    for (const t of await members(s.category, s.depth)) {
      if (!seen.has(t)) queue.push({ title: t, as: s.as, noun: s.noun, mixed: !/廃|閉|かつて|旧制/.test(s.category) });
      seen.add(t);
    }
  }
  if (args.includes("--wikidata")) {
    for (const c of await wikidataCandidates()) {
      const hit = queue.find((x) => x.title === c.title);
      if (hit) hit.wd = c.wd;
      else {
        queue.push(c);
        seen.add(c.title);
      }
    }
  }
  console.log(`候補 ${queue.length} 件`);

  const added: Place[] = [];
  const skipped: Record<string, number> = {};
  const skip = (why: string) => (skipped[why] = (skipped[why] ?? 0) + 1);

  for (let i = 0; i < queue.length && added.length < limit; i += 50) {
    const batch = queue.slice(i, i + 50);
    const d = await wiki({
      action: "query",
      maxlag: 5,
      titles: batch.map((b) => b.title).join("|"),
      prop: "revisions|coordinates|pageimages|extracts|pageprops",
      rvprop: "content",
      rvslots: "main",
      piprop: "name",
      pilimit: 50,
      colimit: 50,
      exintro: 1,
      explaintext: 1,
      exlimit: 20,
    });
    // 記事に座標がないものは、ウィキデータの座標(P625)で補う
    const needCoord = (d.query?.pages ?? []).filter((p: any) => !p.coordinates && p.pageprops?.wikibase_item);
    const wdCoords = new Map<string, { lat: number; lon: number }>();
    if (needCoord.length) {
      const ents = await getJson(
        `https://www.wikidata.org/w/api.php?${new URLSearchParams({
          action: "wbgetentities",
          ids: needCoord.map((p: any) => p.pageprops.wikibase_item).join("|"),
          props: "claims",
          format: "json",
        })}`,
      );
      for (const [id, e] of Object.entries<any>(ents.entities ?? {})) {
        const v = e.claims?.P625?.[0]?.mainsnak?.datavalue?.value;
        if (v) wdCoords.set(id, { lat: v.latitude, lon: v.longitude });
      }
    }
    // extracts は一度に20件までなので、残りは個別に読む必要はない(読みは本文の情報欄からも取れる)
    for (const page of d.query?.pages ?? []) {
      if (added.length >= limit) break;
      const item = batch.find((b) => b.title === page.title);
      const as = item?.as ?? "facility";
      const noun = item?.noun;
      const wd = item?.wd;
      const url = `https://ja.wikipedia.org/wiki/${page.title.replace(/ /g, "_")}`;
      if (knownUrls.has(url) || knownUrls.has(url.replace(/_/g, " "))) {
        skip("取り込み済み");
        continue;
      }
      if (page.pageprops && "disambiguation" in page.pageprops) {
        skip("曖昧さ回避");
        continue;
      }
      const text: string = page.revisions?.[0]?.slots?.main?.content ?? "";
      const box = infobox(text);
      // 情報欄 → 冒頭の文 の順に閉鎖の日付を探す
      const leadText = plain(text.split(/\n==/)[0].replace(/\{\{[\s\S]*?\}\}\n/, "")).normalize("NFKC");
      const leadClose = new RegExp(`((?:18|19|20)\\d{2})年(?:[(（][^)）]*[)）])?(?:(\\d{1,2})月(?:(\\d{1,2})日)?)?[^。]{0,25}?(?:${LEAD_CLOSE[as]})`).exec(leadText);
      const fromLead = leadClose
        ? [leadClose[1], leadClose[2]?.padStart(2, "0"), leadClose[2] && leadClose[3]?.padStart(2, "0")].filter(Boolean).join("-")
        : null;
      // 今も開いているものがまざるカテゴリ(「北海道の博物館」など)では、冒頭の文の年を閉鎖と読まない。
      // 開館の年を閉館と読み違えることが多かった
      const boxClosed = dateField(box, CLOSE_KEYS[as]) ?? (item?.mixed ? null : fromLead);
      // 情報欄にないときだけウィキデータの値を使い、出典にウィキデータを足す
      const fromWd = !boxClosed && Boolean(wd?.end);
      const opened = fromWd ? (wd?.start ?? null) : dateField(box, OPEN_KEYS[as]);
      const closed = boxClosed ?? wd?.end ?? null;
      if (!closed || !isValidPartialDate(closed) || (opened && (!isValidPartialDate(opened) || compareDates(opened, closed) > 0))) {
        skip("閉鎖の日付が読めない");
        continue;
      }
      // 冒頭の文から読んだ閉鎖が開設と同じ年なら、開設の文を読み違えた可能性が高いので取り込まない
      if (closed === fromLead && !dateField(box, CLOSE_KEYS[as]) && opened && opened.slice(0, 4) === closed.slice(0, 4)) {
        skip("閉鎖の日付があやしい");
        continue;
      }
      if ((yearOf(closed) ?? 9999) > Number(today.slice(0, 4))) {
        skip("閉鎖が未来");
        continue;
      }
      const co = page.coordinates?.[0] ?? wdCoords.get(page.pageprops?.wikibase_item);
      if (!co || co.lat < HOKKAIDO_BOUNDS.minLat || co.lat > HOKKAIDO_BOUNDS.maxLat || co.lon < HOKKAIDO_BOUNDS.minLng || co.lon > HOKKAIDO_BOUNDS.maxLng) {
        skip("北海道の座標がない");
        continue;
      }
      const muni = await municipalityAt(co.lat, co.lon);
      await sleep(200);
      const region = muni && regionOfCode(muni.code);
      if (!muni || !region) {
        skip("市町村が分からない");
        continue;
      }
      const name = page.title.replace(/\s*\(.*\)$/, "");
      const line = as === "railway" ? plain(box["所属路線"] ?? box["路線"] ?? "").split(/[\s、,]/)[0] || null : null;
      const coordinates = { lat: Math.round(co.lat * 1e5) / 1e5, lng: Math.round(co.lon * 1e5) / 1e5 };

      const dup = findDuplicates({ name, aliases: [], category: as, municipality: muni.name, coordinates }, [...existing, ...added]);
      if (dup.some((m) => m.level === "likely")) {
        skip("同じ場所が登録済み");
        continue;
      }

      // id: 記事の Wikidata 番号を使う(日本語の名前はローマ字にできないため)
      const qid = (page.pageprops?.wikibase_item as string | undefined)?.toLowerCase();
      const base = `${as}-${qid ?? `p${page.pageid}`}`;
      if (usedIds.has(base)) {
        skip("id の重複");
        continue;
      }

      let photo: Place["photo"];
      if (page.pageimage) {
        const info = await getJson(
          `https://commons.wikimedia.org/w/api.php?${new URLSearchParams({
            action: "query",
            titles: `File:${page.pageimage}`,
            prop: "imageinfo",
            iiprop: "url|extmetadata",
            iiurlwidth: "640",
            format: "json",
            formatversion: "2",
          })}`,
        );
        const ii = info.query?.pages?.[0]?.imageinfo?.[0];
        const meta = ii?.extmetadata ?? {};
        const license = plain(meta.LicenseShortName?.value ?? "");
        const artist = plain(meta.Artist?.value ?? "").replace(/\(talk\)|\(会話\)/g, "").replace(/\s+/g, " ").trim().slice(0, 40) || "投稿者名の記載なし";
        if (ii?.thumburl && FREE.test(license) && /\.(jpe?g|png)$/i.test(page.pageimage)) {
          photo = { src: ii.thumburl.split("?")[0], alt: `${name}の写真`, credit: `${artist} / ${license}`, url: ii.descriptionurl };
        }
        await sleep(200);
      }

      const cat = CATEGORIES[as];
      const y = (v: string | null) => (v ? `${v.slice(0, 4)}年` : null);
      const kind = /信号場$/.test(name) ? "信号場" : /仮乗降場$/.test(name) ? "仮乗降場" : "駅";
      const what = as === "railway" ? `${line ? `${line}の` : ""}${kind}` : `${muni.name}にあった${noun ?? (as === "mine" ? "鉱山" : as === "school" ? "学校" : as === "settlement" ? "集落" : "施設")}`;
      const summary = `${what}。${opened ? `${y(opened)}に${cat.openedVerb}し、` : ""}${y(closed)}に${as === "railway" ? "廃止された" : `${cat.closedVerb}した`}。`;
      const sid = fromWd ? "s2" : "s1";
      const timeline = [
        ...(opened ? [{ date: opened, label: cat.openedVerb, sourceIds: [sid] }] : []),
        { date: closed, label: cat.closedVerb, sourceIds: [sid] },
      ];
      const lead: string = page.extract ?? "";
      const yomi = plain(box["よみがな"] ?? box["読み"] ?? box["ふりがな"] ?? "").replace(/[\s・]/g, "");
      const kana = /^[ぁ-んー]{2,40}$/.test(yomi) ? yomi : kanaFromLead(lead);
      const place = placeSchema.parse({
        id: base,
        name,
        ...(kana ? { kana } : {}),
        aliases: [],
        category: as,
        region,
        municipality: muni.name,
        coordinates: { ...coordinates, precision: "approximate" },
        opened,
        closed,
        summary,
        currentStatus: "今のようすは、まだ確認していません。",
        timeline,
        ...(photo ? { photo } : {}),
        // 位置は s1 の記事による
        sources: [
          { id: "s1", title: `${page.title} - Wikipedia`, url, publisher: "ウィキペディア日本語版", accessed: today, ...(fromWd ? { note: "名前と位置の出典" } : {}) },
          ...(fromWd && wd
            ? [{ id: "s2", title: `${wd.qid} - Wikidata`, url: `https://www.wikidata.org/wiki/${wd.qid}`, publisher: "ウィキデータ", accessed: today }]
            : []),
        ],
        disputes: [],
        tags: line ? [line] : [],
        review: "auto",
        createdAt: today,
        updatedAt: today,
      });
      added.push(place);
      usedIds.add(base);
      if (!dryRun) writeJson(path.join(placesDir(), `${place.id}.json`), place);
    }
    process.stdout.write(`\r${Math.min(i + 50, queue.length)}/${queue.length} 件を見て ${added.length} 件を追加`);
  }
  console.log(`\n追加 ${added.length} 件(写真あり ${added.filter((p) => p.photo).length} 件)${dryRun ? "(--dry-run のため保存していません)" : ""}`);
  console.log("見送り:", skipped);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
