/* v0.7.6 closed beta: optional, same-origin cloud accounts. */
const cloudEnabled=location.protocol==='https:'&&(/^(?:[a-z0-9-]+\.)?habit-tracker-cloud\.pages\.dev$/i.test(location.hostname));
const cloudMetaKey=profileStorageKey('habit-tracker-cloud-base-v1');
const cloudDevicePrefs=['lastBackup','lastCelebratedDay','desktopLayout','appIcon','wall84','dim84'];
const cloud={user:null,checked:false,busy:false,status:'',conflict:null,timer:null,paused:false,formMode:'login',abort:false};
const ct=(en,uk)=>prefs.lang==='uk'?uk:localText101(en);
function snapshotNow(){const p=htClone(prefs);for(const k of cloudDevicePrefs)delete p[k];return {version:1,data:htClone(state),preferences:p}}
function validCloudSnapshot(s){try{return s&&s.version===1&&s.preferences&&typeof s.preferences==='object'&&!Array.isArray(s.preferences)&&safeBackupTree(s)&&valid(s.data)}catch{return false}}
// Only the local sync baseline is compressed. Existing JSON baselines stay readable.
async function encodeBase86(userId,revision,base){
 const raw=JSON.stringify({userId,revision,base});
 if(raw.length<65536||typeof CompressionStream==='undefined'||typeof DecompressionStream==='undefined')return raw;
 try{
  const stream=new Blob([raw]).stream().pipeThrough(new CompressionStream('gzip'));
  const bytes=new Uint8Array(await new Response(stream).arrayBuffer());
  let binary='';
  for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
  const packed='gz86:'+btoa(binary);
  return packed.length<raw.length?packed:raw
 }catch{return raw}
}
async function cloudMeta(){
 try{
  let raw=localStorage.getItem(cloudMetaKey);
  if(!raw)return null;
  if(raw.startsWith('gz86:')){
   const bytes=Uint8Array.from(atob(raw.slice(5)),c=>c.charCodeAt(0));
   raw=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text()
  }
  const m=JSON.parse(raw);
  return m&&m.userId===activeCloudProfile&&Number.isSafeInteger(m.revision)&&m.revision>=0&&validCloudSnapshot(m.base)?m:null
 }catch{return null}
}
function writeBase86(encoded){
 try{localStorage.setItem(cloudMetaKey,encoded);return true}
 catch{cloud.storageIssue=true;cloudStatus(cloudError(Error('storage86')));return false}
}
function current86(){
 return !cloud.paused&&!readFailed&&cloud.user?.id===activeCloudProfile&&localStorage.getItem(CLOUD_PROFILE_POINTER)===activeCloudProfile
}
function syncStamp97(revision){
 cancel92();
 queueMicrotask(()=>everyday91.paint())
 const now=Date.now()
 try{localStorage.setItem(profileStorageKey('ht-last-sync97'),String(now))}catch{}
 cloudStatus(lastSync97(now)+(cloudIsOwner()?ct(' · revision ',' · ревізія ')+revision:''))
}
function lastSync97(stamp){
 if(!activeCloudProfile)return ''
 if(!stamp)try{stamp=Number(localStorage.getItem(profileStorageKey('ht-last-sync97')))}catch{}
 if(!stamp||!Number.isFinite(stamp)||!Number.isFinite(new Date(stamp).getTime()))return ''
 const d=new Date(stamp)
 return ct('Last sync · ','Синхронізовано · ')+d.toLocaleString(prefs.lang==='pl'?'pl-PL':prefs.lang==='sk'?'sk-SK':prefs.lang==='uk'?'uk-UA':'en-GB',{timeStyle:'short',...(dateKey(d)===today()?{}:{dateStyle:'short'})})
}
function cloudStatus(s){cloud.status=s;const el=document.getElementById('ht-cloud-status');if(el)el.textContent=el.closest('.auth102')&&s===ct('Local mode.','Локальний режим.')?'':s}
function cloudRerender(){if(tab==='settings'&&['','account','owner'].includes(settingsSection))render()}
async function cloudCall(path,body){const headers={};if(body)headers['Content-Type']='application/json';if(path.split('?')[0]==='sync'||path.split('?')[0]==='admin')headers['X-HT-Account']=activeCloudProfile||cloud.user?.id||'';const res=await fetch('/api/'+path,{method:body?'POST':'GET',credentials:'same-origin',cache:'no-store',headers,body:body?JSON.stringify(body):undefined});let data;
 try{data=await res.json()}catch{const e=Error('response86');e.status=res.status;throw e}
 if(!res.ok||!data.ok){const e=new Error(data.error||'request_failed');e.status=res.status;e.data=data;throw e}return data}
function cloudError(e){const codes={
 invalid_email:['Check the email address or leave it empty.','Перевір адресу пошти або залиш поле порожнім.'],
 challenge_failed:['Complete the bot check and try again.','Пройди перевірку й спробуй ще раз.'],
 response86:['Incomplete server response. Retry sync.','Неповна відповідь сервера. Повтори синхронізацію.'],
 server_unavailable:['Sync server unavailable. Try again later.','Сервер синхронізації недоступний. Спробуй пізніше.'],
 network86:['Could not download data. Check your connection.','Не вдалося завантажити дані. Перевір з’єднання.'],
 storage86:['Not enough browser storage. Export a backup and free space before retrying.','Бракує місця у браузері. Експортуй копію та звільни місце перед повторною спробою.'],
 reset_local:['Cannot save the cloud copy. Check device storage and retry.','Не вдалося зберегти хмарну копію. Перевір вільне місце й повтори спробу.'],
 missing86:['Sync baseline missing. Check Account & Sync to restore from cloud.','Немає базової копії. Відкрий «Акаунт і синхронізація» для відновлення з хмари.'],

 suspended:['This account is suspended. Contact the owner.','Акаунт заблоковано. Звернися до власника.'],
 registration_closed:['Registration is closed or the user limit has been reached.','Реєстрацію закрито або досягнуто ліміту акаунтів.'],
 maintenance:['Maintenance in progress. Local tracking remains available.','Технічні роботи. Локальні звички доступні.'],
 sync_off:['Cloud sync is paused. Changes stay on this device.','Синхронізацію призупинено. Зміни залишаться на пристрої.'],
 same_password:['Choose a different password.','Обери інший пароль.'],
 change_required:['Change your password in Manage account to resume sync.','Зміни пароль у розділі «Керування акаунтом», щоб відновити синхронізацію.'],
 invalid_credentials:['Incorrect username or password.','Неправильний логін або пароль.'],invalid_invitation:['Invalid, expired, revoked or fully used invitation.','Код недійсний, прострочений, відкликаний або вичерпаний.'],username_unavailable:['Username unavailable.','Логін зайнято.'],invalid_fields:['Check the fields.','Перевір поля.'],try_later:['Too many attempts. Try later.','Забагато спроб. Спробуй пізніше.'],not_authenticated:['Sign in again; local data is safe.','Увійди знову; локальні дані збережені.'],payload_too_large:['Cloud snapshot exceeds 1.5 MiB; export a local backup.','Копія перевищує 1,5 МіБ; експортуй локальну копію.'],invalid_snapshot:['Data validation failed; nothing uploaded.','Дані не пройшли перевірку; нічого не завантажено.'],revision_conflict:['Newer cloud copy detected; retry sync.','У хмарі новіша копія; повтори синхронізацію.'],account_mismatch:['Account changed; sign in again. No data was transferred.','Акаунт змінився; увійди знову. Дані не передано.']};return codes[e.message]?ct(...codes[e.message]):ct('Cloud unavailable; local data is unchanged.','Хмара недоступна; локальні дані не змінено.')}
function cloudProfileExists(id){return localStorage.getItem('habit-tracker-v1:'+id)!==null}
function cloudSwitch(id){if(id&&!/^[0-9a-f-]{36}$/.test(id))throw Error('Invalid profile');if(id)localStorage.setItem(CLOUD_PROFILE_POINTER,id);else localStorage.removeItem(CLOUD_PROFILE_POINTER);location.reload()}
function cloudLocalPrefs(p){return normalizePrefs({...p,...Object.fromEntries(cloudDevicePrefs.map(k=>[k,prefs[k]]))})}
async function cloudOpenAccount(user){
 if(!user||!(/^[0-9a-f-]{36}$/.test(user.id)))throw Error('Invalid account');
 if(activeCloudProfile===user.id){cloud.user=user;checkStaff();await cloudSync();return}
 if(activeCloudProfile)throw Error('Switch to local mode first');
 const remote=await cloudCall('sync');
 if(!cloudProfileExists(user.id)){
  const k='habit-tracker-v1:'+user.id,p='habit-tracker-prefs:'+user.id,m='habit-tracker-cloud-base-v1:'+user.id;
  const empty={version:1,data:{habits:[],logs:{},counts:{}},preferences:snapshotNow().preferences};
  empty.preferences.avatar84='';let start=remote.snapshot;
  if(start&&!validCloudSnapshot(start))throw Error('invalid_snapshot');
  if(!start){start=empty;if(!readFailed&&hasRecords()&&confirm(ct('Copy your local habits into this new cloud account? Your original local data will remain unchanged.','Скопіювати локальні звички до нового хмарного акаунта? Початкові локальні дані залишаться без змін.')))start=snapshotNow()}
  const encoded=await encodeBase86(user.id,remote.revision,remote.snapshot||empty);
  if(cloudProfileExists(user.id)||localStorage.getItem(CLOUD_PROFILE_POINTER))throw Error("revision_conflict");
  try{localStorage.setItem(k,JSON.stringify(start.data));localStorage.setItem(p,JSON.stringify({...cloudLocalPrefs(start.preferences),wall84:'',dim84:70}));localStorage.setItem(m,encoded);localStorage.setItem('habit-tracker-onboarding-v1:'+user.id,'done')}
  catch(e){for(const name of [k,p,m,'habit-tracker-onboarding-v1:'+user.id])try{localStorage.removeItem(name)}catch{};throw Error('Storage full')}
 }
 cloudSwitch(user.id);
}
async function cloudAuth(e){e.preventDefault();if(cloud.busy||!cloudEnabled)return;authGeneration++;const form=e.target;const action=cloud.formMode==='register'&&!activeCloudProfile?'register':'login';const username=form.elements.username.value,password=form.elements.password.value;const body={action,username,password};if(action==='register'){body.display_name=username;body.email=form.elements.email.value.trim();

 if(form.elements.invitation)body.invitation=form.elements.invitation.value;
 else if(!(body.challenge=new FormData(form).get('cf-turnstile-response')))return cloudStatus(cloudError(Error('challenge_failed')));
 }else form.elements.password.value='';cloud.busy=true;cloudStatus(ct('Connecting…','Підключення…'));try{if(e.passkey)Object.assign(body,await device83.prove('login',username));const r=await cloudCall('auth',body);cloud.user=r.user;cloud.checked=true;
 if(action==='register'){cloud.formMode='login';try{sessionStorage.setItem('ht-new-profile',r.user.id)}catch{}}if(activeCloudProfile&&r.user.id!==activeCloudProfile){await cloudCall('auth',{action:'logout'});cloud.user=null;throw Error('Switch to local mode first')}cloud.busy=false;cloudRerender();if(r.user.must_change){cloudStatus(cloudError(new Error('change_required')));await accountPanel('manage');return}await cloudOpenAccount(r.user)}catch(e){
 if(action==='register'&&form.isConnected){if(form.querySelector('[data-bot]')&&window.turnstile)try{turnstile.reset(form.querySelector('[data-bot]'))}catch{}
 if(e.message==='registration_closed'||e.message==='invalid_invitation'||e.message==='challenge_failed')setTimeout(cloudCheck,0)}
 cloudStatus(cloudError(e))}finally{cloud.busy=false}}
