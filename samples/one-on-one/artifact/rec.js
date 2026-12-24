// 自分の記録（本人だけ）と、渡した記録、会社に公開した記録。画面の部品は app.js から受け取る。
{
const P=self.PROMPTS,{$,esc,ic,SC,use,snack,copy,scope,setScope,seg,sheet}=self.UI;
// Which items a record has, and how widely they may be shown, comes from its theme. Records kept before themes were
// stored have none: they keep their 12 items and every scope they had.
const fm=x=>P.formOf(x.theme),all=x=>{const f=fm(x);return[...f.ks,...f.ek]};
// 公開したら、自分のページのアドレスに書きかえる（チャットに渡す文章に入る）
const LINK='（公開したページのアドレス）';
let db,uu,me,cn,sb,gotShared,PL=null,SH=[],cur=null,pend={},tm,q=Promise.resolve(),started,mer=null,see=1,names={},lh='',sh='',priv,TO=[],turn=0;
const today=()=>{const d=new Date(),p=n=>String(n).padStart(2,'0');return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}`};
const say=t=>snack(t),load=t=>{$('#mst').textContent=t};
// every read of an item goes through here, so a scope past the theme's limit is private everywhere: on screen, when handing over, when publishing
const it=(x,i)=>{const y=x.items?.[i]||{},v=+y.v;return{t:typeof y.t=='string'?y.t:'',v:[1,2,3].includes(v)&&v<=fm(x).max?v:0}};
const own=id=>db.doc(`data/users/${me}/${id}`);
const newId=()=>'p'+Date.now().toString(36);
const pubOf=x=>({title:String(x.title||''),date:String(x.date||''),items:all(x).map((k,i)=>({k,...it(x,i)})).filter(y=>y.v==3&&y.t.trim()).map(y=>({k:y.k,t:y.t}))});
const mineShared=()=>SH.find(d=>d.id==me)?.plans||{};
const put=(id,k,f,v)=>{const p=pend[id]||={};if(k=='title')p.title=v;else((p.items||={})[k]||={})[f]=v;clearTimeout(tm);tm=setTimeout(flush,600)};
const fly=new Set(),over=x=>{for(const w of[...fly,pend]){const p=w[x.id];if(!p)continue;if(p.title!=null)x.title=p.title;for(const i in p.items||{})x.items[i]={...x.items[i],...p.items[i]}}return x};
function flush(){clearTimeout(tm);const w=pend;pend={};fly.add(w);for(const id in w)q=q.then(()=>own(id).update(w[id])).then(()=>{},fail);q=q.then(()=>{fly.delete(w)});return q}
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
const card=p=>`<article class="card"><div class="who"><span class="av">${esc((names[p.u]||'？').trim().slice(0,1))}</span><b style="font-weight:500">${esc(names[p.u]||'会社の人')}</b><span class="m">${esc(p.date||'')}</span></div><div class="sheet">${sheet(p.title||'名前のない記録',p.items.map(y=>({k:y?.k??'',t:y?.t??''})))}</div></article>`;
async function add(d){if(!db||!me){say('この画面では記録を使えません。');return null}const id=d.id||newId();delete d.id;const was=PL?.find(y=>y.id==id);if(was?.to)d.to=was.to;if(was?.sent)d.sent=was.sent;try{await own(id).set(d);cur=id;fresh.add(id);say('自分の記録に残しました。');return id}catch(e){fail(e);return null}}
const fresh=new Set();
const blank=theme=>({theme,title:'',date:today(),items:Object.fromEntries(all({theme}).map((_,i)=>[i,{t:'',v:0}]))});
// Reads a plan or record written in the chat. The headings tell which theme's form it is (or f, when it goes into a
// record that exists); scope lines set who may see an item. When in doubt an item stays private: a scope past the
// form's limit, two scopes, or an unknown heading inside it.
const readPlan=(x,f)=>{const L=x.split('\n').map(l=>{const h=l.replace(/^[#*\s・-]+/,'').replace(/[*：:\s]+$/,'').trim();return{l,h:h=='やること'?'やりたいこと':h}}),F=Object.keys(P.THEMES).map(P.formOf),hits=f=>new Set(L.map(y=>y.h).filter(h=>f.ks.includes(h)||f.ek.includes(h))).size,o={};f||=F.reduce((a,b)=>hits(b)>hits(a)?b:a);const A=[...f.ks,...f.ek];let k='',over=0;
 for(const{l,h}of L){if(A.includes(h)){k=h;o[k]??={t:'',v:null};continue}if(!k)continue;if(/^\s*`{3}/.test(l)){k='';continue}const m=l.match(/公開範囲\s*[:：]\s*(.+)/);if(m){let i=Math.max(0,SC.indexOf(m[1].replace(/[*\s]/g,'')));if(i>f.max){i=0;over++}o[k].v=o[k].v==null?i:Math.min(o[k].v,i);continue}if(/^#{1,6}\s/.test(l)||F.some(g=>g.ks.includes(h)||g.ek.includes(h)))o[k].v=0;o[k].t+=(o[k].t?'\n':'')+l}
 const title=(x.match(/^\s*#\s*(?:計画|記録)[：:]\s*(.+)/m)?.[1]||'').trim();
 return{n:Object.keys(o).length,f,over,title,items:A.map(k=>{const y=o[k]||{t:'',v:0},t=y.t.trim();return{t:/^[（(]?会話に(は)?出てきませんでした。?[）)]?$/.test(t)?'':t,v:y.v||0}})}};
// 貼った文章を受け取る。id があれば、その記録の変わるところを確かめてから残す。なければ新しい記録にする
async function take(text,id){const no='項目が見つかりませんでした。「決めたこと」「感じたこと」などの見出しごと貼ってください。';
 if(!text.trim())return{note:'Claudeが書いた文章を、ここに貼ってください。'};await start();if(!db||!me)return{note:'この画面では記録を使えません。Claudeにサインインして、ページを開き直してください。'};
 if(id){await flush();const d=(await own(id).get().catch(()=>null))?.data();if(!d)return{note:'この記録が見つかりませんでした。「自分の記録」から開き直してください。'};const x={...d,id},o=readPlan(text,fm(x)),A=all(x);if(!o.n)return{note:no};
  const C=o.items.map((y,i)=>({i,t:y.t,o:it(x,i)})).filter(y=>y.t&&y.t!=y.o.t.trim());if(!C.length)return{note:'この記録と変わるところはありませんでした。'};mer={id,C};
  $('#dml').innerHTML=C.map((y,n)=>`<label class="ck"><input type="checkbox" id="dm${n}" checked><b style="font-weight:500">${A[y.i]}</b>${y.o.t.trim()?`<p class="m">いま：${esc(y.o.t)}</p>`:''}<p>${esc(y.t)}</p></label>`).join('');$('#dmer').showModal();return{note:''}}
 const o=readPlan(text);if(o.n<2)return{note:no};const d=blank(o.f.name);d.title=o.title.replace(/^（.*）$/,'');o.items.forEach((y,i)=>d.items[i]=y);const k=await add(d);if(!k)return{note:'残せませんでした。貼った文章は、そのままここにあります。'};
 location.hash='record';if(o.over)say(`自分の記録に残しました。${o.over}項目は、このテーマで見せられる範囲より広かったので、自分だけにしました。`);return{ok:1,note:''}}
function drawMine(){if(!PL)return;if(cur&&!PL.some(x=>x.id==cur)&&!pend[cur]&&!fresh.has(cur)){cur=null;if(location.hash=='#record')location.hash='mine'}
 const wide=self.matchMedia?.('(min-width:840px)').matches;if(!cur&&wide)cur=PL[0]?.id||null;
 const h=PL.length?PL.map(x=>{const n=sent(x).list.length;return `<button class="li" id="ml-${esc(x.id)}" data-mp="${esc(x.id)}" aria-pressed="${x.id==cur}"><span class="av">${ic({ミッション:'flag',仕事への気持ち:'heart',自由に話す:'forum'}[fm(x).name])}</span><b>${esc(x.title||'名前のない記録')}</b><span class="m">${esc([x.date,x.theme&&fm(x).name!=x.title&&fm(x).name,n&&n+'人に渡しています',mineShared()[x.id]&&'会社に公開中'].filter(Boolean).join('、'))}</span></button>`}).join(''):'<div class="card"><h3>まだ記録はありません</h3><p>Claudeで話して、できた計画書や記録を貼ると、ここに並びます。</p><a class="btn fill" href="#talk" style="justify-self:start">話すテーマを選ぶ</a></div>';
 if(h!=lh){const f=document.activeElement?.id;$('#mls').innerHTML=lh=h;if(f?.startsWith('ml-'))document.getElementById(f)?.focus({preventScroll:true})}
 const x=PL.find(x=>x.id==cur),E=$('#med');
 if(!x){E.dataset.id='';E.innerHTML='';return}
 const f=fm(x),A=all(x),key=x.id+'|'+(x.theme??''),n0=f.ks.length;
 if(E.dataset.id!=key){E.dataset.id=key;const field=(k,i)=>`<div class="f"><label for="mi${i}">${k}</label><textarea id="mi${i}" data-mf="${i}" placeholder="まだ書いていません"></textarea>${scope('ms'+i,`data-ms="${i}"`,it(x,i).v,f.max,k)}</div>`;
  E.innerHTML=`<div class="card" style="background:var(--primary-c);color:var(--on-primary-c)"><h3>1on1が終わったら</h3><p>この記録の続きを、いつものClaudeで話して書き足します。</p><button class="btn fill" id="mgn" style="justify-self:start">${ic('chat')}続きを話す</button></div>
<div class="f"><label for="mt">題</label><input id="mt" data-mf="title" placeholder="テーマを数語で"></div><p class="m">書いた分は、そのまま保存されます。${f.max<2?'見せるなら、1on1の相手までです。自分だけに置いておいても大丈夫です。':'項目ごとに、見せる範囲を選べます。'}</p>
<div class="g2">${f.ks.map(field).join('')}</div><h2 style="margin-top:16px">1on1のあと</h2><div class="g2">${f.ek.map((k,i)=>field(k,i+n0)).join('')}</div>
<div class="card" style="margin-top:16px"><h2>${f.max<2?'1on1の相手に渡す':'1on1の相手やチームに渡す'}</h2><p>選んだ人だけが、「みんなの記録」の画面で読めます。${f.max<2?'「1on1の相手」を選んだ項目だけが見えます。気持ちの話は、チームや会社には見せられません。':'相手には「1on1の相手」から広い範囲の項目、チームの人には「チーム」から広い範囲の項目が見えます。'}</p><div class="g2">${[['p','1on1の相手（1人）'],['t','チームの人']].slice(0,f.max<2?1:2).map(([g,l])=>`<div class="f"><label for="mq${g}">${l}</label><div id="mh${g}" class="row"></div><div id="mr${g}" class="row" aria-live="polite"></div><input id="mq${g}" data-mq="${g}" placeholder="名前を入力して探す" autocomplete="off"></div>`).join('')}</div><p id="mgt"></p><div class="row"><button class="btn line" id="mvw">${ic('eye')}見え方を確かめる</button><button class="btn fill" id="mgo"></button><button class="btn text" id="mgw">渡すのをやめる</button></div><p class="m">Claudeを使っていない人には、「見え方を確かめる」から文章をコピーして送れます。</p></div>
<div class="card" id="mpub"><h2>会社に公開する</h2><p id="mpt"></p><div class="row"><button class="btn tone" id="mpb"></button><button class="btn text" id="mpw">公開を取り下げる</button></div></div>
<button class="btn text err" id="mdl" style="justify-self:start">${ic('del')}この記録を消す</button>`}
 const set=(el,v)=>{if(el!==document.activeElement&&el.value!==v)el.value=v},p=pend[x.id];
 if(p?.title==null)set($('#mt'),String(x.title||''));
 A.forEach((_,i)=>{const y=it(x,i);if(p?.items?.[i]?.t==null)set($('#mi'+i),y.t);setScope($('#ms'+i),y.v)});
 const now=pubOf(x),was=mineShared()[x.id],n=now.items.length,same=was&&JSON.stringify([was.title,was.items.map(y=>[y.k,y.t])])==JSON.stringify([now.title,now.items.map(y=>[y.k,y.t])]);
 $('#mpub').hidden=f.max<3&&!was;
 $('#mpt').textContent=was?(f.max<3?'このテーマの記録は、会社には公開できません。前に公開した分が残っているので、取り下げてください。':same?`${was.items.length}項目と題を、このページを開ける会社の人に公開しています。`:'公開している内容と、いまの内容が違います。更新するまで、前の内容が見えています。'):n?`「会社」を選んだ${n}項目と題が、自分の名前つきで、このページを開ける会社の人に見えるようになります。同僚がClaudeと話すとき、材料として入ることもあります。`:'「会社」を選んだ項目があると、公開できます。';
 $('#mpb').hidden=!n||!!same;$('#mpb').textContent=was?'公開した内容を更新する':'会社に公開する';$('#mpw').hidden=!was;
 const o=sent(x),w=want(x),eq=flat(o)==flat(w);for(const g of f.max<2?'p':'pt'){const h=ids(x.to?.[g]).map(id=>`<button class="chip on" data-mx="${g}|${esc(id)}" aria-label="${esc(nm(id))}を外す">${esc(nm(id))}${ic('close')}</button>`).join('')||'<span class="m">まだ選んでいません</span>',e=$('#mh'+g);if(e.dataset.h!=h){e.dataset.h=h;e.innerHTML=h}}
 $('#mgt').textContent=!(tos(x,'p').length+tos(x,'t').length)?'渡す人を選んでください。まだ誰にも渡っていません。':o.list.length?(eq?`${o.list.map(y=>`${nm(y.id)}さんに${y.items.length}項目`).join('、')}と題を渡しています。`:'渡した内容と、いまの内容が違います。更新するまで、前の内容が見えています。'):w.list.length?`まだ渡っていません。渡すと、${w.list.map(y=>`${nm(y.id)}さんに${y.items.length}項目`).join('、')}と題が見えるようになります。`:'この人たちに見せる項目が、まだありません。上の項目で範囲を選んでください。';
 $('#mgo').hidden=!w.list.length||eq;$('#mgo').textContent=o.list.length?'渡した内容を更新する':'この人たちに渡す';$('#mgw').hidden=!o.list.length;who([...tos(x,'p'),...tos(x,'t')])}
// 誰の目で見えるか。範囲を選んだ項目だけを並べる
const shown=(x,v)=>all(x).map((k,i)=>({k,...it(x,i)})).filter(y=>y.v>=v&&y.t.trim());
const look=x=>{see=Math.min(see,fm(x).max);$('#dsb').innerHTML=(fm(x).max>1?seg(see,fm(x).max,'data-sv'):`<p class="m">${SC[1]}に見えるもの</p>`)+sheet(x.title||'名前のない記録',shown(x,see))+'<p class="m">見せていない項目があることは、相手には出ません。Claudeとの会話も届きません。</p>';$('#dsc').disabled=!shown(x,see).length};
function drawShared(){const R=SH.flatMap(d=>Object.entries(d.plans).map(([,p])=>({u:d.id,...p}))).filter(p=>Array.isArray(p.items)&&p.items.length).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
 const h=R.length?R.map(card).join(''):'<p>まだ公開された記録はありません。「自分の記録」で「会社」を選んだ項目を公開すると、ここに並びます。</p>';
 if(h!=sh)$('#shl').innerHTML=sh=h}
// one connection for both the records and the demo. The demo only reads what people published to the company.
const conn=()=>cn??=(async()=>{[db,uu]=await Promise.all([use('db'),use('user')]);me=uu?await uu.id():null})();
const shared=()=>sb??=new Promise(ok=>db.collection('shared').onSnapshot(async s=>{SH=s.docs.map(d=>({id:d.id,plans:d.data()?.plans})).filter(d=>d.plans&&typeof d.plans=='object');ok();drawShared();drawMine();who(SH.map(d=>d.id))},()=>{ok();if(!sh)$('#shl').textContent='公開された記録を読めませんでした。'}));
const pubs=async()=>{await conn();if(!db)return[];await shared();const L=SH.filter(d=>d.id!=me).flatMap(d=>Object.entries(d.plans).map(([k,x])=>({u:d.id,date:String(x?.date||''),items:(Array.isArray(x?.items)?x.items:[]).filter(y=>typeof y?.k=='string'&&typeof y?.t=='string'&&y.t.trim()).map(y=>({k:y.k.slice(0,20),t:y.t.trim().replace(/\s*\n\s*/g,' ').slice(0,200)}))}))).filter(x=>x.items.length).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,12);
 const ps=L.length?await Promise.resolve(uu?.profiles?.([...new Set(L.map(x=>x.u))])).catch(()=>null):null;return L.map(x=>({who:ps?.[x.u]?.name?ps[x.u].name+'さん':'会社の人',items:x.items}))};
async function start(){if(started)return;started=1;load('記録を読み込んでいます。');await conn();
 if(!db){load('この画面では記録を使えません。Claudeにサインインして、ページを開き直してください。');$('#shl').textContent='この画面では記録を読めません。';return}
 const slow=setTimeout(()=>load('まだ記録につながりません。つながると、ここに出ます。'),1e4),dead=()=>{clearTimeout(slow);load('記録とのつながりが切れました。ページを開き直してください。')};
 if(me)db.collection('data/users/'+me).onSnapshot(s=>{if(!s.metadata.fromCache){clearTimeout(slow);if(!PL||/読み込んで|つながりません/.test($('#mst').textContent))load('')}
  const old=new Set(PL?.map(x=>x.id)),first=!PL;PL=s.docs.map(d=>({...structuredClone(d.data()),id:d.id})).filter(x=>x.items&&typeof x.items=='object').map(over).sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))||b.id.localeCompare(a.id));
  const come=PL.find(x=>!old.has(x.id)&&!fresh.has(x.id));PL.forEach(x=>fresh.delete(x.id));if(!first&&come&&!$('#med').contains(document.activeElement)&&location.hash=='#mine')say('新しい記録が入りました。');drawMine()},dead);
 else{clearTimeout(slow);load('自分の記録は、会社のClaudeアカウントで開いたときに使えます。')}
 if(me)myKey().then(drawTo,()=>{});
 db.collection('to').onSnapshot(s=>{TO=s.docs.map(d=>({id:d.id,plans:d.data()?.plans})).filter(d=>d.plans&&typeof d.plans=='object');drawTo()},()=>{});
 shared()}
