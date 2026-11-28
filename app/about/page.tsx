import type { Metadata } from "next";
import Link from "next/link";
import { CATEGORIES, CATEGORY_ORDER } from "@/lib/categories";
import { CategoryMark } from "@/components/CategoryMark";
import { SITE } from "@/lib/site";
import styles from "./page.module.css";

export const metadata: Metadata = { title: "このサイトについて" };

export default function AboutPage() {
  return (
    <div className="container page">
      <div className={styles.body}>
        <h1 className="t-page-title">このサイトについて</h1>
        <p className={styles.lead}>{SITE.description}</p>

        <section className="section stack-2" aria-labelledby="what">
          <h2 id="what" className="t-section-title">
            記録している場所
          </h2>
          <p>北海道で閉鎖・廃止・消滅した場所を、次の5つに分けて記録しています。地図では、色ではなく図形の形でカテゴリを見分けます。</p>
          <ul className={styles.cats}>
            {CATEGORY_ORDER.map((c) => (
              <li key={c}>
                <CategoryMark category={c} size={16} className={styles.catMark} />
                <span className={styles.catName}>{CATEGORIES[c].label}</span>
                <span className="t-muted">
                  {CATEGORIES[c].openedVerb}〜{CATEGORIES[c].closedVerb}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="section stack-2" aria-labelledby="timemachine">
          <h2 id="timemachine" className="t-section-title">
            タイムマシン表示のきまり
          </h2>
          <p>年を選ぶと、その年に存在していた場所だけを地図に出します。判定は次のとおりです。</p>
          <ul className={styles.bullets}>
            <li>開設した年から、閉鎖した年までを「存在していた」とします。閉鎖した年も、その年のうちはあったものとして数えます。</li>
            <li>開設した年が分からない場所は、それより前からあったものとして扱います。</li>
            <li>月や日までは見ていません。年だけで判定します。</li>
          </ul>
        </section>

        <section className="section stack-2" aria-labelledby="how">
          <h2 id="how" className="t-section-title">
            記録の作り方
          </h2>
          <p>
            Web 上の資料から、名前・場所・期間などを AI(大規模言語モデル)で取り出して「登録の候補」にします。そのまま公開はせず、人が原文と照らし合わせて確かめてから記録に加えます。
          </p>
          <p>
            同じ場所が複数の資料に出てくるときは1件にまとめ、資料はすべて出典として残します。資料によって年や場所が違うときは、どちらかに決めつけず、両方の値と出典を並べて表示します。
          </p>
        </section>

        <section id="sources" className="section stack-2" aria-labelledby="sources-title">
          <h2 id="sources-title" className="t-section-title">
            出典と利用の注意
          </h2>
          <ul className={styles.bullets}>
            <li>各ページの「出典」に、もとにした資料と閲覧日を載せています。内容は資料をもとに要約したもので、資料の文章をそのまま載せてはいません。</li>
            <li>資料の側が後から書き換えられることがあります。正確さが必要なときは、出典の原文や、自治体・事業者の公式の記録を確かめてください。</li>
            <li>跡地の多くは私有地や立入禁止の場所です。訪ねるときは、所有者や自治体の案内に従ってください。</li>
            <li>地図には国土地理院の地理院タイル(淡色地図)を使っています。</li>
          </ul>
        </section>

        <section id="contribute" className="section stack-2" aria-labelledby="contribute-title">
          <h2 id="contribute-title" className="t-section-title">
            情報の追加・誤りの報告
          </h2>
          <p>
            このサイトのデータとプログラムは公開されていて、どなたでも追加や修正を提案できます。誤りの報告や、場所の追加の提案は GitHub の Issue で受け付けています。
          </p>
          {SITE.repoUrl ? (
            <p>
              <a href={`${SITE.repoUrl}/issues/new/choose`} className="btn btn-secondary" target="_blank" rel="noopener noreferrer">
                Issue を作る(GitHub)
              </a>
            </p>
          ) : (
            <p className="t-muted">リポジトリの場所は、公開の準備ができしだい掲載します。</p>
          )}
          <p className="t-small">
            データの形や出典の付け方は、リポジトリの CONTRIBUTING.md と docs/data-spec.md にまとめています。
          </p>
        </section>

        <p className={styles.back}>
          <Link href="/">地図に戻る</Link>
        </p>
      </div>
    </div>
  );
}
