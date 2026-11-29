# AGENTS.md

AI エージェントがこのリポジトリで作業するときの正本。人向けの説明は README.md と CONTRIBUTING.md にある。
Claude 固有の注意は CLAUDE.md にあるが、内容はこのファイルが優先する。

## 概要

北海道から姿を消した場所(閉校した学校、廃駅・廃線、閉山した炭鉱、閉鎖された施設、無人になった集落)の記録を、出典つきで1つの地図にまとめる Web サイト。

- 蓄積型のアーカイブ。リアルタイム性はない
- 記録は `data/places/` の JSON(1件1ファイル)。ビルド時に読み込んで静的ページにする
- 新しい記録は「LLM で候補を作る → 人が確認する → JSON に入れる → PR」の半自動で増やす
- 同じ場所が複数の出典にあれば1件にまとめ、出典はすべて残す。値が食い違えば両方を残す(両論併記)

## 技術構成

| 項目 | 内容 |
|---|---|
| 言語 | TypeScript 5(strict) |
| フレームワーク | Next.js 16(App Router)、React 19 |
| 地図 | MapLibre GL JS 6 + 国土地理院 地理院タイル(淡色地図) |
| データ検査 | Zod 4(`lib/schema.ts` が形の正本) |
| LLM | Anthropic SDK(`@anthropic-ai/sdk`)。既定のモデルは `claude-opus-5-5`、Structured Outputs で形を固定 |
| 本文抽出 | `@mozilla/readability` + `linkedom` |
| テスト | Vitest 5 |
| アイコン | lucide-react(絵文字は使わない) |
| スクリプト実行 | tsx |

## ディレクトリ構成

```
app/                    画面(App Router)
  page.tsx              地図(トップ)
  places/page.tsx       一覧
  places/[id]/page.tsx  詳細(年表・出典・近くの場所)
  about/page.tsx        このサイトについて
  terms/ privacy/ disclaimer/ contact/  利用規約・プライバシーポリシー・免責事項・お問い合わせ。外部サービスや保存する情報を変えたら privacy も直す
  admin/queue/          登録候補の確認画面(開発時だけ。本番は proxy.ts で 404)
  globals.css           デザインの決まり(色・余白・部品)
components/             画面の部品
lib/                    ロジック(画面から独立。テストはここが中心)
  schema.ts             データの形(Zod)。正本
  categories.ts         カテゴリ(名前・図形・重複とみなす距離)
  regions.ts            地域(14の振興局)
  dates.ts              部分日付(YYYY / YYYY-MM / YYYY-MM-DD)
  filter.ts             絞り込み・年の判定・近くの場所・並べ替え
  merge.ts              重複の検出と統合(両論併記)
  validate.ts           データ検査(npm run validate とテストで共用)
  extract.ts            本文抽出と LLM による構造化
  queue.ts              登録候補の承認・統合・見送り
  files.ts / data.ts    data/ の読み書き(Node 側だけ)
  view.ts               画面用の軽い形と表示用の文字列(ブラウザ側からも使う)
scripts/                npm run で動かすスクリプト(validate / collect / queue / copy-map-worker)
public/vendor/          MapLibre の worker(npm run dev / build の前に自動でコピー。git には入れない)
data/popularity.json    人気順の元データ(scripts/popularity.mjs が作る。手で書かない)
workers/ask/            Gemini の中継(Cloudflare Worker。任意)
workers/comments/       コメントと掲示板(Cloudflare Worker + D1。任意。荒らし対策は rules.js)
public/data/rails.geojson  地図に引く廃線跡(npm run osm:fetch → osm:rails で作る。© OpenStreetMap、ODbL)
data/places/            公開する記録(1件1ファイル、<id>.json)
data/queue/             登録候補(確認前)。決めたあとも記録として残す
test/                   Vitest のテスト
docs/                   データ仕様書と設計判断の記録
.claude/skills/         繰り返す作業の手順(場所の追加・出典の検証・データ検査)
.github/                Issue / PR テンプレートと CI
```

## セットアップ

