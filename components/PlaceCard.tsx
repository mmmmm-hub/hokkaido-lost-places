import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { periodShort, type PlaceSummary } from "@/lib/view";
import { Photo } from "./Photo";
import styles from "./PlaceCard.module.css";

/** 写真・名前・存在した年・一言。一覧・お気に入り・近くの場所で共通 */
export function PlaceCard({ place, note, kana }: { place: PlaceSummary; note?: string; kana?: boolean }) {
  return (
    <Link href={`/places/${place.id}`} className={styles.card}>
      <Photo place={place} size="thumb" />
      <span className={styles.text}>
        <span className={styles.name}>{place.name}</span>
        {kana && place.kana ? <span className={styles.sub}>({place.kana})</span> : null}
        <span className={`${styles.sub} t-num`}>{periodShort(place)}</span>
        <span className={styles.now}>{place.municipality}</span>
        {note ? <span className={styles.sub}>{note}</span> : null}
      </span>
      <ChevronRight size={20} aria-hidden="true" />
    </Link>
  );
}
