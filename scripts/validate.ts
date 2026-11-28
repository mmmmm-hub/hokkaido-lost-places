/**
 * データの検査: npm run validate
 * エラーがあれば終了コード1。警告だけなら0(表示はする)。
 *   --strict  警告もエラーとして扱う
 */
import { placesDir, queueDir, readJsonDir, todayJst } from "../lib/files";
import { validateCandidates, validatePlaces, type Issue } from "../lib/validate";

const strict = process.argv.includes("--strict");
const today = todayJst();

const { places, issues } = validatePlaces(readJsonDir(placesDir(), "places"), today);
const queueIssues = validateCandidates(readJsonDir(queueDir(), "queue"));
const all: Issue[] = [...issues, ...queueIssues];

for (const i of all) {
  const mark = i.level === "error" ? "エラー" : "警告  ";
  console.log(`${mark}  data/${i.file}: ${i.message}`);
}

const errors = all.filter((i) => i.level === "error" || (strict && i.level === "warning"));
console.log(
  `\n場所 ${places.length} 件を検査しました。エラー ${all.filter((i) => i.level === "error").length} 件、警告 ${
    all.filter((i) => i.level === "warning").length
  } 件。`,
);
process.exit(errors.length > 0 ? 1 : 0);
