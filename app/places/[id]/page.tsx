import { ArrowLeft, ExternalLink, Flag, Map as MapIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CategoryBadge, CategoryMark } from "@/components/CategoryMark";
import { MiniMap } from "@/components/MiniMap";
import { CATEGORIES } from "@/lib/categories";
import { getPlace, loadPlaces } from "@/lib/data";
import { formatJa } from "@/lib/dates";
import { nearbyPlaces } from "@/lib/filter";
import { formatDistance } from "@/lib/geo";
import type { Place } from "@/lib/schema";
import { SITE } from "@/lib/site";
import { FIELD_LABELS, disputeConclusion, disputeValueText, leadText, locationText, nowText, periodText, toSummary } from "@/lib/view";
import styles from "./page.module.css";

export function generateStaticParams() {
  return loadPlaces().map((p) => ({ id: p.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const p = getPlace(id);
  if (!p) return { title: "見つかりません" };
  return { title: p.name, description: leadText(p) };
}

function sourceNumber(place: Place, id: string) {
  return place.sources.findIndex((s) => s.id === id) + 1;
}

function reportUrl(place: Place): string | null {
  if (!SITE.repoUrl) return null;
  const q = new URLSearchParams({ template: "data-error.yml", title: `[誤り] ${place.name}`, "place-id": place.id });
  return `${SITE.repoUrl}/issues/new?${q.toString()}`;
}

export default async function PlacePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const place = getPlace(id);
  if (!place) notFound();

  const nearby = nearbyPlaces(place, loadPlaces(), 4, 60);
  const cat = CATEGORIES[place.category];
  const report = reportUrl(place);

  return (
    <div className="container page">
      <article className={styles.article}>
        <Link href={`/?p=${place.id}`} className={styles.back}>
          <ArrowLeft size={16} aria-hidden="true" />
          地図に戻る
        </Link>

        <header className="stack-2">
          <CategoryBadge category={place.category} />
          <h1 className="t-page-title">{place.name}</h1>
          <p className={styles.lead} style={{ borderColor: cat.color }}>
            {leadText(place)}
          </p>
          <div className={styles.facts}>
            <p className="t-num">{periodText(place)}</p>
            <p>{locationText(place)}</p>
          </div>
        </header>

        <div className="stack-2 prose">
          <p>{place.summary}</p>
          <p>{place.currentStatus}</p>
        </div>

        {place.disputes.length ? (
          <section className="notice notice-dispute" aria-labelledby="dispute-title">
            <h2 id="dispute-title" className={styles.noticeTitle}>
              出典によって情報が異なります
            </h2>
            <p className="prose">結論：{disputeConclusion(place)}。</p>
            <details className={styles.details}>
              <summary>くわしく見る</summary>
              {place.disputes.map((d) => (
                <div key={d.field} className="stack-1">
                  <p className={styles.field}>
                    {d.field === "opened" ? cat.openedVerb : d.field === "closed" ? cat.closedVerb : FIELD_LABELS[d.field]}
                  </p>
                  <ul>
                    {d.values.map((v) => (
                      <li key={v.value}>
                        <strong className="t-num">{disputeValueText(d.field, v.value)}</strong>
                        {v.note ? `(${v.note})` : ""} 出典{v.sourceIds.map((s) => sourceNumber(place, s)).join("・")}
                      </li>
                    ))}
                  </ul>
                  {d.note ? <p className="prose">{d.note}</p> : null}
                </div>
              ))}
            </details>
          </section>
        ) : null}

        <section aria-labelledby="timeline-title">
          <h2 id="timeline-title" className="t-section-title">
            年表
          </h2>
          <ol className={styles.timeline}>
            {place.timeline.map((e, i) => {
              const n = sourceNumber(place, e.sourceIds[0]);
              return (
                <li
                  key={`${e.date}-${i}`}
                  className={styles.event}
                  data-milestone={e.date === place.opened || e.date === place.closed}
                >
                  <p className={styles.date}>
                    <span className="t-num">{formatJa(e.date)}</span>
                    <a href={`#source-${e.sourceIds[0]}`} className={styles.ref}>
                      出典{n}
                    </a>
                  </p>
                  <p className="prose">{e.label}</p>
                </li>
              );
            })}
          </ol>
        </section>

        <section aria-labelledby="sources-title">
          <h2 id="sources-title" className="t-section-title">
            出典
          </h2>
          <ol className={styles.sources}>
            {place.sources.map((s, i) => (
              <li key={s.id} id={`source-${s.id}`} className={styles.source}>
                <a href={s.url} target="_blank" rel="noopener noreferrer" className={styles.sourceLink}>
                  {i + 1}. {s.title}
                  <ExternalLink size={14} aria-hidden="true" />
                  <span className="visually-hidden">(別のサイトが開きます)</span>
                </a>
                <p className="t-muted">{s.publisher ?? ""}</p>
                <p className="t-muted">
                  {formatJa(s.accessed)}閲覧{s.note ? ` ・ ${s.note}` : ""}
                </p>
              </li>
            ))}
          </ol>
          <p className="t-muted">最終更新 {formatJa(place.updatedAt)}</p>
          <a
            href={report ?? "/about#contribute"}
            className="btn btn-secondary"
            {...(report ? { target: "_blank", rel: "noopener noreferrer" } : {})}
          >
            <Flag size={16} aria-hidden="true" />
            誤りを報告する
          </a>
        </section>

        <section className="stack-2" aria-labelledby="place-title">
          <h2 id="place-title" className="t-section-title">
            場所
          </h2>
          <div className={styles.mapBox}>
            <MiniMap place={toSummary(place)} nearby={nearby.map((n) => toSummary(n.place))} />
          </div>
          {place.coordinates.precision === "approximate" ? <p className="t-muted">地図の位置はおおよそです。</p> : null}
          <Link href={`/?p=${place.id}`} className="btn btn-secondary">
            <MapIcon size={16} aria-hidden="true" />
            大きな地図で見る
          </Link>
        </section>

        <section aria-labelledby="near-title">
          <h2 id="near-title" className="t-section-title">
            近くの消えた場所
          </h2>
          {nearby.length ? (
            <ul className={styles.nearList}>
              {nearby.map(({ place: n, distanceKm }) => (
                <li key={n.id}>
                  <Link href={`/places/${n.id}`} className={styles.near}>
                    <CategoryMark category={n.category} size={18} />
                    <span>
                      <span className={styles.nearName}>{n.name}</span>
                      <span className="t-muted">今: {nowText(n)}</span>
                    </span>
                    <span className="t-muted t-num">{formatDistance(distanceKm)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="t-muted">60km 以内に、ほかの記録はまだありません。</p>
          )}
        </section>
      </article>
    </div>
  );
}
