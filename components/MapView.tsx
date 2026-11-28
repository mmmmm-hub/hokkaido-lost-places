"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import type { Map as MlMap, Marker } from "maplibre-gl";
import { LoaderCircle, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { HOKKAIDO_VIEW, MAP_TILES } from "@/lib/site";
import type { PlaceSummary } from "@/lib/view";
import styles from "./MapView.module.css";

/** オレンジのしずく型のピン(地図に画像として登録する。2倍の大きさで描いて高精細にする) */
function pinSvg(selected: boolean): string {
  const w = (selected ? 36 : 26) * 2;
  const h = Math.round((w * 4) / 3);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 24 32"><path d="M12 1C5.9 1 1 5.9 1 12c0 8 11 19 11 19s11-11 11-19C23 5.9 18.1 1 12 1z" fill="${selected ? "#c94f00" : "#ee6c0a"}" stroke="#fff" stroke-width="2"/><circle cx="12" cy="12" r="4.5" fill="#fff"/></svg>`;
}

function loadImage(svg: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
}

/**
 * loading = 地図の枠ができるまで(全面に表示)
 * tiles   = 枠はできて、背景の地図画像を読み込み中(小さく表示。ピンはもう押せる)
 */
type Status = "loading" | "tiles" | "ready" | "error";

/**
 * 地図。件数が多くても重くならないよう、ピンは地図の描画(GeoJSON のレイヤー)に任せ、
 * 近い場所は件数入りの丸にまとめる。キーボードと読み上げでは、地図の横のカードの列から選ぶ。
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
  onViewChange,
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
  /** 地図を動かし終えたときに、映っている範囲 [西, 南, 東, 北] を知らせる */
  onViewChange?: (bounds: [number, number, number, number]) => void;
}) {
  const userRef = useRef<Marker | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MlMap | null>(null);
  const clusterMarkers = useRef<Map<number, Marker>>(new Map());
  const [styleReady, setStyleReady] = useState(false);
  const onViewRef = useRef(onViewChange);
  onViewRef.current = onViewChange;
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
                  padding: window.matchMedia("(max-width: 899px)").matches ? { top: 4, left: 4, right: 4, bottom: 64 } : 16,
                },
              }),
          // 北海道の外にも余裕を持たせて、下端のカードに隠れた場所も上に動かせるようにする
          maxBounds: [
            [128, 33],
            [158, 50],
          ],
          attributionControl: { compact: false },
          dragRotate: false,
          pitchWithRotate: false,
          touchPitch: false,
          interactive,
          // 地図ページはスクロールしないので、1本指でそのまま動かせるようにする
          cooperativeGestures: false,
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
        map.once("style.load", async () => {
          if (timer) clearTimeout(timer);
          setStatus((s) => (s === "loading" ? "tiles" : s));
          const [pin, pinSel] = await Promise.all([loadImage(pinSvg(false)), loadImage(pinSvg(true))]);
          map.addImage("pin", pin, { pixelRatio: 2 });
          map.addImage("pin-selected", pinSel, { pixelRatio: 2 });
          map.addSource("places", {
            type: "geojson",
            data: { type: "FeatureCollection", features: [] },
            cluster: true,
            clusterRadius: 44,
            clusterMaxZoom: 11,
          });
          map.addLayer({
            id: "clusters",
            type: "circle",
            source: "places",
            filter: ["has", "point_count"],
            paint: {
              "circle-color": "#ee6c0a",
              "circle-radius": ["step", ["get", "point_count"], 16, 10, 20, 50, 25],
              "circle-stroke-width": 3,
              "circle-stroke-color": "#ffffff",
            },
          });
          map.addLayer({
            id: "pins",
            type: "symbol",
            source: "places",
            filter: ["!", ["has", "point_count"]],
            layout: { "icon-image": "pin", "icon-anchor": "bottom", "icon-allow-overlap": true },
          });
          map.addLayer({
            id: "pin-selected",
            type: "symbol",
            source: "places",
            filter: ["==", ["get", "id"], ""],
            layout: { "icon-image": "pin-selected", "icon-anchor": "bottom", "icon-allow-overlap": true },
          });
          map.on("click", "pins", (e) => {
            const id = e.features?.[0]?.properties?.id;
            if (typeof id === "string") onSelectRef.current?.(id);
          });
          map.on("click", "clusters", async (e) => {
            const f = e.features?.[0];
            if (!f) return;
            const src = map.getSource("places") as import("maplibre-gl").GeoJSONSource;
            const zoom = await src.getClusterExpansionZoom(f.properties.cluster_id);
            map.easeTo({ center: (f.geometry as GeoJSON.Point).coordinates as [number, number], zoom: zoom + 0.5 });
          });
          for (const layer of ["pins", "clusters"]) {
            map.on("mouseenter", layer, () => (map.getCanvas().style.cursor = "pointer"));
            map.on("mouseleave", layer, () => (map.getCanvas().style.cursor = ""));
          }
          // まとめた丸の件数(文字の描画用のフォントを使わずに、HTML で重ねる)
          const drawCounts = () => {
            const seen = new Set<number>();
            for (const f of map.querySourceFeatures("places", { filter: ["has", "point_count"] })) {
              const id = f.properties.cluster_id as number;
              if (seen.has(id)) continue;
              seen.add(id);
              let mk = clusterMarkers.current.get(id);
              if (!mk) {
                const el = document.createElement("span");
                el.className = styles.count;
                el.textContent = String(f.properties.point_count_abbreviated);
                mk = new lib.Marker({ element: el }).setLngLat((f.geometry as GeoJSON.Point).coordinates as [number, number]);
                clusterMarkers.current.set(id, mk);
              }
              mk.addTo(map);
            }
            for (const [id, mk] of clusterMarkers.current) {
              if (!seen.has(id)) {
                mk.remove();
                clusterMarkers.current.delete(id);
              }
            }
          };
          map.on("render", () => {
            if (map.isSourceLoaded("places")) drawCounts();
          });
          setStyleReady(true);
        });
        map.on("moveend", () => {
          const b = map.getBounds();
          onViewRef.current?.([b.getWest(), b.getSouth(), b.getEast(), b.getNorth()]);
        });
        map.on("load", () => {
          if (timer) clearTimeout(timer);
          setStatus("ready");
        });
        map.on("click", (e) => {
          // ピンとまとめた丸以外を押したら選択を外す
          const hit = map.getLayer("pins") ? map.queryRenderedFeatures(e.point, { layers: ["pins", "clusters"] }) : [];
          if (!hit.length) onSelectRef.current?.(null);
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
      clusterMarkers.current.clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ピンのデータ
  useEffect(() => {
    const src = mapRef.current?.getSource("places") as import("maplibre-gl").GeoJSONSource | undefined;
    if (!src) return;
    for (const mk of clusterMarkers.current.values()) mk.remove();
    clusterMarkers.current.clear();
    src.setData({
      type: "FeatureCollection",
      // 位置が市町村までしか分からないものは、ピンを立てない(推測の場所を示さないため)
      features: places.filter((p) => p.coordinates.precision !== "municipality").map((p) => ({
        type: "Feature",
        properties: { id: p.id },
        geometry: { type: "Point", coordinates: [p.coordinates.lng, p.coordinates.lat] },
      })),
    });
  }, [places, styleReady]);

  // 選んだ場所を目立たせ、その場所へ移動する
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleReady) return;
    map.setFilter("pin-selected", ["==", ["get", "id"], selectedId ?? ""]);
    const p = selectedId ? places.find((x) => x.id === selectedId) : undefined;
    if (p && interactive) {
      const target: [number, number] = [p.coordinates.lng, p.coordinates.lat];
      if (!map.getBounds().contains(target) || map.getZoom() < 9) {
        map.easeTo({ center: target, zoom: Math.max(map.getZoom(), 12), duration: 600 });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, styleReady]);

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
