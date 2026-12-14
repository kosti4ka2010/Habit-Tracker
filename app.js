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
   return `<details class="day-block" ${prefs.dayFold&&n===all.length?'':'open'}><summary><strong>${names()[i]}</strong><small>${i?prefs.dayTimes[i-1]:''}</small><span>${n}/${all.length}</span></summary>${visible.map(h=>{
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

// Habit Tracker 0.8.0 Preview 4 — start after all classic scripts have loaded.
apply();render();bindNavDrag();bindCloudPullRefresh();if(firstVisit())startOnboarding(false);else runLaunchAnimation();if('serviceWorker'in navigator&&window.isSecureContext&&/^https?:$/.test(location.protocol)){navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(r=>r.update().catch(err=>{if(!r.active&&!navigator.serviceWorker.controller)throw err})).catch(()=>{if(!navigator.serviceWorker.controller)$('#notice').textContent=t('Офлайн-режим недоступний.')})}
if(cloudEnabled)cloudCheck();
