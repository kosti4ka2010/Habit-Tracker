/* v0.6.1 Habit Types */
Object.assign(dict,{'Тип звички':'Habit type','Формувати звичку':'Build a habit','Позбутися звички':'Break a habit','Створюй корисну рутину':'Create a positive routine','Відходь від небажаної рутини':'Move away from an unwanted routine','Формувати':'Build','Позбутися':'Break','Щоденна відмітка':'Daily check-in','Тип існуючої звички не змінюється, щоб зберегти історію.':'Existing habit types stay fixed to protect history.','Як пройшов день?':'How did today go?','Ціль досягнуто':'Goal achieved','Невдалий день':'Setback','Невдалий день записано':'Setback recorded','День зараховано':'Goal achieved','Без запису':'No entry','Очистити запис дня':'Clear day entry','Деталі звички':'Habit insights','Останні 30 днів':'Last 30 days','Успішні дні':'Successful days','Невдалі дні':'Setback days','Відсоток успіху':'Success rate','Записані дні':'Tracked days','Серії рахуються за підтвердженими днями. Дні без запису не зараховуються.':'Streaks use confirmed days. Unlogged days do not count.','Менше безцільного гортання':'Avoid mindless scrolling','Уникати безцільного гортання':'Avoid unnecessary scrolling','Менше прокрастинації':'Reduce procrastination','Не відкладати заплановані справи':'Avoid postponing planned tasks','Дні':'days','Успіх':'Achieved','Щодня, з відміткою результату.':'Every day, with a result check-in.'});
Object.assign(paths,{today:'<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M7 3v4m10-4v4M3 10h18"/>',stats:'<rect x="3" y="11" width="4" height="10" rx="1.4" fill="currentColor" stroke="none"/><rect x="10" y="3" width="4" height="18" rx="1.4" fill="currentColor" stroke="none"/><rect x="17" y="7" width="4" height="14" rx="1.4" fill="currentColor" stroke="none"/>',habits:'<path d="m3 6 2 2 3-4m3 3h10M3 13l2 2 3-4m3 3h10m-10 5h10M3 19h4"/>',settings:'<path d="M19.69 9.79L20.22 10.55L22.12 10.76L22.12 13.24L20.22 13.45L19.69 14.21L19.00 15.88L18.84 16.79L20.04 18.28L18.28 20.04L16.79 18.84L15.88 19.00L14.21 19.69L13.45 20.22L13.24 22.12L10.76 22.12L10.55 20.22L9.79 19.69L8.12 19.00L7.21 18.84L5.72 20.04L3.96 18.28L5.16 16.79L5.00 15.88L4.31 14.21L3.78 13.45L1.88 13.24L1.88 10.76L3.78 10.55L4.31 9.79L5.00 8.12L5.16 7.21L3.96 5.72L5.72 3.96L7.21 5.16L8.12 5.00L9.79 4.31L10.55 3.78L10.76 1.88L13.24 1.88L13.45 3.78L14.21 4.31L15.88 5.00L16.79 5.16L18.28 3.96L20.04 5.72L18.84 7.21L19.00 8.12Z"/><circle cx="12" cy="12" r="3.25"/>',lock85:'<rect x="4.5" y="10" width="15" height="11" rx="3"/><path d="M7.5 10V7a4.5 4.5 0 0 1 9 0v3M12 14v3"/>',owner85:'<path d="M4 17 2 6l6 5 4-8 4 8 6-5-2 11ZM5 21h14"/>',sprout:'<path d="M12 22v-9M12 14C4 14 3 9 3 5c6 0 9 3 9 9Zm0-2c0-7 4-9 9-9 0 6-4 9-9 9Z"/>',avoid:'<circle cx="12" cy="12" r="9"/><path d="m6 6 12 12"/>',flame:'<path d="M12 3c2 5 7 7 7 12a7 7 0 0 1-14 0c0-3 2-6 4-8 0 4 2 5 3 5 2-3 1-6 0-9Z"/>',tick:'<path d="m5 12 4 4L19 6"/>',cross:'<path d="m6 6 12 12M18 6 6 18"/>'});
function renderKindEditor(){let el=$('#kindEditor');if(!el){el=document.createElement('div');el.id='kindEditor';$('#editTitle').after(el)}el.innerHTML=`<label>${t('Тип звички')}</label><div class="kind-choices">${[['build','Формувати звичку','Створюй корисну рутину','sprout'],['break','Позбутися звички','Відходь від небажаної рутини','avoid']].map(([v,n,d,i])=>`<button type="button" data-kind-pick="${v}" class="kind-choice ${v}" aria-pressed="${editorKind===v}" ${editing?'disabled':''}>${icon(i)}<b>${t(n)}</b><small>${t(d)}</small></button>`).join('')}</div>${editing?`<p class="hint">${t('Тип існуючої звички не змінюється, щоб зберегти історію.')}</p>`:''}${editorKind==='break'?`<p class="hint">${t('Щодня, з відміткою результату.')}</p>`:''}`;const br=editorKind==='break';if(br){$('#trackingType').value='check';$('#goalPeriod').value='day';for(const input of document.querySelectorAll('[name=weekday]'))input.checked=true}updateCounterEditor();if($('#options89 p'))$('#options89 p').hidden=br;for(const id of ['trackingType','goalPeriod']){$('#'+id).hidden=br;document.querySelector(`label[for=${id}]`).hidden=br}for(const id of ['scheduleDays','scheduleLabel','scheduleHint'])$('#'+id).hidden=br||$('#goalPeriod').value!=='day';}
function dayCount(n){return n+' '+(prefs.lang==='en'?(n===1?'day':'days'):n%100>=11&&n%100<=14?'днів':n%10===1?'день':n%10>=2&&n%10<=4?'дні':'днів')}
function breakCard(h,k){const v=breakStatus(h,k),locked=k>today()||!planned(h,k)||neutral(h,k),st={current:streak(h)};return `<div class="card break-card" data-habit-card="${esc(h.id)}"${colorStyle(h)}><div class="break-header"><span class="symbol habit-color">${sym(h)}</span><div class="name"><b>${esc(h.name)}</b><small>${t('Позбутися звички')}</small>${prefs.showDescriptions&&h.goal?`<small>${esc(h.goal)}</small>`:''}</div><button class="habit-menu" data-menu="${esc(h.id)}" aria-label="${t('Дії')}">${icon('more')}</button></div>${prefs.showStreaks?`<div class="break-streak">${icon('flame')} <b>${dayCount(st.current)}</b><small>${t('Поточна серія')}</small><button data-insights="${esc(h.id)}">${t('Деталі звички')} ›</button></div>`:`<button class="break-details" data-insights="${esc(h.id)}">${t('Деталі звички')} ›</button>`}${locked?`<small class="muted">${t(neutral(h,k)?(paused(h,k)?'Призупинено':'Пропущено з причиною'):'Без запису')}</small>`:`<div class="break-result" aria-live="polite">${t(v==='success'?'День зараховано':v==='setback'?'Невдалий день записано':'Як пройшов день?')}</div><div class="break-buttons"><button class="break-success" data-break-action="success" data-habit="${esc(h.id)}" aria-pressed="${v==='success'}">${icon('tick')}${t('Ціль досягнуто')}</button><button class="break-setback" data-break-action="setback" data-habit="${esc(h.id)}" aria-pressed="${v==='setback'}">${icon('cross')}${t('Невдалий день')}</button></div>${v!=='none'?`<button class="break-clear" data-break-action="clear" data-habit="${esc(h.id)}">${t('Очистити запис дня')}</button>`:''}`}</div>`}
function breakInsights(h){const days=dateRange(dateKey(shift(new Date(),-29)),today()),v=totals(days,[h]),st=series(h);return `<div class="card break-insights"${colorStyle(h)}><div class="break-header"><span class="symbol habit-color">${sym(h)}</span><div class="name"><b>${esc(h.name)}</b><small>${t('Позбутися звички')}</small></div></div><div class="metrics">${metric('Поточна серія',dayCount(st.current))}${metric('Найдовша серія',dayCount(st.best))}${metric('Успішні дні',v.n)}${metric('Невдалі дні',v.total-v.n)}${metric('Відсоток успіху',v.total?v.p+'%':'—')}${metric('Записані дні',v.total)}</div><h3>${t('Останні 30 днів')}</h3><div class="break-history">${days.map(k=>{const v=breakStatus(h,k),label=t(v==='success'?'Успіх':v==='setback'?'Невдалий день':'Без запису');return `<button class="break-day ${v}" data-showday="${k}" title="${k} · ${label}" aria-label="${k} · ${label}">${parseDate(k).getDate()}</button>`}).join('')}</div><div class="break-legend"><span class="success">${t('Успіх')}</span><span class="setback">${t('Невдалий день')}</span><span class="none">${t('Без запису')}</span></div><p class="hint">${t('Серії рахуються за підтвердженими днями. Дні без запису не зараховуються.')}</p></div>`}