// A sync tick must not replace unsaved owner forms. Session changes still render normally.
function ownerEditing(){return tab==='settings'&&settingsSection==='owner'&&cloudIsOwner()}
function syncRender(){if(!ownerEditing())cloudRerender()}
async function cloudSaveSnapshot(s){
 if(!validCloudSnapshot(s)||readFailed)return false;
 const current=snapshotNow();
 if(htEqual(current,s))return true;
 const raw=localStorage.getItem(key),pr=localStorage.getItem(PREF_KEY);
 const unchanged=()=>current86()&&htEqual(current,snapshotNow())&&
   localStorage.getItem(key)===raw&&localStorage.getItem(PREF_KEY)===pr;
 const previous=localStorage.getItem(RECOVERY_KEY);
 const copy=JSON.stringify({at:new Date().toISOString(),raw,preferences:pr});
 const stored=await storeRecovery90(copy,previous,unchanged);
 if(!unchanged())throw Error('revision_conflict');
 if(!stored){
  if(localStorage.getItem(RECOVERY_KEY)!==previous)throw Error('revision_conflict');
  try{localStorage.setItem(RECOVERY_KEY,copy)}catch{return false}
  retireRecovery90(previous);
 }
 if(!writeData(htClone(s.data),cloudLocalPrefs(s.preferences),true))return false;
 clearTransient();apply();if(!ownerEditing())render();return true
}
// A missing baseline must never cause an automatic push of stale device data.
async function restoreBase86(){
 if(!cloud.missing86||cloud.busy||!current86())return;
 cloud.busy=true;
 try{
  const local=snapshotNow(),r=await cloudCall('sync');
  if(!validCloudSnapshot(r.snapshot)||!Number.isSafeInteger(r.revision)||r.revision<1)throw Error('invalid_snapshot');
  const packed=await encodeBase86(activeCloudProfile,r.revision,r.snapshot);
  if(!current86()||!htEqual(local,snapshotNow()))return;
  if(!confirm(prefs.lang==='pl'?'Zastąpić dane urządzenia kopią z chmury (liczba nawyków: '+r.snapshot.data.habits.length+')? Niezsynchronizowane zmiany zostaną nadpisane. Lokalna kopia zapasowa pozostanie.':prefs.lang==='sk'?'Nahradiť údaje v zariadení návykmi z cloudu ('+r.snapshot.data.habits.length+')? Nesynchronizované zmeny sa prepíšu. Miestna záloha zostane zachovaná.':ct('Replace device data with '+r.snapshot.data.habits.length+' cloud habits? Unsynced changes will be replaced. A local backup will be kept.', 'Замінити місцеві дані хмарною копією ('+r.snapshot.data.habits.length+' звичок)? Несинхронізовані зміни буде замінено. На пристрої залишиться резервна копія.')))return;
  if(!await cloudSaveSnapshot(r.snapshot))throw Error('storage86');
  if(!writeBase86(packed))return;
  cloud.missing86=false;cloud.conflict=null;cloud.storageIssue=false;
  cloudStatus(ct('Cloud copy restored.','Хмарну копію відновлено.'));syncRender()
 }catch(e){cloudStatus(cloudError(e))}finally{cloud.busy=false}
}
async function cloudSync(force=null){
 if(!cloudEnabled||!activeCloudProfile||localStorage.getItem(CLOUD_PROFILE_POINTER)!==activeCloudProfile||!cloud.user||cloud.user.id!==activeCloudProfile||cloud.busy||cloud.paused||readFailed||!navigator.onLine)return;
 
 if(document.visibilityState==='hidden'&&!force)return;
 cloud.busy=true;cloudStatus(ct('Syncing…','Синхронізація…'));
 try{
  await recoveryReady90;
  const meta=await cloudMeta();
  if(!current86())return;
  cloud.storageIssue=false;
  if(!meta){cloud.missing86=true;syncRender();throw Error('missing86')}
  cloud.missing86=false;
  let remote;
  try{remote=await pullChanges(meta)}
  catch(e){
   // Only retry an interrupted read. Never replay a write.
   if(!(e instanceof TypeError||e.status>=500||e.message==='response86'&&e.status===200))throw e;
   await new Promise(resolve=>setTimeout(resolve,550));
   if(!current86()||!navigator.onLine)throw Error('network86');
   try{remote=await cloudCall('sync')}catch(second){if(second instanceof TypeError)throw Error('network86');throw second}
  }
  if(!current86())return;
  // An unchanged reply reuses the already validated base. Compare in place
  // before cloning. Any difference falls through to normal conflict handling.
  if(!force&&!cloud.conflict&&!cloud.paused&&!readFailed&&remote.snapshot===meta.base&&
     remote.revision===meta.revision&&localStorage.getItem(CLOUD_PROFILE_POINTER)===activeCloudProfile){
   const p={...prefs};
   for(const k of cloudDevicePrefs)delete p[k];
   if(JSON.stringify(p)===JSON.stringify(meta.base.preferences)&&JSON.stringify(state)===JSON.stringify(meta.base.data)){
    syncStamp97(meta.revision);
    syncRender();return true
   }
  }
  const local=snapshotNow();
  if(remote.snapshot&&!validCloudSnapshot(remote.snapshot))throw Error('invalid_snapshot');
  if(remote.revision<meta.revision)throw Error('Cloud revision went backwards');
  const remoteData=remote.snapshot||meta.base;
  // Reset wins over offline edits, including pending conflict resolution.
  if(remoteData.data.resetEpoch && remoteData.data.resetEpoch!==local.data.resetEpoch){
   if(cloud.paused||localStorage.getItem(CLOUD_PROFILE_POINTER)!==activeCloudProfile)throw Error('revision_conflict');
   const packed=await encodeBase86(activeCloudProfile,remote.revision,remoteData);
   if(!current86()||!htEqual(snapshotNow(),local))throw Error('revision_conflict');
   applyReset81(remoteData,remote.revision,packed);
   cloudStatus(ct('Account reset synced.','Скидання акаунта синхронізовано.'));return true
  }
  if(cloud.conflict&&!force)return;
  let next=local;
  if(force?.picks){
   const c=cloud.conflict
   if(!c||force.conflict!==c||c.revision!==remote.revision||!htEqual(c.remote,remoteData)||!htEqual(c.local,local)||!htEqual(c.base,meta.base)){
    cloud.conflict=null;syncRender();throw Error('revision_conflict')
   }
   const resolved=htMerge(meta.base,local,remoteData,force.picks)
   if(resolved.conflicts.length)throw Error('revision_conflict')
   next=resolved.snapshot
  }else if(force){if(!cloud.conflict||remote.revision!==cloud.conflict.revision){cloud.conflict=null;throw Error('revision_conflict')}next=force==='remote'?remoteData:local}
  else if(remote.revision!==meta.revision){const merged=htMerge(meta.base,local,remoteData);if(merged.conflicts.length){cloud.conflict={revision:remote.revision,remote:remoteData,local,base:meta.base,paths:merged.conflicts};cloudStatus(ct('Conflict: both devices edited the same item. Nothing overwritten.','Конфлікт: обидва пристрої змінили один запис. Нічого не перезаписано.'));syncRender();return}next=merged.snapshot}
  if(!validCloudSnapshot(next))throw Error('invalid_snapshot');
  // Do not overwrite edits made while the network request was in flight.
  if(cloud.paused||!htEqual(snapshotNow(),local))throw Error('revision_conflict');
  let revision=remote.revision;
  if(!remote.snapshot||!htEqual(next,remote.snapshot)){const r=await pushChanges(remote,next);revision=r.revision}
  const packed=(revision!==meta.revision||!htEqual(next,meta.base))?await encodeBase86(activeCloudProfile,revision,next):null;
  if(!current86())return;
  if(!htEqual(snapshotNow(),local)){
   const concurrent=htMerge(local,snapshotNow(),next);
   if(concurrent.conflicts.length){cloud.conflict={revision,remote:next,paths:concurrent.conflicts};cloudStatus(ct('New edits conflict; no local changes overwritten.','Нові зміни конфліктують; локальні дані не перезаписано.'));syncRender();return}
   if(!await cloudSaveSnapshot(concurrent.snapshot))throw Error('storage86');if(packed&&!writeBase86(packed))return;
   cloud.conflict=null;cloudStatus(ct('New edits pending.','Нові зміни очікують.'));cloudSchedule();return;
  }
  if(cloud.paused)throw Error('Local data changed in another tab');
  if(!await cloudSaveSnapshot(next))throw Error('storage86')
  if(packed&&!writeBase86(packed))return;
  cloud.conflict=null;syncStamp97(revision);syncRender();return true;
 }catch(e){retry92(e);if(e.message==='storage86'||e.message==='reset_local')cloud.storageIssue=true;if(cloud.paused)return;if(e.status===401||e.message==='account_mismatch'){cloud.user=null;cloud.checked=true;syncRender()}cloudStatus(cloudError(e))}finally{cloud.busy=false}
}
function cloudSchedule(){if(!cloudEnabled||!activeCloudProfile||cloud.paused)return;clearTimeout(cloud.timer);cloud.timer=setTimeout(()=>{if(cloud.busy)cloudSchedule();else cloudSync()},1800)}
let cloudCheckInFlight=null,authGeneration=0;
function cloudCheck(){
 if(!navigator.onLine&&activeCloudProfile){
  cloudStatus(ct('Offline · will retry when connected.','Офлайн · повторимо після підключення.'))
  return Promise.resolve(false)
 }
 if(!cloudEnabled)return Promise.resolve(false);if(cloudCheckInFlight)return cloudCheckInFlight;if(cloud.busy)return Promise.resolve(false);cloudCheckInFlight=(async()=>{const prior=cloud.user?.id||null,priorRole=cloud.user?.role;const checked=cloud.checked;let result=false;try{const generation=authGeneration;
 const r=await cloudCall('auth');
 if(generation!==authGeneration||prior!==(cloud.user?.id||null)||cloud.busy)return false;
 const before=cloud.user;
 const modeChanged=cloud.mode!==r.mode;
 cloud.mode=r.mode;cloud.sitekey=r.sitekey;cloud.user=r.user;checkStaff();showNotices(r);
 if(modeChanged&&!r.user&&tab==='settings'&&settingsSection==='account'){if(!r.mode)cloud.formMode='login';cloudRerender()}
 if(before?.id===r.user?.id && (before?.must_change!==r.user?.must_change||before?.backup!==r.user?.backup))syncRender();if(prior!==(cloud.user?.id||null)||priorRole!==cloud.user?.role){document.getElementById('invitePanel')?.close();document.getElementById('accountPanel')?.close();ownerPanel.data=null;ownerPanel.error='';ownerPanel.offset=0;dashboard.selected='';dashboard.page='overview';dashboard.message='';}cloud.checked=true;if(activeCloudProfile&&r.user?.id===activeCloudProfile)result=await cloudSync()===true;else if(!document.querySelector('#ht-cloud-form [name=email]'))cloudStatus(activeCloudProfile?ct('Offline account data · sign in to sync.','Локальні дані акаунта · увійди для синхронізації.'):ct('Local mode.','Локальний режим.'))}catch(e){retry92(e);cloud.checked=true;cloudStatus(ct('Offline · local data available.','Офлайн · локальні дані доступні.'))}if(!checked||prior!==(cloud.user?.id||null)||priorRole!==cloud.user?.role)cloudRerender();return result;})().finally(()=>{cloudCheckInFlight=null});return cloudCheckInFlight;}

