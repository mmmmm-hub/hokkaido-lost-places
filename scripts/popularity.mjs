// 人気順の元データを作る: 各記録の出典のウィキペディア記事の、直近12か月の閲覧数を data/popularity.json に書く。
// 使い方: node scripts/popularity.mjs   (このサイトの閲覧数ではない。サイト内の人気は DB が必要)
import fs from "node:fs";

const dir = "data/places";
const now = new Date();
const ym = (d) => `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, "0")}0100`;
const end = ym(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)));
const start = ym(new Date(Date.UTC(now.getUTCFullYear() - 1, now.getUTCMonth(), 1)));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const views = {};
for (const file of fs.readdirSync(dir).filter((f) => f.endsWith(".json"))) {
  const place = JSON.parse(fs.readFileSync(`${dir}/${file}`, "utf8"));
  // 一覧記事の閲覧数は、個々の場所の人気ではないので数えない
  const source = place.sources.find((s) => s.url.startsWith("https://ja.wikipedia.org/wiki/") && !s.title.includes("一覧"));
  if (!source) continue;
  const title = encodeURIComponent(decodeURIComponent(source.url.split("/wiki/")[1]));
  const url = `https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/ja.wikipedia/all-access/user/${title}/monthly/${start}/${end}`;
  for (let i = 0; i < 4; i++) {
    const res = await fetch(url, { headers: { "user-agent": "archive-research/0.1" } });
    if (res.ok) {
      views[place.id] = (await res.json()).items.reduce((sum, x) => sum + x.views, 0);
      break;
    }
    if (res.status === 404) break;
    await sleep(5000 * (i + 1));
  }
  await sleep(300);
}
fs.writeFileSync("data/popularity.json", `${JSON.stringify({ source: "ja.wikipedia pageviews", from: start.slice(0, 6), to: end.slice(0, 6), views }, null, 2)}\n`);
console.log(`${Object.keys(views).length} 件`);
