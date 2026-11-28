"use client";

import { useEffect, useState } from "react";

const KEY = "hlp-favorites";
const EVENT = "hlp-favorites-change";

function read(): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

/** お気に入り。この端末のブラウザにだけ保存する */
export function useFavorites() {
  const [ids, setIds] = useState<string[] | null>(null);
  useEffect(() => {
    const sync = () => setIds(read());
    sync();
    window.addEventListener(EVENT, sync);
    return () => window.removeEventListener(EVENT, sync);
  }, []);
  const toggle = (id: string) => {
    const now = read();
    const next = now.includes(id) ? now.filter((x) => x !== id) : [...now, id];
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
      window.dispatchEvent(new Event(EVENT));
    } catch {
      // 保存できない設定のときは、この画面の中だけで反映する
      setIds(next);
    }
  };
  return { ids, toggle };
}