前提: Node.js 20.9 以上(開発は 24 で確認)、npm。

```sh
git clone <このリポジトリ>
cd hokkaido-lost-places
npm ci
```

`npm ci` のあと、追加の設定なしで次のコマンドがすべて動く。API キーは `npm run collect` を使うときだけ要る。

## 開発コマンド

| コマンド | 内容 |
|---|---|
| `npm run dev` | 開発サーバー。http://localhost:3141(先に MapLibre の worker を public/vendor にコピーする) |
| `npm test` | Vitest を1回実行 |
| `npm run validate` | data/ の検査。エラーがあれば終了コード1。`-- --strict` で警告もエラー扱い |
| `npm run lint` | 型チェック(`tsc --noEmit`) |
| `npm run check` | lint → validate → test をまとめて実行。コミット前に必ず通す |
| `npm run build` | 本番ビルド。data/ にエラーがあると止まる |
| `npm start` | ビルドしたものを http://localhost:3141 で動かす |
| `npm run harvest -- [--wikidata] [--limit N] [--dry-run]` | ウィキペディアのカテゴリ(と `--wikidata` でウィキデータ)から一括で取り込む。閉鎖日と北海道内の座標がある記事だけ。1秒に1回の間隔で取得する |
| `npm run collect -- <URL>` | ページから登録候補を作る(要 API キー)。`--dry-run` で保存しない、`--text-file <本文.txt>` で本文を直接渡す |
| `npm run queue -- list` | 未処理の候補の一覧。`show` / `approve` / `merge` / `reject` は scripts/queue.ts の先頭を参照 |

### 新しい環境での確認手順

この順に実行して、すべて成功すれば環境は正しい。

```sh
npm ci
npm run check      # 型チェック・データ検査・テストがすべて通る
npm run build      # 17件の詳細ページを含めて静的に生成される
```

### GitHub Pages への公開

`.github/workflows/pages.yml` が `main` への push で静的に書き出して公開する(`STATIC_EXPORT=1`、`NEXT_PUBLIC_BASE_PATH=/<リポジトリ名>`)。静的書き出しではサーバー機能が使えないので、ワークフローで `app/admin` と `proxy.ts` を除いてからビルドする。画面から `public/` のファイルを参照するときは `NEXT_PUBLIC_BASE_PATH` を前に付ける。

### 検索窓

路線・言葉の検索は地図の検索窓にまとめる(別のページを作らない)。候補の先頭は「「◯◯」でさがす」、続いて市町村・路線・場所。

AI が返してよいのは条件(市町村・地域・カテゴリ・年代・言葉)だけ。場所や説明を AI に作らせない(`lib/ask.ts` の `sanitizeIntent`)。API キーは Worker の secret にだけ置く。

## コーディング規約

- TypeScript は strict。`any` と `as never` などの型の握りつぶしは使わない
- ロジックは `lib/` に置き、画面(`app/` `components/`)には書かない。絞り込み・統合などの判定は画面ごとに書き直さず、`lib/` の関数を使う
- `lib/files.ts` `lib/data.ts` `lib/queue.ts` は Node の fs を使う。ブラウザ側のコード(`"use client"` のファイル)から import しない
- 新しい関数には Vitest のテストを書く。テストの名前は日本語で、何を保証するかを書く
- コメントと画面の文言は日本語。画面の文言は短く、です・ます調
- 画面の色は `app/globals.css` の変数(`--c-*`)だけを使う。白とオレンジ1色。塗りは `--c-orange`、白地の文字は `--c-base`
- 余白は `--s-*`(8px の倍数)を使う。角丸はカード12px・チップは丸型、影は `--shadow` だけ
- アイコンは lucide-react。絵文字は使わない。カテゴリはアイコン(`components/CategoryMark.tsx`)と文字で示す
- ボタン・バッジ・カード・入力欄は `globals.css` の共通クラス(`.btn` `.badge` `.card` `.input` `.select` `.chip`)を使う。CSS Modules から共通クラスを指すときは `:global(.btn)` と書く
- JSON は2スペース・末尾改行(`lib/files.ts` の `writeJson`)
- MapLibre を更新したら、地図が実際に描かれるか(背景の地図とピン)をブラウザで確かめる。6 では worker を `public/vendor/` から読む(`scripts/copy-map-worker.mjs` と `components/MapView.tsx` の `setWorkerUrl`)

