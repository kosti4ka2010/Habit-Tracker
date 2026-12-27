function importData81(data){const next={...data};delete next.resetEpoch;if(activeCloudProfile&&state.resetEpoch)next.resetEpoch=state.resetEpoch;return next}
function decodeBackup(x){if(!safeBackupTree(x))throw Error('unsafe backup');if(x&&x.format==='habit-tracker-backup'){if(x.version!==2||!valid(x.data)||!x.preferences||typeof x.preferences!=='object'||Array.isArray(x.preferences))throw Error('backup');return {data:x.data,preferences:x.preferences}}if(!valid(x))throw Error('backup');return {data:x,preferences:null}}
// Try both writes before changing in-memory state; roll back on quota failure.
function writeData(data,nextPrefs,quiet=false){statsCache812=null;let oldData,oldPrefs;try{oldData=localStorage.getItem(key);oldPrefs=localStorage.getItem(PREF_KEY);localStorage.setItem(key,JSON.stringify(data));localStorage.setItem(PREF_KEY,JSON.stringify(nextPrefs))}catch(e){try{if(oldData!==undefined){oldData===null?localStorage.removeItem(key):localStorage.setItem(key,oldData)}if(oldPrefs!==undefined){oldPrefs===null?localStorage.removeItem(PREF_KEY):localStorage.setItem(PREF_KEY,oldPrefs)}}catch{}if(!quiet)alert(t('Не вдалося зберегти дані. Зробіть резервну копію.'));return false}state=data;prefs=nextPrefs;readFailed=false;cloudSchedule();return true}

function backupEnvelope(data, preferences, exportedAt = new Date().toISOString()) {
  return {format:'habit-tracker-backup', version:2, exportedAt, data, preferences};
}
function exportBackup() {
  if (readFailed) return downloadDamagedData();
  const stamp = new Date().toISOString();
  const next = {...prefs, lastBackup:stamp};
  downloadJSON(backupEnvelope(state, next, stamp), 'habit-tracker-'+today()+'.json');
  prefs.lastBackup = stamp;
  savePrefs();
}
function resetApp(){if(activeCloudProfile){alert(ct('Switch to the local profile before resetting. Account data is not deleted here.','Перед скиданням перемкнися на локальний профіль. Дані акаунта тут не видаляються.'));return}if(!confirm(t('Видалити всі звички, історію та налаштування? Спочатку збережи резервну копію.'))||!confirm(t('Ця дія незворотна. Остаточно скинути застосунок?')))return;const keys=[key,PREF_KEY,ONBOARD_KEY,RECOVERY_KEY],before={};try{for(const k of keys)before[k]=localStorage.getItem(k);for(const k of keys)localStorage.removeItem(k)}catch(e){try{for(const k of keys)if(k in before){before[k]===null?localStorage.removeItem(k):localStorage.setItem(k,before[k])}}catch{}alert(t('Скидання не вдалося. Дані не видалено.'));return}retireRecovery90(before[RECOVERY_KEY]);vault92.clear();state={habits:[],logs:{},counts:{}};prefs=defaultPrefs();readFailed=false;clearTransient();tab='today';settingsSection='';apply();render();$('main').scrollTop=0;startOnboarding(false)}
const RECOVERY_KEY=profileStorageKey('habit-tracker-recovery-v1');
async function readBackupFile(file){if(!file||file.size>8*1024*1024)throw Error('file size');return decodeBackup(JSON.parse(await file.text()))}
function saveRecoveryBeforeImport(){try{const raw=localStorage.getItem(key),pr=localStorage.getItem(PREF_KEY);if(raw===null&&!hasRecords()&&!readFailed)return true;const prev=localStorage.getItem(RECOVERY_KEY);localStorage.setItem(RECOVERY_KEY,JSON.stringify({at:new Date().toISOString(),raw,preferences:pr}));retireRecovery90(prev);return true}catch{alert(t('Не вдалося створити копію перед імпортом. Імпорт скасовано.'));return false}}
function downloadJSON(value,name){const u=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),3000)}
function downloadDamagedData(){try{alert(t('Локальні дані пошкоджені. Експорт містить вихідний запис для відновлення, а не звичайну резервну копію.'));downloadJSON({format:'habit-tracker-raw-recovery',raw:localStorage.getItem(key),preferences:localStorage.getItem(PREF_KEY)},'habit-tracker-raw-recovery.json')}catch{alert(t('Не вдалося прочитати дані для відновлення.'))}}
function recoveryPanel(){try{const r=JSON.parse(localStorage.getItem(RECOVERY_KEY)||'null');if(!r)return '';return `<div class="recovery-panel"><b>${t('Попередня резервна копія')}</b><p class="hint">${esc(new Date(r.at).toLocaleString())} · ${t('Перед імпортом збережено попередній стан на цьому пристрої.')}</p><button class="settings-action" data-recovery-export="1">${t('Завантажити попередню копію')}</button></div>`}catch{return ''}}
async function exportRecovery(){try{let r=JSON.parse(localStorage.getItem(RECOVERY_KEY));if(r?.copy90)r=JSON.parse(await recoveryIO90(r.copy90,'get'));if(!r)throw Error();let data,pr;try{data=JSON.parse(r.raw);pr=JSON.parse(r.preferences||'null')}catch{}if(data&&safeBackupTree(data)&&valid(data))downloadJSON({format:'habit-tracker-backup',version:2,exportedAt:r.at,data,preferences:normalizePrefs(pr)},'habit-tracker-recovery.json');else downloadJSON({format:'habit-tracker-raw-recovery',...r},'habit-tracker-raw-recovery.json')}catch{alert(t('Не вдалося прочитати дані для відновлення.'))}}

