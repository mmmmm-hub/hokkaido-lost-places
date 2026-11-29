import { Building2, GraduationCap, House, Pickaxe, TrainFront, type LucideIcon, Landmark } from "lucide-react";
import { CATEGORIES, type CategoryId } from "@/lib/categories";

const ICONS: Record<CategoryId, LucideIcon> = {
  school: GraduationCap,
  railway: TrainFront,
  mine: Pickaxe,
  facility: Building2,
  settlement: House,
  town: Landmark,
};

/** カテゴリのアイコン。チップ・バッジ・代わりの絵で同じものを使う */
export function CategoryMark({ category, size = 18, className }: { category: CategoryId; size?: number; className?: string }) {
  const Icon = ICONS[category];
  return <Icon size={size} aria-hidden="true" className={className} />;
}

export function CategoryBadge({ category }: { category: CategoryId }) {
  return (
    <span className="badge badge-category">
      <CategoryMark category={category} size={16} />
      {CATEGORIES[category].label}
    </span>
  );
}
