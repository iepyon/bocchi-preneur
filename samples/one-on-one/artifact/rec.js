// 自分の記録（本人だけ）と、渡した記録、会社に公開した記録。画面の部品は app.js から受け取る。
{
const P=self.PROMPTS,{$,esc,ic,SC,use,snack,copy,scope,setScope,seg,sheet}=self.UI;
// Which items a record has, and how widely they may be shown, comes from its theme. Records kept before themes were
// stored have none: they keep their 12 items and every scope they had.
const fm=x=>P.formOf(x.theme),all=x=>{const f=fm(x);return[...f.ks,...f.ek]};
const LINK=P.LINK;
let db,uu,me,cn,sb,gotShared,PL=null,SH=[],cur=null,pend={},tm,q=Promise.resolve(),started,mer=null,see=1,names={},lh='',sh='',priv,TO=[],turn=0,mineOk=0,toOk=0,shOk=0,ro=0,busy='',go=null,del=null,seeOut=null;const pulling=new Set();
const today=()=>{const d=new Date(),p=n=>String(n).padStart(2,'0');return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}`};
const say=(t,ms)=>snack(t,ms),load=t=>{$('#mst').textContent=t};
// every read of an item goes through here, so a scope past the theme's limit is private everywhere: on screen, when handing over, when publishing
// A record that Claude wrote from the chat has no scope of its own until its owner has seen it here: whatever v it came with counts as 0
const anew=x=>x.from=='chat'&&!x.ok;
const it=(x,i)=>{const y=x.items?.[i]||{},v=anew(x)||typeof y.v=='object'?0:+y.v;return{t:typeof y.t=='string'?y.t:'',v:[1,2,3].includes(v)&&v<=fm(x).max?v:0}};
const own=id=>db.doc(`data/users/${me}/${id}`),ring=()=>db.doc(`data/users/${me}/ring/own/key`);
const newId=()=>'p'+Date.now().toString(36);
const pubOf=x=>({title:String(x.title||''),date:String(x.date||''),items:all(x).map((k,i)=>({k,...it(x,i)})).filter(y=>y.v==3&&y.t.trim()).map(y=>({k:y.k,t:y.t}))});
const mineShared=()=>SH.find(d=>d.id==me)?.plans||{},mineTo=id=>{const a=TO.find(d=>d.id==me)?.plans?.[id];return Array.isArray(a)?a.length:0};
// what other people stored is checked here before it is used: strings only, and never a claim about who wrote it
const str=v=>typeof v=='string'?v:'',obj=v=>v&&typeof v=='object'&&!Array.isArray(v);
const clean=p=>{if(!obj(p)||!Array.isArray(p.items))return null;const items=p.items.filter(y=>obj(y)&&typeof y.k=='string'&&str(y.t).trim()).slice(0,20).map(y=>({k:y.k,t:y.t}));return items.length?{title:str(p.title),date:str(p.date),items}:null};
// a copy saved on this device can be older than what is stored, so nothing is decided from one
const rd=async p=>{const s=await db.doc(p).get();if(s.metadata?.fromCache)throw{code:'unavailable'};return s.data()};
// One plan of this person's published or handed documents (null takes it away). Only that plan is written, so another
// device saving a different plan at the same moment can't bring a withdrawn one back.
const putPlan=async(col,id,v)=>{const p=col+'/'+me,d=await rd(p);if(v==null&&d?.plans?.[id]==null)return false;await(d?db.doc(p).update({plans:{[id]:v}}):db.doc(p).set({plans:{[id]:v}}));return true};
const put=(id,k,f,v)=>{const p=pend[id]||={};if(k=='title')p.title=v;else((p.items||={})[k]||={})[f]=v;clearTimeout(tm);tm=setTimeout(flush,600)};
const back=(id,w)=>{const p=pend[id]||={};if(w.title!=null)p.title??=w.title;for(const i in w.items||{})(p.items||={})[i]={...w.items[i],...p.items[i]}};
const fly=new Set(),over=x=>{for(const w of[...fly,pend]){const p=w[x.id];if(!p)continue;if(p.title!=null)x.title=p.title;for(const i in p.items||{})x.items[i]={...x.items[i],...p.items[i]}}return x};
// resolves to false when something was not saved. A passing trouble keeps the edits for the next try, so a scope that was narrowed is not lost
function flush(){clearTimeout(tm);const w=pend;let bad=0;pend={};fly.add(w);for(const id in w)q=q.then(()=>own(id).update(w[id])).then(()=>{},e=>{bad=1;if(['unavailable','resource_exhausted'].includes(e?.code))back(id,w[id]);fail(e)});q=q.then(()=>{fly.delete(w)});return q.then(()=>!bad)}
const fail=e=>say(e?.code=='invalid_argument'?'保存できませんでした。このページに書き込む権限がないようです。ページの持ち主に、共有の設定を確かめてください。':'保存できませんでした。少し待ってから、もう一度試してください。');
const run=f=>q=q.then(f).then(()=>true,e=>{fail(e);return false});
const share=(id,v,ok)=>run(async()=>{await putPlan('shared',id,v);say(ok)});
// Items handed to chosen people. The rules can't name a reader, so each copy is encrypted to that person's
// own key: private half in data/users/<id>/ring/own/key (not beside the records, so that Claude in the
// chat can list the records without reading it), public half in keys/<id>, copies in to/<sender>.
const sub=self.crypto?.subtle,EC={name:'ECDH',namedCurve:'P-256'},AES={name:'AES-GCM',length:256};
const b64=b=>{let t='';for(const c of new Uint8Array(b))t+=String.fromCharCode(c);return btoa(t)},un=t=>Uint8Array.from(atob(t),c=>c.charCodeAt(0));
const pubKey=j=>sub.importKey('jwk',{kty:'EC',crv:'P-256',x:j.x,y:j.y},EC,false,[]);
async function myKey(){if(!sub)return;const s=await ring().get();if(s.metadata?.fromCache)return;let k=s.data()?.k;if(!k){k=await sub.exportKey('jwk',(await sub.generateKey(EC,true,['deriveKey'])).privateKey);await ring().set({k})}
 const p=await db.doc('keys/'+me).get();if(p.data()?.x!=k.x)await db.doc('keys/'+me).set({x:k.x,y:k.y});priv=await sub.importKey('jwk',{kty:'EC',crv:'P-256',x:k.x,y:k.y,d:k.d},EC,false,['deriveKey'])}
// everyone who can open the page can see how long a sealed copy is, so spaces round it up to a multiple of 1 KB
const pad=t=>{const a=new TextEncoder().encode(t),b=new Uint8Array(Math.ceil(a.length/1024)*1024).fill(32);b.set(a);return b};
async function seal(j,o){const e=await sub.generateKey(EC,true,['deriveKey']),K=await sub.deriveKey({name:'ECDH',public:await pubKey(j)},e.privateKey,AES,false,['encrypt']),iv=crypto.getRandomValues(new Uint8Array(12)),p=await sub.exportKey('jwk',e.publicKey);return{x:p.x,y:p.y,iv:b64(iv),c:b64(await sub.encrypt({name:'AES-GCM',iv},K,pad(JSON.stringify(o))))}}
const seen=new Map();
async function open(v){if(!priv||typeof v?.c!='string')return null;const sk=JSON.stringify([v.x,v.y,v.iv,v.c]);if(seen.has(sk))return seen.get(sk);let o=null;try{const K=await sub.deriveKey({name:'ECDH',public:await pubKey(v)},priv,AES,false,['decrypt']);o=JSON.parse(new TextDecoder().decode(await sub.decrypt({name:'AES-GCM',iv:un(v.iv)},K,un(v.c))))}catch{}seen.set(sk,o);return o}
const ids=a=>Array.isArray(a)?a.filter(i=>typeof i=='string'):[],sent=x=>Array.isArray(x.sent?.list)?x.sent:{title:'',date:'',list:[],half:x.sent?.half};
const tos=(x,g)=>g=='t'&&fm(x).max<2?[]:ids(x.to?.[g]);
const lv=(x,id)=>tos(x,'p').includes(id)?1:tos(x,'t').includes(id)?2:9;
const want=x=>({title:String(x.title||''),date:String(x.date||''),list:[...new Set([...tos(x,'p'),...tos(x,'t')])].map(id=>({id,items:all(x).map((k,i)=>({k,...it(x,i)})).filter(y=>y.v>=lv(x,id)&&y.t.trim()).map(y=>({k:y.k,t:y.t}))})).filter(y=>y.items.length)});
const flat=w=>JSON.stringify([w.title,w.list.map(y=>[y.id,y.items.map(z=>[z.k,z.t])])]);
// The record says first that a hand-over is under way (half), then the copies are written, then what was handed. If it
// stops in between, the record never looks private while someone can read it.
async function send(id,w,ok,less){busy=id;try{const no=[],env=[],list=[];for(const y of w.list){let j;try{j=await rd('keys/'+y.id)}catch(e){if(!less)throw e}if(!j?.x){no.push(y.id);continue}let c;try{c=await seal(j,{from:me,title:w.title,date:w.date,items:y.items})}catch{no.push(y.id);continue}env.push(c);list.push(y)}
 await own(id).update({sent:{half:1}});await putPlan('to',id,env.length?env:null);await own(id).update({sent:{title:w.title,date:w.date,list,half:0}});
 say(no.length?`${no.map(nm).join('、')}さんには渡せませんでした。このページの「自分の記録」を、開き直してもらってください。`:ok)}finally{busy='';setTimeout(drawMine)}}
const post=(id,w,ok)=>run(()=>send(id,w,ok));
const nm=id=>names[id]||'名前の分からない人';
async function who(a){const m=a.filter(i=>!(i in names));if(!m.length)return;m.forEach(i=>names[i]='');const ps=await uu?.profiles?.(m);for(const i in ps||{})names[i]=ps[i]?.name||'';drawMine();drawShared();drawTo()}
// Takes back whatever this record's scopes and chosen people no longer allow. Looks at what is stored when its turn
// comes, so a hand-over or a publish that was still on its way is caught too.
const pull=x=>run(async()=>{const A=all(x),lvl=k=>{const i=A.indexOf(k);return i<0?0:it(x,i).v},p=(await rd('shared/'+me))?.plans?.[x.id];let a=0;
 if(Array.isArray(p?.items)){const items=p.items.filter(z=>lvl(z?.k)==3);if(items.length<p.items.length){await putPlan('shared',x.id,items.length?{...p,items}:null);a=1}}
 const d=await rd(`data/users/${me}/${x.id}`);if(d){const o=sent(d),w={...o,list:o.list.map(y=>({id:y.id,items:y.items.filter(z=>lvl(z.k)>=lv(x,y.id))})).filter(y=>y.items.length)};if(flat(w)!=flat(o)){await send(x.id,w,(a?'会社への公開を取り下げました。':'')+'選ばなくなった分は、渡した相手にも、もう見えません。',1);return}}
 if(a)say('この項目の公開を取り下げました。')});
// 狭めたはずの項目が、まだ外に出ているか。通信が切れたときや、チャットから範囲を変えたときに起きる。見つけたら取り下げ、だめなら少し待って繰り返す
const loose=x=>{const A=all(x),lvl=k=>{const i=A.indexOf(k);return i<0?0:it(x,i).v};return(mineShared()[x.id]?.items||[]).some(z=>lvl(z.k)<3)||(mineTo(x.id)>0&&sent(x).list.some(y=>y.items.some(z=>lvl(z.k)<lv(x,y.id))))};
function sweep(){if(!mineOk||shOk<1||toOk<1||busy)return;for(const x of PL)if(loose(x)&&!pulling.has(x.id)){pulling.add(x.id);pull(x).then(ok=>setTimeout(()=>{pulling.delete(x.id);if(PL.some(y=>y.id==x.id&&loose(y)))sweep()},ok?1500:2e4))}}
function setTo(x,g,a){if(g=='t'&&fm(x).max<2)return;const to={p:ids(x.to?.p),t:ids(x.to?.t),[g]:a};x.to=to;run(()=>own(x.id).update({to}));pull(x);drawMine()}
async function drawTo(){const t=++turn,R=[];for(const d of TO)if(d.id!=me)for(const [pid,a] of Object.entries(d.plans))for(const v of Array.isArray(a)?a:[]){const o=await open(v),c=o?.from===d.id&&clean(o);if(c)R.push({...c,u:d.id})}if(t!=turn)return;
 $('#rcv').innerHTML=R.length?R.sort((a,b)=>String(b.date).localeCompare(String(a.date))).map(card).join(''):`<p>${ro?RO:priv?'まだ、渡された記録はありません。':'この画面では、渡された記録を読めません。'}</p>`;who(R.map(p=>p.u))}
const RO='見るだけの権限で開いているので、記録を残すことも、みんなの記録を読むこともできません。ページの持ち主に、共有の設定を確かめてください。';
const card=p=>`<article class="card"><div class="who"><span class="av">${esc((names[p.u]||'？').trim().slice(0,1))}</span><b style="font-weight:500">${esc(names[p.u]||'会社の人')}</b><span class="m">${esc(p.date||'')}</span></div><div class="sheet">${sheet(p.title||'名前のない記録',p.items)}</div></article>`;
async function add(d){if(!db||!me){say('この画面では記録を使えません。');return null}const id=d.id||newId();delete d.id;const was=PL?.find(y=>y.id==id);if(was?.to)d.to=was.to;if(was?.sent)d.sent=was.sent;try{await own(id).set(d);cur=id;fresh.add(id);say('自分の記録に残しました。');return id}catch(e){fail(e);return null}}
const fresh=new Set();
const blank=theme=>({theme,title:'',date:today(),items:Object.fromEntries(all({theme}).map((_,i)=>[i,{t:'',v:0}]))});
// Reads a plan or record written in the chat. The headings tell which theme's form it is (or f, when it goes into a
// record that exists); scope lines set who may see an item. When in doubt an item stays private: a scope past the
// form's limit, two scopes, an unknown heading inside it, or a bare line that only looks like a heading.
const readPlan=(x,f)=>{const L=x.split('\n').map(l=>{const h=l.replace(/^[#*\s・-]+/,'').replace(/[*：:\s]+$/,'').trim();return{l,h:h=='やること'?'やりたいこと':h}}),F=Object.keys(P.THEMES).map(P.formOf),hits=f=>new Set(L.map(y=>y.h).filter(h=>f.ks.includes(h)||f.ek.includes(h))).size,o={};f||=F.reduce((a,b)=>hits(b)>hits(a)?b:a);const A=[...f.ks,...f.ek],hash=l=>/^[\s>]*#{1,6}/.test(l),H=L.some(y=>hash(y.l)&&A.includes(y.h));let k='',over=0;
 for(const{l,h}of L){if(A.includes(h)){k=h;o[k]??={t:'',v:null,c:0,s:0};o[k].c++;if(H&&!hash(l))o[k].v=0;continue}if(!k)continue;if(/^\s*`{3}/.test(l)){k='';continue}const m=l.match(/^[\s*_>・-]*公開範囲[\s*_]*[:：][\s*_]*(.+)/);if(m){let i=Math.max(0,SC.indexOf(m[1].replace(/[*_\s]/g,'')));o[k].s++;if(i>f.max){i=0;over++}o[k].v=o[k].v==null?i:Math.min(o[k].v,i);continue}if(hash(l)||/^\s*(\*\*|__).+\1[\s:：]*$/.test(l)||/公開範囲|^[\s（(【*]*自分だけ[\s）)】*。]*$/.test(l)||F.some(g=>g.ks.includes(h)||g.ek.includes(h)))o[k].v=0;o[k].t+=(o[k].t?'\n':'')+l}
 for(const y of Object.values(o))if(y.c>1&&y.s<y.c)y.v=0;
 const title=(x.match(/^[ \t　]*#[ \t　]*(?:計画|記録)[：:][ \t　]*(\S.*)$/m)?.[1]||'').trim();
 return{n:Object.keys(o).length,f,over,title,items:A.map(k=>{const y=o[k]||{t:'',v:0},t=y.t.trim();return{t:/^[（(]?会話に(は)?出てきませんでした。?[）)]?$/.test(t)?'':t,v:y.v||0}})}};
// 貼った文章を受け取る。id があれば、その記録の変わるところを確かめてから残す。なければ新しい記録にする
async function take(text,id){const no='項目が見つかりませんでした。「決めたこと」「感じたこと」などの見出しごと貼ってください。';
 if(!text.trim())return{note:'Claudeが書いた文章を、ここに貼ってください。'};await start();if(!db||!me)return{note:'この画面では記録を使えません。Claudeにサインインして、ページを開き直してください。'};
 if(id){await flush();const d=(await own(id).get().catch(()=>null))?.data();if(!d)return{note:'この記録が見つかりませんでした。「自分の記録」から開き直してください。'};const x={...d,id},o=readPlan(text,fm(x)),A=all(x);if(!o.n)return{note:no};
  const C=o.items.map((y,i)=>({i,t:y.t,o:it(x,i)})).filter(y=>y.t&&y.t!=y.o.t.trim());if(!C.length)return{note:'この記録と変わるところはありませんでした。'};mer={id,C};
  $('#dml').innerHTML=C.map((y,n)=>`<label class="ck"><input type="checkbox" id="dm${n}" checked><b style="font-weight:500">${A[y.i]}</b>${y.o.t.trim()?`<p class="m">いま：${esc(y.o.t)}</p>`:''}<p>${esc(y.t)}</p>${y.o.v?`<p class="m">見せる範囲：${SC[y.o.v]}</p>`:''}</label>`).join('');$('#dmer').showModal();return{note:''}}
 const o=readPlan(text);if(o.n<2)return{note:no};const d=blank(o.f.name);d.title=o.title.replace(/^（.*）$/,'');o.items.forEach((y,i)=>d.items[i]=y);const k=await add(d);if(!k)return{note:'残せませんでした。貼った文章は、そのままここにあります。'};
 location.hash='record';if(o.over)say(`自分の記録に残しました。${o.over}項目は、このテーマで見せられる範囲より広かったので、自分だけにしました。`);return{ok:1,note:''}}
// published or handed copies whose record is gone (deleted from the chat, or on another device). Without this nobody could take them back
const left=()=>{if(!mineOk)return[];const P2=mineShared(),T2=TO.find(d=>d.id==me)?.plans||{};return[...new Set([...Object.keys(P2),...Object.keys(T2).filter(mineTo)])].filter(id=>!PL.some(x=>x.id==id)&&!fresh.has(id)).map(id=>({id,title:P2[id]?.title,where:[P2[id]&&'会社に公開',mineTo(id)&&mineTo(id)+'人に渡した分'].filter(Boolean).join('、')}))};
// the mark at the top says 自分だけ only while nothing of what is on screen is out
function badge(){const X=['#record','#after'].includes(location.hash)?(PL||[]).filter(x=>x.id==cur):PL||[],n=X.length==1?sent(X[0]).list.length||mineTo(X[0].id):0,p=X.some(x=>mineShared()[x.id]),any=p||X.some(x=>sent(x).list.length||sent(x).half||mineTo(x.id)),b=$('#priv'),one=location.hash!='#mine',un=!any&&(shOk<0||toOk<0?'見え方を確かめられません':shOk<1||toOk<1?'確かめています':'');
 const [i,t]=un?['eye',un]:!any?['lock','自分だけ']:p?['domain',one?'会社に公開中':'公開中の記録あり']:['person',one?(n?n+'人に渡しています':'渡す途中'):'渡した記録あり'];if(b.dataset.t!=t){b.dataset.t=t;b.innerHTML=ic(i)+t}}
function drawMine(){if(!PL)return;if(cur&&!PL.some(x=>x.id==cur)&&!pend[cur]&&!fresh.has(cur)){cur=null;if(location.hash=='#record')location.hash='mine'}
 const wide=self.matchMedia?.('(min-width:840px)').matches;if(!cur&&wide)cur=PL[0]?.id||null;
 const h=(PL.length?PL.map(x=>{const n=sent(x).list.length||mineTo(x.id);return `<button class="li" id="ml-${esc(x.id)}" data-mp="${esc(x.id)}" aria-pressed="${x.id==cur}"><span class="av">${ic({ミッション:'flag',仕事への気持ち:'heart',自由に話す:'forum'}[fm(x).name])}</span><b>${esc(x.title||'名前のない記録')}</b><span class="m">${esc([x.date,x.theme&&fm(x).name!=x.title&&fm(x).name,n&&n+'人に渡しています',mineShared()[x.id]&&'会社に公開中'].filter(Boolean).join('、'))}</span></button>`}).join(''):'<div class="card"><h3>まだ記録はありません</h3><p>Claudeと話して「残して」と言うと、ここに並びます。</p><a class="btn fill" href="#talk" style="justify-self:start">話すテーマを選ぶ</a></div>')+left().map(y=>`<div class="card out"><h3>消した記録が、まだ見えています</h3><p>${esc(y.title||'名前のない記録')}（${y.where}）</p><button class="btn tone" id="or-${esc(y.id)}" data-or="${esc(y.id)}" style="justify-self:start">見えなくする</button></div>`).join('');badge();sweep();
 if(h!=lh){const f=document.activeElement?.id;$('#mls').innerHTML=lh=h;if(f?.startsWith('ml-'))document.getElementById(f)?.focus({preventScroll:true})}
 const x=PL.find(x=>x.id==cur),E=$('#med');
 if(!x){E.dataset.id='';E.innerHTML='';return}
 const f=fm(x),A=all(x),key=x.id+'|'+(x.theme??''),n0=f.ks.length;
 if(E.dataset.id!=key){E.dataset.id=key;const field=(k,i)=>`<div class="f"><label for="mi${i}">${k}</label><textarea id="mi${i}" data-mf="${i}" placeholder="まだ書いていません"></textarea>${scope('ms'+i,`data-ms="${i}"`,it(x,i).v,f.max,k)}</div>`;
  E.innerHTML=`<div class="card" id="mnew" style="background:var(--tertiary-c);color:var(--on-tertiary-c)" hidden><h3 class="row">${ic('lock')}いまは、自分だけに見えます</h3><p>チャットで「残して」と言った分が届きました。どの項目も、1on1の相手や会社の人には見えていません。見せたいところがあれば、下で項目ごとに選べます。</p><div class="row"><button class="btn fill" id="mok">このまま残す</button><button class="btn text" id="mno">やっぱり消す</button></div></div>
<div class="card" style="background:var(--primary-c);color:var(--on-primary-c)"><h3>1on1が終わったら</h3><p>この記録の続きをClaudeと話して、書き足します。</p><button class="btn fill" id="mgn" style="justify-self:start">${ic('chat')}続きを話す</button></div>
<div class="f"><label for="mt">題</label><input id="mt" data-mf="title" placeholder="テーマを数語で"></div><p class="m">書いた分は、そのまま保存されます。${f.max<2?'見せるなら、1on1の相手までです。自分だけに置いておいても大丈夫です。':'項目ごとに、見せる範囲を選べます。'}範囲を選んだだけでは、まだ誰にも見えません。題と日付は、渡した相手にも${f.max<3?'':'、公開した先にも'}見えます。</p>
<div class="g2">${f.ks.map(field).join('')}</div><h2 style="margin-top:16px">1on1のあと</h2><div class="g2">${f.ek.map((k,i)=>field(k,i+n0)).join('')}</div>
<div class="card" style="margin-top:16px"><h2>${f.max<2?'1on1の相手に渡す':'1on1の相手やチームに渡す'}</h2><p>選んだ人だけが、「みんなの記録」の画面で読めます。${f.max<2?'「1on1の相手」を選んだ項目だけが見えます。気持ちの話は、チームや会社には見せられません。':'相手には「1on1の相手」から広い範囲の項目、チームの人には「チーム」から広い範囲の項目が見えます。'}</p><div class="g2">${[['p','1on1の相手（1人）'],['t','チームの人']].slice(0,f.max<2?1:2).map(([g,l])=>`<div class="f"><label for="mq${g}">${l}</label><div id="mh${g}" class="row"></div><div id="mr${g}" class="row" aria-live="polite"></div><input id="mq${g}" data-mq="${g}" placeholder="名前を入力して探す" autocomplete="off"></div>`).join('')}</div><p id="mgt"></p><div class="row"><button class="btn line" id="mvw">${ic('eye')}見え方を確かめる</button><button class="btn fill" id="mgo"></button><button class="btn text" id="mgw">渡すのをやめる</button></div><p class="m">Claudeを使っていない人には、「見え方を確かめる」から文章をコピーして送れます。</p></div>
<div class="card" id="mpub"><h2>会社に公開する</h2><p id="mpt"></p><div class="row"><button class="btn tone" id="mpb"></button><button class="btn text" id="mpw">公開を取り下げる</button></div></div>
<button class="btn text err" id="mdl" style="justify-self:start">${ic('del')}この記録を消す</button>`}
 const set=(el,v)=>{if(el!==document.activeElement&&el.value!==v)el.value=v},p=pend[x.id];
 if(p?.title==null)set($('#mt'),String(x.title||''));
 A.forEach((_,i)=>{const y=it(x,i);if(p?.items?.[i]?.t==null)set($('#mi'+i),y.t);setScope($('#ms'+i),y.v)});
 $('#mnew').hidden=!anew(x);
 const now=pubOf(x),was=mineShared()[x.id],n=now.items.length,same=was&&JSON.stringify([was.title,was.items.map(y=>[y.k,y.t])])==JSON.stringify([now.title,now.items.map(y=>[y.k,y.t])]);
 $('#mpub').hidden=f.max<3&&!was;
 $('#mpt').textContent=shOk<0?'いま公開しているかどうかを読めませんでした。ページを開き直してください。':was?(f.max<3?'このテーマの記録は、会社には公開できません。前に公開した分が残っているので、取り下げてください。':same?`${was.items.length}項目と題を、このページを開ける会社の人に公開しています。`:'公開している内容と、いまの内容が違います。更新するまで、前の内容が見えています。'):n?`「会社」を選んだ${n}項目と題が、自分の名前つきで、このページを開ける会社の人に見えるようになります。同僚がClaudeと話すとき、材料として入ることもあります。`:'「会社」を選んだ項目があると、公開できます。';
 $('#mpb').hidden=!n||!!same||shOk<0;$('#mpb').textContent=was?'公開した内容を更新する':'会社に公開する';$('#mpw').hidden=!was;
 const o=sent(x),w=want(x),out=mineTo(x.id),half=o.half&&busy!=x.id,odd=toOk>0&&busy!=x.id&&(!o.list.length?out>0:!out),eq=flat(o)==flat(w)&&!half&&!odd;for(const g of f.max<2?'p':'pt'){const h=ids(x.to?.[g]).map(id=>`<button class="chip on" data-mx="${g}|${esc(id)}" aria-label="${esc(nm(id))}を外す">${esc(nm(id))}${ic('close')}</button>`).join('')||'<span class="m">まだ選んでいません</span>',e=$('#mh'+g);if(e.dataset.h!=h){e.dataset.h=h;e.innerHTML=h}}
 const lo=loose(x);$('#mgt').textContent=lo?'見せないことにした項目が、まだ相手に見えています。つながりしだい取り下げます。':half||(odd&&out)?'渡している途中で止まったようです。相手には、もう見えているかもしれません。もう一度渡すか、渡すのをやめるかを選んでください。':!(tos(x,'p').length+tos(x,'t').length)?'渡す人を選んでください。まだ誰にも渡っていません。':o.list.length?(eq?`${o.list.map(y=>`${nm(y.id)}さんに${y.items.length}項目`).join('、')}と題を渡しています。`:odd?'まだ相手に届いていません。もう一度渡してください。':'渡した内容と、いまの内容が違います。更新するまで、前の内容が見えています。'):w.list.length?`まだ渡っていません。渡すと、${w.list.map(y=>`${nm(y.id)}さんに${y.items.length}項目`).join('、')}と題が見えるようになります。`:'この人たちに見せる項目が、まだありません。上の項目で範囲を選んでください。';
 $('#mgo').hidden=!w.list.length||eq;$('#mgo').textContent=o.list.length?'渡した内容を更新する':'この人たちに渡す';$('#mgw').hidden=!o.list.length&&!out&&!half;who([...tos(x,'p'),...tos(x,'t')])}
// 誰の目で見えるか。範囲を選んだ項目だけを並べる
const shown=(x,v)=>all(x).map((k,i)=>({k,...it(x,i)})).filter(y=>y.v>=v&&y.t.trim());
const look=x=>{see=Math.min(see,fm(x).max);$('#dsb').innerHTML=(fm(x).max>1?seg(see,fm(x).max,'data-sv'):`<p class="m">${SC[1]}に見えるもの</p>`)+sheet(x.title||'名前のない記録',shown(x,see))+'<p class="m">書いていない項目と、見せていない項目は、相手には区別がつきません。Claudeとの会話も届きません。</p>';const L=shown(x,see);seeOut={n:L.length,text:`# ${fm(x).name=='ミッション'?'計画':'記録'}${x.title?'：'+x.title:''}\n\n`+L.map(y=>`## ${y.k}\n${y.t}`).join('\n\n')+'\n'};$('#dsc').disabled=!L.length};
function drawShared(){const R=SH.flatMap(d=>Object.values(d.plans).map(p=>({...p,u:d.id}))).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
 const h=R.length?R.map(card).join(''):ro?`<p>${RO}</p>`:'<p>まだ公開された記録はありません。「自分の記録」で「会社」を選んだ項目を公開すると、ここに並びます。</p>';
 if(h!=sh)$('#shl').innerHTML=sh=h}
// one connection for both the records and the demo. The demo only reads what people published to the company.
const conn=()=>cn??=(async()=>{[db,uu]=await Promise.all([use('db'),use('user')]);me=uu?await uu.id():null})();
const shared=()=>sb??=new Promise(ok=>db.collection('shared').onSnapshot(async s=>{shOk=1;SH=s.docs.map(d=>({id:d.id,plans:obj(d.data()?.plans)?Object.fromEntries(Object.entries(d.data().plans).map(([k,p])=>[k,clean(p)]).filter(y=>y[1]).slice(0,50)):{}}));ok();drawShared();drawMine();who(SH.map(d=>d.id))},()=>{shOk=-1;ok();drawMine();if(!sh)$('#shl').textContent='公開された記録を読めませんでした。'}));
const pubs=async()=>{await conn();if(!db)return[];await shared();const K=new Set(Object.keys(P.THEMES).flatMap(n=>{const f=P.formOf(n);return[...f.ks,...f.ek]})),L=SH.filter(d=>d.id!=me).flatMap(d=>Object.values(d.plans).map(x=>({u:d.id,date:x.date,items:x.items.filter(y=>K.has(y.k)).map(y=>({k:y.k,t:y.t.trim().slice(0,200)}))})).filter(x=>x.items.length&&/^\d{4}-\d\d-\d\d$/.test(x.date)&&x.date<=today()).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,3)).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,12);
 const ps=L.length?await Promise.resolve(uu?.profiles?.([...new Set(L.map(x=>x.u))])).catch(()=>null):null;return L.map(x=>({who:ps?.[x.u]?.name?ps[x.u].name+'さん':'会社の人',items:x.items}))};
