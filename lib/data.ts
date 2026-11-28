/**
 * 画面(サーバーコンポーネント)からデータを読む入口。
 * 読み込み時に検査し、エラーがあればビルドを止める(壊れたデータを公開しないため)。
 */
import "server-only";
import { buildMergeIndex } from "./mergedInto";
import { placesDir, readJsonDir, todayJst, DEFAULT_DATA_DIR } from "./files";
import { validatePlaces } from "./validate";
import type { Place } from "./schema";

let cache: Place[] | null = null;

export function loadPlaces(dataDir = DEFAULT_DATA_DIR): Place[] {
  if (cache && dataDir === DEFAULT_DATA_DIR && process.env.NODE_ENV === "production") return cache;
  const { places, issues } = validatePlaces(readJsonDir(placesDir(dataDir), "places"), todayJst());
  const errors = issues.filter((i) => i.level === "error");
  if (errors.length) {
    const lines = errors.map((e) => `  ${e.file}: ${e.message}`).join("\n");
    throw new Error(`data/places にエラーがあります。npm run validate で確認してください。\n${lines}`);
  }
  places.sort((a, b) => a.id.localeCompare(b.id));
  if (dataDir === DEFAULT_DATA_DIR) cache = places;
  return places;
}

let byId: { from: Place[]; map: Map<string, Place> } | null = null;

export function getPlace(id: string): Place | undefined {
  const places = loadPlaces();
  if (byId?.from !== places) byId = { from: places, map: new Map(places.map((p) => [p.id, p])) };
  return byId.map.get(id);
}

let mergeIndex: { from: Place[]; index: ReturnType<typeof buildMergeIndex<Place>> } | null = null;

export function getMergeIndex() {
  const places = loadPlaces();
  if (mergeIndex?.from !== places) mergeIndex = { from: places, index: buildMergeIndex(places) };
  return mergeIndex.index;
}
