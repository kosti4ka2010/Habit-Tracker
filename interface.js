function snapshot(){return JSON.stringify(state)}
function commit(before,completionId=null){const effect=completionId?completionDelta(before,completionId):null;
  if (!save()) {
    state = JSON.parse(before);
    clearTimeout(undoTimer);
    undoState = null;
    $('#undoBanner').hidden = true;
    render();
    return false;
  }
  if(effect){
    const {prior,after}=effect
    if(!prior.done&&after.done)feedback103.play(after.daily.total>0&&after.daily.n===after.daily.total&&prior.daily.n<prior.daily.total?'day':'habit')
    else if(prior.done&&!after.done||after.count<prior.count)feedback103.play('undo')
    else if(after.count>prior.count)feedback103.play('step')
  }
  if(effect && !effect.prior.done && effect.after.done && motionAllowed()){
    try{navigator.vibrate?.(12)}catch{}
  }
  undoState = before;
  progressId86=completionId;
  try{render()}finally{progressId86=null}
  if(effect)showCompletionDelta(effect);const banner=$('#undoBanner');$('#undoLabel').textContent=t('Зміни збережено');$('#undoButton').textContent=t('Скасувати дію');if(banner.hidden){hover82=holding82=focus82=false}banner.hidden=false;armUndo82();return true}
function mutate(fn,completionId=null){const before=snapshot();fn();commit(before,completionId)}
function clearStatus(h,k){if(state.statuses?.[k])delete state.statuses[k][h.id]}
function openSystem(html){$('#systemContent').innerHTML=html;const box=$('#systemDialog');box.dataset.dirty87='0';box.querySelector('.grip87')?.remove();if(box.querySelector('[data-close-system]'))sheet87(box);if(!box.open)$('#systemDialog').showModal()}
const closeSystem=()=>$('#systemDialog').close();
function menuButton(key,id,label,disabled=false){
 const path={edit:'M4 16L16 4l4 4L8 20H4zM14 6l4 4',addnote:'M5 3h14v18H5zM9 9h6M9 13h4',skipday:'M5 5l10 7-10 7zM19 5v14',duplicate:'M9 9h12v12H9zM5 15H3V3h12v2',archive:'M3 4h18v5H3zM5 9v11h14V9M10 13h4',pausehabit:'M8 5v14M16 5v14',resume:'M6 4l13 8-13 8z',uphabit:'M5 14l7-7 7 7',downhabit:'M5 10l7 7 7-7'}[key]
 return `<button data-${key}="${esc(id)}" ${disabled?'disabled':''}>${path?`<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="${path}"/></svg>`:''}${t(label)}</button>`}
function showMenu(h,manage=false){const k=manage?today():dateKey(selected),future=k>today(),a=archived(h,today()),p=paused(h,today()),st=status(h,k),note=state.notes?.[k]?.[h.id];const extras=extra88(h)+menuButton('duplicate',h.id,'Дублювати')+(!a?menuButton(p?'resume':'pausehabit',h.id,p?'Відновити зараз':'Призупинити'):'')+menuButton(a?'restore':'archive',h.id,a?'Відновити':'Архівувати')+(manage?menuButton('uphabit',h.id,'Перемістити вгору')+menuButton('downhabit',h.id,'Перемістити вниз'):'');openSystem(`<h2>${sym(h)} ${esc(h.name)}</h2>${manage?'':`<p class="muted">${k}</p>`}<div class="menu-list quick87"><div class="top87">${menuButton('edit',h.id,'Редагувати')}${pinAction87(h)}</div>${everyday91.menu(h,manage)}${isBreak(h)?menuButton('insights',h.id,'Деталі звички'):''}${manage?'':menuButton('addnote',h.id,note?'Редагувати нотатку':'Додати нотатку',future)+(st?menuButton('clearstatus',h.id,'Прибрати статус',future):menuButton('skipday',h.id,'Пропустити день',future||paused(h,k)||(!planned(h,k)&&amount(h,k)===0)))+(rule(h,k).type!=='check'||flexible(h,k)?menuButton('markcomplete',h.id,'Позначити виконаним',future||neutral(h,k)||(!planned(h,k)&&amount(h,k)===0)||done(h.id,k)):'')}<details class="menu-more" ${manage&&(a||p)?'open':''}><summary>${t('Більше дій')}</summary><div class="menu-list">${extras}</div></details><button class="remove88" data-delete="${esc(h.id)}">${ct("Delete habit","Видалити звичку")}</button><button data-close-system="1">${t('Закрити')}</button></div>`)}
function moveItem(arr,id,delta){const i=arr.findIndex(x=>x.id===id),j=i+delta;if(i>=0&&j>=0&&j<arr.length)[arr[i],arr[j]]=[arr[j],arr[i]]}

let settingsSection='';let renderedTab=null,renderedSection='';let progressId86=null;
function render(){
 setPerformance86();
 const old=render81;
 render81={day:dateKey(new Date()),ranges:new Map(),weekdays:new Map()};
 try{
  if(tab!=='settings'){query87='';scroll87.clear()}
  const result=paint81();paint84()
  if(tab==='settings'&&!settingsSection&&query87)filter87()
  return result}finally{render81=old}
}
// Keep native button semantics and allow keyboard navigation in either layout.
document.querySelector('.nav').addEventListener('keydown',e=>{
 const current=e.target.closest('button[data-tab]')
 if(!current||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return
 const buttons=[...e.currentTarget.querySelectorAll('button[data-tab]')]
 const i=buttons.indexOf(current),n=buttons.length
 const next={ArrowLeft:(i+n-1)%n,ArrowUp:(i+n-1)%n,ArrowRight:(i+1)%n,ArrowDown:(i+1)%n,Home:0,End:n-1}[e.key]
 if(!Number.isInteger(next))return
 e.preventDefault();e.stopPropagation()
 buttons[next].focus({preventScroll:true});buttons[next].click()
})
const navSymbols90={
 today:'<path d="M3.5 10 12 3l8.5 7v10.5H15v-7H9v7H3.5Z"/>',
 stats:'<path stroke-width="2.8" d="M5 20v-7m7 7V4m7 16V9"/>',
 habits:'<path d="m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5"/>'
}
function navIcon90(id){
 const symbol=navSymbols90[id]
 return symbol?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+symbol+'</svg>':icon(id)
}
function quickFilter95(hs,k){
 const hidden=hs.filter(h=>done(h.id,k)).length
 const label=ct('Unfinished only','Лише невиконані')
 return `<button type="button" class="filter95" data-unfinished95="1" aria-pressed="${prefs.hideCompleted}"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${prefs.hideCompleted?'M4 12l5 5L20 6':'M3 6h18M6 12h12M10 18h4'}"/></svg>${prefs.hideCompleted?ct('Show all','Показати всі')+' · '+hidden:label}</button>`
}
function brandHome96(){
 const heading=document.querySelector('main>.header h1')
 const label=ct('Habit Tracker — return to today','Habit Tracker — повернутися до сьогоднішнього дня')
 let home=heading.querySelector('.home96')
 if(!home){
  home=document.createElement('button')
  home.type='button'
  home.className='home96'
  home.dataset.now87='1'
  home.textContent='Habit Tracker'
  heading.replaceChildren(home)
 }
 home.setAttribute('aria-label',label)
 home.title=label
 const side=document.querySelector('.nav .desktop-brand')
 if(side){
  side.setAttribute('role','button')
  side.tabIndex=0
  side.setAttribute('aria-label',label)
  side.onclick=()=>home.click()
  side.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();home.click()}}
 }
}
function paint81(){if(recentNotices && noticeLanguage!==prefs.lang)showNotices(recentNotices);const progress82=readProgress82(tab==='today'?dateKey(selected):null);const tabChanged=renderedTab!==null&&renderedTab!==tab;const sectionChanged=tab==='settings'&&renderedTab==='settings'&&renderedSection!==settingsSection;const k=dateKey(selected),hs=tab==='today'?eligible(k):[],{n,p,total}=dailyDisplay(k,hs);$('#dateLabel').textContent=fmt(new Date(),{weekday:'long',day:'numeric',month:'long'});$('#add').innerHTML=icon('plus');$('#add').setAttribute('aria-label',t('Додати звичку'));$('.nav').setAttribute('aria-label',t('Навігація'));const nav=$('.nav'),tabs=[['today','Сьогодні'],['stats','Статистика'],['habits','Звички'],['settings','Налаштування']];if(!nav.children.length)nav.innerHTML='<span class="nav-pill" aria-hidden="true"></span>'+tabs.map(([id])=>`<button data-tab="${id}">${navIcon90(id)}<span></span></button>`).join('')+'<div class="desktop-brand"><img src="icon.png" alt=""><span>Habit Tracker</span></div><div class="desktop-foot">v1.0.3</div>';brandHome96();nav.style.setProperty('--tab-index',tabs.findIndex(([id])=>id===tab));for(const [id,label] of tabs){const b=nav.querySelector(`[data-tab="${id}"]`);b.setAttribute('aria-label',t(label));b.classList.toggle('active',tab===id);b.setAttribute('aria-current',tab===id?'page':'false');b.querySelector('span').textContent=t(label)}document.documentElement.dataset.activeTab=tab;applyTabAccent();let html='';if(tab==='today'){const start=shift(selected,-((selected.getDay()+6)%7));html=`<div class="today-layout"><div class="today-overview">${prefs.showProgress?`<div class="card row daily-progress-card"><div class="ring" style="--progress:${p}%"><span>${total?p+'%':'—'}</span></div><div><b>${t('Прогрес дня')}</b>${hs.some(h=>flexible(h,k))?`<small style="display:block">${t('Щоденні цілі та інтервали')}</small>`:''}<p class="muted">${n} ${t('з')} ${total} ${t('виконано')}</p></div></div>`:''}${prefs.showCalendar?`<div class="calendar-switch"><button data-cal="week" class="${calendarMode==='week'?'selected-control':''}">${t('Тиждень')}</button><button data-cal="month" class="${calendarMode==='month'?'selected-control':''}">${t('Місяць')}</button></div><div class="row between calendar-head"><button ${calendarMode==='week'?'data-shift="-7"':'data-monthshift="-1"'} aria-label="${t('Попередній')}">‹</button><div class="date87"><b>${fmt(selected,{month:'long',year:'numeric'})}</b></div><button ${calendarMode==='week'?'data-shift="7"':'data-monthshift="1"'} aria-label="${t('Наступний')}">›</button></div>${calendarMode==='week'?`<div class="week">${Array.from({length:7},(_,i)=>dateButton(shift(start,i),'week')).join('')}</div>`:monthCalendar()}`:''}</div><div class="today-habits"><h2 class="heading95">${k===today()?t('Сьогодні'):fmt(selected,{day:'numeric',month:'long'})}${k<=today()&&(hs.length||prefs.hideCompleted)?quickFilter95(hs,k):''}</h2>${k>today()?`<p class="muted">${t('Майбутній день — лише перегляд.')}</p>`:''}${list87(hs,k)||(!state.habits.length?emptyCard('today'):`<div class="card muted">${t(prefs.hideCompleted&&hs.length&&hs.every(h=>done(h.id,k))&&k<=today()?'Усі звички виконано.':'Немає звичок у цей день.')}</div>`)}</div></div>`;}else if(tab==='stats'){const review=weeklyReview.stats();html=review.includes('e-report')?review:analytics().replace('<!--review85-->',review)}else if(tab==='habits'){html=habitsView()}else{html=settingsView()}const view=$('#view');view.classList.remove('tab-enter','section-enter','stats-reveal','review-reveal','year-reveal');view.innerHTML=html;if(tabChanged||sectionChanged){void view.offsetWidth;view.classList.add(tabChanged?'tab-enter':'section-enter')}playProgress82(view,progress82);statsMotion(view);renderedTab=tab;renderedSection=settingsSection;studio.enhance();}
$('#modeSvg').onclick=()=>{editorIconMode='svg';iconEditor()};$('#modeEmoji').onclick=()=>{editorIconMode='emoji';iconEditor()};$('#svgPicker').onclick=e=>{const b=e.target.closest('[data-icon-svg]');if(b){$('#symbol').value=b.dataset.iconSvg;iconEditor()}};$('#emojiPicker').onclick=e=>{const b=e.target.closest('[data-icon-emoji]');if(b){$('#emojiInput').value=b.dataset.iconEmoji;iconEditor()}};$('#emojiInput').oninput=()=>{const v=$('#emojiInput').value.trim();$('#iconPreview').innerHTML=sym({symbol:$('#symbol').value,iconMode:'emoji',emoji:v});for(const b of $('#emojiPicker').children)b.setAttribute('aria-pressed',b.dataset.iconEmoji===v)};
function updateCounterEditor(){const counter=$('#trackingType').value!=='check';$('#counterSettings').hidden=!counter;$('#dailyTarget').disabled=!counter;$('#unit').disabled=!counter;$('#counterStep').disabled=!counter;$('#stepFields').hidden=!counter;if($('#trackingType').value==='time'){$('#unit').value=t('хвилин');$('#unit').readOnly=true}else $('#unit').readOnly=false;updatePeriodEditor();}function updatePeriodEditor(){const v=$('#goalPeriod').value;$('#intervalFields').hidden=v!=='interval';$('#intervalDays').disabled=v!=='interval';$('#deadlineFields').hidden=v!=='once';$('#deadline').disabled=v!=='once';$('#deadline').required=v==='once';$('#scheduleDays').hidden=v!=='day';$('#scheduleLabel').hidden=v!=='day';$('#scheduleHint').hidden=v!=='day';}$('#goalPeriod').onchange=updatePeriodEditor;$('#trackingType').onchange=updateCounterEditor;function edit(h){$('#ideaSchedule')?.remove();if($('#systemDialog').open)closeSystem();let template=$('#editorTemplates');if(!template){template=document.createElement('button');template.type='button';template.id='editorTemplates';template.dataset.templates='1';template.className='editor-templates';$('#editTitle').after(template)}template.textContent=t('Обрати шаблон');template.hidden=!!h;editing=h?.id||null;editorKind=isBreak(h)?'break':'build';editorBuildConfig=null;$('#editTitle').textContent=t(h?'Редагувати звичку':'Нова звичка');$('#appearanceDetails').open=false;$('#advancedDetails').open=false;$('#appearanceSummary').textContent=t('Оформлення');$('#advancedSummary').textContent=t('Додаткові параметри');for(const [id,label] of [['name','Назва'],['goal',"Опис цілі (необов'язково)"]])document.querySelector('label[for='+id+']').textContent=t(label);$('#goal').placeholder=t('Наприклад, 20 хвилин');$('#cancel').textContent=t('Скасувати');$('#saveBtn').textContent=t('Зберегти');$('#name').value=h?.name||'';$('#goal').value=h?.goal||'';const editDay=h&&h.created>today()?h.created:today(),target=h?targetInfo(h,editDay):{target:1,unit:''};for(const [id,label] of [['trackingType','Тип відстеження'],['dailyTarget','Кількість на день'],['unit','Одиниця (необов’язково)']])document.querySelector('label[for='+id+']').textContent=t(label);$('#trackingType').innerHTML=`<option value="check">${t('Галочка (так / ні)')}</option><option value="count">${t('Лічильник')}</option><option value="time">${t('Тривалість')}</option>`;const r=h?rule(h,editDay):{period:prefs.defaultPeriod,type:prefs.defaultType,interval:3,step:1,end:null,deadline:null};$('#trackingType').value=r.type;$('#dailyTarget').value=h&&r.type!=='check'?target.target:10;$('#unit').value=target.unit;$('#unit').placeholder=t('сторінок, разів, хвилин');unitList88();$('#targetHint').textContent=t('Зміни періоду та цілі діють від сьогодні.');$('#generalHeading').textContent=t('Основне');$('#trackingHeading').textContent=t('Відстеження');for(const [id,l] of [['startDate','Дата початку'],['endDate','Дата завершення (необов’язково)'],['dailyTarget','Кількість за цільовий період'],['counterStep','Крок лічильника'],['goalPeriod','Період цілі'],['intervalDays','Інтервал у днях'],['deadline','Кінцева дата']])document.querySelector(`label[for=${id}]`).textContent=t(l);$('#startDate').value=h?.created||today();$('#startDate').disabled=false;for(const id of ['startDate','endDate','deadline'])$('#'+id).lang=prefs.lang==='pl'?'pl-PL':prefs.lang==='sk'?'sk-SK':prefs.lang==='en'?'en-US':'uk-UA';$('#startDate').min='1900-01-01';$('#startDate').max=firstRecord(h)||'9998-12-31';$('#startDate').setCustomValidity('');$('#startDate').oninput=()=>$('#startDate').setCustomValidity('');$('#endDate').value=r.end||'';const periodOption=([v,l])=>`<option value="${v}">${t(l)}</option>`;$('#goalPeriod').innerHTML=[['day','Щодня'],['week','Щотижня'],['month','Щомісяця']].map(periodOption).join('')+`<optgroup label="${t('Інші періоди')}">${[['interval','Кожні N днів'],['once','Одноразова ціль']].map(periodOption).join('')}</optgroup>`;$('#goalPeriod').value=r.period;$('#intervalDays').value=r.interval||3;$('#deadline').value=r.deadline||today();$('#counterStep').value=h?.counterStep||r.step||1;updateCounterEditor();$('#symbol').value=h?.symbol||'✓';if(!$('#symbol').value)$('#symbol').value='✓';editorIconMode=h?.iconMode==='emoji'?'emoji':'svg';$('#emojiInput').value=h?.emoji||'';$('#iconLabel').textContent=t('Іконка');$('#modeSvg').textContent=t('Векторна іконка');$('#modeEmoji').textContent=t('Емодзі');$('#emojiLabel').textContent=t('Обери або введи емодзі');$('#emojiHint').textContent=t('Використай клавіатуру емодзі iPhone або встав один емодзі.');$('#iconPreviewLabel').textContent=t('Попередній перегляд');iconEditor();document.querySelector('label[for=habitColor]').textContent=t('Колір звички');$('#habitColor').innerHTML=[['','Акцент застосунку'],...Object.entries(palette).map(([id,p])=>[id,p[0]])].map(([id,label])=>`<option value="${id}" ${id===(h?.color||'')?'selected':''}>${t(label)}</option>`).join('');$('#scheduleLabel').textContent=t('Дні тижня');$('#scheduleHint').textContent=t('Зміни розкладу діють від сьогодні; попередні дні не змінюються.');const days=h?schedule(h,editDay):ALL_DAYS;$('#scheduleDays').innerHTML=DAY_ORDER.map((d,i)=>`<label><span>${t(DAY_NAMES[i])}</span><input type="checkbox" name="weekday" value="${d}" ${days.includes(d)?'checked':''}></label>`).join('');updatePeriodEditor();renderKindEditor();let options=$('#options89')
 if(!options){
  options=document.createElement('details');options.id='options89';options.className=$('#appearanceDetails').className
  options.innerHTML='<summary></summary><p class="hint"></p>'
  const first=document.querySelector('label[for=trackingType]')
  first.before(options)
  for(const el of [document.querySelector('label[for=goal]'),$('#goal'),first,$('#trackingType'),$('#counterSettings'),document.querySelector('label[for=goalPeriod]'),$('#goalPeriod'),$('#intervalFields'),$('#deadlineFields')])options.append(el)
  options.addEventListener('invalid',()=>options.open=true,true)
 }
 options.open=!!h||$('#trackingType').value!=='check'||$('#goalPeriod').value!=='day'
 options.querySelector('summary').textContent=ct('Goal & tracking','Ціль і відстеження')
 options.querySelector('p').textContent=ct('For a daily checkmark, just enter a name. Choose a counter or minutes for a numeric goal.','Для щоденної галочки достатньо назви. Для кількісної цілі вибери лічильник або хвилини.')
 $('#editTitle').tabIndex=-1;$('#editTitle').setAttribute('autofocus','');$('#editor').dataset.dirty87='0';sheet87($('#editor'));$('#editor').showModal();$('#editor').scrollTop=0;$('#editTitle').focus({preventScroll:true})}$('#add').onclick=()=>edit();$('#cancel').onclick=()=>$('#editor').close();$('#habitForm').addEventListener('invalid',e=>{const details=e.target.closest('details');if(details)details.open=true;if(e.target.id==='startDate'&&e.target.validity.rangeOverflow)e.target.setCustomValidity(t('Дата початку не може бути пізнішою за перший збережений запис.'))},true);$('#habitForm').onsubmit=e=>{e.preventDefault();const name=$('#name').value.trim();if(!name)return;const period=editorKind==='break'?'day':$('#goalPeriod').value,type=editorKind==='break'?'check':$('#trackingType').value,days=editorKind==='break'?ALL_DAYS.slice():[...document.querySelectorAll('[name=weekday]:checked')].map(x=>Number(x.value)).sort();if(period==='day'&&!days.length){$('#advancedDetails').open=true;alert(t('Обери щонайменше один день.'));return}const target=type==='check'?1:Number($('#dailyTarget').value),unit=type==='check'?'':type==='time'?'min':$('#unit').value.trim(),step=type==='check'?1:Number($('#counterStep').value),interval=period==='interval'?Number($('#intervalDays').value):1,start=$('#startDate').value,end=$('#endDate').value||null,deadline=period==='once'?$('#deadline').value:null;if(!Number.isInteger(target)||target<1||target>9999||!Number.isInteger(step)||step<1||step>9999||!Number.isInteger(interval)||interval<1||interval>365){alert(t('Введи коректну кількість.'));return}if(!validDate(start)||(end&&(!validDate(end)||end<start))||(deadline&&(!validDate(deadline)||deadline<start))||(period==='once'&&!deadline)){alert(t('Вибери коректні дати.'));return}const emoji=$('#emojiInput').value.trim();if(editorIconMode==='emoji'&&!isEmoji(emoji)){$('#appearanceDetails').open=true;alert(t('Введи один емодзі.'));return}const fields={kind:editorKind,name,goal:$('#goal').value.trim(),symbol:$('#symbol').value,color:$('#habitColor').value,iconMode:editorIconMode,emoji:editorIconMode==='emoji'?emoji:''};const before=snapshot();const config={period,type,interval,step,end,deadline};if(editing){const h=state.habits.find(h=>h.id===editing);if(!h)return;let old=rule(h,h.created>today()?h.created:today());const effective=start>today()?start:today();const oldCreated=h.created,first=firstRecord(h);if(first&&start>first){$('#advancedDetails').open=true;alert(t('Дата початку не може бути пізнішою за перший збережений запис.')+' '+fmt(parseDate(first),{dateStyle:'medium'}));return}if(start!==oldCreated){if(!first&&oldCreated>=today()){h.created=start;h.rules=[{...config,from:start,anchor:start}];h.targets=[{from:start,target,unit}];h.schedules=[{from:start,days:days.length?days:ALL_DAYS}];old=rule(h,effective)}else changeStart(h,start)}const targetChanged=targetInfo(h,effective).target!==target||targetInfo(h,effective).unit!==unit;const periodChanged=['period','type','interval','end','deadline'].some(k=>old[k]!==config[k])||targetChanged;const stepChanged=old.step!==step;if(periodChanged){h.rules=(h.rules||[]).filter(x=>x.from!==effective);h.rules.push({...config,from:effective,anchor:old.period===period&&old.interval===interval?(rule(h,effective).anchor||rule(h,effective).from):effective})}if(period==='day'&&JSON.stringify([...schedule(h,effective)].sort())!==JSON.stringify(days)){h.schedules=(h.schedules||[]).filter(x=>x.from!==effective);h.schedules.push({from:effective,days})}if(targetChanged||periodChanged)clearGrowth88(h,effective);if(targetChanged)setTarget(h,effective,target,unit);h.counterStep=step;Object.assign(h,fields)}else state.habits.push({id:newId(),created:start,part8:Number($("#ideaPart")?.value||0),schedules:[{from:start,days:days.length?days:ALL_DAYS}],targets:[{from:start,target,unit}],rules:[{...config,from:start}],...fields});if(commit(before)){feedback103.play('save');$('#editor').close()}else alert($('#notice').textContent)};

