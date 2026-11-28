import type { Metadata } from "next";
import { Comments } from "@/components/Comments";

export const metadata: Metadata = { title: "掲示板" };

export default function BoardPage() {
  return (
    <div className="container page stack-3">
      <h1 className="t-page-title">掲示板</h1>
      <p className="t-muted">
        載っていない場所の話、思い出、調べてほしいことなど。場所ごとの話は、その場所のページの下にも書けます。
      </p>
      {process.env.NEXT_PUBLIC_COMMENTS_API ? (
        <Comments thread="board" title="書き込み" />
      ) : (
        <p>掲示板は準備中です。</p>
      )}
    </div>
  );
}