async function cloudLeave(){if(cloud.busy)return;if(!confirm(ct('Return to your separate local profile? The account copy stays on this device.','Повернутися до окремого локального профілю? Копія акаунта залишиться на пристрої.')))return;cloud.busy=true;try{if(navigator.onLine&&cloud.user)await cloudCall('auth',{action:'logout'});else if(cloud.user||activeCloudProfile){if(!confirm(ct('Offline: server session cannot be revoked now. Switch locally only?','Офлайн: серверну сесію зараз неможливо відкликати. Перемкнутися лише локально?')))return}cloudSwitch(null)}catch(e){cloudStatus(cloudError(e))}finally{cloud.busy=false}}
function cloudExport(s,which){if(!s)return;downloadJSON(backupEnvelope(s.data,s.preferences),'habit-tracker-'+which+'-'+today()+'.json')}
const ownerPanel={data:null,offset:0,busy:false,error:''};
function cloudIsOwner(){return !!(cloudEnabled&&activeCloudProfile&&cloud.user?.id===activeCloudProfile&&cloud.user.role==='owner')}
function cloudProfileCard(){
 const user=cloud.user?.id===activeCloudProfile?cloud.user:null;
 const title=user?user.display_name:activeCloudProfile?ct('Sign in again','Увійти знову'):cloud.user?ct('Open your account','Відкрити акаунт'):cloudEnabled?ct('Sign in or create an account','Увійти або створити акаунт'):ct('Local profile','Локальний профіль');
 const sub=user?'@'+user.username+(cloudIsOwner()?' · '+ct('Owner','Власник'):''):activeCloudProfile?ct('Your account data stays on this device','Дані акаунта залишаються на пристрої'):cloudEnabled?ct('Sync your habits across devices','Синхронізуй звички між пристроями'):ct('Your habits stay on this device','Звички залишаються на пристрої');
 const initials=user?Array.from(user.display_name.trim()).slice(0,1).join('').toUpperCase():'';
 return `<div class="card ht-profile-card"><button class="ht-profile-main" data-settings-section="account"><span class="ht-profile-avatar">${prefs.avatar84?avatarMarkup84():initials?esc(initials):icon('profile')}</span><span class="ht-profile-copy"><b>${esc(title)}</b><small>${esc(sub)}</small></span><span class="settings-chevron">${icon('chevron')}</span></button>${user?`<div class="ht-profile-status"><span class="ht-profile-dot"></span><span id="ht-cloud-status" role="status">${esc(cloud.status||lastSync97()||ct('Account & Sync','Акаунт і синхронізація'))}</span></div>`:''}</div>`;
}
function cloudOwnerEntry(){return `<button class="settings-row" data-settings-section="owner"><span class="settings-icon" style="--section-color:#8058d5">${icon('owner85')}</span><span class="settings-text"><b>${ct('Owner dashboard','Панель власника')}</b><small>${ct('Users, invitations and system controls','Користувачі, запрошення й система')}</small></span><span class="settings-chevron">${icon('chevron')}</span></button>`}
function ownerRender(){if(tab==='settings'&&settingsSection==='owner')render()}
async function cloudOwnerLoad(offset=0){
 if(!cloudIsOwner()||ownerPanel.busy)return;
 const id=cloud.user.id;ownerPanel.busy=true;ownerPanel.error='';ownerRender();
 try{const r=await cloudCall('admin?'+new URLSearchParams({avatars:dashboard.page==="users"?1:0,offset:Math.max(0,offset),q:dashboard.q,sort:dashboard.sort,filter:dashboard.filter,event:dashboard.event,log:dashboard.log}));if(!cloudIsOwner()||cloud.user.id!==id)return;if(!Array.isArray(r.users)||!r.counts)throw Error('invalid_response');ownerPanel.data=r;ownerPanel.offset=offset;}
 catch(e){ownerPanel.data=null;ownerPanel.error=e.message==='forbidden'?ct('Owner access required.','Потрібні права власника.'):cloudError(e)}
 finally{ownerPanel.busy=false;ownerRender()}
}
async function cloudOwnerRevoke(username){
 if(!cloudIsOwner()||ownerPanel.busy||!ownerPanel.data?.users.some(u=>u.username===username&&u.role==='user'))return;
 if(!confirm(prefs.lang==='pl'?'Zakończyć wszystkie sesje online @'+username+'? Nawyki i konto pozostaną bez zmian.':prefs.lang==='sk'?'Odhlásiť @'+username+' zo všetkých online relácií? Účet a návyky ostanú zachované.':ct('Sign @'+username+' out of all online sessions? Their habits and account will remain.','Завершити всі онлайн-сесії @'+username+'? Звички й акаунт залишаться.')))return;
 const id=cloud.user.id;ownerPanel.busy=true;ownerPanel.error='';ownerRender();let ok=false;
 try{await cloudCall('admin',{action:'revoke_sessions',username});ok=cloudIsOwner()&&cloud.user.id===id;}
 catch(e){ownerPanel.error=cloudError(e)}finally{ownerPanel.busy=false;ownerRender()}
 if(ok)await cloudOwnerLoad(ownerPanel.offset);
}

const dashboard={page:'overview',q:'',sort:'new',filter:'',event:'',log:0,selected:'',message:''};
const panelTitles=()=>({
 overview:ct('Overview','Огляд'),users:ct('Users','Користувачі'),invites:ct('Invitations','Запрошення'),
 news:ct('Announcements','Оголошення'),system:ct('System control','Налаштування системи'),log:ct('Activity log','Журнал подій')
});
const eventNames=()=>({
 set_avatar:lang102('Фото профілю оновлено','Profile photo updated','Profilová fotka aktualizovaná','Zaktualizowano zdjęcie profilowe'),
 remove_avatar:rcText('Фото профілю видалено','Profile photo removed','Profilová fotka odstránená'),
 register:ct('Registered','Реєстрація'),create_invitation:ct('Invitation created','Створено запрошення'),
 revoke_invitation:ct('Invitation revoked','Відкликано запрошення'),revoke_sessions:ct('Sessions ended','Завершено сесії'),
 delete_user:ct('Account deleted','Видалено акаунт'),require_password:ct('Password change required','Запитано зміну пароля'),
 pause:ct('Sync paused','Синхронізацію призупинено'),resume:ct('Sync resumed','Синхронізацію відновлено'),
 suspend:ct('Suspended','Заблоковано'),unblock:ct('Unblocked','Розблоковано'),system:ct('Settings changed','Змінено налаштування'),
 announce:ct('Announcement published','Додано оголошення'),remove_news:ct('Announcement removed','Видалено оголошення')
});
const dashTime=v=>!v?'—':v>4102444800?ct('Indefinite','Безстроково'):new Date(v*1000).toLocaleString(prefs.lang==='pl'?'pl-PL':prefs.lang==='sk'?'sk-SK':prefs.lang==='uk'?'uk-UA':'en-GB',{dateStyle:'medium',timeStyle:'short'});
const dashSize=v=>Number(v||0)<1024?(v||0)+' B':(v/1024).toFixed(1)+' KiB';
const dashOptions=(choices,current)=>Object.entries(choices).map(([key,label])=>`<option value="${esc(key)}" ${String(current)===key?'selected':''}>${esc(label)}</option>`).join('');
function ownerPortrait(u){
 const photo=typeof u.avatar==='string'&&/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(u.avatar)
 return `<span class="ownerPortrait" aria-hidden="true">${photo?'<img alt="" loading="lazy" src="'+esc(u.avatar)+'">':esc(Array.from(u.display_name||u.username||'?')[0].toUpperCase())}</span>`
}
function cloudOwnerView(){
 if(!cloudIsOwner())return '';
 const t=ct,d=ownerPanel.data,ui=dashboard,labels=panelTitles(),events=eventNames();
 const button=(a,label,cls='')=>`<button type="button" class="${cls}" data-dash="${a}">${label}</button>`;
 const menu=Object.entries(labels).map(([k,v])=>button('page-'+k,v,k===ui.page?'current':'')).join('');
 const msg=ownerPanel.error||ui.message||(ownerPanel.busy?t('Loading…','Завантаження…'):'');
 const wrap=content=>`<section class="dash3"><div class="dash-menu">${menu}</div><p role="status" class="hint">${esc(msg)}</p>${content}</section>`;
 if(!d)return wrap(button('reload',t('Refresh','Оновити')));
 const p=d.settings,c=d.counts;
 const card=(title,content)=>`<section class="card"><h2>${title}</h2>${content}</section>`;
 const pair=(k,v)=>`<div class="dash-pair"><span>${k}</span><b>${esc(String(v))}</b></div>`;
 const select=(name,choices,value)=>`<select name="${name}">${dashOptions(choices,value)}</select>`;
 const action=(a,label)=>button(a,label,'settings-action');
 const pager=(n,more,step)=>`<div class="dash-row">${n?button('previous',t('Previous','Назад')):''}<small>${t('Page','Сторінка')} ${1+n/step}</small>${more?button('more',t('Next','Далі')):''}</div>`;
 const submit=label=>`<button class="primary settings-action" type="submit">${label}</button>`;
 const metric=(n,label)=>`<div><strong>${n}</strong><small>${label}</small></div>`;
 if(ui.page==='overview')return wrap(card(labels.overview,`<div class="dash-counts">
 ${metric(c.accounts,t('Accounts','Акаунти'))}${metric(c.active_sessions,t('Sessions','Сесії'))}
 ${metric(c.synced_accounts,t('Synced','Синхронізовано'))}${metric(c.blocked,t('Suspended','Заблоковано'))}
 ${metric(c.invites,t('Active invitations','Активні запрошення'))}${metric(c.new_day,t('New · 24 hours','Нові · 24 год'))}${metric(c.new_month,t('New · 30 days','Нові · 30 днів'))}${metric(c.recent,t('New · 7 days','Нові · 7 днів'))}
 ${metric(c.daily,t('Active · 24 h','Активні · 24 год'))}${metric(dashSize(c.bytes),t('Sync data','Дані синхронізації'))}</div>
 <p class="hint">${t('Activity is recorded from Beta 3. Storage counts sync records, including the latest delta.','Активність фіксується з Beta 3. Обсяг враховує записи синхронізації, включно з останніми змінами.')}</p>
 ${pair(t('Registration','Реєстрація'),[t('Closed','Закрита'),t('Invitation only','За запрошенням'),t('Open','Відкрита')][p.registration])}
 ${p.registration?action('close-signup',t('Close registration','Закрити реєстрацію')):''}
 ${p.maintenance?'<b>'+t('Maintenance is on','Технічні роботи тривають')+'</b>':''}${action('reload',t('Refresh','Оновити'))}`));
 if(ui.page==='users'){
   const u=d.users.find(x=>x.id===ui.selected);
   const blocked=x=>x.blocked>Date.now()/1000;
   const badge=x=>x.role==='owner'?t('Owner','Власник'):x.manager?rcText('Менеджер','Manager','Správca'):blocked(x)?t('Suspended','Заблоковано'):t('User','Користувач');
   if(u)return wrap(button('back',t('‹ Users','‹ Користувачі'))+card(esc(u.display_name),`<div class="ownerPhotoBlock">${ownerPortrait(u)}<b>@${esc(u.username)} · ${badge(u)}</b>
     ${u.role==='user'?(u.sync_revision?button('set_avatar',u.avatar?ct('Replace','Замінити'):ct('Choose photo','Вибрати фото'),'settings-action'):('<small>'+lang102('Фото можна додати після першої синхронізації.','Available after the first sync.','Dostupné po prvej synchronizácii.','Dostępne po pierwszej synchronizacji.')+'</small>')):''}
     ${!u.avatar?' <small>'+rcText('Без фото','No photo','Bez fotky')+'</small>':u.role==='user'?button('remove_avatar',rcText('Видалити фото','Remove photo','Odstrániť fotku'),'settings-action danger'):''}</div>
     ${pair(t('Registered','Реєстрація'),dashTime(u.created_at))}${pair(t('Last active','Остання активність'),dashTime(u.seen))}
     ${pair(t('Revision','Ревізія'),u.sync_revision??'—')}
     ${pair(t('Last sync check','Перевірка синхронізації'),dashTime(u.synced))}
     ${pair(t('Cloud snapshot','Хмарна копія'),dashSize(u.bytes))}${pair(t('Active sessions','Активні сесії'),u.active_sessions)}
     ${pair(t('Registration','Реєстрація'),u.method==='open'?t('Open','Відкрита'):u.method==='invite'||u.invitation?t('Invitation','За запрошенням'):'—')}
     ${u.invitation?pair(t('Invitation','Запрошення'),u.invitation):''}
     ${pair(t('Email · unverified','Пошта · не підтверджено'),u.email||'—')}
     ${u.role!=='user'?'':`
     ${managerButton(u)}
     ${blocked(u)?pair(t('Until','До'),dashTime(u.blocked))+action('unblock',t('Unblock','Розблокувати')):
       `<label>${t('Suspension','Строк блокування')}${select('period',{1:t('1 day','1 день'),7:t('7 days','7 днів'),30:t('30 days','30 днів'),0:t('Indefinite','Безстроково')},1)}</label>${action('suspend',t('Suspend account','Заблокувати акаунт'))}`}
     ${u.paused?action('resume',t('Resume sync','Відновити синхронізацію')):action('pause',t('Pause sync','Призупинити синхронізацію'))}
     ${u.must_change?'<p>'+t('Password change required','Потрібно змінити пароль')+'</p>':action('require_password',t('Require password change','Вимагати зміну пароля'))}
     ${u.active_sessions?`<button class="settings-action" data-cloud="owner-revoke" data-username="${esc(u.username)}">${t('Sign out all sessions','Завершити всі сесії')}</button>`:''}
     <button class="settings-action danger" data-cloud="delete-user" data-uid="${esc(u.id)}">${t('Delete user','Видалити користувача')}</button>`}`));
   return wrap(card(labels.users,`<form data-dform="search">
     <input type="search" name="q" aria-label="${t('Search','Пошук')}" value="${esc(ui.q)}" placeholder="${t('Name or username','Ім’я або логін')}" maxlength="80">
     <div class="dash-row">${select('filter',{'':t('Everyone','Усі'),active:t('Not suspended','Без блокування'),blocked:t('Suspended','Заблоковані'),owner:t('Owners','Власники'),user:t('Users','Користувачі')},ui.filter)}
     ${select('sort',{new:t('Newest','Спершу нові'),old:t('Oldest','Спершу давні'),seen:t('Activity','Активність'),name:t('Username','Логін')},ui.sort)}</div>${submit(t('Search','Знайти'))}</form>
     ${d.users.map(x=>button('show-'+x.id,`${ownerPortrait(x)}<span><b>${esc(x.display_name)}</b><small>@${esc(x.username)} · ${t("Rev.","Рев.")} ${Number.isSafeInteger(x.sync_revision)?x.sync_revision:"—"}</small></span><small>${badge(x)} ›</small>`,'dash-person')).join('')||t('No results','Нічого не знайдено')}
     ${pager(ownerPanel.offset,d.has_more,50)}`));
 }
 if(ui.page==='system'){
   const toggle=(k,label)=>`<label class="dash-pair">${label}<input type="checkbox" name="${k}" ${p[k]?'checked':''}></label>`;
   const cap=(k,label,max)=>`<label>${label}<input required type="number" name="${k}" min="0" max="${max}" value="${p[k]}"></label>`;
   return wrap(card(labels.system,`<form data-dform="system">
    <label>${t('Registration','Реєстрація')}${select('registration',{2:t('Open','Відкрита'),1:t('Invitation only','За запрошенням'),0:t('Closed','Закрита')},p.registration)}</label>
    <small>${t('Closing signup keeps existing accounts active.','Закриття реєстрації зберігає доступ для наявних акаунтів.')}</small>
    ${toggle('maintenance',t('Maintenance mode','Технічні роботи'))}
    ${toggle('sync',t('Cloud sync','Хмарна синхронізація'))}
    <p class="hint">${t('Maintenance pauses registration and user sync. Local tracking and owner access continue. Zero means unlimited. Lowering the session cap signs out older sessions.','Технічні роботи призупиняють реєстрацію та синхронізацію користувачів. Локальні звички й доступ власника зберігаються. 0 — без обмежень. Зменшення ліміту завершить старі сесії.')}</p>
    ${cap('users_cap',t('Total accounts, including owners','Усього акаунтів разом із власниками'),1000000)}
    ${cap('sessions_cap',t('Sessions per user','Сесій на користувача'),100)}
    <label>${t('Invitation lifetime in days','Строк дії запрошення у днях')}${select('days',{0:t('No expiry','Без строку'),1:'1',7:'7',30:'30',90:'90',365:'365'},p.days)}</label>
    ${submit(t('Save settings','Зберегти налаштування'))}</form>`));
 }
 if(ui.page==='news'){
   const local=n=>{const x=new Date(Date.now()+n*60000);return new Date(+x-x.getTimezoneOffset()*60000).toISOString().slice(0,16)};
   return wrap(card(labels.news,`<form data-dform="announce">
    ${select('kind',noticeTypes(),'info')}
    ${['uk','en'].map(k=>`<label>${k==='uk'?'Заголовок':'Title'}<input name="${k}" required maxlength="90"></label>
      <label>${k==='uk'?'Текст':'Message'}<textarea name="body_${k}" rows="3" required maxlength="600"></textarea></label>`).join('')}
    <label>${t('Start · local time','Початок · місцевий час')}<input type="datetime-local" required name="starts" value="${local(0)}"></label>
    <label>${t('End','Завершення')}<input type="datetime-local" required name="ends" value="${local(1440)}"></label>
    <label class="dash-pair">${t('Allow dismissal','Можна закрити')}<input type="checkbox" name="closable" checked></label>
    ${submit(t('Publish or schedule','Опублікувати за розкладом'))}</form>
    ${d.news.map(n=>`<article><b>${esc(n[prefs.lang]||n.en)}</b><small>${dashTime(n.starts)} – ${dashTime(n.ends)}</small>${action('remove-'+n.id,t('Remove','Зняти з публікації'))}</article>`).join('')}`));
 }
 return wrap(card(labels.log,`<p class="hint">${t('Last 90 days','Останні 90 днів')}</p><form data-dform="events">${select('event',{'':t('All events','Усі події'),...events},ui.event)}${submit(t('Apply','Застосувати'))}</form>
 ${d.events.map(x=>`<article><b>${esc(events[x.action]||x.action)}</b><small>${dashTime(x.at)} ${x.action==='system'?'':'· '+esc(x.subject)}</small></article>`).join('')||t('No events yet','Подій ще немає')}
 ${pager(ui.log,d.older,25)}`));
}
async function dashWrite(body){
 if(!cloudIsOwner()||ownerPanel.busy)return;
 ownerPanel.busy=true;
 try{
   await cloudCall('admin',body);
   dashboard.message=ct('Saved','Збережено');
   ownerPanel.busy=false;
   await cloudOwnerLoad(ownerPanel.offset);
   if(['announce','remove_news','system'].includes(body.action))cloudCheck();
 }catch(e){ownerPanel.busy=false;ownerPanel.error=['remove_avatar','set_avatar'].includes(body.action)&&e.status===409?rcText('Дані змінилися. Відкрий картку знову й перевір фото.','Data changed. Reopen the profile and check the photo.','Údaje sa zmenili. Znova otvor profil a skontroluj fotku.'):ct('Could not save. Refresh and check the values.','Не вдалося зберегти. Онови дані та перевір значення.');ownerRender()}
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-dash]');if(!b||ownerPanel.busy||!cloudIsOwner())return;
 const a=b.dataset.dash,ui=dashboard;ui.message='';
 if(a==='close-signup'){
   const {maintenance,sync,users_cap,sessions_cap,days,revision}=ownerPanel.data.settings;
   if(confirm(ct('Close registration? Existing users can still sign in.','Закрити реєстрацію? Наявні користувачі зможуть входити.')))return dashWrite({action:'system',registration:0,maintenance,sync,users_cap,sessions_cap,days,revision});
   return;
 }
 if(a==='page-invites')return openInvites();
 if(a.startsWith('page-')){ui.page=a.slice(5);ui.selected='';ui.log=0;return cloudOwnerLoad(0)}
 if(a==='reload')return cloudOwnerLoad(ownerPanel.offset);
 if(a==='back'||a.startsWith('show-')){if(ownerPanel.error){ui.selected='';return cloudOwnerLoad(ownerPanel.offset)}ui.selected=a==='back'?'':a.slice(5);ownerRender();return}
 if(['previous','more'].includes(a)){
   const n=a==='previous'?-1:1;
   if(ui.page==='log'){ui.log=Math.max(0,ui.log+25*n);return cloudOwnerLoad(0)}
   return cloudOwnerLoad(Math.max(0,ownerPanel.offset+50*n));
 }
 if(a.startsWith('remove-')){
   if(confirm(ct('Remove this announcement?','Зняти оголошення?')))dashWrite({action:'remove_news',id:a.slice(7)});
   return;
 }
 const u=ownerPanel.data.users.find(x=>x.id===ui.selected);
 if(!u||u.role!=='user')return;
 if(a==='set_avatar'&&ownerTarget102(u))return choose84('avatar84',u)
 if(a==='remove_avatar'){
   if(!u.avatar||!confirm(rcText('Видалити фото профілю @','Remove the profile photo of @','Odstrániť profilovú fotku @')+u.username+'? '+rcText('Акаунт і звички залишаться.','The account and habits will stay intact.','Účet aj návyky zostanú zachované.')))return
   return dashWrite({action:a,id:u.id,username:u.username,revision:u.sync_revision})
 }
 if(!confirm(b.textContent+' · @'+u.username+'?'))return;
 dashWrite({action:a,id:u.id,days:Number(document.querySelector('.dash3 [name=period]')?.value||0)});
});
document.addEventListener('submit',e=>{
 const f=e.target;if(!f.dataset.dform)return;e.preventDefault();
 if(!cloudIsOwner()||ownerPanel.busy)return;
 const v=Object.fromEntries(new FormData(f)),act=f.dataset.dform;
 dashboard.message='';
 if(act==='search'){Object.assign(dashboard,v);return cloudOwnerLoad(0)}
 if(act==='events'){dashboard.event=v.event;dashboard.log=0;return cloudOwnerLoad(0)}
 if(!confirm(ct('Apply these changes to this environment?','Застосувати зміни до цього середовища?')))return;
 if(act==='system')return dashWrite({action:act,registration:Number(v.registration),maintenance:+!!v.maintenance,sync:+!!v.sync,users_cap:+v.users_cap,sessions_cap:+v.sessions_cap,days:+v.days,revision:ownerPanel.data.settings.revision});
 if(act==='announce')dashWrite({...v,action:act,starts:Date.parse(v.starts)/1000,ends:Date.parse(v.ends)/1000,closable:+!!v.closable});
});


