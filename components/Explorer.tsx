"use client";

import { ChevronRight, LocateFixed, Map as MapIcon, Navigation, SearchX, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { CATEGORIES, CATEGORY_ORDER, type CategoryId } from "@/lib/categories";
import { closedDecades, EMPTY_FILTERS, filterPlaces, filtersToQuery, municipalityCounts, parseFilters, sortPlaces, YEAR_MAX, type Filters } from "@/lib/filter";
import { distanceKm, formatDistance, type LatLng } from "@/lib/geo";
import { REGIONS, REGION_IDS, type RegionId } from "@/lib/regions";
import { yearsText, type PlaceSummary } from "@/lib/view";
import { CategoryMark } from "./CategoryMark";
import { Photo } from "./Photo";
import { MapView } from "./MapView";
import { SearchBox } from "./SearchBox";
import { Sheet } from "./Sheet";
import { TimeMachine } from "./TimeMachine";
import styles from "./Explorer.module.css";

type Panel = "muni" | "filter" | null;

/** 地図トップ。上に検索とカテゴリ、中央に地図、横(スマホは下)にカード、いちばん下に年のつまみ */
export function Explorer({ places, yearMin }: { places: PlaceSummary[]; yearMin: number }) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const filters = useMemo(() => parseFilters(params), [params]);
  const selectedId = params.get("p");
  const [panel, setPanel] = useState<Panel>(null);
  const [here, setHere] = useState<LatLng | null>(null);
  const [locating, setLocating] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const cardsRef = useRef<HTMLUListElement>(null);

  const go = (f: Filters, p: string | null) => {
    const qs = [filtersToQuery(f), p ? `p=${encodeURIComponent(p)}` : ""].filter(Boolean).join("&");
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };
  const setFilters = (f: Filters) => go(f, selectedId);
  const select = (id: string | null) => go(filters, id);

  const visible = useMemo(() => {
    const list = filterPlaces(places, filters);
    if (!here) return sortPlaces(list, "name");
    return [...list].sort((a, b) => distanceKm(here, a.coordinates) - distanceKm(here, b.coordinates));
  }, [places, filters, here]);

  const munis = useMemo(() => municipalityCounts(places), [places]);
  const decades = useMemo(() => closedDecades(places), [places]);
  const extra = (filters.regions.length ? 1 : 0) + (filters.closedDecade !== null ? 1 : 0);

  // 地図のピンを選んだら、対応するカードを見える位置へ
  useEffect(() => {
    const card = cardsRef.current?.querySelector<HTMLElement>(`[data-id="${selectedId}"]`);
    const list = cardsRef.current;
    if (!card || !list) return;
    // scrollIntoView はページ全体も動かすので、カードの列だけを動かす
    const scroller = list.scrollWidth > list.clientWidth ? list : list.parentElement!;
    const c = card.getBoundingClientRect();
    const s = scroller.getBoundingClientRect();
    scroller.scrollBy({
      left: c.left - s.left - (s.width - c.width) / 2,
      top: scroller === list ? 0 : c.top - s.top - 8,
      behavior: "smooth",
    });
  }, [selectedId, visible]);

  const locate = () => {
    if (here) {
      setHere(null);
      setNotice(null);
      return;
    }
    if (!navigator.geolocation) {
      setNotice("この端末では現在地を使えません。市町村から探してください。");
      return;
    }
    setLocating(true);
    setNotice(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const at = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setLocating(false);
        setHere(at);
        const nearest = Math.min(...places.map((p) => distanceKm(at, p.coordinates)));
        setNotice(nearest > 100 ? `いちばん近い記録まで ${formatDistance(nearest)} あります。` : "近い順に並べました。");
      },
      () => {
        setLocating(false);
        setNotice("現在地を取得できませんでした。位置情報の許可を確かめるか、市町村から探してください。");
      },
      { timeout: 10000, maximumAge: 60000 },
    );
  };

  const toggle = (c: CategoryId) =>
    setFilters({
      ...filters,
      categories: filters.categories.includes(c) ? filters.categories.filter((x) => x !== c) : [...filters.categories, c],
    });

  return (
    <div className={styles.explorer}>
      <h1 className="visually-hidden">北海道から姿を消した場所の地図</h1>
      <div className={styles.search}>
        <SearchBox places={places} onPlace={(id) => go(EMPTY_FILTERS, id)} onMunicipality={(muni) => go({ ...EMPTY_FILTERS, muni }, null)} />
      </div>
      <div className={styles.chips}>
        {CATEGORY_ORDER.map((c) => (
          <label key={c} className="chip">
            <input type="checkbox" checked={filters.categories.includes(c)} onChange={() => toggle(c)} />
            <CategoryMark category={c} size={18} />
            {CATEGORIES[c].label}
          </label>
        ))}
        <button type="button" className="chip" onClick={() => setPanel("filter")}>
          <SlidersHorizontal size={16} aria-hidden="true" />
          絞り込み{extra ? `(${extra})` : ""}
        </button>
      </div>
      <div className={styles.time}>
        <TimeMachine filters={filters} onChange={setFilters} min={yearMin} max={YEAR_MAX} count={visible.length} total={places.length} />
      </div>

      <div className={styles.map}>
        <MapView
          places={visible}
          selectedId={selectedId}
          onSelect={select}
          userLocation={here}
          focusKey={here ? "here" : filters.muni || (filters.regions[0] ?? "")}
        />
        <button
          type="button"
          className={styles.locate}
          aria-pressed={here !== null}
          aria-label={here ? "現在地を解除" : "現在地を表示"}
          onClick={locate}
          disabled={locating}
        >
          <LocateFixed size={22} aria-hidden="true" />
        </button>
        {notice ? (
          <p className={styles.notice} role="status">
            {notice}
          </p>
        ) : null}
      </div>

      <div className={styles.cards}>
        <h2 className="visually-hidden">表示している場所 {visible.length}件</h2>
        {visible.length === 0 ? (
          <div className={styles.none}>
            <SearchX size={24} aria-hidden="true" />
            <p>条件に合う場所がありません</p>
            <button type="button" className="btn btn-secondary" onClick={() => go(EMPTY_FILTERS, null)}>
              条件をすべて外す
            </button>
          </div>
        ) : (
          <ul ref={cardsRef}>
            {visible.map((p) => (
              <li key={p.id} data-id={p.id} className={styles.card} data-selected={p.id === selectedId}>
                <button type="button" className={styles.cardMain} aria-pressed={p.id === selectedId} onClick={() => select(p.id)}>
                  <Photo place={p} size="thumb" />
                  <span className={styles.cardText}>
                    <span className={styles.cardName}>{p.name}</span>
                    <span className={`${styles.cardMeta} t-num`}>({yearsText(p)})</span>
                    <span className={styles.cardNow}>{p.now}</span>
                    {here ? <span className={styles.cardMeta}>ここから{formatDistance(distanceKm(here, p.coordinates))}</span> : null}
                  </span>
                </button>
                <Link href={`/places/${p.id}`} className={styles.more} aria-label={`${p.name}を詳しく見る`}>
                  <ChevronRight size={22} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className={styles.entries}>
        <button type="button" className="btn btn-secondary" onClick={() => setPanel("muni")}>
          <MapIcon size={18} aria-hidden="true" />
          <span>{filters.muni || "市町村から探す"}</span>
          <ChevronRight size={16} aria-hidden="true" />
        </button>
        <button type="button" className="btn btn-secondary" aria-pressed={here !== null} onClick={locate} disabled={locating}>
          <Navigation size={18} aria-hidden="true" />
          <span>{locating ? "取得中" : here ? "現在地を解除" : "現在地の近く"}</span>
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      </div>

      <Sheet open={panel === "muni"} title="市町村から探す" onClose={() => setPanel(null)}>
        <ul className={styles.muniList}>
          {[{ name: "", count: places.length }, ...munis].map((m) => (
            <li key={m.name}>
              <button
                type="button"
                className={`btn btn-secondary ${styles.muni}`}
                aria-pressed={filters.muni === m.name}
                onClick={() => {
                  setHere(null);
                  setNotice(null);
                  go({ ...EMPTY_FILTERS, muni: m.name }, null);
                  setPanel(null);
                }}
              >
                {m.name || "すべて"}
                <span className="t-num">{m.count}件</span>
              </button>
            </li>
          ))}
        </ul>
      </Sheet>

      <Sheet open={panel === "filter"} title="絞り込み" onClose={() => setPanel(null)}>
        <label>
          <span className="field-label">地域(振興局)</span>
          <select
            className="select"
            value={filters.regions[0] ?? ""}
            onChange={(e) => setFilters({ ...filters, regions: e.target.value ? [e.target.value as RegionId] : [] })}
          >
            <option value="">すべて</option>
            {REGION_IDS.filter((r) => places.some((p) => p.region === r)).map((r) => (
              <option key={r} value={r}>
                {REGIONS[r].label}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="field-label">閉鎖した年代</span>
          <select
            className="select"
            value={filters.closedDecade ?? ""}
            onChange={(e) => setFilters({ ...filters, closedDecade: e.target.value ? Number(e.target.value) : null })}
          >
            <option value="">すべて</option>
            {decades.map((d) => (
              <option key={d} value={d}>
                {d}年代
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="btn" onClick={() => setPanel(null)}>
          {visible.length}件を表示する
        </button>
      </Sheet>
    </div>
  );
}