document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;if('review92' in d||'month92' in d||'resolve92' in d||'vault92' in d||'copy92' in d||d.a91||d.kind91||d.period91)return;if(d.edition89&&['holiday','carbon86'].includes(d.edition89)){
  const on=!prefs[d.edition89]
  change84({holiday:on&&d.edition89==='holiday',carbon86:on&&d.edition89==='carbon86'})
  return
 }if(d.bin89!==undefined){inspect89(Number(d.bin89));return}if(d.chart85){chart85=d.chart85;render();return}if(d.page85){page85+=Number(d.page85);render();const p=$('.pager89');if(p){const buttons=[...p.querySelectorAll('button')];(buttons.find(x=>x.dataset.page85===d.page85&&!x.disabled)||buttons.find(x=>!x.disabled))?.focus({preventScroll:true})}return}if(d.themePack&&themePacks.some(x=>x.id===d.themePack)){prefs.themePack=d.themePack;savePrefs();return}if(d.paletteStyle&&['classic','vivid','pastel','coast','orchid','harvest'].includes(d.paletteStyle)){prefs.paletteStyle=d.paletteStyle;savePrefs();return}if(d.appearanceMode&&['system','light','dark'].includes(d.appearanceMode)){prefs.theme=d.appearanceMode;savePrefs();return}if(d.customAccentApply){const input=$('#customAccentHex'),v=input.value.trim();if(!/^#[0-9a-f]{6}$/i.test(v)){input.setCustomValidity(t('Введи HEX у форматі #RRGGBB.'));input.reportValidity();return}prefs.customAccent=v.toLowerCase();prefs.accent='custom';savePrefs();return}if(d.recoveryExport){exportRecovery();return}if(d.resetAppearance){resetAppearance();return}if(d.now87){document.querySelector('.nav [data-tab="today"]').click();return}if(d.previewAppearance){tab='today';settingsSection='';selected=new Date();$('main').scrollTop=0;render();return}if(d.backgroundPick&&backgroundPresets.some(x=>x.id===d.backgroundPick)){if(prefs.wall84&&!confirm(ct('Replace your photo with this background?','Замінити фото цим фоном?')))return;prefs.wall84='';prefs.background=d.backgroundPick;savePrefs();return}if(d.previewCelebration){playDailyCelebration(true);return}if(d.previewCompletion){playSingleEffect(b);return}if(d.kindPick){if(!editing){if(editorKind==='build'&&d.kindPick==='break')editorBuildConfig={type:$('#trackingType').value,period:$('#goalPeriod').value,unit:$('#unit').value};editorKind=d.kindPick;if(editorKind==='build'&&editorBuildConfig){$('#trackingType').value=editorBuildConfig.type;$('#goalPeriod').value=editorBuildConfig.period;$('#unit').value=editorBuildConfig.unit}renderKindEditor()}return}if(d.kindFilter){kindFilter=d.kindFilter;render();return}if(d.insights){if($('#systemDialog').open)closeSystem();page85=0;statFilter=d.insights;tab='stats';heatPick=null;$('main').scrollTop=0;render();return}if(d.breakAction){const h=state.habits.find(h=>h.id===d.habit),k=dateKey(selected);if(h&&k<=today()&&planned(h,k)&&!neutral(h,k)){const before=snapshot();if(setBreakDay(h,k,d.breakAction))commit(before,d.breakAction==='success'?h.id:null)}return}if(d.onboardReplay){if(testTools())startOnboarding(true);return}if(d.wipeAccount){wipeAccount81();return}if(d.resetApp){resetApp();return}if(d.demoLoad){if(testTools())loadDemo();return}if(d.templates){showTemplates();return}if(d.template){chooseTemplate(d.template);return}if(d.createHabit){edit();return}if(d.winterBg&&winterWallpapers.some(w=>w[0]===d.winterBg)){prefs.winterBackground=d.winterBg;savePrefs();return}if(d.settingsSection){$('#search87')?.blur();const back87=b.classList.contains('settings-back');if(!back87)scroll87.set(settingsSection,$('main').scrollTop);if(d.jump89==='background'||d.jump89==='themes')personalTab84='style';if(d.settingsSection==='personal84'&&!settingsSection)personalTab84=d.jump89||'style';
 document.documentElement.dataset.return87=back87?'yes':'no';settingsSection=d.settingsSection==='root'?'':d.settingsSection;render();$('main').scrollTop=back87?(scroll87.get(settingsSection)||0):0;
 if(d.jump89==='style')$('.glassModes86')?.scrollIntoView({block:'center'});
 if(settingsSection==='owner'&&cloudIsOwner())cloudOwnerLoad(0);return}if(d.previewLaunch){runLaunchAnimation(true);return}if(d.appIcons&&settingsSection==='about'){showAppIcons();return}if(d.appIcon&&settingsSection==='about'&&appIcons.some(v=>v[0]===d.appIcon)){prefs.appIcon=d.appIcon;savePrefs();showAppIcons();return}if(d.copyIcon){const input=$('#appIconLink');const result=$('#iconCopyStatus');const fallback=()=>{input.focus();input.select();input.setSelectionRange(0,input.value.length);result.textContent=t('Копіюй адресу вручну, якщо автоматичне копіювання недоступне.')};if(navigator.clipboard?.writeText){navigator.clipboard.writeText(input.value).then(()=>result.textContent=t('Посилання скопійовано')).catch(fallback)}else fallback();return}const k=dateKey(selected),find=id=>state.habits.find(h=>h.id===id);if(d.closeSystem){closeSystem();return}if(d.menu||d.manage){const h=find(d.menu||d.manage);if(h)showMenu(h,!!d.manage);return}if(d.flex88){flexMenu88(d.flex88,d.id);return}if(d.bulk88){bulk88();return}if(d.collapse){collapsed.has(d.collapse)?collapsed.delete(d.collapse):collapsed.add(d.collapse);render();return}if(d.management){management=d.management;render();return}if(b.id==='undoButton'){if(undoState){stopCelebration();const previous = state;
state = JSON.parse(undoState);
if (save()) {
  feedback103.play('undo');undoState = null;
  clearTimeout(undoTimer);
  $('#undoBanner').hidden = true;
} else {
  state = previous;
}
render()}return}if(d.addnote){const h=find(d.addnote);if(!h||k>today())return;openSystem(`<h2>${t('Нотатка за день')}</h2><form id="noteForm" data-id="${esc(h.id)}" data-date="${k}"><label>${t('Нотатка за день')}</label><textarea class="note-input" id="noteValue" maxlength="2000" rows="5">${esc(state.notes?.[k]?.[h.id]||'')}</textarea><div class="system-actions"><button type="button" data-close-system="1">${t('Скасувати')}</button><button class="primary" type="submit">${t('Зберегти')}</button></div></form>`);return}if(d.pausehabit){const h=find(d.pausehabit);if(!h)return;openSystem(`<h2>${t('Призупинити')} · ${esc(h.name)}</h2><form id="pauseForm" data-id="${esc(h.id)}"><label>${ct('Resume on (optional)','Відновити з дати (необов’язково)')}</label><input id="pauseUntil" type="date" min="${dateKey(shift(new Date(),1))}"><div class="system-actions"><button type="button" data-close-system="1">${t('Скасувати')}</button><button type="submit" class="primary">${t('Зберегти')}</button></div></form>`);return}if(d.resume||d.duplicate||d.uphabit||d.downhabit||d.markcomplete||d.skipday||d.clearstatus){const h=find(d.resume||d.duplicate||d.uphabit||d.downhabit||d.markcomplete||d.skipday||d.clearstatus);if(!h)return;closeSystem();mutate(()=>{if(d.resume){for(const x of h.pauses||[])if(x.from<=today()&&(!x.to||x.to>today()))x.to=today()}else if(d.duplicate){const r=rule(h,h.created>today()?h.created:today()),cfg=targetInfo(h,h.created>today()?h.created:today()),start=today(),copy={...h,id:newId(),created:start,name:h.name.slice(0,80-t('Копія').length-3).replace(/[\uD800-\uDBFF]$/,'')+' · '+t('Копія'),archives:[],pauses:[],rules:[{...r,from:start,end:null,deadline:r.period==='once'?(r.deadline>=start?r.deadline:start):null}],targets:[{...cfg,from:start}],schedules:[{from:start,days:schedule(h,start)}]};state.habits.push(copy)}else if(d.uphabit||d.downhabit)moveHabit97(h,d.uphabit?-1:1);else if(k<=today()){if(d.clearstatus)clearStatus(h,k);else if(d.skipday&&!paused(h,k)&&(planned(h,k)||amount(h,k)>0)){state.statuses=state.statuses||{};state.statuses[k]={...(state.statuses[k]||{}),[h.id]:'missed'}}else if(d.markcomplete&&!neutral(h,k)){clearStatus(h,k);const target=targetInfo(h,k).target,delta=flexible(h,k)?Math.max(0,target-bucket(h,k).n):Math.max(0,target-amount(h,k));setAmount(h,k,amount(h,k)+delta)}}},d.markcomplete?h.id:null);return}if(d.edit||d.delete||d.archive||d.restore){if($('#systemDialog').open)closeSystem()}if(d.accent&&(Object.hasOwn(palette,d.accent)||['multi','custom'].includes(d.accent))){prefs.accent=d.accent;savePrefs();return}else if(d.unfinished95){
 prefs.hideCompleted=!prefs.hideCompleted
 savePrefs()
 document.querySelector('.filter95')?.focus({preventScroll:true})
 return
}else if(d.tab){if(d.tab==='today'&&tab==='today'){
 if(dateKey(selected)!==today()){selected=new Date();render()}
 $('main').scrollTo({top:0,behavior:motionAllowed()?'smooth':'instant'})
 return
}const page=document.querySelector('.securityPage[open]');if(page){if(page.isBusy())return;page.close()}if(tab===d.tab&&tab==='settings')settingsSection='';if(tab!==d.tab)settingsSection='';tab=d.tab;if(tab==='today')selected=new Date();$('main').scrollTop=0}else if(d.cal){calendarMode=d.cal}else if(d.monthshift){const x=new Date(selected.getFullYear(),selected.getMonth()+Number(d.monthshift),1,12);x.setDate(Math.min(selected.getDate(),new Date(x.getFullYear(),x.getMonth()+1,0).getDate()));selected=x}else if(d.period){period=d.period;heatPick=null}else if(d.year){heatYear+=Number(d.year);heatPick=null}else if(d.heat){heatPick=d.heat}else if(d.showday){tab='today';selected=parseDate(d.showday);calendarMode='month';$('main').scrollTop=0}else if(d.filter){page85=0;statFilter=d.filter;heatPick=null}else if(d.archive||d.restore){const h=state.habits.find(h=>h.id===(d.archive||d.restore));if(!h)return;const before=snapshot(),a=h.archives||(h.archives=[]);if(d.archive&&confirm(t('Архівувати звичку? Історія збережеться.'))){a.push({from:today(),to:null});commit(before);return}else if(d.restore&&confirm(t('Відновити звичку?'))){const last=[...a].reverse().find(x=>!x.to);if(last)last.to=today();commit(before);return}}else if(d.shift)selected=shift(selected,Number(d.shift));else if(d.date)selected=new Date(d.date+'T12:00:00');else if(d.count||d.amount||d.toggle){const k=dateKey(selected),h=eligible(k).find(h=>h.id===(d.habit||d.amount||d.toggle));if(k>today()||!h)return;let n=amount(h,k);if(d.toggle){n=flexible(h,k)?(n>0?0:1):(done(h.id,k)?0:targetInfo(h,k).target)}else if(d.count){n=Math.max(0,Math.min(999999,n+Number(d.count)))}else{const v=prompt(t('Ввести кількість')+': '+h.name,String(n));if(v===null)return;if(!/^\d+$/.test(v.trim())||!Number.isInteger(Number(v))||Number(v)>999999){alert(t('Введи ціле число від 0 до 999999.'));return}n=Number(v)}const before=snapshot();clearStatus(h,k);setAmount(h,k,n);commit(before,h.id);return}else if(d.edit){edit(state.habits.find(h=>h.id===d.edit));return}else if(d.delete){const victim=state.habits.find(h=>h.id===d.delete);if(victim&&confirm('«'+victim.name+'»\n'+t('Видалити звичку та всю її історію?'))){const before=snapshot();state.habits=state.habits.filter(h=>h.id!==d.delete);for(const k in state.logs)state.logs[k]=state.logs[k].filter(v=>v!==d.delete);for(const field of ['counts','notes','statuses'])for(const k in (state[field]||{}))delete state[field][k][d.delete];commit(before);return}}else if(b.id==='export'){exportBackup();return}else if(b.id==='import'){$('#importFile').click();return}else return;render()});$('#importFile').onchange=async e=>{try{if(!e.target.files?.[0])return;const backup=await readBackupFile(e.target.files[0]);if(!confirm(t('Замінити поточні дані резервною копією?')))return;if(!saveRecoveryBeforeImport()||!writeData(importData81(backup.data),backup.preferences?normalizePrefs(backup.preferences):prefs))return;clearTransient();apply();render()}catch(err){alert(t('Не вдалося прочитати резервну копію.'))}finally{e.target.value=''}};document.addEventListener('input',e=>{if(e.target.id==='customAccentPicker'){$('#customAccentHex').value=e.target.value.toUpperCase();$('#customAccentHex').setCustomValidity('');updateCustomPreview(e.target.value)}else if(e.target.id==='customAccentHex'){e.target.setCustomValidity('');if(/^#[0-9a-f]{6}$/i.test(e.target.value.trim())){$('#customAccentPicker').value=e.target.value.trim();updateCustomPreview(e.target.value.trim())}}});document.addEventListener('change',e=>{if(e.target.id==='fireworks89'){prefs.dailyCelebration=e.target.checked?'full':'off';savePrefs();return}if(e.target.dataset.pref){const k=e.target.dataset.pref;if(['launchAnimation','showProgress','showCalendar','showDescriptions','showStreaks','dayGroups','dayFold','hideCompleted','winterDecor'].includes(k)){prefs[k]=e.target.checked;if(k==='showCalendar'&&!prefs[k])selected=new Date()}else if(['winterBackground','snow','desktopLayout','background'].includes(k)){prefs[k]=e.target.value;}savePrefs();return}if(e.target.id==='theme'){prefs.theme=e.target.value;savePrefs()}else if(e.target.id==='statFilter'){page85=0;statFilter=e.target.value;heatPick=null;render()}});document.addEventListener('submit',e=>{const f=e.target;if(!['catForm','noteForm','pauseForm'].includes(f.id))return;e.preventDefault();if(f.id==='catForm'){const name=$('#catName').value.trim(),emoji=$('#catEmoji').value.trim(),color=$('#catColor').value;if(!name)return;if(emoji&&!isEmoji(emoji)){alert(t('Введи один емодзі.'));return}mutate(()=>{state.categories=state.categories||[];const c=state.categories.find(c=>c.id===f.dataset.id);if(c)Object.assign(c,{name,emoji,color});else state.categories.push({id:newId(),name,emoji,color})});showCategories()}else if(f.id==='noteForm'){const k=f.dataset.date,id=f.dataset.id,v=$('#noteValue').value.trim();if(k>today())return;closeSystem();mutate(()=>{state.notes=state.notes||{};state.notes[k]={...(state.notes[k]||{}),[id]:v};})}else{const h=state.habits.find(h=>h.id===f.dataset.id),to=$('#pauseUntil').value||null;if(!h)return;if(to&&(!validDate(to)||to<=today())){alert(t('Вибери коректні дати.'));return}closeSystem();mutate(()=>{h.pauses=h.pauses||[];h.pauses.push({from:today(),to})})}});
document.addEventListener('input',e=>{if(e.target.id==='habitSearch'){searchText=e.target.value;const pos=e.target.selectionStart;render();const i=$('#habitSearch');if(i){i.focus();i.setSelectionRange(pos,pos)}}});document.addEventListener('change',e=>{if(e.target.id==='habitSort'){sortMode=e.target.value;render()}});
// Read pins from current preferences after sync, restore and account resets.
let cachedPins87, pinSet87=new Set()
function currentPins87(){
 if(cachedPins87!==prefs.pins87){cachedPins87=prefs.pins87;pinSet87=new Set(cachedPins87||[])}
 return pinSet87
}
const pins87={has:id=>currentPins87().has(id),get size(){return currentPins87().size}}
function storePins87(ids){
 const selected=new Set(ids)
 const next={...prefs,pins87:state.habits.filter(h=>selected.has(h.id)).map(h=>h.id).sort()}
 try{localStorage.setItem(profileStorageKey('habit-tracker-prefs'),JSON.stringify(next))}catch{return false}
 prefs.pins87=next.pins87
 return true
}
function migratePins87(){
 const old=profileStorageKey('habit-pins-87')
 try{
  const ids=JSON.parse(localStorage.getItem(old))
  if(!Array.isArray(ids)||readFailed)return
  if(!storePins87([...currentPins87(),...ids]))return
  localStorage.removeItem(old)
  cloudSchedule()
 }catch{}
}
function moveHabit97(h,step){
 const rows=[...document.querySelectorAll('.manage-list [data-sort-card]')].map(el=>el.dataset.sortCard)
 const pos=rows.indexOf(h.id),target=rows[pos+step]
 if(pos<0||!target||pins87.has(target)!==pins87.has(h.id))return
 const list=state.habits,i=list.indexOf(h),j=list.findIndex(x=>x.id===target)
 if(i>=0&&j>=0)[list[i],list[j]]=[list[j],list[i]]
}
function pinAction87(h){
 const label=pins87.has(h.id)?ct('Unpin','Відкріпити'):ct('Pin','Закріпити')
 return `<button data-pin87="${esc(h.id)}"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3h10M8 3v7l-3 4v2h14v-2l-3-4V3M12 16v5"/></svg>${label}</button>`
}
function list87(hs,k){
 if(!pins87.size)return scheduleUI.list(hs,k)
 const pinned=hs.filter(h=>pins87.has(h.id))
 const visible=pinned.filter(h=>k>today()||!prefs.hideCompleted||!done(h.id,k))
 const rest=scheduleUI.list(hs.filter(h=>!pins87.has(h.id)),k)
 if(!visible.length)return rest
 const count=pinned.filter(h=>done(h.id,k)).length
 const cards=visible.map(h=>habitToday(h,k).replace('<div class="name">','<div class="name">'+(h.at8?'<small class="day-stamp">'+esc(h.at8)+'</small>':''))).join('')
 return `<details class="day-block pinned87" data-part90="pinned" data-complete95="${count===pinned.length}" ${prefs.dayFold&&count===pinned.length?'':'open'}><summary><strong>${ct('Pinned','Закріплені')}</strong><span>${count}/${pinned.length}</span><span class="release-chevron">${icon('chevron')}</span></summary>${cards}</details>`+rest
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button')
 if(!b)return
 if(b.dataset.pin87){
  const id=b.dataset.pin87
  if(!state.habits.some(h=>h.id===id))return
  const next=new Set(currentPins87())
  if(!next.delete(id))next.add(id)
  if(!storePins87(next))return alert(ct('Could not save pins','Не вдалося зберегти закріплення'))
  cloudSchedule()
  closeSystem();render()
  if(tab==='today'&&next.has(id)){
   const group=$('.pinned87')
   if(group){group.open=true;group.scrollIntoView({block:'nearest'})}
  }
 }
})
let hold=null,drag=null,held87=null
function clearHold87(){if(hold)clearTimeout(hold.timer);hold=null}
function dropTarget87(x,y){
 const rect=drag.card.getBoundingClientRect()
 const left=drag.origin.left+x-drag.startX,top=drag.origin.top+y-drag.startY
 drag.card.style.translate=(left-rect.left+(drag.dx||0))+'px '+(top-rect.top+(drag.dy||0))+'px'
 drag.dx=left-rect.left+(drag.dx||0);drag.dy=top-rect.top+(drag.dy||0)
 const card=document.elementFromPoint(x,y)?.closest('[data-sort-card]')
 if((card&&card!==drag.card?card.dataset.sortCard:null)===drag.over)return
 document.querySelector('.target87')?.classList.remove('target87')
 drag.over=null
 if(card&&card!==drag.card&&pins87.has(card.dataset.sortCard)===pins87.has(drag.id)){
  drag.over=card.dataset.sortCard
  card.classList.add('target87')
 }
}
function autoScroll87(){
 if(!drag)return
 drag.frame=0
 if(!drag.card.isConnected){endPointer({type:'cancel'});return}
 const main=$('main'),r=main.getBoundingClientRect()
 const nav=$('.nav').getBoundingClientRect()
 const bottom=nav.top>r.top&&nav.width>nav.height?Math.min(r.bottom,nav.top):r.bottom
 const speed=drag.y<r.top+60?-7:drag.y>bottom-60?7:0
 if(speed){
  const before=main.scrollTop
  main.scrollTop+=speed
  if(before!==main.scrollTop){dropTarget87(drag.x,drag.y);drag.frame=requestAnimationFrame(autoScroll87)}
 }
}
document.addEventListener('pointerdown',e=>{
 clearHold87();held87=null
 if(drag){endPointer({type:'cancel'});return}
 if(!e.isPrimary||e.button!==0)return
 const handle=e.target.closest('[data-drag]')
 if(handle&&device85.drag87==='on'&&!readFailed){
  const card=handle.closest('[data-sort-card]')
  drag={id:handle.dataset.drag,card,origin:card.getBoundingClientRect(),startX:e.clientX,startY:e.clientY,pid:e.pointerId,x:e.clientX,y:e.clientY,over:null}
  handle.setPointerCapture?.(e.pointerId);card.classList.add('dragging')
  drag.frame=requestAnimationFrame(autoScroll87)
  return
 }
 const card=e.target.closest('[data-habit-card],[data-sort-card]')
 if(!card||device85.hold87!=='on'||e.target.closest('button,input,textarea,select,a,[contenteditable]'))return
 const id=card.dataset.habitCard||card.dataset.sortCard
 hold={x:e.clientX,y:e.clientY,timer:setTimeout(()=>{
  hold=null
  if(!card.isConnected||document.hidden||$('dialog[open]'))return
  const h=state.habits.find(h=>h.id===id)
  if(h){held87={time:performance.now()};showMenu(h,!!card.dataset.sortCard)}
 },460)}
})
document.addEventListener('click',e=>{
 if(held87&&e.isTrusted&&e.detail&&performance.now()-held87.time<750){e.preventDefault();e.stopImmediatePropagation();held87=null}
},true)
document.addEventListener('pointermove',e=>{
 if(hold&&Math.hypot(e.clientX-hold.x,e.clientY-hold.y)>9)clearHold87()
 if(drag&&e.pointerId===drag.pid){
  drag.x=e.clientX;drag.y=e.clientY;dropTarget87(drag.x,drag.y)
  if(!drag.frame)drag.frame=requestAnimationFrame(autoScroll87)
 }
})
function endPointer(e){
 clearHold87()
 if(!drag||e.type==='lostpointercapture'&&(!e.target.closest?.('[data-drag]')||e.pointerId!==drag.pid))return
 const {id,over,card,pid,frame}=drag
 drag=null;cancelAnimationFrame(frame)
 const positions=new Map(Array.from(document.querySelectorAll('[data-sort-card]'),c=>[c.dataset.sortCard,c.getBoundingClientRect()]))
 card.style.removeProperty('translate')
 card.classList.remove('dragging')
 document.querySelector('.target87')?.classList.remove('target87')
 if(e.type!=='pointerup'||e.pointerId!==pid||!over||!card.isConnected||readFailed)return
 const a=state.habits,i=a.findIndex(h=>h.id===id),j=a.findIndex(h=>h.id===over)
 if(i>=0&&j>=0)mutate(()=>a.splice(j,0,a.splice(i,1)[0]))
 if(motionAllowed())for(const c of document.querySelectorAll('[data-sort-card]')){
  const p=positions.get(c.dataset.sortCard),r=c.getBoundingClientRect()
  if(p&&(p.left!==r.left||p.top!==r.top))c.animate?.([{translate:(p.left-r.left)+'px '+(p.top-r.top)+'px'},{translate:'0 0'}],{duration:230,easing:'cubic-bezier(.2,.75,.3,1)'})
 }
}
for(const type of ['pointerup','pointercancel','dragstart','lostpointercapture'])document.addEventListener(type,endPointer)
window.addEventListener('blur',endPointer)
document.addEventListener('visibilitychange',endPointer)
document.addEventListener('contextmenu',e=>{
 const c=e.target.closest('[data-habit-card],[data-sort-card]')
 if(!c||e.target.closest('input,textarea,[contenteditable]')||document.querySelector('dialog[open]'))return
 if(device85.hold87==='on')e.preventDefault()
 if(!desktopActive()||readFailed||document.documentElement.hasAttribute('data-ht83-mask'))return
 clearHold87()
 const h=state.habits.find(x=>x.id===(c.dataset.habitCard||c.dataset.sortCard))
 if(h)showMenu(h,!!c.dataset.sortCard)
})
// Only the editor and ordinary menus get a dismiss grip. Never dismiss security prompts.
function sheet87(box){
 box.querySelector('.grip87')?.remove()
 if(device85.down87!=='on')return
 const grip=document.createElement('div')
 grip.className='grip87';grip.setAttribute('aria-hidden','true')
 box.prepend(grip)
 box.scrollTop=0
 let start=null
 grip.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0||box.scrollTop>1){start=null;return}
  start=e;grip.setPointerCapture(e.pointerId)
 }
 grip.onpointercancel=()=>start=null
 grip.onpointerup=e=>{
  const p=start;start=null
  if(!p||e.pointerId!==p.pointerId||e.clientY-p.clientY<62||e.clientY-p.clientY<Math.abs(e.clientX-p.clientX)*1.5)return
  if(!box.open||!grip.isConnected)return
  if(box.dataset.dirty87==='1'&&!confirm(ct('Discard unsaved changes?','Відхилити незбережені зміни?')))return
  if(box.id==='editor')$('#cancel').click()
  else closeSystem()
 }
}
for(const box of [$('#editor'),$('#systemDialog')]){
 for(const type of ['input','change'])box.addEventListener(type,()=>box.dataset.dirty87='1')
 box.addEventListener('click',e=>{
  if(box.id==='editor'&&e.target.closest('button:not(#cancel):not(#saveBtn)'))box.dataset.dirty87='1'
 })
}

for(const event of ['gesturestart' ,'gesturechange','gestureend'])document.addEventListener(event,e=>e.preventDefault(),{passive:false});document.addEventListener('touchstart',e=>{if(e.touches.length>1)e.preventDefault()},{passive:false});let touchX=0,touchY=0;document.addEventListener('touchstart',e=>{if(e.touches.length===1){touchX=e.touches[0].clientX;touchY=e.touches[0].clientY}},{passive:true});document.addEventListener('touchmove',e=>{if(e.touches.length>1){if(e.cancelable)e.preventDefault();return}const sc=e.target.closest('.svg-choice-scroll,dialog[open]:not(.securityPage),main');const x=e.touches[0].clientX,y=e.touches[0].clientY,dx=x-touchX,dy=y-touchY;touchX=x;touchY=y;if(!e.cancelable||e.target.closest('input,select,textarea'))return;if(sc?.tagName==='MAIN')return;if(!sc||Math.abs(dx)>Math.abs(dy)||(dy>0&&sc.scrollTop<=0)||(dy<0&&sc.scrollTop+sc.clientHeight>=sc.scrollHeight-1))e.preventDefault()},{passive:false});
const appIcons = [["dusk","Dusk","Сутінки"],["lagoon","Lagoon","Лагуна"],["ember","Ember","Жар"],["monochrome", "Monochrome", "Монохром"], ["mono2","Monochrome 2.0","Монохром 2.0"], ["minimal", "Minimal", "Мінімалізм"], ["midnight", "Midnight", "Опівніч"], ["glass", "Liquid Glass", "Liquid Glass"], ["emerald", "Emerald", "Смарагд"], ["activity", "Activity", "Активність"], ["classic", "Classic", "Класична"], ["christmas", "Christmas Classic", "Різдвяна класика"], ["frost", "Winter Frost", "Зимовий іній"], ["festive-glass", "Festive Glass", "Святкове скло"]];
function iconEntry(id){return id==='monochrome'?'./':'./install-'+id+(cloudEnabled?'':'.html')}
function iconFile(id){return id==='monochrome'?'icon.png':'icon-'+id+'-512.png'}
function iconTitle(id){const v=appIcons.find(v=>v[0]===id)||appIcons[0];return ct(v[1],v[2])}
function currentIconEntry(){return document.documentElement.dataset.installIcon||'monochrome'}
function appAppearance(){return `<h2>${t('Іконка застосунку')}</h2><div class="card"><button class="app-icon-row" data-app-icons="1"><img src="${iconFile(prefs.appIcon)}" alt="" width="50" height="50"><span><b>${iconTitle(prefs.appIcon)}</b><small>${t('Обрана іконка')}</small></span><span class="muted" aria-hidden="true">›</span></button></div>` }
function iconGroup(items,title){return `<h3 class="icon-group-title">${t(title)}</h3><div class="app-icon-grid">${items.map(([id])=>`<button data-app-icon="${id}" aria-pressed="${prefs.appIcon===id}"><img src="${iconFile(id)}" alt="" width="64" height="64"><span>${iconTitle(id)}</span></button>`).join('')}</div>`}
function showAppIcons(){const url=new URL(iconEntry(prefs.appIcon),document.baseURI).href;openSystem(`<h2>${t('Іконка застосунку')}</h2>${iconGroup(appIcons.slice(0,11),'Стандартні іконки')}${iconGroup(appIcons.slice(11),'Різдвяні іконки')}<p class="hint">${t('Поточна адреса')}: ${iconTitle(currentIconEntry())}</p><p class="hint">${t('Зміна вибору не змінює вже встановлену іконку. Спочатку експортуй резервну копію. Новий ярлик може мати окреме сховище: імпортуй копію, перевір записи і тільки потім видаляй старий.')}</p><p class="hint">${t('Вибери іконку, скопіюй її адресу та відкрий у Safari. Натисни «Поділитися» → «На початковий екран». Якщо є перемикач «Відкрити як вебзастосунок», увімкни його.')}</p><label for="appIconLink">${t('Адреса встановлення')}</label><input id="appIconLink" readonly value="${esc(url)}" aria-label="${t('Адреса встановлення')}"><div class="system-actions"><button type="button" data-copy-icon="1">${t('Копіювати посилання')}</button><button type="button" class="primary" data-close-system="1">${t('Закрити')}</button></div><p class="hint" id="iconCopyStatus" role="status"></p>`)}
let launchPending=false
function runLaunchAnimation(preview=false){
 if(!preview&&document.visibilityState==='hidden'){
  const whenVisible=()=>{if(document.visibilityState!=='visible')return;document.removeEventListener('visibilitychange',whenVisible);runLaunchAnimation()}
  document.addEventListener('visibilitychange',whenVisible);return
 }
 if((!preview&&!prefs.launchAnimation)||prefs.motion==='reduced'||matchMedia('(prefers-reduced-motion: reduce)').matches||document.visibilityState==='hidden')return;const el=document.getElementById('launchSplash');if(!el||!el.hidden)return;
 el.classList.toggle('orbitLaunch',prefs.launchStyle===2)
 const vertical=prefs.launchStyle===5
 el.classList.toggle('vertical103',vertical)
 const adaptive=prefs.launchStyle===4||vertical
 const aurora=prefs.launchStyle===3||adaptive
 const light=document.documentElement.dataset.resolvedTheme==='light'
 const tones=adaptive?auroraTones(light):null
 el.classList.toggle('accentAurora',adaptive)
 if(tones)el.style.setProperty('--aurora-tone',tones[1])
 else el.style.removeProperty('--aurora-tone')
 el.classList.toggle('auroraLaunch',aurora)
 let stopAurora
 if(!el.querySelector('.launchOrbit'))el.insertAdjacentHTML('afterbegin','<div class="launchOrbit">'+Array.from({length:12},(_,i)=>'<i style="--i:'+i+'"></i>').join('')+'</div>')
 el.querySelector('#launchRainbow')?.parentElement.remove();for(const part of el.querySelectorAll('.splash-ring,.splash-check'))part.setAttribute('stroke','currentColor');if(prefs.accent==='multi'){const svg=el.querySelector('svg');svg.insertAdjacentHTML('afterbegin','<defs><linearGradient id="launchRainbow" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#ff5268"/><stop offset="33%" stop-color="#ffd60a"/><stop offset="66%" stop-color="#32d875"/><stop offset="100%" stop-color="#5895ff"/></linearGradient></defs>');for(const part of svg.querySelectorAll('.splash-ring,.splash-check'))part.setAttribute('stroke','url(#launchRainbow)')}let fallback;const hide=()=>{clearTimeout(fallback);stopAurora?.();el.removeEventListener('click',hide);el.removeEventListener('animationend',finish);document.removeEventListener('visibilitychange',onVisibility);el.hidden=true;el.classList.remove('launch-running')};const finish=e=>{if(e.target===el&&e.animationName==='splash-out')hide()};const onVisibility=()=>{if(document.visibilityState==='hidden')hide()};el.addEventListener('animationend',finish);document.addEventListener('visibilitychange',onVisibility);el.hidden=false;void el.offsetWidth;el.classList.add('launch-running');fallback=setTimeout(hide,aurora?2700:2400)
 if(aurora){
  el.addEventListener('click',hide)
  stopAurora=vertical?pillars103(el,tones):paintAurora(el,tones)
 }
}

// Read the resolved accent on every launch, including custom and per-tab colours.
function auroraTones(light){
 const root=document.documentElement
 const raw=getComputedStyle(root).getPropertyValue('--accent').trim()
 const valid=v=>/^#[0-9a-f]{6}$/i.test(v)
 const selected=root.style.getPropertyValue('--accent-selected').trim()
 const base=valid(raw)?raw:valid(selected)?selected:'#4386ea'
 const [r,g,b]=[1,3,5].map(i=>parseInt(base.slice(i,i+2),16))
 // High contrast silver and graphite for the default monochrome accent.
 if(prefs.accent==='white'&&!prefs.carbon86)return light
  ?['#778699','#364052','#151923']
  :['#f4f8ff','#aabbd0','#68788f']
 const luma=(.213*r+.715*g+.072*b)/255
 const lower=light?.14:.46,upper=light?.66:.85
 const middle=luma<lower?mixHex(base,'#ffffff',(lower-luma)/(1-luma)):
              luma>upper?mixHex(base,'#101010',(luma-upper)/(luma-.063)):base
 return [mixHex(middle,'#ffffff',light?.23:.36),middle,mixHex(middle,'#0c1024',light?.32:.17)]
}

// Draw at a bounded resolution. The logo and text stay at native resolution.
function paintAurora(el,tones){
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
 if(!ctx)return
 el.prepend(canvas)
 const start=performance.now(),tau=Math.PI*2
 const light=document.documentElement.dataset.resolvedTheme==='light'
 const colors=tones|| (light?['#38ada7','#517bef','#974deb']:['#38f5d4','#528cff','#af67ff'])
 const clamp=x=>Math.min(1,Math.max(0,x))
 const ease=x=>{x=clamp(x);return x*x*(3-2*x)}
 let frame,w,h
 function draw(now){
  const t=(now-start)/1000
  if(w!==el.clientWidth||h!==el.clientHeight){
   w=el.clientWidth;h=el.clientHeight
   const d=Math.min(devicePixelRatio||1,1.5,Math.sqrt(960000/Math.max(1,w*h)))
   canvas.width=w*d;canvas.height=h*d
   ctx.setTransform(d,0,0,d,w*d/2,h*d/2)
  }
  ctx.clearRect(-w/2,-h/2,w,h)
  const span=Math.hypot(w,h),s=Math.min(w,h),gather=ease(t/.95),bloom=ease((t-1.06)/1.05)
  ctx.globalCompositeOperation=light?'source-over':'lighter'
  for(let k=0;k<3;k++){
   const color=colors[k],phase=k*tau/3+t*1.7
   ctx.save()
   ctx.rotate(-.48+.26*Math.sin(phase)+.27*t)
   const y=(k-1)*span*(.32*(1-gather)+.045+.43*bloom)
   const amp=span*(.08+.08*(1-gather)+.12*bloom)
   const path=new Path2D()
   path.moveTo(-span*.6,y+amp*Math.sin(phase))
   path.bezierCurveTo(-span*.19,y-amp*2.2,span*.17,y+amp*2.2,span*.6,y-amp*Math.cos(phase))
   ctx.strokeStyle=color
   for(const [width,a] of [[.34,.05],[.23,.07],[.15,.09],[.09,.12],[.05,.14],[.024,.17],[.009,.21],[.002,.36]]){
    ctx.globalAlpha=a*(light?.76:1)*(.28+.72*ease(t/.38))*(1-.8*bloom)
    ctx.lineWidth=width*s*(1.3-.6*gather)
    ctx.stroke(path)
   }
   ctx.restore()
  }
  for(let i=0;i<64;i++){
   const angle=i*2.4+t*.27,seed=(i*73%101)/101
   const r=52+seed*span*(.56-.48*gather+.63*bloom)
   ctx.fillStyle=colors[i%3]
   ctx.globalAlpha=.86*ease((t-seed*.3)/.4)*(1-bloom)
   ctx.beginPath();ctx.arc(r*Math.cos(angle),r*Math.sin(angle)-19,.55+seed*1.45,0,tau);ctx.fill()
  }
  if(t<2.25)frame=requestAnimationFrame(draw)
 }
 draw(start)
 return ()=>{cancelAnimationFrame(frame);canvas.remove()}
}


Object.assign(dict,{'Домашній екран':'Home Screen','Анімації':'Animations','Загальні':'General','Дані та резервні копії':'Data & Backup','Про застосунок':'About','Тема, кольори, іконка':'Theme, colors, app icon','Вигляд і видимі елементи':'Layout and visible elements','Рух і переходи':'Motion and transitions','Параметри відстеження':'Tracking preferences','Графіки та активність':'Charts and activity','Мова, календар і керування':'Language, calendar and controls','Експорт, імпорт і сховище':'Export, import and storage','Версія та історія змін':'Version and changelog','Налаштуй під себе.':'Make it yours.','Стиль фону':'Background style','Класичний':'Classic','Абсолютно чорний (темна тема)':'Pure Black (dark theme)','Щільність карток':'Card density','Компактна':'Compact','Стандартна':'Default','Простора':'Comfortable','Показувати прогрес дня':'Show daily progress','Показувати календар':'Show calendar','Показувати описи звичок':'Show habit descriptions','Показувати серії':'Show streaks','Приховувати виконані сьогодні':'Hide completed today','Тип нової звички':'Default tracking type','Період нової звички':'Default goal period','Налаштування для нових звичок. Існуючі не змінюються.':'Defaults for new habits only. Existing habits are unchanged.','Початковий період статистики':'Default statistics period','Останній запит на експорт':'Last export requested','Ще не було':'Not yet','Експорт резервної копії':'Export backup','Імпорт резервної копії':'Import backup','Імпорт замінює поточну історію. Перевір, що маєш копію.':'Import replaces current history. Make sure you have a backup.','Що нового':'What’s new','Оновлені налаштування, насиченіші кольори та персоналізація головного екрана.':'Redesigned settings, brighter colors and Home Screen customization.','Тестова збірка':'Preview build','Код на GitHub':'Source on GitHub','Усі звички виконано.':'All habits completed.','Зміни лише на екрані Сьогодні. Статистика та історія зберігаються.':'These controls change Today only. Statistics and history are preserved.','Тривалість заставки: 1,65 с.':'Launch animation: 1.65 s.','Спочатку відкрий сьогоднішній день, якщо календар приховано.':'When the calendar is hidden, Today shows the current date.'});
Object.assign(dict,{'Розклад':'Schedule','Періоди дня та час звичок':'Day periods and habit times','Поділ за часом':'Group by time','Згортати завершені блоки':'Collapse completed groups'});
Object.assign(dict,{'Безпека':'Security','Блокування, вхід і відновлення':'App lock, sign-in and recovery'})
const security90=['security90','Безпека','Блокування, вхід і відновлення','shield','#5073bc']
function refreshSecurity90(){if(tab==='settings'&&settingsSection==='security90'){const top=$('main').scrollTop;render();$('main').scrollTop=top}}
let accountRows90=()=>'',ownerHelp90=()=>''
const settingsSections=[security90,['appearance-carbon','Carbon Edition'],['appearance-christmas','Christmas Edition'],['schedule','Розклад','Періоди дня та час звичок','today','#e58a24'],['motion','Анімації','Рух і переходи','spark','#d96c00'],['general','Загальні','Мова, календар і керування','settings','#707782'],['data','Дані та резервні копії','Експорт, імпорт і сховище','database','#008b9d'],['account','Акаунт і синхронізація','Опційний хмарний акаунт','database','#3478f6'],['owner','Панель власника','Користувачі та сесії','shield','#8058d5'],['about','Про застосунок','Версія та історія змін','info','#707782']];
Object.assign(paths,{profile:'<circle cx="12" cy="7" r="4"/><path d="M4 21v-1a8 6 0 0 1 16 0v1"/>',shield:'<path d="M12 3 3 7v5c0 5 4 8 9 10 5-2 9-5 9-10V7l-9-4Z"/><path d="m9 12 2 2 4-4"/>',palette:'<path d="M12 3a9 9 0 1 0 0 18h2a2 2 0 0 0 0-4 2 2 0 0 1 0-4h3a4 4 0 0 0 0-8Z"/><path d="M7 10h.1M10 7h.1M15 7h.1M6 14h.1"/>',layout:'<rect x="3" y="3" width="7" height="11" rx="1"/><rect x="14" y="3" width="7" height="6" rx="1"/><rect x="14" y="13" width="7" height="8" rx="1"/><rect x="3" y="18" width="7" height="3" rx="1"/>',spark:'<path d="m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5L12 2Z"/>',database:'<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0"/>',info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10h.01"/>',chevron:'<path d="m9 5 7 7-7 7"/>',back:'<path d="m15 5-7 7 7 7"/>'});
Object.assign(paths,{
 history90:'<path d="M3 10a9 9 0 1 1 2.1 8M3 4v6h6M12 7v5l3.4 2.1"/>',
 personal8490:'<path d="m4 16 10-10 4 4-10 10H4zM4 5h5M6.5 2.5v5M17 17h4M19 15v4M14 6l2-2q1-1 2 0l2 2q1 1 0 2l-2 2"/>',
 motion90:'<path d="M12 3c1 6 3 8 9 9-6 1-8 3-9 9-1-6-3-8-9-9 6-1 8-3 9-9Z"/><path d="M19 2v5m-2.5-2.5h5M5 17v4m-2-2h4"/>',
 schedule90:'<path d="M9 20H5a2 2 0 0 1-2-2V7q0-2 2-2h13q2 0 2 2v3M7 3v4m9-4v4M3 10h12"/><circle cx="16.5" cy="16.5" r="5.5"/><path d="M16.5 14v3l2 1"/>',
 general90:'<path d="M3 6h4m5 0h9M3 12h10m5 0h3M3 18h4m5 0h9"/><circle cx="9.5" cy="6" r="2.4"/><circle cx="15.5" cy="12" r="2.4"/><circle cx="9.5" cy="18" r="2.4"/>',
 data90:'<path d="M6 18a5 5 0 0 1-1-9 7 7 0 0 1 13.6.3A4.5 4.5 0 0 1 18 18M12 21V11m-4 4 4-4 4 4"/>',
 about90:'<circle cx="12" cy="12" r="9"/><path d="M10 11h2v6m-2 0h4M12 7v.4"/>',
 securityIcon90:'<path d="m12 2 8 3v6q0 7-8 11-8-4-8-11V5z"/><rect x="9" y="10" width="6" height="5" rx="1"/><path d="M10 10V8a2 2 0 0 1 4 0v2"/>'
})
function settingsRow(s){const [id,title,desc,ico,color]=s;return `<button class="settings-row" data-settings-section="${id}"><span class="settings-icon" style="--section-color:${color}">${icon(id==="security90"?"securityIcon90":paths[id+"90"]?id+"90":ico)}</span><span class="settings-text"><b>${t(title)}</b><small>${t(desc)}</small></span><span class="settings-chevron">${icon('chevron')}</span></button>`}
function prefSelect(id,label,items){return `<div class="pref-field"><label for="${id}">${t(label)}</label><select id="${id}" data-pref="${id}">${items.map(([v,n])=>`<option value="${v}" ${prefs[id]===v?'selected':''}>${t(n)}</option>`).join('')}</select></div>`}
function prefToggle(id,label){return `<label class="pref-toggle"><span>${t(label)}</span><input type="checkbox" data-pref="${id}" ${prefs[id]?'checked':''}><span class="pref-switch" aria-hidden="true"></span></label>`}
let lockRow85=()=>'', securityRow85=()=>'';
function settingsMenu85(){
 const sections=new Map([...settingsSections,personalRow84].map(x=>[x[0],x]))
 const group=(title,html)=>`<section class="settings-group card"><h2>${title}</h2>${html}</section>`
 const owner=cloudIsOwner()?cloudOwnerEntry():''
 const protectedRows=settingsRow(security90)+owner+(isManager()?`<button class="settings-row" data-team-open><span class="settings-icon" style="--section-color:#5875ca">${icon('shield')}</span><b>${teamName()}</b>${icon('chevron')}</button>`:'')
 const item=(id,title,desc='')=>{
  const entry=[...sections.get(id)]
  entry[1]=title;entry[2]=desc
  return settingsRow(entry)
 }
 const skin=prefs.carbon86?'Carbon':prefs.holiday?'Christmas':t(themePacks.find(x=>x.id===prefs.themePack)?.label||'Classic')
 const quick=[
  ['personal84','screen','layout',ct('Habit cards & Today','Картки й екран «Сьогодні»'),'completed streaks hide cards progress show descriptions серії приховати виконані прогрес опис'],
  ['personal84','winter','spark',ct('Editions','Видання'),'carbon christmas snow holiday winter карбон різдво сніг зима'],
  ['personal84','style','palette','Liquid Glass','glass adaptive скло адаптивне'],
  ['appearance-background','background','wallpaper',t('Фон застосунку'),'фон фони шпалери background wallpaper'],
  ['appearance-themes','themes','layout',t('Пакети тем'),'теми тема стиль themes style theme packs'],
  ['about','history','history',t('Історія версій'),'version history історія версій'],
 ]
 const links=quick.map(([id,key,ic,name,terms])=>`<button type="button" hidden class="settings-row" data-settings-section="${key==='history'?'history':id}" data-jump89="${key}" data-terms="${terms}"><span class="settings-icon" style="--section-color:#5972bd">${icon(ic)}</span><span class="settings-text"><b>${name}</b></span><span class="settings-chevron">${icon('chevron')}</span></button>`).join('')
 return `<div class="menu85 hub89">
  <section class="settings-group card results89" hidden><h2>${ct('Quick links','Швидкі переходи')}</h2>${links}</section>
  ${group(ct('Appearance','Вигляд'),item('personal84',t('Персоналізація'),skin)+item('motion',motionTitle103(),ct('Launch & fireworks','Запуск і феєрверк')))}
  ${group(ct('Daily planning','Планування'),item('schedule',t('Розклад'),ct('Day periods','Періоди дня'))+item('general',t('Загальні'),ct('Language & calendar','Мова й календар')))}
  ${group(ct('Your data','Твої дані'),item('data',ct('Backups','Резервні копії'),ct('Export & import','Експорт та імпорт'))+protectedRows)}
  ${group(ct('App','Застосунок'),item('about',t('Про застосунок'),'1.0.3'))}
 </div>`
}
const deviceKey85=profileStorageKey('habit-tracker-controls-85')
const deviceOptions85={calendar:['week','month']}
const device85={down87:'on',hold87:'on',drag87:'on',windows87:'on',back87:'on',undo:'2000',keys:'on',performance:'quality'}
let saved85={}
try{saved85=JSON.parse(localStorage.getItem(deviceKey85))||{}}catch{}
for(const [id,values] of Object.entries(deviceOptions85))device85[id]=values.includes(saved85[id])?saved85[id]:values[0]
function setPerformance86(){
 const root=document.documentElement
 if(root.dataset.windows87!=='on')root.dataset.windows87='on'
 if(root.dataset.speed86!=='quality')root.dataset.speed86='quality'
}
function general85(){
 return `<div class="card pref-group"><label for="calendar89">${ct('Calendar at launch','Календар при запуску')}</label><select id="calendar89" data-control85="calendar"><option value="week" ${device85.calendar==='week'?'selected':''}>${t('Тиждень')}</option><option value="month" ${device85.calendar==='month'?'selected':''}>${t('Місяць')}</option></select></div>`
}
document.addEventListener('change',e=>{
 const id=e.target.dataset.control85,value=e.target.type==='checkbox'?(e.target.checked?'on':'off'):e.target.value
 if(!Object.hasOwn(deviceOptions85,id)||!deviceOptions85[id].includes(value))return
 const next={...saved85,[id]:value}
 try{localStorage.setItem(deviceKey85,JSON.stringify(next))}
 catch{if(e.target.type==='checkbox')e.target.checked=device85[id]==='on';else e.target.value=device85[id];alert(ct('Unable to save settings','Не вдалося зберегти налаштування'));return}
 device85[id]=value
 if(id==='calendar')calendarMode=value
})
function settingsView(){if(!settingsSection)return `<div class="settings-page"><h1>${t('Налаштування')}</h1><div class="find89"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="7.5"/><path d="M16 16l5 5"/></svg><input id="search87" type="search" autocomplete="off" aria-label="${ct('Search settings','Пошук налаштувань')}" placeholder="${ct('Search settings','Пошук налаштувань')}" value="${esc(query87)}"></div><div id="profile87">${cloudProfileCard()}</div>${settingsMenu85()}<p id="empty87" role="status" hidden>${ct('No results. Try “theme” or “backup”.','Нічого не знайдено. Спробуй «тема» або «копія».')}</p></div>`;
const section=settingsSection==='personal84'?personalRow84:settingsSections.find(x=>x[0]===settingsSection)||appearanceSections.find(x=>x[0]===settingsSection);if(!section){settingsSection='';return settingsView()}let content='';switch(settingsSection){case 'personal84':content=personal84();break;case 'account':content=cloudAccountView()+(!activeCloudProfile&&cloud.formMode!=='register'?localPhoto84():'');break;case 'security90':content='<h2>'+ct('On this device','На цьому пристрої')+'</h2><div class="card settings-group">'+lockRow85()+'</div>'+accountRows90();break;case 'owner':content=cloudOwnerView()+(cloudIsOwner()?ownerHelp90():'');break;case 'appearance-carbon':case 'appearance-christmas':content=editionDetail89(settingsSection);break;case 'appearance-themes':content=themePackPage();break;case 'appearance-background':content=backgroundPage();break;case 'appearance-accent':content=accentPage();break;
case 'motion':content=`${soundsView103()}<div class="card pref-group">${prefToggle('launchAnimation','Анімація запуску')}<label>${rcText('Стиль запуску','Launch style','Štýl spustenia')}<select id="launchStyle"><option value="1" ${prefs.launchStyle===1?'selected':''}>1.0 · Classic</option><option value="2" ${prefs.launchStyle===2?'selected':''}>2.0 · Orbit</option><option value="3" ${prefs.launchStyle===3?'selected':''}>3.0 · Aurora</option><option value="4" ${prefs.launchStyle===4?'selected':''}>3.1 · Aurora Accent</option><option value="5" ${prefs.launchStyle===5?'selected':''}>4.0 · Aurora Veil</option></select></label><button class="settings-action" data-preview-launch="1" ${matchMedia('(prefers-reduced-motion: reduce)').matches?'disabled':''}>${t('Переглянути заставку')}</button></div>
<div class="card pref-group"><label class="pref-toggle"><span>${ct('Fireworks when the day is complete','Феєрверк за виконання всіх цілей дня')}</span><input type="checkbox" id="fireworks89" ${prefs.dailyCelebration==='full'?'checked':''}><span class="pref-switch" aria-hidden="true"></span></label></div>`;break;
case 'schedule':content=scheduleUI.page();break;case 'general':content=`<div class="card pref-group">${languages93()}</div>`+general85();break;
case 'data':content=`<button class="settings-action" data-vault92>${ct('Storage & sync','Сховище й синхронізація')}</button><div class="card pref-group"><small>${t('Останній запит на експорт')}</small><p><b>${prefs.lastBackup?esc(new Date(prefs.lastBackup).toLocaleString(prefs.lang==='pl'?'pl-PL':prefs.lang==='sk'?'sk-SK':prefs.lang==='en'?'en-US':'uk-UA')):t('Ще не було')}</b></p><button id="export" class="primary settings-action">${t('Експорт резервної копії')}</button><button id="import" class="settings-action">${t('Імпорт резервної копії')}</button><p class="hint">${t('Копія містить звички, історію та налаштування. Старі JSON-копії також підтримуються.')}</p><p class="hint">${t('Імпорт замінює поточну історію. Перевір, що маєш копію.')}</p>${recoveryPanel()}</div>${!testTools()||hasRecords()||readFailed?'':`<div class="card pref-group"><b>${t('Демонстраційні дані')}</b><p class="hint">${t('Вісім вигаданих звичок і 18 місяців історії. Доступно лише в порожньому застосунку.')}</p><button class="settings-action" data-demo-load="1" ${hasRecords()||readFailed?'disabled':''}>${t('Завантажити демодані')}</button></div>` }${activeCloudProfile?resetCard81():`<div class="card pref-group"><b>${t('Скидання')}</b><p class="hint">${t('Видаляє всі локальні звички, історію та налаштування цього застосунку.')}</p><button class="settings-action danger" data-reset-app="1">${t('Очистити всі дані')}</button></div><p class="hint">${t('Зберігаються на цьому пристрої. Регулярно роби резервну копію.')}</p>`}`;break;
case 'history':content=historyPage();break;case 'about':content=`<div class="card settings-brand"><img src="${iconFile(prefs.appIcon)}" alt="" width="60" height="60"><div><b>Habit Tracker</b><small>${t('Версія')} 1.0.3</small></div></div>${authorRC()}${appAppearance()}<a class="card gitBeta" href="https://github.com/kosti4ka2010/Habit-Tracker" target="_blank" rel="noopener noreferrer"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 7l-5 5 5 5m12-10 5 5-5 5M14 4l-4 16"/></svg>${t('Код на GitHub')}<span>↗</span></a>${testTools()?`<div class="card pref-group"><button class="settings-action" data-onboard-replay="1">${t('Повторити знайомство')}</button><p class="hint">${t('Знайомство не видаляє твої звички.')}</p></div>`:''}<div class="card settings-group">${settingsRow(['history','Історія версій','Усі оновлення застосунку','history90','#5368d5'])}</div>`;break;}
return `<div class="settings-page settings-detail${settingsSection==='account'?' account102':''}"><button class="settings-back" data-settings-section="${settingsSection==='history'?'about':settingsSection.startsWith('appearance-')?'personal84':'root'}">${icon('back')}${t(settingsSection==='history'?'Про застосунок':settingsSection==='appearance-carbon'||settingsSection==='appearance-christmas'?ct('Editions','Видання'):settingsSection.startsWith('appearance-')?'Персоналізація':'Налаштування')}</button><h1>${settingsSection==='motion'?motionTitle103():settingsSection==='owner'?ct('Owner dashboard','Панель власника'):t(section[1])}</h1>${content}</div>`}

Object.assign(dict,{'Багатоколірний':'Multicolor','Перетягуй капсулу навігації або натискай вкладки.':'Drag the navigation capsule or tap a tab.','Оновлена навігація, багатоколірний акцент та плавніша заставка.':'Draggable navigation, multicolor accent and a longer launch animation.'});
// The pill follows a horizontal drag; the view changes only when released.
function bindNavDrag(){const nav=$('.nav'),ids=['today','stats','habits','settings'];let gesture=null,suppressUntil=0;const pos=x=>{const r=nav.getBoundingClientRect(),cs=getComputedStyle(nav),left=r.left+parseFloat(cs.borderLeftWidth)+parseFloat(cs.paddingLeft),width=r.width-parseFloat(cs.borderLeftWidth)-parseFloat(cs.borderRightWidth)-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight);return Math.max(0,Math.min(3,(x-left)/(width/4)-.5))};nav.addEventListener('pointerdown',e=>{if(!e.isPrimary||e.button!==0||desktopActive())return;suppressUntil=0;const index=ids.indexOf(tab);gesture={id:e.pointerId,x:e.clientX,y:e.clientY,offset:Math.abs(pos(e.clientX)-index)<.55?index-pos(e.clientX):0,drag:false}});window.addEventListener('pointermove',e=>{const g=gesture;if(!g||g.id!==e.pointerId)return;const dx=e.clientX-g.x,dy=e.clientY-g.y;if(!g.drag){if(Math.abs(dy)>12&&Math.abs(dy)>Math.abs(dx)){gesture=null;return}if(Math.abs(dx)<7||Math.abs(dx)<Math.abs(dy))return;g.drag=true;nav.classList.add('nav-dragging');try{nav.setPointerCapture(e.pointerId)}catch{}}if(e.cancelable)e.preventDefault();const v=Math.max(0,Math.min(3,pos(e.clientX)+g.offset));nav.style.setProperty('--tab-index',v)},{passive:false});const finish=e=>{const g=gesture;if(!g||g.id!==e.pointerId)return;gesture=null;if(!g.drag)return;const v=e.type==='pointerup'?Math.round(Math.max(0,Math.min(3,pos(e.clientX)+g.offset))):ids.indexOf(tab);suppressUntil=performance.now()+400;nav.classList.remove('nav-dragging');try{if(nav.hasPointerCapture(e.pointerId))nav.releasePointerCapture(e.pointerId)}catch{}if(ids[v]!==tab){settingsSection='';tab=ids[v];if(tab==='today')selected=new Date();$('main').scrollTop=0;render()}else nav.style.setProperty('--tab-index',v)};window.addEventListener('pointerup',finish);window.addEventListener('pointercancel',finish);nav.addEventListener('lostpointercapture',e=>{if(e.target===nav&&gesture?.drag)finish(e)});nav.addEventListener('click',e=>{if(e.isTrusted&&e.detail!==0&&performance.now()<suppressUntil){e.preventDefault();e.stopImmediatePropagation()}},true)}

// Christmas Edition: purely visual, no changes to habit data.
Object.assign(dict,{'Різдвяна тема':'Christmas Edition','Зимові фони, сніг і декор':'Winter wallpapers, snow and decorations','Святкове оформлення':'Holiday theme','Святковий фон':'Holiday wallpaper','Різдвяний ліс':'Evergreen Christmas','Зимова ніч':'Winter Midnight','Затишне містечко':'Cozy Village','Без фону':'No wallpaper','Падаючий сніг':'Falling snow','Легкий':'Light','Звичайний':'Normal','Святкові прикраси':'Festive decorations','Святковий режим використовує темне оформлення. Після вимкнення повернуться попередні тема й кольори.':'Holiday mode uses a dark appearance. Turning it off restores your previous theme and colors.','Усі фони збережені в застосунку.':'All wallpapers are bundled with the app.','Святкове оформлення, три зимові фони та анімований сніг.':'Festive appearance, three winter wallpapers and animated snow.'});
paths.snowflake='<path d="M12 2v20M3.34 7l17.32 10M3.34 17 20.66 7M9 4l3 3 3-3M9 20l3-3 3 3M3 10l4-1-1-4m15 9-4 1 1 4M3 14l4 1-1 4m15-9-4-1 1-4"/>';
const winterWallpapers=[['evergreen','Різдвяний ліс'],['midnight','Зимова ніч'],['village','Затишне містечко'],['none','Без фону']];
Object.assign(dict,{'Карбонове оформлення':'Carbon finish','Густий':'Heavy','Заметіль':'Blizzard','Стиль, картки й особливі видання':'Style, cards and special editions'})
function coupe87(){
 const wheel=x=>`<g transform="translate(${x} 116)"><circle r="30" fill="#09090a" stroke="#424348"/><circle r="23" fill="#17181a" stroke="#d2d3d4" stroke-width="1.6"/>${Array.from({length:10},(_,i)=>`<path transform="rotate(${36*i})" d="M-2 0 -4 -22 0 -22 3 0" fill="url(#metal87)"/>`).join('')}<circle r="6" fill="#171719" stroke="#aaa"/></g>`
 return `<svg viewBox="0 0 440 174" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
 <defs><linearGradient id="metal87" x2=".14" y2="1"><stop stop-color="#fff"/><stop offset=".24" stop-color="#65676b"/><stop offset=".44" stop-color="#e3e6ea"/><stop offset=".65" stop-color="#484b50"/><stop offset="1" stop-color="#141518"/></linearGradient></defs>
 <ellipse cx="220" cy="142" rx="202" ry="6" fill="#000" opacity=".65"/>
 <path fill="url(#metal87)" stroke="#bfc2c5" d="M17 120 25 99Q36 85 132 73L193 42Q219 30 272 39L354 65 411 71 406 82 416 97 411 118 380 127Q383 81 346 81Q310 81 311 130L128 130Q129 81 93 81Q55 81 58 128L16 126Z"/>
 <path fill="#101216" stroke="#cacbd0" d="M144 73 199 45Q224 37 255 42L283 68Z M264 43 296 67 330 65Z"/>
 <path fill="#1a1b1e" d="M30 98 61 91 51 100 24 107M20 118 50 109 49 120M140 118Q236 111 314 79L286 118Z M388 102 413 94 405 114 389 118"/>
 <path d="M139 124 291 121 306 104 M137 96Q232 97 301 78 M324 78Q358 62 387 91" fill="none" stroke="#f2f3f4" opacity=".8"/>
 <path d="M28 98 57 93M383 80 406 81" stroke="white" stroke-width="3" stroke-linecap="round"/>
 ${wheel(93)}${wheel(346)}</svg>`
}
function art89(winter){
 return `<div class="art87 ${winter?'frost89':'trim86'}" aria-hidden="true">${winter?icon('snowflake'):coupe87()}</div>`
}
function editions86(){
 const tile=(winter,title,desc,active)=>`<button class="card edition87 choice89 ${active?'active87':''}" type="button" data-settings-section="appearance-${winter?'christmas':'carbon'}">
 ${art89(winter)}<span class="caption89"><b>${title}</b>${active?`<em>${ct('Active','Активне')}</em>`:''}${icon('chevron')}</span><small>${desc}</small></button>`
 return `<div class="editions86">
 ${tile(false,'Carbon Edition',ct('Woven carbon, graphite and brushed steel.','Плетений карбон, графіт і шліфована сталь.'),prefs.carbon86)}
 ${tile(true,'Christmas Edition',t('Зимові фони, сніг і декор'),prefs.holiday)}
 </div>`
}
function editionDetail89(id){
 const winter=id==='appearance-christmas',key=winter?'holiday':'carbon86',active=prefs[key],other=winter?prefs.carbon86:prefs.holiday
 return `<section class="card edition87 detail89">${art89(winter)}
 <p>${active?ct('Turn off this edition to restore your style.','Вимкни видання, щоб повернути свій стиль.'):other?ct('This will replace the active edition.','Це видання замінить активне.'):winter?ct('Winter scenery, snowfall and festive lights.','Зимові краєвиди, снігопад і святкові вогні.'):ct('Dark graphite surfaces with a woven carbon finish.','Темний графіт і фактура плетеного карбону.')}</p>
 <button type="button" class="settings-action ${active?'':'primary'}" data-edition89="${key}">${active?ct('Turn off edition','Вимкнути видання'):ct('Apply edition','Застосувати видання')}</button></section>${winter&&active?holidaySettings():''}`
}

function holidaySettings(){return `<h2>${t('Святковий фон')}</h2><div class="winter-wallpapers">${winterWallpapers.map(([id,label])=>`<button class="winter-choice" data-winter-bg="${id}" aria-pressed="${prefs.winterBackground===id}"><span class="winter-thumb"><span class="winter-selected">${prefs.winterBackground===id?icon('check'):''}</span></span><span>${t(label)}</span></button>`).join('')}</div><div class="card pref-group">${prefSelect('snow','Падаючий сніг',[['off','Вимкнено'],['light','Легкий'],['normal','Звичайний'],['heavy','Густий'],['storm','Заметіль']])}${prefToggle('winterDecor','Святкові прикраси')}</div><p class="hint">${t('Усі фони збережені в застосунку.')} ${t('Системне зменшення руху має пріоритет.')}</p>`}
function applyHoliday(){const root=document.documentElement;root.dataset.holiday=prefs.holiday?'on':'off';root.dataset.winterBg=prefs.holiday?prefs.winterBackground:'none';root.dataset.snow=prefs.holiday?prefs.snow:'off';root.dataset.winterDecor=prefs.holiday&&prefs.winterDecor?'on':'off';if(prefs.holiday)document.querySelector('meta[name=theme-color]').content='#101b19';let snow=document.getElementById('holidaySnow');if(!snow){snow=document.createElement('div');snow.id='holidaySnow';snow.setAttribute('aria-hidden','true');document.body.prepend(snow)}
 const count=prefs.holiday?({light:18,normal:36,heavy:72,storm:108}[prefs.snow]||0):0
 while(snow.childElementCount>count)snow.lastElementChild.remove()
 for(let i=snow.childElementCount;i<count;i++){const f=document.createElement('i');f.style.cssText=`--x:${(i*37.37+8)%100}%;--size:${2+(i%5)*.8}px;--fall:${10+(i*7%11)}s;--delay:-${(i*11%19)}s;--drift:${(i%2?1:-1)*(12+i%5*8)}px;--alpha:${.32+(i%5)*.09}`;snow.append(f)}snow.hidden=!prefs.holiday||prefs.snow==='off';}
document.addEventListener('visibilitychange',()=>document.documentElement.classList.toggle('winter-backgrounded',document.hidden));

Object.assign(dict,{'Стандартні іконки':'Standard icons','Різдвяні іконки':'Christmas icons','Режим анімацій':'Motion style','Повні':'Full','Плавні':'Smooth','Зменшені':'Reduced','Плавні — м’які переходи; повні — виразніші ефекти; зменшені — без декоративного руху.':'Smooth gives softer transitions; Full adds expressive effects; Reduced removes decorative motion.','Тривалість заставки: близько 1,9 с.':'Launch animation: about 1.9 seconds.','Переглянути заставку':'Preview launch animation','Плавніші переходи, режими анімацій та три нові різдвяні іконки.':'Smoother transitions, motion styles and three new Christmas icons.'});
// v0.6.0 — first experience, backup and demo. No changes to the tracking data schema.
Object.assign(dict,{
'Макет на комп’ютері':'Desktop layout','Мобільний':'Mobile','Широкий макет лише на великому екрані з мишею або трекпадом.':'Wide layout only on large screens with a mouse or trackpad.',
'Повторити знайомство':'Replay onboarding','Знайомство не видаляє твої звички.':'Onboarding never deletes your habits.','Копія містить звички, історію та налаштування. Старі JSON-копії також підтримуються.':'Backups contain habits, history and preferences. Older JSON backups are supported.',
'Демонстраційні дані':'Demo data','Вісім вигаданих звичок і 18 місяців історії. Доступно лише в порожньому застосунку.':'Eight fictional habits and 18 months of history. Available only in an empty app.','Завантажити демодані':'Load demo data','Скидання':'Reset','Видаляє всі локальні звички, історію та налаштування цього застосунку.':'Deletes all local habits, history and preferences for this app.','Очистити всі дані':'Reset all data',
'Немає запланованих цілей':'No scheduled goals','Нічого':'None','Частково':'Partial','Усе':'All','Без цілей':'No goals','Кольори враховують щоденні та інтервальні цілі, не тижневі чи місячні.':'Colors reflect daily and interval goals, not weekly or monthly goals.',
'Перше знайомство, оновлені резервні копії, кольоровий календар та адаптація для комп’ютера.':'Onboarding, improved backups, a colorful calendar and desktop layout.','Обрати шаблон':'Choose a template','Створити звичку':'Create a habit','Почни з малого':'Start small','Одна маленька звичка — гарний початок.':'One small habit is a good start.','Твоя історія починається тут':'Your history starts here','Статистика з’явиться після першої звички.':'Your statistics will appear after you create a habit.',
'Повернутися':'Back','Далі':'Continue','Почати':'Get Started','Пропустити':'Skip','Створюй кращі звички, день за днем.':'Build better habits, one day at a time.','Налаштуй під себе':'Make it yours','Обери вигляд Habit Tracker на своєму пристрої.':'Choose how Habit Tracker looks on your device.','Світло та чисто':'Clean and bright','Комфортно для очей':'Easy on the eyes','Як на твоєму пристрої':'Matches your device','Системна':'System','Обери акцентний колір':'Choose your accent color','Додай кольору. Змінити його можна будь-коли.':'Set a color that brings the app to life. You can change it anytime.',
'Почни з нуля або імпортуй':'Start fresh or import','Почати з нуля':'Start Fresh','Почни з чистого аркуша та створи свої звички.':'Begin with a clean slate and create your habits.','Зберегти поточні дані':'Keep current data','Твої звички залишаться без змін.':'Your habits will stay unchanged.','Віднови дані з попередньої копії.':'Restore your data from a previous backup.','Дані зберігаються локально на твоєму пристрої.':'Your data stays local and private on your device.','Копію підготовлено':'Backup ready','Ти готовий':'You’re ready','Плавні анімації, чистий дизайн і твої звички — все готово.':'Smooth animations, clean design, and your habits — all set.','Почати відстеження':'Start Tracking','Завантажити демодані в порожній застосунок?':'Load demo data into this empty app?','Видалити всі звички, історію та налаштування? Спочатку збережи резервну копію.':'Delete all habits, history and settings? Export a backup first.','Ця дія незворотна. Остаточно скинути застосунок?':'This cannot be undone. Reset the app now?','Під час імпорту буде замінено поточні дані. Продовжити?':'Import will replace your current data. Continue?','Демодані можна завантажити лише у порожній застосунок.':'Demo data can only be loaded into an empty app.',
'Читання':'Reading','Прочитати 10 сторінок':'Read 10 pages','Щоденник':'Journal','Короткий запис за день':'Write a short daily reflection','Англійська':'English practice','Вивчати англійську 15 хвилин':'Practice English for 15 minutes','Прогулянка':'Walk','Прогулятися на свіжому повітрі':'Take a walk outdoors','Програмування':'Coding','Практикувати програмування протягом тижня':'Practice coding throughout the week','Малювання':'Sketching','Зробити 8 малюнків за місяць':'Finish 8 sketches each month','Обрати':'Choose','Скасувати знайомство':'Cancel onboarding','Переглянути дані копії':'Review backup data','Дані відновлено':'Data restored','Скидання не вдалося. Дані не видалено.':'Reset failed. Data was not deleted.'
});
const ONBOARD_KEY=profileStorageKey('habit-tracker-onboarding-v1'), PREF_KEY=profileStorageKey('habit-tracker-prefs');
let onboarding=null;
function firstVisit(){try{return !activeCloudProfile&&!localStorage.getItem(key)&&(!localStorage.getItem(ONBOARD_KEY)&&!localStorage.getItem(PREF_KEY)||localStorage.getItem(ONBOARD_KEY)==='pending')}catch{return false}}
function hasRecords(){return state.habits.length>0||['logs','counts','notes','statuses','categories'].some(k=>Object.keys(state[k]||{}).length>0)}
function clearTransient(){stopCelebration();clearTimeout(undoTimer);undoState=null;$('#undoBanner').hidden=true;collapsed.clear();searchText='';management='active';kindFilter='all';statFilter='all';bins89=[];page85=0;heatPick=null;period=prefs.statsPeriod;selected=new Date();calendarMode=device85.calendar;}

// Only animate between two renders of the same calendar day.
let paintedDay82=null;
function readProgress82(day){
 const same=paintedDay82===day && day!==null;
 paintedDay82=day;
 if(!same||!motionAllowed())return null;
 const prior=new Map();
 for(const card of document.querySelectorAll('#view [data-habit-card]')){
  if(progressId86&&card.dataset.habitCard!==progressId86)continue;
  const label=card.querySelector('.count-n'),fill=card.querySelector('.bar i');
  prior.set(card.dataset.habitCard,{
   checked:card.querySelector('[data-toggle]')?.getAttribute('aria-pressed'),
   count:label?Number(label.textContent):null,
   width:fill?parseFloat(fill.style.width):null,
   goal:label?Number(label.dataset.value)>=Number(card.querySelector('.bar')?.getAttribute('aria-valuemax')):null
  })
 }
 const ring=$('#view .ring');
 return {prior,percent:parseFloat(ring?.style.getPropertyValue('--progress'))}
}
function playProgress82(view,old){
 if(!old)return;
 const tasks=[];
 const ring=view.querySelector('.ring'),label=ring?.querySelector('span');
 const goal=parseFloat(ring?.style.getPropertyValue('--progress'));
 if(label&&Number.isFinite(old.percent)&&Number.isFinite(goal)&&old.percent!==goal){
  const text=label.textContent;
  if(goal>old.percent&&goal<100)ring.classList.add('progress95');
  ring.style.transition='none';
  tasks.push(t=>{
   const value=t===1?goal:old.percent+(goal-old.percent)*t;
   ring.style.setProperty('--progress',value+'%');
   if(text!=='—')label.textContent=t===1?text:Math.round(value)+'%';
  })
 }
 for(const card of view.querySelectorAll('[data-habit-card]')){
  const prev=old.prior.get(card.dataset.habitCard);
  if(!prev)continue;
  const mark=card.querySelector('[data-toggle]'),n=card.querySelector('.count-n');
  const was=n?prev.goal:prev.checked==='true';
  const now=n?Number(n.dataset.value)>=Number(card.querySelector('.bar')?.getAttribute('aria-valuemax')):mark?.getAttribute('aria-pressed')==='true';
  if(progressId86===card.dataset.habitCard&&was!==now){
   const target=mark||card.querySelector('.count-status')
   if(target)target.classList.add('feedback90')
  }
  if(prefs.completionEffect&&was===true&&now===false){
   (mark||card.querySelector('.count-status'))?.classList.add('revert82')
  }
  if(!n||prev.count===null)continue;
  const target=Number(n.dataset.value),bar=card.querySelector('.bar i'),end=parseFloat(bar?.style.width);
  if(target!==prev.count)tasks.push(t=>{n.textContent=String(Math.round(prev.count+(target-prev.count)*t))});
  if(bar&&Number.isFinite(prev.width)&&Number.isFinite(end)&&prev.width!==end){
   bar.style.transition='none';
   tasks.push(t=>{bar.style.width=(t===1?end:prev.width+(end-prev.width)*t)+'%'})
  }
 }
 if(!tasks.length)return;
 const start=performance.now(),duration=prefs.motion==='full'?480:260;
 const anchor=view.firstElementChild;
 function tick(time){
  if(!anchor?.isConnected)return;
  const x=motionAllowed()?Math.max(0,Math.min(1,(time-start)/duration)):1;
  for(const update of tasks)update(x*x*(3-2*x));
  if(x<1)requestAnimationFrame(tick)
 }
 tick(start)
}

// Pause expiry when the action is being targeted. Touch does not emulate hover.
const undoBanner82=$('#undoBanner');
let holding82=false,hover82=false,focus82=false;
let undoExit
function armUndo82(){
 undoExit?.cancel();undoExit=null
 clearTimeout(undoTimer);
 if(!undoState||undoBanner82.hidden||holding82||hover82||focus82)return;
 undoTimer=setTimeout(()=>{
  const finish=()=>{undoBanner82.hidden=true;undoState=null;undoExit=null}
  if(!motionAllowed()||!undoBanner82.animate)return finish()
  const a=undoExit=undoBanner82.animate([{translate:'0 0',opacity:1},{translate:'0 38px',opacity:0}],{duration:230,easing:'cubic-bezier(.4,0,.8,.4)'})
  a.onfinish=()=>{if(a===undoExit)finish()}
 },Number(device85.undo))
}
undoBanner82.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){hover82=true;armUndo82()}});
undoBanner82.addEventListener('pointerleave',()=>{hover82=false;armUndo82()});
undoBanner82.addEventListener('pointerdown',()=>{holding82=true;armUndo82()});
for(const event of ['pointerup','pointercancel'])window.addEventListener(event,()=>{
 if(holding82){holding82=false;armUndo82()}
},true);
undoBanner82.addEventListener('focusin',()=>{focus82=true;armUndo82()});
undoBanner82.addEventListener('focusout',()=>{focus82=false;armUndo82()});