// The owner has seen the new record: from now on its scopes count, and all of them start at 自分だけ
const accept=x=>{if(!anew(x))return;const up=Object.fromEntries(Object.keys(x.items).map(i=>[i,{v:0}]));for(const i in up)x.items[i]={...x.items[i],v:0};x.ok=1;run(()=>own(x.id).update({ok:1,items:up}))};
// what came from the chat and has not been seen yet, on the first screen
let nh='';const drawNew=()=>{const L=(PL||[]).filter(anew),h=L.length?`<h3>チャットから届いた記録</h3><div class="g3">${L.slice(0,3).map(x=>`<button class="card pick" data-mp="${esc(x.id)}"><span class="av">${ic('lock')}</span><b>${esc(x.title||'名前のない記録')}</b><span class="m">まだ自分だけに見えます。開いて確かめられます</span>${ic('next')}</button>`).join('')}</div>`:'';if(h!=nh)$('#new').innerHTML=nh=h};
const typing=()=>/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.nodeName)||document.querySelector('dialog[open]');
// Own records, live. Started on the first screen, so a record written from the chat shows up while the page is open beside it
let w8;const watch=()=>w8??=(async()=>{await conn();if(!db||!me)return;
 const slow=setTimeout(()=>load('まだ記録につながりません。つながると、ここに出ます。'),1e4),dead=()=>{clearTimeout(slow);load('記録とのつながりが切れました。ページを開き直してください。')};
 db.collection('data/users/'+me).onSnapshot(s=>{if(!s.metadata.fromCache){mineOk=1;clearTimeout(slow);if(!PL||/読み込んで|つながりません/.test($('#mst').textContent))load(ro?RO:'')}
  const old=new Map(PL?.map(x=>[x.id,+x.more||0])),first=!PL;PL=s.docs.map(d=>({...structuredClone(d.data()),id:d.id})).filter(x=>x.items&&typeof x.items=='object').map(over).sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))||b.id.localeCompare(a.id));
  const come=PL.find(x=>!old.has(x.id)&&!fresh.has(x.id)),more=PL.find(x=>old.has(x.id)&&(+x.more||0)>old.get(x.id));PL.forEach(x=>fresh.delete(x.id));
  if(!first&&(come||more)){const c=come?anew(come):1,x=come||more;if(c&&!typing()){cur=x.id;if(location.hash=='#record')$('#med').dataset.id='';location.hash='record'}
   if(c)say(come?'チャットから記録が届きました。いまは、どの項目も自分だけに見えます。':'チャットで話した分を、記録に書き足しました。見せる範囲は変わっていません。',9000);else if(!$('#med').contains(document.activeElement)&&location.hash=='#mine')say('新しい記録が入りました。')}
  drawNew();drawMine()},dead)})();
