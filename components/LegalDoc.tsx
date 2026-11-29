import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./LegalDoc.module.css";

/** 項。list があれば、その下に号を (1)(2)… と並べる */
export type Clause = ReactNode | { text: ReactNode; list: ReactNode[] };
export type Article = { title: string; clauses: Clause[] };

const hasList = (c: Clause): c is { text: ReactNode; list: ReactNode[] } => typeof c === "object" && c !== null && "list" in c;

/** 規約の類を「第◯条」「項」「号」の形で出す。番号は並び順から付ける */
export function LegalDoc({ title, preamble, articles }: { title: string; preamble: ReactNode; articles: Article[] }) {
  return (
    <div className="container page">
      <article className={styles.doc}>
        <h1 className="t-page-title">{title}</h1>
        <p>{preamble}</p>
        {articles.map((a, i) => (
          <section key={a.title} id={`a${i + 1}`}>
            <h2 className={styles.head}>
              第{i + 1}条({a.title})
            </h2>
            <ol className={styles.clauses} data-single={a.clauses.length === 1}>
              {a.clauses.map((c, j) => (
                <li key={j}>
                  {hasList(c) ? (
                    <>
                      {c.text}
                      <ol className={styles.items}>
                        {c.list.map((item, k) => (
                          <li key={k}>
                            <span aria-hidden="true">({k + 1})</span>
                            <span>{item}</span>
                          </li>
                        ))}
                      </ol>
                    </>
                  ) : (
                    c
                  )}
                </li>
              ))}
            </ol>
          </section>
        ))}
        <p className={styles.date}>
          附則
          <br />
          2026年11月29日 制定・施行
        </p>
        <p>
          <Link href="/">地図に戻る</Link>
        </p>
      </article>
    </div>
  );
}
