// シナリオのフォルダを読み、アプリの generate() と同じ形（roles・stances・materials・absent）にする。
// アプリから印のあいだのコードも取り出す（code('PROMPT') / code('SCRUB')）。
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.resolve(__dirname, '../../../../artifact/haraochi.html'), 'utf8');
exports.code = (tag) => html.split(`/*${tag}-START*/`)[1].split(`/*${tag}-END*/`)[0];
exports.load = (dir) => {
  const sc = JSON.parse(fs.readFileSync(path.join(dir, 'scenario.json'), 'utf8'));
  const roles = [], stances = [], materials = [], absent = [];
  for (const r of sc.roles) {
    const d = JSON.parse(fs.readFileSync(path.join(dir, r.id + '.json'), 'utf8')), s = d.stance || {};
    roles.push({ id: r.id, role: r.name });
    stances.push({ id: r.id, role: r.name, wants: s.wants || '', mustKeep: s.mustKeep || '', canTrade: s.canTrade || '', background: s.background || '', bgQuiet: s.bgQuiet !== false });
    for (const m of d.materials || []) materials.push({ n: materials.length + 1, role: r.id, kind: m.kind, quiet: !!m.quiet, text: String(m.text).slice(0, 4000) });
    if (d.attends === false) absent.push(r.id);
  }
  return { sc, roles, stances, materials, absent };
};
