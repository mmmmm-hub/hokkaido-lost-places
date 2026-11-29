import type { Metadata } from "next";
import Link from "next/link";
import styles from "../about/page.module.css";

export const metadata: Metadata = { title: "プライバシーポリシー" };

export default function PrivacyPage() {
  return (
    <div className="container page">
      <div className={styles.body}>
        <h1 className="t-page-title">プライバシーポリシー</h1>
        <section className="section stack-2">
          <h2 className="t-section-title">運営者が集める情報</h2>
          <p>当サイトに会員登録はありません。お気に入りは、お使いの端末のブラウザ(localStorage)にだけ保存し、運営者には送りません。現在地は「現在地を表示」を押して許可したときに端末の中で使うだけで、保存も送信もしません。</p>
        </section>
        <section className="section stack-2">
          <h2 className="t-section-title">外部のサービス</h2>
          <p>ページを表示するとき、お使いの端末から次の事業者のサーバーに接続します。IP アドレスやブラウザの種類などが、各事業者に伝わります。</p>
          <ul className={styles.bullets}>
            <li>GitHub Pages(ページの配信)</li>
            <li>国土地理院(地図の画像)</li>
            <li>Wikimedia Foundation(写真の一部)</li>
          </ul>
        </section>
        <section className="section stack-2">
          <h2 className="t-section-title">投稿と通報</h2>
          <p>コメントや掲示板が使える場合は、入力した名前と本文を保存して公開します。荒らしを防ぐため、IP アドレスをそのままではなく変換した値(ハッシュ)にして保存します。投稿の配信と保存には Cloudflare を使います。</p>
        </section>
        <section className="section stack-2">
          <h2 className="t-section-title">広告について</h2>
          <p>当サイトは、第三者配信の広告サービス「Google AdSense」を利用することがあります。利用する場合、Google などの広告配信事業者は Cookie などを使い、当サイトや他のサイトへの過去のアクセスに基づいた広告を表示します。</p>
          <p>パーソナライズ広告は <a href="https://adssettings.google.com/" target="_blank" rel="noopener noreferrer">Google の広告設定</a> で無効にできます。第三者配信事業者の Cookie は <a href="https://www.aboutads.info/choices/" target="_blank" rel="noopener noreferrer">www.aboutads.info</a> でも無効にできます。Google のデータの扱いは <a href="https://policies.google.com/technologies/partner-sites?hl=ja" target="_blank" rel="noopener noreferrer">Google のパートナーのサイトやアプリでの情報の利用</a> を見てください。</p>
        </section>
        <section className="section stack-2">
          <h2 className="t-section-title">アクセス解析</h2>
          <p>現在、運営者はアクセス解析の道具を入れていません。入れる場合は、このページに書きます。</p>
        </section>
        <section className="section stack-2">
          <h2 className="t-section-title">掲載している人の情報</h2>
          <p>記録に含まれる内容について、削除や訂正を希望するときは<Link href="/contact">お問い合わせ</Link>から知らせてください。公開の場に個人の情報を書かないでください。</p>
        </section>
        <section className="section stack-2">
          <h2 className="t-section-title">変更</h2>
          <p>この方針は変更することがあります。変更後の内容は、このページに載せた時点から適用します。</p>
          <p>制定日: 2026年11月29日</p>
        </section>

        <p className={styles.back}>
          <Link href="/">地図に戻る</Link>
        </p>
      </div>
    </div>
  );
}
