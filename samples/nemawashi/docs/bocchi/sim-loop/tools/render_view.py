# 1枚を、ある役がアプリで見る順に書き起こす（第13回から：MVPに絞った1枚）。
# python3 render_view.py <シナリオのフォルダ> <役id> <出力ファイル>
import json, sys, os, re
d, me, out = sys.argv[1:4]
sc = json.load(open(os.path.join(d, 'scenario.json')))
N = {r['id']: r['name'] for r in sc['roles']}
b = json.load(open(os.path.join(d, 'brief.json')))
nm = lambda r: N.get(r, r or '出せる役は未定')
isD = me == sc['decider']
items = b.get('items', [])
def S(s):
    names = [v for v in N.values() if v in str(s)]
    return f"〔出典{'：' + '・'.join(names) if names else ''}〕"
ab = json.load(open(os.path.join(d, me + '.json'))).get('attends') is False
nCheck = sum(len(it.get('checks', [])) for it in items); nClash = sum(len(it.get('clashes', [])) for it in items)
L = [f"# {sc['title']}（{sc['date']}）の会議のための1枚（会議の2日前に届いた）",
     f"{len(items)}件を決める　確かめること {nCheck}　ぶつかる点 {nClash}　会議の前に揃えること {len(b.get('todo', [])) + len([g for g in b.get('gaps', []) if not any(t.get('to') and t.get('to') == g.get('role') and str(t.get('agenda') or '') == str(g.get('agenda') or '') for t in b.get('todo', []))])}",
     f"{nm(sc['decider'])}：まだ読んでいない　会議前に知らなかった点 0件" + ('　［会議のあと：役に立った／変わらなかった］' if isD else ''),
     'この1枚を見られる人：このアプリを開ける全員（出席者、材料を出した人、見るだけの人）。社外の人（代理店・取引先）は招かないでください。役ごとに見せる範囲は分けられません。言葉を引用されたくない材料は、貼るときに「1枚に引用しない」を選べます。',
     f"あなたの役：{nm(me)}{'（決裁者）' if isD else ''}", '', '## まずここだけ読む（開くと最初に見える）', '議題ごとに、決める問い・分かれ目・確かめること。議題の文は世話役が書いたものです。']
myT = [t for t in b.get('todo', []) if t.get('to') == me]
myG = [g for g in b.get('gaps', []) if g.get('role') == me]
myW = [str(k) for k, it in enumerate(items, 1) if any(w.get('role') == me for w in it.get('wants', []))]
myC = [str(k) for k, it in enumerate(items, 1) if any(me in c.get('roles', []) for c in it.get('clashes', []))]
L += [f"### あなたの分（{nm(me)}）"]
if isD and not myT: L += ['- 会議であなたが決めること：' + '／'.join(f"議題{k}　{it.get('decide') or it['agenda']}" for k, it in enumerate(items, 1))]
elif myT: L += ['- あなたにやること：' + '／'.join(t['what'] + (f"（{t['by']}）" if t.get('by') else '') for t in myT) + ('。あなたが出せそうな材料：' + '／'.join(g['what'] for g in myG) if myG else '')]
elif myG: L += ['- あなたが出せそうな材料：' + '／'.join(g['what'] for g in myG) + '。材料と立場のタブに貼ってください。']
else: L += ['- あなたにやることはありません。']
L += ['- ' + ('あなたの立場（4つの欄）は、決める問いと分かれ目を作るのにだけ使い、ほかの役の画面には出していません。あなたが「1枚に引用しない」で貼った材料は、言葉も数字も出さず、要る話題だけをあなた宛ての確認として「会議の前に揃えること」に入れます。' if isD else 'あなたの行が載っているところ：' + ('、'.join(x for x in [('求めること（議題' + '・'.join(myW) + '）') if myW else '', ('ぶつかる点（議題' + '・'.join(myC) + '）') if myC else ''] if x) or 'まだ載っていません。材料か立場を足してください'))]
if ab: L += ['- あなたは会議に出ません。あなたの行は、決裁者の画面にも同じ形で出ます。']
rows = [(t.get('to'), t['what'], t.get('by'), t.get('agenda'), False) for t in b.get('todo', [])] + [(g.get('role'), g['what'] + (f"（ないと：{g['for']}）" if g.get('for') else ''), None, g.get('agenda'), True) for g in b.get('gaps', []) if not any(t.get('to') and t.get('to') == g.get('role') and str(t.get('agenda') or '') == str(g.get('agenda') or '') for t in b.get('todo', []))]
if rows:
    L += ['### 会議の前に揃えること（宛先つき）'] + [f"{i}. **{nm(to)}**　{w}" + (f"　期限：{by}" if by else '') + (f"（議題{ag}）" if ag else '') + ('　足りない材料' if gp else '') for i, (to, w, by, ag, gp) in enumerate(rows, 1)]
for k, it in enumerate(items, 1):
    L += [f"### 議題 {k}　{it['agenda']}"] + ([f"**{it['decide']}**"] if it.get('decide') else []) + ([f"分かれ目：{it['pivot']}"] if it.get('pivot') else [])
    L += [f"{j}. {c['text']} {S(c.get('src'))} [知らなかった]" for j, c in enumerate(it.get('checks', []), 1)] or ['確かめることはありません。']
L += ['「知らなかった」は誰でも押せます。押した人の数だけが出ます（名前は出ません）。「自分の考えではない」を押すと、その行は全員の画面で取り消し線になります。', '', '## ここから下は畳まれていて、開いたときだけ見える']
for k, it in enumerate(items, 1):
    L += [f"### ▶ 議題 {k} を詳しく：誰が何を求め、どこがぶつかり、何と引き換えか", '誰が、何を、なぜ求めているか']
    L += [f"- {nm(w.get('role'))}：{w['text']} {S(w.get('src'))}" + (' [自分の考えではない]' if w.get('role') == me else '') for w in it.get('wants', [])]
    if it.get('clashes'): L += ['ぶつかる点'] + [f"- {' ⇄ '.join(nm(r) for r in c.get('roles', []))}：{c['text']} {S(c.get('src'))} [知らなかった]" for c in it['clashes']]
    if it.get('options'): L += ['引き換えの選択肢（AIはどれも勧めません）'] + [f"- {o['text']}　得るもの：{o.get('gives','')}　失うもの：{o.get('costs','')}" for o in it['options']]
    L += ['']
L += ['〔出典…〕は押すと、出典の全文と元の材料の冒頭160字（「引用しない」材料は出ない）が開く。']
open(out, 'w').write('\n'.join(L))
