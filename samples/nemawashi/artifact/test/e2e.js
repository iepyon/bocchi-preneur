// 根回しの画面を、モックの db で一通り動かして確かめる。node e2e.js
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const html = 'file://' + path.resolve(__dirname, '../nemawashi.html');
const mock = fs.readFileSync(path.join(__dirname, 'mock.js'), 'utf8');
const out = process.argv[2] || __dirname;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 760, height: 1000 } });
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.addInitScript(mock);
  await p.goto(html);
  await p.waitForTimeout(500);
  const sampleShown = await p.isVisible('.sample');
  // 想いを書く
  await p.goto(html + '#wills');
  await p.click('.role[data-id="eigyo"]');
  await p.fill('#fIntent', '四半期ごとに新機能を約束したい');
  await p.click('#willForm button[type=submit]');
  await p.waitForTimeout(300);
  const saved = await p.textContent('#wStatus');
  // 夜の定時タスクが書くレポートを模す
  await p.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('mockdb') || '{}');
    s['reports/2026-12-21'] = { topic: '来期に何を期待するか', summary: 'テスト', issues: [{ key: 'a', title: '機能の量', status: '対立', prev: '対立', parties: ['eigyo', 'hinsho'], summary: 's', proposal: 'p' }, { key: 'b', title: '顧客', status: '合意', prev: '対立', parties: ['cpo'], summary: 's' }], asks: [{ role: 'eigyo', question: '約束の粒度は？' }], transcript: [{ who: '進行役', text: 'はじめます' }, { who: 'eigyo', text: '約束したい' }] };
    localStorage.setItem('mockdb', JSON.stringify(s));
  });
  await p.goto(html + '#report');
  await p.reload();
  await p.waitForTimeout(400);
  await p.selectOption('#meSel', 'eigyo');
  await p.waitForTimeout(400);
  await p.click('.act button[data-st="受け入れる"]');
  await p.waitForTimeout(300);
  const rx = await p.evaluate(() => JSON.parse(localStorage.getItem('mockdb'))['reactions/2026-12-21__eigyo']);
  await p.screenshot({ path: path.join(out, 'report.png'), fullPage: true });
  await p.goto(html + '#trend');
  await p.waitForTimeout(300);
  await p.screenshot({ path: path.join(out, 'trend.png') });
  const p2 = await b.newPage({ viewport: { width: 380, height: 800 } });
  await p2.addInitScript(mock);
  await p2.goto(html);
  await p2.waitForTimeout(300);
  const wide = await p2.evaluate(() => document.documentElement.scrollWidth);
  console.log(JSON.stringify({ sampleShown, saved, rx, wide, errs }, null, 1));
  await b.close();
})();
