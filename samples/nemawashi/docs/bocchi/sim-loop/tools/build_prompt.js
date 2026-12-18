// アプリの buildPrompt をそのまま使って、シナリオから1枚のプロンプトを作る。
// node build_prompt.js <シナリオのフォルダ> <出力ファイル>
const fs = require('fs'), { code, load } = require('./load');
const [dir, out] = process.argv.slice(2);
const buildPrompt = new Function(code('PROMPT') + '\nreturn buildPrompt;')();
const { sc, roles, stances, materials, absent } = load(dir);
fs.writeFileSync(out, buildPrompt({ title: sc.title, date: sc.date, agenda: sc.agenda, roles, decider: sc.decider, stances, materials, absent }));
console.log('ok', materials.length, 'materials');
