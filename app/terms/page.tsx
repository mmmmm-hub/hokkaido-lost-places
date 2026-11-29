import type { Metadata } from "next";
import Link from "next/link";
import styles from "../about/page.module.css";

export const metadata: Metadata = { title: "利用規約" };

export default function TermsPage() {
  return (
    <div className="container page">
      <div className={styles.body}>
        <h1 className="t-page-title">利用規約</h1>
        <section className="section stack-2">
          <h2 className="t-section-title">この規約について</h2>
          <p>「北海道 消えた場所アーカイブ」(以下「当サイト」)を利用する方は、この規約に同意したものとします。当サイトは個人が運営する非公式のサイトで、自治体や事業者とは関係がありません。</p>
        </section>
        <section className="section stack-2">
          <h2 className="t-section-title">記録の内容</h2>
          <p>記録は公開されている資料をもとにまとめたものです。自動で取り込んで、まだ人が確かめていない記録も多く含みます。正確さ、新しさ、完全さは保証しません。大事なことに使うときは、出典の原文や公式の記録を確かめてください。</p>
        </section>
        <section className="section stack-2">
          <h2 className="t-section-title">現地を訪ねるとき</h2>
          <p>跡地の多くは私有地や立入禁止の場所です。建物が崩れかけている場所や、ヒグマの出る場所もあります。当サイトは立ち入りを勧めません。所有者や自治体の案内に従ってください。</p>
        </section>
        <section className="section stack-2">
          <h2 className="t-section-title">著作権とライセンス</h2>
          <p>プログラムと記録のデータは、特に書いてあるものを除いて MIT ライセンスで公開しています。次のものはそれぞれの条件に従います。</p>
          <ul className={styles.bullets}>
            <li>写真: 各写真に表示している撮影者とライセンス</li>
            <li>廃線跡の線と OpenStreetMap を出典にした記録: © OpenStreetMap contributors(ODbL)</li>
            <li>地図の画像: 国土地理院の地理院タイル</li>
            <li>出典の資料: それぞれの著作者</li>
          </ul>
        </section>
        <section className="section stack-2">
          <h2 className="t-section-title">禁止すること</h2>
          <ul className={styles.bullets}>
            <li>当サイトや利用している配信元に、過度な負荷をかけること</li>
            <li>法令や公序良俗に反する目的で使うこと</li>
            <li>投稿できる欄がある場合に、個人の情報、悪口や差別、宣伝、事実でないことを書くこと</li>
          </ul>
        </section>
        <section className="section stack-2">
          <h2 className="t-section-title">投稿の削除</h2>
          <p>投稿できる欄がある場合、運営者は規約に反すると判断した投稿を、知らせずに非表示または削除できます。</p>
        </section>
        <section className="section stack-2">
          <h2 className="t-section-title">免責</h2>
          <p>当サイトの利用や、利用できなかったことで生じた損害について、運営者は責任を負いません。ただし、運営者に故意または重大な過失がある場合を除きます。リンク先の内容についても責任を負いません。</p>
        </section>
        <section className="section stack-2">
          <h2 className="t-section-title">掲載内容の訂正・削除</h2>
          <p>誤りや、掲載をやめてほしい内容があるときは、<Link href="/contact">お問い合わせ</Link>から知らせてください。確認のうえ、直すか削除します。</p>
        </section>
        <section className="section stack-2">
          <h2 className="t-section-title">規約の変更</h2>
          <p>この規約は変更することがあります。変更後の内容は、このページに載せた時点から適用します。</p>
          <p>制定日: 2026年11月29日</p>
        </section>

        <p className={styles.back}>
          <Link href="/">地図に戻る</Link>
        </p>
      </div>
    </div>
  );
}
