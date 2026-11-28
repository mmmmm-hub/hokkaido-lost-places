/**
 * カテゴリの定義。
 * 画面ではカテゴリを色・図形・文字の3つで示す(docs/decisions/0003-design-colors.md)。
 * ここを変えたら docs/data-spec.md の表も同じコミットで直すこと。
 */
export const CATEGORY_IDS = ["school", "railway", "mine", "facility", "settlement"] as const;
export type CategoryId = (typeof CATEGORY_IDS)[number];

export type MarkerShape = "circle" | "square" | "triangle" | "diamond" | "house";

export interface CategoryInfo {
  id: CategoryId;
  label: string;
  /** 開設のことば(年表と期間の表示に使う) */
  openedVerb: string;
  /** 閉鎖のことば */
  closedVerb: string;
  shape: MarkerShape;
  /** カテゴリの色。白地で文字にも使える濃さにする */
  color: string;
  /** 重複とみなす距離の上限(km)。docs/decisions/0002-merge-logic.md */
  duplicateRadiusKm: number;
}

export const CATEGORIES: Record<CategoryId, CategoryInfo> = {
  railway: {
    id: "railway",
    label: "駅・鉄道",
    openedVerb: "開業",
    closedVerb: "廃止",
    shape: "circle",
    color: "#1c5fb0",
    duplicateRadiusKm: 1,
  },
  school: {
    id: "school",
    label: "学校",
    openedVerb: "開校",
    closedVerb: "閉校",
    shape: "square",
    color: "#2b7a3f",
    duplicateRadiusKm: 1,
  },
  mine: {
    id: "mine",
    label: "炭鉱",
    openedVerb: "開坑",
    closedVerb: "閉山",
    shape: "triangle",
    color: "#3d434a",
    duplicateRadiusKm: 5,
  },
  facility: {
    id: "facility",
    label: "施設",
    openedVerb: "開設",
    closedVerb: "閉鎖",
    shape: "diamond",
    color: "#b35400",
    duplicateRadiusKm: 2,
  },
  settlement: {
    id: "settlement",
    label: "集落",
    openedVerb: "成立",
    closedVerb: "無人化",
    shape: "house",
    color: "#7b3f9e",
    duplicateRadiusKm: 5,
  },
};

/** 画面に並べる順 */
export const CATEGORY_ORDER: CategoryId[] = ["railway", "mine", "school", "facility", "settlement"];

export function isCategoryId(value: string): value is CategoryId {
  return (CATEGORY_IDS as readonly string[]).includes(value);
}
