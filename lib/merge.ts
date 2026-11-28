/**
 * 重複の検出と統合。考え方は docs/decisions/0002-merge-logic.md に書いた。
 *
 * - 検出は「名前の一致の強さ」×「カテゴリ」×「距離」で判定し、自動では統合しない(候補を出すだけ)
 * - 統合では出典をすべて残す。値が食い違ったら、今の値(採用値)はそのままにして disputes に両方を残す
 */
import { CATEGORIES, type CategoryId } from "./categories";
import { compareDates, isValidPartialDate } from "./dates";
import { distanceKm, type LatLng } from "./geo";
import { compareNames, normalizeName, normalizeUrl } from "./normalize";
import type { RegionId } from "./regions";
import {
  placeSchema,
  type Candidate,
  type DisputableField,
  type Dispute,
  type DuplicateMatch,
  type Extracted,
  type Place,
  type Source,
  type TimelineEvent,
} from "./schema";

/* ---------- 重複の検出 ---------- */

export interface DuplicateQuery {
  name: string;
  aliases: string[];
  category: CategoryId;
  municipality: string | null;
  coordinates: LatLng | null;
}

export function findDuplicates(query: DuplicateQuery, places: Place[]): DuplicateMatch[] {
  const radius = CATEGORIES[query.category].duplicateRadiusKm;
  const matches: DuplicateMatch[] = [];

  for (const p of places) {
    const name = compareNames(
      [query.name, ...query.aliases],
      [p.name, ...p.aliases, ...(p.kana ? [p.kana] : [])],
    );
    if (name === "none") continue;

    const dist = query.coordinates ? distanceKm(query.coordinates, p.coordinates) : null;
    const sameCategory = query.category === p.category;
    const sameMunicipality =
      query.municipality !== null && normalizeName(query.municipality) === normalizeName(p.municipality);
    const near = dist !== null ? dist <= radius : sameMunicipality;
    const strongName = name === "exact" || name === "core";

    const reasons: string[] = [];
    reasons.push(
      name === "exact" ? "名前が一致" : name === "core" ? "「旧」「跡」「駅」などを除いた名前が一致" : "名前の一部が一致",
    );
    reasons.push(sameCategory ? "カテゴリが同じ" : `カテゴリが違う(${CATEGORIES[p.category].label})`);
    if (dist !== null) reasons.push(`距離 ${dist < 1 ? `${Math.round(dist * 1000)}m` : `${dist.toFixed(1)}km`}`);
    else reasons.push(sameMunicipality ? "座標なし・市町村が同じ" : "座標なし");

    let level: DuplicateMatch["level"] | null = null;
    if (strongName && sameCategory && near) level = "likely";
    else if (strongName && (dist === null || dist <= radius * 10)) level = "possible";
    else if (name === "partial" && sameCategory && near) level = "possible";

    if (level) {
      matches.push({ placeId: p.id, name: p.name, level, distanceKm: dist, reasons });
    }
  }

  const rank = { likely: 0, possible: 1 } as const;
  return matches.sort(
    (a, b) => rank[a.level] - rank[b.level] || (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity),
  );
}

/* ---------- 統合 ---------- */

export interface IncomingRecord {
  source: Omit<Source, "id">;
  data: Extracted;
}

export interface MergeReport {
  /** 新しく足した出典の id(すでに同じ URL があれば空) */
  addedSourceId: string | null;
  /** 食い違いとして記録した項目 */
  disputedFields: DisputableField[];
  /** 空だったので埋めた項目 */
  filledFields: DisputableField[];
  addedEvents: number;
  /** 日付として読めず取り込まなかった値 */
  skipped: string[];
}

function nextSourceId(sources: Source[]): string {
  const max = sources.reduce((m, s) => Math.max(m, Number(s.id.slice(1)) || 0), 0);
  return `s${max + 1}`;
}

function coordToString(c: LatLng): string {
  return `${c.lat.toFixed(5)},${c.lng.toFixed(5)}`;
}

/** 座標の食い違いとみなす距離(km)。これより近ければ同じ位置として扱う */
export const COORDINATE_TOLERANCE_KM = 0.5;

