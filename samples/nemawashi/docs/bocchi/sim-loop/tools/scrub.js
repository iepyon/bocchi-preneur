// アプリと同じ scrubQuiet を、DIR の preview.json / brief.json にかける。
// node scrub.js DIR
const fs=require('fs'),path=require('path');
const html=fs.readFileSync(path.join(__dirname,'../../../../artifact/haraochi.html'),'utf8');
const src=html.split('/*SCRUB-START*/')[1].split('/*SCRUB-END*/')[0];
const scrubQuiet=new Function(src+';return scrubQuiet')();
const dir=process.argv[2];
const sc=JSON.parse(fs.readFileSync(path.join(dir,'scenario.json'),'utf8'));
const Q=[],O=[];
for(const r of sc.roles){const j=JSON.parse(fs.readFileSync(path.join(dir,r.id+'.json'),'utf8'));
  (j.materials||[]).forEach(m=>{(m.quiet?Q:O).push(m.text)});
  const st=j.stance||{};O.push(st.wants||'',st.mustKeep||'',st.canTrade||'');
  if(st.background&&st.bgQuiet!==false)Q.push({text:st.background,n:14})}
for(const f of ['preview.json','brief.json']){const p=path.join(dir,f);if(!fs.existsSync(p))continue;
  const {out,hits}=scrubQuiet(JSON.parse(fs.readFileSync(p,'utf8')),Q,O);
  fs.writeFileSync(p,JSON.stringify(out,null,1));console.log(f,'removed',hits)}