Object.assign(dict,{"Стиль інтерфейсу": "Interface style", "Мінімальний": "Minimal", "Деталізований": "Detailed", "Фон застосунку": "Background", "Фон не змінює акцентний колір. Святкова тема має пріоритет.": "Background is independent of accent color. Christmas Edition takes priority.", "Ефекти завершення": "Celebration effects", "Анімація виконання звички": "Habit completion animation", "Святкування завершення дня": "Daily fireworks", "Легкий": "Light", "Повний": "Full", "Повідомлення про завершення дня": "Daily completion message", "Переглянути феєрверк": "Preview fireworks", "Переглянути виконання": "Preview habit completion", "Ефекти не запускаються повторно в той самий день.": "The daily celebration plays only once per day.", "Усі денні цілі виконано!": "All daily goals completed!", "Нові стилі, фони та ефекти завершення звичок.": "New styles, backgrounds and habit completion effects.", "Стиль не змінює звички або статистику.": "Style does not change your habits or statistics.", "Під час системного зменшення руху частинки не показуються.": "Particles are disabled when Reduce Motion is active.", "Класичний": "Classic", "Океанське скло": "Ocean Glass", "Опівніч": "Midnight", "Полярне сяйво": "Aurora", "Захід сонця": "Sunset", "Графіт": "Graphite", "Ліс": "Forest", "Троянда": "Rose", "Небо": "Sky", "Лід": "Ice", "Глибокий синій": "Deep Blue", "Лаванда": "Lavender", "М’який неон": "Soft Neon", "Теплий беж": "Warm Beige", "М’ятне скло": "Mint Glass", "Рубін": "Ruby", "Шовкові хвилі": "Silk Waves", "Зоряна ніч": "Starry Night", "Піщані дюни": "Dunes", "Слива": "Plum"});
const backgroundPresets=[{"id": "classic", "label": "Класичний", "darkA": "#111113", "darkB": "#111113", "lightA": "#f2f2f7", "lightB": "#f2f2f7", "pattern": "solid"}, {"id": "ocean", "label": "Океанське скло", "darkA": "#30556f", "darkB": "#141c2b", "lightA": "#b5deef", "lightB": "#f2f7fb", "pattern": "mesh"}, {"id": "midnight", "label": "Опівніч", "darkA": "#44477b", "darkB": "#141323", "lightA": "#c9cbf5", "lightB": "#f6f4fc", "pattern": "mesh"}, {"id": "aurora", "label": "Полярне сяйво", "darkA": "#225f51", "darkB": "#35264f", "lightA": "#a7ead9", "lightB": "#e8d8f8", "pattern": "mesh"}, {"id": "sunset", "label": "Захід сонця", "darkA": "#824253", "darkB": "#302039", "lightA": "#ffd2b2", "lightB": "#f2d7ee", "pattern": "mesh"}, {"id": "graphite", "label": "Графіт", "darkA": "#45464e", "darkB": "#191a1f", "lightA": "#d3d4dc", "lightB": "#f0f0f4", "pattern": "mesh"}, {"id": "forest", "label": "Ліс", "darkA": "#326246", "darkB": "#15281f", "lightA": "#c4e4c5", "lightB": "#f0f7e9", "pattern": "mesh"}, {"id": "rose", "label": "Троянда", "darkA": "#873958", "darkB": "#302033", "lightA": "#f7bbd0", "lightB": "#fff0f5", "pattern": "mesh"}, {"id": "sky", "label": "Небо", "darkA": "#3067a6", "darkB": "#1e304c", "lightA": "#b6dfff", "lightB": "#eff7ff", "pattern": "mesh"}, {"id": "ice", "label": "Лід", "darkA": "#3d697d", "darkB": "#1d333f", "lightA": "#c0e9ef", "lightB": "#f4fcff", "pattern": "mesh"}, {"id": "deepblue", "label": "Глибокий синій", "darkA": "#2444a0", "darkB": "#111c3d", "lightA": "#b9c9ff", "lightB": "#e7edff", "pattern": "mesh"}, {"id": "lavender", "label": "Лаванда", "darkA": "#674e94", "darkB": "#2c233f", "lightA": "#d9c4ff", "lightB": "#f7efff", "pattern": "mesh"}, {"id": "neon", "label": "М’який неон", "darkA": "#345b6f", "darkB": "#542d70", "lightA": "#a5f2ef", "lightB": "#f0caff", "pattern": "mesh"}, {"id": "beige", "label": "Теплий беж", "darkA": "#765d43", "darkB": "#332820", "lightA": "#efdbc0", "lightB": "#fff7ec", "pattern": "mesh"}, {"id": "mint", "label": "М’ятне скло", "darkA": "#277d68", "darkB": "#173d39", "lightA": "#9eead3", "lightB": "#eafff4", "pattern": "mesh"}, {"id": "ruby", "label": "Рубін", "darkA": "#833840", "darkB": "#31191e", "lightA": "#ffc0bb", "lightB": "#fff0e9", "pattern": "mesh"}, {"id": "waves", "label": "Шовкові хвилі", "darkA": "#54698b", "darkB": "#23243b", "lightA": "#c3d8f7", "lightB": "#f8edff", "pattern": "waves"}, {"id": "stars", "label": "Зоряна ніч", "darkA": "#253d72", "darkB": "#101522", "lightA": "#b8d3fa", "lightB": "#f3f8ff", "pattern": "stars"}, {"id": "dunes", "label": "Піщані дюни", "darkA": "#836a48", "darkB": "#3a2925", "lightA": "#efcf9d", "lightB": "#fff3dd", "pattern": "waves"}, {"id": "plum", "label": "Слива", "darkA": "#673b76", "darkB": "#2e1e37", "lightA": "#e6c3ec", "lightB": "#faedf9", "pattern": "mesh"}];
/* Motion & Delight: local preferences, shared design tokens and non-blocking effects. */
function applyDelight(){const root=document.documentElement,p=backgroundPresets.find(x=>x.id===prefs.background)||backgroundPresets[0],dark=root.dataset.resolvedTheme==='dark';root.dataset.interfaceStyle=prefs.interfaceStyle;root.dataset.background=p.id;root.dataset.backgroundPattern=p.pattern;root.style.setProperty('--wall-a',dark?p.darkA:p.lightA);root.style.setProperty('--wall-b',dark?p.darkB:p.lightB);if(prefs.dailyCelebration==='off'||prefs.motion==='reduced')stopCelebration()}
function delightMotion(){return `<h2>${t('Ефекти завершення')}</h2><div class="card pref-group toggle-group">${prefToggle('completionEffect','Анімація виконання звички')}${prefSelect('dailyCelebration','Святкування завершення дня',[['off','Вимкнено'],['light','Легкий'],['full','Повний']])}${prefToggle('celebrationMessage','Повідомлення про завершення дня')}<button class="settings-action" data-preview-completion="1" ${!prefs.completionEffect||!motionAllowed()?'disabled':''}><span class="demoCheck85">${icon('check')}</span>${t('Переглянути виконання')}</button><button class="settings-action" data-preview-celebration="1" ${(prefs.dailyCelebration==='off'||!motionAllowed())&&!prefs.celebrationMessage?'disabled':''}>${t('Переглянути феєрверк')}</button><p class="hint">${t('Ефекти не запускаються повторно в той самий день.')} ${t('Під час системного зменшення руху частинки не показуються.')}</p></div>`}
const motionQuery=matchMedia('(prefers-reduced-motion: reduce)');function motionAllowed(){return document.documentElement.dataset.speed86!=='eco'&&prefs.motion!=='reduced'&&!motionQuery.matches&&document.visibilityState!=='hidden'}
let celebrationFrame=0,celebrationCanvas=null,celebrationToast=null,celebrationTimer=0;
const fireColors=['#ff496b','#ffb53c','#ffe577','#38eaa1','#42dfff','#79a2ff','#d192ff','#ff8cce','#ffffff'];
function stopCelebration(){if(celebrationFrame)cancelAnimationFrame(celebrationFrame);celebrationFrame=0;celebrationCanvas?.remove();celebrationCanvas=null;clearTimeout(celebrationTimer);celebrationToast?.remove();celebrationToast=null}
function showCelebrationMessage(){if(!prefs.celebrationMessage)return;celebrationToast?.remove();clearTimeout(celebrationTimer);const el=document.createElement('div');el.className='delight-toast';el.setAttribute('role','status');el.innerHTML=`<span aria-hidden="true">✓</span> ${t('Усі денні цілі виконано!')}`;document.body.append(el);celebrationToast=el;celebrationTimer=setTimeout(()=>{el.remove();if(celebrationToast===el)celebrationToast=null},1150)}
function particleEffect({mode='full'}={}){if(!motionAllowed())return; if(celebrationFrame)cancelAnimationFrame(celebrationFrame);celebrationCanvas?.remove();const canvas=document.createElement('canvas');canvas.className='delight-canvas';canvas.setAttribute('aria-hidden','true');document.body.append(canvas);celebrationCanvas=canvas;const ctx=canvas.getContext('2d');if(!ctx){canvas.remove();return}const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(2,devicePixelRatio||1);canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);const rand=(a,b)=>a+Math.random()*(b-a),pick=a=>a[Math.floor(Math.random()*a.length)];const particles=[],bursts=[];const full=mode==='full',num=full?13:5,scale=Math.max(.78,Math.min(1.65,Math.min(w,h)/390));for(let i=0;i<num;i++){bursts.push({at:(i<3?i*.07:.24+(i-3)*(full?.125:.25)),x:rand(.07,.93)*w,y:rand(.09,.85)*h})}function burst(b){const c=pick(fireColors),c2=pick(fireColors),count=full?88:45;const phase=rand(0,Math.PI*2);for(let i=0;i<count;i++){const a=rand(0,Math.PI*2),v=(rand(120,390))*scale,life=rand(.65,1.65);particles.push({x:b.x,y:b.y,vx:Math.cos(a+phase)*v,vy:Math.sin(a+phase)*v,age:0,life,size:rand(1.1,3.2),color:i%7===0?'#fff':i%3===0?c2:c,trail:rand(.035,.09)})}}const started=performance.now();let last=started;const duration=full?3.05:2.35;function frame(now){if(!motionAllowed()||canvas!==celebrationCanvas){if(canvas===celebrationCanvas)stopCelebration();return}const elapsed=(now-started)/1000,dt=Math.max(0,Math.min(.045,(now-last)/1000));last=now;ctx.clearRect(0,0,w,h);while(bursts.length&&bursts[0].at<=elapsed)burst(bursts.shift());for(let i=particles.length-1;i>=0;i--){const p=particles[i];p.age+=dt;if(p.age>=p.life){particles.splice(i,1);continue}p.vx*=Math.exp(-1.45*dt);p.vy=p.vy*Math.exp(-1.3*dt)+(115)*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;ctx.globalAlpha=Math.pow(1-p.age/p.life,.7);ctx.strokeStyle=p.color;ctx.lineWidth=p.size;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(p.x-p.vx*p.trail,p.y-p.vy*p.trail);ctx.lineTo(p.x,p.y);ctx.stroke();ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x,p.y,p.size*.68,0,Math.PI*2);ctx.fill()}ctx.globalAlpha=1;if(elapsed<duration&&(bursts.length||particles.length))celebrationFrame=requestAnimationFrame(frame);else{canvas.remove();if(celebrationCanvas===canvas)celebrationCanvas=null;celebrationFrame=0}}celebrationFrame=requestAnimationFrame(frame)}
function playDailyCelebration(preview=false){stopCelebration();showCelebrationMessage();if(prefs.dailyCelebration!=='off'&&motionAllowed())particleEffect({mode:prefs.dailyCelebration})}
function playSingleEffect(el){
 if(!el||!prefs.completionEffect||!motionAllowed())return
 const svg=el.querySelector('svg')
 if(!svg)return
 const path=svg.querySelector('path')
 if(path)path.animate([{strokeDasharray:'24',strokeDashoffset:24},{strokeDasharray:'24',strokeDashoffset:0}],{duration:340,easing:'ease-out'})
 svg.animate([{transform:'scale(.76)'},{transform:'scale(1.12)',offset:.62},{transform:'scale(1)'}],{duration:380,easing:'ease-out'})
 const circle=svg.querySelector('circle')
 if(circle)circle.animate([{strokeWidth:2},{strokeWidth:4,offset:.45},{strokeWidth:2}],{duration:380})
}
function completionDelta(before,id){if(tab!=='today'||dateKey(selected)!==today()||readFailed)return null;const k=today(),newState=state;const info=()=>{const h=state.habits.find(h=>h.id===id);return {done:!!h&&done(id,k),count:h?(flexible(h,k)?bucket(h,k).n:amount(h,k)):0,daily:dailyDisplay(k,eligible(k))}};let prior;try{state=JSON.parse(before);prior=info()}catch{return null}finally{state=newState}const after=info();return {id,k,prior,after}}
function showCompletionDelta(effect){const {id,k,prior,after}=effect,card=[...document.querySelectorAll('[data-habit-card]')].find(x=>x.dataset.habitCard===id);if(prior.done&&!after.done)stopCelebration();const achieved=!prior.done&&after.done;const dayComplete=achieved&&after.daily.total>0&&after.daily.n===after.daily.total&&prior.daily.n<prior.daily.total;if(dayComplete&&prefs.lastCelebratedDay!==k){prefs.lastCelebratedDay=k;try{localStorage.setItem(profileStorageKey('habit-tracker-prefs'),JSON.stringify(prefs))}catch{}if(prefs.dailyCelebration!=='off'||prefs.celebrationMessage){if(motionAllowed()&&prefs.dailyCelebration!=='off')document.querySelector('.daily-progress-card .ring')?.classList.add('day82');playDailyCelebration();return}}if(achieved)playSingleEffect(card?.querySelector('.mark,.count-status,.break-success')||card)}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')stopCelebration()});window.addEventListener('resize',stopCelebration);motionQuery.addEventListener?.('change',()=>{if(motionQuery.matches)stopCelebration()});