function currentValue(place: Place, field: DisputableField): string | null {
  switch (field) {
    case "opened":
      return place.opened;
    case "closed":
      return place.closed;
    case "municipality":
      return place.municipality;
    case "address":
      return place.address ?? null;
    case "coordinates":
      return coordToString(place.coordinates);
  }
}

/** 今の値を裏付けている出典。日付は年表の同じ日付の出来事から探す。見つからなければ全出典。 */
function supportingSources(place: Place, field: DisputableField, value: string): { ids: string[]; note?: string } {
  if (field === "opened" || field === "closed") {
    const ids = [...new Set(place.timeline.filter((e) => e.date === value).flatMap((e) => e.sourceIds))];
    if (ids.length) return { ids };
  }
  return { ids: place.sources.map((s) => s.id), note: "統合前の記録の値(どの出典によるかは未確認)" };
}

function sameValue(field: DisputableField, a: string, b: string): boolean {
  if (field === "coordinates") {
    const [alat, alng] = a.split(",").map(Number);
    const [blat, blng] = b.split(",").map(Number);
    return distanceKm({ lat: alat, lng: alng }, { lat: blat, lng: blng }) <= COORDINATE_TOLERANCE_KM;
  }
  if (field === "municipality" || field === "address") return normalizeName(a) === normalizeName(b);
  return a === b;
}

/** 同じ日付の出来事どうしで、内容が同じとみなすか(「閉山」と「南大夕張炭鉱が閉山」など、片方がもう片方を含めば同じ) */
export function sameEventLabel(a: string, b: string): boolean {
  const na = normalizeName(a);
  const nb = normalizeName(b);
  if (na === nb) return true;
  const [short, long] = na.length <= nb.length ? [na, nb] : [nb, na];
  return short.length >= 2 && long.includes(short);
}

/**
 * 既存の場所に、新しい情報源の内容を統合する。元の place は変更せず、新しいオブジェクトを返す。
 * 概要(summary)と現在の状態(currentStatus)は文章なので自動では混ぜない(人が書き直す)。
 */
export function mergeIntoPlace(
  original: Place,
  incoming: IncomingRecord,
  today: string,
): { place: Place; report: MergeReport } {
  const place: Place = structuredClone(original);
  const report: MergeReport = { addedSourceId: null, disputedFields: [], filledFields: [], addedEvents: 0, skipped: [] };

  // 1. 出典(同じ URL なら追加しない)
  const key = normalizeUrl(incoming.source.url);
  let sourceId = place.sources.find((s) => normalizeUrl(s.url) === key)?.id;
  if (!sourceId) {
    sourceId = nextSourceId(place.sources);
    place.sources.push({ id: sourceId, ...incoming.source });
    report.addedSourceId = sourceId;
  }

  // 2. 食い違いを記録できる項目
  const d = incoming.data;
  const incomingValues: Record<DisputableField, string | null> = {
    opened: d.opened,
    closed: d.closed,
    municipality: d.municipality,
    address: d.address,
    coordinates: d.coordinates ? coordToString(d.coordinates) : null,
  };

  for (const field of Object.keys(incomingValues) as DisputableField[]) {
    const value = incomingValues[field];
    if (value === null || value === "") continue;
    if ((field === "opened" || field === "closed") && !isValidPartialDate(value)) {
      report.skipped.push(`${field}: ${value}`);
      continue;
    }
    const current = currentValue(place, field);

    if (current === null) {
      if (field === "opened") place.opened = value;
      if (field === "closed") place.closed = value;
      if (field === "address") place.address = value;
      report.filledFields.push(field);
      continue;
    }

    const existing = place.disputes.find((x) => x.field === field);
    if (sameValue(field, current, value) && !existing) continue;

    if (existing) {
      const hit = existing.values.find((v) => sameValue(field, v.value, value));
      if (hit) {
        if (!hit.sourceIds.includes(sourceId)) hit.sourceIds.push(sourceId);
      } else {
        existing.values.push({ value, sourceIds: [sourceId] });
        report.disputedFields.push(field);
      }
      continue;
    }

    const support = supportingSources(place, field, current);
    const dispute: Dispute = {
      field,
      values: [
        { value: current, sourceIds: support.ids, ...(support.note ? { note: support.note } : {}) },
        { value, sourceIds: [sourceId] },
      ],
    };
    place.disputes.push(dispute);
    report.disputedFields.push(field);
  }

  // 3. 年表(同じ日付で同じ内容なら出典だけ足す)
  for (const ev of d.timeline) {
    if (!isValidPartialDate(ev.date)) {
      report.skipped.push(`timeline: ${ev.date} ${ev.label}`);
      continue;
    }
    const same = place.timeline.find((e) => e.date === ev.date && sameEventLabel(e.label, ev.label));
    if (same) {
      if (!same.sourceIds.includes(sourceId)) same.sourceIds.push(sourceId);
    } else {
      place.timeline.push({ date: ev.date, label: ev.label, sourceIds: [sourceId] });
      report.addedEvents++;
    }
  }
  place.timeline.sort((a, b) => compareDates(a.date, b.date));

  // 4. 別名
  const known = new Set([place.name, ...place.aliases].map(normalizeName));
  for (const n of [d.name, ...d.aliases]) {
    if (n && !known.has(normalizeName(n))) {
      place.aliases.push(n);
      known.add(normalizeName(n));
    }
  }

  place.updatedAt = today;
  return { place: placeSchema.parse(place), report };
}

