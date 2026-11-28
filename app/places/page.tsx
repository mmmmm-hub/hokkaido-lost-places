import type { Metadata } from "next";
import { Suspense } from "react";
import { PlaceList } from "@/components/PlaceList";
import { loadPlaces } from "@/lib/data";
import { withViews } from "@/lib/popularity";
import { toSummary } from "@/lib/view";
import { ExplorerSkeleton } from "../loading";

export const metadata: Metadata = { title: "一覧" };

export default function PlacesPage() {
  const places = loadPlaces().map(toSummary).map(withViews);
  return (
    <div className="container page">
      <div className="stack-1">
        <h1 className="t-page-title">記録の一覧</h1>
        <p className="t-sub">登録されている場所をすべて表示しています。名前や市町村で探せます。</p>
      </div>
      <div style={{ marginTop: "var(--s-4)" }}>
        <Suspense fallback={<ExplorerSkeleton />}>
          <PlaceList places={places} />
        </Suspense>
      </div>
    </div>
  );
}
