"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import styles from "./SiteHeader.module.css";

const NAV = [
  { href: "/", label: "地図" },
  { href: "/places", label: "一覧" },
  { href: "/about", label: "このサイトについて", short: "概要" },
];

/** ロゴ: 地図の上の「点線の輪郭」。消えたものの跡を表す線画 */
function LogoMark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5">
      <rect x="1.5" y="1.5" width="25" height="25" rx="2" />
      <path d="M1.5 9.5h25M1.5 18.5h25M9.5 1.5v25M18.5 1.5v25" strokeOpacity="0.35" strokeWidth="1" />
      <circle cx="14" cy="14" r="5" strokeDasharray="2.2 2" strokeWidth="1.8" />
    </svg>
  );
}

export function SiteHeader() {
  const pathname = usePathname();
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
  return (
    <header className={`${styles.header} ${pathname === "/" ? styles.wide : ""}`}>
      <div className={styles.inner}>
        <Link href="/" className={styles.brand}>
          <span className={styles.mark}>
            <LogoMark />
          </span>
          <span className={styles.name}>
            <span className={styles.pre}>北海道</span>
            消えた場所アーカイブ
          </span>
        </Link>
        <nav aria-label="サイト内" className={styles.nav}>
          <ul>
            {NAV.map((n) => (
              <li key={n.href}>
                <Link href={n.href} className={styles.link} aria-current={isActive(n.href) ? "page" : undefined}>
                  {n.short ? (
                    <>
                      <span className={styles.long}>{n.label}</span>
                      <span className={styles.short}>{n.short}</span>
                    </>
                  ) : (
                    n.label
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}