function lang102(uk,en,sk,pl){return ({uk,en,sk,pl})[prefs.lang]||en}
function photoNotice102(){return lang102('Власник застосунку може переглядати, змінювати й видаляти фото профілю.','The app owner can view, change and remove your profile photo.','Vlastník aplikácie môže zobraziť, zmeniť a odstrániť tvoju profilovú fotku.','Właściciel aplikacji może oglądać, zmieniać i usuwać Twoje zdjęcie profilowe.')}
function ownerTarget102(u){
 return cloudIsOwner()&&!ownerPanel.busy&&tab==='settings'&&settingsSection==='owner'&&dashboard.page==='users'&&dashboard.selected===u.id&&u.role==='user'&&u.sync_revision>0&&ownerPanel.data?.users.some(x=>x.id===u.id&&x.username===u.username)&&!document.documentElement.hasAttribute('data-ht83-mask')
}
function emailField102(id,value=''){
 const label=lang102('Електронна пошта','Email','E-mail','E-mail')
 const hint=lang102('Адресу бачить власник застосунку. Вона не використовується для входу чи відновлення доступу.','The app owner can see this address. It is not used for sign-in or recovery.','Adresu vidí vlastník aplikácie. Neslúži na prihlásenie ani obnovenie prístupu.','Adres widzi właściciel aplikacji. Nie służy do logowania ani odzyskiwania dostępu.')
 return `<label>${label}<input type="email" name="email" maxlength="254" autocomplete="email" autocapitalize="none" spellcheck="false" inputmode="email" aria-describedby="${id}" value="${esc(value)}"></label><small id="${id}" class="contactHint102">${hint}</small>`
}
function cloudAccountView(){
 const status=`<p id="ht-cloud-status" class="hint" role="status">${esc(cloud.status||lastSync97()||ct('Checking…','Перевірка…'))}</p>`;
 if(!cloudEnabled)return `<div class="card pref-group"><b>${ct('Local mode','Локальний режим')}</b><p class="hint">${ct('Your local habits work normally here. Cloud accounts are available on the official Cloudflare site. To move your data, export a backup here and import it on the new site.','Локальні звички працюють як завжди. Хмарні акаунти доступні на офіційному сайті Cloudflare. Для перенесення даних експортуй тут резервну копію та імпортуй її на новому сайті.')} </p><a class="settings-link" href="https://habit-tracker-cloud.pages.dev/" target="_blank" rel="noopener noreferrer">${ct('Open official site','Відкрити офіційний сайт')}</a><p class="hint">${ct('Back up before moving. Different sites have separate local storage.','Перед перенесенням зроби резервну копію. Різні сайти мають окремі локальні сховища.')}</p></div>`;
 const localInfo=`<p class="hint">${ct('Local mode needs no account. Account data is stored separately from your local profile. Synced habits, history and preferences are stored on Cloudflare; account metadata is visible to the owner. Save a one-time backup code for account recovery. Keep a JSON backup and do not sync sensitive personal data.','Локальний режим не потребує акаунта. Дані акаунта зберігаються окремо від локального профілю. Синхронізовані звички, історія й налаштування зберігаються в Cloudflare; метадані акаунта доступні власнику. Збережи одноразовий резервний код для відновлення доступу. Зберігай JSON-копію та не синхронізуй чутливі особисті дані.')}</p>${location.hostname!=='habit-tracker-cloud.pages.dev'?`<p class="hint">${ct('Preview: test accounts and data are separate from the public site.','Preview: тестові акаунти й дані відокремлені від публічного сайту.')}</p>`:''}`;
 if(activeCloudProfile&&cloud.user?.id===activeCloudProfile){const c=cloud.conflict;return `<div class="card pref-group acct84">${identity84(cloud.user)}${status}${cloud.user.must_change?'<p class="danger">'+cloudError(new Error('change_required'))+'</p>':cloud.user.backup===false?'<p class="hint">'+ct('Save a backup code in Manage account before you lose access.','Створи й збережи резервний код у розділі «Керування акаунтом».')+'</p>':''}<button class="settings-action" data-vault92>${ct('Storage & sync','Сховище й синхронізація')}</button><button class="settings-action" data-cloud="manage">${ct("Manage account","Керування акаунтом")}</button>${cloud.missing86?'<button class="settings-action" data-cloud="restore86">'+ct('Restore from cloud','Відновити з хмари')+'</button>':''}<button class="primary settings-action" data-cloud="sync">${ct('Sync now','Синхронізувати зараз')}</button><button class="settings-action" data-cloud="leave">${ct('Sign out / local profile','Вийти / локальний профіль')}</button><details><summary>${ct('Storage and privacy','Зберігання даних і приватність')}</summary>${localInfo}</details></div>${c?`<div class="card pref-group"><b>${ct('Sync conflict','Конфлікт синхронізації')}</b><p class="hint">${ct('Export both copies before resolving. Choose which copy to keep; the other will not be merged automatically.','Експортуй обидві копії. Обери, яку зберегти; інша не об’єднається автоматично.')}</p><p class="hint">${esc(c.paths.length)} ${ct('conflicting items','конфліктних записів')}</p>${choices92(c)}<button data-cloud="export-local" class="settings-action">${ct('Export device copy','Експорт копії пристрою')}</button><button data-cloud="export-remote" class="settings-action">${ct('Export cloud copy','Експорт хмарної копії')}</button><button data-cloud="keep-local" class="settings-action">${ct('Keep device copy','Зберегти копію пристрою')}</button><button data-cloud="keep-remote" class="settings-action">${ct('Keep cloud copy','Зберегти хмарну копію')}</button></div>`:''}`}
 if(!activeCloudProfile&&cloud.user)return `<div class="card pref-group"><b>${ct('Local profile','Локальний профіль')}</b>${status}${cloud.user.must_change?'<p class="danger">'+cloudError(new Error('change_required'))+'</p>':cloud.user.backup===false?'<p class="hint">'+ct('Save a backup code in Manage account before you lose access.','Створи й збережи резервний код у розділі «Керування акаунтом».')+'</p>':''}<button class="settings-action" data-cloud="manage">${ct('Manage account','Керування акаунтом')}</button><button data-cloud="open" class="primary settings-action">${ct('Open account','Відкрити акаунт')} @${esc(cloud.user.username)}</button><button class="settings-action" data-cloud="leave">${ct('Sign out','Вийти')}</button>${localInfo}</div>`;
 const reg=cloud.formMode==='register'&&!activeCloudProfile&&!!cloud.mode;
 if(reg&&cloud.mode===2)queueMicrotask(mountSignup);
 const signupLabel=ct('Create account','Створити акаунт');
 const login=ct('Sign in','Увійти')

 return `<div class="card pref-group auth102">
 ${activeCloudProfile?'<b>'+ct('Sign in to your account again','Увійди до свого акаунта знову')+'</b>':cloud.mode?`<div class="modes102">${[login,signupLabel].map((label,i)=>`<button type="button" aria-pressed="${i===Number(reg)}" ${i===Number(reg)?'':'data-cloud="switch-form"'}>${label}</button>`).join('')}</div>`:'<b>'+login+'</b>'}
 <form id="ht-cloud-form" class="cloud-form">
 <label>${ct('Username','Логін')}<input name="username" required pattern="[A-Za-z0-9_]{3,32}" maxlength="32" autocapitalize="none" spellcheck="false" autocorrect="off" autocomplete="username" ${reg?'aria-describedby="ht-available"':''}></label>
 ${reg?`<small id="ht-available" aria-live="polite">${ct('3–32 letters A–Z, digits or underscores','3–32 символи, латиниця, цифри або _')}</small>`:''}
 ${reg?emailField102('signupContact102'):''}
 <label>${reg?ct('Password (8+ characters)','Пароль (від 8 символів)'):lang102('Пароль','Password','Heslo','Hasło')}${secretControl(`<input name="password" type="password" spellcheck="false" autocapitalize="none" autocorrect="off" required minlength="8" maxlength="128" autocomplete="${reg?'new-password':'current-password'}">`)}</label>
 ${reg?'<small id="ht-strength" aria-live="polite"></small>':''}
 ${reg&&cloud.mode===1?`<label>${ct('Invitation code','Код запрошення')}${secretControl(`<input name="invitation" placeholder="HT-…" type="password" spellcheck="false" autocapitalize="none" autocorrect="off" required maxlength="256" autocomplete="off">`)}</label>`:''}
 ${reg&&cloud.mode===2?'<div data-bot></div>':''}
 ${reg||!activeCloudProfile?`<small id="ht-cloud-status" role="status" aria-live="polite"></small>`:status}
 <button type="submit" class="primary settings-action">${reg?signupLabel:login}</button>
 ${!reg&&device83.supported()?`<button type="button" class="settings-action" data-use-key>${ct('Sign in with passkey','Увійти з ключем доступу')}</button><small>${ct('Enter your username. For two steps, also enter your password before tapping the passkey button.','Вкажи логін. Для двох кроків також введи пароль перед натисканням кнопки ключа.')}</small>`:''}
 </form>
 ${reg?'':`<button class="forgot102" data-cloud="forgot">${ct('Forgot password?','Забули пароль?')}</button>`}
 ${activeCloudProfile?`<button data-cloud="leave" class="settings-action">${ct('Return to local profile','До локального профілю')}</button>`:!cloud.mode?`<p class="hint">${cloud.mode===0?ct('Registration is closed.','Реєстрацію закрито.'):ct('Connect to check registration availability.','Підключись до мережі, щоб перевірити доступність реєстрації.')}</p>`:''}
 <details><summary>${ct('Storage and privacy','Зберігання даних і приватність')}</summary><p class="hint">${photoNotice102()}</p>${localInfo}</details></div>`;

}
document.addEventListener('submit',e=>{if(e.target.id==='ht-cloud-form')cloudAuth(e)});
document.addEventListener('click',async e=>{const button=e.target.closest('[data-cloud]');if(!button)return;const a=button.dataset.cloud;if(a==='password90'||a==='manage'||a==='forgot'||a==='delete-user'){accountPanel(a,button.dataset.uid);return}if(a==='switch-form'){if(cloud.busy)return;const loginName=document.querySelector('#ht-cloud-form [name=username]')?.value||'';cloud.formMode=cloud.formMode==='login'?'register':'login';cloudRerender();const field=document.querySelector('#ht-cloud-form [name=username]');if(field)field.value=loginName}else if(a==='restore86'){await restoreBase86()}else if(a==='sync'){await cloudCheck()}else if(a==='leave'){await cloudLeave()}else if(a==='invitations'){openInvites()}else if(a==='owner-refresh'){await cloudOwnerLoad(ownerPanel.offset)}else if(a==='owner-prev'){await cloudOwnerLoad(Math.max(0,ownerPanel.offset-50))}else if(a==='owner-next'){await cloudOwnerLoad(ownerPanel.offset+50)}else if(a==='owner-revoke'){await cloudOwnerRevoke(button.dataset.username)}else if(a==='open'){if(cloud.busy)return;cloud.busy=true;try{await cloudOpenAccount(cloud.user)}catch(err){cloudStatus(cloudError(err))}finally{cloud.busy=false}}else if(a==='export-local')cloudExport(snapshotNow(),'device');else if(a==='export-remote')cloudExport(cloud.conflict?.remote,'cloud');else if(a==='keep-local'||a==='keep-remote'){if(!cloud.conflict||cloud.busy)return;cloudExport(snapshotNow(),'device-before-resolution');cloudExport(cloud.conflict.remote,'cloud-before-resolution');if(confirm(ct('Keep the selected copy? Both copies were offered for download; confirm they are saved.','Зберегти вибрану копію? Обидві копії запропоновано завантажити; підтвердь, що вони збережені.')))await cloudSync(a==='keep-local'?'local':'remote')}});
window.addEventListener('online',()=>{cancel92();cloudCheck()});window.addEventListener('offline',()=>cloudStatus(ct('Offline · will retry when connected.','Офлайн · повторимо після підключення.')));
window.addEventListener('storage',e=>{if(e.key===CLOUD_PROFILE_POINTER)location.reload();else if(activeCloudProfile&&e.key===key&&e.newValue&&JSON.parse(e.newValue).resetEpoch!==state.resetEpoch){cloud.paused=true;location.reload()}else if(activeCloudProfile&&[key,PREF_KEY,cloudMetaKey].includes(e.key)){cloud.paused=true;cloudStatus(ct('Another tab changed data. Reload before syncing.','Інша вкладка змінила дані. Онови сторінку перед синхронізацією.'))}});
if(cloudEnabled){setInterval(()=>{if(document.visibilityState==='visible'&&!cloud.busy)cloudCheck()},45000);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')cloudCheck()})}

/* v0.7.6 beta 2 — pull to refresh, using the same conflict-safe sync path. */
function bindCloudPullRefresh(){

 const main=document.querySelector('main');if(!main)return;
 const pill=document.createElement('div');pill.className='ht-pull-refresh';pill.hidden=true; pill.setAttribute('role','status');pill.setAttribute('aria-live','polite');
 pill.innerHTML='<span class="ht-pull-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 7v5h-5M4 17v-5h5"/><path d="M6.4 8a6.5 6.5 0 0 1 10.7-2L20 12M4 12l2.9 6A6.5 6.5 0 0 0 17.6 16"/></svg></span><span class="ht-pull-label"></span>';
 document.body.append(pill);const label=pill.querySelector('.ht-pull-label');
 let gesture=null,running=false,released=false,hideTimer,settleTimer,showTimer;
 const syncEnabled=()=>!!(cloudEnabled&&activeCloudProfile);
 const threshold=96;
 const edgeMotion86=()=>prefs.motion!=='reduced'&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
 const blocked=()=>!!document.querySelector('dialog[open], #onboarding:not([hidden]), #launchSplash:not([hidden])');
 function move(distance,held=false){
  clearTimeout(settleTimer);
  main.classList.toggle('edge-held',held);
  main.classList.toggle('edge-return',!held);
  main.style.transform=distance&&edgeMotion86()?'translate3d(0,'+distance+'px,0)':'';
  if(!held&&!distance)settleTimer=setTimeout(()=>main.classList.remove('edge-return'),500);
 }
 function show(text,phase,offset){
  clearTimeout(hideTimer);
  const pull=phase==='pull'||phase==='ready';
  pill.hidden=false;
  pill.classList.toggle('edge-held',pull);
  pill.style.transform='translate(-50%,-50%) translateY('+(edgeMotion86()?offset/2:34)+'px)';
  pill.style.opacity=pull?String(Math.min(1,Math.max(0,(offset-25)/23))):'1';
  if(pill.dataset.phase!==phase){pill.dataset.phase=phase;label.textContent=text}
 }
 function hide(){
  clearTimeout(hideTimer);clearTimeout(showTimer);
  move(0);
  if(pill.hidden)return;
  pill.classList.remove('edge-held');
  pill.style.opacity='0';if(edgeMotion86())pill.style.transform='translate(-50%,-50%) translateY(8px)';
  hideTimer=setTimeout(()=>{pill.hidden=true;delete pill.dataset.phase},410);
 }
 function cancel(){
  const active=gesture?.edge;
  gesture=null;
  if(active&&!running)hide()
 }
 async function refresh(){
  if(running)return;running=true;released=false;const start=performance.now();
  // Hold a stable pocket until the result or an intentional scroll.
  move(68);show(ct('Syncing…','Синхронізація…'),'syncing',68);
  let phase='error',text;
  try{
   if(!navigator.onLine)text=ct('Offline · data saved locally','Офлайн · дані збережено локально');
   else if(cloud.paused)text=ct('Reload this tab to sync','Онови сторінку для синхронізації');
   else if(readFailed)text=ct('Local data error','Помилка читання даних');
   else if(cloud.conflict)text=ct('Conflict · open Account & Sync','Конфлікт · відкрий налаштування акаунта');
   else if(cloud.busy&&!cloudCheckInFlight)text=ct('Sync in progress · try again','Синхронізація триває · повтори спробу');
   else if(await cloudCheck()){phase='done';text=ct('Up to date','Дані оновлено');}
   else if(cloud.conflict)text=ct('Conflict · open Account & Sync','Конфлікт · відкрий налаштування акаунта');
   else if(cloud.missing86)text=ct('Restore in Account & Sync','Відкрий «Акаунт і синхронізація»');
   else if(cloud.storageIssue)text=ct('Check device storage','Перевір вільне місце');
   else if(!cloud.user||cloud.user.id!==activeCloudProfile)text=ct('Check Account & Sync','Перевір налаштування акаунта');
   else text=ct('Sync not completed · try again','Синхронізацію не завершено · повтори спробу');
  }catch{ text=ct('Sync not completed · try again','Синхронізацію не завершено · повтори спробу'); }
  finally{
   const finish=()=>{
    running=false;
    if(document.hidden||blocked()){hide();return}
    show(text,phase,68);
    showTimer=setTimeout(hide,phase==='done'?580:1100)
   };
   setTimeout(finish,Math.max(0,420-(performance.now()-start)));
  }
 }
 function releaseSync(){
  if((running||pill.dataset.phase==='done'||pill.dataset.phase==='error')&&!released){
   released=true;
   move(0);

  }
 }
 main.addEventListener('scroll',()=>{if(main.scrollTop>1)releaseSync()},{passive:true})
 main.addEventListener('touchstart',e=>{
  cancel();
  if(running||e.touches.length!==1||blocked()||e.target.closest('input,textarea,select,[contenteditable],.sort-handle,[data-drag],.svg-choice-scroll'))return;
  if(!pill.hidden)hide();
  const top=main.scrollTop<=1,bottom=main.scrollTop+main.clientHeight>=main.scrollHeight-1;
  if(!top&&!bottom)return;
  const p=e.touches[0],r=main.getBoundingClientRect();
  pill.style.left=(r.left+r.width/2)+'px';
  gesture={x:p.clientX,y:p.clientY,id:p.identifier,top,bottom,edge:0,ready:false}
 },{passive:true});
 main.addEventListener('touchmove',e=>{
  const g=gesture;if(!g||running)return;
  if(e.defaultPrevented){cancel();return}
  const p=e.touches[0];
  if(e.touches.length!==1||p.identifier!==g.id||!e.cancelable){cancel();return}
  const dx=p.clientX-g.x,dy=p.clientY-g.y;
  if(!g.edge){
   if(Math.abs(dy)<1&&Math.abs(dx)<1)return;
   if(Math.abs(dx)>=Math.abs(dy)||blocked()||(dy>0?!g.top:!g.bottom)){cancel();return}
   g.edge=dy>0?1:-1
  }
  const distance=Math.max(0,dy*g.edge);
  const sync=g.edge===1&&syncEnabled();
  if(!edgeMotion86()&&!sync){cancel();return}
  e.preventDefault();
  const travel=(sync?122:74)*(1-Math.exp(-distance/(sync?123:126)));
  const offset=travel;
  move(offset*g.edge,true);
  g.ready=sync&&distance>=threshold;
  if(!sync)return;
  pill.style.setProperty('--angle',Math.min(1,distance/threshold)*210+'deg');
  show(g.ready?ct('Release to sync','Відпусти, щоб синхронізувати'):ct('Pull to sync','Потягни, щоб синхронізувати'),g.ready?'ready':'pull',offset);
 },{passive:false});
 main.addEventListener('touchend',e=>{
  if(!gesture)return;
  const ready=gesture.ready&&e.touches.length===0&&!blocked();
  if(!ready){cancel();return}
  gesture=null;refresh()
 },{passive:true});
 main.addEventListener('touchcancel',cancel,{passive:true});
 window.addEventListener('resize',()=>{cancel();releaseSync()});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){cancel();releaseSync();if(!running)hide()}})
}
// Delta v2: [path,value] sets a property; [path] removes an object key.
// Apply only to a detached JSON tree at the exact acknowledged revision.
function applyDelta(tree, ops) {
  if (!Array.isArray(ops) || !ops.length || ops.length>4096) throw Error('invalid_snapshot');
  for (const op of ops) {
    if (!Array.isArray(op) || ![1,2].includes(op.length)) throw Error('invalid_snapshot');
    const path=op[0];
    if (!Array.isArray(path) || !path.length || path.length>32 ||
        !['data','preferences'].includes(path[0])) throw Error('invalid_snapshot');
    let target=tree;
    for (let i=0;i<path.length;i++) {
      const key=path[i];
      if (!target || typeof target!=='object') throw Error('invalid_snapshot');
      if (Array.isArray(target)) {
        if (!Number.isInteger(key) || key<0 || key>=target.length) throw Error('invalid_snapshot');
      } else if (typeof key!=='string' || key.length>1000 ||
                 ['__proto__','constructor','prototype'].includes(key)) throw Error('invalid_snapshot');
      if (i<path.length-1) {
        if (!Object.hasOwn(target,key)) throw Error('invalid_snapshot');
        target=target[key];
      } else if (op.length===2) {
        target[key]=op[1];
      } else {
        if (Array.isArray(target) || !Object.hasOwn(target,key)) throw Error('invalid_snapshot');
        delete target[key];
      }
    }
  }
  return tree;
}

