import { CATEGORIES, type CategoryId, type MarkerShape } from "@/lib/categories";

/**
 * カテゴリを表す図形。地図のピン・チップ・バッジで同じ形と色を使う。
 * 図形の定義はこの1か所だけにする。
 */
export function shapeInner(shape: MarkerShape, size: number): string {
  const m = size / 2;
  const pad = 2;
  switch (shape) {
    case "circle":
      return `<circle cx="${m}" cy="${m}" r="${m - pad}"/>`;
    case "square":
      return `<rect x="${pad + 1}" y="${pad + 1}" width="${size - 2 * pad - 2}" height="${size - 2 * pad - 2}"/>`;
    case "triangle":
      return `<polygon points="${m},${pad} ${size - pad},${size - pad - 1} ${pad},${size - pad - 1}"/>`;
    case "diamond":
      return `<polygon points="${m},${pad} ${size - pad},${m} ${m},${size - pad} ${pad},${m}"/>`;
    case "house":
      // 屋根のある家の形(集落)。小さくしても丸や四角と見分けられるように
      return `<polygon points="${m},${pad} ${size - pad},${m - 1} ${size - pad},${size - pad} ${pad},${size - pad} ${pad},${m - 1}"/>`;
  }
}

/** 地図のピン用の SVG 文字列 */
export function shapeSvgString(shape: MarkerShape, size: number, fill: string, stroke: string): string {
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" fill="${fill}" stroke="${stroke}" stroke-width="2" stroke-linejoin="round" aria-hidden="true">${shapeInner(shape, size)}</svg>`;
}

export function CategoryMark({ category, size = 14, className }: { category: CategoryId; size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      aria-hidden="true"
      className={className}
      fill="currentColor"
      style={{ color: `var(--mark, ${CATEGORIES[category].color})` }}
      // 図形は固定の文字列から作るので、外からの入力は入らない
      dangerouslySetInnerHTML={{ __html: shapeInner(CATEGORIES[category].shape, size) }}
    />
  );
}

export function CategoryBadge({ category }: { category: CategoryId }) {
  return (
    <span className="badge badge-category" style={{ borderColor: CATEGORIES[category].color }}>
      <CategoryMark category={category} size={12} />
      {CATEGORIES[category].label}
    </span>
  );
}
