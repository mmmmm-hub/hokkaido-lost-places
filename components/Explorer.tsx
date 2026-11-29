"use client";

import { ChevronDown, ChevronRight, ChevronUp, LocateFixed, Map as MapIcon, MessageCircle, Shuffle, TrainTrack, SearchX, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { CATEGORIES, CATEGORY_ORDER, type CategoryId } from "@/lib/categories";
import { closedDecades, EMPTY_FILTERS, filterPlaces, filtersToQuery, parseFilters, sortPlaces, type Filters } from "@/lib/filter";
import { distanceKm, formatDistance, type LatLng } from "@/lib/geo";
import { REGIONS, REGION_IDS, type RegionId } from "@/lib/regions";
import { yearsText, type PlaceSummary } from "@/lib/view";
import { CategoryMark } from "./CategoryMark";
import { Photo } from "./Photo";
import { MapView } from "./MapView";
import { askIntent, describeIntent, isEmptyIntent } from "@/lib/ask";
import { MunicipalityPicker } from "./MunicipalityPicker";
import { SearchBox } from "./SearchBox";
import { Sheet } from "./Sheet";
import { LEGAL } from "./nav";
import styles from "./Explorer.module.css";

type Panel = "muni" | "filter" | null;

/** 地図トップ。上に検索とカテゴリ、中央に地図、横(スマホは下)にカード、いちばん下に年のつまみ */
export function Explorer({ places }: { places: PlaceSummary[] }) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  // 年の絞り込みは画面から外したので、古い URL の year は無視する
  const filters = useMemo(() => ({ ...parseFilters(params), year: null }), [params]);
  const selectedId = params.get("p");
  const [opened, setPanel] = useState<Panel>(null);
  // 下のタブ「市町村」から来たとき
  const panel: Panel = params.get("panel") === "muni" ? "muni" : opened;
  const [here, setHere] = useState<LatLng | null>(null);
  const [locating, setLocating] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const cardsRef = useRef<HTMLUListElement>(null);
  const [listOpen, setListOpen] = useState(false);
  const [view, setView] = useState<[number, number, number, number] | null>(null);

  const go = (f: Filters, p: string | null) => {
    const qs = [filtersToQuery(f), p ? `p=${encodeURIComponent(p)}` : ""].filter(Boolean).join("&");
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };
  const setFilters = (f: Filters) => go(f, selectedId);
  const select = (id: string | null) => {
    // ピンを押したら、範囲内の一覧を開いて、その場所のカードを見せる
    if (id) setListOpen(true);
    go(filters, id);
  };

  const visible = useMemo(() => {
    const list = filterPlaces(places, filters);
    if (!here) return sortPlaces(list, "popular");
    const far = (p: PlaceSummary) => (p.coordinates.precision === "municipality" ? Infinity : distanceKm(here, p.coordinates));
    return [...list].sort((a, b) => far(a) - far(b) || 0);
  }, [places, filters, here]);

  const decades = useMemo(() => closedDecades(places), [places]);
  const extra = (filters.regions.length ? 1 : 0) + (filters.closedDecade !== null ? 1 : 0);

  // カードの列は、地図に映っている範囲の場所だけ(多すぎると選べないので最大50件)
  const inView = useMemo(() => {
    const list = view
      ? visible.filter((p) => p.coordinates.lng >= view[0] && p.coordinates.lng <= view[2] && p.coordinates.lat >= view[1] && p.coordinates.lat <= view[3])
      : visible;
    const sel = selectedId ? visible.find((p) => p.id === selectedId) : undefined;
    const top = list.slice(0, 50);
    return sel && !top.includes(sel) ? [sel, ...top] : top;
  }, [visible, view, selectedId]);
  const inViewTotal = view
    ? visible.filter((p) => p.coordinates.lng >= view[0] && p.coordinates.lng <= view[2] && p.coordinates.lat >= view[1] && p.coordinates.lat <= view[3]).length
    : visible.length;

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
  }, [selectedId, inView]);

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
        const nearest = Math.min(...places.filter((p) => p.coordinates.precision !== "municipality").map((p) => distanceKm(at, p.coordinates)));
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
        <SearchBox
          places={places}
          current={filters.line || filters.muni || filters.q}
          onPlace={(id) => go(EMPTY_FILTERS, id)}
          onMunicipality={(muni) => go({ ...EMPTY_FILTERS, muni }, null)}
          onClear={() => {
            setNotice(null);
            go(EMPTY_FILTERS, null);
          }}
          onLine={(line) => {
            setNotice(null);
            go({ ...EMPTY_FILTERS, line }, null);
          }}
          onQuery={async (text) => {
            const intent = await askIntent(text, places);
            if (isEmptyIntent(intent)) {
              go({ ...EMPTY_FILTERS, q: text }, null);
              setNotice(null);
              return;
            }
            go(
              {
                ...EMPTY_FILTERS,
                categories: intent.categories,
                regions: intent.region ? [intent.region] : [],
                muni: intent.municipality ?? "",
                closedDecade: intent.decade,
                q: intent.keyword ?? "",
              },
              null,
            );
            setNotice(`「${describeIntent(intent)}」で絞り込みました`);
          }}
        />
      </div>
      <div className={styles.chips}>
        <button
          type="button"
          className="chip"
          onClick={() => router.push(`/places/${places[Math.floor(Math.random() * places.length)].id}`)}
        >
          <Shuffle size={16} aria-hidden="true" />
          ランダム
        </button>
        {CATEGORY_ORDER.map((c) => (
          <label key={c} className="chip">
            <input type="checkbox" checked={filters.categories.includes(c)} onChange={() => toggle(c)} />
            <CategoryMark category={c} size={18} />
            {CATEGORIES[c].label}
          </label>
        ))}
        <button type="button" className="chip" aria-pressed={filters.muni !== ""} onClick={() => setPanel("muni")}>
          <MapIcon size={16} aria-hidden="true" />
          {filters.muni || "市町村"}
        </button>
        <button type="button" className="chip" onClick={() => setPanel("filter")}>
          <SlidersHorizontal size={16} aria-hidden="true" />
          絞り込み{extra ? `(${extra})` : ""}
        </button>
      </div>
      <div className={styles.map}>
        <MapView
          places={visible}
          onViewChange={setView}
          selectedId={selectedId}
          onSelect={select}
          userLocation={here}
          focusKey={here ? "here" : filters.muni || filters.line || filters.q || (filters.regions[0] ?? "")}
          onMunicipality={(muni) => {
            setListOpen(true);
            go({ ...filters, muni }, null);
          }}
          line={
            filters.line ||
            (() => {
              const sel = selectedId ? places.find((p) => p.id === selectedId) : undefined;
              return sel?.category === "railway" ? (sel.tags[0] ?? "") : "";
            })()
          }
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
        {filters.muni && !notice && visible.length ? (
          <p className={styles.notice} role="status">
            <strong>
              {filters.muni}から消えた場所 {visible.length}件
            </strong>
            <br />
            {CATEGORY_ORDER.map((c) => [c, visible.filter((p) => p.category === c).length] as const)
              .filter(([, n]) => n > 0)
              .map(([c, n]) => `${CATEGORIES[c].label} ${n}`)
              .join("・")}
          </p>
        ) : null}
        {notice ? (
          <p className={styles.notice} role="status">
            {notice}
          </p>
        ) : null}
      </div>

      {/* スマホでは最初は閉じておき、ピンを選んだらその1件だけ、ボタンで範囲内の一覧を開く */}
      <div className={styles.cards} data-open={listOpen}>
        <button type="button" className={styles.listToggle} aria-expanded={listOpen} onClick={() => setListOpen((v) => !v)}>
          {listOpen ? (
            <>
              <ChevronDown size={18} aria-hidden="true" />
              一覧を閉じる
            </>
          ) : (
            <>
              <ChevronUp size={18} aria-hidden="true" />
              <span>
                この範囲の <strong className="t-num">{inViewTotal}</strong>件を見る
              </span>
            </>
          )}
        </button>
        <h2 className={styles.cardsHead}>
          地図の範囲に <strong className="t-num">{inViewTotal}</strong>件{inViewTotal > 50 ? "(人気の50件を表示)" : ""}
        </h2>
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
            {inView.map((p) => (
              <li key={p.id} data-id={p.id} className={styles.card} data-selected={p.id === selectedId}>
                <Link href={`/places/${p.id}`} className={styles.cardMain}>
                  <Photo place={p} size="thumb" />
                  <span className={styles.cardText}>
                    <span className={styles.cardName}>{p.name}</span>
                    <span className={`${styles.cardMeta} t-num`}>({yearsText(p)})</span>
                    <span className={styles.cardNow}>{p.municipality}</span>
                    {p.coordinates.precision === "municipality" ? (
                      <span className={styles.cardMeta}>位置は未確認</span>
                    ) : here ? (
                      <span className={styles.cardMeta}>ここから{formatDistance(distanceKm(here, p.coordinates))}</span>
                    ) : null}
                    <span className={styles.more}>
                      詳しく見る
                      <ChevronRight size={16} aria-hidden="true" />
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {/* 地図の画面にはフッターがないので、PC では一覧の下に置く */}
        <p className={styles.legal}>
          <Link href="/about">このサイトについて</Link>
          {LEGAL.map((n) => (
            <Link key={n.href} href={n.href}>
              {n.label}
            </Link>
          ))}
        </p>
      </div>

      <Sheet
        open={panel === "muni"}
        title="市町村から探す"
        onClose={() => {
          setPanel(null);
          // 町を選んで URL が変わったあとに呼ばれても、選んだ町を消さない
          if (new URLSearchParams(window.location.search).has("panel")) go(filters, selectedId);
        }}
      >
        <MunicipalityPicker
          places={places}
          selected={filters.muni}
          onSelect={(muni) => {
            setHere(null);
            setNotice(null);
            go({ ...EMPTY_FILTERS, muni }, null);
            setPanel(null);
          }}
        />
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