function diffSnapshot(base,next) {
  const ops=[];
  function visit(a,b,path) {
    if (a===b || ops.length>4096) return;
    if (!a || !b || typeof a!=='object' || typeof b!=='object' ||
        Array.isArray(a)!==Array.isArray(b) || (Array.isArray(a) && a.length!==b.length)) {
      ops.push([path,b]);
    } else if (Array.isArray(a)) {
      for(let i=0;i<a.length;i++) visit(a[i],b[i],[...path,i]);
    } else {
      for(const k of htKeys(a,b)) {
        if (!htOwn(b,k)) ops.push([[...path,k]]);
        else visit(a[k],b[k],[...path,k]);
        if(ops.length>4096) break;
      }
    }
  }
  visit(base,next,[]);
  return ops;
}

async function pullChanges(meta) {
  const result=await cloudCall('sync?since='+meta.revision);
  if (result.unchanged && result.revision===meta.revision && meta.revision>0)
    return {...result,snapshot:meta.base};
  if (result.delta) {
    if (result.revision===meta.revision+1) {
      try {
        const snapshot=applyDelta(htClone(meta.base),result.delta);
        if (validCloudSnapshot(snapshot)) return {...result,snapshot};
      } catch { /* retry with the complete legacy snapshot */ }
    }
    return cloudCall('sync');
  }
  return result;
}

