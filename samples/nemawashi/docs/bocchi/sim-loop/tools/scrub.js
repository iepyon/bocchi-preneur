// アプリと同じ後処理（finishBrief：漏れ止め・議題の穴埋め・重なる足りない材料の除去）を DIR/brief.json にかける。
// 後処理の前の出力は DIR/brief.raw.json に残す（すでにあれば、そこから処理し直す）。
// node scrub.js DIR
const fs = require('fs'), path = require('path'), { code, load } = require('./load');
const finishBrief = new Function(code('SCRUB') + ';return finishBrief')();
const dir = process.argv[2], p = path.join(dir, 'brief.json'), raw = path.join(dir, 'brief.raw.json');
if (!fs.existsSync(raw)) fs.copyFileSync(p, raw);
const { sc, stances, materials } = load(dir);
const r = finishBrief(JSON.parse(fs.readFileSync(raw, 'utf8')), { mats: materials, st: stances, ag: sc.agenda, decider: sc.decider });
const { quietHits, ...brief } = r;
fs.writeFileSync(p, JSON.stringify(brief, null, 1));
console.log('brief.json removed', quietHits);
