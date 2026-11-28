"use client";

import { ArrowRight, SearchX, SlidersHorizontal, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import type { CategoryId } from "@/lib/categories";
import { closedDecades, filterPlaces, hasActiveFilters, sortPlaces, YEAR_MAX, type Filters } from "@/lib/filter";
import type { RegionId } from "@/lib/regions";
import { locationText, periodShort, type PlaceSummary } from "@/lib/view";
import { CategoryBadge } from "./CategoryMark";
import { EmptyState } from "./EmptyState";
import { FilterControls } from "./FilterControls";
import { MapView } from "./MapView";
import { PlaceRowContent } from "./PlaceRow";
import { TimeMachine } from "./TimeMachine";
import { useFilters } from "./useFilters";
import styles from "./Explorer.module.css";

/** 地図ページ。絞り込み・タイムマシン・地図・一覧をまとめる */
export function Explorer({ places, yearMin }: { places: PlaceSummary[]; yearMin: number }) {
  const [filters, setFilters, reset] = useFilters();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [filtersOpen, setFiltersOpen] = useState(false);

  // 絞り込みは一覧ページと同じ関数を使う
  const visible = useMemo(() => sortPlaces(filterPlaces(places, filters), "name"), [places, filters]);
  const selectedId = params.get("p");
  const selected = visible.find((p) => p.id === selectedId) ?? null;

  const select = (id: string | null) => {
    const next = new URLSearchParams(params.toString());
    if (id) next.set("p", id);
    else next.delete("p");
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const counts = useMemo(() => {
    const c: Partial<Record<CategoryId, number>> = {};
    for (const p of places) c[p.category] = (c[p.category] ?? 0) + 1;
    return c;
  }, [places]);
  const regionsInData = useMemo(() => [...new Set(places.map((p) => p.region))] as RegionId[], [places]);
  const decades = useMemo(() => closedDecades(places), [places]);
  const active = hasActiveFilters({ ...filters, year: null });
  const activeCount = filters.categories.length + filters.regions.length + (filters.closedDecade !== null ? 1 : 0);

  const onChange = (f: Filters) => setFilters(f);

  return (
    <div className={styles.explorer}>
      <aside className={styles.aside} aria-label="絞り込みと一覧">
        <div className={styles.head}>
          <h1 className={styles.title}>北海道から姿を消した場所</h1>
          <p className={styles.count} aria-live="polite">
            <span className="t-num">{places.length}</span>件のうち <strong className="t-num">{visible.length}</strong>件を表示
          </p>
          <div className={styles.headActions}>
            <button
              type="button"
              className={`btn btn-secondary ${styles.filterToggle}`}
              aria-expanded={filtersOpen}
              aria-controls="map-filters"
              onClick={() => setFiltersOpen((v) => !v)}
            >
              <SlidersHorizontal size={16} aria-hidden="true" />
              絞り込み{activeCount ? `(${activeCount})` : ""}
            </button>
            {active ? (
              <button type="button" className={`btn btn-quiet ${styles.clearBtn}`} onClick={() => setFilters({ ...filters, categories: [], regions: [], closedDecade: null, q: "" })}>
                条件を外す
              </button>
            ) : null}
          </div>
        </div>

        <div id="map-filters" className={styles.filters} data-open={filtersOpen}>
          <FilterControls
            filters={filters}
            onChange={onChange}
            decades={decades}
            counts={counts}
            regionsInData={regionsInData}
            idPrefix="map"
          />
        </div>

        <div className={styles.time}>
          <TimeMachine filters={filters} onChange={onChange} min={yearMin} max={YEAR_MAX} existingCount={visible.length} idPrefix="map" />
        </div>

        <div className={styles.list}>
          <h2 className="visually-hidden">表示している場所</h2>
          {visible.length === 0 ? (
            <EmptyState
              icon={<SearchX size={32} strokeWidth={1.5} />}
              title="条件に合う場所がありません"
              action={
                <button type="button" className="btn btn-secondary" onClick={reset}>
                  条件をすべて外す
                </button>
              }
            >
              {filters.year !== null
                ? `${filters.year}年の時点で存在していた場所は、この条件では見つかりませんでした。年や条件を変えてみてください。`
                : "カテゴリや地域、年代の条件を変えてみてください。"}
            </EmptyState>
          ) : (
            <ul>
              {visible.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    className={`place-row ${styles.rowButton}`}
                    aria-pressed={p.id === selectedId}
                    onClick={() => select(p.id === selectedId ? null : p.id)}
                  >
                    <PlaceRowContent place={p} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>

      <div className={styles.mapArea}>
        <div className={styles.mapBox}>
          <MapView places={visible} selectedId={selected?.id ?? null} onSelect={select} />
        </div>
        {selected ? (
          <section className={styles.selected} aria-label="選んだ場所">
            <div className={styles.selectedHead}>
              <CategoryBadge category={selected.category} />
              <button type="button" className={`btn btn-quiet ${styles.close}`} onClick={() => select(null)} aria-label="閉じる">
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            <h2 className={styles.selectedName}>{selected.name}</h2>
            <p className={styles.selectedMeta}>
              <span className="t-num">{periodShort(selected)}</span> ・ {locationText(selected)}
            </p>
            <p className={styles.selectedSummary}>{selected.summary}</p>
            <Link href={`/places/${selected.id}`} className="btn">
              詳しく見る
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </section>
        ) : null}
        <MapLegend />
      </div>
    </div>
  );
}

function MapLegend() {
  return (
    <p className={styles.legend}>
      <span className={styles.legendDot} data-kind="base" aria-hidden="true" />
      場所
      <span className={styles.legendDot} data-kind="accent" aria-hidden="true" />
      選んでいる場所
    </p>
  );
}