async function pushChanges(remote,next) {
  const baseRevision=remote.revision;
  const snapshot=htClone(next);
  if(remote.protocol===2 && remote.snapshot && baseRevision>0) {
    const delta=diffSnapshot(remote.snapshot,snapshot);
    if(delta.length && delta.length<=4096) {
      const bytes=new TextEncoder().encode(JSON.stringify(delta)).length;
      if(bytes<=131072 && bytes<new TextEncoder().encode(JSON.stringify(snapshot)).length)
        return cloudCall('sync',{baseRevision,delta});
    }
  }
  return cloudCall('sync',{baseRevision,snapshot});
}

// Invitation codes live only in this dialog and are discarded on close.
function openInvites() {
  if(!cloudIsOwner() || document.getElementById('invitePanel'))return;
  const uid=cloud.user.id;
  const box=document.createElement('dialog');
  box.id='invitePanel';
  box.setAttribute('aria-labelledby','inviteHeading');
  const tr=ct;
  const date=n=>new Date(n*1000).toLocaleString(prefs.lang==='pl'?'pl-PL':prefs.lang==='sk'?'sk-SK':prefs.lang==='uk'?'uk-UA':'en-GB',
    {day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});
  box.innerHTML=`<header><h2 id="inviteHeading">${tr('Invitations','Запрошення')}</h2>
    <button data-inv="close" aria-label="${tr('Close','Закрити')}">×</button></header>
    <form>
      <label>${tr('Label','Назва')}<input name="label" maxlength="60" required autocomplete="off" placeholder="${tr('Friends','Друзі')}"></label>
      <div class="inv-grid">
        <label>${tr('Uses (1–100)','Кількість (1–100)')}<input name="limit" type="number" inputmode="numeric" min="1" max="100" value="1" required></label>
        <label>${tr('Expires in','Строк дії')}<select name="days">${[1,7,30,90,365,0].map(n=>`<option value="${n}" ${n===(ownerPanel.data?.settings?.days??7)?'selected':''}>${!n?tr('Never','Без строку'):n===1?tr('1 day','1 день'):n+tr(' days',' днів')}</option>`).join('')}</select></label>
      </div>
      <button type="submit" class="settings-action primary">${tr('Create invitation','Створити запрошення')}</button>
    </form>
    <section hidden class="inv-secret">
      <b>${tr('Copy now. This code is shown only once.','Скопіюй зараз. Цей код показується лише раз.')}</b>
      <code tabindex="0"></code><div class="inv-grid"><button data-inv="copy">${tr('Copy','Копіювати')}</button>
      <button data-inv="done">${tr('Done','Готово')}</button></div>
    </section>
    <p role="status" class="hint"></p>
    <header><b>${tr('History','Історія')}</b><button data-inv="refresh">${tr('Refresh','Оновити')}</button></header>
    <section class="inv-list"></section>`;
  const get=q=>box.querySelector(q);
  const form=get('form'), secret=get('.inv-secret'), status=get('[role=status]'), list=get('.inv-list');
  let busy=false, offset=0;
  function forget(){get('code').textContent='';secret.hidden=true;form.hidden=false}
  box.onclose=()=>{forget();box.remove()};
  box.oncancel=e=>{if(busy)e.preventDefault()};
  document.body.append(box);
  box.showModal();
  function item(x,now) {
    const expired=x.expires_at && x.expires_at<=now;
    const state=x.revoked_at?tr('Revoked','Відкликано'):expired?tr('Expired','Строк минув'):
      x.uses.length>=x.max_uses?tr('Used up','Вичерпано'):null;
    return `<article><header><b>${esc(x.label)}</b><small>${x.uses.length} / ${x.max_uses}</small></header>
      <small>${state||tr('Active','Активне')} · ${x.expires_at?tr('Expires ','До ')+date(x.expires_at):tr('No expiry','Без строку')}</small>
      <details><summary>${tr('Usage history','Історія використання')}</summary>
      <small>${tr('Created ','Створено ')+date(x.created_at)}</small>
      ${x.revoked_at?'<small>'+tr('Revoked ','Відкликано ')+date(x.revoked_at)+'</small>':''}
      ${x.uses.map(h=>`<small>${h.username?'@'+esc(h.username):tr('Deleted account','Видалений акаунт')} · ${date(h.used_at)}</small>`).join('')||'<small>'+tr('No registrations','Реєстрацій ще немає')+'</small>'}
      </details>
      ${state?'':`<button class="danger" data-inv="revoke" data-id="${esc(x.id)}">${tr('Revoke','Відкликати')}</button>`}</article>`;
  }
  const active=()=>box.open && cloudIsOwner() && cloud.user.id===uid;
  async function request(body=null,page=offset) {
    if(busy||!active())return;
    busy=true;
    form.querySelector('button').disabled=true;
    status.textContent=tr('Loading…','Завантаження…');
    try {
      if(body) {
        const r=await cloudCall('admin',body);
        if(!active())return;
        if(r.code){
          form.hidden=true;
          get('code').textContent=r.code;
          secret.dataset.id=r.id;
          secret.hidden=false;
          box.scrollTop=0;
          form.reset();
        }
      }
      const data=await cloudCall('admin?view=invitations&offset='+page);
      if(!active())return;
      if(!Array.isArray(data.items))throw Error('unsupported');
      offset=page;
      list.innerHTML=(data.items.map(x=>item(x,data.now)).join('') ||
        `<p class="hint">${tr('No invitations yet.','Запрошень ще немає.')}</p>`)+
        (offset?`<button data-inv="prev">${tr('Previous','Назад')}</button>`:'')+
        (data.has_more?`<button data-inv="next">${tr('Next','Далі')}</button>`:'');
      status.textContent='';
    } catch(e) {
      if(e.status===401||e.status===403||e.status===409){box.close();cloudCheck();return}
      status.textContent=tr('Request failed. Refresh history before trying again.','Помилка запиту. Онови історію перед повторною спробою.');
    } finally {busy=false;form.querySelector('button').disabled=false}
  }
  form.onsubmit=e=>{
    e.preventDefault();
    const f=form.elements;
    if(!f.label.value.trim()){f.label.focus();return}
    request({action:'create_invitation',label:f.label.value.trim(),limit:Number(f.limit.value),days:Number(f.days.value)},0);
  };
  box.onclick=async e=>{
    e.stopPropagation();
    const b=e.target.closest('[data-inv]');
    if(!b)return;
    const a=b.dataset.inv;
    if(a==='copy'){
      try {await navigator.clipboard.writeText(get('code').textContent);b.textContent=tr('Copied','Скопійовано')}
      catch {const range=document.createRange();range.selectNodeContents(get('code'));const sel=getSelection();sel.removeAllRanges();sel.addRange(range);status.textContent=tr('Copy the selected code manually.','Скопіюй виділений код вручну.')}
      return;
    }
    if(a==='close' && (!busy||!secret.hidden)){box.close();return}
    if(busy)return;
    if(a==='done'){forget();get('[data-inv=copy]').textContent=tr('Copy','Копіювати');return}
    if(a==='revoke'){
      if(confirm(tr('Revoke this code? Existing accounts will keep access.','Відкликати код? Наявні акаунти збережуть доступ.'))){
        if(b.dataset.id===secret.dataset.id)forget();
        request({action:'revoke_invitation',id:b.dataset.id});
      }
    } else request(null,a==='next'?offset+10:a==='prev'?Math.max(0,offset-10):offset);
  };
  request();
}

