import type { Metadata } from "next";
import { FavoriteList } from "@/components/FavoriteList";
import { loadPlaces } from "@/lib/data";
import { toSummary } from "@/lib/view";

export const metadata: Metadata = { title: "お気に入り" };

export default function FavoritesPage() {
  return (
    <div className="container page stack-3">
      <h1 className="t-page-title">お気に入り</h1>
      <FavoriteList places={loadPlaces().map(toSummary)} />
    </div>
  );
}
