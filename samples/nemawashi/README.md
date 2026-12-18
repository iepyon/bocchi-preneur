# Nemawashi Haraochi（nemawashi）

> 2026-12-18 に形を変えました。いまの試作は **Nemawashi Haraochi**（[artifact/haraochi.html](artifact/haraochi.html)）です。会議の2日前に、議題ごとの決めること・誰が何をなぜ求めるか・ぶつかる点・引き換えの選択肢を出典つきで1枚にし、決裁者に届けます。AIは判定も推薦もしません。企画書はアプリの「企画書」タブで読めます。最初の形（夜の代理会議、`nemawashi.html`）とその記録は、比べるために残しています。夜の定時タスクは止めました。

企業で、各層の人のWill（想い）が揃わないのに、揃えるための会議の時間が合わない。そこで、各人が想いを書いておき、夜中にAIの代理エージェントが会議を開き、毎朝レポートが届く。読んで想いを書き直すのを毎日くりかえせば揃う（揃わないなら分けるべきだと分かる）、という仮説の試作品です。

お客さんとの1on1の雑談から生まれた企画で、課題検証（ステップ1の宿題）より先に試作まで進めています。

- プラグインの版：0.22.0
- [企画メモ](docs/bocchi/01-concept.md)
- [夜の代理会議の手順](docs/bocchi/nightly-meeting.md)（定時タスクが使う）
- 意思決定ログ：[代理会議を先に確かめる](decisions/01-agent-meeting-first.md)／[夜は定時タスクで](decisions/02-nightly-by-scheduled-task.md)／[売り物は根回しそのもの](decisions/03-sell-nemawashi-itself.md)
- 試作品（いま）：[artifact/haraochi.html](artifact/haraochi.html)（`artifact/test/e2e-haraochi.js` で確かめる）
- 試作品（最初の形）：[artifact/nemawashi.html](artifact/nemawashi.html)（Claude のアーティファクトアプリ。`artifact/test/e2e.js` でモックの記録を使って動きを確かめる）

## 試作品の記録

| 場所 | 中身 | 書く人 |
|---|---|---|
| `meta/config` | 議題、理由、出る役、題材にする対立、買う人、持ち帰りたいもの（選択式）、分割の目安 | 参加者 |
| `wills/<役>` | 役ごとの想い（前の版を `prev` に残す） | 参加者 |
| `reports/<日付>` | 代理会議のレポート（論点の状態、問い、記録。探索の回は形の比較 `forms`、買わない理由 `objections`、財布 `buyers`、現場で確かめる問い `fieldQuestions` も） | 持ち主（夜の定時タスク）だけ |
| `reactions/<日付>__<役>` | 朝の行動（読んだ、受け入れる／書き直す／異議） | 参加者 |
