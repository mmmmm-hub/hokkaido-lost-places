import { BookOpen, Info, Landmark, MapPin, Star } from "lucide-react";

export const NAV = [
  { href: "/", label: "地図", icon: MapPin },
  { href: "/places", label: "一覧", icon: BookOpen },
  { href: "/favorites", label: "お気に入り", icon: Star },
  { href: "/about", label: "このサイトについて", icon: Info },
] as const;

/** スマホの下のタブ。探しに来た人がよく使う順。サイトの説明はメニューに置く */
export const TABS = [
  { href: "/", label: "地図", icon: MapPin },
  { href: "/?panel=muni", label: "市町村", icon: Landmark },
  { href: "/places", label: "一覧", icon: BookOpen },
  { href: "/favorites", label: "お気に入り", icon: Star },
] as const;

export const LEGAL = [
  { href: "/terms", label: "利用規約" },
  { href: "/privacy", label: "プライバシーポリシー" },
  { href: "/disclaimer", label: "免責事項" },
  { href: "/contact", label: "お問い合わせ" },
] as const;

export function isActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}
