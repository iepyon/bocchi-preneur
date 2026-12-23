// 「1on1 on Claude」を、手元で真似た保存場所と決まった返事のAIで一通り動かして確かめる。
// 使い方：npm i jsdom のあと、リポジトリのルートで node samples/one-on-one/artifact/test/e2e.js
// 画面の見た目、本物のAIの返事、声、claude.ai の上での保存は、ここでは確かめない。
const { JSDOM, VirtualConsole } = require('jsdom');
const { webcrypto } = require('crypto');
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { makeStore, makeClaude } = require('./mock');

const dir = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(dir, 'one-on-one.html'), 'utf8').replace(/<script src="([\w.-]+)"><\/script>/g, (_, f) => `<script>${fs.readFileSync(path.join(dir, f), 'utf8')}</script>`);
const people = { u_a: '見本 はな', u_b: '見本 そら', u_c: '見本 うみ' };
const errs = [];
const tick = (ms = 20) => new Promise((r) => setTimeout(r, ms));
async function until(f, what) { for (let i = 0; i < 150; i++) { let v; try { v = f(); } catch { v = false; } if (v) return v; await tick(); } throw new Error('待っても起きない：' + what); }

// 決まった返事をするAI。渡された文章を prompts に残し、何を材料にしたかを後で調べる。
function fakeAI() {
  const prompts = [];
  return { prompts, async json(p) {
    prompts.push(p);
    if (p.includes('"ps"')) return { ps: ['問いA', '問いB', '問いC'], no: '先に評価を伝えること。' };
    if (p.includes('個の文字の配列')) return p.includes('1on1の前の計画書') ? ['', '背景の文', '', '決めたことの文', '理由の文', 'やりたいことの文', '', '迷いの文', ''] : ['結果の文', '', ''];
    return { say: '次の問いです。', show: null, end: p.includes('2回答えた'), ex: '例' };
  } };
}
function open(store, me, hash, ai) {
  const vc = new VirtualConsole(); vc.on('jsdomError', (e) => { if (!/Could not load|Not implemented/.test(e.message)) errs.push(e.message); });
  const dom = new JSDOM(html, { url: 'https://example.test/' + hash, runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc, beforeParse(w) {
    w.claude = makeClaude(store, me, people, ai);
    Object.defineProperty(w, 'crypto', { value: webcrypto });
    Object.assign(w, { TextEncoder, TextDecoder, structuredClone, scrollTo() {}, matchMedia: () => ({ matches: true }) });
    w.Element.prototype.scrollIntoView = () => {};
    w.copied = []; Object.defineProperty(w.navigator, 'clipboard', { value: { writeText: async (t) => { w.copied.push(t); } } });
  } });
  const d = dom.window.document, $ = (s) => d.querySelector(s);
  return { w: dom.window, $, text: (s) => $(s).textContent, async click(s) { const e = await until(() => $(s), s); e.click(); await tick(); }, async type(s, v) { const e = await until(() => $(s), s); e.focus(); e.value = v; e.dispatchEvent(new dom.window.Event('input', { bubbles: true })); await tick(); } };
}
let n = 0; const ok = (name) => console.log(`${++n}. OK ${name}`);

