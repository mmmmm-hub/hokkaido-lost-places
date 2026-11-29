# データ仕様書

記録の形の正本は `lib/schema.ts`(Zod)。この文書はそれを人が読める形にしたもの。食い違いがあれば `lib/schema.ts` が正しい。スキーマを変えたら、この文書も同じコミットで直す。

## ファイルの置き場所

| 場所 | 中身 |
|---|---|
| `data/places/<id>.json` | 公開する記録。1件1ファイル。ファイル名と `id` は同じにする |
| `data/queue/<候補id>.json` | 登録候補(確認前)。承認・統合・見送りのあとも残す |

JSON は UTF-8、2スペースのインデント、末尾に改行。

## 場所(data/places)

| 項目 | 型 | 必須 | 説明 |
|---|---|---|---|
| `id` | 文字列 | ○ | 半角英小文字・数字・ハイフン(例: `kofuku-station`)。URL になるので後から変えない |
| `name` | 文字列 | ○ | 名前。最後の時点の正式な名前 |
| `kana` | 文字列 | | 読み(ひらがな)。一覧の名前順に使う |
| `aliases` | 文字列の配列 | | 旧名・別名・通称。重複の検出と検索に使う |
| `category` | 下の表の値 | ○ | カテゴリ |
| `region` | 下の表の値 | ○ | 地域(総合振興局) |
| `municipality` | 文字列 | ○ | 今の市町村名(例: `夕張市`) |
| `address` | 文字列 | | 所在地。分かる範囲で |
| `coordinates` | `{ lat, lng, precision }` | ○ | 緯度・経度(10進)。`precision` は `exact`(出典に座標がある・位置を確かめた)、`approximate`(おおよそ)、`municipality`(市町村までしか分からない。座標には市町村の代表点を入れ、地図にピンを立てない) |
| `opened` | 部分日付 か `null` | ○ | 開設日。分からなければ `null` |
| `closed` | 部分日付 か `null` | ○ | 閉鎖日。分からなければ `null` |
| `summary` | 文字列 | ○ | どんな場所だったか。2〜3文。出典の文章を写さず要約する |
| `currentStatus` | 文字列 | ○ | 今どうなっているか |
| `nowShort` | 文字列(30字まで) | | 今の状態の一言。地図のカードと要約の「現在:」に使う。`currentStatus` を縮めたもので、新しい事実は足さない。省略すると `currentStatus` の最初の文 |
| `timeline` | 出来事の配列 | ○ | 年表。日付順に並べる。開設も閉鎖も日付が分からないときだけ空にできる |
| `photo` | `{ src, alt, credit, url }` | | 当時の写真。掲載してよい写真だけ。ファイルは `public/photos/` に置き `src` を `/photos/ファイル名` にするか、Wikimedia Commons の縮小画像の URL(`https://upload.wikimedia.org/...`)を直接指す。`credit` は撮影者とライセンス、`url` は配布元のページ。JSON の他の内容と違い、写真は MIT ではない |
| `sources` | 出典の配列 | ○ | 1件以上 |
| `disputes` | 食い違いの配列 | | 出典によって値が違う項目 |
| `tags` | 文字列の配列 | | 路線名など、検索に使う言葉 |
| `review` | `"auto"` か `"checked"` | | `auto` は `npm run harvest` が自動で作り、人がまだ確かめていない記録。詳細ページにその旨を出す。確かめたら `checked` にする |
| `createdAt` | `YYYY-MM-DD` | ○ | 記録を作った日 |
| `updatedAt` | `YYYY-MM-DD` | ○ | 最後に直した日 |

### 部分日付

古い記録は日まで分からないことが多いので、`"1929"` `"1929-11"` `"1929-11-02"` の3つの形を使える。和暦は西暦に直す。実在しない日付(2月30日など)は検査で落ちる。

### カテゴリ

| 値 | 表示 | 地図の形 | 開設/閉鎖のことば | 重複とみなす距離 |
|---|---|---|---|---|
| `railway` | 駅・鉄道 | 丸 | 開業 / 廃止 | 1km |
| `mine` | 炭鉱・鉱山 | 三角 | 開坑 / 閉山 | 5km |
| `school` | 学校 | 四角 | 開校 / 閉校 | 1km |
| `facility` | 施設 | ひし形 | 開設 / 閉鎖 | 2km |
| `settlement` | 集落 | 家の形 | 成立 / 無人化 | 5km |
| `town` | 旧市町村(合併・編入でなくなった町村) | 役場の建物 | 成立 / 廃止 | 1km |

路線そのもの(廃線)は、今は駅を単位に記録する。路線を線として描くことは今後の課題。

### 地域(総合振興局)

`sorachi`(空知)、`ishikari`(石狩)、`shiribeshi`(後志)、`iburi`(胆振)、`hidaka`(日高)、`oshima`(渡島)、`hiyama`(檜山)、`kamikawa`(上川)、`rumoi`(留萌)、`soya`(宗谷)、`okhotsk`(オホーツク)、`tokachi`(十勝)、`kushiro`(釧路)、`nemuro`(根室)

