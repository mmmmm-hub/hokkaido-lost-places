"use client";

import { Star } from "lucide-react";
import { useFavorites } from "./useFavorites";

export function FavoriteButton({ id }: { id: string }) {
  const { ids, toggle } = useFavorites();
  const on = ids?.includes(id) ?? false;
  return (
    <button type="button" className="btn btn-secondary" aria-pressed={on} onClick={() => toggle(id)}>
      <Star size={18} aria-hidden="true" fill={on ? "var(--c-orange)" : "none"} color={on ? "var(--c-orange)" : "currentColor"} />
      {on ? "お気に入りに登録済み" : "お気に入りに追加"}
    </button>
  );
}
