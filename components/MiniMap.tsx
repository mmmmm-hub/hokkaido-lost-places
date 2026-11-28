"use client";

import type { PlaceSummary } from "@/lib/view";
import { MapView } from "./MapView";

/** 詳細ページの小さな地図。選んだ場所と、近くの消えた場所を出す */
export function MiniMap({ place, nearby }: { place: PlaceSummary; nearby: PlaceSummary[] }) {
  return <MapView places={[place, ...nearby]} selectedId={place.id} initialZoom={10} interactive />;
}