let statsMotionKey='',reviewMotionKey='',yearMotionKey='';
function statsMotion(view){
  if(tab!=='stats'){
    statsMotionKey=reviewMotionKey=yearMotionKey='';
    return;
  }
  const key=JSON.stringify([period,statFilter]);
  const week=view.querySelector?.('.e-week-nav b')?.textContent;
  const review=week?JSON.stringify([week,statFilter]):'';
  const year=JSON.stringify([heatYear,statFilter]);
  if(motionAllowed()){
    if(key!==statsMotionKey)view.classList.add('stats-reveal');
    if(review&&review!==reviewMotionKey)view.classList.add('review-reveal');
    if(year!==yearMotionKey)view.classList.add('year-reveal');
  }
  statsMotionKey=key;reviewMotionKey=review;yearMotionKey=year;
}

// Settings navigation is transient and never included in account data.
const scroll87=new Map()
let query87=''
function filter87(){
 const key=query87.trim().toLowerCase().replace(/[’‘]/g,"'")
 const terms={
  personal84:'personalization персоналізація style стиль кольори акцент accent color liquid glass theme background photo wallpaper carbon christmas snow cards скло тема фон фото карбон різдво сніг картки',
  general:'general загальні calendar language мова календар polski język polska польська kalendarz jazyk kalendár slovenčina slovak словацька english українська',
  about:'app icon іконка іконку tutorial onboarding guide знайомство навчання version history історія версій',data:'reset demo скидання демо json backup export import копія експорт імпорт',
  motion:'launch запуск заставка animations celebration fireworks анімація феєрверк',schedule:'morning evening time ранок вечір час'
 }
 const matches=(el,extra='')=>key.split(/\s+/).every(word=>(el.textContent+' '+extra).toLowerCase().replace(/[’‘]/g,"'").includes(word))
 const profile=$('#profile87')
 if(!profile)return
 profile.hidden=!!key&&!matches(profile,'account sync profile акаунт синхронізація профіль')
 let count=0
 for(const section of document.querySelectorAll('.menu85>section')){
  let found=false
  for(const row of section.querySelectorAll('.settings-row')){
   row.hidden=row.dataset.jump89?(!key||!matches(row,row.dataset.terms)):!matches(row,row.dataset.settingsSection==='security90'?'pin face id touch id біометрія пароль пристрої резервні коди ключ доступу password devices passkey recovery codes':terms[row.dataset.settingsSection])
   if(!row.hidden){count++;found=true}
  }
  section.hidden=!found
 }
 $('#empty87').hidden=!!count||!profile.hidden
}
document.addEventListener('input',e=>{
 if(e.target.id==='search87'){query87=e.target.value;filter87()}
})

