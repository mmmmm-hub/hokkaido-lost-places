import type { Metadata } from "next";
import { AskForm } from "@/components/AskForm";
import { loadPlaces } from "@/lib/data";
import { withViews } from "@/lib/popularity";
import { toSummary } from "@/lib/view";

export const metadata: Metadata = { title: "言葉でさがす" };

export default function AskPage() {
  return (
    <div className="container page stack-3">
      <h1 className="t-page-title">言葉でさがす</h1>
      <p className="t-sub">「夕張の炭鉱」のように、場所・年代・種類を入れてください。</p>
      <AskForm places={loadPlaces().map(toSummary).map(withViews)} />
    </div>
  );
}
