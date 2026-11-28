"use client";

import { MapPin, Search } from "lucide-react";
import { useState } from "react";
import { suggest, type Suggestion } from "@/lib/filter";
import { periodShort, type PlaceSummary } from "@/lib/view";
import { CategoryMark } from "./CategoryMark";
import styles from "./SearchBox.module.css";

/** 地名・施設名の検索。入力するたびに候補を出す */
export function SearchBox({
  places,
  onPlace,
  onMunicipality,
}: {
  places: PlaceSummary[];
  onPlace: (id: string) => void;
  onMunicipality: (name: string) => void;
}) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const items = suggest(places, q);
  const show = open && q.trim() !== "";

  const choose = (s: Suggestion<PlaceSummary>) => {
    setOpen(false);
    setQ(s.type === "muni" ? s.name : s.place.name);
    if (s.type === "muni") onMunicipality(s.name);
    else onPlace(s.place.id);
  };

  return (
    <div className={styles.root}>
      <Search size={18} aria-hidden="true" className={styles.icon} />
      <input
        type="search"
        className={`input ${styles.input}`}
        role="combobox"
        aria-label="地名・施設名で探す"
        aria-expanded={show}
        aria-controls="search-list"
        aria-activedescendant={show && items[active] ? `sg-${active}` : undefined}
        autoComplete="off"
        placeholder="町の名前・学校名・駅名"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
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
            <li className={styles.none}>「{q}」の記録はまだありません。ひらがなや市町村名でも試してください。</li>
          ) : (
            items.map((s, i) => (
              <li
                key={s.type === "muni" ? `m-${s.name}` : s.place.id}
                id={`sg-${i}`}
                role="option"
                aria-selected={i === active}
                className={styles.item}
                // blur より先に選べるように
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(s)}
              >
                {s.type === "muni" ? (
                  <>
                    <MapPin size={16} aria-hidden="true" />
                    <span>
                      {s.name}
                      <span className={styles.sub}>この市町村の記録 {s.count}件</span>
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