function backIntent87(dx,dy,width,ms){
 const distance=Math.min(width*.24,112)
 return dx>Math.abs(dy)*1.35 && (dx>=distance || (dx>=52 && dx/Math.max(1,ms)>.48))
}
function bindBack87(){
 const main=$('main'),view=$('#view')
 let swipe=null,ignoreUntil=0
 const allowed=()=>tab==='settings'&&settingsSection&&device85.back87==='on'&&!document.querySelector('dialog[open]:not(.securityPage),.onboarding-open')&&!document.hidden
 function finish(point,time){
  const g=swipe
  swipe=null
  if(!g?.active)return
  const go=point&&allowed()&&g.back.isConnected&&backIntent87(point.clientX-g.x,point.clientY-g.y,g.w,time-g.time)
  ignoreUntil=performance.now()+320
  if(go)g.back.click()

 }
 const cancel=()=>finish(null,0)
 function begin(e,p,touch){
  ignoreUntil=0
  const mouse=!touch&&e.pointerType==='mouse'
  const w=main.clientWidth
  if(!allowed()||p.clientX>Math.min(120,w*.25)||mouse&&w>900)return
  if(e.target.closest('input,textarea,select,[contenteditable],canvas,a,[data-drag],.svg-choice-scroll'))return
  const back=main.querySelector('.securityPage[open] .settings-back')||view.querySelector('.settings-back')
  if(!back)return
  swipe={touch,id:touch?p.identifier:e.pointerId,back,x:p.clientX,y:p.clientY,w,time:e.timeStamp}
 }
 function move(e,p){
  const g=swipe
  if(!g.back.isConnected||!allowed()){cancel();return}
  const dx=p.clientX-g.x,dy=p.clientY-g.y
  if(!g.active){
   if(Math.hypot(dx,dy)<6)return
   if(dx<=Math.abs(dy)*1.25){cancel();return}
   g.active=true

  }
  if(g.touch&&e.cancelable)e.preventDefault()

 }
 // A physical contact may emit both event streams. Touch owns it until release.
 main.addEventListener('touchstart',e=>{
  cancel()
  if(e.touches.length===1)begin(e,e.touches[0],true)
 },{passive:true,capture:true})
 main.addEventListener('touchmove',e=>{
  if(!swipe?.touch)return
  if(e.touches.length!==1||e.touches[0].identifier!==swipe.id){cancel();return}
  move(e,e.touches[0])
 },{passive:false,capture:true})
 main.addEventListener('touchend',e=>{
  if(!swipe?.touch)return
  const p=Array.from(e.changedTouches).find(t=>t.identifier===swipe.id)
  if(swipe.active&&e.cancelable)e.preventDefault()
  finish(e.touches.length?null:p,e.timeStamp)
 },{passive:false,capture:true})
 main.addEventListener('touchcancel',cancel,{passive:true,capture:true})
 main.addEventListener('pointerdown',e=>{
  if(!e.isPrimary){cancel();return}
  if(swipe?.touch||e.button!==0)return
  cancel();begin(e,e,false)
 })
 const owns=e=>swipe&&!swipe.touch&&swipe.id===e.pointerId
 window.addEventListener('pointermove',e=>{if(owns(e))move(e,e)},{passive:true})
 window.addEventListener('pointerup',e=>{if(owns(e))finish(e,e.timeStamp)})
 window.addEventListener('pointercancel',e=>{if(owns(e))cancel()})
 for(const type of ['blur','resize','pagehide'])window.addEventListener(type,cancel)
 document.addEventListener('visibilitychange',cancel)
 main.addEventListener('click',e=>{
  if(e.isTrusted&&e.detail&&performance.now()<ignoreUntil){ignoreUntil=0;e.preventDefault();e.stopImmediatePropagation()}
 },true)
}
bindBack87()

