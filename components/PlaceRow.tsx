import Link from "next/link";
import { periodShort, locationText, type PlaceSummary } from "@/lib/view";
import { CategoryBadge, CategoryMark } from "./CategoryMark";

/** 一覧の1行の中身。地図ページ(選ぶボタン)と一覧ページ(詳細へのリンク)で共通 */
export function PlaceRowContent({ place }: { place: PlaceSummary }) {
  return (
    <>
      <span className="place-row-mark">
        <CategoryMark category={place.category} size={16} />
      </span>
      <span>
        <span className="place-row-name">{place.name}</span>
        <span className="place-row-meta">
          <span className="t-num">{periodShort(place)}</span>
        </span>
        <span className="place-row-meta">{locationText(place)}</span>
        <span className="place-row-meta">今: {place.now}</span>
        <span className="place-row-badges">
          <CategoryBadge category={place.category} />
          {place.hasDispute ? <span className="badge badge-dispute">出典により情報が異なる</span> : null}
        </span>
      </span>
    </>
  );
}

export function PlaceRowLink({ place }: { place: PlaceSummary }) {
  return (
    <Link href={`/places/${place.id}`} className="place-row">
      <PlaceRowContent place={place} />
    </Link>
  );
}
