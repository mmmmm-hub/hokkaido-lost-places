"use client";

import { Search } from "lucide-react";
import { useState } from "react";
import { answer, describeIntent, isEmptyIntent, readIntent, sanitizeIntent, type Intent } from "@/lib/ask";
import type { PlaceSummary } from "@/lib/view";
import { PlaceCard } from "./PlaceCard";

/** AI の中継先(workers/ask)。未設定なら、言葉の一致だけで探す */
const API = process.env.NEXT_PUBLIC_ASK_API ?? "";
const EXAMPLES = ["夕張の炭鉱", "十勝の廃駅", "1980年代になくなった駅", "空知の学校"];

export function AskForm({ places }: { places: PlaceSummary[] }) {
  const [q, setQ] = useState("");
  const [result, setResult] = useState<{ intent: Intent; list: PlaceSummary[]; byAi: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (text: string) => {
    const question = text.trim();
    if (!question) return;
    setQ(question);
    setBusy(true);
    let intent: Intent | null = null;
    if (API) {
      try {
        const res = await fetch(API, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ q: question }),
          signal: AbortSignal.timeout(10_000),
        });
        if (res.ok) intent = sanitizeIntent(await res.json());
      } catch {
        intent = null;
      }
    }
    const byAi = intent !== null && !isEmptyIntent(intent);
    const used = byAi ? intent! : readIntent(question, places);
    setResult({ intent: used, list: answer(used, places), byAi });
    setBusy(false);
  };

  return (
    <div className="stack-3">
      <form
        className="stack-1"
        onSubmit={(e) => {
          e.preventDefault();
          void run(q);
        }}
      >
        <input className="input" aria-label="さがしたいこと" placeholder="例: 夕張にあった炭鉱" maxLength={100} value={q} onChange={(e) => setQ(e.target.value)} />
        <button type="submit" className="btn" disabled={busy}>
          <Search size={18} aria-hidden="true" />
          {busy ? "さがしています" : "さがす"}
        </button>
      </form>
      <div className="chip-row">
        {EXAMPLES.map((x) => (
          <button key={x} type="button" className="chip" onClick={() => void run(x)}>
            {x}
          </button>
        ))}
      </div>
      {result ? (
        <div className="stack-2" aria-live="polite">
          <p>
            {isEmptyIntent(result.intent)
              ? "場所・年代・種類が読み取れませんでした。「夕張の炭鉱」のように入れてください。"
              : `「${describeIntent(result.intent)}」の記録は${result.list.length}件です。`}
          </p>
          <ul className="stack-1">
            {result.list.slice(0, 20).map((p) => (
              <li key={p.id}>
                <PlaceCard place={p} />
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
