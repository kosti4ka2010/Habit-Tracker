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
   const visible=all.filter(h=>k!==today()||!prefs.hideCompleted||!done(h.id,k));
   if(!visible.length)return '';
   const n=all.filter(h=>done(h.id,k)).length;
   return `<details class="day-block" ${prefs.dayFold&&n===all.length?'':'open'}><summary><strong>${names()[i]}</strong><small>${i?prefs.dayTimes[i-1]:''}</small><span>${n}/${all.length}</span><span class="release-chevron">${icon('chevron')}</span></summary>${visible.map(h=>{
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
 return {page,list,part,order}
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
 if(best)notes.push(`<b>${L('Найстабільніша звичка','Most consistent')} · ${esc(best.h.name)}</b>${hint(L('За останні 28 днів','Last 28 days')+' · '+best.a.n+' / '+best.a.total+' ('+best.a.p+'%)')}`);
 if(rise)notes.push(`<b>${L('Найбільший приріст','Most improved')} · ${esc(rise.h.name)}</b>${hint(rise.b.p+'% → '+rise.a.p+'% · '+L('два періоди по 28 днів','two 28-day periods'))}`);
 const w=summary(shift(end,-55),56,hs).days;
 const byday=Array.from({length:7},(_,i)=>w.filter((x,j)=>j%7===i&&x.total)).filter(a=>a.length>=5).map(a=>({k:a[0].k,p:Math.round(sum(a,x=>x.n)*100/sum(a,x=>x.total))})).sort((x,y)=>x.p-y.p);
 if(byday.length===7&&byday[0].p<byday[6].p)notes.push(`<b>${L('Найменше виконання','Lowest completion')} · ${fmt(parseDate(byday[0].k),{weekday:'long'})}</b>${hint(byday[0].p+'% · '+L('за 8 тижнів','over 8 weeks'))}`);
 return notes.join('')||hint(L('Потрібно щонайменше 5 оцінених цілей однієї звички за 28 днів.','At least 5 assessed goals for one habit over 28 days are needed.'))
}
function stats(){
 if(!report)return `<div class="eight">${button('review',L('Огляд тижня та висновки','Weekly review & insights')+'　↗','','e-wide e-main')}</div>`;
 const now=new Date(),start=shift(now,-((now.getDay()+6)%7)+week*7),end=shift(start,6),len=week===0?(now.getDay()+6)%7+1:7;
 const hs=state.habits.filter(h=>!statFilter||statFilter==='all'||statFilter===h.id);
 const group=hs.length?hs:state.habits;
 const a=summary(start,7,group),b=summary(shift(start,-7),len,group),d=a.days[pick<0||pick>=len?len-1:pick];
 const date=x=>fmt(x,{day:'numeric',month:'short'}),pct=v=>v===null?'—':v+'%';
 return `<section class="eight card e-report">${row('<h2>'+L('Огляд тижня','Weekly review')+'</h2>',`<button class="e-btn" type="button" data-eight="review" aria-label="${L('Закрити огляд','Close review')}">×</button>`)}
 <div class="e-week-nav"><button type="button" class="e-btn" data-eight="prev" aria-label="${L('Попередній тиждень','Previous week')}">‹</button><b>${date(start)} – ${date(end)}</b><button type="button" class="e-btn" data-eight="nextWeek" aria-label="${L('Наступний тиждень','Next week')}" ${week>=0?'disabled':''}>›</button></div>
 ${week<0?button('nowWeek',L('До поточного тижня','Back to this week'),'','e-wide'):''}
 <div class="e-metrics">${[[pct(a.p),L('Виконання','Completion')],[a.n+'/'+a.total,L('Цілі','Goals')],[a.perfect,L('Ідеальні дні','Perfect days')]].map(([v,t])=>`<div><b>${v}</b><small>${t}</small></div>`).join('')}</div>
 ${hint(L('За ті самі дні минулого тижня','Same days last week')+' · '+pct(b.p))}
 <div class="e-bars">${a.days.map((x,i)=>`<button type="button" data-eight="bar" data-arg="${i}" ${x.k>day()?"disabled":""} class="${x===d?'e-active':''}"><small>${x.total?x.p+'%':'—'}</small><i style="height:${Math.max(3,x.p)}px"></i>${fmt(parseDate(x.k),{weekday:'short'})}</button>`).join('')}</div>
 ${row('<b>'+date(parseDate(d.k))+'</b>',d.total?button('date',d.n+' / '+d.total+'　↗',d.k):'—')}
 ${hint(L('Враховано план на сьогодні. Паузи, пропуски з причиною та відкриті гнучкі цілі не враховано. Ідеальні дні рахуються після завершення дня.','Includes today’s plan. Excused skips, pauses and pending flexible goals are excluded. Perfect days count after the day ends.'))}
 <h2>${L('Висновки','Insights')}</h2>${insights(week===0?shift(now,-1):end,group)}</section>`
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-eight]');if(!b)return;
 const x=b.dataset.arg,i=Number(x);
 switch(b.dataset.eight){
 case 'review':report=!report;render();break;
 case 'nowWeek':week=0;pick=-1;render();document.querySelector('.e-report')?.classList?.add('calendar-enter83');break;
 case 'prev':case 'nextWeek':week=Math.min(0,week+(b.dataset.eight==='prev'?-1:1));pick=-1;render();document.querySelector('.e-report')?.classList?.add('calendar-enter83');break;
 case 'bar':if(week===0&&i>(new Date().getDay()+6)%7)return;pick=i;{const review=document.querySelector('.e-report');if(review&&review.matches?.('.e-report'))review.outerHTML=stats();else render()}break;
 case 'date':tab='today';selected=parseDate(x);render();$('main').scrollTop=0;break
 }
});
return {stats};
})();
// Habit Tracker 0.8.2 Alpha 3 — start after all classic scripts have loaded.
apply();render();bindNavDrag();bindCloudPullRefresh();if(firstVisit())startOnboarding(false);else runLaunchAnimation();if('serviceWorker'in navigator&&window.isSecureContext&&/^https?:$/.test(location.protocol)){navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(r=>r.update().catch(err=>{if(!r.active&&!navigator.serviceWorker.controller)throw err})).catch(()=>{if(!navigator.serviceWorker.controller)$('#notice').textContent=t('Офлайн-режим недоступний.')})}
if(cloudEnabled)cloudCheck();
