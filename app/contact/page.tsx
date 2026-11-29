import type { Metadata } from "next";
import Link from "next/link";
import { SITE } from "@/lib/site";
import styles from "../about/page.module.css";

export const metadata: Metadata = { title: "お問い合わせ" };

export default function ContactPage() {
  return (
    <div className="container page">
      <div className={styles.body}>
        <h1 className="t-page-title">お問い合わせ</h1>
        <section className="section stack-2">
          <h2 className="t-section-title">受け付けていること</h2>
          <ul className={styles.bullets}>
            <li>記録の誤りの指摘</li>
            <li>場所の追加の提案</li>
            <li>写真や記述の削除の依頼</li>
            <li>そのほか当サイトについての質問</li>
          </ul>
        </section>
        <section className="section stack-2">
          <h2 className="t-section-title">連絡の方法</h2>
          <p>GitHub の Issue で受け付けています。GitHub のアカウントが必要です。書いた内容は誰でも読めるので、住所や電話番号などの個人の情報は書かないでください。</p>
          {SITE.repoUrl ? (
            <p>
              <a href={`${SITE.repoUrl}/issues/new/choose`} className="btn btn-secondary" target="_blank" rel="noopener noreferrer">
                Issue を作る(GitHub)
              </a>
            </p>
          ) : (
            <p className="t-muted">公開版では、ここに連絡先へのリンクが出ます。</p>
          )}
        </section>

        <p className={styles.back}>
          <Link href="/">地図に戻る</Link>
        </p>
      </div>
    </div>
  );
}
