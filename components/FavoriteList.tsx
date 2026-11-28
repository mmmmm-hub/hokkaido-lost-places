"use client";

import { Star } from "lucide-react";
import Link from "next/link";
import type { PlaceSummary } from "@/lib/view";
import { EmptyState } from "./EmptyState";
import { PlaceCard } from "./PlaceCard";
import { useFavorites } from "./useFavorites";

export function FavoriteList({ places }: { places: PlaceSummary[] }) {
  const { ids } = useFavorites();
  if (ids === null) return <p role="status">読み込んでいます</p>;
  const list = places.filter((p) => ids.includes(p.id));
  if (!list.length) {
    return (
      <EmptyState
        icon={<Star size={32} strokeWidth={1.5} />}
        title="お気に入りはまだありません"
        action={
          <Link href="/" className="btn">
            地図で探す
          </Link>
        }
      >
        場所のページの「お気に入りに追加」を押すと、ここに並びます。この端末にだけ保存します。
      </EmptyState>
    );
  }
  return (
    <ul className="stack-2">
      {list.map((p) => (
        <li key={p.id}>
          <PlaceCard place={p} />
        </li>
      ))}
    </ul>
  );
}
