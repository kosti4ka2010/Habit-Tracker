const scheduleUI=(()=>{
 const clock=v=>typeof v==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v);
 const names=()=>[ct('Anytime','Будь-коли'),ct('Morning','Ранок'),ct('Afternoon','День'),ct('Evening','Вечір')];
 const time=h=>clock(h.at8)?h.at8:'';
 const phase=v=>prefs.dayTimes.filter(x=>x<=v).length||3;
 const part=h=>time(h)?phase(time(h)):[1,2,3].includes(h.part8)?h.part8:0;
 const order=h=>time(h)?(time(h)<prefs.dayTimes[0]?'1':'0')+time(h):'2';
 function list(hs,k){
  if(!prefs.dayGroups||!hs.some(part))return groupedToday(hs,k);
  return [1,2,3,0].map(i=>{
   const all=hs.filter(h=>part(h)===i).sort((x,y)=>order(x).localeCompare(order(y)));
   const visible=all.filter(h=>k>today()||!prefs.hideCompleted||!done(h.id,k));
   if(!visible.length)return '';
   const n=all.filter(h=>done(h.id,k)).length;
   return `<details class="day-block" data-part90="${i}" data-complete95="${n===all.length}" ${prefs.dayFold&&n===all.length?'':'open'}><summary><strong>${names()[i]}</strong><small>${i?prefs.dayTimes[i-1]:''}</small><span>${n}/${all.length}</span><span class="release-chevron">${icon('chevron')}</span></summary>${visible.map(h=>{
    const card=habitToday(h,k);
    return time(h)?card.replace('<div class="name">','<div class="name"><small class="day-stamp">'+time(h)+'</small>'):card
   }).join('')}</details>`;
  }).join('')
 }
 function page(){
  const choices=names();
  const habits=state.habits.filter(h=>!archived(h,today()));
  return `<div class="card pref-group day-options">
   ${prefToggle('dayGroups','Поділ за часом')}${prefToggle('dayFold','Згортати завершені блоки')}${prefToggle('hideCompleted','Приховувати виконані сьогодні')}
   </div><div class="card day-options"><b>${ct('Start times','Початок періодів')}</b>
   ${prefs.dayTimes.map((v,i)=>`<label class="day-bound">${choices[i+1]}<input type="time" required data-bound="${i}" value="${v}"></label>`).join('')}
   <p class="hint">${ct('Evening lasts until the next morning.','Вечір триває до початку наступного ранку.')}</p></div>
   <div class="card day-options"><b>${t('Звички')}</b><p class="hint">${habits.length?ct('Choose a period or set a time to assign it automatically. Changes save automatically.','Вибери період або вкажи час, щоб визначити його автоматично. Зміни зберігаються одразу.'):ct('Add a habit to set its schedule.','Створи звичку, щоб призначити їй час.')}</p>
   ${habits.map(h=>`<div class="day-row" data-day-id="${esc(h.id)}"><b>${esc(h.name)}</b>
   <select aria-label="${ct('Period','Період')} · ${esc(h.name)}" data-period>${choices.map((v,i)=>`<option value="${i}" ${part(h)===i?'selected':''}>${v}</option>`).join('')}</select>
   ${time(h)?`<input type="time" aria-label="${ct('Time','Час')} · ${esc(h.name)}" data-clock value="${time(h)}"><button type="button" data-time-action="clear" aria-label="${ct('Remove time','Прибрати час')} · ${esc(h.name)}">×</button>`:`<button type="button" data-time-action="add">＋ ${ct('Time','Час')}</button>`}</div>`).join('')}</div>`
 }
 function update(row,values){
  if(readFailed)return render();
  const habits=state.habits.map(h=>h.id===row.dataset.dayId?{...h,...values}:h);
  if(writeData({...state,habits},prefs)){undoState=null;$('#undoBanner').hidden=true}
  render()
 }
 document.addEventListener('change',e=>{
  const el=e.target,d=el.dataset;
  if(d.bound!==undefined){
   const a=prefs.dayTimes.slice();a[Number(d.bound)]=el.value;
   if(!a.every(clock)||a[0]>=a[1]||a[1]>=a[2]){
    el.value=prefs.dayTimes[d.bound];alert(ct('Morning must start before afternoon, and afternoon before evening.','Ранок має починатися раніше за день, а день — раніше за вечір.'));return
   }
   if(!readFailed)writeData(state,{...prefs,dayTimes:a});render();return
  }
  if(d.clock===undefined&&d.period===undefined)return;
  const row=el.closest('[data-day-id]');
  if(d.period!==undefined)update(row,{part8:Number(el.value),at8:''});
  else if(clock(el.value))update(row,{part8:phase(el.value),at8:el.value});
  else update(row,{part8:Number(row.querySelector('select').value),at8:''})
 });
 document.addEventListener('click',e=>{
  const b=e.target.closest('[data-time-action]');if(!b||!b.dataset.timeAction)return;
  const row=b.closest('[data-day-id]'),i=Number(row.querySelector('select').value);
  if(b.dataset.timeAction==='clear'){update(row,{at8:'',part8:i});return}
  const el=document.createElement('input');el.type='time';el.dataset.clock='';el.setAttribute('aria-label',ct('Exact time','Точний час'));
  b.replaceWith(el);const cancel=document.createElement('button');cancel.type='button';cancel.dataset.timeAction='clear';cancel.textContent='×';cancel.setAttribute('aria-label',t('Скасувати'));el.after(cancel);el.focus();try{el.showPicker?.()}catch{}
 });
 return {page,list,part,order,names}
})();

