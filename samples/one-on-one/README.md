# サンプル：話せルン（人どうしの1on1の、前とあとを支える）

**本人（このリポジトリの持ち主）が答えて**進めている企画です。いまの1on1は変えません。その前に、いつものClaudeと少し話して考えを言葉にし、そのあとに起きたことをふり返ります。会話は自分のClaudeに残ります。まとめは「残して」と言ったときだけ自分の記録に入り、1on1の相手や会社に渡るのは、本人が選んだ項目だけです。

> **非公式の個人の企画です。** Anthropic とは関係がなく、公式の製品でも、認められたものでもありません。名前は「はなせるん」と読み、「話せる」に「ルン」を付けたものです（前の名前は「イイタイコトイエール」。[変えた理由](decisions/08-name.md)）。話す相手はいつものClaudeですが、Claude が1on1の相手をするのではなく、**人と人の1on1の、前とあと**を支えます。

試作品に出てくる会社、人、記録は、すべて架空です。

| 項目 | 内容 |
|---|---|
| 使ったプラグインの版 | 0.22.0（1問ずつ聞く進め方と、証拠ラベルに沿って進めた） |
| 進んだ工程 | 3 試作（本人が触って直している途中）。1 調査の宿題（本物の人への聞き取り）は、まだ |
| 企画メモ | [docs/bocchi/01-concept.md](docs/bocchi/01-concept.md)（企画の芯、確かめる前提7つ、本人が決めること） |
| 試作品の作りと確認 | [docs/bocchi/04-prototype.md](docs/bocchi/04-prototype.md)（使う流れ、テーマごとの違い、使ってもらう前に伝えること） |
| 意思決定ログ | [decisions/](decisions/)（12件。番号は、まとめたあとも変えていない） |
| 試作品 | [artifact/one-on-one.html](artifact/one-on-one.html)、[artifact/style.css](artifact/style.css)、[artifact/app.js](artifact/app.js)、[artifact/rec.js](artifact/rec.js)（Claudeアーティファクト） |
| Claudeに頼む決まり | [artifact/prompts.js](artifact/prompts.js)（話し方、テーマごとの問いと項目、見せられる広さの上限）、[artifact/guide.js](artifact/guide.js)（チャットから記録に残すときの決まり） |

フォルダ名 `one-on-one` は、名前が変わっても直さなくてよいように、中身をそのまま表す言葉にしました。

**本物の人では、一度も試していません。** 確かめたことと、まだのことは、企画メモと試作品の説明にまとめています。

## 意思決定ログの「見せる範囲」

ログにも1件ごとに、誰に見せるかを書いています。試作品と同じ4つの範囲に、リポジトリ用の「公開」を足した5つです。

自分だけ → 1on1の相手 → チーム → 会社 → 公開

書きはじめは「自分だけ」で、広げるのは本人が決めます。このリポジトリは誰でも読めるので、`decisions/` に置くのは「公開」と決めたログだけです。

## 触り方

アーティファクトとして公開して使います。

1. `artifact/one-on-one.html` を `index.html` として、`style.css`、`prompts.js`、`guide.js`、`app.js`、`rec.js` と一緒に公開する。
2. `guide.js` のはじめにある `P.LINK` を、公開したページのアドレスに書きかえる。
3. 使う機能（`db` と `user`）と、記録のきまりを宣言する。きまりは [04-prototype.md](docs/bocchi/04-prototype.md) にあります。
4. `node samples/one-on-one/artifact/test/make-guide.js samples/one-on-one/artifact 出力先` で、チャットのClaudeが読む決まりを5つ書き出す。中身を、ページの持ち主として、データベースの `guide/start`、`guide/mission`、`guide/feel`、`guide/free`、`guide/after` に置く。どれも `{"text": "書き出した文"}` の形にする。
5. 使ってもらう人には、書き込みもできる権限（Contributor）で共有する。見るだけの権限だと、記録を残すことも、みんなの記録を読むこともできません。

動きの確認は、`npm i jsdom` のあと、リポジトリのルートで `node samples/one-on-one/artifact/test/e2e.js` を実行すると流せます。

画面のアイコンは Material Symbols で、このリポジトリの MIT ではなく Apache License 2.0 です（[artifact/icons-LICENSE.txt](artifact/icons-LICENSE.txt)）。

## このサンプルで見てほしいところ

- **確かめることを、手間の少ない順に並べた**：自分で試す、人に聞く、配る、の順。前提ごとに、何が出たら見直すかを書いた（`01-concept.md`）。
- **まだ作っていないものを、隠さず書いた**：先にどの前提を確かめるかと並べて、AIが案を出した（`01-concept.md`）。
- **「範囲を選べる」だけでは足りなかった**：誰に見せるかを選べないと本人が気づき、渡す相手を選ぶ形に直した（`decisions/06`）。
- **作ったものを、手放した**：ページの中のAIとの会話を作り込んだあとで外し、いつものClaudeに任せた（`decisions/11`）。そのあと、貼り戻す手間もなくした（`decisions/14`）。
- **本人の決定と、AIの案を分けて書いた**：決まっていないことは、埋めずに空けてある。
