# 1枚（とあれば予告）を、ある役がアプリで見る順に書き起こす。
# python3 render_view.py <シナリオのフォルダ> <役id> <出力ファイル>
import json, sys, os
d, me, out = sys.argv[1:4]
sc = json.load(open(os.path.join(d, 'scenario.json')))
N = {r['id']: r['name'] for r in sc['roles']}
b = json.load(open(os.path.join(d, 'brief.json')))
src = json.load(open(os.path.join(d, 'sources.json')))
pv = json.load(open(os.path.join(d, 'preview.json'))) if os.path.exists(os.path.join(d, 'preview.json')) else None
nm = lambda r: N.get(r, r or '宛先未定')
isD = me == sc['decider']
L = []
def S(s):
    names = [v for v in N.values() if v in s]
    return f"〔出典：{'・'.join(names)}〕"
if pv:
    L += [f"# 予告（会議の1週間前に届いた）", '## 会議の前にやること（宛先つき）']
    L += [f"{i}. {nm(t.get('to'))}に　{t['what']}　期限：{t.get('by','')}（議題{t.get('agenda','')}）　まだ" + (' [済んだ]' if t.get('to') == me else '') + "" for i, t in enumerate(pv.get('todo', []), 1)]
    for k, it in enumerate(pv.get('items', []), 1):
        L += [f"### 議題 {k}　{it['agenda']}"] + [f"- {c['text']} {S(c['src'])} [知らなかった]" for c in it.get('checks', [])]
    L += ['', '---', '']
L += [f"# {sc['title']}（{sc['date']}）の会議前の1枚（会議の2日前に届いた）",
      'この1枚を見られる人：このアプリを開ける全員（出席者、材料を出した人、見るだけの人）。言葉を引用されたくない材料は、貼るときに「1枚に引用しない」を選べます。',
      f"あなたの役：{nm(me)}{'（決裁者）' if isD else ''}", '', '## まずここだけ読む（開くと最初に見える）']
ab = json.load(open(os.path.join(d, me + '.json'))).get('attends') is False
myT = [t for t in b.get('todo', []) if t.get('to') == me]
myW = [str(k) for k, it in enumerate(b['items'], 1) if any(w['role'] == me for w in it.get('wants', []))]
myC = [str(k) for k, it in enumerate(b['items'], 1) if any(me in c['roles'] for c in it.get('clashes', []))]
myV = any(v['role'] == me for v in b.get('voices', []))
myG = [g for g in b.get('gaps', []) if g.get('role') == me]
isD = me == json.load(open(os.path.join(d, 'scenario.json'))).get('decider')
if b.get('order'): L += [f"**決める順：{b['order']}**"]
L += [f"### あなたの分（{nm(me)}）", '- ' + (('会議であなたが決めること：' + '／'.join(f"議題{k}　{it.get('decide') or it['agenda']}" for k, it in enumerate(b['items'][:2], 1))) if isD and not myT else ('あなたにやること：' + '／'.join(t['what'] + (f"（{t['by']}）" if t.get('by') else '') for t in myT) if myT else ('宛先つきのやることはありません（出せそうな材料は下に）。' if myG else 'あなたにやることはありません。'))),
      '- あなたの事情が載っているところ：' + ('、'.join(x for x in [('各役の声' if myV else ''), ('求めること（議題' + '・'.join(myW) + '）' if myW else ''), ('ぶつかる点（議題' + '・'.join(myC) + '）' if myC else '')] if x) or ('あなたの立場（4つの欄）は、決める問いと分かれ目を作るのにだけ使い、ほかの役の画面には出していません。あなたが貼った材料は、「1枚に引用しない」にしない限り、出典つきで全員に見えます' if isD else 'まだ載っていません'))]
