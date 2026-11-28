"use client";

import { Search, SearchX, SlidersHorizontal } from "lucide-react";
import { useMemo, useState } from "react";
import type { CategoryId } from "@/lib/categories";
import { closedDecades, filterPlaces, filtersToQuery, hasActiveFilters, sortPlaces, type SortKey } from "@/lib/filter";
import type { RegionId } from "@/lib/regions";
import type { PlaceSummary } from "@/lib/view";
import { EmptyState } from "./EmptyState";
import { FilterControls } from "./FilterControls";
import { PlaceRowLink } from "./PlaceRow";
import { useFilters } from "./useFilters";
import styles from "./PlaceList.module.css";

const SORTS: Array<{ value: SortKey; label: string }> = [
  { value: "popular", label: "人気順" },
  { value: "closed-desc", label: "閉鎖が新しい順" },
  { value: "closed-asc", label: "閉鎖が古い順" },
  { value: "name", label: "名前の順" },
];

export function PlaceList({ places }: { places: PlaceSummary[] }) {
  const [filters, setFilters, reset] = useFilters();
  const [sort, setSort] = useState<SortKey>("popular");
  // 入力中は URL を書き換えず、確定(Enter・フォーカスを外す)で反映する
  const [query, setQuery] = useState(filters.q);
  // 件数が多いので50件ずつ出す。条件や並び順を変えたら最初に戻す
  const [more, setMore] = useState<{ key: string; limit: number }>({ key: "", limit: 50 });

  const shown = useMemo(() => sortPlaces(filterPlaces(places, filters), sort), [places, filters, sort]);
  const counts = useMemo(() => {
    const c: Partial<Record<CategoryId, number>> = {};
    for (const p of places) c[p.category] = (c[p.category] ?? 0) + 1;
    return c;
  }, [places]);
  const regionsInData = useMemo(() => [...new Set(places.map((p) => p.region))] as RegionId[], [places]);
  const decades = useMemo(() => closedDecades(places), [places]);

  const active = filters.categories.length + filters.regions.length + (filters.closedDecade !== null ? 1 : 0);

  const key = `${filtersToQuery(filters)}|${sort}`;
  const limit = more.key === key ? more.limit : 50;

  return (
    <div className={styles.layout}>
      <div className={styles.controls}>
        <form
          role="search"
          className={styles.search}
          onSubmit={(e) => {
            e.preventDefault();
            setFilters({ ...filters, q: query.trim() });
          }}
        >
          <label htmlFor="list-q" className="field-label">
            名前・市町村で探す
          </label>
          <div className={styles.searchRow}>
            <input
              id="list-q"
              type="search"
              className="input"
              value={query}
              placeholder="例: 夕張、広尾線"
              onChange={(e) => setQuery(e.target.value)}
              onBlur={() => query.trim() !== filters.q && setFilters({ ...filters, q: query.trim() })}
            />
            <button type="submit" className="btn" aria-label="検索">
              <Search size={16} aria-hidden="true" />
            </button>
          </div>
        </form>
        <details className={styles.more}>
          <summary>
            <SlidersHorizontal size={16} aria-hidden="true" />
            カテゴリ・地域で絞り込む{active ? `(${active}件の条件)` : ""}
          </summary>
          <FilterControls
            filters={filters}
            onChange={setFilters}
            decades={decades}
            counts={counts}
            regionsInData={regionsInData}
            idPrefix="list"
          />
        </details>
      </div>

      <div className={styles.results}>
        <div className={styles.resultsHead}>
          <p className="t-small" aria-live="polite">
            <strong className="t-num">{shown.length}</strong>件
            {hasActiveFilters(filters) ? `(全${places.length}件中)` : ""}
          </p>
          <label className={styles.sort}>
            <span className="visually-hidden">並べ替え</span>
            <select className="select" value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
              {SORTS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        {sort === "popular" ? <p className="t-muted">人気順は、ウィキペディアの記事が読まれた回数(直近1年)です。</p> : null}
        {shown.length === 0 ? (
          <EmptyState
            icon={<SearchX size={32} strokeWidth={1.5} />}
            title="条件に合う場所がありません"
            action={
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setQuery("");
                  reset();
                }}
              >
                条件をすべて外す
              </button>
            }
          >
            キーワードを短くするか、カテゴリや地域の条件を外してみてください。
          </EmptyState>
        ) : (
          <ul className={styles.rows}>
            {shown.slice(0, limit).map((p) => (
              <li key={p.id}>
                <PlaceRowLink place={p} />
              </li>
            ))}
          </ul>
        )}
        {shown.length > limit ? (
          <button type="button" className="btn btn-secondary" onClick={() => setMore({ key, limit: limit + 50 })}>
            さらに表示(残り{shown.length - limit}件)
          </button>
        ) : null}
      </div>
    </div>
  );
}