async function start(){if(started)return;started=1;if(!PL)load('記録を読み込んでいます。');await conn();
 if(!db){load('この画面では記録を使えません。Claudeにサインインして、ページを開き直してください。');$('#shl').textContent='この画面では記録を読めません。';return}
 if(me)watch();
 else{load('自分の記録は、会社のClaudeアカウントで開いたときに使えます。')}
 if(me)myKey().then(drawTo,e=>{if(e?.code=='invalid_argument'){ro=1;load(RO);drawTo();drawShared()}});
 db.collection('to').onSnapshot(s=>{if(!s.metadata.fromCache)toOk=1;TO=s.docs.map(d=>({id:d.id,plans:d.data()?.plans})).filter(d=>obj(d.plans));drawTo();drawMine()},()=>{toOk=-1;drawMine()});
 shared()}
// what is about to go out is read back from the store, shown whole, and sent only as shown
async function latest(id){if(!await flush()){say('書いた分を保存できていないので、いまは渡せません。少し待ってから、もう一度押してください。');return null}try{const d=await rd(`data/users/${me}/${id}`);if(d)return{...d,id};say('この記録が見つかりませんでした。「自分の記録」から開き直してください。')}catch(e){say('いまの内容を読めませんでした。少し待ってから、もう一度押してください。')}return null}
const check=(h,p,k,html,f)=>{go=f;$('#dgt').textContent=h;$('#dgn').textContent=p;$('#dgk').textContent=k;$('#dgb').innerHTML=html;$('#dgo').showModal()};
document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;const D=b.dataset,x=PL?.find(x=>x.id==cur);
 if(b.id=='fab'){$('#apn').textContent='';$('#dadd').showModal()}
 else if(b.id=='apb'){b.disabled=true;const r=await take($('#apa').value);b.disabled=false;$('#apn').textContent=r.note||'';if(r.ok){$('#apa').value='';$('#dadd').close()}}
 else if(D.mn){$('#dadd').close();if(await add(blank(D.mn)))location.hash='record';drawMine();$('#mt')?.focus()}
 else if(D.mp){flush();cur=D.mp;location.hash='record';drawMine()}
 else if(b.id=='dmb'&&mer){const {id,C}=mer,up={},n=C.filter((y,n)=>$('#dm'+n).checked&&(up[y.i]={t:y.t})).length;if(!n){$('#dmer').close();return}b.disabled=true;const ok=await run(()=>own(id).update({items:up}));b.disabled=false;$('#dmer').close();if(ok){mer=null;cur=id;say(`${n}項目を、この記録に残しました。`);location.hash='record'}}
 else if(b.id=='mgn'&&x){await flush();const y=PL.find(z=>z.id==x.id)||x,f=fm(y),L=all(y).map((k,i)=>({k,...it(y,i)})),show=(f.name=='仕事への気持ち'?[]:f.name=='自由に話す'?[1,2]:[5,6]).map(i=>L[i]).filter(z=>z.t.trim());
  self.UI.after({id:y.id,title:String(y.title||''),f,did:!!(f.name=='ミッション'&&L[5].t.trim()),show,plan:L.filter(z=>z.t.trim()).map(z=>z.k+'：'+z.t).join('\n')||'まだ何も書いていない'})}
 else if(b.id=='mvw'&&x){look(x);$('#dsee').showModal()}
 else if(D.sv&&x){see=+D.sv;look(x);$(`[data-sv="${see}"]`).focus()}
 else if(b.id=='dsc'&&seeOut){const o=seeOut;if(await copy(o.text)){$('#dsee').close();say(`コピーしました。題と${o.n}項目が入っています。`)}}
 else if(D.mk&&x){const [g,id]=D.mk.split('|');names[id]=b.textContent;$('#mr'+g).textContent='';$('#mq'+g).value='';setTo(x,g,g=='p'?[id]:[...new Set([...ids(x.to?.t),id])]);const k=await db.doc('keys/'+id).get().catch(()=>null);if(k&&!k.exists)snack(`${nm(id)}さんは、このページの「自分の記録」をまだ開いていません。一度開いてもらうと、渡せるようになります。`,12000)}
 else if(D.mx&&x){const [g,id]=D.mx.split('|');setTo(x,g,ids(x.to?.[g]).filter(y=>y!=id))}
 else if(b.id=='mgo'&&x){if(!sub){say('この画面では渡せません。「見え方を確かめる」から文章をコピーして渡してください。');return}const y=await latest(x.id);if(!y)return;const w=want(y);if(!w.list.length){drawMine();return}
  const G=new Map();for(const z of w.list){const k=JSON.stringify(z.items);G.set(k,[...(G.get(k)||[]),z])}
  check('この内容を渡しますか','これから、下の人が読めるようになります。題と日付も見えます。あとからやめられますが、読まれた分は取り消せません。','渡す',[...G.values()].map(L=>`<p class="m">${esc(L.map(z=>nm(z.id)+'さん').join('、'))}に見えるもの</p>`+sheet(w.title||'名前のない記録',L[0].items)).join(''),()=>post(y.id,w,'渡しました。'))}
 else if(b.id=='dgk'&&go){const f=go;go=null;$('#dgo').close();f()}
 else if(D.or){b.disabled=true;await run(async()=>{await putPlan('shared',D.or,null);await putPlan('to',D.or,null);say('見えなくしました。')});b.disabled=false}
 else if(b.id=='mgw'&&x)post(x.id,{title:'',date:'',list:[]},'渡すのをやめました。')
 else if(b.id=='mpb'&&x){const y=await latest(x.id);if(!y)return;const n=pubOf(y);if(n.items.length)check('この内容を、会社に公開しますか','このページを開ける会社の人みんなが、自分の名前つきで読めるようになります。題と日付も見えます。あとから取り下げられますが、読まれた分や、同僚のClaudeの履歴に入った分は取り消せません。','会社に公開する',sheet(n.title||'名前のない記録',n.items),()=>share(y.id,n,'会社に公開しました。'));else drawMine()}
 else if(b.id=='mpw'&&x)share(x.id,null,'公開を取り下げました。');
 else if((b.id=='mdl'||b.id=='mno')&&x){del=x.id;$('#ddt').textContent=`「${x.title||'名前のない記録'}」を消しますか`;$('#ddel').showModal()}
 else if(b.id=='mok'&&x){accept(x);say('残しました。自分だけに見えます。');drawMine()}
 else if(b.id=='ddb'&&del){$('#ddel').close();const id=del;del=null;delete pend[id];if(await run(async()=>{await putPlan('shared',id,null);await putPlan('to',id,null);await own(id).delete()})){cur=null;fresh.delete(id);say('消しました。');location.hash='mine';drawMine()}}});
