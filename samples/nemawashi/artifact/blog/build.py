# docs/blog の2本を、1枚のブログページ（index.html）にする。
# python3 build.py
import re, html, os
H = os.path.dirname(os.path.abspath(__file__))
B = os.path.join(H, '..', '..', 'docs', 'blog')
POSTS = [('rehearsal', '01-rehearsal-driven.md', 'リハーサル駆動開発'), ('night-voice', '02-night-voice-dev.md', '夜、スマホで作る')]

def inline(s):
    s = html.escape(s, quote=False)
    s = re.sub(r'\*\*(.+?)\*\*', r'<b>\1</b>', s)
    s = re.sub(r'`([^`]+)`', r'<code>\1</code>', s)
    s = re.sub(r'\[([^\]]+)\]\((https?://[^)]+)\)', r'<a href="\2">\1</a>', s)
    return s

def conv(md):
    title, date, out, lst = '', '', [], None
    secs = []
    def close():
        nonlocal lst
        if lst: out.append(f'</{lst}>'); lst = None
    for line in md.splitlines():
        t = line.rstrip()
        if t.startswith('# '): title = t[2:]; continue
        if not date and re.fullmatch(r'\d{4}年\d+月\d+日', t): date = t; continue
        if not t: close(); continue
        m = re.match(r'^## (.+)', t)
        if m:
            close(); i = len(secs); secs.append(m.group(1))
            out.append(f'<h2 id="s{i}">{inline(m.group(1))}</h2>'); continue
        m = re.match(r'^(\d+)\. (.+)', t)
        if m:
            if lst != 'ol': close(); out.append('<ol>'); lst = 'ol'
            out.append(f'<li>{inline(m.group(2))}</li>'); continue
        m = re.match(r'^[-*] (.+)', t)
        if m:
            if lst != 'ul': close(); out.append('<ul>'); lst = 'ul'
            out.append(f'<li>{inline(m.group(1))}</li>'); continue
        close()
        if t.startswith('> '): out.append(f'<p class="note">{inline(t[2:])}</p>'); continue
        if re.fullmatch(r'「.+」', t): out.append(f'<blockquote>{inline(t)}</blockquote>'); continue
        out.append(f'<p>{inline(t)}</p>')
    close()
    return title, date, '\n'.join(out), secs

arts, tabs = [], []
for pid, fn, short in POSTS:
    title, date, body, secs = conv(open(os.path.join(B, fn)).read())
    toc = ''.join(f'<a href="#{pid}" data-s="{pid}-s{i}">{html.escape(s)}</a>' for i, s in enumerate(secs))
    body = re.sub(r'id="s(\d+)"', lambda m: f'id="{pid}-s{m.group(1)}"', body)
    tabs.append(f'<a class="tab" href="#{pid}" data-p="{pid}"><small>{html.escape(date)}</small>{html.escape(title)}</a>')
    arts.append(f'<article id="p-{pid}" data-p="{pid}" hidden><header><p class="date">{html.escape(date)}</p><h1>{html.escape(title)}</h1></header><nav class="scroll toc">{toc}</nav><div class="body">{body}</div></article>')

tpl = open(os.path.join(H, 'template.html')).read()
open(os.path.join(H, 'index.html'), 'w').write(tpl.replace('<!--TABS-->', '\n'.join(tabs)).replace('<!--POSTS-->', '\n'.join(arts)))
print('ok')
