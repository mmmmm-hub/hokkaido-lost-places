import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { loadPlaces } from "@/lib/data";
import { compareDates, yearOf } from "@/lib/dates";
import type { Place } from "@/lib/schema";
import { OpenHash } from "./OpenHash";
import styles from "./page.module.css";

export const metadata: Metadata = { title: "路線から見る" };

/** 駅の記録を、路線(tags の先頭)ごとにまとめる */
function groupByLine(places: Place[]) {
  const lines = new Map<string, Place[]>();
  for (const p of places) {
    if (p.category !== "railway" || !p.tags[0]) continue;
    lines.set(p.tags[0], [...(lines.get(p.tags[0]) ?? []), p]);
  }
  return [...lines]
    .map(([name, stations]) => {
      stations.sort((a, b) => compareDates(a.opened ?? "9999", b.opened ?? "9999") || a.name.localeCompare(b.name, "ja"));
      const closed = stations.map((s) => yearOf(s.closed)).filter((y): y is number => y !== null);
      return { name, stations, last: closed.length ? Math.max(...closed) : null };
    })
    .sort((a, b) => b.stations.length - a.stations.length || a.name.localeCompare(b.name, "ja"));
}

export default function LinesPage() {
  const lines = groupByLine(loadPlaces());
  return (
    <div className="container page stack-3">
      <OpenHash />
      <div className="stack-1">
        <h1 className="t-page-title">路線から見る</h1>
        <p className="t-sub">記録のある駅を路線ごとにまとめました。駅は開業の古い順です。</p>
      </div>
      <ul className={styles.lines}>
        {lines.map((l) => (
          <li key={l.name} id={`line-${l.name}`}>
            <details className={styles.line}>
              <summary>
                <span className={styles.lineName}>{l.name}</span>
                <span className="t-muted t-num">
                  {l.stations.length}駅{l.last ? ` ・ 最後の廃止 ${l.last}年` : ""}
                </span>
              </summary>
              <ol className={styles.stations}>
                {l.stations.map((s) => (
                  <li key={s.id}>
                    <Link href={`/places/${s.id}`} className={styles.station}>
                      <span>{s.name}</span>
                      <span className="t-muted t-num">
                        {s.opened ? `${s.opened.slice(0, 4)}〜` : "〜"}
                        {s.closed ? s.closed.slice(0, 4) : ""}
                      </span>
                      <ChevronRight size={16} aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ol>
            </details>
          </li>
        ))}
      </ul>
    </div>
  );
}
