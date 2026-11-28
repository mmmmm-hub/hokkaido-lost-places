import type { PlaceSummary } from "@/lib/view";
import { PlaceCard } from "./PlaceCard";

export function PlaceRowLink({ place }: { place: PlaceSummary }) {
  return <PlaceCard place={place} />;
}