/* ---------- 候補から新しい場所を作る ---------- */

export interface NewPlaceOptions {
  id: string;
  /** 抽出で分からなかった項目を人が補う */
  region?: RegionId;
  category?: CategoryId;
  municipality?: string;
  coordinates?: LatLng;
}

export class IncompleteCandidateError extends Error {
  constructor(public missing: string[]) {
    super(`登録に必要な項目が足りません: ${missing.join("、")}`);
    this.name = "IncompleteCandidateError";
  }
}

export function candidateToPlace(candidate: Candidate, opts: NewPlaceOptions, today: string): Place {
  const d = candidate.extracted;
  const region = opts.region ?? d.region;
  const category = opts.category ?? d.category;
  const municipality = opts.municipality ?? d.municipality;
  const coordinates = opts.coordinates ?? d.coordinates;

  const missing: string[] = [];
  if (!region) missing.push("地域(region)");
  if (!municipality) missing.push("市町村(municipality)");
  if (!coordinates) missing.push("座標(coordinates)");
  const opened = d.opened && isValidPartialDate(d.opened) ? d.opened : null;
  const closed = d.closed && isValidPartialDate(d.closed) ? d.closed : null;
  if (!opened && !closed && !d.timeline.some((e) => isValidPartialDate(e.date))) {
    missing.push("日付(opened・closed・timeline のどれか)");
  }
  if (missing.length) throw new IncompleteCandidateError(missing);

  const cat = CATEGORIES[category];

  const timeline: TimelineEvent[] = d.timeline
    .filter((e) => isValidPartialDate(e.date))
    .map((e) => ({ date: e.date, label: e.label, sourceIds: ["s1"] }));
  if (opened && !timeline.some((e) => e.date === opened)) {
    timeline.push({ date: opened, label: cat.openedVerb, sourceIds: ["s1"] });
  }
  if (closed && !timeline.some((e) => e.date === closed)) {
    timeline.push({ date: closed, label: cat.closedVerb, sourceIds: ["s1"] });
  }
  timeline.sort((a, b) => compareDates(a.date, b.date));

  return placeSchema.parse({
    id: opts.id,
    name: d.name,
    aliases: d.aliases.filter((a) => normalizeName(a) !== normalizeName(d.name)),
    category,
    region,
    municipality,
    ...(d.address ? { address: d.address } : {}),
    // LLM が本文から読んだ座標なので、人が確かめるまでは「おおよそ」にしておく
    coordinates: { lat: coordinates!.lat, lng: coordinates!.lng, precision: "approximate" },
    opened,
    closed,
    summary: d.summary,
    currentStatus: d.currentStatus ?? "(未確認)",
    timeline,
    sources: [{ id: "s1", ...candidate.source }],
    disputes: [],
    tags: [],
    createdAt: today,
    updatedAt: today,
  });
}
