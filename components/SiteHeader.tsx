"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "./Logo";
import { LEGAL, NAV, isActive } from "./nav";
import styles from "./SiteHeader.module.css";

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);
  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link href="/" className={styles.brand}>
          <span className={styles.logo}>
            <Logo />
          </span>
          <span className={styles.name}>
            北海道
            <br />
            消えた場所アーカイブ
          </span>
        </Link>
        <nav aria-label="サイト内" className={styles.nav}>
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className={styles.link} aria-current={isActive(pathname, n.href) ? "page" : undefined}>
              {n.label}
            </Link>
          ))}
        </nav>
        <button type="button" className={styles.menuBtn} aria-expanded={open} aria-controls="site-menu" onClick={() => setOpen((v) => !v)}>
          {open ? <X size={30} aria-hidden="true" /> : <Menu size={30} aria-hidden="true" />}
          <span className="visually-hidden">{open ? "メニューを閉じる" : "メニュー"}</span>
        </button>
      </div>
      {open ? (
        <ul id="site-menu" className={styles.menu}>
          {NAV.map((n) => (
            <li key={n.href}>
              <Link href={n.href}>{n.label}</Link>
            </li>
          ))}
          {process.env.NEXT_PUBLIC_COMMENTS_API ? (
            <li>
              <Link href="/board">掲示板</Link>
            </li>
          ) : null}
          <li>
            <Link href="/about#contribute">誤りの報告・情報の追加</Link>
          </li>
          {LEGAL.map((n) => (
            <li key={n.href}>
              <Link href={n.href}>{n.label}</Link>
            </li>
          ))}
        </ul>
      ) : null}
    </header>
  );
}
