# 北海道 消えた場所アーカイブ

[![CI](https://github.com/mmmmm-hub/hokkaido-lost-places/actions/workflows/ci.yml/badge.svg)](https://github.com/mmmmm-hub/hokkaido-lost-places/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-1d4b70.svg)](LICENSE)
[![Tests: Vitest](https://img.shields.io/badge/tests-Vitest-1d4b70.svg)](test/)
[![Node.js 20.9+](https://img.shields.io/badge/node-%3E%3D20.9-1d4b70.svg)](package.json)
[![Next.js 16](https://img.shields.io/badge/Next.js-16-1d4b70.svg)](https://nextjs.org/)
[![MapLibre 6](https://img.shields.io/badge/MapLibre-6-1d4b70.svg)](https://maplibre.org/)

閉校した学校、廃駅・廃線、閉山した炭鉱、閉鎖された施設、無人になった集落、合併でなくなった町村。北海道から姿を消した場所の記録を、出典つきで1つの地図にまとめるアーカイブです。

<p>
  <img src="docs/images/map-desktop.jpg" alt="地図の画面。上に検索・カテゴリ、右に場所のカード" width="640">
  &nbsp;
  <img src="docs/images/detail-mobile.jpg" alt="スマホでの詳細画面。名前、チップ、写真の欄、概要が並ぶ" width="200">
</p>

**デモ:** https://mmmmm-hub.github.io/hokkaido-lost-places/

## 目的

消えた場所の記録は、ウィキペディア、自治体の資料、新聞、郷土史、個人の記録などに散らばっています。同じ場所でも資料によって日付が違うことがあり、どれが確かなのかも分かりにくくなっています。

このアーカイブは、それらを1か所に集め、

- **どこに、いつからいつまであったか** を地図で見られるようにし、
- **どの資料に何が書かれているか** を出典としてすべて残し、
- **資料どうしで食い違うところ** は、どちらかに決めつけずに両方を並べて示します。

## できること

- **地図**: カテゴリ・地域(振興局)・閉鎖した年代で絞り込み。地名・施設名の検索、市町村から、現在地の近くからも探せます。カテゴリはアイコンで見分けます。気になる場所は「お気に入り」に残せます
- **検索窓ひとつで**: 町・学校・駅の名前、路線名(地図に廃線跡を引きます)、「夕張の炭鉱」のような言葉でもさがせます。Gemini を使う設定は [workers/ask/README.md](workers/ask/README.md)
- **ランダム**: どこか1か所をひらきます
- **コメントと掲示板**: 思い出や今のようすを書けます(Worker を置いたときだけ。[workers/comments/README.md](workers/comments/README.md))
- **人気順**: ウィキペディアの記事の閲覧数の順(`node scripts/popularity.mjs` で更新)
- **詳細ページ**: 年表、出典、現在のようす、近くの消えた場所
- **収集支援**: Web ページの本文から、Claude(大規模言語モデル)で項目を取り出して「登録候補」にします。人が原文と照らし合わせて確認してから公開する、半自動の仕組みです
- **重複の統合**: 同じ場所が複数の資料にあれば1件にまとめ、出典はすべて残します

収録は3843件(学校2631・駅と鉄道716・施設357・旧市町村122・炭鉱と鉱山15・集落2。2026年11月29日時点)。出典はおもにウィキペディア日本語版・ウィキデータ・OpenStreetMapで、写真があるのは629件です。

## セットアップ

必要なもの: Node.js 20.9 以上、npm

```sh
git clone https://github.com/mmmmm-hub/hokkaido-lost-places.git
cd hokkaido-lost-places
npm ci
npm run dev
```

http://localhost:3141 を開きます。

| コマンド | 内容 |
|---|---|
| `npm run dev` | 開発サーバー(http://localhost:3141) |
| `npm test` | テスト(Vitest) |
| `npm run validate` | データの検査 |
| `npm run check` | 型チェック・データ検査・テストをまとめて実行 |
| `npm run build` / `npm start` | 本番ビルドと起動 |

デモは GitHub Pages に静的ファイルとして書き出しています(`.github/workflows/pages.yml`。`main` への push で更新。確認画面は含みません)。Node.js が動く環境(Vercel など)にも置けます。`NEXT_PUBLIC_REPO_URL` にこのリポジトリの URL を入れると、詳細ページに「誤りを報告する」ボタンが出ます。

## データの追加方法

記録は `data/places/` に、1件1つの JSON ファイルで置いています。書き方は [docs/data-spec.md](docs/data-spec.md) にあります。

### 手で書く

1. `data/places/aikoku-station.json` などを参考に、`data/places/<id>.json` を作る
2. `npm run validate` で検査する
3. `npm run dev` で地図と詳細ページを確かめる
4. PR を出す

### 収集支援を使う

Claude API のキー(`ANTHROPIC_API_KEY`、または `ant auth login`)が必要です。API の利用料がかかります。

```sh
npm run collect -- https://ja.wikipedia.org/wiki/<記事名>   # 候補を data/queue/ に作る
npm run dev                                                  # http://localhost:3141/admin/queue で確認
```

確認画面では、取り出した項目・根拠の抜粋(本文に実在したか)・既存の記録との重複の候補を見比べて、「既存に統合」「新しく登録」「見送り」を選びます。同じことはコマンドでもできます(`npm run queue -- list`)。確認画面は開発サーバーでだけ開き、公開したサイトには出ません。

くわしい手順・出典の付け方・レビューの観点は [CONTRIBUTING.md](CONTRIBUTING.md) にあります。

## ドキュメント

| ファイル | 内容 |
|---|---|
| [AGENTS.md](AGENTS.md) | 開発の決まり(AI エージェント向けの正本。人にも役立ちます) |
| [CONTRIBUTING.md](CONTRIBUTING.md) | 貢献のしかた、出典の付け方、レビューの観点 |
| [docs/data-spec.md](docs/data-spec.md) | データ仕様書 |
| [docs/decisions/](docs/decisions/) | 設計判断の記録(データの持ち方、重複の統合、デザイン、年の判定、LLM による収集) |
| [NOTICE.md](NOTICE.md) | 出典と利用についての注意 |

## ライセンス

プログラムとデータは [MIT ライセンス](LICENSE)です(`public/photos/` の写真は除き、それぞれのライセンスによります)。記録の内容は各出典の資料によります。出典の資料そのものの著作権はそれぞれの著作者にあります。地図には国土地理院の地理院タイルを使っています。くわしくは [NOTICE.md](NOTICE.md) を見てください。

跡地の多くは私有地や立入禁止の場所です。訪ねるときは所有者や自治体の案内に従ってください。