/* v0.7.1 — Theme System. Only presentation preferences are modified. */
Object.assign(dict,{
 'Пакети тем':'Theme packs','Картки, іконки та навігація':'Cards, icons and navigation','32 вбудовані фони':'32 built-in backgrounds','Палітри та власний колір':'Presets and custom color','Оформлення екрана':'Display','Колірний режим':'Color mode','Чистий чорний фон':'Pure black background','Дизайн':'Design','Перегляд поточного оформлення':'Preview current appearance','Перегляд вибраної теми':'Preview selected theme','Перегляд фону':'Preview background','Перегляд акценту':'Preview accent color','Вибери пакет оформлення':'Choose a complete interface style.','Оригінальний дизайн':'Original design','Прозорі шари':'Translucent layers','Виразні матеріали':'Expressive surfaces','М’які тіні':'Soft shadows','Стриманий контраст':'Refined contrast','Класична палітра':'Classic','Яскрава палітра':'Vivid','Пастельна палітра':'Pastel','Палітра кольорів':'Color palette','Власний колір':'Custom color','Обери будь-який відтінок або введи HEX.':'Choose any shade or enter a HEX code.','Використати власний колір':'Use custom color','Введи HEX у форматі #RRGGBB.':'Enter HEX in the format #RRGGBB.','Скинути оформлення':'Reset Appearance','Скинути лише оформлення до стандартних параметрів? Звички, історія та інші налаштування залишаться.':'Restore default appearance only? Habits, history and other settings will be kept.','Звички та історія не змінюються.':'Habits and history are not affected.','П’ять тем, три палітри, власний колір і компактне оформлення.':'Five themes, three palettes, custom accent and compact Appearance.','Теми, фони та акценти можна комбінувати.':'Themes, backgrounds and accents can be combined.','Вибір теми не змінює форму елементів.':'Themes preserve the original rounded shapes.','Перегляд':'Preview','Класична тема':'Classic','Скляна тема':'Liquid Glass','Матеріальна тема':'Material','М’яка тема':'Soft','Монохромна Pro':'Monochrome Pro','Іконка домашнього екрана':'Home screen icon','Поточна іконка залишається встановленою.':'The installed home screen icon stays unchanged.','Вибір кольору':'Color picker','Палітра змінює стандартні акценти, але не власний HEX.':'The palette changes preset accents, not your custom HEX.'});
