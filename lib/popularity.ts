import popularity from "@/data/popularity.json";
import type { PlaceSummary } from "./view";

const views: Record<string, number> = popularity.views;

export function withViews(p: PlaceSummary): PlaceSummary {
  return { ...p, views: views[p.id] ?? 0 };
}