// Follow the visible keyboard area without rerendering the form or moving the page.
;(()=>{
 const vv=window.visualViewport
 if(!vv||!matchMedia('(pointer:coarse)').matches)return
 let frame=0,active=null
 function update(){
  frame=0
  const field=document.activeElement
  const box=field?.closest?.('#editor[open],#systemDialog[open]')
  const visible=box&&field.matches('input,textarea,select')&&innerHeight-vv.height>100&&vv.scale===1
  if(active&&(!visible||active!==box)){
   active.removeAttribute('data-keyboard87')
   active.style.removeProperty('--room87');active.style.removeProperty('--top87');active=null
  }
  if(!visible)return
  active=box
  box.style.setProperty('--top87',Math.round(vv.offsetTop+10)+'px')
  box.style.setProperty('--room87',Math.floor(vv.height-20)+'px')
  box.setAttribute('data-keyboard87','')
  const r=field.getBoundingClientRect(),b=box.getBoundingClientRect()
  const bottom=b.bottom-(box.querySelector('.editor-footer')?.offsetHeight||0)-12
  if(r.bottom>bottom)box.scrollTop+=r.bottom-bottom
  else if(r.top<b.top+12)box.scrollTop+=r.top-b.top-12
 }
 function queue(){if(!frame)frame=requestAnimationFrame(update)}
 vv.addEventListener('resize',queue)
 for(const type of ['focusin','focusout','close'])document.addEventListener(type,queue,true)
})()



