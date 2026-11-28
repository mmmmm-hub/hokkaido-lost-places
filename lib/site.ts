/** サイト全体の設定。公開するときに変える値はここに集める。 */
export const SITE = {
  name: "北海道 消えた場所アーカイブ",
  shortName: "消えた場所アーカイブ",
  description:
    "閉校した学校、廃駅・廃線、閉山した炭鉱、閉鎖された施設、無人になった集落。北海道から姿を消した場所の記録を、出典つきで1つの地図にまとめています。",
  /**
   * GitHub のリポジトリの URL。設定すると、詳細ページに「誤りを報告」のリンク(Issue テンプレート)が出る。
   * 例: NEXT_PUBLIC_REPO_URL=https://github.com/<owner>/hokkaido-lost-places
   */
  repoUrl: process.env.NEXT_PUBLIC_REPO_URL || null,
} as const;

export const MAP_TILES = {
  url: "https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png",
  attribution: '<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener">地理院タイル</a>',
  maxzoom: 18,
} as const;

/** 北海道全体が入る範囲 [[西, 南], [東, 北]] */
export const HOKKAIDO_VIEW: [[number, number], [number, number]] = [
  [139.7, 41.35],
  [145.6, 45.55],
];
