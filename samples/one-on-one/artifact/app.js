// 画面の切り替え、話す前の手順、見本。記録の読み書きは rec.js、チャットに貼る文章は prompts.js。
// ページの中ではAIを使わない。話すのは、いつものClaudeのチャット。
{
const P=self.PROMPTS,$=s=>document.querySelector(s),esc=t=>String(t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const ic=n=>`<svg class="i"><use href="#i-${n}"/></svg>`;
const SC=P.SCOPES,SI=['lock','person','group','domain'];
const use=n=>window.claude?.use?window.claude.use(n).catch(()=>null):Promise.resolve(null);

// ---- 知らせ、コピー、ダイアログ
let st;const snack=(t,ms=6000)=>{const e=$('#snack');clearTimeout(st);e.textContent=t;if(t)st=setTimeout(()=>e.textContent='',ms)};
const copy=async t=>{try{await navigator.clipboard.writeText(t);return true}catch{const c=$('#dcv');c.value=t;$('#dcp').showModal();c.focus();c.select();return false}};
document.addEventListener('click',e=>{const b=e.target.closest('[data-close]');if(b)b.closest('dialog').close();else if(e.target.nodeName=='DIALOG')e.target.close()});

// 見せる範囲を選ぶチップ。中身は select なので、キーボードでも読み上げでも選べる
const scope=(id,attr,v,max,label)=>`<span class="sc${v?' on':''}">${ic(SI[v])}<select id="${id}" ${attr} aria-label="${label}を見せる範囲">${SC.slice(0,max+1).map((l,i)=>`<option value="${i}"${i==v?' selected':''}>${l}</option>`).join('')}</select>${ic('down')}</span>`;
const setScope=(e,v)=>{if(+e.value!=v)e.value=v;const c=e.parentNode;c.classList.toggle('on',v>0);c.querySelector('use').setAttribute('href','#i-'+SI[v])};
const seg=(v,max,attr)=>`<div class="seg" role="group" aria-label="誰の目で見るか">${SC.slice(1,max+1).map((l,i)=>`<button ${attr}="${i+1}" aria-pressed="${v==i+1}">${l}</button>`).join('')}</div>`;
const sheet=(title,L)=>`<h3 style="font-size:20px">${esc(title)}</h3>${L.length?L.map(y=>`<div><h4>${esc(y.k)}</h4><p>${esc(y.t)}</p></div>`).join(''):'<p>この範囲で見える項目は、まだありません。</p>'}`;

// ---- テーマ
const T=[{n:'ミッション',i:'flag',d:'これから何を目指すか、何を任されたいか'},{n:'仕事への気持ち',i:'heart',feel:1,d:'相談というほどではないけれど、話したい'},{n:'自由に話す',i:'forum',d:'どんなことからでも'}].map(t=>({...t,...P.THEMES[t.n]}));
$('#themes').innerHTML=T.map((t,i)=>`<a class="card pick" id="t${i}" href="#talk-${i+1}"><span class="av">${ic(t.i)}</span><b>${t.n}</b><span class="m">${t.d}</span>${ic('next')}</a>`).join('');
// 見本の記録。会社に公開された記録が1件もないとき、本人が選べば材料に入る
const SAMPLE=[['早見さん（カスタマーサポート）','お客さま訪問に、開発の人を呼ぶのを続ける。','開発の人が来た回で、画面を印刷して使っていると分かったため。','案内を直したら、問い合わせが月18件から7件になった。'],['野々村さん（同じチームの若手）','作り始める前に、15分だけ先輩と設計を話す。','迷っているところを先に話すと、作り直しが減ったため。','作り直しが、週6回から2回になった。'],['早見さん（カスタマーサポート）','障害のとき、開発の人に状況を直接聞く。','文字だけだと、お客さまに何を伝えるか迷うため。','お客さまへの返事が、その日のうちに出せた。']].map(([who,a,b,c])=>({sample:1,who,items:[{k:'決めたこと',t:a},{k:'理由',t:b},{k:'結果',t:c}]}));

// ---- 話す手順。1on1の前（テーマから）と、あと（自分の記録から）で同じ形を使う
// mat は本人が選んだときだけ 0 か 1。選ぶまでは、公開された記録があれば入れる。SP は、いま画面に出している材料
let F={t:0,rec:null,mat:null,done:0,paste:'',old:0},PUB=[],PF=0,SP=[];const mat=()=>F.mat??(SP.length?1:0);
// ---- 横のチャットへ渡す。押したときだけ、テーマと、読む決まりの場所を渡す。記録の本文は渡さない
let room=null,can='off';
const CAN=['available','available_if_summoned','available_if_opened'],DEL=typeof MessageEvent=='function'&&'userActivation' in MessageEvent.prototype?'send':'stage';
const ready=()=>{const g=$('#go');if(g){g.hidden=!CAN.includes(can)||(can=='available_if_summoned'&&DEL!='send');$('#gor').hidden=g.hidden}};
const ask=async()=>{room??=await use('room');can=await Promise.resolve(room?.canSendToClaudeSession?.()).catch(()=>'off')||'off';ready()};
// 押した瞬間に呼ぶ。ここより前で待つと、送れなくなる
function pass(){const p=P.pick(T[F.t].n,F.rec),bad=()=>{$('#gon').textContent='チャットに届いていないかもしれません。下の言葉を、チャットで言ってください。';ask()},ok=()=>{$('#gon').textContent='チャットを確かめてください。'};$('#gon').textContent='';
 room.sendToClaudeSession(p,{deliver:DEL}).then(ok,()=>{if(DEL=='send'&&can=='available_if_opened')room.sendToClaudeSession(p,{deliver:'stage'}).then(ok,bad);else bad()})}
const text=()=>F.rec?P.startAfter(F.rec.f,F.rec.plan,F.rec.did)+self.recs.page():P.startFor(T[F.t],mat()?(SP.length?SP:SAMPLE):[])+self.recs.page();
function flow(){SP=PUB;const a=F.rec,t=a?null:T[F.t],feel=a?a.f.name=='仕事への気持ち':t.feel,doc=a?a.f.doc:t.doc,d=F.done;
 const cls=n=>d>=n?'done':d==n-1?'now':'',num=n=>`<span class="n">${d>=n?ic('check'):n}</span>`,kind=n=>d==n-1?'fill':'tone';
 const matUI=a||feel?'':`<label class="sw"><span>${PUB.length?`会社に公開された記録も入れる（${PUB.length}件）<br><span class="m">話とつながるものがあれば、Claudeが「見てみますか」と聞きます。</span>`:'見本の記録も入れる（架空の3件）<br><span class="m">会社に公開された記録が、まだありません。同僚の記録が材料になる様子を試せます。</span>'}</span><input type="checkbox" role="switch" id="mat"${mat()?' checked':''}></label>`;
 $('#flow').innerHTML=`${a?`<div class="card"><h3>${esc(a.title||'名前のない記録')}</h3>${a.show.map(y=>`<div><p class="m">${esc(y.k)}</p><p>${esc(y.t)}</p></div>`).join('')}</div>`:`<div class="card" style="background:var(--primary-c);color:var(--on-primary-c)"><h2>${t.n}</h2><p>${t.d}</p></div>`}
<div class="card up"><h3>このページを開いたまま、チャットで話す</h3>
<button class="btn fill" id="go" style="justify-self:start" hidden>${ic('chat')}${a?'続きをClaudeと話す':'Claudeと話しはじめる'}</button><p class="m" id="gor" hidden>押すと、${a?'どの記録の続きか':'選んだテーマ'}がチャットに渡ります。うまくいかないときは、下の言葉をチャットで言ってください。</p><p id="gon" role="status"></p>
<p class="m">チャットで、こう言ってください</p><p class="say" id="wd">${esc(P.say(a?'':t.n,a))}</p>
<div class="row"><button class="btn tone" id="wdc">${ic('copy')}この言葉をコピー</button><a class="btn text" id="wdn" href="https://claude.ai/new?q=${encodeURIComponent(P.sayNew(a?'':t.n,a))}" target="_blank" rel="noopener">${ic('open')}新しいチャットで話す</a></div></div>
<div class="g3">${(feel?[['heart','話すだけで終わる','残さずに終わるのが、ふつうの終わり方です。記録にすることを、Claudeからはすすめません。'],['eye','残したいときは、先に見る','自分から「残したい」と言ったときだけ、まとめがチャットに出ます。「残して」と言うまで、ページには書かれません。'],['lock','はじめは自分だけ','残した分も、どの項目も自分だけに見えるところから始まります。']]
 :[['chat','話す','短い問いが、1つずつ返ってきます。声でも文字でも、短くて大丈夫です。'],['eye','先に見る',`まとめは、まずチャットに出ます。直してから「残して」と言うまで、ページには書かれません。`],['lock','はじめは自分だけ',a?'書き足した分は、自分だけに見えるところから始まります。前に選んだ見せる範囲は変わりません。':'届いた記録は、どの項目も自分だけに見えます。見せるところは、ページで自分で選びます。']]).map(x=>`<div class="card out"><h3 class="row">${ic(x[0])}${x[1]}</h3><p class="m">${x[2]}</p></div>`).join('')}</div>
<p class="m">会話は、自分のClaudeの履歴に残ります。1on1の相手には届きません。会社が契約しているClaudeでは、管理者が会話を取り出せることがあります。</p>
<details id="old"${F.old?' open':''}><summary>うまくいかないときは、文章をコピーして話す</summary><ol class="steps" style="margin-top:12px">
<li class="${cls(1)}">${num(1)}<div class="b"><h3>Claudeに貼る文章をコピーする</h3><p class="m">${a?'前に書いた記録と、続きの聞き方が入っています。自分だけの項目も入るので、貼る先は自分のClaudeにします。':'話し方の決まりと、最初の問いが入っています。'}</p>${matUI}<button class="btn ${kind(1)}" id="cpy">${ic('copy')}文章をコピー</button><details class="w" id="pw"><summary>コピーする文章を見る</summary><pre id="pre"></pre></details></div></li>
<li class="${cls(2)}">${num(2)}<div class="b"><h3>いつものClaudeで話す</h3><p>新しいチャットに貼って送ると、最初の問いが返ってきます。声でも文字でも、短くて大丈夫です。</p><a class="btn ${kind(2)}" id="opn" href="https://claude.ai/new" target="_blank" rel="noopener">${ic('open')}Claudeを開く</a><p class="m">会話は、自分のClaudeの履歴に残ります。このページや1on1の相手には届きません。会社が契約しているClaudeでは、管理者が会話を取り出せることがあります。</p></div></li>
<li class="${cls(3)}">${num(3)}<div class="b"><h3>${a?'書き足す文章を貼る':`できた${doc}を貼る`}</h3><p>${feel?'話すだけで終えても大丈夫です。残したいときだけ、Claudeに「記録にして」と頼み、出てきた文章を貼ります。':`話し終えたら、Claudeに「${a?'書き足す文章にして':doc+'にして'}」と頼み、出てきた文章を貼ります。`}</p><div class="f w"><label for="pst">Claudeが書いた文章</label><textarea id="pst" placeholder="ここに貼る">${esc(F.paste)}</textarea><p id="psn" class="m" role="status"></p></div><button class="btn ${kind(3)}" id="psb">${a?'変わるところを確かめる':'自分の記録に残す'}</button><p class="m">はじめは、どの項目も自分だけに見えます。${a?'':'誰に見せるかは、残したあとに選びます。'}</p></div></li></ol></details>${a||F.t?'':`<h3>この問いに入っていること</h3><div class="g3">${[['flag','先を見る','その仕事がうまくいった先で、誰がどうなっていてほしいか'],['replay','言いかえる','技術や役割の名前を使わずに言うと、どんな仕事か'],['check','確かめる','自分の感じ方のほかに、何を見れば進んだと分かるか']].map(x=>`<div class="card out"><h3 class="row">${ic(x[0])}${x[1]}</h3><p class="m">${x[2]}</p></div>`).join('')}</div><p class="m">やりたいことを一段大きく考える問いも入っています。小さいままを選んでも大丈夫です。</p>`}`;
 const p=$('#pw'),o=$('#old');p.ontoggle=()=>{if(p.open)$('#pre').textContent=text()};o.ontoggle=()=>{F.old=o.open?1:0};ready()}
async function pubs(){if(PF)return;PF=1;try{PUB=await self.recs.pubs()}catch{}if(!$('#flow').hidden&&!F.rec&&!F.done&&!$('#pst').value)flow()}

// ---- 見本。架空の人の、話す前から1on1のあとまで
const X={n:0,v:1,s:[1,0,0,2,1,1,0,0,1],p:['同じ障害で、夜中に呼ばれる人を減らす。','AIを使うようになって、自分でコードを書く時間が減った。','来月の、役割の面談まで。','障害対応は自分が見たい、と面談の最初に言う。','障害の原因調査で、AIと違う読みをして、自分のほうが当たっていたため。','次の障害に最初から入り、同じことが起きない直し方まで出す。','同じ原因の連絡が、2週間来ない。早見さんにも聞いてみる。','夜の対応を、どこまで持つか。','障害の連絡が来たとき、声をかけてほしい。'],
 e:['障害が1件あり、最初から入った。直し方まで出したが、まわりへの説明に時間がかかった。','同じ原因の連絡は、まだ来ていない。早見さんは、返事が早くなったと言っていた。','夜の対応の持ち方を相談したい。']};
const XT=['話す','残す','渡す','そのあと'];
function smp(){const f=P.formOf('ミッション'),b=(L)=>`<div class="talk">${L.map(([k,t])=>k=='rec'?`<div class="card out"><p class="m" style="padding:0">見本の記録。早見さん（カスタマーサポート）は架空の人です</p>${SAMPLE[2].items.map(y=>`<div><h4 class="m">${y.k}</h4>${y.t}</div>`).join('')}</div>`:`<p class="${k}">${t}</p>`).join('')}</div>`;
 const body=[()=>`<h2>いつものClaudeで話す</h2><p>なぎさんは、サーバー側のエンジニア。来月、上司と役割の面談があります。何を言えばいいのか、まだ分かりません。</p>${b([['q','この3か月で、またやりたいと思った仕事は何でしたか。'],['a','うーん、障害の原因調査かな。AIと違う読みをして、自分のほうが当たってた'],['q','そのこと、一緒に働く人にはどう見えていそうですか。'],['a','たぶん気づかれてない。言ってもないし'],['q','早見さんが公開した記録に、この話とつながりそうなものがあります。見てみますか。'],['a','見てみる'],['rec'],['q','読んでみて、いま浮かんだことは何ですか。'],['a','そこで困ってたのは知らなかった。自分が最初から入れば、早く伝えられるかも'],['q','それがうまくいった先で、誰がどうなっていてほしいですか。'],['a','同じ障害で、夜中に呼ばれる人が減ってほしい'],['q','面談で、最初のひとことを言うなら何ですか。'],['a','障害対応は自分が見たい、かな'],['q','次の1on1までに、試すとしたら何ですか。'],['a','次の障害に、最初から入る'],['q','もう一段大きくするなら、どうなりますか。元のままでも大丈夫です。'],['a','直すだけじゃなくて、同じことが起きない直し方まで出す。こっちにする']])}`,
  ()=>`<h2>話したことが、計画書になる</h2><p>はじめは、どの項目も「自分だけ」です。なぎさんは、見せてもよいところだけ範囲を変えました。変えてみると、次の「渡す」の見え方も変わります。</p><div class="g2">${f.ks.map((k,i)=>`<div class="card"><h3>${k}</h3><p>${X.p[i]}</p>${scope('xs'+i,`data-xs="${i}"`,X.s[i],3,k)}</div>`).join('')}</div>`,
  ()=>`<h2>選んだところだけが、相手に見える</h2>${seg(X.v,3,'data-xv')}<div class="card up sheet">${sheet('計画：障害対応を任されたい',f.ks.map((k,i)=>({k,t:X.p[i],v:X.s[i]})).filter(y=>y.v>=X.v))}</div><p class="m">書いていない項目と、見せていない項目は、相手には区別がつきません。Claudeとの会話も届きません。</p><div class="card" style="background:var(--tertiary-c);color:var(--on-tertiary-c)"><h3>ここからは、人どうしの時間です</h3><p>1on1のあいだ、アプリは使いません。録音も、記録もしません。</p></div>`,
  ()=>`<h2>1on1のあと、続きを書き足す</h2><p>2週間後。Claudeが、計画書の「やりたいこと」から続きを聞きました。話したことは、同じ計画書に書き足します。</p><div class="g3">${f.ek.map((k,i)=>`<div class="card"><h3>${k}</h3><p>${X.e[i]}</p></div>`).join('')}</div><h2 style="margin-top:16px">たまったら、理由だけを続けて読む</h2><div class="lg">${[['9月','AIに任せる作業の線引きを書いて、配った。','自分がいちばん詳しいと思ったため。','よく読まれた。質問は来なかった。'],['10月','細かい指摘を、AIに任せてみた。','指摘を待つあいだ手が止まる、と聞いたため。','レビューの時間が、週に2時間減った。'],['11月','障害のふり返りに、1回出てみた。','何が起きたかを、自分の目で見たかったため。','AIの見立てと違うところに気づいた。'],['今月',X.p[3],X.p[4],X.e[0]]].map(x=>`<div class="card"><h3>${x[0]}</h3><p>${x[1]}</p><p class="why"><span class="m">理由</span><br>${x[2]}</p><p class="m">起きたこと：${x[3]}</p></div>`).join('')}</div><p>「人から聞いたことや、自分で見たことが、理由になってきた」。気づくのは本人です。点数も評価も付けません。</p>`][X.n]();
 $('#smp').innerHTML=`<p class="m">見本です。出てくる人は、みんな架空です。</p><div class="seg" role="group" aria-label="見本の場面">${XT.map((l,i)=>`<button data-xn="${i}" aria-pressed="${X.n==i}">${l}</button>`).join('')}</div>${body}<div class="row">${X.n?`<button class="btn line" data-xn="${X.n-1}">戻る</button>`:''}${X.n<3?`<button class="btn fill" data-xn="${X.n+1}">次は「${XT[X.n+1]}」</button>`:'<a class="btn fill" href="#talk">自分の話をしてみる</a>'}</div>`}

// ---- 行き先。#record は開いている記録、#after はその続きを話す手順
const TT={talk:'話せルン',mine:'自分の記録',shared:'みんなの記録',about:'趣旨',sample:'見本'};
let was='';
function view(){let h=location.hash.slice(1),m=h.match(/^talk-([1-3])$/);if((h=='after'&&!F.rec)||(h=='record'&&!self.recs?.cur()))h='mine';if(!m&&!Object.hasOwn(TT,h)&&!['record','after'].includes(h))h='talk';
 for(const d of document.querySelectorAll('dialog[open]'))d.close();
 const sec=m||h=='after'?'flow':{talk:'home',mine:'my',record:'my',shared:'sh',about:'ab',sample:'smp'}[h],tab={flow:h=='after'?2:0,home:0,smp:0,my:2,sh:3,ab:1}[sec];
 for(const s of['home','flow','smp','my','sh','ab'])$('#'+s).hidden=s!=sec;for(const i of[0,1,2,3])i==tab?$('#n'+i).setAttribute('aria-current','page'):$('#n'+i).removeAttribute('aria-current');
 $('#ttl').textContent=m?'1on1の前に話す':h=='after'?'続きを話す':h=='record'?'記録':TT[h];$('#back').hidden=!(m||['after','record','sample'].includes(h));$('#back').dataset.to=h=='after'?'record':h=='record'?'mine':'talk';$('#priv').hidden=sec!='my'&&h!='after';self.recs?.badge?.();
 if(m){const t=m[1]-1;if(F.rec||F.t!=t||was!=h)F={t,rec:null,mat:F.mat,done:F.rec||F.t!=t?0:F.done,paste:F.rec||F.t!=t?'':F.paste,old:F.old};flow();pubs();ask()}
 if(h=='after'){flow();ask()}if(sec=='smp')smp();
 $('#ld').classList.toggle('one',h=='record');$('#fab').hidden=h=='record';
 if(sec=='my'||sec=='sh')self.recs?.start();else if(sec=='home'||sec=='flow')self.recs?.watch();
 if(was!=h)scrollTo(0,0);was=h}
addEventListener('hashchange',view);
addEventListener('scroll',()=>$('#bar').classList.toggle('on',scrollY>4),{passive:true});

document.addEventListener('click',async e=>{const x=e.target.closest('button,a');if(!x)return;const D=x.dataset;
 if(x.id=='back')location.hash=D.to;
 else if(x.id=='go')pass();
 else if(x.id=='wdc'){if(await copy(P.sayNew(T[F.t].n,F.rec)))snack('コピーしました。このページの横のチャットに貼って送ります。')}
 else if(x.id=='cpy'){if(await copy(text())){F.done=Math.max(F.done,1);F.paste=$('#pst').value;flow();$('#opn').focus({preventScroll:true});snack('コピーしました。Claudeの新しいチャットに貼って送ります。')}}
 else if(x.id=='wdn'){navigator.clipboard?.writeText(P.sayNew(T[F.t].n,F.rec)).then(()=>snack('同じ言葉をコピーしました。チャットが空なら、貼って送ってください。',9000),()=>{})}
 else if(x.id=='opn'){if(F.done==1){F.done=2;F.paste=$('#pst').value;setTimeout(flow)}}
 else if(x.id=='psb'){x.disabled=true;const r=await self.recs.take($('#pst').value,F.rec?.id);x.disabled=false;if(r.note!=null)$('#psn').textContent=r.note;if(r.ok){F.paste='';F.done=0}}
 else if(D.xn){X.n=+D.xn;smp();scrollTo(0,0)}
 else if(D.xv){X.v=+D.xv;smp();$(`[data-xv="${X.v}"]`).focus({preventScroll:true})}});
document.addEventListener('change',e=>{const D=e.target.dataset;if(e.target.id=='mat'){F.mat=e.target.checked?1:0;if($('#pw').open)$('#pre').textContent=text();if(F.done==1){F.done=0;F.paste=$('#pst').value;flow();$('#mat').focus({preventScroll:true});snack('入れる記録を変えました。もう一度コピーしてください。')}}
 else if(D.xs){X.s[D.xs]=+e.target.value;setScope(e.target,X.s[D.xs])}});
document.addEventListener('input',e=>{if(e.target.id=='pst')F.paste=e.target.value});

// rec.js が使うもの
self.UI={$,esc,ic,SC,use,snack,copy,scope,setScope,seg,sheet,view,
 // 自分の記録の続きを話す。rec は {id,title,f,plan,did,show}
 after:rec=>{F={t:F.t,rec,mat:F.mat,done:0,paste:'',old:F.old};location.hash='after'}};
const hot=window.claude?.hot;hot?.snapshot?.(()=>({F,cur:self.recs.cur(),apa:$('#apa').value,xn:X.n}));
const boot=o=>{if(o?.F&&T[o.F.t]){F=o.F;was=location.hash.slice(1);X.n=o.xn||0;$('#apa').value=o.apa||''}self.recs.open(o?.cur);view()};
// 決まりは、誰でも読める。使う人が、Claudeに何を頼んでいるかを確かめられるように
for(const [k,l] of [['mission','「ミッション」'],['feel','「仕事への気持ち」'],['free','「自由に話す」'],['after','1on1のあと']]){const d=document.createElement('details');d.innerHTML=`<summary>${l}の決まり</summary><pre></pre>`;d.ontoggle=()=>{if(d.open)d.lastChild.textContent=P.guide(k)};$('#rules').append(d)}
self.BOOT=()=>hot?.ready?hot.ready(boot):boot(hot?.data);
}
