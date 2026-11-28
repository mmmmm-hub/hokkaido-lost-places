/** 廃線跡の線(OpenStreetMap)を、地図に引くために整える */
import { normalizeName } from "./normalize";

type Pt = [number, number];

/** 北海道の線か。青森(津軽半島・下北半島)の線を外す */
export function isHokkaido(pts: Pt[]): boolean {
  const [lng, lat] = pts[Math.floor(pts.length / 2)];
  if (lat < 41.38) return false;
  if (lat < 41.62 && lng > 140.45) return false;
  return true;
}

/** 路線名の比べ方。「標津線（支線）」「函館本線（上砂川支線）」も本の路線名にそろえる */
export function lineKey(name: string): string {
  return name.replace(/^[■□◆]/, "").replace(/[(（].*?[)）]/g, "").trim();
}

/** OSM の名前(「JR江差線」「旧松前線」「戸井線（未成線）」など)を、サイトの路線名に当てる。長い名前を優先 */
export function lineNameOf(names: Array<string | undefined>, lines: string[]): string | null {
  const sorted = [...new Set(lines.map(lineKey))].sort((a, b) => b.length - a.length);
  for (const raw of names) {
    if (!raw) continue;
    const n = normalizeName(raw)
      .replace(/^(jr|国鉄|旧|北海道旅客鉄道)/i, "")
      .replace(/[(（].*?[)）]/g, "");
    const hit = sorted.find((l) => n.startsWith(normalizeName(l)));
    if (hit) return hit;
  }
  return null;
}

/** 点の間引き(ダグラス・ポーカー)。tol は度 */
export function simplifyLine(pts: Pt[], tol: number): Pt[] {
  if (pts.length <= 2) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack: Array<[number, number]> = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    let max = 0;
    let idx = -1;
    const [ax, ay] = pts[a];
    const [bx, by] = pts[b];
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy) || 1e-12;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs(dy * pts[i][0] - dx * pts[i][1] + bx * ay - by * ax) / len;
      if (d > max) {
        max = d;
        idx = i;
      }
    }
    if (idx > 0 && max > tol) {
      keep[idx] = 1;
      stack.push([a, idx], [idx, b]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}
