// Each viewer's own plans (private) and the items they publish to the company (shared).
{
const P=self.PROMPTS,{SC,NOPE,use,readPlan,esc}=self.R,$=s=>document.querySelector(s);
// Which items a record has, and how widely they may be shown, comes from its theme. Records kept before themes were
// stored have none: they keep their 12 items and every scope they had.
const fm=x=>P.formOf(x.theme),all=x=>{const f=fm(x);return[...f.ks,...f.ek]};
// 公開したら、自分のページのアドレスに書きかえる（チャットに渡す文章に入る）
const LINK='（公開したページのアドレス）';
let db,uu,me,PL=null,SH=[],cur=null,pend={},tm,q=Promise.resolve(),started,sure='',names={},lh='',sh='',priv,TO=[],turn=0;
const today=()=>{const d=new Date(),p=n=>String(n).padStart(2,'0');return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}`};
const say=t=>{$('#mst').textContent=t};
// every read of an item goes through here, so a scope past the theme's limit is private everywhere: on screen, when handing over, when publishing
const it=(x,i)=>{const y=x.items?.[i]||{},v=+y.v;return{t:typeof y.t=='string'?y.t:'',v:[1,2,3].includes(v)&&v<=fm(x).max?v:0}};
const own=id=>db.doc(`data/users/${me}/${id}`);
const newId=()=>'p'+Date.now().toString(36);
const pubOf=x=>({title:String(x.title||''),date:String(x.date||''),items:all(x).map((k,i)=>({k,...it(x,i)})).filter(y=>y.v==3&&y.t.trim()).map(y=>({k:y.k,t:y.t}))});
const mineShared=()=>SH.find(d=>d.id==me)?.plans||{};
const cp=async(t,ok)=>{try{await navigator.clipboard.writeText(t);say(ok)}catch{const c=$('#mct');c.hidden=false;c.value=t;c.select();say('下の欄の文章を選んでコピーしてください。')}};
const chat=()=>P.START+P.toPage({link:LINK,me});
const put=(id,k,f,v)=>{const p=pend[id]||={};if(k=='title')p.title=v;else((p.items||={})[k]||={})[f]=v;clearTimeout(tm);tm=setTimeout(flush,600);say('保存しています。')};
function flush(){clearTimeout(tm);const w=pend;pend={};for(const id in w)q=q.then(()=>own(id).update(w[id])).then(()=>say('保存しました。'),fail);return q}
const fail=e=>say(e?.code=='invalid_argument'?'保存できませんでした。このページに書き込む権限がないようです。ページの持ち主に、共有の設定を確かめてください。':'保存できませんでした。少し待ってから、もう一度試してください。');
// published items live in one document per person; always start from what is stored now
const run=f=>q=q.then(f).then(()=>true,e=>{fail(e);return false});
const share=(fn,ok)=>run(async()=>{const s=await db.doc('shared/'+me).get();if(s.metadata?.fromCache)throw{code:'unavailable'};const p=structuredClone(s.data()?.plans||{});fn(p);await db.doc('shared/'+me).set({plans:p});say(ok)});
// Items handed to chosen people. The rules can't name a reader, so each copy is encrypted to that person's
// own key: private half in data/users/<id>/key, public half in keys/<id>, copies in to/<sender>.
const sub=self.crypto?.subtle,EC={name:'ECDH',namedCurve:'P-256'},AES={name:'AES-GCM',length:256};
const b64=b=>{let t='';for(const c of new Uint8Array(b))t+=String.fromCharCode(c);return btoa(t)},un=t=>Uint8Array.from(atob(t),c=>c.charCodeAt(0));
const pubKey=j=>sub.importKey('jwk',{kty:'EC',crv:'P-256',x:j.x,y:j.y},EC,false,[]);
async function myKey(){if(!sub)return;const s=await own('key').get();if(s.metadata?.fromCache)return;let k=s.data()?.k;if(!k){k=await sub.exportKey('jwk',(await sub.generateKey(EC,true,['deriveKey'])).privateKey);await own('key').set({k})}
 const p=await db.doc('keys/'+me).get();if(p.data()?.x!=k.x)await db.doc('keys/'+me).set({x:k.x,y:k.y});priv=await sub.importKey('jwk',{kty:'EC',crv:'P-256',x:k.x,y:k.y,d:k.d},EC,false,['deriveKey'])}
async function seal(j,o){const e=await sub.generateKey(EC,true,['deriveKey']),K=await sub.deriveKey({name:'ECDH',public:await pubKey(j)},e.privateKey,AES,false,['encrypt']),iv=crypto.getRandomValues(new Uint8Array(12)),p=await sub.exportKey('jwk',e.publicKey);return{x:p.x,y:p.y,iv:b64(iv),c:b64(await sub.encrypt({name:'AES-GCM',iv},K,new TextEncoder().encode(JSON.stringify(o))))}}
const seen=new Map();
async function open(v){if(!priv||typeof v?.c!='string')return null;if(seen.has(v.c))return seen.get(v.c);let o=null;try{const K=await sub.deriveKey({name:'ECDH',public:await pubKey(v)},priv,AES,false,['decrypt']);o=JSON.parse(new TextDecoder().decode(await sub.decrypt({name:'AES-GCM',iv:un(v.iv)},K,un(v.c))))}catch{}seen.set(v.c,o);return o}
const ids=a=>Array.isArray(a)?a.filter(i=>typeof i=='string'):[],sent=x=>Array.isArray(x.sent?.list)?x.sent:{title:'',date:'',list:[]};
const tos=(x,g)=>g=='t'&&fm(x).max<2?[]:ids(x.to?.[g]);
const lv=(x,id)=>tos(x,'p').includes(id)?1:tos(x,'t').includes(id)?2:9;
const want=x=>({title:String(x.title||''),date:String(x.date||''),list:[...new Set([...tos(x,'p'),...tos(x,'t')])].map(id=>({id,items:all(x).map((k,i)=>({k,...it(x,i)})).filter(y=>y.v>=lv(x,id)&&y.t.trim()).map(y=>({k:y.k,t:y.t}))})).filter(y=>y.items.length)});
const flat=w=>JSON.stringify([w.title,w.list.map(y=>[y.id,y.items.map(z=>[z.k,z.t])])]);
const post=(id,w,ok)=>run(async()=>{const no=[],env=[],list=[];for(const y of w.list){const j=(await db.doc('keys/'+y.id).get()).data();if(!j?.x){no.push(y.id);continue}env.push(await seal(j,{from:me,title:w.title,date:w.date,items:y.items}));list.push(y)}
 const s=await db.doc('to/'+me).get();if(s.metadata?.fromCache)throw{code:'unavailable'};const p=structuredClone(s.data()?.plans||{});env.length?p[id]=env:delete p[id];await db.doc('to/'+me).set({plans:p});await own(id).update({sent:{title:w.title,date:w.date,list}});
 say(no.length?`${no.map(nm).join('、')}さんには渡せませんでした。このページの「自分の記録」を、先に一度開いてもらってください。`:ok)});
const nm=id=>names[id]||'名前の分からない人';
async function who(a){const m=a.filter(i=>!(i in names));if(!m.length)return;m.forEach(i=>names[i]='');const ps=await uu?.profiles?.(m);for(const i in ps||{})names[i]=ps[i]?.name||'';drawMine();drawShared();drawTo()}
const trim=(x,keep,ok)=>{const o=sent(x),w={...o,list:o.list.map(y=>({id:y.id,items:y.items.filter(z=>keep(y.id,z.k))})).filter(y=>y.items.length)};if(flat(w)!=flat(o))post(x.id,w,ok)};
function setTo(x,g,a){if(g=='t'&&fm(x).max<2)return;const to={p:ids(x.to?.p),t:ids(x.to?.t),[g]:a};x.to=to;run(()=>own(x.id).update({to}));trim(x,id=>lv(x,id)<9,'選ばなくなった人には、もう見えません。');drawMine()}
async function drawTo(){const t=++turn,R=[];for(const d of TO)if(d.id!=me)for(const [pid,a] of Object.entries(d.plans))for(const v of Array.isArray(a)?a:[]){const o=await open(v);if(o?.from==d.id&&Array.isArray(o.items))R.push({u:d.id,...o})}if(t!=turn)return;
 $('#rcv').innerHTML=R.length?R.sort((a,b)=>String(b.date).localeCompare(String(a.date))).map(card).join(''):`<p>${priv?'まだ、渡された記録はありません。':'この画面では、渡された記録を読めません。'}</p>`;who(R.map(p=>p.u))}
const card=p=>`<article class="sheet"><div><h2 style="font-size:22px">${esc(p.title||'名前のない記録')}</h2><p class="m">${esc(names[p.u]||'会社の人')}、${esc(p.date||'')}</p></div>${p.items.map(y=>`<div><h3>${esc(y?.k??'')}</h3><p>${esc(y?.t??'')}</p></div>`).join('')}</article>`;
async function add(d){if(!db||!me){say('この画面では記録を使えません。');return null}const id=d.id||newId();delete d.id;const was=PL?.find(y=>y.id==id);if(was?.to)d.to=was.to;if(was?.sent)d.sent=was.sent;try{await own(id).set(d);cur=id;say('自分の記録に残しました。');return id}catch(e){fail(e);return null}}
const blank=theme=>({theme,title:'',date:today(),items:Object.fromEntries(all({theme}).map((_,i)=>[i,{t:'',v:0}]))});
function drawMine(){if(!PL)return;$('#mrl').hidden=false;if(!PL.some(x=>x.id==cur))cur=PL[0]?.id||null;
 const h=PL.map(x=>`<button id="ml-${esc(x.id)}" data-mp="${esc(x.id)}" aria-pressed="${x.id==cur}"><b>${esc(x.title||'名前のない記録')}</b><span>${esc([x.date,x.theme&&fm(x).name!=x.title&&fm(x).name].filter(Boolean).join('、'))}${mineShared()[x.id]?'、会社に公開中':''}</span></button>`).join('');
 if(h!=lh){const f=document.activeElement?.id;$('#mls').innerHTML=lh=h;if(f?.startsWith('ml-'))document.getElementById(f)?.focus({preventScroll:true})}
 const x=PL.find(x=>x.id==cur),E=$('#med');
 if(!x){E.dataset.id='';E.innerHTML='<p>まだ記録はありません。チャットで話して「ページに書いて」と伝えるか、テーマを選んで自分で書き始めます。</p>';return}
 const f=fm(x),A=all(x),key=x.id+'|'+(x.theme??'');
 if(E.dataset.id!=key){E.dataset.id=key;sure='';E.innerHTML=`<div class="it"><label for="mt">題</label><input id="mt" data-mf="title" placeholder="テーマを数語で"></div><div class="g2">${A.map((k,i)=>`<div class="it"><label for="mi${i}">${k}</label><textarea id="mi${i}" data-mf="${i}" placeholder="まだ書いていません"></textarea><div class="seg sc" role="group" aria-label="${k}の公開範囲">${SC.slice(0,f.max+1).map((l,v)=>`<button id="mi${i}s${v}" data-ms="${i}-${v}">${l}</button>`).join('')}</div></div>`).join('')}</div><div class="bulk"><h3>${f.max<2?'1on1の相手に渡す':'1on1の相手やチームに渡す'}</h3><p>選んだ人だけが、「みんなの記録」の画面で読めます。${f.max<2?'「1on1の相手」を選んだ項目だけが見えます。気持ちの話は、チームや会社には見せられません。':'相手には「1on1の相手」から広い範囲の項目、チームの人には「チーム」から広い範囲の項目が見えます。'}</p><div class="g2">${[['p','1on1の相手（1人）'],['t','チームの人']].slice(0,f.max<2?1:2).map(([g,l])=>`<div class="it" style="border:0"><label for="mq${g}">${l}</label><div id="mh${g}" class="bs" style="margin:0 0 8px"></div><div id="mr${g}" class="bs" aria-live="polite" style="margin:0 0 8px"></div><input id="mq${g}" data-mq="${g}" placeholder="名前を入力して探す" autocomplete="off"></div>`).join('')}</div><p id="mgt"></p><div class="bs"><button id="mgo" class="sm"></button><button id="mgw" class="sm">渡すのをやめる</button></div><p class="m" style="margin-top:14px">Claudeを使っていない人には、文章で渡せます。</p><div class="bs"><button id="mc1" class="sm" data-mc="1">相手に渡す文章をコピー</button>${f.max<2?'':'<button id="mc2" class="sm" data-mc="2">チームに渡す文章をコピー</button>'}</div></div><div class="bulk" id="mpub"><h3>会社に公開する</h3><p id="mpt"></p><div class="bs"><button id="mpb" class="sm"></button><button id="mpw" class="sm">公開を取り下げる</button></div></div><button id="mdl" class="sm"></button>`}
 const set=(el,v)=>{if(el!==document.activeElement&&el.value!==v)el.value=v},p=pend[x.id];
 if(p?.title==null)set($('#mt'),String(x.title||''));
 A.forEach((_,i)=>{const y=it(x,i);if(p?.items?.[i]?.t==null)set($('#mi'+i),y.t);SC.slice(0,f.max+1).forEach((_,v)=>$(`#mi${i}s${v}`).setAttribute('aria-pressed',y.v==v))});
 const now=pubOf(x),was=mineShared()[x.id],n=now.items.length,same=was&&JSON.stringify([was.title,was.items.map(y=>[y.k,y.t])])==JSON.stringify([now.title,now.items.map(y=>[y.k,y.t])]);
 $('#mpub').hidden=f.max<3&&!was;
 $('#mpt').textContent=was?(f.max<3?'このテーマの記録は、会社には公開できません。前に公開した分が残っているので、取り下げてください。':same?`${was.items.length}項目と題を、このページを開ける会社の人に公開しています。`:'公開している内容と、いまの内容が違います。更新するまで、前の内容が見えています。'):n?`「会社」を選んだ${n}項目と題が、自分の名前つきで、このページを開ける会社の人に見えるようになります。`:'「会社」を選んだ項目があると、公開できます。';
 $('#mpb').hidden=!n||!!same;$('#mpb').textContent=was?'公開した内容を更新する':'会社に公開する';$('#mpw').hidden=!was;
 const o=sent(x),w=want(x),eq=flat(o)==flat(w);for(const g of f.max<2?'p':'pt'){const h=ids(x.to?.[g]).map(id=>`<button class="sm" data-mx="${g}|${esc(id)}" aria-label="${esc(nm(id))}を外す">${esc(nm(id))} ×</button>`).join('')||'<span class="m">まだ選んでいません</span>',e=$('#mh'+g);if(e.dataset.h!=h){e.dataset.h=h;e.innerHTML=h}}
 $('#mgt').textContent=!(tos(x,'p').length+tos(x,'t').length)?'渡す人を選んでください。':o.list.length?(eq?`${o.list.map(y=>`${nm(y.id)}さんに${y.items.length}項目`).join('、')}と題を渡しています。`:'渡した内容と、いまの内容が違います。更新するまで、前の内容が見えています。'):w.list.length?`${w.list.map(y=>`${nm(y.id)}さんに${y.items.length}項目`).join('、')}と題が見えるようになります。`:'この人たちに見せる項目が、まだありません。上の項目で範囲を選んでください。';
 $('#mgo').hidden=!w.list.length||eq;$('#mgo').textContent=o.list.length?'渡した内容を更新する':'この人たちに渡す';$('#mgw').hidden=!o.list.length;who([...tos(x,'p'),...tos(x,'t')]);
 $('#mdl').textContent=sure==x.id?'本当に消す（元に戻せません）':'この記録を消す'}