document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;const D=b.dataset,x=PL?.find(x=>x.id==cur);
 if(b.id=='fab'){$('#apn').textContent='';$('#dadd').showModal()}
 else if(b.id=='apb'){b.disabled=true;const r=await take($('#apa').value);b.disabled=false;$('#apn').textContent=r.note||'';if(r.ok){$('#apa').value='';$('#dadd').close()}}
 else if(D.mn){$('#dadd').close();if(await add(blank(D.mn)))location.hash='record';drawMine();$('#mt')?.focus()}
 else if(D.mp){flush();cur=D.mp;location.hash='record';drawMine()}
 else if(b.id=='dmb'&&mer){const {id,C}=mer,up={},n=C.filter((y,n)=>$('#dm'+n).checked&&(up[y.i]={t:y.t,v:y.o.v})).length;if(!n){$('#dmer').close();return}b.disabled=true;const ok=await run(()=>own(id).update({items:up}));b.disabled=false;$('#dmer').close();if(ok){mer=null;cur=id;say(`${n}項目を、この記録に残しました。`);location.hash='record'}}
 else if(b.id=='mgn'&&x){await flush();const y=PL.find(z=>z.id==x.id)||x,f=fm(y),L=all(y).map((k,i)=>({k,...it(y,i)})),show=(f.name=='仕事への気持ち'?[]:f.name=='自由に話す'?[1,2]:[5,6]).map(i=>L[i]).filter(z=>z.t.trim());
  self.UI.after({id:y.id,title:String(y.title||''),f,did:!!(f.name=='ミッション'&&L[5].t.trim()),show,plan:L.filter(z=>z.t.trim()).map(z=>z.k+'：'+z.t).join('\n')||'まだ何も書いていない'})}
 else if(b.id=='mvw'&&x){look(x);$('#dsee').showModal()}
 else if(D.sv&&x){see=+D.sv;look(x);$(`[data-sv="${see}"]`).focus()}
 else if(b.id=='dsc'&&x){const L=shown(x,see);if(await copy(`# ${fm(x).name=='ミッション'?'計画':'記録'}：${x.title||''}\n\n`+L.map(y=>`## ${y.k}\n${y.t}`).join('\n\n')+'\n')){$('#dsee').close();say(`コピーしました。${L.length}項目が入っています。`)}}
 else if(D.mk&&x){const [g,id]=D.mk.split('|');names[id]=b.textContent;$('#mr'+g).textContent='';$('#mq'+g).value='';setTo(x,g,g=='p'?[id]:[...new Set([...ids(x.to?.t),id])]);const k=await db.doc('keys/'+id).get().catch(()=>null);if(k&&!k.exists)snack(`${nm(id)}さんは、このページの「自分の記録」をまだ開いていません。一度開いてもらうと、渡せるようになります。`,12000)}
 else if(D.mx&&x){const [g,id]=D.mx.split('|');setTo(x,g,ids(x.to?.[g]).filter(y=>y!=id))}
 else if(b.id=='mgo'&&x){if(!sub){say('この画面では渡せません。「見え方を確かめる」から文章をコピーして渡してください。');return}await flush();const y=PL.find(z=>z.id==x.id)||x;post(x.id,want(y),'渡しました。')}
 else if(b.id=='mgw'&&x)post(x.id,{title:'',date:'',list:[]},'渡すのをやめました。')
 else if(b.id=='mpb'&&x){await flush();const y=PL.find(z=>z.id==x.id)||x,n=pubOf(y);if(n.items.length)share(p=>{p[x.id]=n},'会社に公開しました。')}
 else if(b.id=='mpw'&&x)share(p=>{delete p[x.id]},'公開を取り下げました。');
 else if(b.id=='mdl'&&x)$('#ddel').showModal();
 else if(b.id=='ddb'&&x){$('#ddel').close();const id=x.id;delete pend[id];if(mineShared()[id]&&!await share(p=>{delete p[id]},'公開を取り下げました。'))return;if(sent(x).list.length&&!await post(id,{title:'',date:'',list:[]},'渡すのをやめました。'))return;if(await run(()=>own(id).delete())){cur=null;fresh.delete(id);say('消しました。');location.hash='mine';drawMine()}}});
