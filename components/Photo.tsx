import type { PlaceSummary } from "@/lib/view";
import { CategoryMark } from "./CategoryMark";
import styles from "./Photo.module.css";

/** 場所の写真。写真がない記録は、カテゴリのアイコンと「写真なし」を出す(別の写真で代用しない) */
export function Photo({ place, size }: { place: Pick<PlaceSummary, "photo" | "category">; size: "thumb" | "large" }) {
  const cls = `${styles.photo} ${size === "large" ? styles.large : styles.thumb}`;
  if (place.photo) {
    return (
      <span className={cls}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={place.photo.src.startsWith("/") ? `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}${place.photo.src}` : place.photo.src}
          loading="lazy"
          referrerPolicy="no-referrer" alt={place.photo.alt} />
        {size === "large" ? (
          <a href={place.photo.url} target="_blank" rel="noopener noreferrer" className={styles.credit}>
            写真: {place.photo.credit}
          </a>
        ) : null}
      </span>
    );
  }
  return (
    <span className={`${cls} ${styles.none}`}>
      <CategoryMark category={place.category} size={size === "large" ? 48 : 28} />
      <span>写真なし</span>
    </span>
  );
}
