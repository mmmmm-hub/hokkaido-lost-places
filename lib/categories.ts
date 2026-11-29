/**
 * カテゴリの定義。
 * 画面ではカテゴリをアイコン(components/CategoryMark.tsx)と文字で示す(docs/decisions/0003-design-colors.md)。
 * ここを変えたら docs/data-spec.md の表も同じコミットで直すこと。
 */
export const CATEGORY_IDS = ["school", "railway", "mine", "facility", "settlement", "town"] as const;
export type CategoryId = (typeof CATEGORY_IDS)[number];

export interface CategoryInfo {
  id: CategoryId;
  label: string;
  /** 開設のことば(年表と期間の表示に使う) */
  openedVerb: string;
  /** 閉鎖のことば */
  closedVerb: string;
  /** 重複とみなす距離の上限(km)。docs/decisions/0002-merge-logic.md */
  duplicateRadiusKm: number;
}

export const CATEGORIES: Record<CategoryId, CategoryInfo> = {
  railway: {
    id: "railway",
    label: "駅・鉄道",
    openedVerb: "開業",
    closedVerb: "廃止",
    duplicateRadiusKm: 1,
  },
  school: {
    id: "school",
    label: "学校",
    openedVerb: "開校",
    closedVerb: "閉校",
    duplicateRadiusKm: 1,
  },
  mine: {
    id: "mine",
    label: "炭鉱・鉱山",
    openedVerb: "開坑",
    closedVerb: "閉山",
    duplicateRadiusKm: 5,
  },
  facility: {
    id: "facility",
    label: "施設",
    openedVerb: "開設",
    closedVerb: "閉鎖",
    duplicateRadiusKm: 2,
  },
  settlement: {
    id: "settlement",
    label: "集落",
    openedVerb: "成立",
    closedVerb: "無人化",
    duplicateRadiusKm: 5,
  },
  town: {
    id: "town",
    label: "旧市町村",
    openedVerb: "成立",
    closedVerb: "廃止",
    duplicateRadiusKm: 1,
  },
};

/** 画面に並べる順 */
export const CATEGORY_ORDER: CategoryId[] = ["school", "railway", "mine", "facility", "settlement", "town"];

export function isCategoryId(value: string): value is CategoryId {
  return (CATEGORY_IDS as readonly string[]).includes(value);
}
