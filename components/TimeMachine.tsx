"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useState, type CSSProperties } from "react";
import type { Filters } from "@/lib/filter";
import styles from "./TimeMachine.module.css";

/** 年のつまみ。「その年に存在した場所」だけを地図に残す。判定は lib/filter.ts の existedIn */
export function TimeMachine({
  filters,
  onChange,
  min,
  max,
  count,
  total,
}: {
  filters: Filters;
  onChange: (f: Filters) => void;
  min: number;
  max: number;
  count: number;
  total: number;
}) {
  const year = filters.year;
  const [draft, setDraft] = useState(year ?? max);
  const [playing, setPlaying] = useState(false);
  useEffect(() => setDraft(year ?? max), [year, max]);

  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => {
      const next = Math.min((year ?? min) + 3, max);
      onChange({ ...filters, year: next });
      if (next >= max) setPlaying(false);
    }, 600);
    return () => clearTimeout(t);
  }, [playing, year, min, max, filters, onChange]);

  const commit = () => {
    if (draft !== (year ?? max)) onChange({ ...filters, year: draft });
  };
  const ratio = (draft - min) / (max - min);
  const off = year === null && draft === max;

  return (
    <section className={styles.root} aria-label="年代で見る" style={{ "--ratio": ratio } as CSSProperties}>
      <div className={styles.row}>
        <span className={`${styles.end} t-num`}>{min}</span>
        <div className={styles.track}>
          <output className={`${styles.bubble} t-num`}>{off ? "全年代" : `${draft}年`}</output>
          <input
            type="range"
            className={styles.range}
            min={min}
            max={max}
            value={draft}
            aria-label="年"
            onChange={(e) => {
              setPlaying(false);
              setDraft(Number(e.target.value));
            }}
            onPointerUp={commit}
            onKeyUp={commit}
            onBlur={commit}
          />
        </div>
        <span className={`${styles.end} t-num`}>{max}</span>
      </div>
      <div className={styles.foot}>
        <button
          type="button"
          className={styles.small}
          aria-label={playing ? "年の再生を止める" : "年を順に再生する"}
          onClick={() => {
            if (!playing && (year === null || year >= max)) onChange({ ...filters, year: min });
            setPlaying((v) => !v);
          }}
        >
          {playing ? <Pause size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}
        </button>
        <p aria-live="polite">
          {off ? "記録している場所：" : "この年に存在した場所："}
          <strong className="t-num">{count}件</strong>
          <span className="t-num"> ／ 全{total}件</span>
        </p>
        <button
          type="button"
          className={styles.small}
          disabled={year === null}
          onClick={() => {
            setPlaying(false);
            onChange({ ...filters, year: null });
          }}
        >
          解除
        </button>
      </div>
    </section>
  );
}
