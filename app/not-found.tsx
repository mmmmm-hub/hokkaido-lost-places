import { MapPinned } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/EmptyState";

export default function NotFound() {
  return (
    <div className="container page">
      <EmptyState
        icon={<MapPinned size={32} strokeWidth={1.5} />}
        title="ページが見つかりません"
        action={
          <div style={{ display: "flex", gap: "var(--s-1)" }}>
            <Link href="/places" className="btn">
              一覧から探す
            </Link>
            <Link href="/" className="btn btn-secondary">
              地図に戻る
            </Link>
          </div>
        }
      >
        URL が変わったか、記録が統合された可能性があります。
      </EmptyState>
    </div>
  );
}
