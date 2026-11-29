/**
 * データの検査。`npm run validate` とテストの両方から使う。
 * スキーマ(lib/schema.ts)で形を見たあと、ファイルをまたぐ決まりごとを確かめる。
 */
import { compareDates, isValidPartialDate, yearOf } from "./dates";
import { findDuplicates } from "./merge";
import { coreName } from "./normalize";
import { HOKKAIDO_BOUNDS } from "./regions";
import { candidateSchema, placeSchema, type Place } from "./schema";

export interface Issue {
  file: string;
  level: "error" | "warning";
  message: string;
}

export interface RawRecord {
  /** data/ からの相対パス(例: places/kofuku-station.json) */
  file: string;
  data: unknown;
}

function baseId(file: string): string {
  return file.replace(/\\/g, "/").split("/").pop()!.replace(/\.json$/, "");
}

export function validatePlaces(records: RawRecord[], today: string): { places: Place[]; issues: Issue[] } {
  const issues: Issue[] = [];
  const places: Place[] = [];
  const seen = new Map<string, string>();
  const err = (file: string, message: string) => issues.push({ file, level: "error", message });
  const warn = (file: string, message: string) => issues.push({ file, level: "warning", message });

  for (const rec of records) {
    const parsed = placeSchema.safeParse(rec.data);
    if (!parsed.success) {
      for (const i of parsed.error.issues) err(rec.file, `${i.path.join(".") || "(全体)"}: ${i.message}`);
      continue;
    }
    const p = parsed.data;
    const f = rec.file;

    if (p.id !== baseId(f)) err(f, `id "${p.id}" とファイル名が一致しません(${baseId(f)}.json にしてください)`);
    if (seen.has(p.id)) err(f, `id "${p.id}" が ${seen.get(p.id)} と重複しています`);
    seen.set(p.id, f);

    const { lat, lng } = p.coordinates;
    if (lat < HOKKAIDO_BOUNDS.minLat || lat > HOKKAIDO_BOUNDS.maxLat || lng < HOKKAIDO_BOUNDS.minLng || lng > HOKKAIDO_BOUNDS.maxLng) {
      err(f, `座標 (${lat}, ${lng}) が北海道の範囲の外です。緯度と経度が逆になっていないか確認してください`);
    }

    if (p.opened && p.closed && compareDates(p.opened, p.closed) > 0) {
      err(f, `開設 ${p.opened} が閉鎖 ${p.closed} より後になっています`);
    }
    const thisYear = Number(today.slice(0, 4));
    if (p.closed && (yearOf(p.closed) ?? 0) > thisYear) err(f, `閉鎖 ${p.closed} が未来の日付です`);
    if (p.updatedAt < p.createdAt) err(f, "updatedAt が createdAt より前です");

    const sourceIds = new Set<string>();
    for (const s of p.sources) {
      if (sourceIds.has(s.id)) err(f, `出典の id "${s.id}" が重複しています`);
      sourceIds.add(s.id);
      if (s.accessed > today) err(f, `出典 ${s.id} の閲覧日 ${s.accessed} が未来です`);
    }
    const used = new Set<string>();
    const checkRefs = (ids: string[], where: string) => {
      for (const id of ids) {
        used.add(id);
        if (!sourceIds.has(id)) err(f, `${where} が存在しない出典 "${id}" を指しています`);
      }
    };
    if (!p.timeline.length && (p.opened || p.closed)) err(f, "日付があるのに年表がありません");
    p.timeline.forEach((e, i) => checkRefs(e.sourceIds, `timeline[${i}]`));
    p.disputes.forEach((d, i) => d.values.forEach((v, j) => checkRefs(v.sourceIds, `disputes[${i}].values[${j}]`)));
    // note のある出典(「位置と名前の出典」など)は、年表から参照されなくてもよい
    for (const id of sourceIds) if (!used.has(id) && !p.sources.find((s) => s.id === id)?.note) warn(f, `出典 ${id} がどこからも参照されていません(年表か食い違いの出典に付けてください)`);

    const sorted = [...p.timeline].sort((a, b) => compareDates(a.date, b.date));
    if (sorted.some((e, i) => e !== p.timeline[i])) warn(f, "年表が日付順に並んでいません");
    if (p.opened && !p.timeline.some((e) => e.date === p.opened)) warn(f, `開設 ${p.opened} の出来事が年表にありません`);
    if (p.closed && !p.timeline.some((e) => e.date === p.closed)) warn(f, `閉鎖 ${p.closed} の出来事が年表にありません`);

    const fields = new Set<string>();
    for (const d of p.disputes) {
      if (fields.has(d.field)) err(f, `食い違い "${d.field}" が2つあります。1つにまとめてください`);
      fields.add(d.field);
      if (d.field === "opened" || d.field === "closed") {
        for (const v of d.values) if (!isValidPartialDate(v.value)) err(f, `食い違い ${d.field} の値 "${v.value}" が日付の形ではありません`);
        const adopted = d.field === "opened" ? p.opened : p.closed;
        if (adopted && !d.values.some((v) => v.value === adopted)) {
          warn(f, `食い違い ${d.field} の中に、採用している値 ${adopted} が含まれていません`);
        }
      }
    }

    places.push(p);
  }

  // ファイルをまたぐ検査: 同じ場所が2件登録されていないか。
  // 件数が多いので、名前の中心部分(「旧」「跡」「駅」などを除く)が同じものどうしだけを比べる
  const buckets = new Map<string, Place[]>();
  for (const p of places) {
    for (const key of new Set([p.name, ...p.aliases].map(coreName))) {
      buckets.set(key, [...(buckets.get(key) ?? []), p]);
    }
  }
  const warned = new Set<string>();
  for (const group of buckets.values()) {
    for (let i = 0; i < group.length - 1; i++) {
      const p = group[i];
      const others = group.slice(i + 1).filter((o) => o.id !== p.id);
      for (const m of findDuplicates(
        { name: p.name, aliases: p.aliases, category: p.category, municipality: p.municipality, coordinates: p.coordinates.precision === "municipality" ? null : p.coordinates },
        others,
      )) {
        const pair = `${p.id}|${m.placeId}`;
        if (m.level === "likely" && !warned.has(pair)) {
          warned.add(pair);
          warn(seen.get(p.id)!, `${m.placeId} と同じ場所かもしれません(${m.reasons.join("・")})。同じなら1件に統合してください`);
        }
      }
    }
  }

  return { places, issues };
}

export function validateCandidates(records: RawRecord[]): Issue[] {
  const issues: Issue[] = [];
  for (const rec of records) {
    const parsed = candidateSchema.safeParse(rec.data);
    if (!parsed.success) {
      for (const i of parsed.error.issues) {
        issues.push({ file: rec.file, level: "error", message: `${i.path.join(".") || "(全体)"}: ${i.message}` });
      }
      continue;
    }
    if (parsed.data.id !== baseId(rec.file)) {
      issues.push({ file: rec.file, level: "error", message: `id "${parsed.data.id}" とファイル名が一致しません` });
    }
  }
  return issues;
}