document.addEventListener('change',e=>{const i=e.target.dataset?.ms,x=PL?.find(x=>x.id==cur);if(i==null||!x)return;const v=+e.target.value;if(v>fm(x).max)return;accept(x);const o=it(x,i);x.items[i]={t:$('#mi'+i).value,v};put(x.id,i,'v',v);if(v<o.v){flush();pull(x)}drawMine()});
document.addEventListener('input',e=>{const k=e.target.dataset?.mf;if(k==null||!cur)return;const x=PL.find(x=>x.id==cur),v=e.target.value;if(!x)return;accept(x);if(k=='title')x.title=v;else x.items[k]={...it(x,k),t:v};put(cur,k,'t',v)});
// Candidates sit above the box, so a phone keyboard never covers them.
async function find(E){const g=E.dataset?.mq;if(!g)return;const t=E.value.trim(),M=$('#mr'+g),note=n=>`<span class="m">${n}</span>`;if(t)M.innerHTML=note('探しています。');
 const L=(await uu?.search?.(t)||[]).filter(p=>p.id!=me&&!p.guest);if(!M.isConnected||E.value.trim()!=t)return;
 const same=L.some(p=>L.some(z=>z!=p&&z.name==p.name));
 M.innerHTML=(same?note('同じ名前の人がいます。会社のメールアドレスで探すと、1人に絞れます。'):'')+L.map(p=>`<button class="chip" data-mk="${g}|${esc(p.id)}">${esc(p.name)}</button>`).join('')+(t?L.length?'':note('見つかりませんでした。Claudeでの表示名はローマ字のこともあります。ローマ字の名前か、会社のメールアドレスでも試してください。'):note('名前を入力すると、ここに候補が出ます。'))}
for(const n of ['input','focusin'])document.addEventListener(n,e=>find(e.target));
document.addEventListener('focusout',e=>{if(e.target.dataset?.mf!=null)setTimeout(drawMine)});
addEventListener('pagehide',flush);
self.recs={badge,start,watch,pubs,take,cur:()=>cur,open:id=>{cur=id||null},page:()=>P.toPage({link:LINK,me})};
self.BOOT();
}
