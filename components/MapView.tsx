"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import type { Map as MlMap, Marker } from "maplibre-gl";
import { LoaderCircle, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CATEGORIES } from "@/lib/categories";
import { HOKKAIDO_VIEW, MAP_TILES } from "@/lib/site";
import type { PlaceSummary } from "@/lib/view";
import styles from "./MapView.module.css";

/**
 * loading = 地図の枠ができるまで(全面に表示)
 * tiles   = 枠はできて、背景の地図画像を読み込み中(小さく表示。ピンはもう押せる)
 */
/** オレンジのしずく型のピン */
function pinSvg(selected: boolean): string {
  const w = selected ? 36 : 26;
  const h = Math.round((w * 4) / 3);
  return `<svg width="${w}" height="${h}" viewBox="0 0 24 32" aria-hidden="true"><path d="M12 1C5.9 1 1 5.9 1 12c0 8 11 19 11 19s11-11 11-19C23 5.9 18.1 1 12 1z" fill="${selected ? "#c94f00" : "#ee6c0a"}" stroke="#fff" stroke-width="2"/><circle cx="12" cy="12" r="4.5" fill="#fff"/></svg>`;
}

type Status = "loading" | "tiles" | "ready" | "error";

/**
 * 地図。ピンは HTML 要素(ボタン)で置くので、キーボードと読み上げでも選べる。
 * 同じ位置に複数の場所があるときは、少しずらして並べる。
 */