Object.assign(paths,{wallpaper:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="m3 17 6-6 4 4 3-3 5 5"/><circle cx="16" cy="8" r="1.5"/>',appshape:'<rect x="3" y="3" width="18" height="18" rx="5"/><path d="m7 12 3 3 7-7"/>'});
const themePacks=[{id:'classic',label:'Класична тема',desc:'Оригінальний дизайн',dark:'#252528',light:'#ffffff',tone:'#8a8a93'},{id:'material',label:'Матеріальна тема',desc:'Виразні матеріали',dark:'#383347',light:'#ebe5f4',tone:'#9984c7'},{id:'soft',label:'М’яка тема',desc:'М’які тіні',dark:'#393139',light:'#fbf0f6',tone:'#d6abc6'},{id:'mono',label:'Монохромна Pro',desc:'Стриманий контраст',dark:'#1b1b1d',light:'#fafafa',tone:'#aaaaaa'}];
const appearanceSections=[['appearance-themes','Пакети тем'],['appearance-background','Фон застосунку'],['appearance-accent','Акцентний колір'],['history','Історія версій']];
const vividColors={red:'#ff354f',orange:'#ff840a',yellow:'#ffcf00',green:'#21d864',cyan:'#00c9ed',blue:'#367cff',purple:'#a95bff'};
const pastelColors={red:'#f2a0ac',orange:'#f5bb88',yellow:'#f2df98',green:'#9bd8ae',cyan:'#93d7e4',blue:'#a5bdf5',purple:'#cbb0ec'};
function luminance(hex){const v=hex.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return v[0]*.2126+v[1]*.7152+v[2]*.0722}
function contrastInk(c){return luminance(c)>.179?'#000000':'#ffffff'}
function mixHex(a,b,k){return '#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-k)+parseInt(b.slice(i,i+2),16)*k).toString(16).padStart(2,'0')).join('')}
function readableAccent(c,dark){const bg=dark?'#393939':'#ffffff',base=luminance(bg);let result=c;for(let i=0;i<=20;i++){result=mixHex(c,dark?'#ffffff':'#000000',i/20);const l=luminance(result);if((Math.max(l,base)+.05)/(Math.min(l,base)+.05)>=4.5)return result}return dark?'#ffffff':'#000000'}
function presetAccent(id,dark){const set=sets84.find(x=>x[0]===prefs.paletteStyle);if(set&&id!=='white'){const i=['red','orange','yellow','green','cyan','blue','purple'].indexOf(id);if(i>=0)return dark?set[3][i]:mixHex(set[3][i],'#111827',.38)}if(id==='white')return dark?'#ffffff':'#45454c';return (prefs.paletteStyle==='vivid'?vividColors[id]:prefs.paletteStyle==='pastel'?pastelColors[id]:null)||palette[id][dark?2:1]}
function rainbowAccent(dark=true){return `conic-gradient(${['red','orange','yellow','green','cyan','blue','purple','red'].map(k=>presetAccent(k,dark)).join(',')})`}
function applyThemePack(dark){const root=document.documentElement;root.dataset.themePack=prefs.themePack;root.dataset.paletteStyle=prefs.paletteStyle;for(const k of ['red','yellow','green','cyan','blue','purple'])root.style.setProperty('--multi-'+k,presetAccent(k,dark));applyTabAccent(dark);glassTint86()}
function applyTabAccent(dark=document.documentElement.dataset.resolvedTheme==='dark'){const r=document.documentElement,active=r.dataset.activeTab||'today';const c=prefs.carbon86?'#e2e5e9':prefs.accent==='custom'?prefs.customAccent:prefs.accent==='multi'?(active==='stats'?(dark?'#e6e6ea':'#45454c'):presetAccent(active==='habits'?'green':active==='settings'?'cyan':'blue',dark)):presetAccent(prefs.accent,dark);r.style.setProperty('--accent',c);r.style.setProperty('--accent-ink',contrastInk(c));r.style.setProperty('--accent-readable',readableAccent(c,dark));r.style.setProperty('--accent-selected',c);for(const k of ['blue','green','cyan'])r.style.setProperty('--multi-readable-'+k,readableAccent(presetAccent(k,dark),dark))}
function appearanceSegments(key,values){return `<div class="appearance-segments" role="group">${values.map(([id,n])=>`<button type="button" data-${key}="${id}" aria-pressed="${prefs[key==='appearance-mode'?'theme':key==='appearance-detail'?'interfaceStyle':'paletteStyle']===id}">${t(n)}</button>`).join('')}</div>`}
function appearanceRow(id,ic,title,desc,value,color,extra=''){return `<button type="button" class="settings-row appearance-row" ${extra||`data-settings-section="${id}"`}><span class="settings-icon" style="--section-color:${color}">${icon(ic)}</span><span class="settings-text"><b>${t(title)}</b><small>${t(desc)}</small></span><span class="appearance-value">${value}</span><span class="settings-chevron">${icon('chevron')}</span></button>`}
function backgroundGradient(p,dark){if(p.art)return art86(p,dark);const a=dark?p.darkA:p.lightA,b=dark?p.darkB:p.lightB;let g=`radial-gradient(ellipse at 98% 3%,${a},transparent 72%),radial-gradient(ellipse at 0% 97%,${a}88,transparent 73%),linear-gradient(${b},${b})`;if(p.pattern==='waves')g=`radial-gradient(ellipse at 90% 0%,${a},transparent 72%),repeating-linear-gradient(155deg,transparent 0 12%,${a}40 13%,transparent 27%),linear-gradient(145deg,${b},${a}aa)`;if(p.pattern==='stars')g=`radial-gradient(circle at 4px 5px,#ffffff88 .65px,transparent 1px) 0 0/13px 17px,radial-gradient(ellipse at 60% 0%,${a},${b} 80%)`;return g}
function appearancePreviewButton(label){return `<button class="card appearance-preview-button" data-preview-appearance="1">${t(label)} ${icon('chevron')}</button>`}
function appearanceHome(){const p=backgroundPresets.find(x=>x.id===prefs.background)||backgroundPresets[0],pack=themePacks.find(x=>x.id===prefs.themePack)||themePacks[0],dark=document.documentElement.dataset.resolvedTheme==='dark',swatch=prefs.accent==='multi'?rainbowAccent():prefs.accent==='custom'?prefs.customAccent:presetAccent(prefs.accent,true);return `<h2 class="appearance-heading">${t('Дизайн')}</h2><div class="settings-group card">${appearanceRow('appearance-themes','layout','Пакети тем','Картки, іконки та навігація',t(pack.label),'#803cf5')}${appearanceRow('appearance-background','wallpaper','Фон застосунку','32 вбудовані фони',`<span class="appearance-bg-chip" style="background:${backgroundGradient(p,dark)}"></span>`,'#278ad9')}${appearanceRow('appearance-accent','palette','Акцентний колір','Палітри та власний колір',`<span class="appearance-accent-chip" style="background:${swatch}"></span>`,'#d55391')}</div><h2 class="appearance-heading">${t('Оформлення екрана')}</h2><div class="card pref-group">${appearanceSegments('appearance-mode',[['system','Автоматична'],['light','Світла'],['dark','Темна']])}${prefSelect('visualStyle','Стиль фону',[['classic','Класичний'],['black','Абсолютно чорний (темна тема)']])}</div><h2 class="appearance-heading">${t('Стиль інтерфейсу')}</h2><div class="card pref-group">${appearanceSegments('appearance-detail',[['minimal','Мінімальний'],['detailed','Деталізований']])}</div><h2 class="appearance-heading">${t('Іконка застосунку')}</h2><div class="settings-group card">${appearanceRow('','appshape','Іконка застосунку','Іконка домашнього екрана',t(iconTitle(prefs.appIcon)),'#707782','data-app-icons="1"')}</div>${appearancePreviewButton('Перегляд поточного оформлення')}<p class="hint">${t('Теми, фони та акценти можна комбінувати.')}</p><h2 class="appearance-heading">${t('Скидання')}</h2><div class="settings-group card"><button class="settings-row appearance-reset danger" data-reset-appearance="1"><span class="settings-text"><b>${t('Скинути оформлення')}</b></span>${icon('chevron')}</button></div><p class="hint">${t('Звички та історія не змінюються.')}</p>`}
// Palettes supply surface, trim and a secondary color for each material.
const packs86=[
 ['lagoon','Лагуна','Lagoon','#123533','#e1faf5','#3acbb7','#2480b0','silk'],
 ['amber','Бурштин','Amber','#382619','#fff1d8','#ffb64e','#ef7253','sun'],
 ['iris','Ірис','Iris','#302450','#f3edff','#b698ff','#ff80bc','halo'],
 ['ink','Креслення','Blueprint','#122746','#e5f1ff','#65b8ff','#4986ed','grid'],
 ['matcha','Матча','Matcha','#243421','#eef6dc','#abd56f','#40895d','leaf'],
 ['candy','Зефір','Marshmallow','#412739','#fff0f6','#ff97bd','#cc89ea','silk'],
 ['copper','Мідь','Copper','#332524','#fff0e9','#ee906b','#b76249','grain'],
 ['orbit','Орбіта','Orbit','#191934','#eaeaff','#818fff','#61dcf4','orbit']
]
const walls86=[
 ['alpine','Альпи','Alpine','#718dc0','#111e37','#ffbb9f','peak'],
 ['tidal','Приплив','Tide','#20bcb6','#072b49','#95e7dc','sea'],
 ['petal','Пелюстки','Petals','#d06b99','#3d1e46','#ffcca2','bloom'],
 ['sol','Золота година','Golden hour','#e78b49','#421e30','#ffdf90','sun'],
 ['reef','Риф','Reef','#2587c9','#132658','#70f8bc','silk'],
 ['pine','Туманні гори','Misty hills','#6cad91','#092c2c','#dbedc1','hill'],
 ['eclipse','Затемнення','Eclipse','#7665d9','#110f26','#ffa5ce','moon'],
 ['breeze','Бриз','Breeze','#5797dc','#133162','#e3bff9','cloud'],
 ['berry','Ожина','Blackberry','#9050aa','#271333','#ff7fa2','silk'],
 ['terrace','Теракота','Terracotta','#cf7257','#48252a','#ffd699','hill'],
 ['polar','Полярна ніч','Polar night','#297f89','#101d38','#91f9d1','sky'],
 ['sand','Шовковий пісок','Silk sand','#bf9765','#412c25','#fdead0','sea']
]
for(const [id,label,en,dark,light,tone,second,style] of packs86){
 dict[label]=en;themePacks.push({id,label,dark,light,tone,second,style})
}
for(const [id,label,en,darkA,darkB,glow,art] of walls86){
 dict[label]=en;backgroundPresets.push({id,label,darkA,darkB,glow,art,pattern:'studio',lightA:mixHex(darkA,'#ffffff',.34),lightB:mixHex(darkB,'#ffffff',.72)})
}
function art86(p,dark){
 const a=dark?p.darkA:p.lightA,b=dark?p.darkB:p.lightB,c=p.glow
 const base='linear-gradient(145deg,'+a+','+b+')'
 const shapes={
 peak:'linear-gradient(145deg,transparent 56%,'+b+' 56.2%),linear-gradient(219deg,transparent 59%,'+b+'bb 59.2%),linear-gradient(32deg,transparent 47%,'+a+' 47.2% 53%,transparent 53.2%)',
 sea:'radial-gradient(ellipse 95% 89% at 88% 133%,'+b+' 60%,transparent 61%),radial-gradient(ellipse 96% 88% at 10% 110%,'+b+' 50%,'+a+' 69%,'+c+'99 70%,transparent 72%)',
 bloom:'radial-gradient(ellipse 75% 90% at 0 0,'+c+',transparent 95%),radial-gradient(ellipse 90% 55% at 90% 90%,'+a+' 35%,transparent 90%)',
 sun:'radial-gradient(ellipse 120% 60% at 10% 114%,'+b+' 74%,transparent 75%),radial-gradient(circle at 70% 45%,'+c+' 12%,transparent 12.3%),linear-gradient(178deg,'+b+','+a+' 55%,'+c+')',
 silk:'repeating-radial-gradient(ellipse 120% 155% at 115% -40%,'+a+' 0%,'+b+' 23%,'+c+'88 28%,'+a+' 30%)',
 hill:'radial-gradient(ellipse 99% 61% at 80% 108%,'+b+' 75%,transparent 76%),radial-gradient(ellipse 100% 68% at 0 100%,'+a+' 80%,transparent 81%),radial-gradient(ellipse 90% 74% at 98% 100%,'+b+'77 88%,transparent 89%)',
 moon:'radial-gradient(circle at 63% 40%,'+b+' 19%,'+c+' 19.5%,'+a+' 21%,transparent 39%)',
 cloud:'radial-gradient(ellipse at 30% 65%,'+c+',transparent 52%),radial-gradient(ellipse at 90% 10%,#fff9,transparent 60%)',
 sky:'radial-gradient(circle,#fff7 1px,transparent 1.2px) 0 0/33px 37px,linear-gradient(116deg,transparent 28%,'+c+'88 45%,'+a+' 53%,transparent 75%)'
 }
 return (dark?'linear-gradient(#09091248,#09091266),':'')+shapes[p.art]+', '+base
}
function finish86(x){
 const a=x.tone+'39',b=(x.second||x.tone)+'20'
 return ({
 grid:'linear-gradient('+b+' 1px,transparent 1px) 0 0/22px 22px,linear-gradient(90deg,'+b+' 1px,transparent 1px) 0 0/22px 22px',
 halo:'radial-gradient(ellipse at 90% 110%,'+a+',transparent 70%),radial-gradient(ellipse at left top,'+b+',transparent 65%)',
 orbit:'repeating-radial-gradient(circle at 95% 120%,transparent 0 18px,'+b+' 19px,transparent 20px 29px)',
 sun:'radial-gradient(circle at 95% 10%,'+a+',transparent 37%)',
 grain:'repeating-linear-gradient(120deg,transparent 0 4px,'+b+' 5px,transparent 6px)',
 leaf:'radial-gradient(ellipse 48% 170% at 110% 115%,'+a+' 64%,transparent 65%)',
 silk:'linear-gradient(125deg,'+a+',transparent 42%,'+b+')'
 })[x.style]||'linear-gradient(transparent,transparent)'
}
let sampled86='',photoTint86=''
function glassTint86(){
 const root=document.documentElement,dark=root.dataset.resolvedTheme==='dark'
 const x=themePacks.find(i=>i.id===prefs.themePack)||themePacks[0],p=backgroundPresets.find(i=>i.id===prefs.background)||backgroundPresets[0]
 const photo=prefs.liquid86&&prefs.adapt86&&!prefs.holiday?prefs.wall84:''
 if(sampled86!==photo){
  sampled86=photo;photoTint86=''
  if(photo){
   const img=new Image()
   img.onload=()=>{
    if(sampled86!==photo)return
    try{
     const canvas=document.createElement('canvas');canvas.width=canvas.height=12
     const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0,12,12)
     const px=ctx.getImageData(0,0,12,12).data,sum=[0,0,0];let weight=0
     for(let j=0;j<px.length;j+=4){
      const rgb=[px[j],px[j+1],px[j+2]],w=1+Math.max(...rgb)-Math.min(...rgb)
      rgb.forEach((v,i)=>sum[i]+=v*w);weight+=w
     }
     photoTint86='#'+sum.map(v=>Math.round(v/weight).toString(16).padStart(2,'0')).join('')
     glassTint86()
    }catch{}
   }
   img.src=photo
  }
 }
 const source=prefs.holiday?({evergreen:'#478c68',midnight:'#697dc4',village:'#ab6651'}[prefs.winterBackground]||x.tone):photoTint86||(photo||p.id==='classic'?x.tone:p.darkA)
 const tint=mixHex(dark?'#161616':'#ffffff',source,dark ? .31 : .21)
 root.style.setProperty('--studio-tint',tint.slice(1).match(/../g).map(v=>parseInt(v,16)).join(' '))
 root.toggleAttribute('data-adapt86',prefs.liquid86&&prefs.adapt86)
 root.toggleAttribute('data-pack86',!!x.style&&!prefs.carbon86)
 root.style.setProperty('--studio-tone',x.tone)
 root.style.setProperty('--studio-surface',dark?x.dark:x.light)
 root.style.setProperty('--studio-finish',finish86(x))
 root.style.setProperty('--studio-wall',p.art?art86(p,dark):'none')
}
let devicePreview86='auto'
function gallery86(theme){
 const dark=document.documentElement.dataset.resolvedTheme==='dark'
 const x=themePacks.find(i=>i.id===prefs.themePack)||themePacks[0],p=backgroundPresets.find(i=>i.id===prefs.background)||backgroundPresets[0]
 const L=(en,uk)=>prefs.lang==='uk'?uk:en
 const sample=(name,emoji,done)=>`<span class="line86"><i>${emoji}</i>${name}<b>${done?'✓':'○'}</b></span>`
 const options=theme?themePacks:[...backgroundPresets.filter(z=>z.art),...backgroundPresets.filter(z=>!z.art)]
 const view=devicePreview86==='auto'?(matchMedia('(min-width: 900px)').matches?'wide':'phone'):devicePreview86
 const surface=dark?x.dark:x.light
 return `<div class="gallery86">
 <div class="stage86">
 <div class="opts84" role="group" aria-label="${L('Preview','Перегляд')}">${[['phone',L('Phone','Телефон')],['wide',L('Desktop','Комп’ютер')]].map(([id,n])=>`<button data-view86="${id}" aria-pressed="${view===id}">${n}</button>`).join('')}</div>
 <div class="scene86 ${view} ${theme?'plain86':'actual86'}" style="--scene86:${backgroundGradient(p,dark)};--face86:${surface};--trim86:${x.tone};--pattern86:${finish86(x)}" aria-hidden="true">
 <div class="rail86">✓ <span>▥</span><span>☷</span><span>⚙</span></div>
 <div class="meter86"><b>75%</b><span>${L('Daily progress','Прогрес дня')}</span></div>
 <div class="list86"><strong>${L('Today','Сьогодні')}</strong>${sample(L('Reading','Читання'),'📖',true)}${sample(L('Water','Вода'),'💧',true)}${sample(L('Walk','Прогулянка'),'🌿',false)}</div>
 </div>
 <strong>${t(theme?x.label:p.label)}</strong>
 ${theme&&prefs.liquid86?'<small>'+L('Base theme shown without glass.','Показано базову тему без скла.')+'</small>':''}
 ${prefs.holiday||prefs.wall84?'<small>'+L('Preview uses the built-in background.','Перегляд із вбудованим фоном.')+'</small>':''}
 ${appearancePreviewButton(theme?'Перегляд вибраної теми':'Перегляд фону')}
 </div>
 <div class="tiles86 ${theme?'packs86':''}">${options.map(o=>{
 const selected=theme?o.id===x.id:o.id===p.id&&!prefs.wall84
 const bg=theme?finish86(o)+','+(dark?o.dark:o.light):backgroundGradient(o,dark)
 return `<button type="button" data-${theme?'theme-pack':'background-pick'}="${o.id}" aria-pressed="${selected}" style="--tile-tone:${o.tone||'var(--accent)'}"><span class="tile86" style="background:${bg}" aria-hidden="true">${theme?'<i></i><b>Aa</b><em></em>':''}</span><span>${t(o.label)}</span></button>`
 }).join('')}</div></div>`
}
function themePackPage(){return gallery86(true)}
function backgroundPage(){return gallery86(false)}
function accentPage(){const ids=['white','red','orange','yellow','green','cyan','blue','purple','multi'];return `<h2 class="appearance-heading">${t('Палітра кольорів')}</h2><div class="card pref-group">${appearanceSegments('palette-style',[['classic','Класична палітра'],['vivid','Яскрава палітра'],['pastel','Пастельна палітра'],['coast','Узбережжя'],['orchid','Орхідея'],['harvest','Осінь']])}</div><div class="card palette accent-grid">${ids.map(id=>`<button class="swatch" data-accent="${id}" aria-pressed="${prefs.accent===id}"><i style="background:${id==='multi'?rainbowAccent():presetAccent(id,true)};color:${id==='multi'?'#111':contrastInk(presetAccent(id,true))}">${prefs.accent===id?'✓':''}</i>${t(id==='multi'?'Багатоколірний':palette[id][0])}</button>`).join('')}</div><p class="hint">${t('Палітра змінює стандартні акценти, але не власний HEX.')}</p><h2 class="appearance-heading">${t('Власний колір')}</h2><div class="card pref-group"><p class="hint">${t('Обери будь-який відтінок або введи HEX.')}</p><div class="custom-accent-row"><input id="customAccentPicker" type="color" value="${prefs.customAccent}" aria-label="${t('Вибір кольору')}"><input id="customAccentHex" type="text" inputmode="text" autocapitalize="characters" spellcheck="false" maxlength="7" value="${prefs.customAccent.toUpperCase()}" aria-label="HEX"></div><button class="custom-accent-preview" type="button" id="customAccentPreview" tabindex="-1" style="background:${prefs.customAccent};color:${contrastInk(prefs.customAccent)}">${t('Перегляд')} ✓</button><button class="primary settings-action" data-custom-accent-apply="1">${t('Використати власний колір')}${prefs.accent==='custom'?' ✓':''}</button></div>${appearancePreviewButton('Перегляд акценту')}`}
function updateCustomPreview(c){const el=$('#customAccentPreview');if(el){el.style.background=c;el.style.color=contrastInk(c)}}
function resetAppearance(){if(!confirm(t('Скинути лише оформлення до стандартних параметрів? Звички, історія та інші налаштування залишаться.')))return;const defaults=defaultPrefs();for(const k of ['wall84','dim84','card84','liquid86','adapt86','density','theme','visualStyle','themePack','interfaceStyle','background','accent','paletteStyle','customAccent','holiday','winterBackground','snow','winterDecor'])prefs[k]=defaults[k];savePrefs()}



// Personalization • v0.8.4
Object.assign(dict,{'Персоналізація':'Personalization','Стиль, картки й особливі видання':'Style, cards and special editions','Узбережжя':'Coast','Орхідея':'Orchid','Осінь':'Autumn','Дата вгорі':'Date in header','Фото біля назви':'Photo beside title'})
const personalRow84=['personal84','Персоналізація','Стиль, картки й особливі видання','palette','#7954dd']
const sets84=[
 ['coast','Coast','Узбережжя',['#ff726e','#ffad5b','#ffe287','#42db9c','#36d5ce','#419dff','#8682ff']],
 ['orchid','Orchid','Орхідея',['#fa5787','#ff97a4','#ffd8a3','#84dabc','#90c7ff','#9b91ff','#de85ff']],
 ['harvest','Autumn','Осінь',['#e95853','#ff914d','#f5be54','#b2c679','#74bdb0','#789cce','#c387aa']]
]
function avatarMarkup84(){return '<img class="photo84" alt="" src="'+prefs.avatar84+'">'}
function paint84(){
 const r=document.documentElement,b=document.body,h=document.querySelector('main>.header h1')
 r.dataset.card84=prefs.card84
 r.toggleAttribute('data-liquid86',prefs.liquid86===true&&!prefs.carbon86)
 r.toggleAttribute('data-nodate84',!prefs.date84)
 const wall=prefs.wall84&&!prefs.holiday&&!prefs.carbon86?prefs.wall84:''
 if(b._wall84!==wall){b._wall84=wall;b.style.setProperty('--photo84',wall?'url("'+wall+'")':'none')}
 b.classList.toggle('wall84',!!wall);b.style.setProperty('--dim84',prefs.dim84+'%')
 if(h){const old=h.querySelector('.photo84'),src=tab==='today'&&prefs.portrait84&&prefs.avatar84
 if(!src)old?.remove();else if(!old)h.insertAdjacentHTML('afterbegin',avatarMarkup84());else if(old.src!==src)old.src=src}
}
const choices84={
 density:[['compact','Compact','Щільно'],['normal','Normal','Звично'],['comfort','Roomy','Вільно']],
 card84:[['classic','Classic','Класика'],['line','Stripe','Смуга'],['wash','Tint','Тон'],['square','Sharp','Кути']],
 dim84:[[50,'Soft','Легко'],[70,'Medium','Помірно'],[85,'Strong','Сильно']]
}
let personalTab84='style'
const folds86=new Set()
document.addEventListener('toggle',e=>{
 const key=e.target.dataset?.fold86
 if(key&&e.target.isConnected) e.target.open?folds86.add(key):folds86.delete(key)
},true)
function photoControls84(k){return `<div class="actions84"><button type="button" data-pick84="${k}">${prefs[k]?ct('Replace','Замінити'):ct('Choose photo','Вибрати фото')}</button>${prefs[k]?`<button type="button" data-remove84="${k}">${ct('Remove','Видалити')}</button>`:''}</div>`}
function identity84(u){
 return `<div class="identity84"><span class="ht-profile-avatar">${activeCloudProfile===u.id&&prefs.avatar84?avatarMarkup84():esc(Array.from(u.display_name||u.username)[0].toUpperCase())}</span><div><b>${esc(u.display_name)}</b><small>@${esc(u.username)}</small></div></div>`
}
function localPhoto84(){
 return `<div class="card hero84"><div class="pic84">${prefs.avatar84?avatarMarkup84():icon('profile')}</div><div><b>${ct('Local profile','Локальний профіль')}</b><small>${ct('Photo on this device only','Фото лише на цьому пристрої')}</small></div>${photoControls84('avatar84')}</div>`
}
function personal84(){
 const L=(en,uk)=>prefs.lang==='uk'?uk:en
 const group=(label,body)=>`<section class="card group84"><h2>${label}</h2>${body}</section>`
 const opts=k=>`<div class="opts84">${choices84[k].map(([v,en,uk])=>`<button data-opt84="${k}" data-val84="${v}" aria-pressed="${prefs[k]===v}">${L(en,uk)}</button>`).join('')}</div>`
 const photo=photoControls84
 const pack=themePacks.find(x=>x.id===prefs.themePack)||themePacks[0],p=backgroundPresets.find(x=>x.id===prefs.background)||backgroundPresets[0],dark=document.documentElement.dataset.resolvedTheme==='dark'
 const nav=`<div class="opts84 nav84" role="group" aria-label="${t('Персоналізація')}">${[['style','Style','Стиль'],['screen','Cards & Today','Картки й день'],['winter','Editions','Видання']].map(([key,en,uk])=>`<button data-page84="${key}" aria-pressed="${personalTab84===key}">${L(en,uk)}</button>`).join('')}</div>`
 if(personalTab84==='winter')return nav+editions86()
 if(personalTab84==='screen')return nav+`<div class="personal84">
 ${group(L('Habit cards','Картки звичок'),`<div class="card habit sample84" style="--habit-color:${presetAccent('blue',true)}"><span>📖</span><div><b>${L('Reading','Читання')}</b>${prefs.showDescriptions?'<small>'+L('10 pages','10 сторінок')+'</small>':''}${prefs.showStreaks?'<small>'+L('Streak · 5','Серія · 5')+'</small>':''}</div><i>✓</i></div>${opts('card84')}<b>${L('Density','Щільність')}</b>${opts('density')}${prefToggle('showDescriptions','Показувати описи звичок')}${prefToggle('showStreaks','Показувати серії')}`)}
 ${group(L('Today','Сьогодні'),[['date84','Дата вгорі'],['portrait84','Фото біля назви'],['showProgress','Показувати прогрес дня'],['showCalendar','Показувати календар'],['hideCompleted','Приховувати виконані сьогодні']].filter(([k])=>k!=='portrait84'||prefs.avatar84).map(([k,n])=>prefToggle(k,n)).join('')+`<button data-preview-appearance="yes" class="primary">${L('View Today','Переглянути «Сьогодні»')}</button>`)}
 ${group(L('Computer','Комп’ютер'),prefSelect('desktopLayout','Макет на комп’ютері',[['auto','Автоматична'],['mobile','Мобільний']]))}
 </div>`
 const fold=(key,label,content)=>`<details class="fold86" data-fold86="${key}" ${folds86.has(key)?'open':''}><summary>${label}<span aria-hidden="true">${icon('chevron')}</span></summary><div class="inside86">${content}</div></details>`
 return nav+(prefs.carbon86||prefs.holiday?`<button class="editionHint86" data-page84="winter">${prefs.carbon86?'Carbon':'Christmas'} Edition · ${L('Manage edition','Керувати виданням')} ›</button>`:'')+`<div class="personal84 simple86">
 <section class="card group84">
 <div class="preview89"><h2>${L('Appearance','Вигляд')}</h2>${appearancePreviewButton('Перегляд поточного оформлення')}</div>
 ${appearanceSegments('appearance-mode',[['system','Автоматична'],['light','Світла'],['dark','Темна']])}
 <div class="settings-group">${appearanceRow('appearance-themes','layout','Пакети тем','Картки, іконки та навігація',t(pack.label),'#803cf5')}${appearanceRow('appearance-background','wallpaper','Фон застосунку',prefs.wall84?L('Custom photo','Власне фото'):t(p.label),`<span class="appearance-bg-chip" style="background:${backgroundGradient(p,dark)}"></span>`,'#278ad9')}</div>
 ${fold('photo',L('My wallpaper photo','Моє фото на фоні'),`${prefs.wall84?`<img class="wallPreview84" src="${prefs.wall84}" alt="">`:''}${photo('wall84')}<small>${prefs.holiday?L('Turn off Christmas Edition to see your photo.','Вимкни різдвяну тему, щоб побачити фото.'):L('Device only. Photos are included in JSON backups.','Фон лише на цьому пристрої. Фото входять до JSON-копії.')}</small>${prefs.wall84?'<b>'+L('Overlay','Затемнення / освітлення')+'</b>'+opts('dim84'):''}`)}
 </section>
 <div class="stack86">
  <section class="card glassModes86">
 <div><h2>Liquid Glass</h2><small>${!prefs.liquid86?L('Use the selected theme’s surfaces.','Картки й меню у стилі вибраної теми.'):prefs.adapt86?L('Tint follows the wallpaper, photo or theme.','Відтінок підлаштовується під фон, фото або тему.'):L('Clear glass with white highlights.','Прозоре скло з білими відблисками.')}</small></div>
 <div class="opts84" role="group" aria-label="Liquid Glass">${[['off','Off','Вимкнено'],['clear','Neutral','Нейтральне'],['auto','Adaptive','Адаптивне']].map(([id,en,uk])=>`<button type="button" data-mode86="${id}" aria-pressed="${id===(!prefs.liquid86?'off':prefs.adapt86?'auto':'clear')}">${L(en,uk)}</button>`).join('')}</div>
 </section>
 <section class="card group84 more86">
 ${fold('colors',L('Colors & palettes','Кольори й палітри'),sets84.map(([id,en,uk,colors])=>`<button class="swatch84" data-set84="${id}" aria-pressed="${prefs.paletteStyle===id&&prefs.accent==='multi'}"><b>${L(en,uk)}</b><span>${colors.map(c=>`<i style="background:${c}"></i>`).join('')}</span></button>`).join('')+`<button data-settings-section="appearance-accent">${L('All accent colors','Усі акцентні кольори')} ›</button>`)}
 ${fold('detail',L('Interface & contrast','Інтерфейс і контраст'),`<b>${t('Стиль інтерфейсу')}</b>${appearanceSegments('appearance-detail',[['minimal','Мінімальний'],['detailed','Деталізований']])}${prefSelect('visualStyle','Стиль фону',[['classic','Класичний'],['black','Абсолютно чорний (темна тема)']])}`)}
 ${fold('icon',L('App icon & launch','Іконка й запуск'),appAppearance())}
 </section>
 </div>
 </div><div class="footer84"><button class="settings-action" data-reset84="yes">${L('Reset personalization','Скинути персоналізацію')}</button></div>`
}
function change84(patch){
 const next=normalizePrefs({...prefs,...patch})
 try{
 if(activeCloudProfile&&patch.avatar84&&new TextEncoder().encode(JSON.stringify({...snapshotNow(),preferences:{...snapshotNow().preferences,avatar84:patch.avatar84}})).length>1536*1024)throw Error()
 localStorage.setItem(profileStorageKey('habit-tracker-prefs'),JSON.stringify(next))
 }catch{alert(ct('Not enough space. Nothing changed.','Бракує місця. Зміни не збережено.'));return false}
 prefs=next;apply();render();cloudSchedule()
 if('avatar84' in patch)document.querySelector('#accountPanel')?.dispatchEvent(new Event('profilephoto'))
 return true
}
document.addEventListener('click',e=>{
 const d=e.target.closest('button')?.dataset;if(!d)return
 if(['style','screen','winter'].includes(d.page84)){personalTab84=d.page84;render();$('main').scrollTop=0;document.querySelector('[data-page84="'+personalTab84+'"]')?.focus({preventScroll:true});return}
 if(d.mode86){
  change84({liquid86:d.mode86!=='off',adapt86:d.mode86==='auto'})
  document.querySelector('[data-mode86="'+d.mode86+'"]')?.focus({preventScroll:true});return
 }
 if(d.view86){devicePreview86=d.view86;render();return}
 if(d.set84&&sets84.some(x=>x[0]===d.set84))change84({paletteStyle:d.set84,accent:'multi'})
 if(d.opt84&&Object.hasOwn(choices84,d.opt84)){const item=choices84[d.opt84].find(x=>String(x[0])===d.val84);if(item)change84({[d.opt84]:item[0]})}
 if(d.pick84||d.remove84)photoAction84(d)

 if(d.reset84&&confirm(ct('Reset theme, Christmas, cards, colors, wallpaper and Today? Your avatar and habits stay.','Скинути тему, різдвяний декор, картки, кольори, фон і вигляд «Сьогодні»? Аватарка й звички залишаться.'))){
 const def=defaultPrefs();change84(Object.fromEntries(['theme','themePack','interfaceStyle','visualStyle','customAccent','background','carbon86','holiday','winterBackground','snow','winterDecor','card84','liquid86','adapt86','date84','portrait84','density','wall84','dim84','accent','paletteStyle','showProgress','showCalendar','showDescriptions','showStreaks','hideCompleted'].map(k=>[k,def[k]])))}
})
document.addEventListener('change',e=>{const k=e.target.dataset.pref;if(['date84','portrait84'].includes(k))change84({[k]:e.target.checked})},true)
function photoAction84(d){
 const k=d.pick84||d.remove84
 if(!['wall84','avatar84'].includes(k))return
 if(d.pick84)choose84(k)
 else if(confirm(ct('Remove this photo?','Видалити це фото?')))change84({[k]:''})
}
function choose84(key){
 const file=document.createElement('input');file.type='file';file.accept='image/png,image/jpeg,image/webp'
 file.onchange=async()=>{
 const f=file.files[0];if(!f)return
 if(!['image/png','image/jpeg','image/webp'].includes(f.type)||f.size>20*1024*1024)return alert(ct('Choose a JPG, PNG or WebP up to 20 MB.','Вибери JPG, PNG або WebP до 20 МБ.'))
 const url=URL.createObjectURL(f),im=new Image()
 try{im.src=url;await im.decode();if(!im.naturalWidth||im.naturalWidth*im.naturalHeight>60000000)throw Error()
 if(tab==='settings'&&(key==='wall84'?settingsSection==='personal84':settingsSection==='account'&&(!activeCloudProfile||document.querySelector('#accountPanel[open]')))&&!document.documentElement.hasAttribute('data-ht83-mask'))crop84(im,key)
 }catch{alert(ct('Could not open this photo. Try a smaller JPG.','Не вдалося відкрити фото. Спробуй менший JPG.'))}finally{URL.revokeObjectURL(url)}
 };file.click()
}
function crop84(im,key){
 const face=key==='avatar84',d=document.createElement('dialog'),L=ct
 d.id='crop84';d.setAttribute('aria-labelledby','cropTitle84')
 d.innerHTML=`<h2 id="cropTitle84">${face?L('Profile photo','Фото профілю'):L('Wallpaper','Фон')}</h2><canvas width="480" height="480"></canvas><small>${L('Drag to position','Перетягни фото, щоб вибрати фрагмент')}</small><label>${L('Zoom','Масштаб')}<input type="range" min="1" max="4" step="0.01" value="1"></label><div class="actions84"><button>${L('Cancel','Скасувати')}</button><button class="primary">${L('Save','Зберегти')}</button></div>`
 document.body.append(d);const canvas=d.querySelector('canvas'),slider=d.querySelector('input'),[cancel,save]=d.querySelectorAll('button')
 const W=im.naturalWidth,H=im.naturalHeight,ratio=face?1:Math.min(2,Math.max(.45,innerWidth/innerHeight))
 canvas.height=Math.round(480/ratio);if(face)canvas.style.borderRadius='50%'
 let x=W/2,y=H/2,w,h,drag
 function draw(target=canvas){w=Math.min(W,H*ratio)/Number(slider.value);h=w/ratio;x=Math.max(w/2,Math.min(x,W-w/2));y=Math.max(h/2,Math.min(y,H-h/2));const c=target.getContext('2d');c.fillStyle='#202024';c.fillRect(0,0,target.width,target.height);c.imageSmoothingQuality='high';c.drawImage(im,x-w/2,y-h/2,w,h,0,0,target.width,target.height)}
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,x,y]}
 canvas.onpointermove=e=>{if(drag){x=drag[2]-(e.clientX-drag[0])*w/canvas.clientWidth;y=drag[3]-(e.clientY-drag[1])*h/canvas.clientHeight;draw()}}
 canvas.onlostpointercapture=()=>drag=null;slider.oninput=()=>draw()
 cancel.onclick=()=>d.close();d.onclose=()=>{im.src='';d.remove()}
 save.onclick=()=>{
 const out=document.createElement('canvas')
 for(let size=face?240:1440;size>=120;size=Math.floor(size*.77)){
 out.width=Math.round(size*Math.min(1,ratio));out.height=Math.round(size*Math.min(1,1/ratio));draw(out)
 for(const quality of [.88,.72,.55]){const data=out.toDataURL('image/jpeg',quality);if(data.startsWith('data:image/jpeg;base64,')&&data.length<=(face?46000:97000)){if(change84({[key]:data}))d.close();return}}
 }
 alert(L('Try another photo.','Спробуй інше фото.'))
 }
 d.showModal();draw()
}