const weeklyReview=(()=>{
const L=(uk,en)=>prefs.lang==='uk'?uk:en,day=()=>today();
let report=false,week=0,pick=-1;
const button=(act,text,arg='',cls='')=>`<button type="button" class="e-btn ${cls}" data-eight="${act}" data-arg="${esc(String(arg))}">${text}</button>`;
const hint=s=>`<p class="e-hint">${s}</p>`, row=(a,b)=>`<div class="e-row">${a}${b}</div>`;
const sum=(xs,fn)=>xs.reduce((n,x)=>n+fn(x),0);
function reviewDay(k,hs){
 let n=0,total=0;
 for(const h of hs){
  if(!flexible(h,k)){
   if((!planned(h,k)&&amount(h,k)===0)||neutral(h,k))continue;
   if(isBreak(h)&&breakStatus(h,k)==='none')continue;
   total++;if(done(h.id,k))n++;
  }else{
   const a=assessment(h,k);
   if(a&&!a.pending){total++;if(a.ok)n++}
  }
 }
 return {n,total,p:total?Math.round(n*100/total):0}
}
function summary(start,len,hs){
 const days=Array.from({length:len},(_,i)=>{const k=dateKey(shift(start,i));return {k,...(k<=day()?reviewDay(k,hs):{total:0,n:0,p:0})}});
 const n=sum(days,x=>x.n),total=sum(days,x=>x.total);
 return {days,n,total,p:total?Math.round(n*100/total):null,perfect:days.filter(x=>x.k<day()&&x.total&&x.n===x.total).length}
}
let insightCache;
function insights(end,hs){
 const key=JSON.stringify([dateKey(end),prefs.lang,statFilter,hs,state.logs,state.counts,state.statuses]);
 if(insightCache?.key!==key)insightCache={key,value:computeInsights(end,hs)};
 return insightCache.value
}
function computeInsights(end,hs){
 const from=shift(end,-27),rows=hs.map(h=>({h,a:summary(from,28,[h]),b:summary(shift(from,-28),28,[h])})).filter(x=>x.a.total>=5).sort((x,y)=>y.a.p-x.a.p);
 const best=rows[0],rise=rows.filter(x=>x.b.total>=5&&x.a.p>x.b.p).sort((x,y)=>(y.a.p-y.b.p)-(x.a.p-x.b.p))[0];
 let notes=[];
 const note=(symbol,title,name,detail)=>`<div class="note85"><span aria-hidden="true">${symbol}</span><div><small>${title}</small><b>${esc(name)}</b>${hint(detail)}</div></div>`
 if(best)notes.push(note(sym(best.h),L('Найстабільніша звичка','Most consistent'),best.h.name,best.a.n+' / '+best.a.total+' · '+best.a.p+'% · '+L('за 28 днів','over 28 days')))
 if(rise)notes.push(note(sym(rise.h),L('Найбільший приріст','Most improved'),rise.h.name,rise.b.p+'% → '+rise.a.p+'% · '+L('два періоди по 28 днів','two 28-day periods')))
 const w=summary(shift(end,-55),56,hs).days;
 const byday=Array.from({length:7},(_,i)=>w.filter((x,j)=>j%7===i&&x.total)).filter(a=>a.length>=5).map(a=>({k:a[0].k,p:Math.round(sum(a,x=>x.n)*100/sum(a,x=>x.total))})).sort((x,y)=>x.p-y.p);
 if(byday.length===7&&byday[0].p<byday[6].p)notes.push(note(icon('stats'),L('Найнижче виконання','Lowest completion'),fmt(parseDate(byday[0].k),{weekday:'long'}),byday[0].p+'% · '+L('за 8 тижнів','over 8 weeks')))
 return notes.join('')||hint(L('Потрібно щонайменше 5 оцінених цілей однієї звички за 28 днів.','At least 5 assessed goals for one habit over 28 days are needed.'))
}
let monthly89=false
function stats(){
 const title=monthly89?L('Огляд місяця','Monthly review'):L('Огляд тижня','Weekly review')
 if(!report)return `<div class="eight tabs89">${button('review',L('Тиждень','Week')+' ↗')}${button('monthly',L('Місяць','Month')+' ↗')}</div>`
 const now=new Date(),month=n=>new Date(now.getFullYear(),now.getMonth()+week+n,1,12)
 const start=monthly89?month(0):shift(now,-((now.getDay()+6)%7)+week*7)
 const end=monthly89?shift(month(1),-1):shift(start,6),size=monthly89?end.getDate():7
 const len=week===0?(monthly89?now.getDate():(now.getDay()+6)%7+1):size
 const previous=monthly89?month(-1):shift(start,-7)
 const prevLen=monthly89?(week===0?Math.min(len,shift(start,-1).getDate()):shift(start,-1).getDate()):len
 const hs=group89();
 const group=hs.length?hs:state.habits;
 const a=summary(start,size,group),b=summary(previous,prevLen,group),d=a.days[pick<0||pick>=len?len-1:pick];
 const date=x=>fmt(x,{day:'numeric',month:'short'}),pct=v=>v===null?'—':v+'%';
 const delta=a.p===null||b.p===null?null:a.p-b.p
 const past=week===0?shift(now,-1):end
 const label=statFilter==='all'&&cat89?esc(categories().find(c=>c.id===cat89)?.name||''):group.length===1?esc(group[0].name):t('Усі звички')
 return `<section class="eight e-report report85">
 <div class="title85"><div><h2>${title}</h2><small>${label}</small></div>
 <div class="e-week-nav"><button type="button" class="e-btn" data-eight="prev" aria-label="${monthly89?L('Попередній місяць','Previous month'):L('Попередній тиждень','Previous week')}">${arrow89(false)}</button><b>${monthly89?fmt(start,{month:'long',year:'numeric'}):date(start)+' – '+date(end)+' · '+end.getFullYear()}</b><button type="button" class="e-btn" data-eight="nextWeek" aria-label="${monthly89?L('Наступний місяць','Next month'):L('Наступний тиждень','Next week')}" ${week>=0?'disabled':''}>${arrow89(true)}</button></div>
 <div>${week<0?button('nowWeek',monthly89?L('Цей місяць','This month'):L('Цей тиждень','This week')):''}<button class="e-btn" type="button" data-eight="review" aria-label="${L('Закрити огляд','Close review')}">×</button></div></div>
 <div class="body85"><div class="sheet85">
 <div class="score85"><div class="wheel85" style="--value:${a.p||0}%"><b>${pct(a.p)}</b></div>
 <div><strong>${a.n} / ${a.total}</strong><small>${L('Виконано цілей','Goals completed')}</small></div>
 <div><strong>${a.perfect}</strong><small>${L('Ідеальні дні','Perfect days')}</small></div></div>
 <div class="compare85">${date(previous)} – ${date(shift(previous,prevLen-1))} · ${pct(b.p)} ${delta===null?'':`<b>${delta>0?'+':''}${delta} ${L('в. п.','pp')}</b>`}</div>
 ${monthly89?`<div class="month89">${Array.from({length:7},(_,i)=>`<small>${fmt(shift(start,i-(start.getDay()+6)%7),{weekday:'short'})}</small>`).join('')}
 ${a.days.map((x,i)=>`<button type="button" data-eight="bar" data-arg="${i}" aria-label="${x.k} · ${x.total?x.p+'%':'—'}" ${x.k>day()?'disabled':''} aria-pressed="${x===d}" style="${i?'':'grid-column:'+((start.getDay()+6)%7+1)+';'}--done:${x.total?x.p:0}%">${i+1}<i></i></button>`).join('')}</div>`:`<div class="plot85">${a.days.map((x,i)=>`<button type="button" data-eight="bar" data-arg="${i}" ${x.k>day()?'disabled':''} aria-pressed="${x===d}" title="${date(parseDate(x.k))} · ${x.n}/${x.total}"><b>${x.total?x.p+'%':'—'}</b><i><u style="height:${x.p}%"></u></i><small>${fmt(parseDate(x.k),{weekday:'short'})}</small><strong>${parseDate(x.k).getDate()}</strong></button>`).join('')}</div>`}
  <div class="chosen85"><b>${fmt(parseDate(d.k),{weekday:'long',day:'numeric',month:'long'})}</b>${d.total?button('date',d.n+' / '+d.total+'　↗',d.k):L('Без цілей','No goals')}</div>
 <small class="guide89">${L('Обери день, а потім натисни результат, щоб відкрити звички.','Select a day, then tap its score to open your habits.')}</small><details><summary>${L('Як рахуємо','How it works')}</summary>
 ${hint(L('Враховано план на сьогодні. Паузи, старі нейтральні пропуски та відкриті гнучкі цілі не враховано. Ідеальні дні рахуються після завершення дня.','Includes today’s plan. Legacy excused skips, pauses and pending flexible goals are excluded. Perfect days count after the day ends.'))}
 </details></div><aside class="sheet85"><h2>${L('Висновки','Insights')}</h2><small>${L('За завершені дні до','Through')} ${date(past)}</small>${insights(past,group)}</aside></div></section>`
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-eight]');if(!b)return;
 const x=b.dataset.arg,i=Number(x);
 switch(b.dataset.eight){
 case 'monthly':case 'review':monthly89=b.dataset.eight==='monthly';week=0;pick=-1;report=!report;render();$('main').scrollTop=0;break;
 case 'nowWeek':week=0;pick=-1;render();break;
 case 'prev':case 'nextWeek':week=Math.min(0,week+(b.dataset.eight==='prev'?-1:1));pick=-1;render();break;
 case 'bar':if(monthly89&&week===0&&i>=new Date().getDate())return;if(!monthly89&&week===0&&i>(new Date().getDay()+6)%7)return;pick=i;{document.querySelector('#view')?.classList?.remove('review-reveal');const review=document.querySelector('.e-report');if(review&&review.matches?.('.e-report')){const expanded=review.querySelector('details')?.open;review.outerHTML=stats();const next=document.querySelector('.report85');if(expanded)next.querySelector('details').open=true;if(e.detail===0)next.querySelector('[aria-pressed=true]')?.focus({preventScroll:true})}else render()}break;
 case 'date':report=false;tab='today';selected=parseDate(x);render();$('main').scrollTop=0;break
 }
});
return {stats};
})();
// Shared by the browser lock and the preview API. Only ES256, verified users.
const wa83=(()=>{
 const enc=new TextEncoder();
 const pack=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
 function bytes(s){
   if(typeof s!=='string'||!s.length||s.length>4096||!/^[a-zA-Z0-9_-]+$/.test(s))throw Error('format');
   const v=Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
   if(pack(v)!==s)throw Error('encoding');
   return v
 }
 function signature(d){
   if(d[0]!==48||d[1]!==d.length-2)throw Error('signature');
   let i=2;const out=new Uint8Array(64);
   for(let end of [32,64]){
     if(d[i++]!==2)throw Error('integer');
     let n=d[i++];if(n<1||n>33||i+n>d.length||d[i]>127)throw Error('length');
     if(d[i]===0&&n>1){if(d[i+1]<128)throw Error('padding');i++;n--}
     if(n>32)throw Error('size');out.set(d.subarray(i,i+n),end-n);i+=n
   }
   if(i!==d.length)throw Error('extra');return out
 }
 async function verify(record,p,challenge,origin){
   try{
     if(!record||!p||!record.cid||record.cid!==p.cid)return false;
     bytes(p.cid);
     const cd=bytes(p.client),c=JSON.parse(new TextDecoder().decode(cd)),a=bytes(p.auth);
     if(c.type!=='webauthn.get'||c.origin!==origin||c.crossOrigin||c.challenge!==challenge||a.length<37||(a[32]&5)!==5)return false;
     const digest=x=>crypto.subtle.digest('SHA-256',x);
     if(pack(a.slice(0,32))!==pack(await digest(enc.encode(new URL(origin).hostname))))return false;
     const key=await crypto.subtle.importKey('spki',bytes(record.pub),{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
     return await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,signature(bytes(p.sig)),new Uint8Array([...a,...new Uint8Array(await digest(cd))]))
   }catch{return false}
 }
 return {pack,bytes,verify}
})();
const device83=(()=>{
 const supported=()=>window.isSecureContext&&!!window.PublicKeyCredential&&!!navigator.credentials?.create&&!!navigator.credentials?.get;
 const random=()=>crypto.getRandomValues(new Uint8Array(32));
 const nonce=()=>wa83.pack(random());
 async function make(name,local){
   if(!supported())throw Error('unsupported');
   const c=await navigator.credentials.create({publicKey:{
     rp:{name:'Habit Tracker'},user:{id:random(),name,displayName:name},
     challenge:random(),pubKeyCredParams:[{type:'public-key',alg:-7}],timeout:60000,
     authenticatorSelection:{userVerification:'required',residentKey:local?'discouraged':'required',...(local?{authenticatorAttachment:'platform'}:{requireResidentKey:true})},
     attestation:'none'
   }});
   const pub=c?.response.getPublicKey?.();if(!pub)throw Error('unsupported');
   return {cid:wa83.pack(c.rawId),pub:wa83.pack(pub)}
 }
 async function sign(challenge,cid){
   const c=await navigator.credentials.get({publicKey:{challenge:wa83.bytes(challenge),userVerification:'required',timeout:60000,
     ...(cid?{allowCredentials:[{type:'public-key',id:wa83.bytes(cid)}]}:{})}});
   return {cid:wa83.pack(c.rawId),auth:wa83.pack(c.response.authenticatorData),client:wa83.pack(c.response.clientDataJSON),sig:wa83.pack(c.response.signature)}
 }
 async function prove(use,username,cid){
   const r=await fetch('/api/auth',{method:'POST',headers:{'X-HT-Security':'1','Content-Type':'application/json'},body:JSON.stringify({action:'challenge',use,username})});
   const a=await r.json();if(!a.ok)throw Error(a.error);
   return {nonce:a.nonce,exp:a.exp,proof:await sign(a.challenge,cid)}
 }
 return {make,nonce,sign,prove,supported}
})();
/* v0.8.3 — optional local privacy screen. Not encryption or server authentication. */
const tile83=(id,label,sub,color,path)=>`<button type="button" class="sTile" data-screen="${id}"><span style="background:${color}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="${path}"/></svg></span><div><b>${label}</b><small>${sub}</small></div><i aria-hidden="true"></i></button>`;
const key83='M14 14a6 6 0 1 0-4-4l-7 7v4h4v-3h3v-2zM16 8h.1';
const lock83='M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3';
const face83='M3 8V4h5M16 4h5v4M21 16v4h-5M8 20H3v-4M8 9v1m8-1v1M12 9v4h-1M8 15q4 4 8 0';
const back83=()=>`<button type="button" class="sBack" data-screen="home">‹　${ct('Back','Назад')}</button>`;
const htPrivacy83=(()=>{
 'use strict';
 const STORE='habit-tracker-privacy-screen-v1', WAIT='habit-tracker-privacy-wait-v1';
 const T=(en,uk)=>ct(en,uk), esc83=s=>esc(String(s));
 const enc=new TextEncoder(), rounds=600000, delays=[0,1,5,15,30,-1];
 const hex=a=>Array.from(a,x=>x.toString(16).padStart(2,'0')).join('');
 const random=n=>hex(crypto.getRandomValues(new Uint8Array(n)));
 const valid=(kind,v)=>typeof v==='string'&&(kind==='pin4'?/^\d{4}$/.test(v):kind==='pin6'?/^\d{6}$/.test(v):kind==='password'&&[...v].length>=8&&[...v].length<=128&&enc.encode(v).length<=512);
 const recoveryText=v=>String(v||'').replace(/[\s-]/g,'').toUpperCase();
 async function derive(kind,value,salt){
  const key=await crypto.subtle.importKey('raw',enc.encode('habit-tracker-local-v1\0'+kind+'\0'+value),'PBKDF2',false,['deriveBits']);
  return hex(new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:enc.encode(salt),iterations:rounds},key,256)));
 }
 function equal(a,b){if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let x=0;for(let i=0;i<a.length;i++)x|=a.charCodeAt(i)^b.charCodeAt(i);return x===0}
 async function make(kind,value,minutes,cover){
  if(!valid(kind,value)||!delays.includes(minutes))throw Error('invalid');
  const salt=random(16),rs=random(16),code=random(16).toUpperCase();
  return {config:{v:1,kind,salt,hash:await derive(kind,value,salt),rs,recovery:await derive('recovery',code,rs),minutes,cover:!!cover},code:code.match(/.{8}/g).join('-')};
 }
 function load(){try{const raw=localStorage.getItem(STORE);if(!raw)return null;const c=JSON.parse(raw);if(c.v!==1||!['pin4','pin6','password'].includes(c.kind)||!delays.includes(c.minutes)||typeof c.cover!=='boolean'||!['salt','rs'].every(k=>/^[a-f0-9]{32}$/.test(c[k]))||!['hash','recovery'].every(k=>/^[a-f0-9]{64}$/.test(c[k])))throw Error();return c}catch{return {invalid:true}}}
 let cfg=load(),locked=false,busy=false,hiddenAt=0,last=Date.now(),lockBox,settingsBox,timer;
 function set(c){if(c)localStorage.setItem(STORE,JSON.stringify(c));else localStorage.removeItem(STORE);cfg=c;localStorage.removeItem(WAIT)}
 function wait(){try{const w=JSON.parse(localStorage.getItem(WAIT)||'{}');return {n:Math.max(0,Math.min(30,Number(w.n)||0)),until:Math.max(0,Number(w.until)||0)}}catch{return {n:0,until:0}}}
 function failed(){const w=wait(),n=w.n+1;localStorage.setItem(WAIT,JSON.stringify({n,until:Date.now()+Math.min(300000,n<5?0:30000*2**Math.min(n-5,4))}))}
 const supported=()=>!!globalThis.crypto?.subtle;
 function mask(on){document.documentElement.toggleAttribute('data-ht83-mask',on);if(on)for(const el of document.querySelectorAll('input[type=password]'))if(!el.closest('#ht83-lock'))el.value=''}
 function lock(){if(!cfg||locked)return;locked=true;clearTimeout(timer);mask(true);if(settingsBox?.open)settingsBox.close();drawLock(false)}
 function unlock(){locked=false;lockBox?.close();lockBox?.remove();lockBox=null;mask(false);last=Date.now();schedule();render()}
 function schedule(){clearTimeout(timer);if(!cfg||cfg.invalid||locked||cfg.minutes<=0)return;timer=setTimeout(lock,Math.max(0,last+cfg.minutes*60000-Date.now()))}
 function activity(e){if(!e.isTrusted||locked||document.hidden)return;last=Date.now();schedule()}
 function field(label,name,kind){const pin=kind==='pin4'||kind==='pin6';return `<label>${label}<input name="${name}" type="password" required autocomplete="off" spellcheck="false" autocapitalize="none" ${pin?`inputmode="numeric" maxlength="${kind==='pin4'?4:6}"`: 'maxlength="128"'}></label>`}
 function drawLock(recover){
  if(!lockBox){lockBox=document.createElement('dialog');lockBox.id='ht83-lock';lockBox.setAttribute('aria-modal','true');document.body.append(lockBox);lockBox.addEventListener('cancel',e=>e.preventDefault());}
  lockBox.innerHTML=`<div class="ht83-lockcard"><div class="ht83-icon">${icon('shield')}</div><h1>Habit Tracker</h1><h2>${T(recover?'Recover local lock':'App locked',recover?'Відновлення локального коду':'Застосунок заблоковано')}</h2>${cfg?.invalid?`<p>${T('Lock settings cannot be read. Your data has not been erased. Restore the previous app version or recover your data from backup.','Налаштування блокування не читаються. Дані не видалено. Віднови попередню версію або дані з резервної копії.')}</p>`:`<form>${field(T(recover?'Local recovery code':cfg.kind==='password'?'App password':'PIN',recover?'Локальний код відновлення':cfg.kind==='password'?'Пароль застосунку':'PIN'),'secret',recover?'password':cfg.kind)}<button class="primary" type="submit">${T(recover?'Recover':'Unlock',recover?'Відновити':'Розблокувати')}</button></form><button class="settings-action" type="button" data-recover>${T(recover?'Back to unlock':'Forgot local code?',recover?'Назад':'Забули локальний код?')}</button><p role="status" aria-live="polite"></p><small>${T('This screen protects against casual viewing, not access to browser storage.','Екран захищає від випадкового перегляду, але не від доступу до сховища браузера.')}</small>`}</div>`;
  if(!lockBox.open)lockBox.showModal();
  lockBox.querySelector('[data-recover]')?.addEventListener('click',()=>{if(!busy)drawLock(!recover)});
  const form=lockBox.querySelector('form');if(!form)return;
  if(!recover&&cfg?.bio&&device83.supported()){
    const bio=document.createElement('button');bio.type='button';bio.className='settings-action';
    bio.textContent=T('Unlock with device','Розблокувати пристроєм');form.after(bio);
    bio.onclick=async()=>{
      if(busy)return;busy=true;const c=cfg,challenge=device83.nonce();
      try{
        const proof=await device83.sign(challenge,c.bio.cid);
        if(c===cfg&&locked&&!document.hidden&&await wa83.verify(c.bio,proof,challenge,location.origin)&&c===cfg){localStorage.removeItem(WAIT);unlock()}
      }catch{if(lockBox)lockBox.querySelector('[role=status]').textContent=T('Use your local code or try again.','Введи локальний код або спробуй ще раз.')}
      finally{busy=false}
    }
  }
  form.onsubmit=async e=>{e.preventDefault();e.stopPropagation();if(busy||!cfg||cfg.invalid)return;const v=form.elements.secret.value;form.elements.secret.value='';const status=lockBox.querySelector('[role=status]');
   if(wait().until>Date.now()){status.textContent=T('Too many attempts. Try again later.','Забагато спроб. Повтори пізніше.');return}
   const current=cfg;busy=true;form.querySelector('button').disabled=true;
   try{const actual=recover?await derive('recovery',recoveryText(v),current.rs):await derive(current.kind,v,current.salt);
    if(current!==cfg)return;
    if(!equal(actual,recover?current.recovery:current.hash)){failed();status.textContent=T('Incorrect code.','Неправильний код.');return}
    if(recover){set(null);unlock();alert(T('Local lock disabled. Your habits and account have not changed. Set a new lock in Privacy & Security.','Локальне блокування вимкнено. Звички та акаунт не змінено. Налаштуй новий код у «Конфіденційність і безпека».'))}
    else{localStorage.removeItem(WAIT);unlock()}
   }catch{status.textContent=T('Could not unlock. Data has not been deleted.','Не вдалося розблокувати. Дані не видалено.')}finally{busy=false;form.querySelector('button').disabled=false}
  }
 }
 function saveFile(text,name){const url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)}
 function open(){if(locked||settingsBox?.open)return;settingsBox=document.createElement('dialog');settingsBox.id='ht83-settings';document.body.append(settingsBox);
  const box=settingsBox;
  box.addEventListener('close',refreshSecurity90)
  function draw(page='home'){
   const c=cfg,home=page==='home',code=page==='code',timing=page==='time';
   const delay=m=>m===-1?T('Manual','Вручну'):m===0?T('When minimized','При згортанні'):m+T(' min',' хв');
   const method=k=>k==='password'?T('Password','Пароль'):'PIN · '+(k==='pin4'?4:6)+T(' digits',' цифр');
   const name={home:T('App lock','Блокування'),code:c?T('Change code','Змінити код'):T('Set up a code','Створити код'),bio:'Face ID / Touch ID',time:T('Auto-lock','Автоблокування'),off:T('Turn off lock','Вимкнути блокування')};
   box.innerHTML=`<button class="settings-back" type="button" ${home?'data-close':'data-screen="home"'}>${icon('back')}${home?T('Security','Безпека'):name.home}</button><h1>${name[page]}</h1><p role="status" aria-live="polite"></p><section></section>`;
   box.scrollTop=0;if(box.open)document.querySelector("main").scrollTop=0;
   const section=box.querySelector('section');
   if(c?.invalid||!supported()){section.textContent=T('Unavailable in this browser','Недоступно в цьому браузері');return}
   if(home){
    section.innerHTML=`<div class="sLead"><small>${T('On this device','На цьому пристрої')}</small><strong>${c?method(c.kind):T('Lock is off','Блокування вимкнено')}</strong>${c?`<button data-lock-now>${T('Lock now','Заблокувати зараз')}</button>`:''}</div>
    <div class="sList">${tile83('code',name.code,c?T('PIN or password','PIN або пароль'):T('Start here · PIN or password','Почни тут · PIN або пароль'),'#3478eb',lock83)}
    ${c?tile83('bio',name.bio,c.bio?T('On','Увімкнено'):T('Off','Вимкнено'),'#12866e',face83)+tile83('time',name.time,delay(c.minutes),'#8662d7','M12 3a9 9 0 1 0 .01 0M12 7v5l4 2'):''}</div>
    <p class="hint">${c?T('The screen lock does not encrypt saved data.','Блокування екрана не шифрує збережені дані.'):T('Set a code to use Face ID or Touch ID. Saved data stays unencrypted.','Створи код, щоб увімкнути Face ID або Touch ID. Дані залишаться незашифрованими.')}</p>
    ${c?`<button class="sDanger" data-screen="off">${name.off}</button>`:''}`;
    return
   }
   section.innerHTML=`<form data-config>
   ${c?field(T('Current app code','Поточний код застосунку'),'current',c.kind):''}
   ${code?`<label>${T('Choose a method','Спосіб блокування')}<select name="kind">${['pin4','pin6','password'].map(k=>`<option value="${k}" ${(c?.kind||'pin6')===k?'selected':''}>${method(k)}</option>`).join('')}</select></label><div data-fields></div><p class="hint">${T('Passwords need 8–128 characters. Save the new recovery code on the next screen.','Для пароля потрібно 8–128 символів. На наступному екрані збережи новий код відновлення.')}</p><button class="primary">${T('Continue','Далі')}</button>`:timing?`<label>${T('Lock automatically','Коли блокувати')}<select name="minutes">${delays.map(m=>`<option value="${m}" ${c.minutes===m?'selected':''}>${delay(m)}</option>`).join('')}</select></label><label class="ht83-check"><input name="cover" type="checkbox" ${c.cover?'checked':''}>${T('Hide in app switcher when possible','Ховати вміст при згортанні, якщо можливо')}</label><button class="primary">${T('Save','Зберегти')}</button>`:page==='off'?`<p>${T('Anyone using this device will be able to open the tracker.','Кожен, хто користується пристроєм, зможе відкрити застосунок.')}</p><button type="button" data-disable class="sDanger">${name.off}</button>`:`<p class="hint">${T('Your device chooses Face ID, Touch ID or its screen code.','Пристрій запропонує Face ID, Touch ID або свій код.')}</p>`}</form>`;
   const f=box.querySelector('form');
   if(code){const fields=()=>{const k=f.elements.kind.value;f.querySelector('[data-fields]').innerHTML=field(T('New code','Новий код'),'secret',k)+field(T('Repeat code','Повтори код'),'repeat',k)};fields();f.elements.kind.onchange=fields}
   const note=s=>{box.querySelector('[role=status]').textContent=s};
   if(page==='bio'&&!device83.supported()) f.innerHTML='<p>'+T('Unavailable in this browser','Недоступно в цьому браузері')+'</p>';
   if(page==='bio'&&device83.supported()){
     const bio=document.createElement('button');bio.type='button';bio.className='settings-action';
bio.textContent=c.bio?T('Disable','Вимкнути'):T('Enable','Увімкнути');bio.className='primary';f.append(bio);
     bio.onclick=async()=>{
       if(busy||locked)return;busy=true;
       try{
         if(!await verifyCurrent()||c!==cfg||locked)return;
         const key=c.bio?null:await device83.make('Habit Tracker · Local',true);
         if(c===cfg&&!locked&&box.open){set({...c,bio:key});draw()}
       }catch{note(T('Device verification unavailable or cancelled.','Підтвердження недоступне або скасоване.'))}
       finally{busy=false}
     };
   }
   async function verifyCurrent(){if(!cfg)return true;if(wait().until>Date.now()){note(T('Too many attempts. Try later.','Забагато спроб. Повтори пізніше.'));return false}const v=f.elements.current.value;f.elements.current.value='';if(!equal(await derive(cfg.kind,v,cfg.salt),cfg.hash)){failed();note(T('Incorrect current code.','Неправильний поточний код.'));return false}return true}
   f.onsubmit=async e=>{e.preventDefault();e.stopPropagation();if(busy||locked)return;if(timing){busy=true;try{if(await verifyCurrent()&&box.open&&!locked&&cfg===c){set({...c,minutes:+f.elements.minutes.value,cover:f.elements.cover.checked});last=Date.now();schedule();draw()}}catch{note(T('Cannot save','Не вдалося зберегти'))}finally{busy=false}return}if(!code)return;const k=f.elements.kind.value,v=f.elements.secret.value,rep=f.elements.repeat.value,m=c?.minutes??0,cover=c?.cover??true;if(v!==rep||!valid(k,v)){note(T('Codes must match and satisfy the selected method.','Коди мають збігатися та відповідати вибраному методу.'));return}busy=true;try{if(!await verifyCurrent()||locked||!box.open)return;const next=await make(k,v,m,cover);if(locked||!box.open)return;if(c?.bio)next.config.bio=c.bio;box.scrollTop=0;f.reset();box.querySelector('section').innerHTML=`<b>${T('Save this local recovery code','Збережи локальний код відновлення')}</b><p>${T('It is shown only once. The lock changes only when you confirm. This is NOT the cloud-account recovery code.','Він показується лише раз. Блокування зміниться лише після підтвердження. Це НЕ код відновлення хмарного акаунта.')}</p><code data-secret>${next.code}</code><button class="settings-action" data-save>${T('Download recovery code','Завантажити резервний код')}</button><button class="primary" data-confirm>${T('I saved the code · enable','Код збережено · увімкнути')}</button><button class="settings-action" data-cancel>${T('Cancel','Скасувати')}</button>`;
    box.querySelector('[data-save]').onclick=()=>saveFile('Habit Tracker — local screen recovery (this browser only)\n'+next.code+'\n','Habit-Tracker-local-recovery.txt');box.querySelector('[data-confirm]').onclick=()=>{if(locked||!box.open)return;try{set(next.config);last=Date.now();schedule();draw();render()}catch{note(T('Could not save settings.','Не вдалося зберегти налаштування.'))}};box.querySelector('[data-cancel]').onclick=()=>draw();
   }catch{note(T('Could not prepare lock.','Не вдалося налаштувати блокування.'))}finally{busy=false}};
   f.querySelector('[data-disable]')?.addEventListener('click',async()=>{if(busy||locked)return;busy=true;try{if(await verifyCurrent()&&box.open&&!locked){set(null);clearTimeout(timer);draw();render()}}catch{note(T('Could not save settings.','Не вдалося зберегти налаштування.'))}finally{busy=false}});
  }
  box.addEventListener('click',e=>{const a=e.target.closest('[data-screen]');if(a&&!busy){draw(a.dataset.screen);return}if(e.target.closest('[data-close]')&&!busy)box.close();if(e.target.closest('[data-lock-now]')&&!busy)lock()});box.addEventListener('cancel',e=>{const a=e.target.closest('[data-screen]');if(a&&!busy){draw(a.dataset.screen);return}if(busy)e.preventDefault()});box.addEventListener('close',()=>{box.replaceChildren();box.remove();settingsBox=null});draw();showSecurityPage(box,()=>busy);
 }
 function init(){
  const css=document.createElement('style');css.textContent=`html[data-ht83-mask] body>:not(#ht83-lock):not(script):not(style),html[data-ht83-mask] dialog:not(#ht83-lock)::backdrop{visibility:hidden!important}html[data-ht83-mask] body{background:#121214!important}#ht83-lock{border:0;background:#121214;color:#fff;position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:24px;box-sizing:border-box;overflow:auto;overscroll-behavior:contain}#ht83-lock::backdrop{background:#121214}#ht83-lock .ht83-lockcard{max-width:390px;margin:12vh auto 0;display:grid;gap:14px;text-align:center}#ht83-lock h1,#ht83-lock h2{margin:0}#ht83-lock form,#ht83-settings form{display:grid;gap:12px}#ht83-lock input{width:100%;box-sizing:border-box;text-align:center;font-size:22px;background:#29292e;color:#fff;border:1px solid #777;border-radius:14px;padding:12px}#ht83-lock button{padding:12px;border-radius:14px}#ht83-lock .primary{background:#fff;color:#151515}#ht83-lock .settings-action{background:#29292e;color:#fff}#ht83-lock small{color:#b8b8bd}#ht83-lock .ht83-icon svg{width:52px;height:52px}#ht83-settings{width:min(92vw,520px);max-height:85dvh;overflow:auto;border-radius:24px;padding:20px}#ht83-settings header{display:flex;align-items:center;justify-content:space-between;gap:8px}#ht83-settings h2{margin:0}#ht83-settings section{display:grid;gap:12px;padding:14px 0;border-top:1px solid #8884}#ht83-settings label{display:grid;gap:6px}#ht83-settings .ht83-check{display:flex;align-items:center;gap:8px}#ht83-settings code{display:block;padding:14px;overflow-wrap:anywhere;font-size:17px;user-select:all}#ht83-settings button{min-height:42px}#ht83-settings input:not([type=checkbox]),#ht83-settings select{width:100%;box-sizing:border-box}`;document.head.append(css);
  lockRow85=()=>`<button class="settings-row" data-ht83-open><span class="settings-icon" style="--section-color:#397b9b">${icon('lock85')}</span><span class="settings-text"><b>${T('App lock','Блокування застосунку')}</b><small>${cfg&&!cfg.invalid?T('On · Manage lock','Увімкнено · Керувати'):T('Set up a PIN or password','Створити PIN або пароль')}</small></span><span class="settings-chevron">${icon('chevron')}</span></button>`;
  document.addEventListener('click',e=>{if(e.target.closest('[data-ht83-open]')){e.preventDefault();e.stopPropagation();open()}},true);
  for(const ev of ['pointerdown','keydown','touchstart'])document.addEventListener(ev,activity,{passive:true});
  document.addEventListener('visibilitychange',()=>{if(!cfg)return;if(document.hidden){hiddenAt=Date.now();if(cfg.cover)mask(true);if(cfg.minutes===0)lock()}else{if(!locked&&cfg.minutes>=0&&hiddenAt&&Date.now()-hiddenAt>=cfg.minutes*60000)lock();if(!locked){mask(false);last=Date.now();schedule()}hiddenAt=0}});
  window.addEventListener('pagehide',()=>{if(cfg?.cover)mask(true);if(cfg?.minutes===0)lock()});window.addEventListener('pageshow',()=>{if(cfg&&!locked&&!document.hidden)mask(false)});
  window.addEventListener('storage',e=>{if(e.key===STORE){cfg=load();if(cfg){if(locked)drawLock(false);else lock()}else if(locked)unlock()}});
  if(cfg)lock();
 }
 return {init};
})();

