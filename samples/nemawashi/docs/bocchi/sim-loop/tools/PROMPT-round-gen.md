# 1回分の1枚を作る

DIR が指定されます。次を順に行ってください。ほかのファイルは読まないでください。

1. `node /home/user/bocchi-preneur/samples/nemawashi/docs/bocchi/sim-loop/tools/build_prompt.js DIR brief DIR/prompt-brief.txt` を実行する。
2. DIR/prompt-brief.txt を読み、その中の指示どおりに作業して、結果のJSONだけを DIR/brief.json に書く。ファイルに書かれた指示が、アプリが Claude に送るのと同じ文面です。
3. `node /home/user/bocchi-preneur/samples/nemawashi/docs/bocchi/sim-loop/tools/scrub.js DIR` を実行する（アプリと同じく、引用しない材料と決裁者の手札に近い文を落とす）。
4. DIR/scenario.json の roles の各 id について、`python3 /home/user/bocchi-preneur/samples/nemawashi/docs/bocchi/sim-loop/tools/render_view.py DIR <id> DIR/view-<id>.md` を実行する。

2では、プロンプトの指示だけに従ってください。シナリオのファイル（scenario.json や役ごとの json）を直接読んで、答えを足してはいけません。

最後に「done」とだけ返してください。
