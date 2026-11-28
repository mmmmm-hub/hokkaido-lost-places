/**
 * 登録候補(data/queue)の操作。CLI(scripts/queue.ts)と確認画面(/admin/queue)の両方から使う。
 *
 *   pending  → approve(新しい場所として登録) → approved
 *            → merge(既存の場所に統合)       → merged
 *            → reject(見送り)                → rejected
 *
 * 決めた候補もファイルは消さずに残す(あとで「なぜ入れなかったか」を追えるように)。
 */
import fs from "node:fs";
import path from "node:path";
import { candidateToPlace, mergeIntoPlace, type MergeReport, type NewPlaceOptions } from "./merge";
import { placesDir, queueDir, readJsonDir, todayJst, writeJson, DEFAULT_DATA_DIR } from "./files";
import { candidateSchema, placeSchema, PLACE_ID_PATTERN, type Candidate, type Place } from "./schema";

export function listCandidates(dataDir = DEFAULT_DATA_DIR): Candidate[] {
  return readJsonDir(queueDir(dataDir), "queue")
    .map((r) => candidateSchema.safeParse(r.data))
    .filter((r) => r.success)
    .map((r) => r.data)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function readCandidate(id: string, dataDir = DEFAULT_DATA_DIR): Candidate {
  const file = path.join(queueDir(dataDir), `${id}.json`);
  if (!fs.existsSync(file)) throw new Error(`候補 ${id} が見つかりません`);
  return candidateSchema.parse(JSON.parse(fs.readFileSync(file, "utf8")));
}

function readPlace(id: string, dataDir: string): Place {
  const file = path.join(placesDir(dataDir), `${id}.json`);
  if (!fs.existsSync(file)) throw new Error(`場所 ${id} が見つかりません`);
  return placeSchema.parse(JSON.parse(fs.readFileSync(file, "utf8")));
}

function assertPending(c: Candidate) {
  if (c.status !== "pending") throw new Error(`候補 ${c.id} はすでに「${c.status}」です`);
}

function decide(c: Candidate, decision: "approved" | "merged" | "rejected", dataDir: string, extra: { placeId?: string; note?: string }) {
  const updated: Candidate = {
    ...c,
    status: decision,
    review: { decidedAt: new Date().toISOString(), decision, ...extra },
  };
  writeJson(path.join(queueDir(dataDir), `${c.id}.json`), candidateSchema.parse(updated));
}

export function writeCandidate(c: Candidate, dataDir = DEFAULT_DATA_DIR): string {
  const file = path.join(queueDir(dataDir), `${c.id}.json`);
  writeJson(file, candidateSchema.parse(c));
  return file;
}

export function approveAsNew(candidateId: string, opts: NewPlaceOptions, dataDir = DEFAULT_DATA_DIR): Place {
  const c = readCandidate(candidateId, dataDir);
  assertPending(c);
  if (!PLACE_ID_PATTERN.test(opts.id)) throw new Error(`id "${opts.id}" は半角英小文字・数字・ハイフンにしてください`);
  const file = path.join(placesDir(dataDir), `${opts.id}.json`);
  if (fs.existsSync(file)) throw new Error(`id "${opts.id}" はすでに使われています。統合するなら merge を使ってください`);
  const place = candidateToPlace(c, opts, todayJst());
  writeJson(file, place);
  decide(c, "approved", dataDir, { placeId: place.id });
  return place;
}

export function approveMerge(
  candidateId: string,
  placeId: string,
  dataDir = DEFAULT_DATA_DIR,
): { place: Place; report: MergeReport } {
  const c = readCandidate(candidateId, dataDir);
  assertPending(c);
  const original = readPlace(placeId, dataDir);
  const result = mergeIntoPlace(original, { source: c.source, data: c.extracted }, todayJst());
  writeJson(path.join(placesDir(dataDir), `${placeId}.json`), result.place);
  decide(c, "merged", dataDir, { placeId });
  return result;
}

export function rejectCandidate(candidateId: string, note: string, dataDir = DEFAULT_DATA_DIR): void {
  const c = readCandidate(candidateId, dataDir);
  assertPending(c);
  decide(c, "rejected", dataDir, { note: note || "理由の記載なし" });
}
