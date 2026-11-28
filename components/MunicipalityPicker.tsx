"use client";

import { useState } from "react";
import { normalizeName } from "@/lib/normalize";
import { REGIONS, REGION_IDS } from "@/lib/regions";
import type { PlaceSummary } from "@/lib/view";
import styles from "./MunicipalityPicker.module.css";

/** 市町村は179あるので、名前で絞り込むか、振興局を開いて選ぶ。記録のある市町村だけを出す */
export function MunicipalityPicker({
  places,
  selected,
  onSelect,
}: {
  places: PlaceSummary[];
  selected: string;
  onSelect: (name: string) => void;
}) {
  const [q, setQ] = useState("");
  const nq = normalizeName(q);
  const groups = REGION_IDS.map((region) => {
    const counts = new Map<string, number>();
    for (const p of places) {
      if (p.region === region) counts.set(p.municipality, (counts.get(p.municipality) ?? 0) + 1);
    }
    const munis = [...counts]
      .filter(([name]) => !nq || normalizeName(name).includes(nq) || normalizeName(REGIONS[region].label).includes(nq))
      .sort((a, b) => b[1] - a[1]);
    return { region, munis };
  }).filter((g) => g.munis.length);

  return (
    <div className="stack-1">
      <input
        type="search"
        className="input"
        aria-label="市町村名で絞り込む"
        placeholder="市町村名(例: 夕張、空知)"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      {selected ? (
        <button type="button" className="btn btn-secondary" onClick={() => onSelect("")}>
          市町村の指定を外す
        </button>
      ) : null}
      {groups.length === 0 ? <p className="t-muted">「{q}」の記録はまだありません。</p> : null}
      {groups.map(({ region, munis }) => (
        <details key={region} open={nq !== "" || munis.some(([n]) => n === selected)} className={styles.group}>
          <summary>
            {REGIONS[region].label}
            <span className="t-muted t-num">{munis.reduce((s, [, n]) => s + n, 0)}件</span>
          </summary>
          <ul className={styles.list}>
            {munis.map(([name, count]) => (
              <li key={name}>
                <button type="button" className={styles.muni} aria-pressed={selected === name} onClick={() => onSelect(name)}>
                  {name}
                  <span className="t-num">{count}</span>
                </button>
              </li>
            ))}
          </ul>
        </details>
      ))}
    </div>
  );
}