document.addEventListener('change',e=>{const i=e.target.dataset?.ms,x=PL?.find(x=>x.id==cur);if(i==null||!x)return;const v=+e.target.value;if(v>fm(x).max)return;const o=it(x,i),k0=all(x)[i],was=mineShared()[x.id];x.items[i]={t:$('#mi'+i).value,v};put(x.id,i,'v',v);
 if(o.v==3&&v<3&&was)share(p=>{const y=p[x.id];if(!y)return;y.items=y.items.filter(z=>z.k!=k0);if(!y.items.length)delete p[x.id]},'この項目の公開を取り下げました。');trim(x,(id,k)=>k!=k0||v>=lv(x,id),'この項目は、見えなくなりました。');drawMine()});
document.addEventListener('input',e=>{const k=e.target.dataset?.mf;if(k==null||!cur)return;const x=PL.find(x=>x.id==cur),v=e.target.value;if(!x)return;if(k=='title')x.title=v;else x.items[k]={...it(x,k),t:v};put(cur,k,'t',v)});
// Candidates sit above the box, so a phone keyboard never covers them.
async function find(E){const g=E.dataset?.mq;if(!g)return;const t=E.value.trim(),M=$('#mr'+g),note=n=>`<span class="m">${n}</span>`;if(t)M.innerHTML=note('探しています。');
 const L=(await uu?.search?.(t)||[]).filter(p=>p.id!=me&&!p.guest);if(!M.isConnected||E.value.trim()!=t)return;
 M.innerHTML=L.map(p=>`<button class="chip" data-mk="${g}|${esc(p.id)}">${esc(p.name)}</button>`).join('')+(t?L.length?'':note('見つかりませんでした。Claudeでの表示名はローマ字のこともあります。ローマ字の名前か、会社のメールアドレスでも試してください。'):note('名前を入力すると、ここに候補が出ます。'))}
for(const n of ['input','focusin'])document.addEventListener(n,e=>find(e.target));
document.addEventListener('focusout',e=>{if(e.target.dataset?.mf!=null)setTimeout(drawMine)});
addEventListener('pagehide',flush);
self.recs={start,pubs,take,cur:()=>cur,open:id=>{cur=id||null},page:()=>P.toPage({link:LINK,me})};
self.BOOT();
}