function drawShared(){const R=SH.flatMap(d=>Object.entries(d.plans).map(([,p])=>({u:d.id,...p}))).filter(p=>Array.isArray(p.items)&&p.items.length).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
 const h=R.length?R.map(card).join(''):'<p>まだ公開された記録はありません。「自分の記録」で「会社」を選んだ項目を公開すると、ここに並びます。</p>';
 if(h!=sh)$('#shl').innerHTML=sh=h}
async function start(){if(started)return;started=1;say('記録を読み込んでいます。');[db,uu]=await Promise.all([use('db'),use('user')]);me=uu?await uu.id():null;
 if(!db){say('この画面では記録を使えません。Claudeにサインインして、ページを開き直してください。');$('#shl').textContent='この画面では記録を読めません。';return}
 const slow=setTimeout(()=>say('まだ記録につながりません。つながると、ここに出ます。'),1e4),dead=()=>{clearTimeout(slow);say('記録とのつながりが切れました。ページを開き直してください。')};
 if(me)db.collection('data/users/'+me).onSnapshot(s=>{if(!s.metadata.fromCache){clearTimeout(slow);if(!PL||/読み込んで|つながりません/.test($('#mst').textContent))say('')}
  const old=new Set(PL?.map(x=>x.id)),first=!PL;PL=s.docs.map(d=>({...structuredClone(d.data()),id:d.id})).filter(x=>x.items&&typeof x.items=='object').sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))||b.id.localeCompare(a.id));
  const fresh=PL.find(x=>!old.has(x.id));if(!first&&fresh&&!$('#med').contains(document.activeElement))cur=fresh.id;drawMine()},dead);
 else{clearTimeout(slow);say('自分の記録は、会社のClaudeアカウントで開いたときに使えます。')}
 if(me)myKey().then(drawTo,()=>{});
 db.collection('to').onSnapshot(s=>{TO=s.docs.map(d=>({id:d.id,plans:d.data()?.plans})).filter(d=>d.plans&&typeof d.plans=='object');drawTo()},()=>{});
 db.collection('shared').onSnapshot(async s=>{SH=s.docs.map(d=>({id:d.id,plans:d.data()?.plans})).filter(d=>d.plans&&typeof d.plans=='object');drawShared();drawMine();who(SH.map(d=>d.id))},()=>{if(!sh)$('#shl').textContent='公開された記録を読めませんでした。'})}