// Recovery copies can contain years of history plus a wallpaper. Keep the
// synchronous profile in place, but commit large copies outside localStorage.
async function recoveryIO90(id,op,value){
 const db=await new Promise((resolve,reject)=>{
  const req=indexedDB.open('habit-tracker-recovery',1);
  let blocked=false;
  req.onblocked=()=>{blocked=true;reject(Error('blocked'))};
  req.onupgradeneeded=()=>req.result.createObjectStore('copies');
  req.onerror=()=>reject(req.error);
  req.onsuccess=()=>blocked?req.result.close():resolve(req.result);
 });
 try{
  return await new Promise((resolve,reject)=>{
   const tx=db.transaction('copies',op==='get'?'readonly':'readwrite');
   const store=tx.objectStore('copies'),k=RECOVERY_KEY+':'+id;
   const req=op==='put'?store.put(value,k):op==='delete'?store.delete(k):store.get(k);
   tx.oncomplete=()=>resolve(req.result);
   tx.onabort=()=>reject(tx.error||Error('recovery'));
  });
 }finally{db.close()}
}
function retireRecovery90(previous){
 try{
  const id=JSON.parse(previous)?.copy90;
  if(id)recoveryIO90(id,'delete').catch(()=>{});
 }catch{}
}
async function storeRecovery90(raw,previous,unchanged){
 const r=JSON.parse(raw);
 if(!r||r.copy90||!r.at||typeof r.raw!=='string')return false;
 let id;
 try{
  id=crypto.randomUUID();
  await recoveryIO90(id,'put',raw);
  if(await recoveryIO90(id,'get')!==raw)throw Error('recovery');
  if(!unchanged()||localStorage.getItem(RECOVERY_KEY)!==previous)throw Error('revision_conflict');
  localStorage.setItem(RECOVERY_KEY,JSON.stringify({at:r.at,copy90:id}));
  retireRecovery90(previous);
  return true;
 }catch(e){
  if(id)recoveryIO90(id,'delete').catch(()=>{});
  if(e.message==='revision_conflict')throw e;
  return false;
 }
}
const recoveryReady90=(async()=>{
 try{
  const previous=localStorage.getItem(RECOVERY_KEY);
  if(previous?.length>32768)await storeRecovery90(previous,previous,()=>true);
 }catch{} // On failure the original copy remains readable.
})();