function sameGoal88(h){
 const k=today(),r=rule(h,k),v=targetInfo(h,k)
 const norm=x=>x.trim().toLowerCase().replace(/\s+/g,' ').replace(/ (min|хв|хвилин)\.?$/,' min')
 return r.type!=='check'&&norm(h.goal)===norm(v.target+' '+(r.type==='time'?'min':v.unit))
}
function unitList88(){
 const input=$('#unit')
 if(!$('#units88'))input.insertAdjacentHTML('afterend','<datalist id="units88"></datalist>')
 input.setAttribute('list','units88')
 const units=new Set([...state.habits.map(h=>targetInfo(h,today()).unit),...ct('pages,km,steps,glasses,reps','сторінок,км,кроків,склянок,повторів').split(',')])
 $('#units88').innerHTML=[...units].filter(u=>u&&u!=='min').map(u=>`<option value="${esc(u)}"></option>`).join('')
}
function extra88(h){
 const k=today(),r=rule(h,k)
 const button=(act,label)=>`<button data-flex88="${act}" data-id="${esc(h.id)}">${label}</button>`
 return (!isBreak(h)&&h.created<=k&&!archived(h,k)&&r.period==='day'&&r.type!=='check'&&targetInfo(h,k).target<9999?button('grow',ct('Gradual goal','Поступова ціль')):'')+button('journal',ct('Note history','Історія нотаток'))
}
function vacation88(){
 return state.habits.flatMap(h=>h.pauses||[]).filter(p=>p.vac88&&p.from<=today()&&p.to>today())
}
function vacationLink88(){
 const end=vacation88().map(p=>p.to).sort().pop()
 return `<button class="vac88" data-flex88="vac">${end?ct('Vacation · resume on ','Відпустка · повернення ')+esc(end):ct('Vacation mode','Режим відпустки')}<span>›</span></button>`
}
function clearGrowth88(h,k){
 if(h.targets)h.targets=h.targets.filter(x=>!x.grow88||x.from<=k)
}
function flexMenu88(mode,id){
 const k=today(),h=state.habits.find(x=>x.id===id)
 if(mode!=='vac'&&!h)return
 const title=mode==='vac'?ct('Vacation mode','Режим відпустки'):esc(h.name)
 function panel(body,submit,fn){
  openSystem(`<form id="flexForm88" class="flex88"><h2>${title}</h2>${body}<div class="system-actions"><button type="button" data-close-system="1">${t('Закрити')}</button>${submit?`<button class="primary" type="submit">${submit}</button>`:''}</div></form>`)
  $('#flexForm88').onsubmit=e=>{e.preventDefault();if(fn)fn()}
 }
 if(mode==='journal'){
  const dates=Object.keys(state.notes||{}).filter(d=>state.notes[d]?.[id]).sort().reverse()
  const hint=ct('Search notes or dates','Пошук за текстом або датою')
  panel(`<label>${ct('Note history','Історія нотаток')}<input type="search" id="query88" placeholder="${hint}" autocomplete="off"></label><p class="muted" role="status" id="count88"></p><div id="journal88"></div><button type="button" id="older88">${ct('Older notes','Давніші нотатки')}</button>`)
  let n, matches
  function more(){
   $('#journal88').insertAdjacentHTML('beforeend',matches.slice(n,n+20).map(d=>`<article><small>${esc(d)}</small>${esc(state.notes[d][id])}</article>`).join(''))
   n+=20;$('#older88').hidden=n>=matches.length
  }
  function search(){
   const q=$('#query88').value.trim().toLowerCase()
   matches=q?dates.filter(d=>d.includes(q)||state.notes[d][id].toLowerCase().includes(q)):dates
   $('#count88').textContent=!dates.length?ct('No notes yet','Нотаток поки немає'):matches.length?ct('Found','Знайдено')+' · '+matches.length:ct('No matches','Збігів немає')
   n=0;$('#journal88').textContent='';more()
  }
  $('#query88').oninput=e=>{e.stopPropagation();search()}
  $('#query88').onchange=e=>e.stopPropagation()
  $('#older88').onclick=more;search();return
 }
 const plus=n=>dateKey(shift(new Date(k+'T12:00:00'),n))
 if(mode==='vac'){
  const active=vacation88()
  if(active.length){
   const end=active.map(x=>x.to).sort().pop()
   panel(`<label>${ct('Resume on','Відновити з')}<input id="until88" type="date" required min="${plus(1)}" value="${esc(end)}"></label><p class="muted">${ct('Individual pauses stay in place.','Окремі паузи збережуться.')}</p><button type="button" id="end88">${ct('End vacation today','Завершити відпустку сьогодні')}</button>`,t('Зберегти'),()=>{
    const to=$('#until88').value
    if(validDate(to)&&to>k)finish(to)
   })
   function finish(to){
    closeSystem()
    if(active.some(x=>x.to!==to))mutate(()=>{for(const x of active)x.to=to})
   }
   $('#end88').onclick=()=>finish(k)
   return
  }
  const list=state.habits.filter(x=>!archived(x,k))
  panel(`<p class="muted">${ct('Pause all unarchived habits from today. Individual pauses stay in place.','Призупинити всі неархівовані звички від сьогодні. Окремі паузи збережуться.')} · ${list.length}</p><label>${ct('Resume on','Відновити з')}<input type="date" required id="until88" min="${plus(1)}" value="${plus(7)}"></label>`,list.length?ct('Start vacation','Почати відпустку'):'',()=>{
   const to=$('#until88').value
   if(!validDate(to)||to<=k)return
   closeSystem();mutate(()=>{for(const x of list)(x.pauses??=[]).push({from:k,to,vac88:true})})
  });return
 }
 const v=targetInfo(h,k),future=(h.targets||[]).filter(x=>x.from>k).sort((a,b)=>a.from.localeCompare(b.from))
 const unit=rule(h,k).type==='time'?ct('min','хв'):v.unit
 if(future.some(x=>!x.grow88)){panel('<p>'+ct('A future target is already scheduled.','Уже є запланована ціль.')+'</p>');return}
 function preview(rows){
  const row=x=>`<div class="row between"><small>${esc(x.from)}</small><b>${x.target} ${esc(unit)}</b></div>`
  return rows.slice(0,5).map(row).join('')+(rows.length>6?'<span>…</span>':'')+(rows.length>5?row(rows.at(-1)):'')
 }
 if(future.length&&mode==='grow'){
  panel(`<p>${ct('Daily goal','Щоденна ціль')} · ${v.target} ${esc(unit)}</p><b>${ct('Upcoming goals','Майбутні цілі')}</b>${preview(future)}<button type="button" id="stop88">${ct('Stop increasing','Зупинити зростання')}</button>`,ct('Edit plan','Змінити план'),()=>flexMenu88('changeGrowth',id))
  $('#stop88').onclick=()=>{closeSystem();mutate(()=>clearGrowth88(h,k))}
  return
 }
 const current=future.length?`<p class="muted">${ct('Saving replaces future increases starting from today.','Після збереження новий графік від сьогодні замінить майбутні підвищення.')}</p>`:''
 const inc=future[0]?.step88||Math.max(1,(future[0]?.target||v.target+1)-v.target)
 const freq=future[0]?.days88||(future.length>1?(Date.parse(future[1].from)-Date.parse(future[0].from))/86400000:7)
 panel(`${current}<p>${ct('Daily goal','Щоденна ціль')} · ${v.target} ${esc(unit)}</p><label>${ct('Increase by','Збільшувати на')}<input type="number" required min="1" max="9999" value="${esc(inc)}" id="inc88"></label><label>${ct('Every (days)','Інтервал у днях')}<input type="number" required min="1" max="365" value="${esc(freq)}" id="freq88"></label><label>${ct('Final goal','Кінцева ціль')}<input type="number" required min="${v.target+1}" max="9999" value="${future.at(-1)?.target||Math.min(9999,v.target+5)}" id="cap88"></label><div class="muted" id="plan88"></div>`,ct('Save plan','Зберегти план'),()=>{
  const rows=plan();if(!rows)return
  closeSystem();mutate(()=>{clearGrowth88(h,k);(h.targets??=[]).push(...rows)})
 })
 function plan(){
  const step=Number($('#inc88').value),days=Number($('#freq88').value),end=Number($('#cap88').value),n=Math.ceil((end-v.target)/step)
  const out=$('#plan88')
  if(!$('#flexForm88').checkValidity()||!(n>0&&n<=100)){out.textContent=ct('Use whole numbers and up to 100 increases.','Вкажи цілі числа, до 100 підвищень.');return}
  const rows=Array.from({length:n},(_,i)=>({from:plus(days*(i+1)),unit:v.unit,target:Math.min(end,v.target+step*(i+1)),grow88:true,step88:step,days88:days}))
  out.innerHTML=preview(rows)
  return rows
 }
 $('#flexForm88').oninput=plan;plan()
}

