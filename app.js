const eight=(()=>{
const L=(uk,en)=>prefs.lang==='uk'?uk:en, day=()=>today(), idh=id=>state.habits.find(h=>h.id===id);
const fresh=()=>({times:['06:00','12:00','18:00'],group:true,collapse:true,routes:[],sessions:[],timer:null,run:null});
const data=()=>state.day8||(state.day8=fresh());
const parts=()=>[L('Будь-коли','Anytime'),L('Ранок','Morning'),L('День','Afternoon'),L('Вечір','Evening')];
const names=()=>({up:L('Секундомір','Stopwatch'),down:L('Таймер','Countdown'),pomo:'Pomodoro',rest:L('Перерва','Break')});
const phase=time=>data().times.filter(v=>v<=time).length||3;
const sortTime=h=>h.at8?(h.at8<data().times[0]?'1':'0')+h.at8:'2';
const part=h=>h.at8?phase(h.at8):[1,2,3].includes(h.part8)?h.part8:0;
const live=h=>h&&planned(h,day())&&!neutral(h,day())&&!isBreak(h);
const timed=h=>live(h)&&rule(h,day()).type==='time';
const button=(act,text,arg='',cls='')=>`<button type="button" class="e-btn ${cls}" data-eight="${act}" data-arg="${esc(String(arg))}">${text}</button>`;
const hint=s=>`<p class="e-hint">${s}</p>`, row=(a,b)=>`<div class="e-row">${a}${b}</div>`;
const num=(key,title,v,max=240)=>`<label>${title}<input type="number" id="${key}" min="1" max="${max}" step="1" required value="${v}"></label>`;
let panel='',week=0,pick=-1,draft,mode='down',choice='',fold={},report=false;
function pop(kind,title,body){
 if(space().open&&kind!=='welcome'){page(kind,title,body);return}
 panel=kind;openSystem(`<div class="eight e-modal" data-box="${kind}">${row(`<h2>${title}</h2>`,button('close','×','','e-x'))}${body}</div>`);
 $('#systemDialog').scrollTop=0
}
function close(){if(space().open){setup();return}panel='';closeSystem()}
function change(fn){
 const before=snapshot();fn(data());
 if(!validEight(state)||!save()){state=JSON.parse(before);alert(L('Не вдалося зберегти зміни.','Could not save changes.'));return false}
 undoState=null;$('#undoBanner').hidden=true;render();return true
}
function editor(h){
 $('#daypart8').innerHTML=`<label for="e-part">${L('Частина дня','Time of day')}</label><select id="e-part">${parts().map((v,i)=>`<option value="${i}" ${(h?.part8||0)===i?'selected':''}>${v}</option>`).join('')}</select>
 <label class="e-exact"><input id="e-exact" type="checkbox" ${h?.at8?'checked':''}>${L('Вказати точний час','Set exact time')}</label>
 <div id="e-hour-box"><input type="time" step="60" id="e-hour" aria-label="${L('Час звички','Habit time')}" value="${esc(h?.at8||'')}"><p class="e-hint" id="e-phase"></p></div>`;
 const sw=$('#e-exact'),slot=$('#e-hour'),manual=$('#e-part');
 function update(){
  $('#e-hour-box').hidden=!sw.checked;slot.required=sw.checked;slot.disabled=!sw.checked;
  manual.disabled=sw.checked;
  if(sw.checked){
    if(!slot.value)slot.value=data().times[(Number(manual.value)||1)-1];
    if(slot.value)manual.value=String(phase(slot.value));
    $('#e-phase').textContent=L('Частина дня визначається автоматично. Без сповіщення.','Time of day is automatic. No notification.');
  }
 }
 sw.onchange=update;slot.oninput=update;slot.onchange=update;update();
 $('#quick8').innerHTML=`<label for="e-quick">${L('Швидке додавання · до 4 значень','Quick add · up to 4 values')}</label><input id="e-quick" placeholder="5, 10, 20" maxlength="25" value="${(h?.quick8||[]).join(', ')}" pattern="[1-9][0-9]{0,3}(, *[1-9][0-9]{0,3}){0,3}">`;
}
function fields(){return {at8:$('#e-exact').checked?$('#e-hour').value:'',part8:Number($('#e-part').value)||0,quick8:[...new Set($('#e-quick').value.split(',').map(Number).filter(n=>Number.isInteger(n)&&n>0&&n<=9999))].slice(0,4)}}
function seed(x){
 const a=x.day8=fresh();
 for(const h of x.habits){h.part8=({'demo-english':1,'demo-walk':1,'demo-reading':3,'demo-journal':3,'demo-coding':2,'demo-sketch':2})[h.id]||0;h.quick8=[5,10,15]}
 const water=JSON.parse(JSON.stringify(x.habits.find(h=>h.id==='demo-reading')));
 Object.assign(water,{id:'demo-water',name:L('Вода','Water'),goal:'',emoji:'💧',color:'blue',counterStep:250,quick8:[100,330,500],part8:1});
 water.rules[0].step=250;water.targets[0].target=2000;water.targets[0].unit=L('мл','ml');x.habits.push(water);
 for(const k of Object.keys(x.counts)){
 const v=k===day()?750:dayDiff(k,day())%4?2000:1250;x.counts[k][water.id]=v;if(v>=2000)x.logs[k].push(water.id);
 for(const h of x.habits.filter(h=>h.rules[0].type==='time'))if(x.counts[k][h.id])a.sessions.push({id:h.id,name:h.name,date:k,mode:'down',sec:x.counts[k][h.id]*60})
 }
 for(const h of x.habits)h.at8=({'demo-english':'07:30','demo-coding':'15:45','demo-reading':'21:00'})[h.id]||'';
 a.routes.push({name:L('Мій ранок','My morning'),steps:[{id:'demo-english',min:15},{id:'demo-walk',min:10}]},{name:L('Перед сном','Before bed'),steps:[{id:'demo-reading',min:10},{id:'demo-journal',min:3}]});return x
}
function extra(h,k){
 if(k>day()||!planned(h,k)||neutral(h,k)||isBreak(h))return '';
 const r=rule(h,k),timer=data().focusOn&&r.type==='time'&&k===day();
 if(!timer&&(r.type==='check'||!h.quick8?.length))return '';
 return `<div class="eight e-quick">${timer?button('focus','▷ '+L('Фокус','Focus'),h.id,'e-main'):''}${(h.quick8||[]).filter(n=>n!==h.counterStep).map(n=>`<button class="e-btn" data-count="${n}" data-habit="${esc(h.id)}">+${n}</button>`).join('')}</div>`
}
function list(hs,k){
 const a=data();if(!a.group)return groupedToday(hs,k);
 let now=new Date().toTimeString().slice(0,5),current=a.times.filter(v=>v<=now).length||3;
 return [1,2,3,0].map(i=>{
 const all=hs.filter(h=>part(h)===i).sort((x,y)=>sortTime(x).localeCompare(sortTime(y))),n=all.filter(h=>done(h.id,k)).length;
 const visible=all.filter(h=>!prefs.hideCompleted||k!==day()||!done(h.id,k));if(!visible.length)return '';
 const key=k+i,shut=fold[key]??(a.collapse&&n===all.length);
 return `<div class="eight">${button('fold',`<span>${parts()[i]} ${i?'<small>'+a.times[i-1]+'</small>':''}${i===current&&k===day()?' <i class="e-dot"></i>':''}</span><span>${n}/${all.length}　${shut?'＋':'−'}</span>`,key+'|'+Number(shut),'e-group')}</div>`+(shut?'':visible.map(h=>habitToday(h,k)).join(''))
 }).join('')
}
const marks={
 dawn:'M2 17h20M5 21h14M6 17a6 6 0 0 1 12 0M12 3v4M4 8l2 2m14-2-2 2',
 noon:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
 dusk:'M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11ZM17 3v5m-2.5-2.5h5',
 back:'M15 5l-7 7 7 7',next:'M9 5l7 7-7 7',
 focus:'M21 14a9 9 0 1 1-18 0 9 9 0 0 1 18 0M10 2h4M12 10v4l3 2M19 7l2-2',
 routes:'M3 6l2 2 4-5M3 16l2 2 4-5M12 6h9M12 16h9',
 check:'M4 12l5 5L20 6', tune:'M3 7h3m4 0h11M3 17h11m4 0h3M10 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M18 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0'
};
const glyph=n=>`<svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${marks[n]}"/></svg>`;
const space=()=>$('#daySpace');
let homeScroll=0;
function header(){
 const b=$('#dayEntry'),label=L('Мій день','My day');
 b.innerHTML=glyph('dawn')+'<span>'+label+'</span>'+(data().timer||data().routesOn&&data().run?'<i></i>':'');
 b.setAttribute('aria-label',label);b.title=label
}
function page(kind,title,body){
 const el=space(),home=kind==='setup';
 if(panel==='setup'&&el.open&&!home)homeScroll=el.scrollTop;
 panel=kind;
 el.innerHTML=`<div class="ds-shell" data-box="${kind}">
 <div class="ds-top"><button type="button" class="ds-back" data-eight="${home?'leave':'setup'}">${glyph('back')}${home?(tab==='habits'?L('Звички','Habits'):L('Сьогодні','Today')):L('Мій день','My day')}</button>
 ${home?'':`<button type="button" class="ds-back" data-eight="leave">${L('Готово','Done')}</button>`}</div>
 ${home?body:`<div class="ds-detail"><h1 id="ds-title">${title}</h1>${body}</div>`}</div>`;
 if(!el.open){homeScroll=0;el.showModal()}
 el.scrollTop=home?homeScroll:0;
 el.querySelector('.ds-back')?.focus({preventScroll:true})
}
function leave(){
 if(!space().open)return;
 space().close();panel='';homeScroll=0;header()
}
function landscape(n){
 const [sky,light,sun,far,mid,near]=[
 ['#51609b','#ffb887','#fff1bf','#ba7984','#634e7b','#282d54'],
 ['#245ba1','#9ddcec','#fff9cf','#5c9eb9','#347995','#173d65'],
 ['#171c49','#b087bc','#ffefd4','#725e94','#494475','#242646']][n-1];
 const stars=n===3?Array.from({length:43},(_,i)=>`<circle cx="${(i*139)%1000}" cy="${(i*i*31)%155}" r="${i%4===0?1.9:1}" fill="#fff" opacity=".62"/>`).join(''):'';
 return `<svg class="ds-scene" viewBox="0 0 1000 320" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
 <defs><linearGradient id="ds-sky" x2="0" y2="1"><stop stop-color="${sky}"/><stop offset=".67" stop-color="${light}"/></linearGradient>
 <radialGradient id="ds-glow"><stop stop-color="${sun}" stop-opacity=".65"/><stop offset="1" stop-color="${sun}" stop-opacity="0"/></radialGradient>
 <linearGradient id="ds-veil"><stop stop-color="#0a1432" stop-opacity=".61"/><stop offset=".67" stop-color="#0c1631" stop-opacity="0"/></linearGradient></defs>
 <path fill="url(#ds-sky)" d="M0 0H1000V320H0Z"/>${stars}
 <g transform="translate(680 ${[166,96,98][n-1]})"><circle r="150" fill="url(#ds-glow)"/><circle r="44" fill="${sun}"/></g>
 <path fill="${far}" d="M0 175L135 80 196 119 239 100 365 191 510 140 573 180 635 164 699 192 827 105 871 133 973 77 1000 120V320H0Z"/>
 <path fill="${mid}" d="M0 110Q152 127 298 203T620 225Q740 167 840 178T1000 112V320H0Z"/>
 <path fill="${near}" d="M0 211Q109 155 265 207T584 279Q696 265 803 220T1000 190V320H0Z"/>
 <g fill="${near}">${Array.from({length:90},(_,i)=>{const x=i*7+550,y=280-Math.min(91,Math.max(0,(x-584)*.27)),h=12+Math.sin(i*33)*7+(i%6)*4;return `<path transform="translate(${x} ${y})" d="M-8 12L0 -${h} 8 12Z"/>`}).join('')}</g>
 <path fill="url(#ds-veil)" d="M0 0H1000V320H0Z"/></svg>`
}
function setup(){
 const a=data(),n=phase(new Date().toTimeString().slice(0,5)),z=a.timer,r=a.run;
 const toggle=(id,label,on)=>`<label class="ds-switch"><span>${label}</span><input type="checkbox" id="e-${id}" role="switch" ${on?'checked':''}></label>`;
 const tool=(key,name,on,caption)=>`<div class="ds-tool ${key}">${on?`<button type="button" data-eight="${key}" class="ds-launch">${glyph(key)}<span>${name}<small>${caption}</small></span>${glyph('next')}</button>`:`<div class="ds-launch">${glyph(key)}<span>${name}<small>${caption}</small></span></div>`}<input id="e-${key}On" aria-label="${key==='routes'?L('Рутини','Routines'):name}" role="switch"  type="checkbox" ${on?'checked':''}></div>`;
 page('setup','',`<div class="ds-hero">${landscape(n)}<div><p>${fmt(new Date(),{weekday:'long',day:'numeric',month:'long'})}</p><h1 id="ds-title">${L('Мій день','My day')}</h1></div></div>
 <form id="e-settings">
 <div class="ds-grid ${a.focusOn||a.routesOn||z?'ds-enabled':''}"><section><h2>${L('Розклад','Schedule')}</h2><div class="ds-card">
 ${toggle('group',L('Поділ за часом','Group by time'),a.group)}
 <div class="ds-times">${a.times.map((v,i)=>`<label class="ds-time">${glyph(['dawn','noon','dusk'][i])}${parts()[i+1]}<input type="time" id="e-time${i}" required value="${v}"></label>`).join('')}</div></div>
 <p class="ds-note">${L('Точний час для окремої звички можна задати в її редакторі.','Set a specific time in each habit’s editor.')}</p>
 <h2>${L('Список звичок','Habit list')}</h2><div class="ds-card">
 ${toggle('hide',L('Ховати виконані сьогодні','Hide completed today'),prefs.hideCompleted)}
 ${toggle('collapse',L('Згортати завершені блоки','Collapse finished groups'),a.collapse)}</div></section>
 <section><h2>${L('Інструменти','Tools')}</h2><div class="ds-card">
 ${tool('focus',L('Фокус','Focus'),a.focusOn||z,z?'<span data-clock></span>':L('Таймер, секундомір і Pomodoro','Timer, stopwatch and Pomodoro'))}
 ${tool('routes',r?L('Продовжити','Resume'):L('Рутини','Routines'),a.routesOn,r?esc(r.name):L('Послідовності звичок','Habit sequences'))}</div>
 <p class="ds-note">${L('Увімкни потрібний інструмент і натисни його назву для запуску.','Enable a tool and tap its name to open it.')}</p>
 ${!state.habits.length?button('demo',L('Демодані','Demo data'),'','e-wide'):''}
 </section></div>
 <div id="ds-status" role="status" aria-live="polite">${L('Зміни зберігаються автоматично','Changes save automatically')}</div></form>`)
}
function saveDay(){
 const times=[0,1,2].map(i=>$('#e-time'+i).value);
 const result=$('#ds-status'),a=data(),hide=$('#e-hide').checked,focusOn=$('#e-focusOn').checked,routesOn=$('#e-routesOn').checked;
 if(times.some(x=>!x)||!(times[0]<times[1]&&times[1]<times[2])){
  result.textContent=L('Перевір час. Ранок має починатися раніше за день, а день — раніше за вечір.','Check the order of the start times.');result.classList.add('ds-error');return false
 }
 if(!focusOn&&a.timer){$('#e-focusOn').checked=true;result.textContent=L('Спочатку заверши активну сесію.','Finish your active session first.');return false}
 const refresh=!!a.focusOn!==focusOn||!!a.routesOn!==routesOn;
 const next={...state,day8:{...a,times,focusOn,routesOn,group:$('#e-group').checked,collapse:$('#e-collapse').checked}};
 if(readFailed||!validEight(next)||!writeData(next,{...prefs,hideCompleted:hide})){result.textContent=L('Не вдалося зберегти.','Could not save.');result.classList.add('ds-error');return false}
 fold={};undoState=null;$('#undoBanner').hidden=true;render();
 if(refresh){homeScroll=space().scrollTop;setup()}
 $('#ds-status').classList.remove('ds-error');$('#ds-status').textContent='✓ '+L('Збережено','Saved');return true
}


function boot(){
 space().addEventListener('cancel',e=>{e.preventDefault();if(panel==='setup')leave();else setup()});
 space().addEventListener('change',e=>{if(e.target.closest('#e-settings'))saveDay()});
 if(firstVisit()&&!readFailed){
 pop('welcome','Habit Tracker <small>0.8.0 Preview 3</small>',hint('Тестова збірка · Preview 3')+hint('Демо містить дев’ять звичок і 18 місяців історії. Фокус і рутини можна ввімкнути в «Моєму дні». Хмару вимкнено.')+hint('Try nine habits and 18 months of sample history. Enable Focus and Routines in My day. Cloud sync is off.')+['uk','en'].map(l=>row(button('welcome',l==='uk'?'Демо українською':'English demo',l,'e-main'),button('empty',l==='uk'?'З нуля':'Start empty',l))).join(''))
 }
 tick();setInterval(tick,500);document.addEventListener('visibilitychange',tick)
}

const elapsed=z=>z.ms+(z.start?Math.max(0,Date.now()-z.start):0);
const clock=s=>[Math.floor(s/3600),Math.floor(s%3600/60),s%60].map(v=>String(v).padStart(2,'0')).slice(s>=3600?0:1).join(':');
const sum=(xs,fn)=>xs.reduce((n,x)=>n+fn(x),0);
let stalled=false;
function tick(){
 const z=data().timer;if(!z||stalled)return;
 const ms=elapsed(z);
 if(z.start&&z.limit&&ms>=z.limit){finish(true);return}
 document.querySelectorAll('[data-clock]').forEach(el=>el.textContent=clock(z.limit?Math.ceil(Math.max(0,z.limit-ms)/1000):Math.floor(ms/1000)));
 const ring=$('#e-ring');if(ring)ring.style.setProperty('--fill',z.limit?Math.min(100,ms/z.limit*100)+'%':(ms/60000%1)*100+'%')
}
function focus(id='',minutes=0){
 const a=data(),z=a.timer,hs=state.habits.filter(timed);
 if(id)choice=id;
 if(!hs.some(h=>h.id===choice))choice=hs[0]?.id;
 const hist=button('history',L('Історія сесій','Session history'),'','e-wide');
 if(z){
 const rest=z.mode==='rest';
 pop('timer',names()[z.mode],`<p class="e-mid">${esc(z.name)}</p><div id="e-ring"><b data-clock></b></div>${row(button('pause',z.start?L('Пауза','Pause'):L('Продовжити','Resume')),button('finish',rest?L('Далі','Next'):L('Завершити','Finish'),'','e-main'))}${hint(L('Можеш закрити вікно. Час продовжить відлік.','You can close this window. Timing continues.'))}${button('cancelTimer',L('Скасувати сесію','Discard session'),'','e-wide')}${hist}`);tick();return
 }
 if(!hs.length){pop('timer',L('Фокус','Focus'),hint(L('Додай звичку з обліком часу, заплановану на сьогодні.','Add a timed habit scheduled for today.'))+button('addtime',L('Створити звичку','Create habit'),'','e-main e-wide')+hist);return}
 const m=minutes||25;
 pop('timer',L('Фокус','Focus'),`<form id="e-focus"><label>${L('Звичка','Habit')}<select id="e-choice">${hs.map(h=>`<option value="${esc(h.id)}" ${h.id===choice?'selected':''}>${esc(h.name)}</option>`).join('')}</select></label><div class="e-tools">${['down','up','pomo'].map(x=>button('mode',names()[x],x,mode===x?'e-main':'')).join('')}</div>${mode==='up'?hint(L('Вільний відлік до натискання «Завершити».','Count up until you tap Finish.')):num('e-work',L('Робота · хв','Work · min'),m)+`<div class="e-tools">${[5,15,25,45].map(n=>button('preset',n+' '+L('хв','min'),n)).join('')}</div>`}${mode==='pomo'?num('e-rest',L('Перерва · хв','Break · min'),5):''}<button class="e-btn e-wide e-main">▷ ${L('Почати','Start')}</button></form>${hint(L('Повні хвилини додаються до звички. Секунди накопичуються протягом дня. Для швидкого тесту є сесія на 10 секунд.','Whole minutes count toward the habit. Seconds carry over within the day. Try a 10-second test.'))}${button('demoTimer',L('Тест · 10 секунд','Test · 10 seconds'),'','e-wide')}${hist}`)
}
function begin(test=false){
 const h=idh($('#e-choice').value);if(!timed(h))return;
 const work=test?10000:mode==='up'?0:Number($('#e-work').value)*60000;
 if(change(a=>a.timer={id:h.id,name:h.name,mode:test?'down':mode,work,limit:work,rest:!test&&mode==='pomo'?Number($('#e-rest').value)*60000:0,start:Date.now(),ms:0}))focus()
}
function finish(auto){
 const z=data().timer;if(!z)return;
 const dur=Math.min(elapsed(z),z.limit||Infinity),sec=Math.floor(dur/1000),h=idh(z.id),k=dateKey(new Date(auto?z.start+z.limit-z.ms:Date.now()));
 const rest=z.mode==='rest',cycle=auto&&z.mode==='pomo';
 const credit=h&&planned(h,k)&&!neutral(h,k)&&rule(h,k).type==='time';
 let add=0;
 const ok=change(a=>{
 if(!rest&&sec){
 const past=sum(a.sessions.filter(s=>s.date===k&&s.id===z.id),s=>s.sec);
 add=credit?Math.floor((past%60+sec)/60):0;
 if(add){clearStatus(h,k);setAmount(h,k,Math.min(999999,amount(h,k)+add))}
 a.sessions.push({id:z.id,date:k,mode:z.mode,sec,name:z.name})
 }
 a.timer=cycle?{...z,mode:'rest',limit:z.rest,ms:0,start:Date.now()}:null;
 if(a.routesOn&&a.run&&a.run.date===k&&a.run.steps[a.run.pos]?.id===z.id&&credit&&done(z.id,k))advance(a)
 });
 if(!ok){stalled=true;return}
 if(auto&&space().open&&panel!=='timer'){
 if(panel==='setup'){const top=space().scrollTop;homeScroll=top;setup();$('#ds-status').textContent=cycle?L('Час перерви','Break time'):rest?L('Перерву завершено','Break finished'):L('Сесію завершено','Session finished')}
 return
 }
 if(cycle){if(!$('#editor').open&&(!$('#systemDialog').open||$('#systemContent [data-box="timer"]')))focus();return}
 if(rest){mode='pomo';if(!$('#editor').open&&(!$('#systemDialog').open||$('#systemContent [data-box="timer"]')))focus(z.id,z.work/60000);return}
 if(auto&&($('#editor').open||($('#systemDialog').open&&!$('#systemContent [data-box="timer"]')))){
 $('#notice').textContent=esc(z.name)+' · '+clock(sec);return
 }
 pop('done',L('Сесію завершено','Session complete'),`<h3>${esc(z.name)} · ${clock(sec)}</h3>`+hint(credit?'+'+add+L(' хв до звички',' min credited'):L('Сесію збережено в історії.','Saved to history.'))+button(data().routesOn&&data().run?'routes':'close',L('Далі','Continue'),'','e-main e-wide')+button('history',L('Історія сесій','Session history'),'','e-wide'))
}
function history(){
 const arr=data().sessions.slice().reverse();
 pop('history',L('Історія сесій','Session history'),button('focus','‹ '+L('Фокус','Focus'))+hint(arr.length+' '+L('сесій','sessions'))+arr.map(x=>row(`<span>${esc(x.name)}<small>${x.date} · ${esc(names()[x.mode]||'')}</small></span>`,`<b>${clock(x.sec)}</b>`)).join(''))
}
const totalMin=r=>sum(r.steps,s=>s.min);
function manage(){return `<div class="eight e-tools">${data().routesOn?button('routes',L('Мої рутини','My routines')):''}${button('setup',L('Мій день','My day'))}</div>`}
function routes(){
 const a=data(),r=a.run;
 if(r){
 const step=r.steps[r.pos],h=idh(step.id),ok=live(h)&&!done(h.id,day());
 if(r.date!==day()){pop('old',esc(r.name),hint(L('Ця рутина розпочата іншого дня. Запусти її знову.','This routine started on another day. Start it again.'))+button('stop','OK'));return}
 pop('run',esc(r.name),hint((r.pos+1)+' / '+r.steps.length+' · '+step.min+L(' хв',' min'))+`<progress max="${r.steps.length}" value="${r.pos}"></progress><h2>${h?esc(h.name):L('Видалено','Deleted')}</h2>`+
 (ok?(a.focusOn&&timed(h)?button('routeTimer',L('Запустити таймер','Start timer'),'','e-wide e-main'):'')+button('next',L('Виконати ціль','Complete goal'),'','e-wide'):hint(L('Уже виконано або недоступно сьогодні.','Already done or unavailable today.')))+button('skip',L('Далі без змін','Next without editing'),'','e-wide')+button('stop',L('Зупинити рутину','End routine'),'','e-wide'));return
 }
 pop('routes',L('Мої рутини','My routines'),a.routes.map((v,i)=>`<section class="e-route"><h3>${esc(v.name)} · ${totalMin(v)} ${L('хв','min')}</h3>${hint(v.steps.map(s=>esc(idh(s.id)?.name||'—')).join(' → '))}${row(button('routeEdit',L('Змінити','Edit'),i),button('run',L('Почати','Start'),i,'e-main'))}</section>`).join('')+button('routeEdit','＋ '+L('Нова рутина','New routine'),-1,'e-main e-wide')+hint(L('Для рутин обирай звички, які хочеш розвинути.','Use build habits in a routine.')))
}
function routeEdit(){
 let arr=state.habits.filter(h=>!isBreak(h)&&!archived(h,day())&&!draft.steps.some(s=>s.id===h.id));
 pop('draft',L('Конструктор рутин','Routine builder'),`<form id="e-route"><label>${L('Назва','Name')}<input id="e-title" maxlength="60" required value="${esc(draft.name)}"></label>${hint(L('Кроки · тривалість у хвилинах','Steps · duration in minutes'))}${draft.steps.map((s,i)=>`<div class="e-step"><b>${esc(idh(s.id)?.name||'—')}</b><input type="number" min="1" max="240" required aria-label="min" value="${s.min}" data-minute="${i}">${button('up','↑',i)}${button('remove','×',i)}</div>`).join('')}${arr.length?row(`<select id="e-step">${arr.map(h=>`<option value="${esc(h.id)}">${esc(h.name)}</option>`).join('')}</select>`,button('append','＋')):hint(L('Немає інших доступних звичок.','No more habits available.'))}<button class="e-btn e-main e-wide">${L('Зберегти','Save')}</button></form>${draft.i>=0?button('delete',L('Видалити рутину','Delete routine'),'','e-wide'):''}${button('routes',L('Назад','Back'),'','e-wide')}`)
}
function advance(a){if(++a.run.pos>=a.run.steps.length)a.run=null}
function stepNext(mark){
 const r=data().run,s=r.steps[r.pos],h=idh(s.id),k=day();
 if(mark&&data().timer?.id===s.id){focus();return}
 if(change(a=>{
 if(mark&&live(h)&&!done(h.id,k)){const target=targetInfo(h,k).target;const inc=flexible(h,k)?target-bucket(h,k).n:target-amount(h,k);clearStatus(h,k);setAmount(h,k,Math.min(999999,amount(h,k)+Math.max(0,inc)))}
 advance(a)
 })){
 if(data().run)routes();else pop('ended',L('Рутину завершено','Routine finished'),button('close','OK','','e-main e-wide'))
 }
}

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
 const a=summary(start,7,group),b=summary(shift(start,-7),len,group),d=a.days[pick<0?len-1:pick];
 const sessions=data().sessions.filter(s=>s.date>=a.days[0].k&&s.date<=a.days[6].k&&(group===state.habits||group.some(h=>h.id===s.id)));
 const date=x=>fmt(x,{day:'numeric',month:'short'}),pct=v=>v===null?'—':v+'%';
 return `<section class="eight card e-report">${row('<h2>'+L('Огляд тижня','Weekly review')+'</h2>',button('review','×'))}
 <div class="e-week-nav"><button type="button" class="e-btn" data-eight="prev" aria-label="${L('Попередній тиждень','Previous week')}">‹</button><b>${date(start)} – ${date(end)}</b><button type="button" class="e-btn" data-eight="nextWeek" aria-label="${L('Наступний тиждень','Next week')}" ${week>=0?'disabled':''}>›</button></div>
 ${week<0?button('nowWeek',L('До поточного тижня','Back to this week'),'','e-wide'):''}
 <div class="e-metrics">${[[pct(a.p),L('Виконання','Completion')],[a.n+'/'+a.total,L('Цілі','Goals')],[a.perfect,L('Ідеальні дні','Perfect days')],...(data().focusOn?[[Math.floor(sum(sessions,s=>s.sec)/60),L('Фокус · хв','Focus · min')]]:[])].map(([v,t])=>`<div><b>${v}</b><small>${t}</small></div>`).join('')}</div>
 ${hint(L('За ті самі дні минулого тижня','Same days last week')+' · '+pct(b.p))}
 <div class="e-bars">${a.days.map((x,i)=>`<button type="button" data-eight="bar" data-arg="${i}" ${x.k>day()?"disabled":""} class="${x===d?'e-active':''}"><small>${x.total?x.p+'%':'—'}</small><i style="height:${Math.max(3,x.p)}px"></i>${fmt(parseDate(x.k),{weekday:'short'})}</button>`).join('')}</div>
 ${row('<b>'+date(parseDate(d.k))+'</b>',d.total?button('date',d.n+' / '+d.total+'　↗',d.k):'—')}
 ${hint(L('Враховано план на сьогодні. Паузи, пропуски з причиною та відкриті гнучкі цілі не враховано. Ідеальні дні рахуються після завершення дня.','Includes today’s plan. Excused skips, pauses and pending flexible goals are excluded. Perfect days count after the day ends.'))}
 <h2>${L('Висновки','Insights')}</h2>${insights(week===0?shift(now,-1):end,group)}${data().focusOn?button('history',L('Історія фокусу','Focus history'),'','e-wide'):''}</section>`
}
document.addEventListener('submit',e=>{
 const id=e.target.id;if(!['e-settings','e-focus','e-route'].includes(id))return;e.preventDefault();
 if(id==='e-focus')return begin();
 if(id==='e-settings'){saveDay();return}
 if(!draft.name.trim()||!draft.steps.length)return alert(L('Вкажи назву й додай крок.','Name the routine and add a step.'));
 if(change(a=>a.routes[draft.i<0?a.routes.length:draft.i]={name:draft.name.trim(),steps:draft.steps}))routes()
});
document.addEventListener('input',e=>{
 const b=e.target;
 if(b.id==='e-title')draft.name=b.value;
 if(b.dataset.minute!==undefined)draft.steps[+b.dataset.minute].min=Number(b.value);
});
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-eight]');if(!b)return;e.preventDefault();
 const x=b.dataset.arg,i=Number(x),a=data(),z=a.timer;
 switch(b.dataset.eight){
 case 'close':close();break;
 case 'welcome':case 'empty':
 if(hasRecords()||readFailed)return;
 prefs.lang=x;savePrefs();
 if(b.dataset.eight==='welcome'){const demo=buildDemoData();if(!valid(demo)||!writeData(demo,prefs))return}
 try{localStorage.setItem(ONBOARD_KEY,'done')}catch{}
 close();apply();render();break;
 case 'demo':if(space().open)leave();loadDemo();break;
 case 'setup':setup();break;
 case 'leave':leave();break;
 case 'fold':{const [key,v]=x.split('|');fold[key]=v==='0';render();break}
 case 'focus':focus(x);break;
 case 'addtime':if(space().open)leave();else close();edit();$('#trackingType').value='time';updateCounterEditor();$('#dailyTarget').value=25;break;
 case 'mode':case 'preset':choice=$('#e-choice').value;if(!i)mode=x;focus(choice,i||Number($('#e-work')?.value)||25);break;
 case 'demoTimer':begin(true);break;
 case 'pause':if(z&&change(()=>{z.ms=elapsed(z);z.start=z.start?0:Date.now()}))focus();break;
 case 'cancelTimer':if(confirm(L('Скасувати без зарахування?','Discard without credit?'))&&change(a=>a.timer=null)){stalled=false;close()}break;
 case 'finish':finish(false);break;
 case 'history':history();break;
 case 'routes':routes();break;
 case 'routeEdit':draft={i,name:'',steps:[],...(i<0?{}:JSON.parse(JSON.stringify(a.routes[i])))};routeEdit();break;
 case 'append':draft.steps.push({id:$('#e-step').value,min:5});routeEdit();break;
 case 'up':if(i>0&&i<draft.steps.length)[draft.steps[i-1],draft.steps[i]]=[draft.steps[i],draft.steps[i-1]];routeEdit();break;
 case 'remove':draft.steps.splice(i,1);routeEdit();break;
 case 'delete':if(confirm(L('Видалити рутину?','Delete this routine?'))&&change(a=>a.routes.splice(draft.i,1)))routes();break;
 case 'run':if(change(a=>a.run={...JSON.parse(JSON.stringify(a.routes[i])),pos:0,date:day()}))routes();break;
 case 'routeTimer':{const step=a.run.steps[a.run.pos];mode='down';focus(step.id,step.min);break}
 case 'next':case 'skip':stepNext(b.dataset.eight==='next');break;
 case 'stop':if(change(a=>a.run=null))routes();break;
 case 'review':report=!report;render();break;
 case 'nowWeek':week=0;pick=-1;render();break;
 case 'prev':case 'nextWeek':week=Math.min(0,week+(b.dataset.eight==='prev'?-1:1));pick=-1;render();break;
 case 'bar':if(week===0&&i>(new Date().getDay()+6)%7)return;pick=i;{const review=document.querySelector('.e-report');if(review&&review.matches?.('.e-report'))review.outerHTML=stats();else render()}break;
 case 'date':tab='today';selected=parseDate(x);render();$('main').scrollTop=0;break
 }
});
return {boot,header,list,editor,fields,extra,seed,stats,manage}
})();


function habitToday(h,k){
 let html=cardOriginal(h,k);
 if(h.at8)html=html.replace('<div class="name">',`<div class="name"><time class="e-at" datetime="${esc(h.at8)}">${esc(h.at8)}</time>`);
 return html+eight.extra(h,k)
}
apply();render();bindNavDrag();bindCloudPullRefresh();eight.boot();
if('serviceWorker'in navigator&&window.isSecureContext&&/^https?:$/.test(location.protocol)){navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(r=>r.update().catch(err=>{if(!r.active&&!navigator.serviceWorker.controller)throw err})).catch(()=>{if(!navigator.serviceWorker.controller)$('#notice').textContent=t('Офлайн-режим недоступний.')})}