// Keep a rolling, profile-scoped set of daily snapshots outside localStorage.
const vault92=(()=>{
 const id='daily92'
 let savedDay='',timer,error=false,generation=0,work=Promise.resolve()
 function clear(){
  generation++;savedDay='';clearTimeout(timer)
  work=work.then(()=>recoveryIO90(id,'delete')).catch(()=>{error=true})
 }
 function schedule(){
  clearTimeout(timer)
  timer=setTimeout(()=>save(),3000)
 }
 function save(){
  const token=generation
  work=work.then(async()=>{
   if(savedDay===today()||token!==generation||readFailed||!hasRecords()||localStorage.getItem(CLOUD_PROFILE_POINTER)!==(activeCloudProfile||null))return
   const rows=await recoveryIO90(id,'get')||[]
   if(token!==generation||readFailed||!hasRecords())return
   const day=today()
   if(rows[0]?.day===day){savedDay=day;error=false;return}
   const copy=backupEnvelope(state,prefs)
   decodeBackup(copy)
   await recoveryIO90(id,'put',[{day,copy},...rows.filter(x=>x.day!==day).slice(0,2)])
   if(token===generation){savedDay=day;error=false}
  }).catch(()=>{error=true})
  return work
 }
 const size=n=>n>=1048576?(n/1048576).toFixed(1)+' MB':Math.ceil(n/1024)+' KB'
 const row=(label,value)=>`<div class="line92"><span>${esc(label)}</span><b>${esc(value)}</b></div>`
 async function show(){
  const L=ct,token=generation
  openSystem(`<h2>${L('Storage & sync','Сховище й синхронізація')}</h2><div id="info92">…</div><button class="settings-action" data-close-system="1">${t('Закрити')}</button>`)
  const box=$('#info92')
  try{
   await save()
   const rows=await recoveryIO90(id,'get').catch(()=>{error=true;return []})||[]
   const usage=await navigator.storage?.estimate?.().catch(()=>null)
   const meta=activeCloudProfile?await cloudMeta():null
   if(token!==generation||!box.isConnected)return
   const local=L('Device only','Лише на пристрої')
   const stateLabel=readFailed?L('Read error','Помилка читання'):!activeCloudProfile?local:cloud.conflict?L('Conflict','Конфлікт'):cloud.busy?L('Syncing…','Синхронізація…'):!meta?L('Unknown','Невідомо'):htEqual(snapshotNow(),meta.base)?L('No local edits','Без локальних змін'):L('Changes pending','Очікують зміни')
   box.innerHTML=row(L('Connection','З’єднання'),navigator.onLine?L('Online','Онлайн'):L('Offline','Офлайн'))+row(L('Profile','Профіль'),stateLabel)+
    (activeCloudProfile?`<p class="hint">${esc([lastSync97(),cloud.status].filter((x,i,a)=>x&&!(i===0&&a[1]?.includes(x))).join(' · '))}</p><button class="settings-action" id="sync92" ${!navigator.onLine||cloud.busy||cloud.conflict||readFailed?'disabled':''}>${L('Sync now','Синхронізувати зараз')}</button>`:'')+
    (readFailed?'':row(L('Profile data','Дані профілю'),size(new Blob([JSON.stringify(backupEnvelope(state,prefs))]).size)))+
    (usage?.quota?row(L('Site storage (estimate)','Сховище сайту (приблизно)'),size(usage.usage)+' / '+size(usage.quota)):'')+
    `<h3>${L('Automatic backups','Автоматичні копії')}</h3><p class="hint">${L('First snapshot on each of the last three active days on this device. Download a copy and use Import to restore. Clearing site data removes these copies.','Перша копія за кожен з останніх трьох активних днів на цьому пристрої. Завантаж файл і скористайся імпортом для відновлення. Очищення даних сайту видалить ці копії.')}</p>`+
    (error?`<p role="alert">${L('Backup unavailable. Export manually.','Автокопія недоступна. Експортуй дані вручну.')}</p>`:'')+
    (rows.length?rows.map(({day},i)=>`<button class="settings-action" data-copy92="${i}">↓ ${esc(day)} · JSON</button>`).join(''):L('No copies yet','Копій ще немає'))
   for(const b of box.querySelectorAll('[data-copy92]'))b.onclick=()=>{
    if(token!==generation)return
    const {day,copy}=rows[+b.dataset.copy92]
    try{decodeBackup(copy);downloadJSON(copy,'habit-tracker-auto-'+day+'.json')}catch{alert(L('Invalid copy','Некоректна копія'))}
   }
   const b=box.querySelector('#sync92')
   if(b)b.onclick=async()=>{b.disabled=true;await cloudCheck();if(box.isConnected&&$('#systemDialog').open)show()}
  }catch{box.textContent=L('Storage unavailable. Export manually.','Сховище недоступне. Експортуй дані вручну.')}
 }
 window.addEventListener('load',schedule)
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)schedule()})
 document.addEventListener('click',e=>{
  if(e.target.closest('[data-vault92]'))show()
  if(e.target.closest('[data-review92]'))review92()
 })
 return {schedule,clear,save,show}
})()