document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;const D=b.dataset,x=PL?.find(x=>x.id==cur);
 if(b.id=='mcp')cp(chat(),'コピーしました。横のチャットに貼って送ってください。');
 else if(D.mn){await add(blank(D.mn));drawMine();$('#mt')?.focus()}
 else if(D.mp){flush();cur=D.mp;drawMine()}
 else if(D.ms&&x){const [i,v]=D.ms.split('-').map(Number);if(v>fm(x).max)return;const o=it(x,i),k0=all(x)[i],was=mineShared()[x.id];x.items[i]={t:$('#mi'+i).value,v};put(x.id,i,'v',v);if(o.v==3&&v<3&&was)share(p=>{const y=p[x.id];if(!y)return;y.items=y.items.filter(z=>z.k!=k0);if(!y.items.length)delete p[x.id]},'この項目の公開を取り下げました。');trim(x,(id,k)=>k!=k0||v>=lv(x,id),'この項目は、見えなくなりました。');drawMine()}
 else if(D.mk&&x){const [g,id]=D.mk.split('|');names[id]=b.textContent;$('#mr'+g).textContent='';$('#mq'+g).value='';setTo(x,g,g=='p'?[id]:[...new Set([...ids(x.to?.t),id])]);const k=await db.doc('keys/'+id).get().catch(()=>null);if(k&&!k.exists)say(`${nm(id)}さんは、このページの「自分の記録」をまだ開いていません。一度開いてもらうと、渡せるようになります。`)}
 else if(D.mx&&x){const [g,id]=D.mx.split('|');setTo(x,g,ids(x.to?.[g]).filter(y=>y!=id))}
 else if(b.id=='mgo'&&x){if(!sub){say('この画面では渡せません。文章をコピーして渡してください。');return}await flush();const y=PL.find(z=>z.id==x.id)||x;post(x.id,want(y),'渡しました。')}
 else if(b.id=='mgw'&&x)post(x.id,{title:'',date:'',list:[]},'渡すのをやめました。')
 else if(D.mc&&x){await flush();if(+D.mc>fm(x).max)return;const L=all(x).map((k,i)=>({k,...it(x,i),t:$('#mi'+i).value})).filter(y=>y.v>=+D.mc&&y.t.trim());L.length?cp(`# ${fm(x).name=='ミッション'?'計画':'記録'}：${$('#mt').value}\n\n`+L.map(y=>`## ${y.k}\n${y.t}`).join('\n\n')+'\n',`コピーしました。${L.length}項目が入っています。`):say('この範囲を選んだ項目が、まだありません。')}
 else if(b.id=='mpb'&&x){await flush();const y=PL.find(z=>z.id==x.id)||x,n=pubOf(y);if(n.items.length)share(p=>{p[x.id]=n},'会社に公開しました。')}
 else if(b.id=='mpw'&&x)share(p=>{delete p[x.id]},'公開を取り下げました。');
 else if(b.id=='mdl'&&x){if(sure!=x.id){sure=x.id;drawMine();return}sure='';delete pend[x.id];const id=x.id,go=()=>q=q.then(()=>own(id).delete()).then(()=>say('消しました。'),fail);if(mineShared()[id]&&!await share(p=>{delete p[id]},'公開を取り下げました。'))return;if(sent(x).list.length&&!await post(id,{title:'',date:'',list:[]},'渡すのをやめました。'))return;go()}
 else if(b.id=='mim'){const o=readPlan($('#mpa').value);if(o.n<2){say(NOPE);return}const d=blank(o.f.name),t=$('#mpa').value.match(/(?:計画|記録)[：:]\s*(.+)/);d.title=t?t[1].trim():'';[...o.d,...(o.e||[])].forEach((y,i)=>d.items[i]=y);if(await add(d)){$('#mpa').value='';if(o.over)say(`取り込みました。${o.over}項目は、このテーマで見せられる範囲より広かったので、自分だけにしました。`)}drawMine()}
 else if(b.id=='keep'){const s=self.R.state();b.disabled=true;await start();const d=blank(s.theme);d.title=s.title;[...s.d,...(s.e||[])].forEach((y,i)=>d.items[i]={t:y.t,v:y.v});if(s.kid)d.id=s.kid;const id=await add(d);if(id){self.R.kept(id);location.hash='mine'}else{b.textContent=$('#mst').textContent}}});
