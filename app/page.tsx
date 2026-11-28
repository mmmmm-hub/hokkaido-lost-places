import { Suspense } from "react";
import { Explorer } from "@/components/Explorer";
import { loadPlaces } from "@/lib/data";
import { withViews } from "@/lib/popularity";
import { toSummary } from "@/lib/view";
import { ExplorerSkeleton } from "./loading";

export default function HomePage() {
  const places = loadPlaces();
  return (
    <Suspense fallback={<ExplorerSkeleton />}>
      <Explorer places={places.map(toSummary).map(withViews)} />
    </Suspense>
  );
}
