"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useState } from "react";
import type { Filters } from "@/lib/filter";
import styles from "./TimeMachine.module.css";

/**
 * 画面下に常に置く年のつまみ。「その年に存在した場所」だけを地図に残す。
 * 判定は lib/filter.ts の existedIn。
 */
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

  // 再生: 少しずつ年を進めて、場所が現れては消えるのを見られるようにする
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

  return (
    <section className={styles.root} aria-label="年代で見る">
      <p className={styles.label} aria-live="polite">
        {year === null && draft === max ? (
          <>
            <strong>年を動かすと当時の地図に</strong> <span className="t-num">{count}件／全{total}件</span>
            <span className={styles.hint}>生まれた年や、親が子どもだった年に合わせてみてください</span>
          </>
        ) : (
          <>
            <strong className={`${styles.year} t-num`}>{draft}年</strong>に存在した場所{" "}
            <span className="t-num">
              {count}件／全{total}件
            </span>
          </>
        )}
      </p>
      <div className={styles.controls}>
        <button
          type="button"
          className={`btn btn-secondary ${styles.play}`}
          aria-label={playing ? "年の再生を止める" : "年を順に再生する"}
          onClick={() => {
            if (!playing && (year === null || year >= max)) onChange({ ...filters, year: min });
            setPlaying((v) => !v);
          }}
        >
          {playing ? <Pause size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}
        </button>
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
        <button
          type="button"
          className="btn btn-secondary"
          disabled={year === null}
          onClick={() => {
            setPlaying(false);
            onChange({ ...filters, year: null });
          }}
        >
          全年代
        </button>
      </div>
    </section>
  );
}
