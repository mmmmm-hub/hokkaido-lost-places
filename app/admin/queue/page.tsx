import { CircleAlert, CircleCheck, ExternalLink, Inbox } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CategoryBadge } from "@/components/CategoryMark";
import { EmptyState } from "@/components/EmptyState";
import { adminEnabled } from "@/lib/admin";
import { CATEGORIES } from "@/lib/categories";
import { loadPlaces } from "@/lib/data";
import { formatJa } from "@/lib/dates";
import { listCandidates } from "@/lib/queue";
import { REGIONS, REGION_IDS } from "@/lib/regions";
import type { Candidate, Place } from "@/lib/schema";
import { approveAction, mergeAction, rejectAction } from "./actions";
import styles from "./page.module.css";

export const metadata: Metadata = { title: "登録候補の確認", robots: { index: false } };
export const dynamic = "force-dynamic";

const STATUS_LABEL: Record<Candidate["status"], string> = {
  pending: "未処理",
  approved: "新規に登録",
  merged: "既存に統合",
  rejected: "見送り",
};

function v(value: string | null | undefined): string {
  return value === null || value === undefined || value === "" ? "—" : value;
}

function dateText(value: string | null): string {
  return value ? formatJa(value) : "—";
}

function CompareTable({ c, existing }: { c: Candidate; existing: Place | undefined }) {
  const e = c.extracted;
  const rows: Array<[string, string, string | null]> = [
    ["名前", e.name, existing ? existing.name : null],
    ["カテゴリ", CATEGORIES[e.category].label, existing ? CATEGORIES[existing.category].label : null],
    ["地域", e.region ? REGIONS[e.region].label : "—", existing ? REGIONS[existing.region].label : null],
    ["市町村", v(e.municipality), existing ? existing.municipality : null],
    ["所在地", v(e.address), existing ? v(existing.address) : null],
    ["座標", e.coordinates ? `${e.coordinates.lat}, ${e.coordinates.lng}` : "—", existing ? `${existing.coordinates.lat}, ${existing.coordinates.lng}` : null],
    ["開設", dateText(e.opened), existing ? dateText(existing.opened) : null],
    ["閉鎖", dateText(e.closed), existing ? dateText(existing.closed) : null],
  ];
  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">項目</th>
            <th scope="col">この候補</th>
            {existing ? <th scope="col">既存: {existing.name}</th> : null}
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, mine, theirs]) => {
            const differs = existing && theirs !== null && mine !== "—" && theirs !== "—" && mine !== theirs;
            return (
              <tr key={label} data-differs={differs || undefined}>
                <th scope="row">{label}</th>
                <td>{mine}</td>
                {existing ? <td>{theirs}</td> : null}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function CandidateCard({ c, places }: { c: Candidate; places: Place[] }) {
  const e = c.extracted;
  const top = c.duplicates[0];
  const existing = top ? places.find((p) => p.id === top.placeId) : undefined;
  const unverified = c.evidence.filter((x) => !x.verified).length;

  return (
    <article className={`card ${styles.cand}`} aria-labelledby={`c-${c.id}`}>
      <header className={styles.candHead}>
        <div className={styles.badges}>
          <CategoryBadge category={e.category} />
          <span className="badge badge-plain">{c.id}</span>
        </div>
        <h2 id={`c-${c.id}`} className={styles.candName}>
          {e.name}
        </h2>
        <p className="t-muted">
          出典:{" "}
          <a href={c.source.url} target="_blank" rel="noopener noreferrer" className={styles.ext}>
            {c.source.title}
            <ExternalLink size={12} aria-hidden="true" />
          </a>
          ({formatJa(c.source.accessed)}閲覧 ・ 抽出 {c.extractor.model})
        </p>
      </header>

      {c.duplicates.length ? (
        <div className="notice">
          <p className={styles.noticeTitle}>すでに登録されている場所と同じかもしれません</p>
          <ul className={styles.dups}>
            {c.duplicates.map((d) => (
              <li key={d.placeId} className="t-small">
                <strong>{d.name}</strong>({d.level === "likely" ? "可能性が高い" : "可能性あり"}): {d.reasons.join("・")}
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="t-small t-sub">既存の記録に、同じ場所らしいものは見つかりませんでした。</p>
      )}

      <CompareTable c={c} existing={existing} />

      <div className="stack-1">
        <h3 className={styles.h3}>概要と現在のようす(抽出結果)</h3>
        <p className="t-small">{e.summary}</p>
        <p className="t-small t-sub">{e.currentStatus ?? "現在のようすは本文に書かれていませんでした。"}</p>
      </div>

      {e.timeline.length ? (
        <div className="stack-1">
          <h3 className={styles.h3}>年表(抽出結果)</h3>
          <ul className={styles.mini}>
            {e.timeline.map((t, i) => (
              <li key={i} className="t-small">
                <span className="t-num">{formatJa(t.date)}</span> {t.label}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="stack-1">
        <h3 className={styles.h3}>根拠の抜粋</h3>
        {c.evidence.length ? (
          <ul className={styles.evidence}>
            {c.evidence.map((x, i) => (
              <li key={i} data-verified={x.verified}>
                {x.verified ? <CircleCheck size={16} aria-label="本文にあり" /> : <CircleAlert size={16} aria-label="本文に見つからない" />}
                <span className="t-small">
                  <span className={styles.evField}>{x.field}</span>「{x.quote}」
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="t-small t-sub">抜粋はありません。出典の原文で確かめてください。</p>
        )}
        {unverified ? <p className={styles.warn}>{unverified}件の抜粋が本文に見つかりませんでした。その項目は特に注意して確かめてください。</p> : null}
      </div>

      {c.notes.length ? (
        <div className="stack-1">
          <h3 className={styles.h3}>メモ</h3>
          <ul className={styles.mini}>
            {c.notes.map((n, i) => (
              <li key={i} className="t-small">
                {n}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className={styles.actions}>
        <form action={mergeAction} className={styles.action}>
          <h3 className={styles.h3}>既存の場所に統合する</h3>
          <input type="hidden" name="candidateId" value={c.id} />
          <label className="field-label" htmlFor={`t-${c.id}`}>
            統合先
          </label>
          <select id={`t-${c.id}`} name="targetId" className="select" defaultValue={top?.placeId ?? ""} required>
            <option value="" disabled>
              選んでください
            </option>
            {places.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}({p.id})
              </option>
            ))}
          </select>
          <button type="submit" className="btn">
            統合する
          </button>
        </form>

        <form action={approveAction} className={styles.action}>
          <h3 className={styles.h3}>新しい場所として登録する</h3>
          <input type="hidden" name="candidateId" value={c.id} />
          <label className="field-label" htmlFor={`id-${c.id}`}>
            id(半角英小文字とハイフン)
          </label>
          <input id={`id-${c.id}`} name="placeId" className="input" required pattern="[a-z0-9]+(-[a-z0-9]+)*" placeholder="例: minami-oyubari-mine" />
          <label className="field-label" htmlFor={`r-${c.id}`}>
            地域
          </label>
          <select id={`r-${c.id}`} name="region" className="select" defaultValue={e.region ?? ""}>
            <option value="">抽出結果のまま</option>
            {REGION_IDS.map((r) => (
              <option key={r} value={r}>
                {REGIONS[r].label}
              </option>
            ))}
          </select>
          <div className={styles.latlng}>
            <div>
              <label className="field-label" htmlFor={`lat-${c.id}`}>
                緯度
              </label>
              <input id={`lat-${c.id}`} name="lat" className="input" inputMode="decimal" defaultValue={e.coordinates?.lat ?? ""} />
            </div>
            <div>
              <label className="field-label" htmlFor={`lng-${c.id}`}>
                経度
              </label>
              <input id={`lng-${c.id}`} name="lng" className="input" inputMode="decimal" defaultValue={e.coordinates?.lng ?? ""} />
            </div>
          </div>
          <button type="submit" className="btn btn-secondary">
            登録する
          </button>
        </form>

        <form action={rejectAction} className={styles.action}>
          <h3 className={styles.h3}>見送る</h3>
          <input type="hidden" name="candidateId" value={c.id} />
          <label className="field-label" htmlFor={`n-${c.id}`}>
            理由
          </label>
          <textarea id={`n-${c.id}`} name="note" className="input" placeholder="例: 出典が個人のまとめで、元の資料が分からない" />
          <button type="submit" className="btn btn-danger">
            見送る
          </button>
        </form>
      </div>
    </article>
  );
}

export default async function QueuePage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  if (!adminEnabled()) notFound();
  const { ok, error } = await searchParams;
  const all = listCandidates();
  const pending = all.filter((c) => c.status === "pending");
  const decided = all.filter((c) => c.status !== "pending");
  const places = loadPlaces();

  return (
    <div className="container page">
      <div className="stack-1">
        <p className="badge badge-plain">開発用の画面(公開サイトには出ません)</p>
        <h1 className="t-page-title">登録候補の確認</h1>
        <p className="t-sub">
          <code>npm run collect</code> で集めた候補です。出典の原文と見比べてから、統合・登録・見送りを選んでください。選ぶと data/ のファイルが書き換わります。
        </p>
      </div>

      {ok ? (
        <p className={`notice ${styles.flash}`} role="status">
          {ok}
        </p>
      ) : null}
      {error ? (
        <p className={`notice notice-dispute ${styles.flash}`} role="alert">
          {error}
        </p>
      ) : null}

      <section className={styles.list} aria-label="未処理の候補">
        {pending.length === 0 ? (
          <EmptyState icon={<Inbox size={32} strokeWidth={1.5} />} title="確認待ちの候補はありません">
            <p>
              新しい資料を読み込むには <code>npm run collect -- &lt;URL&gt;</code> を実行します。
            </p>
          </EmptyState>
        ) : (
          pending.map((c) => <CandidateCard key={c.id} c={c} places={places} />)
        )}
      </section>

      {decided.length ? (
        <details className={styles.decided}>
          <summary>処理済みの候補({decided.length}件)</summary>
          <ul>
            {decided.map((c) => (
              <li key={c.id} className="t-small">
                <span className="badge badge-plain">{STATUS_LABEL[c.status]}</span> {c.extracted.name}
                {c.review?.placeId ? ` → ${c.review.placeId}` : ""}
                {c.review?.note ? `(${c.review.note})` : ""}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}
