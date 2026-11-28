"use client";

import { RotateCcw, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/EmptyState";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="container page">
      <EmptyState
        icon={<TriangleAlert size={32} strokeWidth={1.5} />}
        title="ページを表示できませんでした"
        action={
          <div style={{ display: "flex", gap: "var(--s-1)" }}>
            <button type="button" className="btn" onClick={reset}>
              <RotateCcw size={16} aria-hidden="true" />
              もう一度読み込む
            </button>
            <Link href="/" className="btn btn-secondary">
              地図に戻る
            </Link>
          </div>
        }
      >
        一時的な問題の可能性があります。時間をおいてもう一度お試しください。
      </EmptyState>
    </div>
  );
}