// Account controls are separate from habit data and never enter a backup.
async function accountPanel(mode,uid){
  if(document.getElementById('accountPanel'))return;
  const t=ct, forgot=mode==='forgot', deleting=mode==='delete-user';
  const target=deleting&&ownerPanel.data?.users.find(u=>u.id===uid&&u.role==='user');
  if(deleting&&(!cloudIsOwner()||!target))return;
  const account=cloud.user?.id;
  if(!forgot&&(!account||(activeCloudProfile&&activeCloudProfile!==account)))return;
  const box=document.createElement('dialog');
  box.id='accountPanel';box.setAttribute('aria-labelledby','apTitle');
  const title=mode==='password90'?t('Change password','Змінити пароль'):forgot?t('Reset password','Відновити пароль'):deleting?t('Delete user','Видалити користувача'):t('Manage account','Керування акаунтом');
  box.innerHTML=`<header><h2 id="apTitle">${title}</h2><button aria-label="${t('Close','Закрити')}" data-act="close"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></header>
    <p role="status" aria-live="polite"></p><section></section>`;
  const area=box.querySelector('section'),status=box.querySelector('p');
  let busy=false,info;
  const password=()=>field(t('Current password','Поточний пароль'),'password','password','autocomplete="current-password" maxlength="128"');
  const field=(label,name,type='text',attr='autocomplete="off"')=>{
    const input=`<input required type="${type}" name="${name}" ${attr} ${type==='password'?'spellcheck="false" autocapitalize="none" autocorrect="off"':''}>`;
    return `<label>${label}${type==='password'?secretControl(input):input}</label>`;
  };
  const btn=(name,title,cls='')=>`<button type="button" data-act="${name}" class="settings-action ${cls}">${title}</button>`;
  const form=(act,body,label,cls='primary')=>`<form data-form="${act}">${body}<button type="submit" class="settings-action ${cls}">${label}</button></form>`;
  const code=()=>field(t('Code','Код'),'code','password','autocomplete="one-time-code" maxlength="96"');
  const login=()=>field(t('Username','Логін'),'username','text','autocomplete="username" autocapitalize="off" maxlength="32"');
  const next=()=>field(t('New password (8–128 characters)','Новий пароль (8–128 символів)'),'next','password','autocomplete="new-password" minlength="8" maxlength="128"')+
    field(t('Repeat password','Повтори пароль'),'repeat','password','autocomplete="new-password" minlength="8" maxlength="128"');
  const group=(kind,label,content)=>{
    const shapes={code:'M5 3h14v18H5zM9 8h6M9 12h6M9 16h3',password:'M4 10h16v11H4zM7 10V7a5 5 0 0 1 10 0v3M12 14v3',sessions:'M3 4h18v13H3zM12 17v3M8 20h8'}
    return `<details name="account-tools"><summary><span class="toolRC ${kind}"><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" aria-hidden="true"><path d="${shapes[kind]}"/></svg></span><span>${label}</span>${icon('chevron')}</summary><div class="toolBodyRC">${content}</div></details>`
  };
  const call=(action,data={})=>cloudCall('auth',{...data,account,action:'account_'+action});
  const note=message=>{status.textContent=message;box.scrollTop=0};
  const stamp=n=>new Date(n*1000).toLocaleString(prefs.lang==='pl'?'pl-PL':prefs.lang==='sk'?'sk-SK':prefs.lang==='uk'?'uk-UA':'en-GB',{dateStyle:'medium',timeStyle:'short'});
  function draw(){
    if(deleting){
      area.innerHTML=`<b>${esc(target.display_name)} · @${esc(target.username)}</b>
        <p>${t('This permanently removes the cloud account, synced habits and all sessions. Offline copies on devices remain. The invitation stays used.',
        'Хмарний акаунт, синхронізовані звички й усі сесії буде видалено назавжди. Копії на пристроях залишаться. Запрошення не відновиться.')}</p>`+
        form('delete',field(t('Type the username without @','Введи логін без @'),'confirm','text','autocomplete="off" autocapitalize="off" spellcheck="false"')+
        field(t('Your owner password','Твій пароль власника'),'password','password','autocomplete="current-password" maxlength="128"'),
        t('Permanently delete','Видалити назавжди'),'danger')+btn('close',t('Cancel','Скасувати'));
      return;
    }
    if(forgot){
      area.innerHTML=form('reset',login()+`<p>${t('Enter your saved single-use backup code.','Введи збережений одноразовий резервний код.')}</p>`+code()+next(),title);
      const reset=area.querySelector('[data-form=reset]');
      reset.elements.username.value=document.querySelector('#ht-cloud-form [name=username]')?.value||'';
      return;
    }
    const sessions=info.sessions.map(s=>`<article><b>${s.current?t('This session','Поточна сесія'):t('Other session','Інша сесія')}</b>
      <small>${t('Started','Початок')} · ${stamp(s.start)}</small><small>${t('Expires','Завершення')} · ${stamp(s.end)}</small>
      ${s.current?'':btn('end-'+s.key,t('Sign out','Завершити'))}</article>`).join('');
    if(mode==='password90'){area.innerHTML='<p>'+t('Changing your password ends other sessions and removes your passkey and backup code.','Зміна пароля завершить інші сеанси й видалить ключ доступу та резервний код.')+'</p>'+form('password',password()+next(),t('Change password','Змінити пароль'));return}
    area.innerHTML=`<div class="editor84">${profile84()}</div>`+
      form('profile',field(t('Display name','Ім’я'),'name','text','maxlength="60" autocomplete="nickname" value="'+esc(info.user.display_name)+'"')+emailField102('profileContact102',info.email),lang102('Зберегти профіль','Save profile','Uložiť profil','Zapisz profil'))+
      `<div class="toolsRC">`+group('code',t('Backup code' ,'Резервний код')+(info.backup?' ✓':''),`<p>${t('A new code replaces the old one. Save it outside the app.','Новий код замінить попередній. Збережи його поза застосунком.')}</p>`+
        form('backup',password(),t('Generate code','Створити код')))+
      group('password',t('Change password','Змінити пароль'),`<p>${t('Changing your password ends other sessions and removes your passkey and backup code.','Зміна пароля завершить інші сеанси й видалить ключ доступу та резервний код.')}</p>`+
        form('password',password()+next(),t('Change password','Змінити пароль')))+
      group('sessions',t('Sessions','Сесії')+' · '+info.sessions.length,sessions+(info.sessions.length>1?btn('others',t('Sign out all others','Завершити всі інші сесії')):''))+'</div>';
  }
  function profile84(){return identity84({...info.user,id:account})+(activeCloudProfile===account?photoControls84('avatar84'):`<small>${t('Open your cloud profile to edit its photo.','Відкрий хмарний профіль, щоб змінити його фото.')}</small>`)}
  box.addEventListener('profilephoto',()=>{const el=area.querySelector('.editor84');if(el&&info&&cloud.user?.id===account)el.innerHTML=profile84()})
  async function refresh(){
    info=await call('info');
    if(!box.open||cloud.user?.id!==account)return;
    cloud.user={...cloud.user,...info.user,backup:info.backup};draw();cloudRerender();
  }
  async function perform(fn){
    if(busy||!box.open)return;
    busy=true;box.setAttribute('aria-busy','true');status.textContent=t('Please wait…','Зачекай…');
    try{await fn()}catch(e){
      const messages={
        wrong_password:t('Incorrect current password.','Неправильний поточний пароль.'),
        bad_code:t('Invalid or expired code.','Код недійсний або прострочений.'),
        target_changed:t('Account changed. Refresh the dashboard.','Акаунт змінився. Онови панель.'),
        account_changed:t('Reopen account settings.','Відкрий налаштування акаунта знову.')
      };
      note(messages[e.message]||cloudError(e));
    }finally{busy=false;box.removeAttribute('aria-busy')}
  }
  box.onclose=()=>{area.replaceChildren();box.remove()};
  box.oncancel=e=>{if(busy)e.preventDefault()};
  box.onclick=e=>{
    e.stopPropagation();
    const photo=e.target.closest('[data-pick84],[data-remove84]')
    if(photo&&!busy&&account&&cloud.user?.id===account&&activeCloudProfile===account)return photoAction84(photo.dataset)
    const button=e.target.closest('[data-act]'),a=button?.dataset.act;
    if(!a||busy)return;
    if(a==='close')return box.close();
    if(a==='copy')return navigator.clipboard?.writeText(area.querySelector('code').textContent)
      .then(()=>note(t('Copied','Скопійовано'))).catch(()=>note(t('Select and copy manually.','Виділи та скопіюй вручну.')));
    if(a==='done'){draw();note('');return}
    if((a==='others'||a.startsWith('end-'))&&confirm(t('End the selected session(s)?','Завершити вибрані сесії?')))
      perform(async()=>{await call('sessions',{key:a==='others'?a:a.slice(4)});await refresh();note(t('Signed out.','Сесії завершено.'))});
  };
  box.onsubmit=e=>{
    e.preventDefault();e.stopPropagation();
    const f=e.target,act=f.dataset.form,v=Object.fromEntries(new FormData(f));
    if(busy)return;
    if(v.next&&[...v.next].length<8)return note(t('Use at least 8 characters.','Потрібно щонайменше 8 символів.'));
    if(v.next&&v.next!==v.repeat)return note(t('Passwords do not match.','Паролі не збігаються.'));
    delete v.repeat;
    if(v.username)v.username=v.username.trim();
    if(act==='delete'&&v.confirm!==target.username)return note(t('Type the exact username.','Введи точний логін.'));
    if(act==='delete'&&!confirm(t('Permanently delete @','Видалити назавжди @')+target.username+'?'))return;
    for(const input of f.querySelectorAll('input[type=password]'))if(input.name!=='code')input.value='';
    perform(async()=>{
      if(act==='delete'){
        await cloudCall('admin',{action:'delete_user',id:target.id,...v});
        box.close();await cloudOwnerLoad(0);return;
      }
      const r=await call(act==='reset'?'recover':act,v);
      if(!box.open)return;
      if(act==='backup'){
        cloud.user.backup=true;cloudRerender();info.backup=true;note(t('Shown once. Save this code now.','Код показується лише раз. Збережи його зараз.'));
        area.innerHTML='<code>'+esc(r.code)+'</code>'+btn('copy',t('Copy','Копіювати'))+btn('done',t('Done','Готово'),'primary');return;
      }
      if(act==='reset'){
        area.innerHTML=btn('close',t('Back to sign in','Назад до входу'));
        note(t('Password reset. Sign in and generate a new backup code.','Пароль змінено. Увійди та створи новий резервний код.'));return;
      }
      if(act==='password'){cloud.user.must_change=false;cloud.user.backup=false;cloudStatus(t('Password changed.','Пароль змінено.'))}
      await refresh();
      note(act==='password'?t('Password changed. Generate a fresh backup code.','Пароль змінено. Створи новий резервний код.'):t('Saved.','Збережено.'));
    });
  };
  document.body.append(box);if(mode==="password90")showSecurityPage(box,()=>busy);else box.showModal();
  if(forgot||deleting)draw();else await perform(async()=>{await refresh();note('')});
}

// A separate button for each secret; never copy its value into the markup.
function secretControl(input) {
  return `<span class="ht-secret">${input}<button type="button" class="ht-eye"
    aria-label="${ct('Show','Показати')}" title="${ct('Show','Показати')}" aria-pressed="false">
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>
    <path class="ht-slash" d="M3 3l18 18"/></svg></button></span>`;
}
function revealSecret(button,visible) {
  const input=button.previousElementSibling;
  input.type=visible?'text':'password';
  button.setAttribute('aria-pressed',String(visible));
  button.title=visible?ct('Hide','Приховати'):ct('Show','Показати');
  button.setAttribute('aria-label',button.title);
}
function maskSecrets(root) {
  for(const b of root.querySelectorAll('.ht-eye[aria-pressed="true"]'))revealSecret(b,false);
}
document.addEventListener('click',e=>{
  const b=e.target.closest('.ht-eye');
  if(!b)return;
  e.preventDefault();e.stopPropagation();
  revealSecret(b,b.previousElementSibling.type==='password');
},true);
document.addEventListener('submit',e=>maskSecrets(e.target),true);
document.addEventListener('visibilitychange',()=>{if(document.hidden)maskSecrets(document)});
window.addEventListener('pagehide',()=>maskSecrets(document));