郡名と振興局が一致しない市町村がある(例: 空知郡南富良野町は上川)。振興局は今の所属で選ぶ。

### 出典(sources)

| 項目 | 必須 | 説明 |
|---|---|---|
| `id` | ○ | `s1` `s2` … 。その場所の中で一意 |
| `title` | ○ | ページや資料の題名 |
| `url` | ○ | http(s) の URL |
| `publisher` | | 発行元(例: `夕張市`、`ウィキペディア日本語版`) |
| `accessed` | ○ | 閲覧日 `YYYY-MM-DD` |
| `note` | | 補足(例: 紙の資料のページ番号) |

### 年表の出来事(timeline)

| 項目 | 必須 | 説明 |
|---|---|---|
| `date` | ○ | 部分日付 |
| `label` | ○ | 出来事。短い文で |
| `sourceIds` | ○ | 裏付けになる出典の id。1つ以上 |

`opened` と `closed` の日付の出来事は年表にも入れる(入っていないと検査で警告が出る)。

### 食い違い(disputes)

出典によって値が違う項目を残す。表示は `opened` などの採用値で行い、詳細ページに両方の値と出典を並べる。

| 項目 | 必須 | 説明 |
|---|---|---|
| `field` | ○ | `opened` `closed` `municipality` `address` `coordinates` のどれか。1項目につき1つ |
| `values` | ○ | 2つ以上。`{ value, sourceIds, note? }`。採用値も含める |
| `note` | | 食い違いについての補足 |

`coordinates` の値は `"緯度,経度"` の文字列にする。

### 例

```json
{
  "id": "aikoku-station",
  "name": "愛国駅",
  "kana": "あいこくえき",
  "aliases": [],
  "category": "railway",
  "region": "tokachi",
  "municipality": "帯広市",
  "address": "帯広市愛国町",
  "coordinates": { "lat": 42.837139, "lng": 143.193694, "precision": "exact" },
  "opened": "1929-11-02",
  "closed": "1987-02-02",
  "summary": "国鉄広尾線の駅。…",
  "currentStatus": "帯広市の「愛国交通記念館」になっている。…",
  "timeline": [
    { "date": "1929-11-02", "label": "広尾線 帯広〜中札内間の開通に伴い開業", "sourceIds": ["s1"] },
    { "date": "1987-02-02", "label": "広尾線の廃止に伴い廃駅", "sourceIds": ["s1"] }
  ],
  "sources": [
    { "id": "s1", "title": "愛国駅 - Wikipedia", "url": "https://ja.wikipedia.org/wiki/愛国駅", "publisher": "ウィキペディア日本語版", "accessed": "2026-11-28" }
  ],
  "disputes": [],
  "tags": ["広尾線"],
  "createdAt": "2026-11-28",
  "updatedAt": "2026-11-28"
}
```

食い違いの実例は `data/places/yubari-kita-high-school.json`(閉校日が出典によって違う)を見るとよい。

## 登録候補(data/queue)

`npm run collect` が作る。手で書くこともできる。

| 項目 | 説明 |
|---|---|
| `id` | `YYYYMMDD-<URL のハッシュ8桁>` |
| `status` | `pending`(未処理)/ `approved`(新規に登録)/ `merged`(既存に統合)/ `rejected`(見送り) |
| `source` | 出典(`url` `title` `publisher?` `accessed`) |
| `extractor` | 抽出に使ったモデルと指示文の版(`model` `promptVersion`) |
| `extracted` | 取り出した項目。形は場所とほぼ同じだが、分からない項目は `null`。座標に `precision` はない |
| `evidence` | 根拠の抜粋 `{ field, quote, verified }`。`verified` は抜粋が本文に実在したか(プログラムで確認) |
| `notes` | 抽出時のメモ(本文の中の食い違いなど) |
| `duplicates` | 既存の記録で同じ場所かもしれないもの `{ placeId, name, level, distanceKm, reasons }` |
| `review` | 決めたときの記録 `{ decidedAt, decision, placeId?, note? }` |

## 検査(npm run validate)

スキーマのほかに、次を確かめる。

| 種類 | 内容 |
|---|---|
| エラー | `id` とファイル名の不一致、`id` の重複 |
| エラー | 座標が北海道の範囲の外 |
| エラー | 開設が閉鎖より後、閉鎖や閲覧日が未来 |
| エラー | 存在しない出典 id を指している、出典 id の重複 |
| エラー | 同じ項目の食い違いが2つある、日付の食い違いの値が日付の形でない |
| 警告 | どこからも参照されていない出典(`note` があるものを除く) |
| 警告 | 年表が日付順でない、開設・閉鎖の出来事が年表にない |
| 警告 | 食い違いの中に採用値が含まれていない |
| 警告 | 別のファイルと同じ場所の可能性が高い |

CI では `npm run check`(型チェック・検査・テスト)を通す必要がある。
