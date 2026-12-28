const habitTemplates=[{id:'scroll',kind:'break',name:'Менше безцільного гортання',goal:'Уникати безцільного гортання',emoji:'📱',color:'purple',type:'check',period:'day',target:1,unit:'',step:1},{id:'delay',kind:'break',name:'Менше прокрастинації',goal:'Не відкладати заплановані справи',emoji:'⏳',color:'orange',type:'check',period:'day',target:1,unit:'',step:1},{id:'reading',name:'Читання',goal:'Прочитати 10 сторінок',emoji:'📚',color:'blue',type:'count',period:'day',target:10,unit:'pages',step:5},{id:'journal',name:'Щоденник',goal:'Короткий запис за день',emoji:'📝',color:'purple',type:'check',period:'day',target:1,unit:'',step:1},{id:'english',name:'Англійська',goal:'Вивчати англійську 15 хвилин',emoji:'🎓',color:'cyan',type:'time',period:'day',target:15,unit:'min',step:5},{id:'walk',name:'Прогулянка',goal:'Прогулятися на свіжому повітрі',emoji:'🚶',color:'green',type:'check',period:'day',target:1,unit:'',step:1},{id:'coding',name:'Програмування',goal:'Практикувати програмування протягом тижня',emoji:'💻',color:'orange',type:'time',period:'week',target:120,unit:'min',step:15},{id:'sketch',name:'Малювання',goal:'Зробити 8 малюнків за місяць',emoji:'🎨',color:'yellow',type:'count',period:'month',target:8,unit:'sketches',step:1}];
// Reproducible, varied fictional history across the last 18 calendar months.
function buildDemoData(endDate=new Date()){
  const end=dateKey(endDate), first=new Date(endDate.getFullYear(),endDate.getMonth()-18,1,12);
  first.setDate(Math.min(endDate.getDate(),new Date(first.getFullYear(),first.getMonth()+1,0).getDate()));
  const start=dateKey(first),data={habits:[],logs:{},counts:{},notes:{},statuses:{},categories:[]};
  let seed=0x72ac813e;
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  for(const m of habitTemplates){const id='demo-'+m.id;data.habits.push({id,kind:m.kind||'build',name:t(m.name),goal:t(m.goal),symbol:'✓',created:start,iconMode:'emoji',emoji:m.emoji,color:m.color,counterStep:m.step,targets:[{from:start,target:m.target,unit:prefs.lang==='sk'?slovak93(m.unit):m.unit}],rules:[{from:start,anchor:start,type:m.type,period:m.period,step:m.step,interval:1,end:null,deadline:null}],schedules:[{from:start,days:ALL_DAYS.slice()}],archives:[],pauses:[]})}
  const dates=dateRange(start,end),base=[.70,.59,.76,.84,.66,.72,.62,.50];
  let weekly=0,monthBias=0,lastMonth='',goodRun=0,badRun=0;
  dates.forEach((k,i)=>{
    data.logs[k]=[];data.counts[k]={};
    if(k===end)return; // leave today open for interactive testing
    if(k.slice(0,7)!==lastMonth){lastMonth=k.slice(0,7);monthBias=(rand()-.5)*.45}
    if(i%7===0)weekly=(rand()-.5)*.52;
    if(!goodRun&&!badRun){const r=rand();if(r<.045)goodRun=2+Math.floor(rand()*6);else if(r<.10)badRun=1+Math.floor(rand()*5)}
    const mood=monthBias+weekly+(rand()-.5)*.55+(goodRun?.27:badRun?-.32:0);
    const exceptional=rand(),off=exceptional<.055,perfect=exceptional>.94;
    habitTemplates.forEach((m,j)=>{
      const id='demo-'+m.id,prob=clamp(base[j]+mood,.12,.96),r=rand();let n=0;
      if(m.kind==='break'){
        if(!off&&!perfect&&rand()<.07)return; // explicit distinction: no entry vs setback
        if(off||(!perfect&&r>prob)){(data.statuses[k]??={})[id]='missed';return}n=1;
      }else if(off)n=0;
      else if(m.period==='week')n=r<clamp(prob*.65,.12,.72)?m.step*(1+Math.floor(rand()*5)):0;
      else if(m.period==='month')n=r<clamp(prob*.43,.05,.52)?1+(rand()<.15?1:0):0;
      else if(perfect||r<prob)n=m.target;
      else if(m.type!=='check'&&r<prob+(1-prob)*.53)n=m.step*(1+Math.floor(rand()*Math.max(1,Math.ceil(m.target/m.step)-1)));
      if(n){data.counts[k][id]=n;if(n>=m.target)data.logs[k].push(id)}
    });
    if(goodRun)goodRun--;if(badRun)badRun--;
  });return data;
}
function loadDemo(){if(hasRecords()||readFailed){alert(t('Демодані можна завантажити лише у порожній застосунок.'));return}if(!confirm(t('Завантажити демодані в порожній застосунок?')))return;const data=importData81(buildDemoData());if(!valid(data)||!writeData(data,prefs))return;clearTransient();tab='today';settingsSection='';render();$('main').scrollTop=0}
function emptyCard(kind){return `<div class="card empty-state"><div class="empty-icon">${icon(kind==='stats'?'stats':'checklist')}</div><h2>${t(kind==='stats'?'Твоя історія починається тут':'Почни з малого')}</h2><p>${kind==='stats'?ct('Create a habit and check it off in Today to see your progress here.','Створи звичку й відміть її у «Сьогодні», щоб побачити прогрес.'):ct('Enter a name or choose a template. You can change the schedule later.','Введи назву або обери шаблон. Розклад можна змінити пізніше.')}</p><button class="primary" data-create-habit="1">${t('Створити звичку')}</button><button class="settings-action" data-templates="1">${t('Обрати шаблон')}</button></div>`}
const ideaGroups=[
 {
  "color": "green",
  "names": [
   "Харчування",
   "Food",
   "Stravovanie"
  ],
  "path": "M20 3C16 7 4 2 4 13a7 7 0 0 0 7 7C22 20 20 3 20 3ZM3 21 15 9",
  "items": [
   {
    "emoji": "🍎",
    "part": 0,
    "names": [
     "З’їсти свіжий фрукт",
     "Eat a piece of fresh fruit",
     "Zjesť čerstvé ovocie"
    ],
    "kind": "build",
    "type": "check",
    "unit": "",
    "target": 1
   },
   {
    "emoji": "🥗",
    "part": 2,
    "names": [
     "Додати овочі до обіду",
     "Add vegetables to lunch",
     "Pridať zeleninu k obedu"
    ],
    "kind": "build",
    "type": "check",
    "unit": "",
    "target": 1
   },
   {
    "emoji": "📒",
    "part": 3,
    "names": [
     "Записати, що їв за день",
     "Keep a food journal",
     "Zapísať si dnešné jedlá"
    ],
    "kind": "build",
    "type": "check",
    "unit": "",
    "target": 1
   },
   {
    "emoji": "🌿",
    "part": 0,
    "names": [
     "Додати свіжу зелень до страви",
     "Add fresh herbs to a meal",
     "Pridať do jedla čerstvé bylinky"
    ],
    "kind": "build",
    "type": "check",
    "unit": "",
    "target": 1
   },
   {
    "emoji": "🍲",
    "part": 0,
    "names": [
     "Спробувати новий рецепт",
     "Try a new recipe",
     "Vyskúšať nový recept"
    ],
    "kind": "build",
    "type": "check",
    "unit": "",
    "target": 1
   },
   {
    "emoji": "🥪",
    "part": 1,
    "names": [
     "Взяти перекус із собою",
     "Pack a snack",
     "Pribaliť si desiatu"
    ],
    "kind": "build",
    "type": "check",
    "unit": "",
    "target": 1
   },
   {
    "emoji": "💧",
    "part": 0,
    "names": [
     "Пити воду",
     "Drink water",
     "Piť vodu"
    ],
    "kind": "build",
    "type": "count",
    "unit": "g",
    "target": 6
   },
   {
    "emoji": "☕",
    "part": 3,
    "names": [
     "Вечір без кави",
     "Skip evening coffee",
     "Večer bez kávy"
    ],
    "kind": "break",
    "type": "check",
    "unit": "",
    "target": 1
   }
  ]
 },
 {
  "color": "purple",
  "names": [
   "Турбота про себе",
   "Self-care",
   "Starostlivosť o seba"
  ],
  "path": "M12 21 3.5 12.5C-2 6 6 0 12 6.5 18 0 26 6 20.5 12.5Z",
  "items": [
   {
    "emoji": "🌙",
    "part": 3,
    "names": [
     "Лягти спати до опівночі",
     "Go to bed before midnight",
     "Ísť spať pred polnocou"
    ],
    "kind": "build",
    "type": "check",
    "unit": "",
    "target": 1
   },
   {
    "emoji": "🪥",
    "part": 0,
    "names": [
     "Почистити зуби",
     "Brush your teeth",
     "Umyť si zuby"
    ],
    "kind": "build",
    "type": "count",
    "unit": "x",
    "target": 2
   },
   {
    "emoji": "🚶",
    "part": 3,
    "names": [
     "Прогулятися перед сном",
     "Take a bedtime walk",
     "Prejsť sa pred spaním"
    ],
    "kind": "build",
    "type": "time",
    "unit": "m",
    "target": 15
   },
   {
    "emoji": "🧘",
    "part": 2,
    "names": [
     "Зробити розтяжку",
     "Stretch",
     "Ponaťahovať sa"
    ],
    "kind": "build",
    "type": "time",
    "unit": "m",
    "target": 5
   },
   {
    "emoji": "🏊",
    "part": 0,
    "names": [
     "Поплавати в басейні",
     "Swim in the pool",
     "Plávať v bazéne"
    ],
    "kind": "build",
    "type": "time",
    "unit": "m",
    "target": 20
   },
   {
    "emoji": "📝",
    "part": 3,
    "names": [
     "Записати одну приємну мить дня",
     "Write down one good moment",
     "Zapísať si pekný okamih dňa"
    ],
    "kind": "build",
    "type": "check",
    "unit": "",
    "target": 1
   },
   {
    "emoji": "🌱",
    "part": 0,
    "names": [
     "День без нікотину",
     "Have a nicotine-free day",
     "Deň bez nikotínu"
    ],
    "kind": "break",
    "type": "check",
    "unit": "",
    "target": 1
   },
   {
    "emoji": "🌬️",
    "part": 2,
    "names": [
     "Зробити паузу для спокійного дихання",
     "Take a breathing break",
     "Dať si prestávku na pokojné dýchanie"
    ],
    "kind": "build",
    "type": "time",
    "unit": "m",
    "target": 3
   }
  ]
 },
 {
  "color": "orange",
  "names": [
   "Добрий ранок",
   "Morning routine",
   "Dobré ráno"
  ],
  "path": "M2 18h20M5 21h14M6 15a6 6 0 0 1 12 0M12 2v3M3 6l2 2M21 6l-2 2M1 14h2M21 14h2",
  "items": [
   {
    "emoji": "🛏️",
    "part": 1,
    "names": [
     "Застелити ліжко",
     "Make the bed",
     "Ustlať si posteľ"
    ],
    "kind": "build",
    "type": "check",
    "unit": "",
    "target": 1
   },
   {
    "emoji": "💧",
    "part": 1,
    "names": [
     "Випити склянку води",
     "Drink a glass of water",
     "Vypiť pohár vody"
    ],
    "kind": "build",
    "type": "check",
    "unit": "",
    "target": 1
   },
   {
    "emoji": "☀️",
    "part": 1,
    "names": [
     "Зробити ранкову зарядку",
     "Do morning exercises",
     "Zacvičiť si ráno"
    ],
    "kind": "build",
    "type": "time",
    "unit": "m",
    "target": 10
   },
   {
    "emoji": "🪟",
    "part": 1,
    "names": [
     "Провітрити кімнату",
     "Air out the room",
     "Vyvetrať izbu"
    ],
    "kind": "build",
    "type": "check",
    "unit": "",
    "target": 1
   },
   {
    "emoji": "🚿",
    "part": 1,
    "names": [
     "Прийняти душ",
     "Take a shower",
     "Dať si sprchu"
    ],
    "kind": "build",
    "type": "check",
    "unit": "",
    "target": 1
   },
   {
    "emoji": "🍳",
    "part": 1,
    "names": [
     "Приготувати сніданок",
     "Make breakfast",
     "Pripraviť raňajky"
    ],
    "kind": "build",
    "type": "check",
    "unit": "",
    "target": 1
   },
   {
    "emoji": "📋",
    "part": 1,
    "names": [
     "Записати три справи на день",
     "List three priorities for today",
     "Napísať si tri úlohy na dnes"
    ],
    "kind": "build",
    "type": "check",
    "unit": "",
    "target": 1
   },
   {
    "emoji": "⏰",
    "part": 1,
    "names": [
     "Встати без повтору будильника",
     "Get up without hitting snooze",
     "Vstať bez odkladania budíka"
    ],
    "kind": "break",
    "type": "check",
    "unit": "",
    "target": 1
   }
  ]
 },
 {
  "color": "blue",
  "names": [
   "Саморозвиток",
   "Personal growth",
   "Osobný rozvoj"
  ],
  "path": "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14",
  "items": [
   {
    "emoji": "📚",
    "part": 0,
    "names": [
     "Читати книжку",
     "Read a book",
     "Čítať knihu"
    ],
    "kind": "build",
    "type": "count",
    "unit": "p",
    "target": 10
   },
   {
    "emoji": "🇸🇰",
    "part": 0,
    "names": [
     "Вивчити словацькі слова",
     "Learn Slovak words",
     "Naučiť sa slovenské slová"
    ],
    "kind": "build",
    "type": "count",
    "unit": "w",
    "target": 10
   },
   {
    "emoji": "🎧",
    "part": 0,
    "names": [
     "Послухати подкаст",
     "Listen to a podcast",
     "Vypočuť si podcast"
    ],
    "kind": "build",
    "type": "check",
    "unit": "",
    "target": 1
   },
   {
    "emoji": "🎓",
    "part": 2,
    "names": [
     "Попрактикувати англійську",
     "Practice English",
     "Precvičiť si angličtinu"
    ],
    "kind": "build",
    "type": "time",
    "unit": "m",
    "target": 15
   },
   {
    "emoji": "💻",
    "part": 2,
    "names": [
     "Попрактикувати програмування",
     "Practice coding",
     "Precvičiť si programovanie"
    ],
    "kind": "build",
    "type": "time",
    "unit": "m",
    "target": 25
   },
   {
    "emoji": "🎨",
    "part": 0,
    "names": [
     "Помалювати",
     "Draw a sketch",
     "Kresliť"
    ],
    "kind": "build",
    "type": "time",
    "unit": "m",
    "target": 15
   },
   {
    "emoji": "♟️",
    "part": 0,
    "names": [
     "Розв’язати шахову задачу",
     "Solve a chess puzzle",
     "Vyriešiť šachovú úlohu"
    ],
    "kind": "build",
    "type": "check",
    "unit": "",
    "target": 1
   },
   {
    "emoji": "🧩",
    "part": 2,
    "names": [
     "Пройти урок онлайн-курсу",
     "Complete an online lesson",
     "Dokončiť online lekciu"
    ],
    "kind": "build",
    "type": "check",
    "unit": "",
    "target": 1
   }
  ]
 },
 {
  "color": "red",
  "names": [
   "Родина й друзі",
   "Family & friends",
   "Rodina a priatelia"
  ],
  "path": "M15 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM3 21a8 7 0 0 1 16 0M18 5a4 4 0 0 1 0 7M19 15q4 1 4 6",
  "items": [
   {
    "emoji": "☎️",
    "part": 3,
    "names": [
     "Зателефонувати рідним",
     "Call family",
     "Zavolať rodine"
    ],
    "kind": "build",
    "type": "check",
    "unit": "",
    "target": 1
   },
   {
    "emoji": "💬",
    "part": 0,
    "names": [
     "Написати другу",
     "Message a friend",
     "Napísať kamarátovi"
    ],
    "kind": "build",
    "type": "check",
    "unit": "",
    "target": 1
   },
   {
    "emoji": "🥞",
    "part": 1,
    "names": [
     "Приготувати сніданок разом",
     "Make breakfast together",
     "Pripraviť spolu raňajky"
    ],
    "kind": "build",
    "type": "check",
    "unit": "",
    "target": 1
   },
   {
    "emoji": "🤝",
    "part": 0,
    "names": [
     "Допомогти з хатніми справами",
     "Help with chores",
     "Pomôcť v domácnosti"
    ],
    "kind": "build",
    "type": "check",
    "unit": "",
    "target": 1
   },
   {
    "emoji": "🏸",
    "part": 2,
    "names": [
     "Пограти разом на вулиці",
     "Play outside together",
     "Zahrať sa spolu vonku"
    ],
    "kind": "build",
    "type": "time",
    "unit": "m",
    "target": 20
   },
   {
    "emoji": "💛",
    "part": 3,
    "names": [
     "Поділитися найкращою миттю дня",
     "Share the best part of the day",
     "Podeliť sa o najkrajší zážitok dňa"
    ],
    "kind": "build",
    "type": "check",
    "unit": "",
    "target": 1
   },
   {
    "emoji": "🎲",
    "part": 3,
    "names": [
     "Зіграти в настільну гру",
     "Play a board game",
     "Zahrať si spoločenskú hru"
    ],
    "kind": "build",
    "type": "check",
    "unit": "",
    "target": 1
   },
   {
    "emoji": "🐾",
    "part": 0,
    "names": [
     "Вигуляти собаку",
     "Walk the dog",
     "Vyvenčiť psa"
    ],
    "kind": "build",
    "type": "time",
    "unit": "m",
    "target": 15
   }
  ]
 },
 {
  "color": "cyan",
  "names": [
   "Цифрові звички",
   "Digital habits",
   "Digitálne návyky"
  ],
  "path": "M7 2h10q2 0 2 2v16q0 2-2 2H7q-2 0-2-2V4q0-2 2-2ZM10 18h4",
  "items": [
   {
    "emoji": "📵",
    "part": 3,
    "names": [
     "Година без телефона перед сном",
     "No phone for an hour before bed",
     "Hodina bez telefónu pred spaním"
    ],
    "kind": "break",
    "type": "check",
    "unit": "",
    "target": 1
   },
   {
    "emoji": "📱",
    "part": 1,
    "names": [
     "Ранок без соцмереж",
     "Skip social media in the morning",
     "Ráno bez sociálnych sietí"
    ],
    "kind": "break",
    "type": "check",
    "unit": "",
    "target": 1
   },
   {
    "emoji": "🍽️",
    "part": 0,
    "names": [
     "Їсти без екранів",
     "Have a screen-free meal",
     "Jesť bez obrazovky"
    ],
    "kind": "break",
    "type": "check",
    "unit": "",
    "target": 1
   },
   {
    "emoji": "🔕",
    "part": 2,
    "names": [
     "Вимкнути сповіщення на час навчання",
     "Mute notifications while studying",
     "Stíšiť upozornenia počas učenia"
    ],
    "kind": "build",
    "type": "check",
    "unit": "",
    "target": 1
   },
   {
    "emoji": "📖",
    "part": 2,
    "names": [
     "Попрацювати без відволікань",
     "Work without distractions",
     "Pracovať bez vyrušení"
    ],
    "kind": "build",
    "type": "time",
    "unit": "m",
    "target": 25
   },
   {
    "emoji": "🌀",
    "part": 0,
    "names": [
     "День без безцільного гортання",
     "Avoid mindless scrolling",
     "Deň bez bezcieľneho prezerania príspevkov"
    ],
    "kind": "break",
    "type": "check",
    "unit": "",
    "target": 1
   },
   {
    "emoji": "🔌",
    "part": 3,
    "names": [
     "Залишити телефон заряджатися подалі від ліжка",
     "Charge the phone away from bed",
     "Nabíjať telefón ďalej od postele"
    ],
    "kind": "build",
    "type": "check",
    "unit": "",
    "target": 1
   },
   {
    "emoji": "🎬",
    "part": 3,
    "names": [
     "Вечір без коротких відео",
     "Skip short videos tonight",
     "Večer bez krátkych videí"
    ],
    "kind": "break",
    "type": "check",
    "unit": "",
    "target": 1
   }
  ]
 }
]
function ideaLibrary(){
 const units={m:['хв','min','min'],w:['слів','words','slov'],p:['сторінок','pages','strán'],g:['склянок','glasses','pohárov'],x:['рази','times','razy']}
 return ideaGroups.map((group,i)=>({
  ...group,title:rcText(...group.names),
  items:group.items.map((item,j)=>{
   const unit=item.unit?rcText(...units[item.unit]):''
   const name=rcText(...item.names)
   const goal=unit?item.target+' '+unit:''
   const hint=goal||(item.kind==='break'?ct('Break a habit','Позбутися звички'):rcText('Щодня','Daily','Denne'))
   return {...item,id:'idea-'+i+'-'+j,color:group.color,name,goal,unit,
    hint:hint+(item.part?' · '+scheduleUI.names()[item.part]:'')}
  })
 }))
}
function showTemplates(){
 const groups=ideaLibrary(),L=rcText,search=ct('Search templates','Пошук шаблонів')
 const examples=[
  L('Фрукти, вода, нові рецепти','Fruit, water, new recipes','Ovocie, voda, nové recepty'),
  L('Сон, прогулянки, відпочинок','Sleep, walks, rest','Spánok, prechádzky, oddych'),
  L('Зарядка, сніданок, плани','Exercise, breakfast, planning','Rozcvička, raňajky, plány'),
  L('Книжки, мови, творчість','Books, languages, creativity','Knihy, jazyky, tvorivosť'),
  L('Розмови, ігри, час разом','Conversations, games, time together','Rozhovory, hry, spoločný čas'),
  L('Телефон, соцмережі, увага','Phone, social media, focus','Telefón, siete, sústredenie')]
 let topic=null,kind=$('#editor').open&&editorKind==='break'?'break':'all',previous=kind
 openSystem(`<div class="ideas"><div class="ideaHead"><button type="button" id="ideaBack" aria-label="${L('До добірок','Back to collections','Späť na skupiny')}" hidden>${icon('chevron')}</button><h2 tabindex="-1" id="ideaTitle">${t('Обрати шаблон')}</h2><button data-close-system="1" aria-label="${ct('Close','Закрити')}">×</button></div>
 <input id="search91" type="search" aria-label="${search}" placeholder="${search}" autocomplete="off">
 <div class="pager91">${[ct('All','Усі'),ct('Build','Формувати'),ct('Break','Позбутися')].map((v,i)=>`<button data-kind91="${['all','build','break'][i]}">${v}</button>`).join('')}</div>
 <div id="ideasList"></div></div>`)
 const box=$('#systemDialog'),input=$('#search91'),list=$('#ideasList'),back=$('#ideaBack'),title=$('#ideaTitle')
 const fold=s=>s.normalize('NFD').replace(/[\u0300-\u036f’']/g,'').toLowerCase()
 function draw(){
  const q=fold(input.value.trim())
  back.hidden=topic===null
  title.textContent=topic===null?t('Обрати шаблон'):groups[topic].title
  for(const b of box.querySelectorAll('[data-kind91]'))b.setAttribute('aria-pressed',String(kind===b.dataset.kind91))
  const browse=topic===null&&!q&&kind==='all'
  list.innerHTML=browse?groups.map((g,i)=>`<button data-collection="${i}"><span class="ideaBadge" style="--tone:${palette[g.color][document.documentElement.dataset.resolvedTheme==='dark'?2:1]}"><svg viewBox="0 0 24 24" width="23" height="23" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${g.path}"/></svg></span><span><b>${g.title}</b><small>${examples[i]}</small></span>${icon('chevron')}</button>`).join(''):
   groups.flatMap((g,i)=>topic!==null&&topic!==i?[]:g.items.filter(m=>(kind==='all'||kind===m.kind)&&fold([...m.names,...g.names,m.hint,m.emoji].join(' ')).includes(q)).map(m=>`<button data-template="${m.id}"><span class="ideaEmoji" aria-hidden="true">${m.emoji}</span><span><b>${esc(m.name)}</b><small>${esc(m.hint)}</small></span>${icon('chevron')}</button>`)).join('')
  if(!list.children.length)list.innerHTML=`<p role="status">${ct('No matches','Нічого не знайдено')}</p><button data-clear-ideas="1">${L('Показати всі','Show all','Zobraziť všetky')}</button>`
 }
 function navigate(){
  input.value='';draw();box.scrollTop=0;title.focus({preventScroll:true})
 }
 back.onclick=()=>{const i=topic;topic=null;kind=previous;navigate();list.querySelector('[data-collection="'+i+'"]')?.focus({preventScroll:true})}
 list.onclick=e=>{
  const b=e.target.closest('button')
  if(!b)return
  if(b.dataset.collection!==undefined){previous=kind;topic=Number(b.dataset.collection);navigate()}
  if(b.dataset.clearIdeas){kind='all';navigate()}
 }
 input.oninput=e=>{e.stopPropagation();draw()}
 input.onchange=e=>e.stopPropagation()
 for(const b of box.querySelectorAll('[data-kind91]'))b.onclick=()=>{kind=b.dataset.kind91;draw()}
 draw();title.focus({preventScroll:true})
}
function chooseTemplate(id){
 const m=ideaLibrary().flatMap(g=>g.items).find(x=>x.id===id)
 if(!m)return
 if($('#editor').open&&($('#name').value.trim()||$('#goal').value.trim())&&!confirm(rcText('Замінити чернетку цим шаблоном?','Replace this draft with the template?','Nahradiť koncept touto šablónou?')))return
 closeSystem()
 if($('#editor').open)$('#editor').close()
 edit()
 editorKind=m.kind
 $('#name').value=m.name;$('#goal').value=''
 $('#trackingType').value=m.type;$('#goalPeriod').value='day'
 $('#dailyTarget').value=m.target;$('#unit').value=m.type==='time'?t('хвилин'):m.unit
 $('#counterStep').value=m.target>=10&&m.target%5===0?5:1
 $('#habitColor').value=m.color;editorIconMode='emoji';$('#emojiInput').value=m.emoji
 iconEditor();renderKindEditor()
 $('#options89').open=m.type!=='check'
 const label=document.createElement('label')
 label.id='ideaSchedule';label.htmlFor='ideaPart'
 label.textContent=rcText('Час дня','Time of day','Časť dňa')
 const select=document.createElement('select');select.id='ideaPart'
 scheduleUI.names().forEach((name,i)=>select.add(new Option(name,String(i))))
 select.value=String(m.part);label.append(select);$('#name').after(label)
 $('#editor').dataset.dirty87='1'
}

function startOnboarding(replay){
 if(onboarding)return
 onboarding={step:0,replay,theme:prefs.theme,accent:prefs.accent,done:false}
 const box=document.createElement('div')
 box.id='onboarding';box.setAttribute('role','dialog');box.setAttribute('aria-modal','true')
 box.setAttribute('aria-labelledby','introTitle')
 document.body.append(box)
 for(const el of document.querySelectorAll('main,.nav'))el.inert=true
 document.documentElement.classList.add('onboarding-open')
 box.addEventListener('click',onboardingClick)
 box.addEventListener('keydown',e=>{if(e.key==='Escape'&&onboarding.replay)closeOnboarding()})
 renderOnboarding()
}
function rcText(uk,en,sk){return prefs.lang==='uk'?uk:prefs.lang==='sk'?sk:en}
function renderOnboarding(){
 const o=onboarding,el=$('#onboarding')
 if(!o||!el)return
 const s=o.step,L=rcText,dark=o.theme==='dark'||(o.theme==='system'&&media.matches)
 el.dataset.obMode=dark?'dark':'light'
 const c=id=>id==='custom'?prefs.customAccent:id==='white'?(dark?'#f7f7fa':'#272830'):(palette[id]||palette.green)[dark?2:1]
 el.style.setProperty('--spot',c(o.accent))
 document.querySelector('meta[name=theme-color]').content=dark?'#101113':'#f6f7fa'
 const titles=['Habit Tracker',L('Спробуй відмітити звичку','Check off a habit','Skús označiť návyk'),L('Твій стиль','Make it yours','Tvoj štýl'),L('Усе готово','You’re all set','Všetko je pripravené')]
 const subs=[L('Маленькі кроки. Великі зміни.','Small steps. Big changes.','Malé kroky. Veľké zmeny.'),L('Натисни на картку. Це лише приклад.','Tap the card to try it. This is just a demo.','Ťukni na kartu. Je to len ukážka.'),L('Обери тему й колір акценту.','Choose a theme and accent color.','Vyber si motív a farbu zvýraznenia.'),L('Ти можеш почати з однієї звички.','Start with just one habit.','Začni jedným návykom.')]
 const btn=(id,label,cls='')=>`<button class="${cls}" data-intro="${id}">${label}</button>`
 const ack=L('Готово','Done','Hotovo'),back=L('Назад','Back','Späť')
 let visual='',controls=''
 if(s===0){
  visual=`<div class="haloRC"><img alt="" width="108" height="108" src="${iconFile(prefs.appIcon)}"></div>`
  controls=languages93()
 }else if(s===1){
  visual=`<div class="demoRC" data-done="${o.done}"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52"/><circle cx="60" cy="60" r="52" pathLength="100"/></svg><b aria-live="polite">${o.done?'100':'0'}%</b></div>`
  controls=`<button class="exampleRC" data-intro="demo" aria-pressed="${o.done}"><span aria-hidden="true">📖</span><b>${L('Прочитати 10 сторінок','Read 10 pages','Prečítať 10 strán')}</b><i>${icon('tick')}</i></button>`
 }else if(s===2){
  controls=`<div class="themesRC">${[['system',L('Як у системі','System','Systém')],['light',L('Світла','Light','Svetlý')],['dark',L('Темна','Dark','Tmavý')]].map(([id,label])=>`<button data-mode="${id}" aria-pressed="${id===o.theme}"><i></i>${label}</button>`).join('')}</div>
  <div class="spotsRC">${[...new Set(['white','green','blue','purple','red','orange',o.accent])].map(id=>`<button data-color="${id}" style="--dot:${c(id)}" aria-pressed="${o.accent===id}" aria-label="${id==='white'?L('Монохром','Monochrome','Jednofarebný'):palette[id]?t(palette[id][0]):id}"><i></i></button>`).join('')}</div>`
 }else visual=`<div class="haloRC"><strong>${icon('tick')}</strong></div>`
 const moved=el.dataset.step!==String(s)
 el.dataset.step=s
 el.innerHTML=`<div class="introRC">
 <div class="stepRC">${s?btn('back','‹','prevRC'):'<span></span>'}<div role="img" aria-label="${s+1} / 4">${[0,1,2,3].map(i=>`<i class="${i<=s?'on':''}"></i>`).join('')}</div>${s<3?btn('skip',o.replay?ct('Close','Закрити'):L('Пропустити','Skip','Preskočiť')):'<span></span>'}</div>
 <section class="${moved?'enterRC':''}">${visual}<h1 tabindex="-1" id="introTitle">${titles[s]}</h1><p>${subs[s]}</p>${controls}</section>
 <div class="actionsRC">${s<3?btn('next',s?L('Далі','Continue','Ďalej'):L('Почати','Get started','Začať'),'goRC'):o.replay?btn('finish',ack,'goRC'):btn('create',L('Створити першу звичку','Create my first habit','Vytvoriť prvý návyk'),'goRC')+btn('login',L('Увійти в акаунт','Sign in','Prihlásiť sa'),'loginRC')+btn('finish',L('Продовжити без акаунта','Continue without an account','Pokračovať bez účtu'))+btn('restore',L('Відновити з копії','Restore from backup','Obnoviť zo zálohy'))}</div></div>`
 if(s)el.querySelector('.prevRC').setAttribute('aria-label',back)
 if(moved){el.scrollTop=0;el.querySelector('h1').focus({preventScroll:true})}
}
function onboardingClick(e){
 const b=e.target.closest('button'),o=onboarding
 if(!b||!o)return
 const {intro,mode,color}=b.dataset
 if(intro==='demo'){
  o.done=!o.done;b.setAttribute('aria-pressed',o.done)
  $('.demoRC').dataset.done=o.done;$('.demoRC b').textContent=o.done?'100%':'0%';return
 }
 if(intro==='skip')return o.replay?closeOnboarding():finishOnboarding(true)
 if(['finish','create','login','restore'].includes(intro))return finishOnboarding(false,intro)
 if(intro==='next')o.step++
 if(intro==='back')o.step--
 if(mode)o.theme=mode
 if(color)o.accent=color
 renderOnboarding()
 if(mode||color)document.querySelector('#onboarding [data-'+(mode?'mode':'color')+'][aria-pressed=true]')?.focus({preventScroll:true})
}
function closeOnboarding(){
 onboarding=null;$('#onboarding')?.remove();$('main').inert=false;$('.nav').inert=false
 document.documentElement.classList.remove('onboarding-open');apply();render()
}
function finishOnboarding(skip,action){
 const o=onboarding
 if(!o)return
 if(readFailed)return closeOnboarding()
 const next=skip?prefs:{...prefs,theme:o.theme,accent:o.accent}
 if(o.replay){
  if(prefs.theme!==o.theme||prefs.accent!==o.accent){
   prefs.theme=o.theme;prefs.accent=o.accent;savePrefs()
  }
  return closeOnboarding()
 }
 if(!writeData(state,next))return
 try{localStorage.setItem(ONBOARD_KEY,'done')}catch{}
 {
  tab=['login','restore'].includes(action)?'settings':'today';settingsSection=action==='restore'?'data':action==='login'?'account':''
  if(action==='login')cloud.formMode='login'
 }
 closeOnboarding()
 $('main').scrollTop=0
 if(action==='create')edit()
 if(action==='login')document.querySelector('#ht-cloud-form input[name=username]')?.scrollIntoView({block:'center'})
}
