"use client";

import { CATEGORIES, CATEGORY_ORDER, type CategoryId } from "@/lib/categories";
import type { Filters } from "@/lib/filter";
import { REGIONS, REGION_IDS, type RegionId } from "@/lib/regions";
import { CategoryMark } from "./CategoryMark";
import styles from "./FilterControls.module.css";

/**
 * カテゴリ・地域・閉鎖年代の絞り込み。地図と一覧で同じ部品を使う。
 * カテゴリのチップは図形付きなので、地図の凡例も兼ねる。
 */
export function FilterControls({
  filters,
  onChange,
  decades,
  counts,
  regionsInData,
  idPrefix,
}: {
  filters: Filters;
  onChange: (f: Filters) => void;
  decades: number[];
  /** カテゴリごとの件数(絞り込み前) */
  counts: Partial<Record<CategoryId, number>>;
  regionsInData: RegionId[];
  idPrefix: string;
}) {
  const toggleCategory = (c: CategoryId) => {
    const has = filters.categories.includes(c);
    onChange({ ...filters, categories: has ? filters.categories.filter((x) => x !== c) : [...filters.categories, c] });
  };

  return (
    <div className={styles.root}>
      <fieldset className={styles.group}>
        <legend className="field-label">カテゴリ</legend>
        <div className="chip-row">
          {CATEGORY_ORDER.map((c) => (
            <label key={c} className="chip">
              <input type="checkbox" checked={filters.categories.includes(c)} onChange={() => toggleCategory(c)} />
              <CategoryMark category={c} size={14} className={styles.mark} />
              {CATEGORIES[c].label}
              <span className={styles.count}>{counts[c] ?? 0}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className={styles.row}>
        <div className={styles.group}>
          <label className="field-label" htmlFor={`${idPrefix}-region`}>
            地域(振興局)
          </label>
          <select
            id={`${idPrefix}-region`}
            className="select"
            value={filters.regions[0] ?? ""}
            onChange={(e) => onChange({ ...filters, regions: e.target.value ? [e.target.value as RegionId] : [] })}
          >
            <option value="">すべて</option>
            {REGION_IDS.map((r) => (
              <option key={r} value={r} disabled={!regionsInData.includes(r)}>
                {REGIONS[r].label}
                {regionsInData.includes(r) ? "" : "(記録なし)"}
              </option>
            ))}
          </select>
        </div>
        <div className={styles.group}>
          <label className="field-label" htmlFor={`${idPrefix}-decade`}>
            閉鎖した年代
          </label>
          <select
            id={`${idPrefix}-decade`}
            className="select"
            value={filters.closedDecade ?? ""}
            onChange={(e) => onChange({ ...filters, closedDecade: e.target.value ? Number(e.target.value) : null })}
          >
            <option value="">すべて</option>
            {decades.map((d) => (
              <option key={d} value={d}>
                {d}年代
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}