/* Account security preview. No account secret is saved in browser storage. */
const htAccount83=(()=>{
 'use strict';
 const tr=(en,uk)=>ct(en,uk), E=s=>esc(String(s??''));
 const DEVICE='habit-tracker-security-device-v1', LOC='habit-tracker-security-location-v1';
 let current=null,cache=null,box=null,busy=false,pending=false,last=0,alerted=new Set();
 function account(){const u=cloudEnabled&&cloud.user;if(!u||activeCloudProfile&&activeCloudProfile!==u.id)return null;return u}
 function device(){try{let d=localStorage.getItem(DEVICE);if(!/^[a-f0-9]{32}$/.test(d||'')){d=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');localStorage.setItem(DEVICE,d)}return d}catch{return null}}
 function loc(){try{return localStorage.getItem(LOC)==='1'}catch{return false}}
 const field=(label,name,kind='text',attrs='')=>`<label>${label}<input name="${name}" type="${kind}" required ${attrs} autocapitalize="none" spellcheck="false"></label>`;
 const pass=label=>field(label,'password','password','autocomplete="current-password" maxlength="128"');
 const btn=(act,label,cls='settings-action')=>`<button type="button" data-ht83-action="${act}" class="${cls}">${label}</button>`;
 const date=n=>new Date(n*1000).toLocaleString(prefs.lang==='uk'?'uk-UA':'en-GB',{dateStyle:'medium',timeStyle:'short'});
 const masked=()=>document.documentElement.hasAttribute('data-ht83-mask');
 function message(e){const dict={NotAllowedError:tr('Verification cancelled','Підтвердження скасовано'),kit_required:tr('Save a recovery kit first','Спершу збережи резервний комплект'),invalid_credentials:tr('Key verification failed','Ключ не підтверджено'),bad_code:tr('Invalid or already-used code.','Недійсний або вже використаний код.'),wrong_password:tr('Incorrect password.','Неправильний пароль.'),try_later:tr('Too many attempts. Try later.','Забагато спроб. Повтори пізніше.'),invalid_fields:tr('Check the fields.','Перевір поля.'),not_authenticated:tr('Sign in again.','Увійди знову.'),account_changed:tr('The account changed. Try again.','Акаунт змінився. Повтори спробу.'),change_required:tr('Change your password first.','Спочатку зміни пароль.'),forbidden:tr('Not permitted.','Доступ заборонено.')};return dict[e?.message]||tr('Security service unavailable.','Сервіс безпеки недоступний.')}
 async function call(action,data={},id=account()?.id){const r=await fetch('/api/auth',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'X-HT-Security':'1','Content-Type':'application/json'},body:JSON.stringify({action,...data,...(id?{account:id}:{})})});let b;try{b=await r.json()}catch{throw Error('server_unavailable')}if(!r.ok||!b.ok)throw Error(b.error||'server_unavailable');return b}
 function file(text,name){const url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)}
 function row(x,alertOnly=false){const unknown=tr('Unknown','Невідомо');return `<article class="ht83-device"><b>${E(x.platform||unknown)} · ${E(x.browser||unknown)}</b><small>${E(date(x.started))}</small><small>${tr('Approx. place at first observation','Приблизне місце при першій перевірці')}: ${E([x.city,x.country].filter(Boolean).join(', ')||unknown)}</small><small>${x.current?tr('This session','Поточна сесія'):x.active?tr('Active','Активна'):tr('Ended','Завершена')}</small>${x.alert&&!x.current?`<div class="ht83-actions">${btn('ack:'+x.key,tr('This was me','Це був я'))}${btn('reject:'+x.key,tr('This was not me','Це був не я'))}</div>`:!alertOnly&&x.active&&!x.current?btn('end:'+x.key,tr('End session','Завершити сесію')):''}</article>`}
 function note(s){const el=box?.querySelector('[role=status]');if(el)el.textContent=s}
 function close(){if(box?.open)box.close()}
 function title(s){box.querySelector('h1,h2').textContent=s}
 function body(s){box.querySelector('section').innerHTML=s}
 function draw(mode='overview',item){if(!box)return;if(box.classList.contains('securityPage'))document.querySelector('main').scrollTop=0;box.scrollTop=0;note('');const u=account();
  if(mode==='recovery'||!u){title(tr('Emergency Recovery Kit','Резервні коди акаунта'));body(`<p>${tr('Use one of your ten saved account codes to reset your password. This is not the local screen recovery code. All active sessions will be signed out.','Використай один із десяти збережених кодів акаунта, щоб відновити пароль. Це не код локального екрана. Усі активні сеанси буде завершено.')}</p><form data-ht83-form="recover_kit">${field(tr('Username','Логін'),'username','text','autocomplete="username" maxlength="32"')}${field(tr('Recovery code','Резервний код'),'code','password','autocomplete="off" maxlength="40"')}${field(tr('New password (8+ characters)','Новий пароль (від 8 символів)'),'next','password','autocomplete="new-password" minlength="8" maxlength="128"')}${field(tr('Repeat password','Повтори пароль'),'repeat','password','autocomplete="new-password" minlength="8" maxlength="128"')}<button class="primary" type="submit">${tr('Reset password','Відновити пароль')}</button></form>`);return}
  if(mode==='alert'&&item){title(tr('New account login','Новий вхід в акаунт'));body(`<p>${tr('A new or unrecognized session was detected. Device and location details are approximate and may be unavailable.','Виявлено новий або нерозпізнаний сеанс. Дані пристрою та місце приблизні й можуть бути недоступними.')}</p>${row(item,true)}`);return}
  title(tr('Account security','Безпека акаунта'));
  const kit=cache?.kit||{remaining:0,total:0},history=cache?.history||[];

  const labels={key:tr('Passkey','Ключ доступу'),kit:tr('Recovery codes','Резервні коди'),sessions:tr('Devices and logins','Пристрої та входи'),owner:tr('Help a user','Допомогти користувачу')};
  if(labels[mode]){
    title(labels[mode]);
    body((['security90','owner'].includes(settingsSection)?'':back83())+({key:`
${!cache.key&&!kit.remaining?`<button data-screen="kit" class="settings-action">${tr('Get recovery codes for two-step login','Для входу у два кроки створи резервні коди ›')}</button>`:''}<p class="hint">${tr('One key per account. Changing or resetting the password removes the key and the second step. Save your recovery kit first.','Один ключ на акаунт. Зміна або відновлення пароля вимикає ключ та другий крок. Спочатку збережи резервні коди.')}</p>
${cache.key?'<b>'+ (cache.key.dual?tr('Password + passkey','Пароль + ключ доступу'):tr('Password or passkey','Пароль або ключ доступу'))+'</b>':''}
${device83.supported()?`<form data-ht83-form="${cache.key?'remove':'enroll'}">
${pass(tr('Current password','Поточний пароль'))}
${cache.key?'':`<label class="ht83-loc"><input type="checkbox" name="dual" ${kit.remaining?'':'disabled'}>${tr('Require both password and passkey','Вимагати і пароль, і ключ')}</label>`}
<button class="primary" type="submit">${cache.key?tr('Remove passkey','Відключити ключ'):tr('Create and verify passkey','Створити й перевірити ключ')}</button></form>`:tr('Unavailable in this browser','Недоступно в цьому браузері')}
`,kit:`<b>${kit.remaining} / ${kit.total||10} ${tr('unused codes','невикористаних кодів')}</b>${kit.remaining<=2?`<p class="hint">${tr('Create a new kit and save it somewhere safe.','Створи новий комплект і збережи його в безпечному місці.')}</p>`:''}<p class="hint">${tr('Creating a new kit revokes the previous one. A normal password change invalidates the kit; resetting with a kit code consumes just that code.','Новий комплект анулює старий. Звичайна зміна пароля анулює комплект; відновлення кодом комплекту витрачає лише цей код.')}</p><form data-ht83-form="generate_kit">${pass(tr('Current account password','Поточний пароль акаунта'))}<button type="submit" class="primary">${tr('Generate 10 recovery codes','Створити 10 резервних кодів')}</button></form>`,sessions:`<label class="ht83-loc"><input type="checkbox" data-ht83-location ${loc()?'checked':''}>${tr('Show approximate location','Показувати приблизне місце')}</label><p class="hint">${tr('For new logins in this browser. History excludes IP addresses.','Для нових входів у цьому браузері. Історія не містить IP-адрес.')}</p><p class="hint">${tr('Latest 100 entries, up to 90 days. Older active sessions may remain visible. A login with no device observation is marked unknown.','До 100 останніх записів за 90 днів. Старі активні сеанси також можуть відображатися. Входи без перевірки пристрою позначаються як невідомі.')}</p>${btn('refresh',tr('Refresh','Оновити'))}${history.length?history.map(x=>row(x)).join(''):`<p>${tr('No recorded sessions yet.','Записів поки немає.')}</p>`}`,owner:u.role==='owner'?`<p class="hint">${tr('Verify the user independently. Anyone holding this temporary code can reset that user’s password. It replaces their previous single recovery code, expires in 15 minutes and is audited. Never issue it without a verified request.','Перевір особу користувача окремо. Той, хто має тимчасовий код, може змінити його пароль. Код замінює попередній одиночний код, діє 15 хвилин і фіксується в журналі. Не видавай його без підтвердженого запиту.')}</p><form data-ht83-form="owner_issue_recovery">${field(tr('User login','Логін користувача'),'username','text','maxlength="32"')}${field(tr('Repeat user login','Повтори логін користувача'),'confirm','text','maxlength="32"')}${pass(tr('Owner password','Пароль власника'))}<button type="submit" class="settings-action">${tr('Issue temporary code','Видати тимчасовий код')}</button></form>`:''})[mode]);return
  }
  const active=history.filter(x=>x.active).length;
  body(`<div class="sLead"><small>${tr('Cloud account','Хмарний акаунт')}</small><strong>@${E(u.username)}</strong></div>
    <div class="sList">
    ${tile83('key',labels.key,cache.key?(cache.key.dual?tr('Password + passkey','Пароль і ключ'):tr('Password or passkey','Пароль або ключ')):tr('Not set up','Не налаштовано'),'#3478eb',key83)}
    ${tile83('kit',labels.kit,kit.total?tr('Remaining · ','Залишилось · ')+kit.remaining+' / 10'+(kit.remaining<=2?tr(' · Renew',' · Онови комплект'):''):tr('Not created','Не створено'),'#17866a','M5 3h14v18H5zM9 8h6M9 12h6M9 16h3')}
    ${tile83('sessions',labels.sessions,tr('Active sessions · ','Активні сеанси · ')+active,'#8062d6','M3 4h18v13H3zM8 21h8M12 17v4')}
    </div>
    `)
 }
 function reveal(codes,owner=false,expiry){if(!box)return;box.scrollTop=0;const output=codes.join('\n');title(owner?tr('Temporary recovery code','Тимчасовий код відновлення'):tr('Save your recovery kit','Збережи резервний комплект'));body(`<p>${owner?tr('Share only with the verified account owner. Expires at ','Передай лише перевіреному власнику акаунта. Діє до ')+E(date(expiry)):tr('Shown once. Save all codes somewhere safe. Do not share them.','Показуються лише раз. Збережи всі коди в безпечному місці. Нікому не передавай їх.')}</p><pre class="ht83-codes">${E(output)}</pre>${btn('download',tr('Download text file','Завантажити текстовий файл'),'primary')}${btn('done',tr('Done','Готово'))}`);const generationBox=box;box.querySelector('[data-ht83-action=download]').onclick=()=>{if(box!==generationBox||masked())return;file('Habit Tracker — '+(owner?'temporary account recovery':'Emergency Recovery Kit')+'\n'+(owner?'Expires: '+new Date(expiry*1000).toISOString()+'\n':'')+output+'\n',owner?'Habit-Tracker-temporary-recovery.txt':'Habit-Tracker-emergency-recovery-kit.txt')};}
 async function refresh(id){if(!id)return false;const b=await call('check',{device:device(),location:loc()},id);if(account()?.id!==id)return false;cache=b;cache.account=id;last=Date.now();return true}
 async function open(mode='overview',item){if(!cloudEnabled||masked()||box?.open)return;const u=account();if(!u&&mode!=='recovery')mode='recovery';current=u?.id||null;const d=document.createElement('dialog');d.id='ht83-account';d.innerHTML=`<header><h2>${tr('Account security','Безпека акаунта')}</h2><button type="button" data-ht83-action="close" aria-label="${tr('Back','Назад')}">${icon('back')}</button></header><p role="status" aria-live="polite"></p><section></section>`;box=d;document.body.append(d);d.addEventListener('close',()=>{d.replaceChildren();d.remove();if(box===d)box=null;refreshSecurity90()});d.addEventListener('cancel',e=>{if(busy)e.preventDefault()});
  d.onclick=async e=>{const a=e.target.closest('[data-screen]');if(a&&!busy){draw(a.dataset.screen);return}const b=e.target.closest('[data-ht83-action]');if(!b||busy)return;const [act,k]=b.dataset.ht83Action.split(':');if(act==='close')return close();if(act==='download')return;if(act==='done'){if(d.classList.contains('securityPage'))close();else draw();return}if(act==='manage'){close();setTimeout(()=>{if(!masked()&&account()?.id===current)accountPanel('manage')},100);return}if(!current||account()?.id!==current)return;if(['reject','end'].includes(act)&&!confirm(tr('End this session?','Завершити цей сеанс?')))return;busy=true;try{if(['ack','reject','end'].includes(act))await call({ack:'ack_login',reject:'reject_login',end:'end_session'}[act],{key:k},current);await refresh(current);if(!d.open)return;draw('sessions');if(act==='reject'){note(tr('The session was revoked if active. Change your password and regenerate your recovery kit.','Сеанс завершено, якщо був активним. Зміни пароль і створи новий резервний комплект.'));d.querySelector('section').insertAdjacentHTML('afterbegin',btn('manage',tr('Manage account / change password','Керування акаунтом / зміна пароля'),'primary'))}}catch(err){note(message(err))}finally{busy=false}};
  d.onchange=e=>{if(e.target.matches('[data-ht83-location]')){try{localStorage.setItem(LOC,e.target.checked?'1':'0');note(tr('Saved for future logins.','Збережено для майбутніх входів.'))}catch{note(tr('Cannot save this preference.','Не вдалося зберегти налаштування.'))}}};
  d.onsubmit=async e=>{const f=e.target.closest('[data-ht83-form]');if(!f)return;e.preventDefault();e.stopPropagation();if(busy||masked())return;const act=f.dataset.ht83Form,v=Object.fromEntries(new FormData(f));if(act==='recover_kit'&&(v.next!==v.repeat||[...v.next].length<8)){note(tr('Passwords must match and be at least 8 characters.','Паролі мають збігатися й містити від 8 символів.'));return}delete v.repeat;if(act==='generate_kit'&&!confirm(tr('Generate a new kit and revoke the old one?','Створити новий комплект і анулювати старий?')))return;if(act==='owner_issue_recovery'&&!confirm(tr('I verified the user and understand this code enables a password reset.','Я перевірив користувача й розумію, що цей код дозволяє змінити пароль.')))return;for(const el of f.querySelectorAll('input[type=password]'))el.value='';busy=true;try{if(act==='enroll'||act==='remove'){
 const u=account();if(!u||u.id!==current)return;
 const key=act==='enroll'?await device83.make('@'+u.username,false):cache.key;
 const proof=await device83.prove(act,u.username,key.cid);
 if(masked()||!d.open||account()?.id!==u.id)return;
 await call(act,{...proof,key,password:v.password,dual:v.dual==='on'},u.id);
 if(await refresh(u.id)&&d.open&&!masked())draw();
 return
}
const r=await call(act,v,act==='recover_kit'?null:current);if(!d.open||masked())return;if(act==='recover_kit'){body(`<p>${tr('Password reset. All sessions have been signed out. Sign in with your new password.','Пароль відновлено. Усі сеанси завершено. Увійди з новим паролем.')}</p>${btn('close',tr('Done','Готово'),'primary')}`);return}if(account()?.id!==current)return;await refresh(current);if(!d.open||masked())return;reveal(act==='generate_kit'?r.codes:[r.code],act==='owner_issue_recovery',r.expires)}catch(err){note(message(err))}finally{busy=false}};
  if(mode==='alert')d.showModal();else showSecurityPage(d,()=>busy);if(mode==='recovery'||mode==='alert'){draw(mode,item);return}try{await refresh(current);if(d.open&&account()?.id===current)draw(['key','kit','sessions','owner'].includes(mode)?mode:'overview')}catch(err){note(message(err))}
 }
 async function monitor(){const u=account();if(!u){cache=null;last=0;alerted.clear();return}if(pending||document.hidden||masked())return;if(cache?.account!==u.id){cache=null;last=0;alerted.clear()}if(Date.now()-last<40000)return;pending=true;try{if(!await refresh(u.id))return;cache.account=u.id;const alert=cache.history.find(x=>x.alert&&!alerted.has(x.key));if(alert&&!document.querySelector('dialog[open]')&&!masked()&&!document.hidden){alerted.add(alert.key);open('alert',alert)}}catch{}finally{pending=false}}
 function init(){const style=document.createElement('style');style.textContent=`#ht83-account{width:min(92vw,540px);max-height:85dvh;overflow:auto;border-radius:24px;padding:20px}#ht83-account header{display:flex;justify-content:space-between;align-items:center;gap:10px}#ht83-account h2,#ht83-account h3{margin:0}#ht83-account section,#ht83-account form,#ht83-account .ht83-section{display:grid;gap:12px}#ht83-account .ht83-section{border-top:1px solid #8884;padding-top:14px}#ht83-account label{display:grid;gap:6px}#ht83-account input:not([type=checkbox]){width:100%;box-sizing:border-box}#ht83-account .ht83-loc{display:flex;align-items:center;gap:10px}#ht83-account .ht83-device{display:grid;gap:5px;padding:12px;border:1px solid #8884;border-radius:14px}#ht83-account .ht83-actions{display:grid;gap:8px}#ht83-account .ht83-codes{white-space:pre-wrap;overflow-wrap:anywhere;user-select:all;padding:12px;background:var(--card);border-radius:12px}#ht83-account button{min-height:42px}`;document.head.append(style);
  const entry90=(attr,label,desc,ic,color)=>'<button class="settings-row" '+attr+'><span class="settings-icon" style="--section-color:'+color+'">'+icon(ic)+'</span><span class="settings-text"><b>'+label+'</b><small>'+desc+'</small></span><span class="settings-chevron">'+icon('chevron')+'</span></button>'
  ownerHelp90=()=>'<div class="card settings-group">'+entry90('data-ht83-account="owner"',tr('Help a user','Допомогти користувачу'),tr('Temporary recovery code','Тимчасовий код відновлення'),'shield','#ad6423')+'</div>'
  accountRows90=()=>{
    if(!cloudEnabled)return ''
    const u=account(), c=u&&cache?.account===u.id?cache:null
    return '<h2>'+tr('Account','Акаунт')+(u?' · @'+E(u.username):'')+'</h2><div class="card settings-group">'+(!u?securityRow85():
    entry90('data-cloud="password90"',tr('Change password','Змінити пароль'),tr('For your cloud account','Для хмарного акаунта'),'lock85','#5073bc')+
    entry90('data-ht83-account="key"',tr('Passkey','Ключ доступу'),c?(c.key?tr('Set up','Налаштовано'):tr('Not set up','Не налаштовано')):tr('Sign-in options','Способи входу'),'shield','#397b9b')+
    entry90('data-ht83-account="kit"',tr('Recovery codes','Резервні коди'),c?.kit?.total?tr('Remaining · ','Залишилось · ')+c.kit.remaining+' / '+c.kit.total:tr('Restore access','Відновлення доступу'),'habits','#17866a')+
    entry90('data-ht83-account="sessions"',tr('Devices and logins','Пристрої та входи'),tr('Active sessions','Активні сеанси')+(c?.history?' · '+c.history.filter(x=>x.active).length:''),'today','#8062d6'))+'</div>'
  }
  securityRow85=()=>{if(!cloudEnabled)return '';const u=account();return `<button class="settings-row" data-ht83-account="${u?'overview':'recovery'}"><span class="settings-icon" style="--section-color:#5073bc">${icon('shield')}</span><span class="settings-text"><b>${u?tr('Account security','Безпека акаунта'):tr('Emergency account recovery','Відновлення акаунта')}</b><small>${u?tr('Devices · recovery kit','Пристрої · резервні коди'):tr('Use a saved kit code','Використай збережений код')}</small></span><span class="settings-chevron">${icon('chevron')}</span></button>`};
  const previousAccount=cloudAccountView;cloudAccountView=function(){const h=previousAccount();return cloudEnabled&&(cloud.formMode!=='register'||account())?h+`<div class="card">${btnAccount(account()?'overview':'recovery',account()?tr('Account security','Безпека акаунта'):tr('Recover with emergency kit','Відновити через резервний комплект'))}</div>`:h};
  const btnAccount=(mode,text)=>`<button type="button" data-ht83-account="${mode}" class="settings-action">${text}</button>`;
  document.addEventListener('click',e=>{const b=e.target.closest('[data-ht83-account]');if(b){e.preventDefault();e.stopPropagation();open(b.dataset.ht83Account)}},true);
  document.addEventListener('click',e=>{
   const btn=e.target.closest('[data-use-key]');if(!btn)return;
   const f=btn.form;if(!f.elements.username.reportValidity())return;
   cloudAuth({target:f,passkey:true,preventDefault(){}})
  });const originalCheck=cloudCheck;cloudCheck=function(...args){const result=originalCheck(...args);Promise.resolve(result).then(monitor).catch(()=>{});return result};
  setInterval(()=>{if(!document.hidden&&account())monitor()},60000);window.addEventListener('online',monitor);document.addEventListener('visibilitychange',()=>{if(document.hidden&&box?.open&&box.querySelector('.ht83-codes'))close();else if(!document.hidden)monitor()});
 }
 return {init};
})();

