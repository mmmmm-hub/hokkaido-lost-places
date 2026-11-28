"use client";

import { MapPin, Search, TrainTrack } from "lucide-react";
import { useEffect, useState } from "react";
import { suggest, type Suggestion } from "@/lib/filter";
import { periodShort, type PlaceSummary } from "@/lib/view";
import { CategoryMark } from "./CategoryMark";
import styles from "./SearchBox.module.css";

/** 地名・施設名の検索。入力するたびに候補を出す */
export function SearchBox({
  places,
  onPlace,
  onMunicipality,
  onLine,
  onQuery,
  onClear,
  current = "",
}: {
  places: PlaceSummary[];
  onPlace: (id: string) => void;
  onMunicipality: (name: string) => void;
  onLine: (name: string) => void;
  /** 候補を選ばずに言葉で探す(「夕張の炭鉱」など) */
  onQuery: (text: string) => void;
  onClear?: () => void;
  /** いまかかっている絞り込み(路線名・市町村名・言葉)。リンクから開いたときも窓に出す */
  current?: string;
}) {
  const [q, setQ] = useState(current);
  useEffect(() => setQ(current), [current]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const items = suggest(places, q);
  const show = open && q.trim() !== "";

  const choose = (s: Suggestion<PlaceSummary>) => {
    setOpen(false);
    if (s.type === "query") return onQuery(s.text);
    setQ(s.type === "place" ? s.place.name : s.name);
    if (s.type === "muni") onMunicipality(s.name);
    else if (s.type === "line") onLine(s.name);
    else onPlace(s.place.id);
  };

  return (
    <div className={styles.root}>
      <Search size={18} aria-hidden="true" className={styles.icon} />
      <input
        type="search"
        className={`input ${styles.input}`}
        role="combobox"
        aria-label="さがす"
        aria-expanded={show}
        aria-controls="search-list"
        aria-activedescendant={show && items[active] ? `sg-${active}` : undefined}
        autoComplete="off"
        placeholder="町・学校・駅・路線、「夕張の炭鉱」など"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          // ×で消したら、検索でかけた絞り込みも外す
          if (e.target.value === "" && q !== "") onClear?.();
          setOpen(true);
          setActive(0);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => Math.min(a + 1, items.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => Math.max(a - 1, 0));
          } else if (e.key === "Enter" && items[active]) {
            e.preventDefault();
            choose(items[active]);
          } else if (e.key === "Escape") setOpen(false);
        }}
      />
      {show ? (
        <ul id="search-list" role="listbox" className={styles.list}>
          {items.length === 0 ? (
            <li className={styles.none}>「{q}」の記録はまだありません。</li>
          ) : (
            items.map((s, i) => (
              <li
                key={s.type === "place" ? s.place.id : `${s.type}-${s.type === "query" ? s.text : s.name}`}
                id={`sg-${i}`}
                role="option"
                aria-selected={i === active}
                className={styles.item}
                // blur より先に選べるように
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(s)}
              >
                {s.type === "query" ? (
                  <>
                    <Search size={16} aria-hidden="true" />
                    <span>「{s.text}」でさがす</span>
                  </>
                ) : s.type === "muni" ? (
                  <>
                    <MapPin size={16} aria-hidden="true" />
                    <span>
                      {s.name}
                      <span className={styles.sub}>この市町村の記録 {s.count}件</span>
                    </span>
                  </>
                ) : s.type === "line" ? (
                  <>
                    <TrainTrack size={16} aria-hidden="true" />
                    <span>
                      {s.name}
                      <span className={styles.sub}>路線 ・ {s.count}駅</span>
                    </span>
                  </>
                ) : (
                  <>
                    <CategoryMark category={s.place.category} size={16} />
                    <span>
                      {s.place.name}
                      <span className={styles.sub}>
                        {s.place.municipality} ・ {periodShort(s.place)}
                      </span>
                    </span>
                  </>
                )}
              </li>
            ))
          )}
        </ul>
      ) : null}
    </div>
  );
}