function languages93(){
 return `<fieldset class="langs93"><legend>${t('Мова')}</legend>${[['uk','🇺🇦','Українська'],['en','🇬🇧','English'],['sk','🇸🇰','Slovenčina'],['pl','🇵🇱','Polski']].map(([id,flag,label])=>`<label lang="${id}"><input type="radio" name="lang93" value="${id}" ${prefs.lang===id?'checked':''}><span aria-hidden="true">${flag}</span>${label}${icon('tick')}</label>`).join('')}</fieldset>`
}
document.addEventListener('change',e=>{
 if(e.target.name!=='lang93'||!['uk','sk','en','pl'].includes(e.target.value))return
 if(onboarding&&!onboarding.replay){try{localStorage.setItem(ONBOARD_KEY,'pending')}catch{}}
 prefs.lang=e.target.value;savePrefs()
 if(onboarding)renderOnboarding()
 document.querySelector(onboarding?'#onboarding .langs93 input:checked':'.langs93 input:checked')?.focus({preventScroll:true})
})

function defaultAuthor(){
 return `<section class="card authorRC"><b>${rcText('Від розробника','From the developer','Od vývojára')}</b>
 <p>${rcText('Я створив Habit Tracker у 16 років для себе й друзів. Хотів, щоб навіть після пропущеного дня було легко повернутися до своєї звички. Дякую, що робиш цей застосунок частиною свого дня.','I built Habit Tracker at 16 for my friends and me. I wanted it to feel easy to get back to a habit, even after missing a day. Thanks for making this app part of your day.','Habit Tracker som vytvoril ako šestnásťročný pre seba a svojich priateľov. Chcel som, aby bolo ľahké vrátiť sa k návyku aj po vynechanom dni. Ďakujem, že táto aplikácia je súčasťou tvojho dňa.')}</p>
 <strong>${rcText('Костянтин','Kostiantyn','Kostiantyn')}</strong><small>${rcText('Зроблено з любов’ю в Україні','Made with love in Ukraine','Vytvorené s láskou na Ukrajine')} 🇺🇦</small></section>`
}

