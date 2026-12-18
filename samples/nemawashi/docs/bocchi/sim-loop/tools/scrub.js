// アプリと同じ scrubQuiet を、DIR の preview.json / brief.json にかける。
// node scrub.js DIR
const fs=require('fs'),path=require('path');
const html=fs.readFileSync(path.join(__dirname,'../../../../artifact/haraochi.html'),'utf8');
const src=html.split('/*SCRUB-START*/')[1].split('/*SCRUB-END*/')[0];
const scrubQuiet=new Function(src+';return scrubQuiet')();
const dir=process.argv[2];
const sc=JSON.parse(fs.readFileSync(path.join(dir,'scenario.json'),'utf8'));
const Q=[],O=[...sc.agenda];
for(const r of sc.roles){const j=JSON.parse(fs.readFileSync(path.join(dir,r.id+'.json'),'utf8'));
  (j.materials||[]).forEach(m=>{(m.quiet?Q:O).push(m.text)});
  const st=j.stance||{};O.push(st.wants||'',st.mustKeep||'',st.canTrade||'');
  if(st.background&&st.bgQuiet!==false)Q.push({text:st.background,n:14})}
const D=JSON.parse(fs.readFileSync(path.join(dir,sc.decider+'.json'),'utf8')).stance||{};
const DN=(sc.roles.find(r=>r.id===sc.decider)||{}).name||sc.decider;
const DQ=[D.wants,D.mustKeep,D.canTrade].filter(Boolean).map(t=>({text:t,n:10})).concat([{re:new RegExp(DN.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(の|が)(立場|求め|譲れ|引き換え|手札|本音)')}]),DO=[...sc.agenda];
for(const r of sc.roles){if(r.id===sc.decider)continue;const j=JSON.parse(fs.readFileSync(path.join(dir,r.id+'.json'),'utf8'));
  (j.materials||[]).forEach(m=>{if(!m.quiet)DO.push(m.text)});const st=j.stance||{};DO.push(st.wants||'',st.mustKeep||'',st.canTrade||'')}
for(const f of ['preview.json','brief.json']){const p=path.join(dir,f);if(!fs.existsSync(p))continue;
  const raw=fs.readFileSync(p,'utf8');if(!fs.existsSync(p.replace('.json','.raw.json')))fs.writeFileSync(p.replace('.json','.raw.json'),raw);
  const a=scrubQuiet(JSON.parse(raw),Q,O);
  const b=scrubQuiet(a.out,DQ,DO,['decide','pivot','checks']);
  const o=b.out;if(f==='brief.json'){o.items=Array.isArray(o.items)?o.items:[];sc.agenda.forEach((g,i)=>{if(!o.items[i])o.items[i]={agenda:g,checks:[]}})}
  fs.writeFileSync(p,JSON.stringify(o,null,1));console.log(f,'removed',a.hits,'decider',b.hits)}
