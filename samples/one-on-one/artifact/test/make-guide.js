// guide に置く文章を出す。使い方：node test/make-guide.js . 出力先
const fs=require('fs'),path=require('path'),vm=require('vm');const [,,d,o]=process.argv;const c={};c.self=c;vm.createContext(c);
for(const f of['prompts.js','guide.js'])vm.runInContext(fs.readFileSync(path.join(d,f),'utf8'),c,{filename:f});
fs.mkdirSync(o,{recursive:true});for(const k of['start','mission','feel','free','after']){const t=c.PROMPTS.guide(k);fs.writeFileSync(path.join(o,k+'.md'),t);console.log(k,t.length,Buffer.byteLength(t))}
