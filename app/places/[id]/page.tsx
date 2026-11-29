import { ArrowLeft, ChevronRight, ExternalLink, Link2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CategoryBadge } from "@/components/CategoryMark";
import { Comments } from "@/components/Comments";
import { FavoriteButton } from "@/components/FavoriteButton";
import { Photo } from "@/components/Photo";
import { PlaceCard } from "@/components/PlaceCard";
import { MiniMap } from "@/components/MiniMap";
import { CATEGORIES } from "@/lib/categories";
import { getMergeIndex, getPlace, loadPlaces } from "@/lib/data";
import { formatJa } from "@/lib/dates";
import { nearbyPlaces } from "@/lib/filter";
import { formatDistance } from "@/lib/geo";
import type { Place } from "@/lib/schema";
import { SITE } from "@/lib/site";
import { FIELD_LABELS, disputeConclusion, disputeValueText, locationText, periodText, toSummary, yearsText } from "@/lib/view";
import styles from "./page.module.css";

export function generateStaticParams() {
  return loadPlaces().map((p) => ({ id: p.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const p = getPlace(id);
  if (!p) return { title: "見つかりません" };
  return { title: p.name, description: p.summary };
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
  const merges = getMergeIndex();
  const mergedTo = merges.to.get(place.id);
  const mergedFromList = merges.from.get(place.id) ?? [];
  const cat = CATEGORIES[place.category];
  const report = reportUrl(place);

  return (
    <div className="container page">
      <article className={styles.article}>
        <Link href={`/?p=${place.id}`} className={styles.back}>
          <ArrowLeft size={16} aria-hidden="true" />
          地図に戻る
        </Link>

        <header className="stack-1">
          <div className={styles.titleRow}>
            <h1 className={styles.name}>{place.name}</h1>
            <FavoriteButton id={place.id} />
          </div>
          {place.kana ? <p>({place.kana})</p> : null}
          <div className={styles.chips}>
            <CategoryBadge category={place.category} />
            <span className="badge t-num">{yearsText(place)}</span>
            {place.category === "railway" && place.tags[0] ? (
              <Link href={`/?line=${encodeURIComponent(place.tags[0])}`} className="badge">
                {place.tags[0]}
              </Link>
            ) : null}
          </div>
        </header>

        <Photo place={toSummary(place)} size="large" />



        <section className="stack-1" aria-labelledby="summary-title">
          <h2 id="summary-title" className="section-heading">
            概要
          </h2>
          <p className="prose">{place.summary}</p>
          <p className="t-muted t-num">
            {periodText(place)} ・ {locationText(place)}
          </p>
        </section>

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
          <h2 id="timeline-title" className="section-heading">
            {place.timeline.length ? "年表" : "場所"}
          </h2>
          {place.coordinates.precision === "municipality" ? (
            <p className="t-muted">場所は{place.municipality}までしか分かっていません。ご存じの方は教えてください。</p>
          ) : (
            <div className={styles.miniWrap}>
              <MiniMap place={toSummary(place)} nearby={[]} />
              <span className={styles.miniLabel}>{place.municipality}</span>
            </div>
          )}
          <ol className={styles.timeline} hidden={!place.timeline.length}>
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
                    <a href={`#source-${e.sourceIds[0]}`} className={styles.ref} aria-label={`出典${n}`}>
                      {n}
                    </a>
                  </p>
                  <p className="prose">{e.label}</p>
                </li>
              );
            })}
          </ol>
        </section>

        {/確認していません|確認できていません/.test(place.currentStatus) && place.currentStatus.length < 30 ? null : (
        <section className="stack-1" aria-labelledby="now-title">
          <h2 id="now-title" className="section-heading">
            その後
          </h2>
          <p className="prose">{place.currentStatus}</p>
        </section>
        )}

        <section aria-labelledby="sources-title">
          <h2 id="sources-title" className="section-heading">
            出典
          </h2>
          <ol className={styles.sources}>
            {place.sources.map((s, i) => (
              <li key={s.id} id={`source-${s.id}`} className={styles.source}>
                <a href={s.url} target="_blank" rel="noopener noreferrer" className={styles.sourceLink}>
                  <Link2 size={18} aria-hidden="true" />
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
          <p className={styles.foot}>
            最終更新 {formatJa(place.updatedAt)} ・{" "}
            <a href={report ?? "/about#contribute"} {...(report ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
              誤りを報告
            </a>
          </p>
        </section>

        {place.coordinates.precision === "approximate" ? <p className="t-muted">地図の位置はおおよそです。</p> : null}

        {mergedTo || mergedFromList.length ? (
          <section className="stack-1" aria-labelledby="merge-title">
            <h2 id="merge-title" className="section-heading">
              統合のながれ
            </h2>
            {mergedFromList.length ? (
              <p>
                この学校に統合された学校:{" "}
                {mergedFromList.map((m, i) => (
                  <span key={m.id}>
                    {i ? "、" : ""}
                    <Link href={`/places/${m.id}`}>{m.name}</Link>
                  </span>
                ))}
              </p>
            ) : null}
            {mergedTo ? (
              <p>
                統合先: {mergedTo.target ? <Link href={`/places/${mergedTo.target.id}`}>{mergedTo.target.name}</Link> : mergedTo.name}
              </p>
            ) : null}
          </section>
        ) : null}

        <section className={styles.near} aria-labelledby="near-title">
          <div className={styles.nearHead}>
            <h2 id="near-title">近くの場所</h2>
            <Link href={`/?p=${place.id}`}>
              もっと見る
              <ChevronRight size={16} aria-hidden="true" />
            </Link>
          </div>
          {place.coordinates.precision === "municipality" ? (
            <p className="t-muted">
              <Link href={`/?muni=${encodeURIComponent(place.municipality)}`}>{place.municipality}の記録をまとめて見る</Link>
            </p>
          ) : nearby.length ? (
            <ul className="stack-1">
              {nearby.map(({ place: n, distanceKm }) => (
                <li key={n.id}>
                  <PlaceCard place={toSummary(n)} kana note={`ここから${formatDistance(distanceKm)}`} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="t-muted">60km 以内に、ほかの記録はまだありません。</p>
          )}
        </section>
        <Comments thread={place.id} title="思い出・今のようす" />
      </article>
    </div>
  );
}