document.addEventListener('change',e=>{if(e.target.id==='launchStyle'){prefs.launchStyle=Number(e.target.value);savePrefs()}})
let staffId='',staffLevel=0,authorItems=[],authorLoading=false,authorReady=false
const isManager=()=>!!(staffLevel&&staffId&&staffId===activeCloudProfile&&cloud.user?.id===staffId)
const testTools=()=>cloudIsOwner()||isManager()
async function checkStaff(){
 const id=cloud.user?.id
 if(!id||id!==activeCloudProfile||cloudIsOwner()){staffId='';staffLevel=0;return}
 try{
  const r=await cloudCall('admin?view=access')
  if(id!==cloud.user?.id||activeCloudProfile!==id)return
  if(staffId===id&&staffLevel===r.level)return
  staffLevel=r.level;staffId=id
  if(tab==='settings'&&['','about','data'].includes(settingsSection)&&!document.querySelector('dialog[open]'))render()
 }catch{staffLevel=0}
}
function managerButton(u){
 return `<button class="settings-action" data-team-role="${esc(u.id)}">${rcText('Права менеджера','Manager permissions','Práva správcu')} · ${['—','1','2'][u.manager||0]}</button>`
}
const teamName=()=>rcText('Панель менеджера','Manager dashboard','Panel správcu')
const teamClose=()=>`<button data-close-system="1">${t('Закрити')}</button>`
const teamFail=()=>rcText('Не вдалося виконати дію. Перевір доступ і з’єднання.','Could not complete the action. Check your access and connection.','Skontroluj prístup a pripojenie.')
function manageRole(u){
 const L=rcText
 openSystem(`<h2>${L('Права менеджера','Manager permissions','Práva správcu')}</h2><p>@${esc(u.username)}</p>
 <form id="teamForm" class="system-fields">
 <select name="level" aria-label="${L('Доступ','Access','Prístup')}">${[L('Користувач','User','Používateľ'),L('Менеджер · перегляд','Manager · view','Správca · zobrazenie'),L('Менеджер · керування синхронізацією','Manager · manage sync','Správca · správa synchronizácie')].map((s,i)=>`<option value="${i}" ${i===(u.manager||0)?'selected':''}>${s}</option>`).join('')}</select>
 <p class="hint">${L('Менеджер бачить логіни та стан синхронізації звичайних користувачів і має доступ до тестових інструментів. Керування дозволяє також зупиняти й відновлювати синхронізацію.','Managers see usernames and sync status of regular users and have test tools. Manage sync also allows pausing and resuming sync.','Správca vidí mená a stav synchronizácie používateľov a má testovacie nástroje. Správa umožňuje aj pozastaviť a obnoviť synchronizáciu.')}</p>
 <label>${L('Пароль власника','Owner password','Heslo vlastníka')}<input required type="password" name="secret" autocomplete="current-password"></label>
 <button class="primary">${t('Зберегти')}</button><small role="status"></small></form>${teamClose()}`)
 const form=$('#teamForm')
 form.onsubmit=async e=>{
  e.preventDefault()
  const pass=form.elements.secret,btn=form.querySelector('button')
  if(btn.disabled)return
  btn.disabled=true
  const password=pass.value;pass.value=''
  try{await cloudCall('admin',{action:'manager',id:u.id,level:Number(form.elements.level.value),password})
   if(form.isConnected)$('#systemDialog').close()
   await cloudOwnerLoad(ownerPanel.offset)
  }catch(err){form.querySelector('small').textContent=err.message==='wrong_password'?L('Неправильний пароль','Incorrect password','Nesprávne heslo'):teamFail()}
  finally{btn.disabled=false}
 }
}
async function teamPage(offset){
 if(!isManager())return
 const id=staffId,L=rcText
 openSystem(`<h2>${teamName()}</h2><div id="teamPage">…</div>${teamClose()}`)
 const box=$('#teamPage')
 try{
  const r=await cloudCall('admin?view=team&offset='+offset)
  if(!isManager()||staffId!==id||!box.isConnected)return
  box.innerHTML=r.users.map((u,i)=>`<div class="card"><b>@${esc(u.username)}</b><p>${L('Остання перевірка','Last check','Posledná kontrola')} · ${esc(dashTime(u.synced))}</p>
  ${u.paused?L('На паузі','Paused','Pozastavené'):L('Увімкнено','Enabled','Zapnuté')}
  ${r.level===2?`<button class="settings-action" data-member="${i}">${u.paused?L('Відновити синхронізацію','Resume sync','Obnoviť synchronizáciu'):L('Призупинити синхронізацію','Pause sync','Pozastaviť synchronizáciu')}</button>`:''}</div>`).join('')||L('Поки немає користувачів','No users yet','Zatiaľ žiadni používatelia')
  if(offset)box.insertAdjacentHTML('beforeend','<button data-offset="'+(offset-50)+'">←</button>')
  if(r.more)box.insertAdjacentHTML('beforeend','<button data-offset="'+(offset+50)+'">→</button>')
  box.onclick=async e=>{
   const b=e.target.closest('button')
   if(!b||!isManager()||id!==staffId)return
   if(b.dataset.offset)return teamPage(Number(b.dataset.offset))
   const u=r.users[b.dataset.member]
   if(!u||!confirm(b.textContent+' · @'+u.username+'?'))return
   b.disabled=true
   try{await cloudCall('admin',{action:'team_sync',id:u.id,pause:u.paused?0:1});if(box.isConnected&&$('#systemDialog').open)teamPage(offset)}
   catch{alert(teamFail());b.disabled=false}
  }
 }catch{box.textContent=teamFail()}
}
function loadAuthor(){
 if(!cloudEnabled||authorLoading||authorReady)return
 authorLoading=true
 cloudCall('admin?view=author').then(r=>{
  authorItems=r.items;authorReady=true
  const el=$('#view .authorRC')
  if(el)el.outerHTML=authorRC()
 }).catch(()=>{}).finally(()=>authorLoading=false)
}
function authorRC(){
 loadAuthor()
 const row=authorItems.find(x=>x.lang===prefs.lang)
 const edit=cloudIsOwner()?`<button class="settings-action" data-author-edit>${authorReady?t('Редагувати'):rcText('Оновити','Refresh','Obnoviť')}</button>`:''
 if(!row)return defaultAuthor().replace('</section>',edit+'</section>')
 return '<section class="card authorRC">'+['b','p','strong','small','p'].map((tag,i)=>{
  const value=[row.title,row.message,row.signature,row.footer,row.contact][i]
  return value?`<${tag}>${esc(value)}</${tag}>`:''
 }).join('')+edit+'</section>'
}
function editAuthor(){
 if(!cloudIsOwner())return
 if(!authorReady){loadAuthor();return}
 const L=rcText,lang=prefs.lang,el=document.createElement('section')
 el.innerHTML=defaultAuthor()
 const row=authorItems.find(x=>x.lang===lang)||Object.fromEntries(['title','message','signature','footer'].map((k,i)=>[k,el.querySelector(['b','p','strong','small'][i]).textContent]))
 const fields=['title','message','signature','footer','contact']
 openSystem(`<h2>${L('Від розробника','From the developer','Od vývojára')} · ${lang.toUpperCase()}</h2>
 <p class="hint">${L('Текст побачать усі, хто вибрав цю мову. Для підтримки можна вказати окрему робочу адресу.','Visible to everyone using this language. You can add a dedicated support address.','Text uvidia všetci s týmto jazykom. Môžeš pridať adresu podpory.')}</p>
 <form class="system-fields" id="editAuthor">${fields.map((k,i)=>`<label>${[L('Заголовок','Title','Nadpis'),L('Текст','Message','Text'),L('Підпис','Signature','Podpis'),L('Примітка','Footer','Poznámka'),L('Контакти (необов’язково)','Contact (optional)','Kontakt (voliteľné)')][i]}<textarea rows="${i===1?6:1}" name="${k}" maxlength="${[80,800,80,160,160][i]}">${esc(row[k]||'')}</textarea></label>`).join('')}
 <button class="primary">${L('Опублікувати','Publish','Zverejniť')}</button><small role="status"></small></form>${teamClose()}`)
 const f=$('#editAuthor')
 f.onsubmit=async e=>{
  e.preventDefault()
  const b=f.querySelector('button')
  if(b.disabled)return
  b.disabled=true
  const payload={lang,action:'author',...Object.fromEntries(new FormData(f))}
  try{await cloudCall('admin',payload)
   authorItems=authorItems.filter(x=>x.lang!==lang).concat(payload)
   if(f.isConnected)$('#systemDialog').close()
   if(settingsSection==='about')render()
  }catch{f.querySelector('small').textContent=teamFail();b.disabled=false}
 }
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button')
 if(!b)return
 if(b.hasAttribute('data-author-edit'))editAuthor()
 if(b.hasAttribute('data-team-open'))teamPage(0)
 if(b.dataset.teamRole&&cloudIsOwner()){
  const u=ownerPanel.data?.users.find(x=>x.id===b.dataset.teamRole)
  if(u?.role==='user')manageRole(u)
 }
})



// Short, gesture-triggered UI effects. No network, autoplay or background audio.
const feedback103=(()=>{
 let ctx,output,last=-Infinity
 const classic={
  step:[[0,810,540,.059,.078],[0,1550,1300,.032,.024]],
  habit:[[0,715,902,.21,.094],[.012,1804,1804,.14,.024],[.003,2630,2630,.068,.012]],
  day:[[0,704,784,.37,.08],[.068,1176,1176,.48,.061],[.07,2360,2352,.23,.013],[.121,1568,1568,.46,.025]],
  save:[[0,425,515,.086,.084],[.064,850,940,.142,.06]],
  undo:[[0,640,305,.154,.09],[.008,1280,610,.082,.018]]
 }
 // A rounded low transient and quieter, slowly fading overtones.
 const velvet={
  step:[[0,525,310,.092,.104],[0,1150,790,.043,.019]],
  habit:[[0,454,512,.31,.095],[.006,1026,1024,.21,.029],[.019,1538,1536,.17,.01]],
  day:[[0,392,392,.56,.073],[.035,588,588,.52,.047],[.08,784,786,.6,.033],[.091,1177,1176,.38,.012]],
  save:[[0,280,225,.119,.085],[.048,528,566,.25,.077],[.05,1134,1132,.15,.015]],
  undo:[[0,495,285,.22,.093],[.013,990,570,.14,.017],[.065,285,220,.15,.033]]
 }
 function play(id){
  const cues=prefs.soundPack103===1?classic:velvet
  if(!prefs.sounds103||document.hidden||!cues[id])return
  try{
   const Audio=window.AudioContext||window.webkitAudioContext
   if(!Audio)return
   if(!ctx||ctx.state==='closed'){
    ctx=new Audio()
    output=ctx.createGain()
    output.connect(ctx.destination)
   }
   if(ctx.state!=='running')ctx.resume().catch(()=>{})
   const now=performance.now()
   if(id==='step'&&now-last<70)return
   last=now
   const t=ctx.currentTime+.005
   output.gain.cancelScheduledValues(ctx.currentTime)
   output.gain.setValueAtTime(1,ctx.currentTime)
   for(const [delay,from,to,duration,volume] of cues[id]){
    const osc=ctx.createOscillator(),env=ctx.createGain(),start=t+delay
    osc.frequency.setValueAtTime(from,start)
    osc.frequency.exponentialRampToValueAtTime(to,start+duration*.58)
    env.gain.setValueAtTime(0,start)
    env.gain.linearRampToValueAtTime(volume,start+(cues===velvet?.009:.004))
    env.gain.exponentialRampToValueAtTime(.00005,start+duration)
    osc.connect(env);env.connect(output)
    osc.onended=()=>{osc.disconnect();env.disconnect()}
    osc.start(start);osc.stop(start+duration+.005)
   }
  }catch{}
 }
 function mute(){
  if(!ctx)return
  try{output.gain.setTargetAtTime(0,ctx.currentTime,.004)}catch{}
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden)mute()})
 return {play,mute}
})()

function motionTitle103(){
 return lang102('Звуки й анімації','Sounds & animations','Zvuky a animácie','Dźwięki i animacje')
}
function soundsView103(){
 const label=lang102('Звуки дій','Action sounds','Zvuky akcií','Dźwięki czynności')
 const labels=[
  ['step','Крок','Step','Krok','Krok'],['habit','Звичка','Habit','Návyk','Nawyk'],
  ['day','День','Day','Deň','Dzień'],['save','Зберегти','Save','Uložiť','Zapisz'],['undo','Скасувати','Undo','Späť','Cofnij']]
 return `<div class="card pref-group sound103"><label class="pref-toggle"><span>${label}</span><input type="checkbox" id="sound103" ${prefs.sounds103?'checked':''}><span class="pref-switch" aria-hidden="true"></span></label>
 ${prefs.sounds103?`<label>${lang102('Набір звуків','Sound pack','Súprava zvukov','Zestaw dźwięków')}<select id="soundPack103">
 <option value="1" ${prefs.soundPack103===1?'selected':''}>1.0 · Classic</option>
 <option value="2" ${prefs.soundPack103===2?'selected':''}>2.0 · Velvet</option>
 </select></label><details><summary>${lang102('Прослухати звуки','Preview sounds','Ukážky zvukov','Odsłuchaj dźwięki')}</summary><div>${labels.map(([id,...names])=>`<button type="button" data-cue103="${id}"><svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M3 2Q3 1 4 1.5L14 7.4Q15 8 14 8.6L4 14.5Q3 15 3 14Z"/></svg>${lang102(...names)}</button>`).join('')}</div></details>`:''}</div>`
}
document.addEventListener('change',e=>{
 if(e.target.id==='soundPack103'){
  const expanded=!!document.querySelector('.sound103 details[open]')
  prefs.soundPack103=Number(e.target.value)
  feedback103.play('habit')
  savePrefs()
  const details=document.querySelector('.sound103 details')
  if(details)details.open=expanded
  document.getElementById('soundPack103')?.focus({preventScroll:true})
  return
 }
 if(e.target.id!=='sound103')return
 prefs.sounds103=e.target.checked
 if(prefs.sounds103)feedback103.play('habit');else feedback103.mute()
 savePrefs()
})
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-cue103]')
 if(b)feedback103.play(b.dataset.cue103)
})

// Vertical curtains of light. Each shaft blooms from one edge, then dissolves in place.
function pillars103(el,tones){
 const layer=document.createElement('div')
 layer.className='pillars103'
 layer.setAttribute('aria-hidden','true')
 const n=Math.min(46,Math.max(18,Math.ceil(innerWidth/30)))
 for(let i=0;i<n;i++){
  const x=(i+.5)/n,d=Math.abs(2*x-1),wave=Math.sin(i*2.41)
  const band=document.createElement('i')
  const edge=i%2?'bottom':'top'
  band.style.cssText=`left:${100*x}%;${edge}:0;width:${(1.4+.6*wave)*100/n}%;height:${41+39*d+14*Math.cos(i*1.85)}%;color:${tones[i%3]};transform-origin:center ${edge};animation-delay:${Math.round(50+310*d+48*wave)}ms;animation-duration:${1260+180*wave}ms;--dir:${edge==='top'?'bottom':'top'};--shine:${.56+.23*Math.sin(i*4)}`
  layer.append(band)
 }
 el.prepend(layer)
 return ()=>layer.remove()
}
