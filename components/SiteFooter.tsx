"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SITE } from "@/lib/site";
import styles from "./SiteFooter.module.css";

export function SiteFooter() {
  // 地図ページ(PC)は地図を画面いっぱいに使うので、フッターを出さない
  const isMap = usePathname() === "/";
  return (
    <footer className={`${styles.footer} ${isMap ? styles.onMap : ""}`}>
      <div className="container">
        <div className={styles.grid}>
          <div className="stack-1">
            <p className={styles.name}>{SITE.name}</p>
            <p className="t-muted">
              記録は出典の内容をもとに、有志が確認してまとめたものです。現地の多くは私有地や立入禁止の場所です。訪ねるときは所有者や自治体の案内に従ってください。
            </p>
          </div>
          <ul className={styles.links}>
            <li>
              <Link href="/about">このサイトについて</Link>
            </li>
            <li>
              <Link href="/about#sources">出典と利用の注意</Link>
            </li>
            <li>
              <Link href="/about#contribute">情報の追加・誤りの報告</Link>
            </li>
          </ul>
        </div>
        <p className={styles.legal}>
          地図: 国土地理院 地理院タイル(淡色地図)。ソースコードは MIT ライセンスです。
        </p>
      </div>
    </footer>
  );
}