export function MapView({
  places,
  selectedId,
  onSelect,
  className,
  interactive = true,
  initialZoom,
  userLocation,
  focusKey,
}: {
  places: PlaceSummary[];
  selectedId: string | null;
  onSelect?: (id: string | null) => void;
  className?: string;
  interactive?: boolean;
  /** 指定すると、選んだ場所を中心にこの縮尺で開く(詳細ページの小さな地図) */
  initialZoom?: number;
  userLocation?: { lat: number; lng: number } | null;
  /** 値が変わると、表示中の場所(と現在地)が入る範囲に寄せる */
  focusKey?: string;
}) {
  const userRef = useRef<Marker | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MlMap | null>(null);
  const markersRef = useRef<Map<string, { marker: Marker; el: HTMLButtonElement }>>(new Map());
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const [status, setStatus] = useState<Status>("loading");
  const [libReady, setLibReady] = useState(false);
  const libRef = useRef<typeof import("maplibre-gl") | null>(null);

  // 地図の初期化(1回だけ)
  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    (async () => {
      try {
        const lib = await import("maplibre-gl");
        if (cancelled || !containerRef.current) return;
        // worker は scripts/copy-map-worker.mjs が public/vendor に置く
        lib.setWorkerUrl(`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/vendor/maplibre-gl-worker.mjs`);
        libRef.current = lib;
        const center = selectedId ? places.find((p) => p.id === selectedId)?.coordinates : undefined;
        const map = new lib.Map({
          container: containerRef.current,
          style: {
            version: 8,
            sources: {
              gsi: { type: "raster", tiles: [MAP_TILES.url], tileSize: 256, maxzoom: MAP_TILES.maxzoom, attribution: MAP_TILES.attribution },
            },
            layers: [{ id: "gsi", type: "raster", source: "gsi" }],
          },
          ...(initialZoom && center
            ? { center: [center.lng, center.lat] as [number, number], zoom: initialZoom }
            : {
                bounds: HOKKAIDO_VIEW,
                // スマホは地図の下端にカードが重なるので、その分をあけて北海道全体を入れる
                fitBoundsOptions: {
                  padding: window.matchMedia("(max-width: 899px)").matches ? { top: 4, left: 4, right: 4, bottom: 120 } : 16,
                },
              }),
          maxBounds: [
            [136, 39.5],
            [149.5, 47.5],
          ],
          attributionControl: { compact: false },
          dragRotate: false,
          pitchWithRotate: false,
          touchPitch: false,
          interactive,
          // スマホでは1本指の操作をページのスクロールに使い、地図は2本指で動かす(地図の下の一覧に進めるように)
          cooperativeGestures: interactive && window.matchMedia("(max-width: 1023px)").matches,
          locale: {
            "CooperativeGesturesHandler.WindowsHelpText": "Ctrl キーを押しながらスクロールすると、地図を拡大・縮小できます",
            "CooperativeGesturesHandler.MacHelpText": "⌘ キーを押しながらスクロールすると、地図を拡大・縮小できます",
            "CooperativeGesturesHandler.MobileHelpText": "地図は2本の指で動かせます",
            "NavigationControl.ZoomIn": "拡大",
            "NavigationControl.ZoomOut": "縮小",
          },
        });
        map.touchZoomRotate.disableRotation();
        if (interactive) map.addControl(new lib.NavigationControl({ showCompass: false }), "top-right");
        map.once("style.load", () => {
          if (timer) clearTimeout(timer);
          setStatus((s) => (s === "loading" ? "tiles" : s));
        });
        map.on("load", () => {
          if (timer) clearTimeout(timer);
          setStatus("ready");
        });
        map.on("click", (e) => {
          // ピン以外を押したら選択を外す
          if (!(e.originalEvent.target as HTMLElement).closest("button")) onSelectRef.current?.(null);
        });
        // 20秒たっても地図の枠すらできなければ、エラーとして一覧へ案内する
        timer = setTimeout(() => {
          setStatus((s) => (s === "loading" ? "error" : s));
        }, 20000);
        mapRef.current = map;
        setLibReady(true);
      } catch {
        // WebGL が使えない端末など
        setStatus("error");
      }
    })();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      mapRef.current?.remove();
      mapRef.current = null;
      markersRef.current.clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ピンの追加・削除
  useEffect(() => {
    const map = mapRef.current;
    const lib = libRef.current;
    if (!map || !lib) return;
    const current = markersRef.current;
    const wanted = new Set(places.map((p) => p.id));
    for (const [id, m] of current) {
      if (!wanted.has(id)) {
        m.marker.remove();
        current.delete(id);
      }
    }
    // 同じ位置のものをずらす
    const groups = new Map<string, PlaceSummary[]>();
    for (const p of places) {
      const key = `${p.coordinates.lat.toFixed(3)},${p.coordinates.lng.toFixed(3)}`;
      groups.set(key, [...(groups.get(key) ?? []), p]);
    }
    for (const group of groups.values()) {
      group.forEach((p, i) => {
        const offset: [number, number] = group.length > 1 ? [(i - (group.length - 1) / 2) * 22, 0] : [0, 0];
        const existing = current.get(p.id);
        if (existing) {
          existing.marker.setOffset(offset);
          return;
        }
        const el = document.createElement("button");
        el.type = "button";
        el.className = styles.pin;
        el.setAttribute("aria-label", `${p.name}(${CATEGORIES[p.category].label})`);
        el.title = p.name;
        el.addEventListener("click", (ev) => {
          ev.stopPropagation();
          onSelectRef.current?.(p.id);
        });
        const marker = new lib.Marker({ element: el, anchor: "bottom", offset }).setLngLat([p.coordinates.lng, p.coordinates.lat]).addTo(map);
        current.set(p.id, { marker, el });
      });
    }
    paint();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [places, libReady]);

  // 選択中のピンの見た目と、その場所への移動
  function paint() {
    for (const [id, { el }] of markersRef.current) {
      const p = places.find((x) => x.id === id);
      if (!p) continue;
      const selected = id === selectedId;
      el.innerHTML = pinSvg(selected);
      el.dataset.selected = String(selected);
      el.setAttribute("aria-pressed", String(selected));
      el.style.zIndex = selected ? "2" : "1";
    }
  }

  useEffect(() => {
    paint();
    const map = mapRef.current;
    const p = selectedId ? places.find((x) => x.id === selectedId) : undefined;
    if (map && p && interactive) {
      const target: [number, number] = [p.coordinates.lng, p.coordinates.lat];
      const bounds = map.getBounds();
      if (!bounds.contains(target) || map.getZoom() < 7) {
        map.easeTo({ center: target, zoom: Math.max(map.getZoom(), 9), duration: 600 });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, libReady]);

  // 現在地の印
  useEffect(() => {
    const map = mapRef.current;
    const lib = libRef.current;
    if (!map || !lib) return;
    userRef.current?.remove();
    userRef.current = null;
    if (userLocation) {
      const el = document.createElement("div");
      el.className = styles.user;
      el.setAttribute("role", "img");
      el.setAttribute("aria-label", "現在地");
      userRef.current = new lib.Marker({ element: el }).setLngLat([userLocation.lng, userLocation.lat]).addTo(map);
    }
  }, [userLocation, libReady]);

  // 市町村や現在地を選んだときに、その範囲へ寄せる
  useEffect(() => {
    const map = mapRef.current;
    const lib = libRef.current;
    if (!map || !lib || focusKey === undefined) return;
    if (focusKey === "") return;
    const points = userLocation ? [userLocation, ...places.slice(0, 3).map((p) => p.coordinates)] : places.map((p) => p.coordinates);
    if (!points.length) return;
    const b = new lib.LngLatBounds();
    for (const c of points) b.extend([c.lng, c.lat]);
    map.fitBounds(b, { padding: 56, maxZoom: 11, duration: 600 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusKey, libReady]);

  return (
    <div className={`${styles.wrap} ${className ?? ""}`}>
      <div ref={containerRef} className={styles.map} aria-label="地図" role="region" />
      {status === "loading" ? (
        <div className={styles.overlay} role="status">
          <LoaderCircle size={24} className={styles.spin} aria-hidden="true" />
          <span>地図を読み込んでいます</span>
        </div>
      ) : null}
      {status === "tiles" ? (
        <p className={styles.chip} role="status">
          <LoaderCircle size={14} className={styles.spin} aria-hidden="true" />
          地図を読み込んでいます
        </p>
      ) : null}
      {status === "error" ? (
        <div className={styles.overlay} role="alert">
          <TriangleAlert size={32} aria-hidden="true" strokeWidth={1.5} />
          <p className={styles.errorTitle}>地図を表示できませんでした</p>
          <p className={styles.errorBody}>通信の状態か、ブラウザの設定(WebGL)が原因のことがあります。場所の情報は一覧から見られます。</p>
          <div className={styles.errorActions}>
            <button type="button" className="btn btn-secondary" onClick={() => window.location.reload()}>
              再読み込み
            </button>
            <Link href="/places" className="btn">
              一覧で見る
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
