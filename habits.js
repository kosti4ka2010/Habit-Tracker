function marked(id,k){
 const ids=state.logs[k];
 if(!ids)return false;
 if(!render81||ids.length<16||tab!=='stats')return ids.includes(id);
 // Reuse membership checks within this render only.
 const memo=render81.logSets??=new WeakMap();
 if(!memo.has(ids))memo.set(ids,new Set(ids));
 return memo.get(ids).has(id)
}
function amount(h,k){const row=state.counts?.[k];return row&&Object.prototype.hasOwnProperty.call(row,h.id)?row[h.id]:(marked(h.id,k)?targetInfo(h,k).target:0)}
function isBreak(h){return h?.kind==='break'}
function breakStatus(h,k){if(k>today()||!planned(h,k)||neutral(h,k))return 'none';return status(h,k)==='missed'?'setback':amount(h,k)>0?'success':'none'}
function setBreakDay(h,k,v){if(!isBreak(h)||k>today()||!planned(h,k)||paused(h,k))return false;clearStatus(h,k);setAmount(h,k,v==='success'?1:0);if(v==='setback'){state.statuses=state.statuses||{};state.statuses[k]={...(state.statuses[k]||{}),[h.id]:'missed'}}return true}
function done(id,k){
 const ctx=render81&&tab==='today'?render81:null;
 if(!ctx)return checkDone86(state.habits.find(h=>h.id===id),id,k);
 if(!ctx.byId)ctx.byId=new Map(state.habits.map(h=>[h.id,h]));
 const days=ctx.doneDays??=new Map();
 if(!days.has(k))days.set(k,new Map());
 const row=days.get(k);
 if(!row.has(id))row.set(id,checkDone86(ctx.byId.get(id),id,k));
 return row.get(id)
}
function checkDone86(h,id,k){return isBreak(h)?breakStatus(h,k)==='success':h?!neutral(h,k)&&status(h,k)!=='missed'&&(flexible(h,k)?bucket(h,k).n>=targetInfo(h,k).target:amount(h,k)>=targetInfo(h,k).target):marked(id,k)}
function setAmount(h,k,n){if(!Number.isInteger(n)||n<0||n>999999)return;state.counts=state.counts||{};state.counts[k]={...(state.counts[k]||{}),[h.id]:n};const a=(state.logs[k]||[]).filter(v=>v!==h.id);if(n>=targetInfo(h,k).target)a.push(h.id);state.logs[k]=a;}
function setTarget(h,k,target,unit){const old=targetInfo(h,k);if(old.target===target&&old.unit===unit)return;const n=amount(h,k);h.targets=(h.targets||[]).filter(x=>x.from!==k);h.targets.push({from:k,target,unit});setAmount(h,k,n)}
function countControls(h,k){const {target,unit}=targetInfo(h,k),raw=amount(h,k),r=rule(h,k),flex=flexible(h,k),n=flex?bucket(h,k).n:raw,future=k>today()||(!planned(h,k)&&raw===0),complete=done(h.id,k),disabled=future||neutral(h,k)?'disabled':'',step=h.counterStep||r.step||1;return `<div class="count-status" role="img" aria-label="${t(complete?'Ціль виконано':'Ціль ще не виконано')}">${icon(complete?'check':'circle')}</div><div class="counter"><button data-count="-${step}" data-habit="${esc(h.id)}" ${future||raw===0||neutral(h,k)?'disabled':''}>−${step}</button><button class="count-value" data-amount="${esc(h.id)}" ${disabled}><span class="count-n" data-value="${n}">${n}</span> / ${target}${unit?`<small>${esc(r.type==='time'?(prefs.lang==='en'?'min':'хв'):unit)}</small>`:''}${flex?`<small>${t('Внесок за день')}: ${raw}</small>`:''}</button><button data-count="${step}" data-habit="${esc(h.id)}" ${future||raw>=999999||neutral(h,k)?'disabled':''}>+${step}</button></div><div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="${target}" aria-valuenow="${Math.min(n,target)}" aria-label="${esc(h.name)}"><i style="width:${Math.min(100,n/target*100)}%;background:var(--habit-color,var(--accent))"></i></div>`}
function habitToday(h,k){if(isBreak(h))return breakCard(h,k);const r=rule(h,k),counted=r.type!=='check'||targetInfo(h,k).target>1,st=status(h,k),skip=neutral(h,k),note=state.notes?.[k]?.[h.id]||'',flex=flexible(h,k);return `<div class="card habit ${counted?'counted-habit':''}" data-habit-card="${esc(h.id)}"${colorStyle(h)}><span class="symbol habit-color">${sym(h)}</span><div class="name"><b>${esc(h.name)}</b>${prefs.showDescriptions&&h.goal?`<small>${esc(h.goal)}</small>`:''}${prefs.showStreaks||flex?`<small>${prefs.showStreaks?t('Серія')+': '+streak(h):''}${flex?(prefs.showStreaks?' · ':'')+periodLabel(r):''}</small>`:''}${k<=today()&&(st==='skip'||paused(h,k)||st==='missed')?`<small class="habit-status">${t(st==='skip'?'Пропущено з причиною':paused(h,k)?'Призупинено':'Не виконано')}</small>`:''}</div>${counted?countControls(h,k):`<button class="mark" data-toggle="${esc(h.id)}" aria-label="${t('Змінити виконання')}: ${esc(h.name)}" aria-pressed="${flex?amount(h,k)>0:done(h.id,k)}" ${k>today()||skip||(!planned(h,k)&&amount(h,k)===0)?'disabled':''}>${icon((flex?amount(h,k)>0:done(h.id,k))?'check':'circle')}</button>`}<button class="habit-menu" data-menu="${esc(h.id)}" aria-label="${t('Дії')}">${icon('more')}</button></div>`}

