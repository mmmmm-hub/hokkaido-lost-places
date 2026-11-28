import { placeSchema, type Candidate, type Place, type PlaceInput } from "@/lib/schema";

/** テスト用の最小の場所。必要な項目だけ上書きして使う。 */
export function makePlace(overrides: Partial<PlaceInput> = {}): Place {
  return placeSchema.parse({
    id: "test-station",
    name: "テスト駅",
    category: "railway",
    region: "sorachi",
    municipality: "夕張市",
    coordinates: { lat: 43.05, lng: 141.97, precision: "exact" },
    opened: "1900-01-01",
    closed: "1980-03-31",
    summary: "テスト用の駅。",
    currentStatus: "跡地は公園。",
    timeline: [
      { date: "1900-01-01", label: "開業", sourceIds: ["s1"] },
      { date: "1980-03-31", label: "廃止", sourceIds: ["s1"] },
    ],
    sources: [{ id: "s1", title: "テストの出典", url: "https://example.org/a", accessed: "2026-11-01" }],
    createdAt: "2026-11-01",
    updatedAt: "2026-11-01",
    ...overrides,
  });
}

export function makeCandidate(overrides: Partial<Candidate> = {}, extracted: Partial<Candidate["extracted"]> = {}): Candidate {
  return {
    id: "20261128-test",
    status: "pending",
    createdAt: "2026-11-28T10:00:00+09:00",
    source: { url: "https://example.org/b", title: "別の出典", accessed: "2026-11-28" },
    extractor: { model: "test-model", promptVersion: "1" },
    extracted: {
      name: "テスト駅",
      aliases: [],
      category: "railway",
      region: "sorachi",
      municipality: "夕張市",
      address: null,
      coordinates: { lat: 43.0501, lng: 141.9702 },
      opened: "1900-01-01",
      closed: "1980-03-31",
      summary: "別の出典による説明。",
      currentStatus: null,
      timeline: [{ date: "1900-01-01", label: "開業" }],
      ...extracted,
    },
    evidence: [],
    notes: [],
    duplicates: [],
    ...overrides,
  };
}
