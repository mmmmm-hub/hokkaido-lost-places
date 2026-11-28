# コメントと掲示板の Worker

場所ごとのコメントと、全体の掲示板(thread = `board`)を受け持つ。Cloudflare Workers と D1 で動く。
置かないあいだ、サイトにはコメント欄が出ない(`NEXT_PUBLIC_COMMENTS_API` が空のとき)。

## 荒らし対策

- 受け付けるのは `ALLOWED_ORIGINS` のサイトからだけ
- 1つの接続元につき1分3回、1日10回まで。同じ本文は1日1回まで
- 本文は2〜400字、名前は20字まで。リンク・メールアドレス・電話番号・LINE ID は書けない
- 悪口や差別の言葉、同じ文字の連続、日本語がほとんどない長文は落とす(`rules.js`)
- 見えない欄(honeypot)と、フォームを開いてから3秒未満の送信は機械として落とす
- 3人が通報すると、管理者が見るまで隠れる
- IP はそのまま保存しない。`SALT` と日付を混ぜたハッシュだけを持つ(日をまたぐと追えない)
- 画面には文字として出す(HTML として読まない)

## 置き方

```sh
cd workers/comments
npx wrangler d1 create hlp-comments        # 出てきた database_id を wrangler.toml に書く
npx wrangler d1 execute hlp-comments --remote --file=schema.sql
npx wrangler secret put SALT               # 長い乱数
npx wrangler secret put ADMIN_TOKEN        # 24字以上の乱数
npx wrangler deploy
```

できた URL を、GitHub の Settings → Secrets and variables → Actions → Variables に
`COMMENTS_API` として入れ、Pages の公開をやり直す。

## 管理

```sh
# 隠れているもの・通報があるものを見る
curl -H "Authorization: Bearer $ADMIN_TOKEN" https://<worker>/admin/list
# 隠す / 戻す / 消す
curl -X POST -H "Authorization: Bearer $ADMIN_TOKEN" -H "content-type: application/json" -d '{"id":12}' https://<worker>/admin/hide
```

`/admin/show` は通報も消して表に戻す。`/admin/delete` は消す(戻せない)。