const ALL_DAYS=[0,1,2,3,4,5,6],DAY_ORDER=[1,2,3,4,5,6,0],DAY_NAMES=['Пн','Вт','Ср','Чт','Пт','Сб','Нд'];
const parseDate=k=>new Date(k+'T12:00:00');
const schedule=(h,k)=>{if(h.schedules?.length===1&&h.schedules[0].from<=k&&h.schedules[0].days?.length)return h.schedules[0].days;const r=(Array.isArray(h.schedules)?h.schedules:[]).filter(x=>x&&typeof x.from==='string'&&x.from<=k&&Array.isArray(x.days)&&x.days.length).sort((a,b)=>b.from.localeCompare(a.from))[0];return r?r.days:ALL_DAYS};
const archived=(h,k)=>Array.isArray(h.archives)&&h.archives.some(a=>a&&a.from<=k&&(!a.to||k<a.to));
const paused=(h,k)=>(h.pauses||[]).some(a=>a.from<=k&&(!a.to||k<a.to));
const status=(h,k)=>state.statuses?.[k]?.[h.id]||'';
const neutral=(h,k)=>status(h,k)==='skip'||paused(h,k);
const rule=(h,k)=>h.rules?.length===1&&h.rules[0].from<=k?h.rules[0]:[...(h.rules||[])].filter(r=>r.from<=k).sort((a,b)=>b.from.localeCompare(a.from))[0]||{from:h.created,period:'day',type:targetInfo(h,k).target>1?'count':'check',interval:1,step:1,end:null,deadline:null};
const flexible=(h,k)=>['week','month','once'].includes(rule(h,k).period);
const periodLabel=r=>t(({day:'Щодня',week:'Щотижня',month:'Щомісяця',interval:'Кожні N днів',once:'Одноразова ціль'})[r.period])+(r.period==='interval'?` (${r.interval})`:'');
const dayDiff=(a,b)=>Math.round((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/86400000);
const planned=(h,k)=>{const r=rule(h,k);return h.created<=k&&!archived(h,k)&&(!r.end||k<=r.end)&&(!r.deadline||k<=r.deadline)&&(r.period==='interval'?dayDiff(r.anchor||r.from,k)%r.interval===0:r.period==='day'?schedule(h,k).includes(weekday81(k)):true)};
const eligible=(k,habits=state.habits)=>habits.filter(h=>h.created<=k&&(planned(h,k)||amount(h,k)>0||status(h,k)||state.notes?.[k]?.[h.id]));
function bounds(h,k){const r=rule(h,k),d=parseDate(k);let a=k,b=k;if(r.period==='week'){a=dateKey(shift(d,-((d.getDay()+6)%7)));b=dateKey(shift(parseDate(a),6))}else if(r.period==='month'){a=dateKey(new Date(d.getFullYear(),d.getMonth(),1,12));b=dateKey(new Date(d.getFullYear(),d.getMonth()+1,0,12))}else if(r.period==='once'){a=r.from;b=r.deadline||k}a=[a,h.created,r.from].sort().at(-1);if(r.end&&r.end<b)b=r.end;const next=(h.rules||[]).filter(x=>x.from>k).sort((a,b)=>a.from.localeCompare(b.from))[0];if(next&&next.from<=b)b=dateKey(shift(parseDate(next.from),-1));return {a,b}}
function bucket(h,k){const {a,b}=bounds(h,k),end=b<today()?b:today();let n=0,active=0;for(const d of dateRange(a,end)){if(neutral(h,d)||(!planned(h,d)&&amount(h,d)===0))continue;active++;if(status(h,d)!=='missed')n+=amount(h,d)}return {a,b,n,active}}
function weekday81(k){
 if(!render81)return parseDate(k).getDay();
 if(!render81.weekdays.has(k))render81.weekdays.set(k,parseDate(k).getDay());
 return render81.weekdays.get(k)
}
// One byte per habit/day. Only retain the latest stats calculation.
let statsCache812=null;
const outcomes812=[undefined,null,{ok:false,pending:false},{ok:true,pending:false},{ok:false,pending:true}];
function statsIndex812(){
 if(!statsCache812||statsCache812.state!==state||statsCache812.day!==today()){
  const days=dateRange(earliest(state.habits),today());
  statsCache812={state,day:today(),dates:new Map(days.map((d,i)=>[d,i])),rows:new WeakMap(),series:new WeakMap(),summaries:new WeakMap(),daily:new Map()};
 }
 return statsCache812
}
function assessment(h,k){
 if(!render81||tab!=='stats')return assess81(h,k);
 const cache=statsIndex812(),i=cache.dates.get(k);
 if(i===undefined)return assess81(h,k);
 let row=cache.rows.get(h);
 if(!row)cache.rows.set(h,row=new Uint8Array(cache.dates.size));
 if(!row[i]){
  const a=assess81(h,k);
  row[i]=!a?1:a.pending?4:a.ok?3:2;
 }
 return outcomes812[row[i]]
}
function assess81(h,k){if(k>today()||k<h.created)return null;if(isBreak(h)){const v=breakStatus(h,k);return v==='none'?null:{ok:v==='success',pending:false}}if(!flexible(h,k)){if(!planned(h,k)&&amount(h,k)===0)return null;if(neutral(h,k))return null;const ok=status(h,k)!=='missed'&&amount(h,k)>=targetInfo(h,k).target;return {ok,pending:k===today()&&!ok&&status(h,k)!=='missed'}}// Stable flexible rules can only close at the calendar boundary or today.
if(render81&&k<today()&&h.rules?.length===1){
 const r=h.rules[0];
 if(!r.end||k<r.end){
  if(r.period==='week'&&weekday81(k)!==0)return null;
  if(r.period==='month'&&k.slice(8)<'28')return null;
 }
}
const span=bounds(h,k),end=span.b<today()?span.b:today();if(k!==end)return null;const b=bucket(h,k);if(!b.active)return null;const ok=b.n>=targetInfo(h,k).target;return {ok,pending:b.b>today()&&!ok||b.b===today()&&!ok}}
const dayStats=(k,habits=state.habits)=>{
 if(render81&&tab==='stats'&&habits===state.habits){
  const day=statsIndex812().daily.get(k);
  if(day)return day
 }
 let n=0,total=0;for(const h of habits){const a=assessment(h,k);if(a&&!a.pending){total++;if(a.ok)n++}}return {n,total,p:total?Math.round(n/total*100):0}};
function dailyDisplay(k,habits){const hs=habits.filter(h=>!flexible(h,k)&&!neutral(h,k)&&(planned(h,k)||amount(h,k)>0)),n=hs.filter(h=>done(h.id,k)).length;return {n,total:hs.length,p:hs.length?Math.round(n/hs.length*100):0}}

function dateRange(a,b){
 if(!render81)return range81(a,b);
 const id=a+'/'+b;
 if(!render81.ranges.has(id))render81.ranges.set(id,range81(a,b));
 return render81.ranges.get(id).slice()
}
function range81(a,b){const out=[];if(!/^\d{4}-\d{2}-\d{2}$/.test(a)||!/^\d{4}-\d{2}-\d{2}$/.test(b))return out;for(let d=parseDate(a);dateKey(d)<=b;d=shift(d,1))out.push(dateKey(d));return out}
function earliest(hs){return hs.reduce((a,h)=>h.created<a?h.created:a,today())}
function series(h){
 if(!render81||tab!=='stats')return computeSeries812(h);
 const cache=statsIndex812().series;
 if(!cache.has(h))cache.set(h,computeSeries812(h));
 return cache.get(h)
}
function computeSeries812(h){let current=0,best=0;for(const k of dateRange(h.created,today())){const a=assessment(h,k);if(isBreak(h)&&!a&&k<today()&&planned(h,k)&&!neutral(h,k))current=0;if(!a||a.pending)continue;if(a.ok){current++;best=Math.max(best,current)}else current=0}return {current,best}}
function streak(h){
 let n=0;
 for(let d=parseDate(today());dateKey(d)>=h.created;d=shift(d,-1)){
  const k=dateKey(d),a=assessment(h,k);
  if(!a){if(isBreak(h)&&k<today()&&planned(h,k)&&!neutral(h,k))break;continue}
  if(a.pending)continue;
  if(!a.ok)break;
  n++
 }
 return n
}
function totals(days,hs){let n=0,total=0;for(const k of days){const d=dayStats(k,hs);n+=d.n;total+=d.total}return {n,total,p:total?Math.round(n/total*100):0}}
function overallSeries(hs){
 if(!render81||tab!=='stats'||hs!==state.habits)return computeOverall812(hs);
 const cache=statsIndex812();
 return cache.overall??(cache.overall=allStreaks812(hs,cache))
}
function computeOverall812(hs){let current=0,best=0;for(const k of dateRange(earliest(hs),today())){const d=dayStats(k,hs);if(hs.some(h=>isBreak(h)&&planned(h,k)&&!neutral(h,k)&&breakStatus(h,k)==='none')){if(k<today())current=0;continue}if(!d.total)continue;if(d.n===d.total){current++;best=Math.max(current,best)}else current=0}return {current,best}}

let calendarMode='week',period=prefs.statsPeriod,heatYear=new Date().getFullYear(),heatPick=null,statFilter='all';
const multiColors=['blue','green','purple','orange','cyan','red','yellow'];function colorStyle(h){let color=h.color;if(!Object.hasOwn(palette,color||'')){if(prefs.accent!=='multi')return '';const i=[...String(h.id)].reduce((a,c)=>(Math.imul(a,31)+c.codePointAt(0))>>>0,0);color=multiColors[i%multiColors.length]}const dark=prefs.holiday||prefs.theme==='dark'||(prefs.theme==='system'&&media.matches);const c=color==='white'&&!dark?'#45454c':Object.hasOwn(palette,h.color||'')?palette[color][dark?2:1]:presetAccent(color,dark);return ` style="--habit-color:${c};--habit-ink:${contrastInk(c)};--habit-readable:${readableAccent(c,dark)}"`}
function periodDays(hs){const end=today(),d=new Date();let start=period==='7'?dateKey(shift(d,-6)):period==='30'?dateKey(shift(d,-29)):period==='365'?dateKey(shift(d,-364)):earliest(hs);return dateRange(start,end)}
function calendarStatus(k){if(k>today())return {cls:'',label:''};const hs=eligible(k).filter(h=>!flexible(h,k)&&!neutral(h,k)&&(planned(h,k)||amount(h,k)>0));if(!hs.length||hs.every(h=>isBreak(h)&&breakStatus(h,k)==='none'))return {cls:'',label:t('Немає запланованих цілей')};const n=hs.filter(h=>done(h.id,k)).length;const partial=hs.some(h=>status(h,k)!=='missed'&&amount(h,k)>0);return {cls:n===hs.length?'cal-full':n||partial?'cal-part':'cal-zero',label:`${n}/${hs.length} ${t('виконано')}`}}
function dateButton(d,mode){const k=dateKey(d),sel=dateKey(selected),cs=mode==='month'?calendarStatus(k):{cls:'',label:''},cl=`${k===sel?'active':''} ${((state.logs[k]||[]).length||Object.values(state.counts?.[k]||{}).some(n=>n>0))?'has-log':''} ${k>today()?'future':''} ${cs.cls}`;return `<button data-date="${k}" class="${cl}" aria-label="${esc(fmt(d,{dateStyle:'full'})+(cs.label?' · '+cs.label:''))}" aria-pressed="${k===sel}">${mode==='week'?`<span>${fmt(d,{weekday:'short'})}</span><b>${d.getDate()}</b><i class="dot"></i>`:d.getDate()}</button>`}
function monthCalendar(){const y=selected.getFullYear(),m=selected.getMonth(),first=new Date(y,m,1,12),pad=(first.getDay()+6)%7,count=new Date(y,m+1,0).getDate();return `<div class="month">${DAY_NAMES.map(n=>`<small style="text-align:center">${t(n)}</small>`).join('')}${'<span class="blank"></span>'.repeat(pad)}${Array.from({length:count},(_,i)=>dateButton(new Date(y,m,i+1,12),'month')).join('')}</div><div class="calendar-legend"><span><i class="cal-zero"></i>${t('Нічого')}</span><span><i class="cal-part"></i>${t('Частково')}</span><span><i class="cal-full"></i>${t('Усе')}</span><span><i></i>${t('Без цілей')}</span></div><p class="hint calendar-note">${t('Кольори враховують щоденні та інтервальні цілі, не тижневі чи місячні.')}</p>`}
function heatColor(d,future){if(future||!d.total)return 'var(--bg)';if(!d.n)return 'var(--line)';return `color-mix(in srgb,var(--accent) ${Math.max(25,Math.ceil(d.p/25)*25)}%,var(--line))`}
function annualHeat(hs){const currentYear=new Date().getFullYear();let out=`<div class="card"><div class="year-control"><button data-year="-1" aria-label="${t('Попередній')}">‹</button><b>${heatYear}</b><button data-year="1" aria-label="${t('Наступний')}" ${heatYear>=currentYear?'disabled':''}>›</button></div><div class="heat-year">`;for(let m=0;m<12;m++){let d=new Date(heatYear,m,1,12),pad=(d.getDay()+6)%7,count=new Date(heatYear,m+1,0).getDate();out+=`<div><small class="muted">${fmt(d,{month:'short'})}</small><div class="heat">${'<span class="blank"></span>'.repeat(pad)}`;for(let i=1;i<=count;i++){const k=dateKey(new Date(heatYear,m,i,12)),stats=dayStats(k,hs),future=k>today();out+=`<button class="${k===heatPick?'chosen':''}" data-heat="${k}" ${future?'disabled':''} title="${k}: ${stats.n}/${stats.total}" aria-label="${k}: ${stats.n}/${stats.total}" style="background:${heatColor(stats,future)}"></button>`}out+='</div></div>'}out+='</div><div class="legend">'+t('Менше')+[0,25,50,75,100].map(p=>`<i style="background:${heatColor({total:1,n:p,p},false)}"></i>`).join('')+t('Більше')+'</div>';if(heatPick){const d=dayStats(heatPick,hs);out+=`<div class="detail row between"><div><b>${fmt(parseDate(heatPick),{day:'numeric',month:'long',year:'numeric'})}</b><p class="muted">${d.total?`${d.n} / ${d.total} · ${d.p}%`:t('Немає запланованих звичок')}</p></div><button class="compact" data-showday="${heatPick}">${t('Показати день')}</button></div>`}return out+'</div>'}
function metric(label,val){return `<div class="metric"><small>${t(label)}</small><b>${val}</b></div>`}
function scheduleLabel(h){const r=rule(h,today());if(r.period!=='day')return periodLabel(r);const days=schedule(h,today());return days.length===7?t('Щодня'):DAY_ORDER.map((d,i)=>days.includes(d)?t(DAY_NAMES[i]):'').filter(Boolean).join(' · ')}
// Only called with contiguous periodDays ranges. Keep one range per habit.
function periodSummary86(h,days){
 const cache=render81&&tab==='stats'?statsIndex812().summaries:null;
 const key=[days[0],days.at(-1),days.length,prefs.lang].join('/');
 const old=cache?.get(h);
 if(old?.key===key)return old;
 const result={key,value:totals(days,[h]),caption:countSummary(h,days)};
 cache?.set(h,result);
 return result
}
function countSummary(h,days){
 if(h.rules?.length===1&&h.rules[0].type==='check'&&h.rules[0].from<=days[0])return '';
 const groups=new Map();for(const k of days){const cfg=targetInfo(h,k);if(rule(h,k).type==='check'||!eligible(k,[h]).length||neutral(h,k)||status(h,k)==='missed')continue;const unit=cfg.unit||t('од.');groups.set(unit,(groups.get(unit)||0)+amount(h,k))}return groups.size?`<p class="muted count-summary">${t('Кількість за період')}: ${[...groups].map(([u,n])=>`${n} ${esc(u)}`).join(' · ')}</p>`:''}function analytics(){if(!state.habits.length)return `<h2>${t('Статистика')}</h2>${emptyCard('stats')}`;if(statFilter!=='all'&&!state.habits.some(h=>h.id===statFilter))statFilter='all';const hs=statFilter==='all'?state.habits:state.habits.filter(h=>h.id===statFilter),days=periodDays(hs),sr=hs.length===1?series(hs[0]):overallSeries(hs),a=totals(days,hs);let html=`<h2>${t('Статистика')}</h2><label for="statFilter">${t('Звички')}</label><select id="statFilter"><option value="all">${t('Усі звички')}</option>${state.habits.map(h=>`<option value="${esc(h.id)}" ${statFilter===h.id?'selected':''}>${esc(h.name)}${archived(h,today())?' · '+t('Архів'):''}</option>`).join('')}</select><div class="periods">${[['7','Тиждень'],['30','Місяць'],['365','Рік'],['all','Весь час']].map(([id,n])=>`<button data-period="${id}" class="${period===id?'selected-control':''}" aria-pressed="${period===id}">${t(n)}</button>`).join('')}</div><div class="card"><div class="metrics">${metric('Регулярність',a.total?a.p+'%':'—')}${metric('Виконань',a.n)}${metric('Поточна серія',sr.current)}${metric('Найдовша серія',sr.best)}</div><p class="hint">${t('Виконання гнучких цілей зараховується за завершеними періодами, поточний — якщо ціль досягнуто.')}${hs.length>1?(prefs.lang==='en'?' All scheduled habits must be completed.':' Для загальної серії мають бути виконані всі заплановані звички.'):''}</p></div>`;
if(desktopActive())return deskStats85(html,hs,days,a,sr);
const weekly=Array.from({length:7},(_,i)=>dateKey(shift(new Date(),i-6)));html+=`<h2>${t('Тиждень')}</h2><div class="card"><div class="stat-bars">${weekly.map(k=>{const d=dayStats(k,hs);return `<div title="${k} · ${d.n}/${d.total}"><i style="height:${d.p}%"></i></div>`}).join('')}</div><div class="stat-labels">${weekly.map(k=>`<small>${fmt(parseDate(k),{weekday:'short'})}</small>`).join('')}</div></div><h2>${t('Річна карта активності')}</h2>${annualHeat(hs)}<h2>${t('Детальна статистика')}</h2>`;
if(hs.length===1&&isBreak(hs[0]))html+=breakInsights(hs[0]);html+=hs.map(h=>{const {value:v,caption}=periodSummary86(h,days),st=series(h);return `<div class="card"${colorStyle(h)}><button class="stat-habit" data-filter="${esc(h.id)}"><div class="row between"><b><span class="habit-color">${sym(h)}</span> ${esc(h.name)}</b><b>${v.total?v.p+'%':'—'}</b></div></button><div class="bar"><i style="width:${v.p}%;background:var(--habit-color,var(--accent))"></i></div><p class="muted">${v.n} / ${v.total} · ${t('Дні / періоди')}: ${v.total}</p>${caption}<div class="metrics">${metric('Поточна серія',st.current)}${metric('Найдовша серія',st.best)}</div></div>`}).join('');return html}
let kindFilter='all',editorKind='build',editorBuildConfig=null;let management='active',searchText='',sortMode='manual',collapsed=new Set(),undoState=null,undoTimer=null;
const categories=()=>state.categories||[];
function catColor(c){return Object.hasOwn(palette,c?.color||'')?palette[c.color][2]:'var(--accent)'}
function groupTitle(c,hs,k,flex){const id=(c?.id||'none')+(flex?'|flex':'|day');return `<button class="group-heading" data-collapse="${esc(id)}" aria-expanded="${!collapsed.has(id)}"><span><i class="category-dot" style="background:${catColor(c)}"></i> ${esc(c?.emoji||'')} ${esc(c?.name||t('Без категорії'))}</span><small>${hs.filter(h=>done(h.id,k)).length}/${hs.filter(h=>!neutral(h,k)).length} ${collapsed.has(id)?'›':'⌄'}</small></button>`}
function groupedToday(hs,k){if(prefs.hideCompleted&&k===today())hs=hs.filter(h=>!done(h.id,k));const daily=hs.filter(h=>!flexible(h,k)),flex=hs.filter(h=>flexible(h,k));return daily.map(h=>habitToday(h,k)).join('')+(flex.length?`<h2>${t('Гнучкі цілі')}</h2>`+flex.map(h=>habitToday(h,k)).join(''):'')}
function habitsView(){if(filter88&&!categories().some(c=>c.id===filter88)&&filter88!=='-')filter88='';if(!state.habits.length)return `<h2>${t('Звички')}</h2>${tools88([])}${emptyCard('habits')}`;const list=state.habits.filter(h=>{const a=archived(h,today()),p=paused(h,today());return (kindFilter==='all'||(isBreak(h)?'break':'build')===kindFilter)&&(management==='archived'?a:management==='paused'?!a&&p:!a&&!p)&&(!filter88||(h.categoryId||'-')===filter88)&&[h.name,h.goal,category88(h)?.name].join(' ').toLocaleLowerCase().includes(searchText.toLocaleLowerCase())});const hasOther=state.habits.some(h=>archived(h,today())||paused(h,today()));const showSearch=true;return `<h2>${t('Звички')}</h2>${tools88(list)}<div class="kind-filter">${[['all','Усі звички'],['build','Формувати'],['break','Позбутися']].map(([v,l])=>`<button data-kind-filter="${v}" class="${kindFilter===v?'selected-control':''}" aria-pressed="${kindFilter===v}">${t(l)}</button>`).join('')}</div>${showSearch?`<div class="system-search"><input id="habitSearch" placeholder="${t('Пошук звичок')}" value="${esc(searchText)}" aria-label="${t('Пошук звичок')}"></div>`:''}${true?`<div class="system-filter">${[['active','Активні'],['paused','Призупинені'],['archived','Архівовані']].map(([v,l])=>`<button data-management="${v}" class="${management===v?'selected-control':''}">${t(l)}</button>`).join('')}</div>`:''}<div class="manage-list">${list.map(h=>`<div class="card" data-sort-card="${esc(h.id)}"${colorStyle(h)}><div class="row">${device85.drag87==='on'&&list.length>1&&!searchText&&!filter88?`<button class="sort-handle" data-drag="${esc(h.id)}" aria-label="${t('Ручний порядок')}">⠿</button>`:''}<span class="symbol habit-color">${sym(h)}</span><div class="name" style="flex:1;min-width:0;overflow-wrap:anywhere"><b>${esc(h.name)}</b>${tag88(h)}${pins87.has(h.id)?'<small class="badge87">'+ct('Pinned','Закріплено')+'</small>':''}${h.goal&&!sameGoal88(h)?`<p class="muted" style="margin:4px 0">${esc(h.goal)}</p>`:''}<small>${isBreak(h)?t('Позбутися звички')+' · '+t('Серія')+': '+streak(h):scheduleLabel(h)}${rule(h,today()).type!=='check'?` · ${targetInfo(h,today()).target} ${esc(rule(h,today()).type==='time'?(prefs.lang==='en'?'min':'хв'):targetInfo(h,today()).unit)}`:''}</small></div><button class="habit-menu" data-manage="${esc(h.id)}" aria-label="${t('Дії')}">${icon('more')}</button></div></div>`).join('')||`<div class="card muted">${t('Немає результатів')}</div>`}</div>`}

function firstRecord(h){if(!h)return null;const dates=new Set();for(const [k,ids] of Object.entries(state.logs||{}))if(ids.includes(h.id))dates.add(k);for(const field of ['counts','notes','statuses'])for(const [k,row] of Object.entries(state[field]||{}))if(Object.hasOwn(row,h.id))dates.add(k);return [...dates].sort()[0]||null}
function changeStart(h,start){const old=h.created;if(start===old)return;const recorded=firstRecord(h),baseRule={...rule(h,old)},baseTarget={...targetInfo(h,old)},baseDays=[...schedule(h,old)];
// Extend the initial configuration into earlier dates, without splitting an existing weekly/monthly period.
if(start<old){for(const [field,base] of [['rules',baseRule],['targets',baseTarget],['schedules',{days:baseDays}]]){const arr=h[field]||(h[field]=[]);if(arr.some(x=>x.from<=start))continue;const initial=arr.find(x=>x.from===old);if(initial){if(field==='rules'&&initial.period==='interval'&&recorded)initial.anchor=initial.anchor||old;initial.from=start}else{const entry={...base,from:start};if(field==='rules'&&entry.period==='interval'&&recorded)entry.anchor=entry.anchor||old;arr.push(entry)}}}
// Without history, an interval should be anchored to the newly chosen start date.
if(!recorded){const active=(h.rules||[]).filter(x=>x.from<=start).sort((a,b)=>b.from.localeCompare(a.from))[0];if(active&&active.period==='interval')active.anchor=start;}
h.created=start;}
// Compute individual and group streaks together in chronological order.
function allStreaks812(hs,cache){
 const streaks=hs.map(()=>({current:0,best:0}));
 const rows=hs.map(h=>{
  let row=cache.rows.get(h);
  if(!row)cache.rows.set(h,row=new Uint8Array(cache.dates.size));
  return row
 });
 const end=today();
 let current=0,best=0;
 for(const [k,i] of cache.dates){
  let missed=false,recorded=false,gap=false,n=0,total=0;
  for(let j=0;j<hs.length;j++){
   const h=hs[j],st=streaks[j],row=rows[j];
   if(k<h.created)continue;
   if(!row[i]){
    const a=assess81(h,k);
    row[i]=!a?1:a.pending?4:a.ok?3:2
   }
   if(row[i]===1){
    if(isBreak(h)&&planned(h,k)&&!neutral(h,k)){
     gap=true;
     if(k<end)st.current=0
    }
   }else if(row[i]===2){
    total++;recorded=missed=true;st.current=0
   }else if(row[i]===3){
    n++;total++;recorded=true;st.current++;if(st.current>st.best)st.best=st.current
   }
  }
  cache.daily.set(k,{n,total,p:total?Math.round(n/total*100):0});
  if(gap){if(k<end)current=0;continue}
  if(!recorded)continue;
  if(missed)current=0;
  else if(++current>best)best=current
 }
 hs.forEach((h,j)=>cache.series.set(h,streaks[j]));
 return {current,best}
}

let chart85='week',page85=0,lastFilter85=''
matchMedia('(min-width:1000px) and (hover:hover) and (pointer:fine)').addEventListener('change',()=>{if(tab==='stats')render()})
function deskStats85(html,hs,days,a,sr){
 const L=(uk,en)=>prefs.lang==='en'?en:uk
 if(lastFilter85!==statFilter){page85=0;lastFilter85=statFilter}
 const pages=Math.ceil(hs.length/8)
 page85=Math.max(0,Math.min(page85,pages-1))
 const controls=html.slice(html.indexOf('<select'),html.indexOf('<div class="card">')).replace('id="statFilter"','id="statFilter" aria-label="'+t('Звички')+'"')
 const note=html.slice(html.indexOf('<p class="hint">'),html.lastIndexOf('</div>'))
 const week=chart85==='week'
 const switcher=[['week',L('7 днів','7 days')],['map',L('Карта року','Year map')]].map(([id,label])=>`<button data-chart85="${id}" aria-pressed="${id===chart85}">${label}</button>`).join('')
 const stats=[[a.n,t('Виконань')],[sr.current,t('Поточна серія')],[sr.best,t('Найдовша серія')]]
 function trend(){
  const points=Array.from({length:7},(_,i)=>{
   const date=shift(new Date(),i-6),k=dateKey(date),d=dayStats(k,hs)
   return {...d,k,date,x:25+i*50,y:130-d.p*1.05}
  })
  const paths=points.reduce((r,d,i)=>{
   if(d.total){if(!points[i-1]?.total)r.push([]);r[r.length-1].push(d)}
   return r
  },[])
  return `<div class="curve85"><svg viewBox="0 0 350 145" aria-hidden="true"><defs><linearGradient id="shade85" x2="0" y2="1"><stop stop-color="var(--accent)" stop-opacity=".38"/><stop offset="1" stop-color="var(--accent)" stop-opacity="0"/></linearGradient></defs>
  ${[25,60,95,130].map(y=>`<path d="M10 ${y}H340" stroke="currentColor" stroke-opacity=".12" stroke-dasharray="3 4"/>`).join('')}
  ${paths.map(group=>{let path='M'+group.map(d=>d.x+' '+d.y).join(' L');return `<path d="${path} V144 H${group[0].x}Z" fill="url(#shade85)"/><path d="${path}" fill="none" stroke="var(--accent)" stroke-linejoin="round" stroke-width="3"/>`}).join('')}
  ${points.filter(d=>d.total).map(d=>`<circle cx="${d.x}" cy="${d.y}" r="4" fill="var(--card)" stroke="var(--accent)" stroke-width="2.5"/>`).join('')}</svg>
  <div>${points.map(d=>`<button data-showday="${d.k}" title="${d.k} · ${d.n} / ${d.total}"><b>${d.total?d.p+'%':'—'}</b><small>${fmt(d.date,{weekday:'short'})}</small></button>`).join('')}</div></div>`
 }
 const rows=hs.slice(page85*8,page85*8+8).map(h=>{
  const {value:v,caption}=periodSummary86(h,days),st=series(h)
  return `<button class="line85" data-filter="${esc(h.id)}"${colorStyle(h)}><span class="name85"><em>${sym(h)}</em><span><b>${esc(h.name)}</b>${caption.replace(t('Кількість за період')+': ','')}</span></span><span>${v.n} / ${v.total}</span><span><i><u style="width:${v.p}%"></u></i>${v.total?v.p+'%':'—'}</span><span>${st.current}</span><span>${st.best}</span></button>`
 }).join('')
 return `<section class="deskStats85"><div class="filter85">${controls}<!--review85--></div>
 <div class="split85"><div class="railStats85">
 <section class="panel85 overview85">
 <div class="lead85"><div class="dial85" style="--fill:${a.p}%"><b>${a.total?a.p+'%':'—'}</b></div><div><h2>${t('Регулярність')}</h2><small>${fmt(parseDate(days[0]||today()),{day:'numeric',month:'short',year:'numeric'})} – ${fmt(new Date(),{day:'numeric',month:'short'})}</small></div></div>
 <div class="facts85">${stats.map(([val,label])=>`<div><b>${val}</b><small>${label}</small></div>`).join('')}</div>
 <details><summary>${L('Як рахуємо','Calculation')}</summary>${note}</details></section>
 <section class="panel85"><div class="switch85"><strong>${L('Активність','Activity')}</strong>${switcher}</div>${week?trend():annualHeat(hs)}</section></div>
 <section class="panel85"><div class="pager85"><h2>${t('Детальна статистика')}</h2>${pages>1?`<button data-page85="-1" aria-label="${t('Попередній')}" ${page85?'':'disabled'}>‹</button>${page85+1} / ${pages}<button data-page85="1" aria-label="${t('Наступний')}" ${page85+1===pages?'disabled':''}>›</button>`:''}</div>
 ${hs.length===1&&isBreak(hs[0])?breakInsights(hs[0]):''}
 <div class="line85">${['Звички','Виконань','Регулярність','Поточна серія','Найдовша серія'].map(n=>'<span>'+t(n)+'</span>').join('')}</div>${rows}</section></div></section>`
}

let filter88='', visible88=[]
const category88=h=>categories().find(c=>c.id===h.categoryId)
function tag88(h){
 const c=category88(h)
 return c?`<small class="tag88"><i style="background:${catColor(c)}"></i>${esc(c.emoji)} ${esc(c.name)}</small>`:''
}
function choices88(){return categories().map(c=>`<option value="${esc(c.id)}" ${filter88===c.id?'selected':''}>${esc(c.emoji)} ${esc(c.name)}</option>`).join('')}
function tools88(list){
 visible88=list.map(h=>h.id)
 return `<div class="tools88"><button data-categories="1">${t('Категорії')}</button>
 ${state.habits.length?`<button data-bulk88="1" ${list.length?'':'disabled'}>${ct('Bulk edit','Групове редагування')}</button>`:''}
 ${categories().length&&state.habits.length?`<select id="filter88" aria-label="${t('Категорія')}"><option value="">${ct('All categories','Усі категорії')}</option><option value="-" ${filter88==='-'?'selected':''}>${t('Без категорії')}</option>${choices88()}</select>`:''}</div>${state.habits.length?vacationLink88():''}`
}

function bulk88(){
 const group=management, ids=new Set(visible88)
 openSystem(`<h2>${ct('Bulk edit','Групове редагування')}</h2>
 <form id="batch88"><label><input type="checkbox" id="all88"> ${ct('Select all','Вибрати всі')} · ${ids.size}</label>
 <div class="pick88">${state.habits.filter(h=>ids.has(h.id)).map(h=>`<label><input type="checkbox" name="item" value="${esc(h.id)}">${esc(h.name)}</label>`).join('')}</div>
 <label for="action88">${t('Дії')}</label><select id="action88"><option value="cat">${t('Категорія')}</option><option value="color">${t('Колір')}</option><option value="archive">${t(group==='archived'?'Відновити':'Архівувати')}</option></select>
 <select id="assign88" required aria-label="${t('Категорія')}"><option value="">${ct('Choose category','Вибрати категорію')}</option><option value="-">${t('Без категорії')}</option>${choices88()}</select>
 <select hidden id="tint88" aria-label="${t('Колір')}">${Object.entries(palette).map(([id,v])=>`<option value="${id}">${t(v[0])}</option>`).join('')}</select>
 <div class="system-actions"><button type="button" data-close-system="1">${t('Скасувати')}</button><button class="primary" disabled id="apply88">${t('Зберегти')}</button></div></form>`)
 const form=$('#batch88'),all=$('#all88'),items=[...form.querySelectorAll('[name=item]')],act=$('#action88'),cat=$('#assign88'),color=$('#tint88'),apply=$('#apply88')
 cat.value=''
 form.onchange=e=>{
 if(e.target===all)items.forEach(i=>i.checked=all.checked)
 const n=items.filter(i=>i.checked).length
 all.checked=n===items.length;all.indeterminate=n>0&&!all.checked
 cat.hidden=cat.disabled=act.value!=='cat';color.hidden=act.value!=='color'
 apply.disabled=!n;apply.textContent=t('Зберегти')+' · '+n
 }
 form.onsubmit=e=>{
 e.preventDefault()
 const chosen=new Set(items.filter(i=>i.checked).map(i=>i.value)),hs=state.habits.filter(h=>chosen.has(h.id))
 if(!hs.length||act.value==='cat'&&cat.value!=='-'&&!categories().some(c=>c.id===cat.value))return
 if(act.value==='archive'&&!confirm(act.selectedOptions[0].text+' · '+hs.length+'?'))return
 closeSystem()
 mutate(()=>{for(const h of hs){
 if(act.value==='cat')h.categoryId=cat.value==='-'?'':cat.value
 else if(act.value==='color')h.color=color.value
 else if(group==='archived'){for(const x of h.archives||[])if(x.from<=today()&&!x.to)x.to=today()}
 else if(!archived(h,today()))(h.archives??=[]).push({from:today(),to:null})
 }})
 }
}
