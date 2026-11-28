"use client";

import { History } from "lucide-react";
import { useEffect, useState } from "react";
import type { Filters } from "@/lib/filter";
import styles from "./TimeMachine.module.css";

/**
 * タイムマシン表示: 年を選ぶと「その年に存在していた場所」だけを出す。
 * 判定は lib/filter.ts の existedIn(開設年 ≦ 年 ≦ 閉鎖年)。
 */
export function TimeMachine({
  filters,
  onChange,
  min,
  max,
  existingCount,
  idPrefix,
}: {
  filters: Filters;
  onChange: (f: Filters) => void;
  min: number;
  max: number;
  /** その年に存在していた件数(他の絞り込みを適用したうえで) */
  existingCount: number;
  idPrefix: string;
}) {
  const on = filters.year !== null;
  // つまみを動かしている間は表示だけ変え、離したときに URL を更新する(履歴が増えすぎないように)
  const [draft, setDraft] = useState(filters.year ?? 1960);
  useEffect(() => {
    if (filters.year !== null) setDraft(filters.year);
  }, [filters.year]);

  const commit = (year: number) => onChange({ ...filters, year });
  const sliderId = `${idPrefix}-year`;

  return (
    <section className={styles.root} aria-labelledby={`${idPrefix}-tm-title`} data-on={on}>
      <div className={styles.head}>
        <h2 id={`${idPrefix}-tm-title`} className={styles.title}>
          <History size={18} aria-hidden="true" strokeWidth={1.75} />
          タイムマシン表示
        </h2>
        <label className={styles.switch}>
          <input
            type="checkbox"
            role="switch"
            checked={on}
            onChange={(e) => onChange({ ...filters, year: e.target.checked ? draft : null })}
          />
          <span className={styles.track} aria-hidden="true" />
          <span className="visually-hidden">タイムマシン表示を使う</span>
        </label>
      </div>

      {on ? (
        <div className={styles.body}>
          <div className={styles.yearRow}>
            <p className={styles.year}>
              <output htmlFor={sliderId} className="t-num">
                {draft}
              </output>
              <span>年</span>
            </p>
            <p className={styles.yearNote}>
              存在していた場所 <strong className="t-num">{existingCount}</strong>件
            </p>
          </div>
          <input
            id={sliderId}
            type="range"
            className={styles.range}
            min={min}
            max={max}
            step={1}
            value={draft}
            aria-label="年"
            onChange={(e) => setDraft(Number(e.target.value))}
            onPointerUp={() => commit(draft)}
            onKeyUp={() => commit(draft)}
            onBlur={() => draft !== filters.year && commit(draft)}
          />
          <div className={styles.scale} aria-hidden="true">
            <span>{min}</span>
            <span>{max}</span>
          </div>
        </div>
      ) : (
        <p className={styles.off}>年を選ぶと、その年にまだあった場所だけを表示します。</p>
      )}
    </section>
  );
}
