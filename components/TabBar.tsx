"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV, isActive } from "./nav";
import styles from "./TabBar.module.css";

/** スマホの画面下に固定するタブ */
export function TabBar() {
  const pathname = usePathname();
  return (
    <nav aria-label="タブ" className={styles.bar}>
      {NAV.map(({ href, label, icon: Icon }) => (
        <Link key={href} href={href} className={styles.tab} aria-current={isActive(pathname, href) ? "page" : undefined}>
          <Icon size={22} aria-hidden="true" />
          {label}
        </Link>
      ))}
    </nav>
  );
}
