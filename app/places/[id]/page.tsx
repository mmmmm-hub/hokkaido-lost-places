import { ChevronRight, ExternalLink, Flag } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CategoryBadge, CategoryMark } from "@/components/CategoryMark";
import { MiniMap } from "@/components/MiniMap";
import { CATEGORIES } from "@/lib/categories";
import { getPlace, loadPlaces } from "@/lib/data";
import { formatJa, spanYears } from "@/lib/dates";
import { nearbyPlaces } from "@/lib/filter";
import { formatDistance } from "@/lib/geo";
import { REGIONS } from "@/lib/regions";
import type { Place, TimelineEvent } from "@/lib/schema";
import { SITE } from "@/lib/site";
import { FIELD_LABELS, disputeValueText, periodText, toSummary } from "@/lib/view";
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

function SourceRefs({ ids, place }: { ids: string[]; place: Place }) {
  return (
    <span className={styles.refs}>
      {ids.map((id) => {
        const n = place.sources.findIndex((s) => s.id === id) + 1;
        return (
          <a key={id} href={`#source-${id}`} className={styles.ref} aria-label={`出典${n}`}>
            [{n}]
          </a>
        );
      })}
    </span>
  );
}

function isMilestone(place: Place, e: TimelineEvent) {
  return e.date === place.opened || e.date === place.closed;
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

  const all = loadPlaces();
  const nearby = nearbyPlaces(place, all, 5, 60);
  const cat = CATEGORIES[place.category];
  const span = spanYears(place.opened, place.closed);
  const report = reportUrl(place);

  return (
    <div className="container page">
      <nav aria-label="現在地" className={styles.crumbs}>
        <ol>
          <li>
            <Link href="/">地図</Link>
          </li>
          <li aria-hidden="true">
            <ChevronRight size={14} />
          </li>
          <li>
            <Link href="/places">一覧</Link>
          </li>
          <li aria-hidden="true">
            <ChevronRight size={14} />
          </li>
          <li aria-current="page">{place.name}</li>
        </ol>
      </nav>

      <header className={styles.header}>
        <div className={styles.badges}>
          <CategoryBadge category={place.category} />
          {place.disputes.length ? <span className="badge badge-dispute">出典により情報が異なる</span> : null}
        </div>
        <h1 className="t-page-title">{place.name}</h1>
        {place.kana ? <p className="t-muted">{place.kana}</p> : null}
        <dl className={styles.facts}>
          <div>
            <dt>存在した期間</dt>
            <dd className="t-num">
              {periodText(place)}
              {span !== null ? <span className="t-muted">(約{span}年)</span> : null}
            </dd>
          </div>
          <div>
            <dt>所在地</dt>
            <dd>
              {REGIONS[place.region].label} ・ {place.address ?? place.municipality}
            </dd>
          </div>
          {place.aliases.length ? (
            <div>
              <dt>別名・旧名</dt>
              <dd>{place.aliases.join("、")}</dd>
            </div>
          ) : null}
        </dl>
      </header>

      <div className={styles.columns}>
        <div className={styles.main}>
          {place.disputes.length ? (
            <section className="notice notice-dispute" aria-labelledby="dispute-title">
              <h2 id="dispute-title" className={styles.noticeTitle}>
                出典によって情報が異なる項目があります
              </h2>
              <p className="t-small">どちらが正しいかは確かめられていません。このページの表示は先頭の値を採っています。</p>
              <ul className={styles.disputes}>
                {place.disputes.map((d) => (
                  <li key={d.field}>
                    <p className={styles.disputeField}>
                      {d.field === "opened" ? cat.openedVerb : d.field === "closed" ? cat.closedVerb : FIELD_LABELS[d.field]}
                    </p>
                    <ul>
                      {d.values.map((v) => (
                        <li key={v.value} className="t-small">
                          <strong className="t-num">{disputeValueText(d.field, v.value)}</strong>
                          {v.note ? `(${v.note})` : ""}
                          <SourceRefs ids={v.sourceIds} place={place} />
                        </li>
                      ))}
                    </ul>
                    {d.note ? <p className={`t-small ${styles.disputeNote}`}>{d.note}</p> : null}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section className="stack-1" aria-labelledby="summary-title">
            <h2 id="summary-title" className="t-section-title">
              どんな場所だったか
            </h2>
            <p>{place.summary}</p>
          </section>

          <section className="stack-1" aria-labelledby="now-title">
            <h2 id="now-title" className="t-section-title">
              現在のようす
            </h2>
            <p>{place.currentStatus}</p>
          </section>

          <section aria-labelledby="timeline-title">
            <h2 id="timeline-title" className="t-section-title">
              年表
            </h2>
            <ol className={styles.timeline}>
              {place.timeline.map((e, i) => (
                <li key={`${e.date}-${i}`} className={styles.event} data-milestone={isMilestone(place, e)}>
                  <span className={`${styles.eventDate} t-num`}>{formatJa(e.date)}</span>
                  <span className={styles.eventBody}>
                    {isMilestone(place, e) ? (
                      <span className="visually-hidden">{e.date === place.opened ? `(${cat.openedVerb})` : `(${cat.closedVerb})`}</span>
                    ) : null}
                    {e.label}
                    <SourceRefs ids={e.sourceIds} place={place} />
                  </span>
                </li>
              ))}
            </ol>
          </section>

          <section aria-labelledby="sources-title" className={styles.sources}>
            <h2 id="sources-title" className="t-section-title">
              出典
            </h2>
            <ol>
              {place.sources.map((s, i) => (
                <li key={s.id} id={`source-${s.id}`} className={styles.source}>
                  <span className={`${styles.sourceNum} t-num`}>[{i + 1}]</span>
                  <span>
                    <a href={s.url} target="_blank" rel="noopener noreferrer" className={styles.sourceLink}>
                      {s.title}
                      <ExternalLink size={14} aria-hidden="true" />
                      <span className="visually-hidden">(別のサイトが開きます)</span>
                    </a>
                    <span className={`t-muted ${styles.sourceMeta}`}>
                      {s.publisher ? `${s.publisher} ・ ` : ""}
                      {formatJa(s.accessed)}閲覧
                      {s.note ? ` ・ ${s.note}` : ""}
                    </span>
                  </span>
                </li>
              ))}
            </ol>
          </section>

          <section className={styles.report}>
            <p className="t-small">
              記録の誤りや、ほかの出典をご存じでしたらお知らせください。最終更新 {formatJa(place.updatedAt)}。
            </p>
            {report ? (
              <a href={report} className="btn btn-secondary" target="_blank" rel="noopener noreferrer">
                <Flag size={16} aria-hidden="true" />
                誤りを報告する
              </a>
            ) : (
              <Link href="/about#contribute" className="btn btn-secondary">
                <Flag size={16} aria-hidden="true" />
                誤りの報告のしかた
              </Link>
            )}
          </section>
        </div>

        <aside className={styles.side} aria-label="位置と近くの場所">
          <section className="stack-1">
            <h2 className={styles.sideTitle}>位置</h2>
            <div className={styles.mapBox}>
              <MiniMap place={toSummary(place)} nearby={nearby.map((n) => toSummary(n.place))} />
            </div>
            <p className="t-muted t-num">
              北緯 {place.coordinates.lat.toFixed(4)} 東経 {place.coordinates.lng.toFixed(4)}
              {place.coordinates.precision === "approximate" ? "(おおよその位置)" : ""}
            </p>
          </section>

          <section className="stack-1">
            <h2 className={styles.sideTitle}>近くの消えた場所</h2>
            {nearby.length ? (
              <ul>
                {nearby.map(({ place: n, distanceKm }) => (
                  <li key={n.id}>
                    <Link href={`/places/${n.id}`} className={styles.near}>
                      <CategoryMark category={n.category} size={14} className={styles.nearMark} />
                      <span className={styles.nearName}>{n.name}</span>
                      <span className="t-muted t-num">{formatDistance(distanceKm)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="t-muted">60km 以内に、ほかの記録はまだありません。</p>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
