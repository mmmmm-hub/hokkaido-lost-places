// MapLibre 6 の worker を public/ にコピーする(npm run dev / build の前に自動で実行)。
// MapLibre 6 は worker の場所を実行時に組み立てるため、バンドラー(Turbopack)が見つけられない。
// node_modules からコピーするので、本体と worker の版は常にそろう。
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const dist = path.dirname(require.resolve("maplibre-gl/package.json")) + "/dist";
const outDir = path.join(process.cwd(), "public", "vendor");
fs.mkdirSync(outDir, { recursive: true });
fs.copyFileSync(path.join(dist, "maplibre-gl-worker.mjs"), path.join(outDir, "maplibre-gl-worker.mjs"));
console.log("copied maplibre-gl-worker.mjs -> public/vendor/");
