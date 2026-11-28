"use client";

import { Star } from "lucide-react";
import { useFavorites } from "./useFavorites";

/** 名前の横に置く星。押すとお気に入りに入る */
export function FavoriteButton({ id }: { id: string }) {
  const { ids, toggle } = useFavorites();
  const on = ids?.includes(id) ?? false;
  return (
    <button
      type="button"
      className="icon-btn"
      aria-pressed={on}
      aria-label="お気に入り"
      title={on ? "お気に入りから外す" : "お気に入りに追加"}
      onClick={() => toggle(id)}
    >
      <Star size={28} aria-hidden="true" fill={on ? "var(--c-orange)" : "none"} color={on ? "var(--c-orange)" : "#8a8a8a"} />
    </button>
  );
}