function noticeTypes(){return {info:ct('Information','Інформація'),update:ct('Update','Оновлення'),warning:ct('Warning','Попередження'),maintenance:ct('Maintenance','Технічні роботи')}}
let recentNotices=null,noticeLanguage='';
const dismissedHere=new Set();
function showNotices(state){
  recentNotices={maintenance:state.maintenance,news:state.news};
  noticeLanguage=prefs.lang;
  const view=document.getElementById('view');
  if(!view)return;
  let host=document.getElementById('ht-notices');
  if(!host){host=document.createElement('aside');host.id='ht-notices';host.setAttribute('aria-live','polite');view.before(host)}
  const html=(state.news||[]).filter(n=>{
    if(!n.closable)return true;
    if(dismissedHere.has(String(n.id)))return false;
    try{return !localStorage.getItem('ht-dismiss:'+n.id)}catch{return true}
  }).map(n=>`<article class="card" data-kind="${esc(n.kind)}">
    ${n.closable?`<button aria-label="${ct('Dismiss','Закрити')}" data-dismiss="${esc(n.id)}">×</button>`:''}
    <small>${noticeTypes()[n.kind]}</small><b>${esc(n[prefs.lang]||n.en)}</b>
    <p>${esc(n['body_'+prefs.lang]||n.body_en)}</p></article>`).join('');
  host.innerHTML=(state.maintenance?`<article class="card" data-kind="maintenance">${ct('Maintenance · local tracking is available.','Технічні роботи · локальні звички доступні.')}</article>`:'')+html;
  try{
    if(activeCloudProfile&&cloud.user?.id===activeCloudProfile&&sessionStorage.getItem('ht-new-profile')===activeCloudProfile){
      host.insertAdjacentHTML('afterbegin',`<article class="card"><button data-dismiss="signup" aria-label="${ct('Dismiss','Закрити')}">×</button><b>${ct('Save your recovery codes','Збережи резервні коди')}</b><p>${ct('Use a code if you forget your password.','Код допоможе відновити доступ, якщо забудеш пароль.')}</p><button class="settings-action" data-ht83-account="kit">${ct('Recovery codes','Резервні коди')}</button></article>`);
      host.querySelector('[data-dismiss="signup"]').parentElement.onclick=()=>sessionStorage.removeItem('ht-new-profile');
    }
  }catch{}
  host.onclick=e=>{
    const b=e.target.closest('[data-dismiss]');if(!b)return;
    dismissedHere.add(b.dataset.dismiss);
    try{localStorage.setItem('ht-dismiss:'+b.dataset.dismiss,'1')}catch{}
    b.closest('article').remove();
  };
}

// Account reset uses the existing authenticated, account-bound revision check.
// Keep the revision monotonic so an older device cannot replay its history.
function resetCard81(){
 return `<div class="card pref-group"><b>${ct('Reset account data','Скидання даних акаунта')}</b>
 <p class="hint">${ct('Clears habits, archives, logs, notes, schedules, preferences and the automatic recovery copy. Keeps your account, password and role. Export first if needed.','Видаляє звички, архів, історію, нотатки, розклад, налаштування та автоматичну копію. Акаунт, пароль і роль залишаються. За потреби спочатку експортуй дані.')}</p>
 <button type="button" class="settings-action danger" data-wipe-account="1">${ct('Clear all account data','Очистити всі дані акаунта')}</button></div>`
}
function applyReset81(s,revision,packed){
 const prior=cloud.paused;
 cloud.paused=true;
 clearTimeout(cloud.timer);
 try{
  if(!writeData(htClone(s.data),cloudLocalPrefs(s.preferences)))throw Error('reset_local');
  const oldCopy=localStorage.getItem(RECOVERY_KEY);
  localStorage.removeItem(RECOVERY_KEY);retireRecovery90(oldCopy);vault92.clear();
  if(!writeBase86(packed||JSON.stringify({userId:activeCloudProfile,revision,base:s})))throw Error('reset_local');
  cloud.conflict=null;clearTransient();apply();render();
  cloud.paused=prior;
 }catch(e){cloud.paused=prior;throw Error('reset_local')}
}
async function wipeAccount81(){
 const id=activeCloudProfile;
 const current=()=>id&&cloudEnabled&&cloud.user?.id===id&&localStorage.getItem(CLOUD_PROFILE_POINTER)===id;
 const warn=(en,uk)=>alert(ct(en,uk));
 if(!current()||!navigator.onLine)return warn('Connect and sign in to this account first.','Підключись до інтернету й увійди в цей акаунт.');
 if(cloud.busy||cloud.paused||readFailed)return warn('Wait for sync or reload the app first.','Дочекайся синхронізації або перезавантаж застосунок.');
 const name='@'+cloud.user.username;
 const answer=prompt(prefs.lang==='pl'?'Usunąć wszystkie dane użytkownika '+name+' z chmury i zsynchronizowanych urządzeń? Utracisz niezsynchronizowane zmiany. Operacja jest nieodwracalna. Konto pozostanie aktywne. Aby potwierdzić, wpisz '+name+'.':prefs.lang==='sk'?'Vymazať všetky údaje používateľa '+name+' v cloude a na synchronizovaných zariadeniach? Neuložené zmeny sa stratia. Je to nezvratné. Účet zostane aktívny. Potvrď zadaním mena '+name+'.':ct('Clear ALL tracker data for '+name+' in the cloud and on synced devices? Unsynced changes will be discarded. This cannot be undone. Your account stays active. Type '+name+' to confirm.', 'Стерти ВСІ дані трекера для '+name+' у хмарі та на пристроях після синхронізації? Несинхронізовані зміни буде втрачено. Це незворотно. Акаунт залишиться. Для підтвердження введи '+name+'.'));
 if(answer===null)return;
 if(answer.trim()!==name)return warn('Username mismatch. Cancelled.','Логін не збігається. Дію скасовано.');
 if(!current()||cloud.busy||cloud.paused)return;
 const meta=await cloudMeta();if(!current()||cloud.busy||cloud.paused)return;
 if(!meta)return warn('Reload and sync first.','Спочатку перезавантаж застосунок і синхронізуй дані.');
 const cleared={version:1,data:{habits:[],logs:{},counts:{},notes:{},statuses:{},categories:[],resetEpoch:crypto.randomUUID()},preferences:defaultPrefs()};
 for(const k of cloudDevicePrefs)delete cleared.preferences[k];
 const success=ct('Tracker cleared. Your account is still active.','Дані трекера очищено. Акаунт залишився активним.');
 const blocker=document.createElement('dialog');
 blocker.textContent=ct('Clearing account data…','Очищення даних акаунта…');
 blocker.addEventListener('cancel',e=>e.preventDefault());document.body.append(blocker);blocker.showModal();
 cloud.busy=true;clearTimeout(cloud.timer);
 let sent=false,confirmed=false;
 try{
  const remote=await cloudCall('sync?since='+meta.revision);
  if(remote.revision!==meta.revision||!current()||cloud.paused)throw Error('revision_conflict');
  sent=true;
  const r=await cloudCall('sync',{baseRevision:meta.revision,snapshot:cleared});
  if(r.revision!==meta.revision+1)throw Error('unconfirmed');
  confirmed=true;
  if(!current()||cloud.paused)throw Error('reset_local');
  applyReset81(cleared,r.revision);cloudStatus(success);alert(success);
 }catch(e){
  if(confirmed){cloud.paused=true;warn('Cloud cleared. Reload to refresh this device.','Хмару очищено. Перезавантаж застосунок для оновлення цього пристрою.')}
  else if(e.status===409||e.message==='revision_conflict')warn('Account changed. Reload and check sync before retrying.','Дані змінились. Онови сторінку й перевір синхронізацію перед повтором.');
  else if(sent&&!e.status){cloud.paused=true;warn('Result unknown. Reload online to verify.','Немає підтвердження. Перезавантаж застосунок онлайн і перевір результат.')}
  else warn('Could not clear data. Check sign-in and sync.','Не вдалося очистити дані. Перевір вхід та синхронізацію.');
 }finally{blocker.close();blocker.remove();cloud.busy=false;if(!confirmed&&!cloud.paused)cloudSchedule()}
}

let signupScript,signupWidget;
function mountSignup(){
 const el=document.querySelector('#ht-cloud-form [data-bot]');
 if(!el||el.dataset.ready)return;
 el.dataset.ready='1';
 const failed=()=>{if(el.isConnected)cloudStatus(cloudError(Error('challenge_failed')))};
 if(!cloud.sitekey)return failed();
 if(!signupScript)signupScript=new Promise((resolve,reject)=>{
   const script=document.createElement('script');
   script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
   script.onload=resolve;script.onerror=()=>{signupScript=null;reject(Error('challenge_failed'))};document.head.append(script);
 });
 signupScript.then(()=>{
   if(!el.isConnected)return;
   if(signupWidget!=null)try{turnstile.remove(signupWidget)}catch{}
   signupWidget=turnstile.render(el,{sitekey:cloud.sitekey,action:'signup',size:'flexible','error-callback':failed,callback:()=>cloudStatus('')});
 }).catch(failed);
}
document.addEventListener('focusout',async e=>{
 const input=e.target,form=input.form;
 if(form?.id!=='ht-cloud-form'||!form.elements.email||input.name!=='username'||!input.validity.valid)return;
 const username=input.value;
 try{
   const r=await cloudCall('auth',{action:'available',username});
   if(form.isConnected&&input.value===username)form.querySelector('#ht-available').textContent=r.available?ct('Username available','Логін вільний'):ct('Username taken','Логін зайнятий');
 }catch{}
});
document.addEventListener('input',e=>{
 const input=e.target,form=input.form;
 if(form?.id!=='ht-cloud-form'||!form.elements.email)return;
 if(input.name==='username')form.querySelector('#ht-available').textContent='';
 if(input.name==='password'){
   const n=[...input.value].length;
   form.querySelector('#ht-strength').textContent=n<8?ct('Minimum 8 characters','Щонайменше 8 символів'):n<15?ct('A longer password is better','Спробуй довший пароль'):ct('Good length. Use a unique password.','Гарна довжина. Використовуй унікальний пароль.');
 }
});

// Retry only transient failures. Each attempt fetches the current revision first.
let timer92,attempt92=0
function cancel92(){clearTimeout(timer92);attempt92=0}
function retry92(e){
 if(!activeCloudProfile||cloud.conflict||cloud.paused||readFailed||!navigator.onLine||attempt92>=3)return
 if(!(e instanceof TypeError||e.status>=500||['network86','revision_conflict'].includes(e.message)))return
 clearTimeout(timer92)
 timer92=setTimeout(()=>{
  if(!document.hidden&&!cloud.busy&&!cloud.conflict&&!cloud.paused&&navigator.onLine)cloudCheck()
 },[2500,7000,16000][attempt92++])
}
function choices92(c){
 if(!c?.local||!c.paths.length||!c.paths.every(p=>p.startsWith('entries/')))return ''
 const L=ct
 const describe=(s,k,id)=>{
  const d=s.data,v=d.counts?.[k]?.[id],note=d.notes?.[k]?.[id]
  return [d.statuses?.[k]?.[id]==='missed'?L('Missed','Пропуск'):d.statuses?.[k]?.[id]==='skip'?L('Excused','Виняток'):d.logs[k]?.includes(id)?L('Done','Виконано'):L('Not marked','Без відмітки'),v,note].filter(x=>x!=null&&x!=='').join(' · ')
 }
 return `<details class="choose92"><summary>${L('Resolve by day','Вибрати записи за днями')}</summary><p class="hint">${L('Choose one version of each entry. Other edits will be merged.','Обери версію кожного запису. Решта змін об’єднається.')}</p>${c.paths.map((path,i)=>{
  const [k,id]=JSON.parse(path.slice(8))
  const name=c.local.data.habits.find(h=>h.id===id)?.name||c.remote.data.habits.find(h=>h.id===id)?.name||id
  return `<fieldset><legend>${esc(name)} · ${esc(k)}</legend>${['local','remote'].map(source=>`<label><input type="radio" name="entry92-${i}" value="${source}"><span><b>${source==='local'?L('Device','Пристрій'):L('Cloud','Хмара')}</b> · ${esc(describe(c[source],k,id))}</span></label>`).join('')}</fieldset>`
 }).join('')}<button class="primary settings-action" data-resolve92>${L('Merge selected entries','Об’єднати вибрані записи')}</button></details>`
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-resolve92]'),c=cloud.conflict
 if(!b||!c?.local||cloud.busy||!current86())return
 const checks=b.closest('details').querySelectorAll('input:checked')
 if(checks.length!==c.paths.length)return alert(ct('Select a version for every entry.','Обери версію кожного запису.'))
 if(!navigator.onLine)return alert(ct('Reconnect to merge.','Для об’єднання потрібна мережа.'))
 if(!confirm(ct('Sync the selected entries across devices?','Синхронізувати вибрані записи на всіх пристроях?')))return
 b.disabled=true
 try{await cloudSync({conflict:c,picks:new Map(c.paths.map((p,i)=>[p,checks[i].value]))})}finally{b.disabled=false}
})