if myG: L += ['- あなたが出せそうだと挙がっている材料：' + '／'.join(g['what'] + (f"（議題{g['agenda']}）" if g.get('agenda') else '') for g in myG) + '。会議の前に、材料と立場のタブに貼ってください。']
if isD and b.get('gaps'): L += [f"- まだ届いていない材料：{len(b['gaps'])}件（いちばん下の「足りない材料」に、議題と出せそうな役つきで出ています）。"]
if ab: L += ['- あなたは会議に出ません。あなたの行は決裁者の画面にも同じ形で出ます。決裁者が議題の詳しくを開いたかは、各議題の横に出ます。']
L += ['- 会議のあと、決まったことはこの画面のいちばん上に出ます。', '### 会議の前にやること（宛先つき）']
L += [f"{i}. {nm(t.get('to'))}に　{t['what']}　期限：{t.get('by','')}（議題{t.get('agenda','')}）" for i, t in enumerate(b.get('todo', []), 1)]
if b.get('todoChanges'): L += [f"予告から変わったこと：{b['todoChanges']}"]
if b.get('voices'): L += ['### 各役から、いちばん伝えたいこと'] + [f"- {nm(v['role'])}：{v['text']} {S(v.get('src',''))}" for v in b['voices']]
if b.get('across'): L += ['### 議題をまたいで取り合っているもの'] + [f"- {a['text']} {S(a.get('src',''))}" for a in b['across']]
L += ['（議題の文は世話役が書いたもの）']
if isD: L += ['決裁者の読み終わりの目安：各議題の太字の問い・期限・分かれ目・確かめることまで。「詳しく」は、ぶつかる点と選択肢を見たい議題だけ。']
for k, it in enumerate(b['items'], 1):
    L += [f"### 議題 {k}　{it['agenda']}　（決裁者：詳しくはまだ開いていない）", f"**{it.get('decide','')}**"] + ([f"期限：{it['deadline']}"] if it.get('deadline') else []) + ([f"決めないと：{it['ifNot']}"] if it.get('ifNot') else []) + ([f"分かれ目：{it['pivot']}"] if it.get('pivot') else [])
    L += [f"{j}. {c['text']} {S(c['src'])} [知らなかった]" for j, c in enumerate(it.get('checks', []), 1)]
    L += [f"ぶつかる点：{'、'.join('⇄'.join(nm(r) for r in c['roles']) for c in it.get('clashes', [])) or 'なし'}（中身は下の「詳しく」に）"]
L += ['「知らなかった」は誰でも押せます。押した人の数だけが出ます（名前は出ません）。「自分の考えではない」を押すと、その行は全員の画面で取り消し線になります。会議のあと、決裁者が「会議で決まったこと」を書くと、ここに出ます。', '', '## ここから下は畳まれていて、開いたときだけ見える']
for k, it in enumerate(b['items'], 1):
    L += [f"### ▶ 議題 {k} を詳しく", '誰が、何を、なぜ求めているか']
    L += [f"- {nm(w['role'])}：{w['text']} {S(w['src'])}" + (' [自分の考えではない]' if w['role'] == me else '') for w in it.get('wants', [])]
    L += ['ぶつかる点'] + [f"- {' ⇄ '.join(nm(r) for r in c['roles'])}：{c['text']} {S(c['src'])} [知らなかった]" for c in it.get('clashes', [])]
    L += ['引き換えの選択肢（AIはどれも勧めません）'] + [f"- {o['text']}" + (f"（{'・'.join(nm(r) for r in o.get('by', []))}の案）" if o.get('by') else '') + (' [自分の考えではない]' if me in o.get('by', []) else '') + f"　得るもの：{o['gives']}　失うもの：{o['costs']}" for o in it.get('options', [])] + ['']
L += [f"### ▶ 足りない材料（{len(b.get('gaps', []))}件）"] + [f"- {('議題' + str(g['agenda']) + '　') if g.get('agenda') else ''}{g['what']}{('　これがないと：' + g['for']) if g.get('for') else ''}　（{'出せそうな役：' + nm(g['role']) if g.get('role') else '出せる役は未定'}）" for g in sorted(b.get('gaps', []), key=lambda g: int(g.get('agenda') or 99))]
L += ['', '〔出典：…〕は押すと、出典の全文と元の材料の冒頭160字（「引用しない」材料は出ない）が開く。']
open(out, 'w').write('\n'.join(L))