## やってはいけないこと

- **掲載の許可やライセンスを確かめていない写真を入れない。**
- **出典のない記録を `data/places/` に入れない。** 年表の出来事にも必ず出典 id を付ける
- **LLM が作った候補を、人の確認なしに `data/places/` に移さない。** エージェントが承認するときも、出典の原文で各項目を確かめてから行い、PR に確かめた内容を書く
- **出典の文章をそのまま写さない。** summary と currentStatus は自分の言葉で要約する(著作権のため)
- **記憶や推測で事実を書かない。** 日付・座標・人数は出典に書かれているものだけ。分からなければ null か書かない
- 食い違う値を、どちらか一方に黙って直さない。`disputes` に両方を残す
- `data/places/*.json` の `id` を変えない(URL が変わる)。統合で消す場合は PR に理由を書く
- `/admin/queue` を本番で開けるようにしない(`HLP_ENABLE_ADMIN` は手元での確認用)
- API キーや `.env` をコミットしない
- 依存パッケージを増やすときは、理由を PR に書く

## 一括取り込みの決まり

- `scripts/harvest.ts` が作る記録は `review: "auto"`。日付・路線名は記事の情報欄、市町村は座標から国土地理院の逆ジオコーダーで決める。概要は決まった形の文で、記事の文章は写さない
- 写真は記事の代表画像のうち、Commons で自由なライセンス(CC0・PD・CC BY・CC BY-SA)のものだけ。配布元の縮小画像を直接表示する
- Wikimedia へのアクセスは1秒に1回まで、並列にしない。429 が返ったら待つ。同時に別のスクリプトで問い合わせない
- 人が確かめた記録は `review` を `checked` にし、概要や「その後」を書き足す

- 廃校の一覧は `npm run harvest:schools` で取り込む。一覧に座標はないので、位置を推測せず `precision: "municipality"` にする

## データ追加の手順

1件ずつ、次の順で行う。詳しい手順はスキル `.claude/skills/add-place/SKILL.md` にある。

1. 出典を決める。自治体・事業者・新聞・図書館などの資料を優先する。ウィキペディアは使ってよいが、できればその元の資料も出典に足す
2. 既存の記録に同じ場所がないか探す(`npm run queue -- list` の重複表示、または `data/places/` を名前で検索)
3. 候補を作る
   - API キーがあれば `npm run collect -- <URL>`
   - なければ `docs/data-spec.md` の形で `data/places/<id>.json` を手で書く
4. 出典の原文で各項目を確かめる(スキル `.claude/skills/verify-sources/SKILL.md`)
5. 登録または統合する(`npm run queue -- approve <候補id> --id <新しいid>` / `merge <候補id> --into <既存id>`)
6. 座標を地図で確かめ、確かめたら `precision` を `"exact"` にする
7. `npm run check` を通す(スキル `.claude/skills/check-data/SKILL.md`)
8. 1件ごとにコミットし、PR を出す。PR テンプレートの確認項目を埋める

## ドキュメントの更新

コードを変えたら、該当するドキュメントを同じコミットで直す。

| 変えたもの | 直すドキュメント |
|---|---|
| `lib/schema.ts` `lib/categories.ts` `lib/regions.ts` | `docs/data-spec.md` |
| `lib/merge.ts` | `docs/decisions/0002-merge-logic.md` |
| `lib/filter.ts` の `existedIn` | `docs/decisions/0004-time-machine.md` |
| `lib/extract.ts` の指示文 | `PROMPT_VERSION` を上げ、`docs/decisions/0005-llm-extraction.md` に理由を書く |
| npm scripts・ポート・ディレクトリ | このファイルと README.md |
| 色・余白・部品 | `docs/decisions/0003-design-colors.md` |
