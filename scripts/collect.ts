/**
 * 収集支援: npm run collect -- <URL> [--text-file <本文.txt>] [--dry-run]
 *
 * 1. URL のページを取得して本文を取り出す(--text-file なら、そのファイルを本文として使う)
 * 2. Claude で場所の項目を取り出す(ANTHROPIC_API_KEY か `ant auth login` が必要)
 * 3. 既存の場所との重複を調べ、data/queue/<id>.json に登録候補として保存する
 *
 * クロールはしない。人が選んだ1ページだけを読む。サイトの利用規約は先に確認すること。
 */
import { createHash } from "node:crypto";
import fs from "node:fs";
import { extractPlace, fetchPage, htmlToText, ExtractionError, PROMPT_VERSION } from "../lib/extract";
import { placesDir, readJsonDir, todayJst } from "../lib/files";
import { findDuplicates } from "../lib/merge";
import { writeCandidate } from "../lib/queue";
import type { Candidate } from "../lib/schema";
import { validatePlaces } from "../lib/validate";

function usage(): never {
  console.error("使い方: npm run collect -- <URL> [--text-file <本文.txt>] [--dry-run]");
  process.exit(2);
}

async function main() {
  const args = process.argv.slice(2);
  const url = args.find((a) => /^https?:\/\//.test(a));
  if (!url) usage();
  const textFileIdx = args.indexOf("--text-file");
  const textFile = textFileIdx >= 0 ? args[textFileIdx + 1] : undefined;
  const dryRun = args.includes("--dry-run");

  const page = textFile
    ? { title: url, siteName: null, text: fs.readFileSync(textFile, "utf8") }
    : htmlToText(await fetchPage(url), url);
  console.log(`本文 ${page.text.length.toLocaleString()} 字: ${page.title}`);

  const result = await extractPlace(page, url);
  if (!result.extracted) {
    console.log("このページは特定の消えた場所の記事ではないと判断されたため、候補にしませんでした。");
    for (const n of result.notes) console.log(`  - ${n}`);
    return;
  }

  const today = todayJst();
  const { places } = validatePlaces(readJsonDir(placesDir(), "places"), today);
  const e = result.extracted;
  const duplicates = findDuplicates(
    { name: e.name, aliases: e.aliases, category: e.category, municipality: e.municipality, coordinates: e.coordinates },
    places,
  );

  const hash = createHash("sha256").update(url).digest("hex").slice(0, 8);
  const candidate: Candidate = {
    id: `${today.replace(/-/g, "")}-${hash}`,
    status: "pending",
    createdAt: new Date().toISOString(),
    source: {
      url,
      title: page.title,
      ...(page.siteName ? { publisher: page.siteName } : {}),
      accessed: today,
    },
    extractor: { model: result.model, promptVersion: PROMPT_VERSION },
    extracted: e,
    evidence: result.evidence,
    notes: result.notes,
    duplicates,
  };

  const unverified = result.evidence.filter((x) => !x.verified).length;
  console.log(`\n候補: ${e.name}(${e.category})`);
  console.log(`  開設 ${e.opened ?? "不明"} / 閉鎖 ${e.closed ?? "不明"} / ${e.municipality ?? "市町村不明"}`);
  if (unverified) console.log(`  注意: 根拠の抜粋 ${unverified} 件が本文に見つかりません。必ず原文で確かめてください`);
  for (const d of duplicates) console.log(`  重複の${d.level === "likely" ? "可能性が高い" : "可能性あり"}: ${d.placeId}(${d.reasons.join("・")})`);
  for (const n of result.notes) console.log(`  メモ: ${n}`);

  if (dryRun) {
    console.log("\n--dry-run のため保存しませんでした。");
    console.log(JSON.stringify(candidate, null, 2));
    return;
  }
  const file = writeCandidate(candidate);
  console.log(`\n保存しました: ${file}`);
  console.log("確認: npm run dev で http://localhost:3141/admin/queue を開くか、npm run queue -- list");
}

main().catch((err) => {
  if (err instanceof ExtractionError) {
    console.error(`抽出できませんでした: ${err.message}`);
  } else {
    console.error(err instanceof Error ? err.message : err);
  }
  process.exit(1);
});