(async () => {
  const store = makeStore(), ai = fakeAI();
  const A = open(store, 'u_a', '#demo', ai);

  const names = [...A.w.document.querySelectorAll('[data-t] b')].map((e) => e.textContent);
  assert.deepEqual(names, ['ミッション', '仕事への気持ち', '自由に話す']); ok('はじめの画面のテーマは3つ');

  await A.click('#t0');
  for (const x of ['ひとつめの答え', 'ふたつめの答え']) { await A.type('#dr', x); await A.click('#snd'); await until(() => A.$('#dr') && !A.$('#dr').disabled, '返事'); }
  assert(ai.prompts[0].includes('会社の人が公開した記録（架空）'));
  await A.click('#drf'); await until(() => A.$('#d3'), '計画書');
  assert.equal(A.$('#d3').value, '決めたことの文');
  assert([...A.w.document.querySelectorAll('[data-s$="-0"]')].every((b) => b.getAttribute('aria-pressed') === 'true')); ok('話すと計画書になり、公開範囲は全部「自分だけ」から始まる');

  await A.click('#d3s1'); await A.click('#nx'); await until(() => A.text('#m').includes('問いA'), '相手への問い');
  const hint = ai.prompts.at(-1); assert(hint.includes('決めたことの文') && !hint.includes('迷いの文') && !hint.includes('理由の文')); ok('相手に出る問いは、見せると選んだ項目だけから作る');

  await A.click('#b2'); await A.click('#keep'); await until(() => A.$('#mt'), '自分の記録');
  const id = Object.keys(store.docs).find((p) => /^data\/users\/u_a\/p/.test(p)); assert(id);
  assert.equal(store.docs[id].items[7].t, '迷いの文'); assert(!JSON.stringify(store.docs).includes('ひとつめの答え')); ok('自分の記録に残る。会話の中身は残らない');

  await A.type('#mqp', 'そら'); await A.click('#mrp [data-mk]'); await until(() => A.text('#mst').includes('まだ開いていません'), '相手がまだ開いていない案内'); ok('名前で探して選べる。相手がまだ開いていなければ、そう伝える');

  const B = open(store, 'u_b', '#shared'), C = open(store, 'u_c', '#shared');
  await until(() => store.docs['keys/u_b'] && store.docs['keys/u_c'], '鍵');
  await A.click('#mgo'); await until(() => B.text('#rcv').includes('決めたことの文'), '渡した内容');
  assert(!/迷いの文|理由の文|背景の文/.test(B.text('#rcv'))); assert(!C.text('#rcv').includes('決めたことの文')); ok('選んだ人にだけ、選んだ項目だけが見える');

  const kept = JSON.stringify(store.docs['to/u_a']); assert(!kept.includes('決めたことの文') && !kept.includes('u_b')); ok('置き場所の中身は暗号で、渡した相手のidも書かれていない');
  await assert.rejects((await B.w.claude.use('db')).doc(id).get()); ok('ほかの人の自分の記録は読めない（真似たきまりの上で）');

  await A.click('#mi4s3'); await A.click('#mpb'); await until(() => C.text('#shl').includes('理由の文'), '会社への公開');
  assert(C.text('#shl').includes('見本 はな') && !/迷いの文|決めたことの文/.test(C.text('#shl'))); ok('会社に公開した項目だけが、名前つきで並ぶ');
  await A.click('#mi4s0'); await until(() => !C.text('#shl').includes('理由の文'), '取り下げ'); ok('範囲を狭めると、会社の人には見えなくなる');
  await A.click('#mgw'); await until(() => !B.text('#rcv').includes('決めたことの文'), '渡すのをやめる'); ok('渡すのをやめると、相手には見えなくなる');

  const ai2 = fakeAI(), F = open(makeStore(), 'u_a', '#demo', ai2);
  await F.click('#t2'); await F.type('#dr', '今日は疲れた'); await F.click('#snd'); await until(() => ai2.prompts.length, '気持ちの話');
  assert(!ai2.prompts[0].includes('会社の人が公開した記録（架空）')); ok('気持ちの話では、会社の人の記録をAIに渡さない');

  // テーマごとに、ページの中のAIへの文章と、Claudeのチャットに貼る文章を比べる
  const only = { 0: '増やしたい仕事と、減らしたい仕事を聞く', 2: '一緒に考えるのと、ただ聞くのと', 3: 'いちばん話したいのはどれかを聞く' }, pasted = [];
  for (const t of Object.keys(only)) {
    const ai3 = fakeAI(), H = open(makeStore(), 'u_a', '#demo', ai3);
    await H.click('#t' + t); await H.click('#ccp'); const first = await until(() => H.w.copied[0], 'コピーした文章');
    await H.type('#dr', '答え'); await H.click('#snd'); await until(() => ai3.prompts.length, 'AIへの文章');
    for (const [k, v] of Object.entries(only)) for (const x of [first, ai3.prompts[0]]) assert.equal(x.includes(v), k === t, `テーマ${t}に「${v}」`);
    assert(first.includes('この文章への返事は「最初にすること」の言葉だけで') && first.includes('## 計画書の書式')); pasted.push(first);
  }
  assert.equal(new Set(pasted).size, 3); ok('問いの順番は、テーマごとに違う（ページの中でも、チャットに貼る文章でも）');

  const I = open(makeStore(), 'u_a', '#demo', fakeAI());
  await I.click('#t3'); await I.type('#imp', '# 計画：前のもの\n## 決めたこと\n前に決めた文\n## やること\n前の見出しの文\n公開範囲：チーム'); await I.click('#impb');
  assert.equal((await until(() => I.$('#d5'), '貼った計画書')).value, '前の見出しの文'); assert.equal(I.$('#d5s2').getAttribute('aria-pressed'), 'true'); ok('前の見出し「やること」の計画書も、「やりたいこと」として貼れる');

  const G = open(makeStore(), 'u_a', '#demo', null);
  await G.click('#t0'); await until(() => G.text('#m').includes('AIとつながりません'), '案内'); assert(G.$('#alt').open); ok('AIにつながらない画面では、Claudeのチャットへ案内する');

  await tick(100); assert.deepEqual(errs, []); ok('画面のエラーは出ていない');
  process.exit(0);
})().catch((e) => { console.error('NG', e, errs); process.exit(1); });