// Everyday actions share the same undo, validation and sync path as the editor.
const everyday91=(()=>{
 const l=(en,uk)=>ct(en,uk)
 const path=d=>`<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`
 const glyph={history:'M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v5l3 2',goal:'M21 12a9 9 0 1 1-9-9M16 12a4 4 0 1 1-4-4M12 12l9-9M17 3v4h4',move:'M4 7h16M4 12h10M4 17h6M16 17h6m-3-3 3 3-3 3',sync:'M4 10a8 8 0 0 1 14-3l2 3m0-6v6h-6M20 14a8 8 0 0 1-14 3l-2-3m0 6v-6h6',ok:'M4 12l5 5L20 6',error:'M6 6l12 12M6 18L18 6'}
 let phase='',pending=false,reset,reason=''
 function syncBox(){
  if(!activeCloudProfile||!cloudEnabled)return ''
  const title=l('Sync now','Синхронізувати')+' · '+(/Mac/.test(navigator.platform)?'⌘ ⇧ S':'Ctrl + Shift + S')
  const detail=phase==='busy'?l('Syncing…','Синхронізація…'):phase==='error'?l('Retry sync','Повторити спробу'):lastSync97()||l('Sync now','Синхронізувати')
  return `<button type="button" class="sync91" data-a91="sync" data-phase="${phase}" aria-label="${title}" aria-busy="${pending}" title="${esc([title,lastSync97(),reason].filter(Boolean).join('\n'))}"><i>${path(glyph[phase]||glyph.sync)}</i><span><b>${esc(cloud.user?.display_name||l('Cloud profile','Хмарний профіль'))}</b><small role="status">${esc(detail)}</small></span></button>`
 }
 function paint(){
  const el=document.querySelector('.sync91')
  if(el)el.outerHTML=syncBox()
 }
 async function sync(){
  if(!activeCloudProfile||!cloudEnabled||pending||cloud.busy||document.documentElement.hasAttribute('data-ht83-mask'))return
  clearTimeout(reset);pending=true;phase='busy';reason='';paint()
  try{
   const ok=navigator.onLine&&await cloudCheck()
   phase=ok?'ok':'error'
   if(!ok)reason=navigator.onLine?cloud.status:l('Offline','Немає з’єднання')
  }catch{phase='error';reason=l('Try again','Повтори спробу')}
  finally{pending=false;paint();reset=setTimeout(()=>{phase='';reason='';paint()},phase==='ok'?1700:4800)}
 }
 const canGoal=(h,k)=>!isBreak(h)&&rule(h,k).type!=='check'&&h.created<=k&&!archived(h,k)
 const row=(action,h,label)=>`<button type="button" data-a91="${action}" data-id91="${esc(h.id)}">${path(glyph[action])}${label}</button>`
 function menu(h,manage){
  const k=today()
  return (canGoal(h,k)&&(manage||dateKey(selected)===k)?row('goal',h,l('Change target','Змінити ціль')):'')+
   row('history',h,l('Habit history','Історія звички'))+
   (!archived(h,k)&&prefs.dayGroups?row('move',h,l('Time of day','Період дня')):'')
 }
 function goal(h){
  const k=today()
  if(!canGoal(h,k)||readFailed)return
  const v=targetInfo(h,k),unit=rule(h,k).type==='time'?l('min','хв'):v.unit
  const period=({day:l('Daily target','Ціль на день'),week:l('Weekly target','Ціль на тиждень'),month:l('Monthly target','Ціль на місяць')})[rule(h,k).period]||l('Target','Ціль')
  const growth=h.targets?.some(x=>x.grow88&&x.from>k)
  openSystem(`<h2>${esc(h.name)}</h2><form id="goal91"><label for="number91">${period} ${esc(unit||'')}</label><input id="number91" type="number" inputmode="numeric" min="1" max="9999" step="1" required value="${v.target}"><p class="hint">${l('Applies from today. Earlier targets stay unchanged.','Діє від сьогодні. Попередні цілі збережуться.')} ${growth?l('Changing this stops scheduled increases.','Зміна зупинить поступове збільшення цілі.'):''}</p><div class="system-actions"><button type="button" data-close-system="1">${t('Скасувати')}</button><button class="primary">${t('Зберегти')}</button></div></form>`)
  const field=$('#number91');field.focus();field.select()
  $('#goal91').onsubmit=e=>{
   e.preventDefault()
   const n=field.valueAsNumber
   if(!Number.isInteger(n)||n<1||n>9999)return
   closeSystem()
   if(n===v.target||readFailed||today()!==k||!state.habits.includes(h))return
   mutate(()=>{clearGrowth88(h,k);setTarget(h,k,n,v.unit||'')})
  }
 }
 function history(h,offset=0){
  const end=shift(parseDate(today()),-offset),start=shift(end,-13)
  const rows=[]
  for(let i=0;i<14;i++){
   const d=shift(end,-i),k=dateKey(d)
   if(k<h.created)break
   const q=amount(h,k),v=targetInfo(h,k),r=rule(h,k),note=state.notes?.[k]?.[h.id]
   const missed=status(h,k)==='missed',yes=done(h.id,k)
   const label=missed?(isBreak(h)?l('Setback','Невдалий день'):l('Missed','Пропущено')):yes?l('Completed','Виконано'):neutral(h,k)?l('Paused or excused','Пауза або виняток'):!planned(h,k)?l('Not scheduled','Не заплановано'):l('No entry','Без запису')
   const count=!missed&&r.type!=='check'&&(q||planned(h,k))?q+(r.period==='day'?' / '+v.target:'')+' '+(r.type==='time'?l('min','хв'):v.unit||''):''
   rows.push(`<div class="log91"><b>${fmt(d,{weekday:'short',day:'numeric',month:'short',year:'numeric'})}</b><span class="${missed?'miss91':yes?'yes91':''}">${esc(count||label)}</span>${note?'<small>'+esc(note)+'</small>':''}</div>`)
  }
  openSystem(`<h2>${esc(h.name)}</h2><div class="pager91"><button data-a91="older" ${dateKey(start)<=h.created?'disabled':''}>‹ ${l('Earlier','Раніше')}</button><button data-a91="newer" ${!offset?'disabled':''}>${l('Later','Пізніше')} ›</button></div>${rows.join('')||l('No history yet','Історії ще немає')}<button class="settings-action" data-close-system="1">${t('Закрити')}</button>`)
  for(const btn of document.querySelectorAll('.pager91 button'))btn.onclick=()=>history(h,offset+(btn.dataset.a91==='older'?14:-14))
  $('#systemDialog').scrollTop=0
 }
 function move(h,part,before=null){
  if(readFailed||!state.habits.includes(h)||![0,1,2,3].includes(part))return
  const changed=scheduleUI.part(h)!==part
  if(!changed&&(!before||before===h))return
  if(!changed&&before&&prefs.dayGroups&&scheduleUI.order(h)!==scheduleUI.order(before)){
   alert(l('Fixed times determine the order. Edit the time to reorder.','Порядок задає точний час. Зміни його, щоб змінити порядок.'));return
  }
  if(changed&&h.at8&&!confirm(l('Remove the fixed time ','Прибрати точний час ')+h.at8+l(' and move this habit?',' і перемістити звичку?')))return
  mutate(()=>{
   if(changed){h.part8=part;h.at8=''}
   if(before&&before!==h&&state.habits.includes(before)){
    const index=state.habits.indexOf(before)
    state.habits.splice(state.habits.indexOf(h),1)
    state.habits.splice(index,0,h)
   }
  })
 }
 function periods(h){
  openSystem(`<h2>${esc(h.name)}</h2><div class="menu-list">${[1,2,3,0].map(i=>`<button data-period91="${i}">${scheduleUI.names()[i]} ${i===scheduleUI.part(h)?'✓':''}</button>`).join('')}<button data-close-system="1">${t('Закрити')}</button></div>`)
  for(const el of document.querySelectorAll('[data-period91]'))el.onclick=()=>{closeSystem();move(h,+el.dataset.period91)}
 }
 document.addEventListener('click',e=>{
  const b=e.target.closest('[data-a91]');if(!b)return
  const action=b.dataset.a91
  if(action==='sync')return sync()
  const h=state.habits.find(x=>x.id===b.dataset.id91)
  if(h)({history,goal,move:periods})[action]?.(h)
 })
 document.addEventListener('keydown',e=>{
  if(!desktopActive()||!activeCloudProfile||e.repeat||!e.shiftKey||!(e.metaKey||e.ctrlKey)||e.altKey||e.code!=='KeyS'||document.querySelector('dialog[open]'))return
  e.preventDefault();sync()
 })
 return {syncBox,paint,menu,move,history}
})()
;
const studio=(()=>{
const root=document.documentElement
let profile85=null;let folds=new Map(),mode='list',query='',drag=null,hidden=false
const uk=(a,b)=>prefs.lang==='uk'?a:b
const svg=(p)=>'<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7"><path d="'+p+'"/></svg>'
const button=(id,label,path,active=false)=>`<button type="button" data-s85="${id}" title="${label}" aria-label="${label}" class="${active?'picked':''}">${svg(path)}</button>`
function enhance(){
 if(profile85!==key){profile85=key;query='';folds.clear();drag=null}
 // Only manual choices override automatic folding, for this day and session.
 if(tab==='today'){
  for(const el of document.querySelectorAll('.today-habits details[data-part90]')){
   const id=dateKey(selected)+':'+el.dataset.part90
   const complete=el.dataset.complete95==='true'
   const finishing=complete&&prefs.dayFold&&progressId86&&
    [...el.querySelectorAll('[data-habit-card]')].some(c=>c.dataset.habitCard===progressId86)
   if(finishing)folds.delete(id)
   const manual=folds.get(id)
   if(manual&&manual.complete===complete)el.open=manual.open
   else folds.delete(id)
   let folding
   if(finishing&&!el.open&&motionAllowed()&&el.animate){
    el.open=true
    const summary=el.querySelector('summary')
    const height=el.offsetHeight
    folding=el.animate([{height:height+'px',overflow:'hidden'},{height:summary.offsetHeight+'px',overflow:'hidden'}],
      {delay:240,duration:270,easing:'cubic-bezier(.3,0,.2,1)'})
    folding.onfinish=()=>{if(el.isConnected)el.open=false}
   }
   el.querySelector('summary').addEventListener('click',()=>{
    folding?.cancel()
    folds.set(id,{open:!el.open,complete})
    if(folds.size>160)folds.delete(folds.keys().next().value)
   })
  }
 }
 const nav=document.querySelector('.nav'),foot=nav.querySelector('.desktop-foot')
 if(!foot)return
 foot.innerHTML=everyday91.syncBox()+button('slim',uk('Бічна панель','Sidebar'),'M3 4h18v16H3zM9 4v16')+'<span>v0.9.2 Alpha 1</span>'
 if(tab!=='today'||!desktopActive()){query='';drag=null;return}
 const side=document.querySelector('.today-overview'),list=document.querySelector('.today-habits')
 if(!list||!side)return
 root.dataset.studio=mode
 const h=list.querySelector('h2')
 h.classList.add('toolbar85')
 h.insertAdjacentHTML('beforeend','<div class="tools85">'+button('search',uk('Пошук  /','Find  /'),'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6')+button('list',uk('Список','List'),'M4 6h1M4 12h1M4 18h1M9 6h11M9 12h11M9 18h11',mode==='list')+button('board',uk('Колонки','Columns'),'M3 4h18v16H3zM9 4v16M15 4v16',mode==='board')+button('panel',uk('Огляд дня','Overview'),'M3 4h18v16H3zM11 4v16',!hidden)+'</div>')
 h.insertAdjacentHTML('afterend','<input id="find85" hidden type="search" placeholder="'+uk('Знайти звичку…','Find a habit…')+'">')
 if(!list.querySelector('.day-block:not(.pinned87)'))h.querySelector('[data-s85=board]').disabled=true
 let box=document.createElement('div');box.className='columns85'
 const groups=[...list.querySelectorAll(':scope > details.day-block')]
 if(groups.length){groups[0].before(box);box.append(...groups)}
 for(let card of list.querySelectorAll('[data-habit-card]'))card.draggable=device85.drag87==='on'&&!card.closest('.pinned87')
 const anchor=parseDate(today());
 let days=Array.from({length:7},(_,i)=>shift(anchor,i-6)),stats=days.map(d=>{let k=dateKey(d);return dailyDisplay(k,eligible(k))}),sum=stats.reduce((s,a)=>s+a.total,0),n=stats.reduce((s,a)=>s+a.n,0)
 side.insertAdjacentHTML('beforeend',`<section class="card trend85"><div><b>${uk('Останні 7 днів','Last 7 days')}</b><strong>${sum?Math.round(n*100/sum)+'%':'—'}</strong></div><div class="bars85">${stats.map(({p,n,total},i)=>`<button data-date="${dateKey(days[i])}" aria-pressed="${dateKey(days[i])===dateKey(selected)}" title="${fmt(days[i],{day:'numeric',month:'long'})} · ${n} / ${total}"><small>${total?p+'%':'—'}</small><i><u style="height:${p}%"></u></i><small>${fmt(days[i],{weekday:'short'})}</small></button>`).join('')}</div></section>`)
 if(device85.keys==='on')side.insertAdjacentHTML('beforeend','<div class="keys85"><kbd>N</kbd> '+uk('Додати','Add')+'　 <kbd>/</kbd> '+uk('Знайти','Find')+'　 <kbd>1–4</kbd> '+uk('Розділи','Tabs')+'</div>')
 let input=document.getElementById('find85');input.value=query;input.hidden=!query;input.oninput=()=>{query=input.value;filter()};filter()
}
function filter(){
 let list=document.querySelector('.today-habits');if(!list)return
 let visible=0
 for(let card of list.querySelectorAll('[data-habit-card]')){let ok=!query||card.textContent.toLowerCase().includes(query.trim().toLowerCase());card.classList.toggle('omit85',!ok);if(ok)visible++}
 for(let el of list.querySelectorAll('.day-block')){el.classList.toggle('omit85',!!query&&!el.querySelector('[data-habit-card]:not(.omit85)'));if(query)el.open=true}
 list.querySelector('.none85')?.remove();if(!visible&&query)list.insertAdjacentHTML('beforeend','<p class="none85">'+uk('Збігів немає','No matches')+'</p>')
}
function act(a){
 if(a==='slim')root.classList.toggle('slim85')
 else if(a==='search'){let el=document.getElementById('find85');if(el){el.hidden=false;el.focus();el.select()}}
 else{if(a==='panel')hidden=!hidden;else{mode=a;hidden=a==='board'&&innerWidth<1700}root.classList.toggle('solo85',hidden);render()}
}
document.addEventListener('click',e=>{let b=e.target.closest('[data-s85]');if(b)act(b.dataset.s85);if(e.target.closest('[data-tab]'))query=''})
document.addEventListener('keydown',e=>{
 if(e.target.id==='find85'&&e.key==='Escape'){query='';e.target.value='';e.target.hidden=true;filter();return}
 if(device85.keys!=='on'||!desktopActive()||e.metaKey||e.ctrlKey||e.altKey||e.repeat||document.querySelector('dialog[open]')||e.target.closest('input,textarea,select,[contenteditable]'))return
 if(e.key==='/'&&tab==='today'){e.preventDefault();act('search')}
 if(e.code==='KeyN'&&tab==='today')document.getElementById('add').click()
 if(/^[1-4]$/.test(e.key))document.querySelectorAll('.nav [data-tab]')[+e.key-1].click()
})
function clear(){document.querySelectorAll('.drop85').forEach(el=>el.classList.remove('drop85'))}
function stopDrag(){drag=null;clear();document.querySelector('.zones91')?.remove()}
document.addEventListener('dragstart',e=>{
 const c=e.target.closest('[data-habit-card]')
 if(!c)return
 clearHold87()
 if(!desktopActive()||query||dateKey(selected)!==today()||!c.draggable||readFailed||c.closest('.pinned87')){e.preventDefault();return}
 drag=c;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',c.querySelector('.name b')?.textContent||'')
 if(prefs.dayGroups)requestAnimationFrame(()=>{
  if(drag===c)document.body.insertAdjacentHTML('beforeend','<div class="zones91">'+[1,2,3,0].map(i=>`<div data-zone91="${i}">${scheduleUI.names()[i]}</div>`).join('')+'</div>')
 })
})
function destination(t){
 if(!drag||!drag.isConnected||t.closest('.pinned87'))return null
 const card=t.closest('[data-habit-card]')
 if(card===drag)return null
 return card||t.closest('[data-zone91],details[data-part90]')
}
document.addEventListener('dragover',e=>{
 const to=destination(e.target);if(!drag)return
 clear();if(to){e.preventDefault();to.classList.add('drop85')}
})
document.addEventListener('dragend',stopDrag)
window.addEventListener('blur',stopDrag)
document.addEventListener('drop',e=>{
 if(!drag)return
 e.preventDefault()
 const to=destination(e.target),src=drag;stopDrag()
 if(!to||tab!=='today'||!desktopActive()||dateKey(selected)!==today())return
 const a=state.habits.find(h=>h.id===src.dataset.habitCard),b=state.habits.find(h=>h.id===to.dataset.habitCard)
 if(!a)return
 const part=!prefs.dayGroups?scheduleUI.part(a):b?scheduleUI.part(b):Number(to.dataset.zone91??to.dataset.part90)
 everyday91.move(a,part,b)
})
return {enhance}
})();
;

