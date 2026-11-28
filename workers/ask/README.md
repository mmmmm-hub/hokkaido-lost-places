# 言葉でさがす の AI 中継

APIキーがなくても、地図の検索窓の「「◯◯」でさがす」は言葉の一致で動きます。Gemini を使うときだけ、この Worker を置きます。

1. `cd workers/ask`
2. `npx wrangler deploy`
3. `npx wrangler secret put GEMINI_API_KEY`(キーはここで入力する。ファイルには書かない)
4. GitHub の Settings → Secrets and variables → Actions → Variables に `ASK_API` として Worker の URL を入れ、Pages の公開をやり直す

AI に送るのは利用者が入力した質問文だけです。AI が返すのは条件だけで、場所の説明は記録のデータを出します。
無料枠では、送った内容が Google の改善に使われることがあります。
