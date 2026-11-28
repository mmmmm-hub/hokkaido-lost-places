import type { Metadata } from "next";
import { AskForm } from "@/components/AskForm";
import { loadPlaces } from "@/lib/data";
import { withViews } from "@/lib/popularity";
import { toSummary } from "@/lib/view";

export const metadata: Metadata = { title: "相談してさがす" };

export default function AskPage() {
  return (
    <div className="container page stack-3">
      <h1 className="t-page-title">相談してさがす</h1>
      <p className="t-sub">場所・年代・種類を、ふだんの言葉で入れてください。答えはこのサイトの記録からだけ出します。</p>
      <AskForm places={loadPlaces().map(toSummary).map(withViews)} />
    </div>
  );
}
