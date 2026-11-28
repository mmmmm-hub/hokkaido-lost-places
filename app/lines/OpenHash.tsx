"use client";

import { useEffect } from "react";

/** /lines#line-◯◯ で開いたとき、その路線を開いて見える位置へ */
export function OpenHash() {
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    const el = id ? document.getElementById(id) : null;
    el?.querySelector("details")?.setAttribute("open", "");
    el?.scrollIntoView({ block: "start" });
  }, []);
  return null;
}
