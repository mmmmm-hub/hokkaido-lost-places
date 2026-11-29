import type { Metadata } from "next";
import Link from "next/link";
import { LegalDoc } from "@/components/LegalDoc";

const ext = (href: string, text: string) => (
  <a href={href} target="_blank" rel="noopener noreferrer">
    {text}
  </a>
);

export const metadata: Metadata = { title: "プライバシーポリシー" };

export default function PrivacyPage() {
  return (
    <LegalDoc
      title="プライバシーポリシー"
      preamble="「北海道 消えた場所アーカイブ」(以下「当サイト」)の運営者(以下「運営者」)は、利用者の情報を次のとおり取り扱います。"
      articles={[
        { title: "基本方針", clauses: ["運営者は、個人情報の保護に関する法律その他の関係法令を守り、利用者の情報を適切に取り扱います。"] },
        {
          title: "端末の中で扱う情報",
          clauses: [
            "当サイトに会員登録はありません。",
            "お気に入りに登録した場所は、利用者の端末のブラウザ(localStorage)にだけ保存し、運営者には送信しません。",
            "現在地は、利用者が「現在地を表示」を操作して許可した場合に、端末の中で近い順の並べ替えと表示に使います。運営者は保存も送信もしません。",
          ],
        },
        {
          title: "外部への接続",
          clauses: [
            {
              text: "ページを表示するとき、利用者の端末は次の事業者のサーバーに接続します。IP アドレス、ブラウザの種類、閲覧日時などが各事業者に送られ、各事業者の定めに従って扱われます。",
              list: ["GitHub, Inc.(ページの配信。GitHub Pages)", "国土地理院(地図の画像)", "Wikimedia Foundation(写真の一部)"],
            },
          ],
        },
        {
          title: "取得する情報と利用目的",
          clauses: [
            "本条は、当サイトにコメント欄、掲示板その他の投稿欄を設ける場合に適用します。",
            {
              text: "運営者が取得する情報は、次の各号のとおりです。",
              list: ["投稿された名前と本文", "IP アドレスを復元しにくい値(ハッシュ)に変換したもの", "通報の内容"],
            },
            { text: "取得した情報は、次の各号の目的で利用します。", list: ["投稿の掲載", "荒らしや不正な利用の防止", "本規約に反する投稿への対応"] },
            "投稿の配信と保存には、Cloudflare, Inc. のサービスを利用します。同社のサーバーは日本の国外にある場合があります。",
          ],
        },
        {
          title: "第三者への提供",
          clauses: [
            {
              text: "運営者は、次の各号の場合を除き、取得した個人情報を第三者に提供しません。",
              list: ["本人の同意がある場合", "法令に基づく場合", "人の生命、身体または財産の保護に必要で、本人の同意を得ることが困難な場合"],
            },
          ],
        },
        {
          title: "広告の配信と Cookie",
          clauses: [
            "当サイトは、第三者配信の広告サービス「Google AdSense」を利用することがあります。",
            "利用する場合、Google などの第三者配信事業者は Cookie を使用して、利用者が当サイトや他のウェブサイトに過去にアクセスした情報に基づく広告を配信します。",
            <>利用者は、{ext("https://adssettings.google.com/", "Google の広告設定")}でパーソナライズ広告を無効にできます。第三者配信事業者の Cookie は、{ext("https://www.aboutads.info/choices/", "www.aboutads.info")}でも無効にできます。</>,
            <>Google によるデータの扱いは、{ext("https://policies.google.com/technologies/partner-sites?hl=ja", "Google のサービスを使用するサイトやアプリから収集した情報の利用")}をご確認ください。</>,
          ],
        },
        { title: "アクセス解析", clauses: ["現在、運営者はアクセス解析のサービスを利用していません。利用を始める場合は、本ポリシーを改定して知らせます。"] },
        {
          title: "安全管理",
          clauses: ["運営者は、取得した情報の漏えい、滅失、き損を防ぐために必要な措置をとり、利用目的に必要がなくなった情報は削除します。"],
        },
        {
          title: "開示、訂正、削除の請求",
          clauses: [
            <>
              本人は、運営者が保有する自己の個人情報の開示、訂正、利用停止または削除を、<Link href="/contact">お問い合わせ</Link>から請求できます。公開の場に個人情報を書き込まないでください。
            </>,
            "運営者は、本人であることを確認できた場合に、法令に従って対応します。",
          ],
        },
        { title: "本ポリシーの改定", clauses: ["運営者は、本ポリシーを改定することがあります。改定後の内容は、当サイトに掲載した時点から効力を生じます。"] },
      ]}
    />
  );
}
