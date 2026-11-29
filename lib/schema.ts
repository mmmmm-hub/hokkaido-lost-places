/**
 * データの形の正本。data/places/*.json と data/queue/*.json はここで検査する。
 * ここを変えたら docs/data-spec.md も同じコミットで直すこと。
 */
import { z } from "zod";
import { CATEGORY_IDS } from "./categories";
import { REGION_IDS } from "./regions";
import { isIsoDay, isValidPartialDate } from "./dates";

export const PLACE_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const SOURCE_ID_PATTERN = /^s[0-9]+$/;

export const partialDate = z
  .string()
  .refine(isValidPartialDate, { message: "日付は YYYY / YYYY-MM / YYYY-MM-DD の形で、実在する日付にしてください" });

export const isoDay = z.string().refine(isIsoDay, { message: "日付は YYYY-MM-DD の形にしてください" });

export const sourceSchema = z.object({
  id: z.string().regex(SOURCE_ID_PATTERN, "出典の id は s1, s2 ... の形にしてください"),
  title: z.string().min(1),
  url: z.url({ protocol: /^https?$/ }),
  publisher: z.string().min(1).optional(),
  accessed: isoDay,
  note: z.string().min(1).optional(),
});

export const coordinatesSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  /** exact = 出典に座標がある/位置がはっきりしている。approximate = おおよその位置 */
  precision: z.enum(["exact", "approximate", "municipality"]),
});

export const timelineEventSchema = z.object({
  date: partialDate,
  label: z.string().min(1),
  sourceIds: z.array(z.string().regex(SOURCE_ID_PATTERN)).min(1, "年表の出来事には出典を1つ以上付けてください"),
});

export const DISPUTABLE_FIELDS = ["opened", "closed", "municipality", "address", "coordinates"] as const;
export type DisputableField = (typeof DISPUTABLE_FIELDS)[number];

export const disputeSchema = z.object({
  field: z.enum(DISPUTABLE_FIELDS),
  values: z
    .array(
      z.object({
        value: z.string().min(1),
        sourceIds: z.array(z.string().regex(SOURCE_ID_PATTERN)).min(1),
        note: z.string().min(1).optional(),
      }),
    )
    .min(2, "食い違いには2つ以上の値が必要です"),
  note: z.string().min(1).optional(),
});

export const placeSchema = z.object({
  id: z.string().regex(PLACE_ID_PATTERN, "id は半角英小文字・数字・ハイフンにしてください"),
  name: z.string().min(1),
  kana: z.string().min(1).optional(),
  aliases: z.array(z.string().min(1)).default([]),
  category: z.enum(CATEGORY_IDS),
  region: z.enum(REGION_IDS),
  municipality: z.string().min(1),
  address: z.string().min(1).optional(),
  coordinates: coordinatesSchema,
  opened: partialDate.nullable(),
  closed: partialDate.nullable(),
  summary: z.string().min(1),
  currentStatus: z.string().min(1),
  /** 今の状態を一言(カードと要約の「今は…」に使う)。currentStatus を縮めたもので、新しい事実は足さない */
  nowShort: z.string().min(1).max(30).optional(),
  // 開設も閉鎖も日付が分からない記録(OpenStreetMap 由来など)は空でよい
  timeline: z.array(timelineEventSchema),
  /** 当時の写真。使ってよい写真だけ。src は public/ からのパス(/photos/...) */
  photo: z.object({ src: z.string().regex(/^(\/photos\/|https:\/\/(upload|thumb)\.wikimedia\.org\/)/), alt: z.string().min(1), credit: z.string().min(1), url: z.url({ protocol: /^https$/ }) }).optional(),
  sources: z.array(sourceSchema).min(1, "出典を1つ以上付けてください"),
  disputes: z.array(disputeSchema).default([]),
  tags: z.array(z.string().min(1)).default([]),
  /** auto = 取り込みスクリプトが作り、人がまだ確かめていない記録 */
  review: z.enum(["auto", "checked"]).optional(),
  createdAt: isoDay,
  updatedAt: isoDay,
});

export type Source = z.infer<typeof sourceSchema>;
export type Coordinates = z.infer<typeof coordinatesSchema>;
export type TimelineEvent = z.infer<typeof timelineEventSchema>;
export type Dispute = z.infer<typeof disputeSchema>;
export type Place = z.infer<typeof placeSchema>;
/** JSON に書くときの形(既定値のある項目は省略できる) */
export type PlaceInput = z.input<typeof placeSchema>;

/* ---------- 登録候補(キュー) ---------- */

/** LLM が本文から取り出す項目。分からないものは null。 */
export const extractedSchema = z.object({
  name: z.string().min(1),
  aliases: z.array(z.string()),
  category: z.enum(CATEGORY_IDS),
  region: z.enum(REGION_IDS).nullable(),
  municipality: z.string().nullable(),
  address: z.string().nullable(),
  coordinates: z.object({ lat: z.number(), lng: z.number() }).nullable(),
  opened: z.string().nullable(),
  closed: z.string().nullable(),
  summary: z.string(),
  currentStatus: z.string().nullable(),
  timeline: z.array(z.object({ date: z.string(), label: z.string() })),
});
export type Extracted = z.infer<typeof extractedSchema>;

export const evidenceSchema = z.object({
  field: z.string(),
  quote: z.string(),
  /** 抜粋が本文に実在したか(プログラムで確かめた結果) */
  verified: z.boolean(),
});

export const duplicateMatchSchema = z.object({
  placeId: z.string(),
  name: z.string(),
  level: z.enum(["likely", "possible"]),
  distanceKm: z.number().nullable(),
  reasons: z.array(z.string()),
});
export type DuplicateMatch = z.infer<typeof duplicateMatchSchema>;

export const candidateSchema = z.object({
  id: z.string().regex(PLACE_ID_PATTERN),
  status: z.enum(["pending", "approved", "merged", "rejected"]),
  createdAt: z.string(),
  source: z.object({
    url: z.url({ protocol: /^https?$/ }),
    title: z.string().min(1),
    publisher: z.string().min(1).optional(),
    accessed: isoDay,
  }),
  extractor: z.object({ model: z.string(), promptVersion: z.string() }),
  extracted: extractedSchema,
  evidence: z.array(evidenceSchema),
  /** 抽出時に気づいたこと(本文の中での食い違いなど) */
  notes: z.array(z.string()).default([]),
  duplicates: z.array(duplicateMatchSchema),
  review: z
    .object({
      decidedAt: z.string(),
      decision: z.enum(["approved", "merged", "rejected"]),
      placeId: z.string().optional(),
      note: z.string().optional(),
    })
    .optional(),
});
export type Candidate = z.infer<typeof candidateSchema>;
export type CandidateInput = z.input<typeof candidateSchema>;