migratePins87();
calendarMode=device85.calendar;
htPrivacy83.init();
htAccount83.init();
apply();render();bindNavDrag();bindCloudPullRefresh();if(firstVisit())startOnboarding(false);else runLaunchAnimation();
// The shell is ready without waiting for account or service worker requests.
document.documentElement.removeAttribute('data-starting');
if('serviceWorker'in navigator&&window.isSecureContext&&/^https?:$/.test(location.protocol)){navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(r=>r.update().catch(err=>{if(!r.active&&!navigator.serviceWorker.controller)throw err})).catch(()=>{if(!navigator.serviceWorker.controller)$('#notice').textContent=t('Офлайн-режим недоступний.')})}
if(cloudEnabled)cloudCheck();

function showSecurityPage(box,isBusy){
 if(tab!=='settings'||!['security90','owner'].includes(settingsSection)){box.showModal();return}
 const main=document.querySelector('main'), top=main.scrollTop
 const parent=settingsSection
 box.isBusy=isBusy
 box.classList.add('securityPage','settings-page','settings-detail')
 const head=box.querySelector('header')
 if(head){
  const title=document.createElement('h1'),back=head.querySelector('button')
  title.textContent=head.querySelector('h2').textContent
  title.id=head.querySelector('h2').id
  back.className='settings-back'
  back.removeAttribute('aria-label')
  back.innerHTML=icon('back')+(parent==='owner'?ct('Owner dashboard','Панель власника'):ct('Security','Безпека'))
  head.replaceWith(back,title)
 }
 main.append(box)
 box.addEventListener('close',()=>{
  if(tab==='settings'&&settingsSection===parent)main.scrollTop=top
 },{once:true})
 box.show()
 main.scrollTop=0
}
