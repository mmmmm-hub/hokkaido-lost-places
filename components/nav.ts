import { BookOpen, Info, MapPin, Star } from "lucide-react";

export const NAV = [
  { href: "/", label: "地図", icon: MapPin },
  { href: "/places", label: "一覧", icon: BookOpen },
  { href: "/favorites", label: "お気に入り", icon: Star },
  { href: "/about", label: "このサイトについて", icon: Info },
] as const;

export function isActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}
