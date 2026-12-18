// アプリの buildPrompt をそのまま取り出して、シナリオからプロンプトを作る。
// node build_prompt.js <シナリオのフォルダ> <brief|preview> <出力ファイル>
const fs = require('fs'), path = require('path');
const [dir, mode, out] = process.argv.slice(2);
const html = fs.readFileSync(path.resolve(__dirname, '../../../../artifact/haraochi.html'), 'utf8');
const code = html.split('/*PROMPT-START*/')[1].split('/*PROMPT-END*/')[0];
const buildPrompt = new Function(code + '\nreturn buildPrompt;')();
const sc = JSON.parse(fs.readFileSync(path.join(dir, 'scenario.json'), 'utf8'));
const roles = sc.roles.map((r) => ({ id: r.id, role: r.name }));
let n = 0; const materials = []; const stances = [];
for (const r of sc.roles) {
  const d = JSON.parse(fs.readFileSync(path.join(dir, r.id + '.json'), 'utf8'));
  const s = d.stance || {};
  stances.push({ id: r.id, role: r.name, wants: s.wants || '', mustKeep: s.mustKeep || '', canTrade: s.canTrade || '', background: s.background || '', bgQuiet: s.bgQuiet !== false });
  for (const m of d.materials || []) materials.push({ n: ++n, role: r.id, kind: m.kind, quiet: !!m.quiet, text: String(m.text).slice(0, 4000) });
}
const pvf = path.join(dir, 'preview.json');
const previewTodo = mode === 'brief' && fs.existsSync(pvf) ? (JSON.parse(fs.readFileSync(pvf, 'utf8')).todo || []) : [];
fs.writeFileSync(out, buildPrompt({ title: sc.title, date: sc.date, agenda: sc.agenda, roles, decider: sc.decider, stances, materials, mode, previewTodo, absent: sc.roles.filter((r) => { const d = JSON.parse(fs.readFileSync(path.join(dir, r.id + '.json'), 'utf8')); return d.attends === false; }).map((r) => r.id), last: sc.lastMeeting || null }));
fs.writeFileSync(path.join(dir, 'sources.json'), JSON.stringify(Object.fromEntries(materials.map((m) => [m.n, { role: m.role, kind: m.kind, excerpt: m.quiet ? '' : m.text.replace(/\s+/g, ' ').slice(0, 160) }]))));
console.log('ok', materials.length, 'materials');