document.addEventListener('input',e=>{const k=e.target.dataset?.mf;if(k==null||!cur)return;const x=PL.find(x=>x.id==cur),v=e.target.value;if(k=='title')x.title=v;else x.items[k]={...it(x,k),t:v};put(cur,k,'t',v)});
// Candidates sit above the box, so a phone keyboard never covers them.
async function find(E){const g=E.dataset?.mq;if(!g)return;const t=E.value.trim(),M=$('#mr'+g),note=n=>`<span class="m">${n}</span>`;if(t)M.innerHTML=note('探しています。');
 const L=(await uu?.search?.(t)||[]).filter(p=>p.id!=me&&!p.guest);if(!M.isConnected||E.value.trim()!=t)return;
 M.innerHTML=L.map(p=>`<button class="sm" data-mk="${g}|${esc(p.id)}">${esc(p.name)}</button>`).join('')+(t?L.length?'':note('見つかりませんでした。Claudeでの表示名はローマ字のこともあります。ローマ字の名前か、会社のメールアドレスでも試してください。'):note('名前を入力すると、ここに候補が出ます。'))}
for(const n of ['input','focusin'])document.addEventListener(n,e=>find(e.target));
document.addEventListener('focusout',e=>{if(e.target.dataset?.mf!=null)setTimeout(drawMine)});
addEventListener('pagehide',flush);
self.recs=start;if(['#mine','#shared'].includes(location.hash))start();
}
