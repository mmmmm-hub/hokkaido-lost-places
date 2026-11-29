import type { CategoryId } from "@/lib/categories";

/**
 * 写真のない記録に出す、線だけの絵。カテゴリごとに1つ。
 * 写真の代わりであることが分かるよう、色は付けず細い線で描く。
 */
const DRAWINGS: Record<CategoryId, string> = {
  // 木造2階建ての校舎と時計
  school:
    "M8 62h104M14 62V34h92v28M14 34l46-16 46 16M54 26h12v8H54zM60 28v3l2 1M22 40h10v8H22zM38 40h10v8H38zM72 40h10v8H72zM88 40h10v8H88zM52 62V48h16v14M60 48v14",
  // 小さな駅舎とホーム、駅名標
  railway:
    "M6 62h108M6 56h108M18 56V36h40v20M14 36l22-12 26 12M26 42h8v8h-8zM44 56V44h8v12M78 56V40M92 56V40M74 34h22v8H74zM62 56h52",
  // 立坑櫓とぼた山
  mine:
    "M10 62h100M30 62L42 14M58 62L46 14M42 14h4M36 38h16M34 50h20M38 26h12M44 8a6 6 0 1 1 0.1 0M70 62l14-18 16 18M76 62h4",
  // 箱形の建物と看板
  facility:
    "M10 62h100M22 62V24h76v38M22 32h76M30 40h12v8H30zM54 40h12v8H54zM78 40h12v8H78zM50 62V52h20v10M42 16h36v8H42z",
  // 小さな家が3つ
  settlement:
    "M6 62h108M14 62V42l14-10 14 10v20M24 62v-8h8v8M48 62V36l16-12 16 12v26M58 62v-10h10v10M86 62V46l12-8 12 8v16",
  // 役場の建物
  town: "M6 62h108M28 62V30h64v32M22 30l38-18 38 18M38 38v10M52 38v10M68 38v10M82 38v10M54 62v-8h12v8",
};

export function Illustration({ category, className }: { category: CategoryId; className?: string }) {
  return (
    <svg viewBox="0 0 120 70" className={className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d={DRAWINGS[category]} />
    </svg>
  );
}
