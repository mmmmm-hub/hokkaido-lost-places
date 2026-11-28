import { Suspense } from "react";
import { Explorer } from "@/components/Explorer";
import { loadPlaces } from "@/lib/data";
import { decadeOf, yearOf } from "@/lib/dates";
import { toSummary } from "@/lib/view";
import { ExplorerSkeleton } from "./loading";

export default function HomePage() {
  const places = loadPlaces();
  const openedYears = places.map((p) => yearOf(p.opened)).filter((y): y is number => y !== null);
  const yearMin = openedYears.length ? decadeOf(Math.min(...openedYears)) : 1870;
  return (
    <Suspense fallback={<ExplorerSkeleton />}>
      <Explorer places={places.map(toSummary)} yearMin={yearMin} />
    </Suspense>
  );
}
