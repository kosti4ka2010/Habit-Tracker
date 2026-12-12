/* v0.7.6 closed beta: optional, same-origin cloud accounts. */
const cloudEnabled=location.protocol==='https:'&&(/^(?:[a-z0-9-]+\.)?habit-tracker-cloud\.pages\.dev$/i.test(location.hostname));
const cloudMetaKey=profileStorageKey('habit-tracker-cloud-base-v1');
const cloudDevicePrefs=['lastBackup','lastCelebratedDay','desktopLayout','appIcon'];
const cloud={user:null,checked:false,busy:false,status:'',conflict:null,timer:null,paused:false,formMode:'login',abort:false};
const ct=(en,uk)=>prefs.lang==='uk'?uk:en;
function snapshotNow(){const p=htClone(prefs);for(const k of cloudDevicePrefs)delete p[k];return {version:1,data:htClone(state),preferences:p}}
function validCloudSnapshot(s){try{return s&&s.version===1&&s.preferences&&typeof s.preferences==='object'&&!Array.isArray(s.preferences)&&safeBackupTree(s)&&valid(s.data)}catch{return false}}
function cloudMeta(){try{const m=JSON.parse(localStorage.getItem(cloudMetaKey)||'null');return m&&m.userId===activeCloudProfile&&Number.isSafeInteger(m.revision)&&m.revision>=0&&validCloudSnapshot(m.base)?m:null}catch{return null}}
function setCloudMeta(revision,base){try{localStorage.setItem(cloudMetaKey,JSON.stringify({userId:activeCloudProfile,revision,base}));return true}catch{cloud.paused=true;cloudStatus(ct('Storage full. Sync paused; export a backup.','Сховище заповнене. Синхронізацію призупинено; експортуй копію.'));return false}}
function cloudStatus(s){cloud.status=s;const el=document.getElementById('ht-cloud-status');if(el)el.textContent=s}
function cloudRerender(){if(tab==='settings'&&['','account','owner'].includes(settingsSection))render()}
async function cloudCall(path,body){const headers={};if(body)headers['Content-Type']='application/json';if(path.split('?')[0]==='sync'||path.split('?')[0]==='admin')headers['X-HT-Account']=activeCloudProfile||cloud.user?.id||'';const res=await fetch('/api/'+path,{method:body?'POST':'GET',credentials:'same-origin',cache:'no-store',headers,body:body?JSON.stringify(body):undefined});const data=await res.json();if(!res.ok||!data.ok){const e=new Error(data.error||'request_failed');e.status=res.status;e.data=data;throw e}return data}
function cloudError(e){const codes={invalid_credentials:['Incorrect username or password.','Неправильний логін або пароль.'],invalid_invitation:['Invalid, expired, revoked or fully used invitation.','Код недійсний, прострочений, відкликаний або вичерпаний.'],username_unavailable:['Username unavailable.','Логін зайнято.'],invalid_fields:['Check the fields.','Перевір поля.'],try_later:['Too many attempts. Try later.','Забагато спроб. Спробуй пізніше.'],not_authenticated:['Sign in again; local data is safe.','Увійди знову; локальні дані збережені.'],payload_too_large:['Cloud snapshot exceeds 1.5 MiB; export a local backup.','Копія перевищує 1,5 МіБ; експортуй локальну копію.'],invalid_snapshot:['Data validation failed; nothing uploaded.','Дані не пройшли перевірку; нічого не завантажено.'],revision_conflict:['Newer cloud copy detected; retry sync.','У хмарі новіша копія; повтори синхронізацію.'],account_mismatch:['Account changed; sign in again. No data was transferred.','Акаунт змінився; увійди знову. Дані не передано.']};return codes[e.message]?ct(...codes[e.message]):ct('Cloud unavailable; local data is unchanged.','Хмара недоступна; локальні дані не змінено.')}
function cloudProfileExists(id){return localStorage.getItem('habit-tracker-v1:'+id)!==null}
function cloudSwitch(id){if(id&&!/^[0-9a-f-]{36}$/.test(id))throw Error('Invalid profile');if(id)localStorage.setItem(CLOUD_PROFILE_POINTER,id);else localStorage.removeItem(CLOUD_PROFILE_POINTER);location.reload()}
function cloudLocalPrefs(p){return normalizePrefs({...p,...Object.fromEntries(cloudDevicePrefs.map(k=>[k,prefs[k]]))})}
async function cloudOpenAccount(user){
 if(!user||!(/^[0-9a-f-]{36}$/.test(user.id)))throw Error('Invalid account');
 if(activeCloudProfile===user.id){cloud.user=user;await cloudSync();return}
 if(activeCloudProfile)throw Error('Switch to local mode first');
 const remote=await cloudCall('sync');
 if(!cloudProfileExists(user.id)){
  const k='habit-tracker-v1:'+user.id,p='habit-tracker-prefs:'+user.id,m='habit-tracker-cloud-base-v1:'+user.id;
  const empty={version:1,data:{habits:[],logs:{},counts:{}},preferences:snapshotNow().preferences};
  let start=remote.snapshot;
  if(start&&!validCloudSnapshot(start))throw Error('invalid_snapshot');
  if(!start){start=empty;if(!readFailed&&hasRecords()&&confirm(ct('Copy your local habits into this new cloud account? Your original local data will remain unchanged.','Скопіювати локальні звички до нового хмарного акаунта? Початкові локальні дані залишаться без змін.')))start=snapshotNow()}
  try{localStorage.setItem(k,JSON.stringify(start.data));localStorage.setItem(p,JSON.stringify(cloudLocalPrefs(start.preferences)));localStorage.setItem(m,JSON.stringify({userId:user.id,revision:remote.revision,base:remote.snapshot||empty}));localStorage.setItem('habit-tracker-onboarding-v1:'+user.id,'done')}
  catch(e){for(const name of [k,p,m,'habit-tracker-onboarding-v1:'+user.id])try{localStorage.removeItem(name)}catch{};throw Error('Storage full')}
 }
 cloudSwitch(user.id);
}
async function cloudAuth(e){e.preventDefault();if(cloud.busy||!cloudEnabled)return;const form=e.target;const action=cloud.formMode==='register'&&!activeCloudProfile?'register':'login';const username=form.elements.username.value,password=form.elements.password.value;const body={action,username,password};if(action==='register'){body.display_name=form.elements.display_name.value;body.invitation=form.elements.invitation.value}form.elements.password.value='';if(form.elements.invitation)form.elements.invitation.value='';cloud.busy=true;cloudStatus(ct('Connecting…','Підключення…'));try{const r=await cloudCall('auth',body);cloud.user=r.user;cloud.checked=true;if(activeCloudProfile&&r.user.id!==activeCloudProfile){await cloudCall('auth',{action:'logout'});cloud.user=null;throw Error('Switch to local mode first')}cloud.busy=false;await cloudOpenAccount(r.user)}catch(e){cloudStatus(cloudError(e))}finally{cloud.busy=false}}
function cloudSaveSnapshot(s){if(!validCloudSnapshot(s)||readFailed)return false;const current=snapshotNow();if(htEqual(current,s))return true;if(!saveRecoveryBeforeImport())return false;if(!writeData(htClone(s.data),cloudLocalPrefs(s.preferences)))return false;clearTransient();apply();render();return true}
async function cloudSync(force=null){
 if(!cloudEnabled||!activeCloudProfile||localStorage.getItem(CLOUD_PROFILE_POINTER)!==activeCloudProfile||!cloud.user||cloud.user.id!==activeCloudProfile||cloud.busy||cloud.paused||readFailed||!navigator.onLine)return;
 if(cloud.conflict&&!force)return;
 if(document.visibilityState==='hidden'&&!force)return;
 cloud.busy=true;cloudStatus(ct('Syncing…','Синхронізація…'));
 try{
  const meta=cloudMeta();if(!meta){cloud.paused=true;throw Error('No trusted sync base')}
  const remote=await pullChanges(meta);const local=snapshotNow();
  if(remote.snapshot&&!validCloudSnapshot(remote.snapshot))throw Error('invalid_snapshot');
  if(remote.revision<meta.revision)throw Error('Cloud revision went backwards');
  const remoteData=remote.snapshot||meta.base;
  let next=local;
  if(force){if(!cloud.conflict||remote.revision!==cloud.conflict.revision){cloud.conflict=null;throw Error('revision_conflict')}next=force==='remote'?remoteData:local}
  else if(remote.revision!==meta.revision){const merged=htMerge(meta.base,local,remoteData);if(merged.conflicts.length){cloud.conflict={revision:remote.revision,remote:remoteData,paths:merged.conflicts};cloudStatus(ct('Conflict: both devices edited the same item. Nothing overwritten.','Конфлікт: обидва пристрої змінили один запис. Нічого не перезаписано.'));cloudRerender();return}next=merged.snapshot}
  if(!validCloudSnapshot(next))throw Error('invalid_snapshot');
  // Do not overwrite edits made while the network request was in flight.
  if(cloud.paused||!htEqual(snapshotNow(),local))throw Error('revision_conflict');
  let revision=remote.revision;
  if(!remote.snapshot||!htEqual(next,remote.snapshot)){const r=await pushChanges(remote,next);revision=r.revision}
  if(cloud.paused||localStorage.getItem(CLOUD_PROFILE_POINTER)!==activeCloudProfile)throw Error('Local profile changed');
  if(!htEqual(snapshotNow(),local)){
   const concurrent=htMerge(local,snapshotNow(),next);
   if(concurrent.conflicts.length){cloud.conflict={revision,remote:next,paths:concurrent.conflicts};cloudStatus(ct('New edits conflict; no local changes overwritten.','Нові зміни конфліктують; локальні дані не перезаписано.'));cloudRerender();return}
   if(!cloudSaveSnapshot(concurrent.snapshot)||!setCloudMeta(revision,next)){cloud.paused=true;return}
   cloud.conflict=null;cloudStatus(ct('New edits pending.','Нові зміни очікують.'));cloudSchedule();return;
  }
  if(cloud.paused)throw Error('Local data changed in another tab');
  if(!cloudSaveSnapshot(next)){cloud.paused=true;throw Error('Local write failed')}
  if((revision!==meta.revision||!htEqual(next,meta.base))&&!setCloudMeta(revision,next))return;
  cloud.conflict=null;cloudStatus(ct('Synced · revision '+revision,'Синхронізовано · ревізія '+revision));cloudRerender();return true;
 }catch(e){if(e.status===401||e.message==='account_mismatch'){cloud.user=null;cloud.checked=true;cloudRerender()}cloudStatus(cloudError(e))}finally{cloud.busy=false}
}
function cloudSchedule(){if(!cloudEnabled||!activeCloudProfile||cloud.paused)return;clearTimeout(cloud.timer);cloud.timer=setTimeout(()=>cloudSync(),1800)}
let cloudCheckInFlight=null;
function cloudCheck(){if(!cloudEnabled)return Promise.resolve(false);if(cloudCheckInFlight)return cloudCheckInFlight;if(cloud.busy)return Promise.resolve(false);cloudCheckInFlight=(async()=>{const prior=cloud.user?.id||null,priorRole=cloud.user?.role;const checked=cloud.checked;let result=false;try{const r=await cloudCall('auth');cloud.user=r.user;if(prior!==(cloud.user?.id||null)||priorRole!==cloud.user?.role){document.getElementById('invitePanel')?.close();document.getElementById('accountPanel')?.close();ownerPanel.data=null;ownerPanel.error='';ownerPanel.offset=0;}cloud.checked=true;if(activeCloudProfile&&r.user?.id===activeCloudProfile)result=await cloudSync()===true;else cloudStatus(activeCloudProfile?ct('Offline account data · sign in to sync.','Локальні дані акаунта · увійди для синхронізації.'):ct('Local mode.','Локальний режим.'))}catch(e){cloud.checked=true;cloudStatus(ct('Offline · local data available.','Офлайн · локальні дані доступні.'))}if(!checked||prior!==(cloud.user?.id||null)||priorRole!==cloud.user?.role)cloudRerender();return result;})().finally(()=>{cloudCheckInFlight=null});return cloudCheckInFlight;}

async function cloudLeave(){if(cloud.busy)return;if(!confirm(ct('Return to your separate local profile? The account copy stays on this device.','Повернутися до окремого локального профілю? Копія акаунта залишиться на пристрої.')))return;cloud.busy=true;try{if(navigator.onLine&&cloud.user)await cloudCall('auth',{action:'logout'});else if(cloud.user||activeCloudProfile){if(!confirm(ct('Offline: server session cannot be revoked now. Switch locally only?','Офлайн: серверну сесію зараз неможливо відкликати. Перемкнутися лише локально?')))return}cloudSwitch(null)}catch(e){cloudStatus(cloudError(e))}finally{cloud.busy=false}}
function cloudExport(s,which){if(!s)return;downloadJSON(backupEnvelope(s.data,s.preferences),'habit-tracker-'+which+'-'+today()+'.json')}
const ownerPanel={data:null,offset:0,busy:false,error:''};
function cloudIsOwner(){return !!(cloudEnabled&&activeCloudProfile&&cloud.user?.id===activeCloudProfile&&cloud.user.role==='owner')}
function cloudProfileCard(){
 const user=cloud.user?.id===activeCloudProfile?cloud.user:null;
 const title=user?user.display_name:activeCloudProfile?ct('Sign in again','Увійти знову'):cloud.user?ct('Open your account','Відкрити акаунт'):cloudEnabled?ct('Sign in or create an account','Увійти або створити акаунт'):ct('Local profile','Локальний профіль');
 const sub=user?'@'+user.username+(cloudIsOwner()?' · '+ct('Owner','Власник'):''):activeCloudProfile?ct('Your account data stays on this device','Дані акаунта залишаються на пристрої'):cloudEnabled?ct('Sync your habits across devices','Синхронізуй звички між пристроями'):ct('Your habits stay on this device','Звички залишаються на пристрої');
 const initials=user?Array.from(user.display_name.trim()).slice(0,1).join('').toUpperCase():'';
 return `<div class="card ht-profile-card"><button class="ht-profile-main" data-settings-section="account"><span class="ht-profile-avatar">${initials?esc(initials):icon('profile')}</span><span class="ht-profile-copy"><b>${esc(title)}</b><small>${esc(sub)}</small></span><span class="settings-chevron">${icon('chevron')}</span></button>${user?`<div class="ht-profile-status"><span class="ht-profile-dot"></span><span id="ht-cloud-status" role="status">${esc(cloud.status||ct('Account & Sync','Акаунт і синхронізація'))}</span></div>`:''}</div>`;
}
function cloudOwnerEntry(){return `<div class="card ht-owner-entry"><button class="settings-row" data-settings-section="owner"><span class="settings-icon" style="--section-color:#8058d5">${icon('shield')}</span><span class="settings-text"><b>${ct('Owner dashboard','Панель власника')}</b><small>${ct('Accounts, sessions & activity','Акаунти, сесії та активність')}</small></span><span class="settings-chevron">${icon('chevron')}</span></button></div>`}
function ownerRender(){if(tab==='settings'&&settingsSection==='owner')render()}
async function cloudOwnerLoad(offset=0){
 if(!cloudIsOwner()||ownerPanel.busy)return;
 const id=cloud.user.id;ownerPanel.busy=true;ownerPanel.error='';ownerRender();
 try{const r=await cloudCall('admin?offset='+Math.max(0,offset));if(!cloudIsOwner()||cloud.user.id!==id)return;if(!Array.isArray(r.users)||!r.counts)throw Error('invalid_response');ownerPanel.data=r;ownerPanel.offset=offset;}
 catch(e){ownerPanel.data=null;ownerPanel.error=e.message==='forbidden'?ct('Owner access required.','Потрібні права власника.'):cloudError(e)}
 finally{ownerPanel.busy=false;ownerRender()}
}
async function cloudOwnerRevoke(username){
 if(!cloudIsOwner()||ownerPanel.busy||!ownerPanel.data?.users.some(u=>u.username===username&&u.role==='user'))return;
 if(!confirm(ct('Sign @'+username+' out of all online sessions? Their habits and account will remain.','Завершити всі онлайн-сесії @'+username+'? Звички й акаунт залишаться.')))return;
 const id=cloud.user.id;ownerPanel.busy=true;ownerPanel.error='';ownerRender();let ok=false;
 try{await cloudCall('admin',{action:'revoke_sessions',username});ok=cloudIsOwner()&&cloud.user.id===id;}
 catch(e){ownerPanel.error=cloudError(e)}finally{ownerPanel.busy=false;ownerRender()}
 if(ok)await cloudOwnerLoad(ownerPanel.offset);
}
function cloudOwnerView(){
 if(!cloudIsOwner())return `<div class="card pref-group"><b>${ct('Owner access required','Потрібні права власника')}</b><p class="hint">${ct('Sign in to the owner account to continue.','Увійди в акаунт власника.')}</p></div>`;
 const d=ownerPanel.data,c=d?.counts;const metric=(n,label)=>`<div class="ht-owner-metric"><strong>${esc(String(n??'—'))}</strong><small>${label}</small></div>`;
 return `<div class="card ht-owner-hero"><span class="ht-owner-badge">${icon('shield')}${ct('Owner access','Права власника')}</span><h2>${ct('Overview','Огляд')}</h2><p class="hint">${ct('Manage sessions without accessing private habit contents.','Керуй сесіями без доступу до вмісту чужих звичок.')}</p><div class="ht-owner-metrics">${metric(c?.accounts,ct('Accounts','Акаунти'))}${metric(c?.active_sessions,ct('Active sessions','Активні сесії'))}${metric(c?.synced_accounts,ct('Synced accounts','Синхронізовано'))}</div><button class="settings-action primary" data-cloud="invitations">${ct('Invitations','Запрошення')}</button><button class="settings-action" data-cloud="owner-refresh" ${ownerPanel.busy?'disabled':''}>${ownerPanel.busy?ct('Loading…','Завантаження…'):ct('Refresh overview','Оновити огляд')}</button>${ownerPanel.error?`<p class="hint" role="alert">${esc(ownerPanel.error)}</p>`:''}</div><div class="card pref-group ht-owner-users"><h2>${ct('Users','Користувачі')}</h2>${d?d.users.map(u=>`<div class="ht-owner-user"><div class="ht-owner-user-line"><span class="ht-user-avatar">${esc(Array.from(u.display_name.trim()).slice(0,1).join('').toUpperCase()||'?')}</span><div class="ht-profile-copy"><b>${esc(u.display_name)}</b><small>@${esc(u.username)} · ${u.role==='owner'?ct('Owner','Власник'):ct('User','Користувач')}</small><small>${esc(String(u.active_sessions))} ${ct('active sessions','активних сесій')} · ${u.has_sync?ct('Synced','Синхронізовано'):ct('Not synced','Не синхронізовано')}</small></div></div>${u.role==='user'&&u.active_sessions>0?`<button class="settings-action ht-revoke" data-cloud="owner-revoke" data-username="${esc(u.username)}" ${ownerPanel.busy?'disabled':''}>${ct('Sign out all sessions','Завершити всі сесії')}</button>`:''}${u.role==='user'&&u.id?`<button class="settings-action danger" data-cloud="delete-user" data-uid="${esc(u.id)}">${ct('Delete user','Видалити користувача')}</button>`:''}</div>`).join('')||`<p class="hint">${ct('No users','Немає користувачів')}</p>`:`<p class="hint">${ct('Refresh to load accounts.','Онови, щоб завантажити акаунти.')}</p>`}${d?`<div class="ht-owner-pages"><button class="settings-action" data-cloud="owner-prev" ${ownerPanel.busy||!ownerPanel.offset?'disabled':''}>${ct('Previous','Назад')}</button><small>${ownerPanel.offset+1}–${ownerPanel.offset+d.users.length} / ${esc(String(c.accounts))}</small><button class="settings-action" data-cloud="owner-next" ${ownerPanel.busy||!d.has_more?'disabled':''}>${ct('Next','Далі')}</button></div>`:''}</div><p class="hint">${ct('Session revocation does not block accounts or remove data. Existing local copies remain on devices.','Завершення сесій не блокує акаунти й не видаляє дані. Локальні копії залишаються на пристроях.')}</p>`;
}
function cloudAccountView(){
 const status=`<p id="ht-cloud-status" class="hint" role="status">${esc(cloud.status||ct('Checking…','Перевірка…'))}</p>`;
 if(!cloudEnabled)return `<div class="card pref-group"><b>${ct('Local mode','Локальний режим')}</b><p class="hint">${ct('Your local habits work normally here. Cloud accounts are available on the official Cloudflare site. To move your data, export a backup here and import it on the new site.','Локальні звички працюють як завжди. Хмарні акаунти доступні на офіційному сайті Cloudflare. Для перенесення даних експортуй тут резервну копію та імпортуй її на новому сайті.')} </p><a class="settings-link" href="https://habit-tracker-cloud.pages.dev/" target="_blank" rel="noopener noreferrer">${ct('Open official site','Відкрити офіційний сайт')}</a><p class="hint">${ct('Back up before moving. Different sites have separate local storage.','Перед перенесенням зроби резервну копію. Різні сайти мають окремі локальні сховища.')}</p></div>`;
 const localInfo=`<p class="hint">${ct('Cloud sync is an invite-only beta. Local mode needs no account. Account data is stored separately from your local profile. Synced habits, history and preferences are stored on Cloudflare; account metadata is visible to the owner. There is no email recovery yet. Keep a JSON backup and do not sync sensitive personal data.','Хмарна синхронізація — бета за запрошенням. Локальний режим не потребує акаунта. Дані акаунта зберігаються окремо від локального профілю. Синхронізовані звички, історія й налаштування зберігаються в Cloudflare; метадані акаунта доступні власнику. Відновлення через пошту ще немає. Зберігай JSON-копію та не синхронізуй чутливі особисті дані.')}</p>${location.hostname!=='habit-tracker-cloud.pages.dev'?`<p class="hint">${ct('Preview: test accounts and data are separate from the public site.','Preview: тестові акаунти й дані відокремлені від публічного сайту.')}</p>`:''}`;
 if(activeCloudProfile&&cloud.user?.id===activeCloudProfile){const c=cloud.conflict;return `<div class="card pref-group"><b>${esc(cloud.user.display_name)}</b><small>@${esc(cloud.user.username)}</small>${status}<button class="settings-action" data-cloud="manage">${ct("Manage account","Керування акаунтом")}</button><button class="primary settings-action" data-cloud="sync">${ct('Sync now','Синхронізувати зараз')}</button><button class="settings-action" data-cloud="leave">${ct('Sign out / local profile','Вийти / локальний профіль')}</button>${localInfo}</div>${c?`<div class="card pref-group"><b>${ct('Sync conflict','Конфлікт синхронізації')}</b><p class="hint">${ct('Export both copies before resolving. Choose which copy to keep; the other will not be merged automatically.','Експортуй обидві копії. Обери, яку зберегти; інша не об’єднається автоматично.')}</p><p class="hint">${esc(c.paths.length)} ${ct('conflicting items','конфліктних записів')}</p><button data-cloud="export-local" class="settings-action">${ct('Export device copy','Експорт копії пристрою')}</button><button data-cloud="export-remote" class="settings-action">${ct('Export cloud copy','Експорт хмарної копії')}</button><button data-cloud="keep-local" class="settings-action">${ct('Keep device copy','Зберегти копію пристрою')}</button><button data-cloud="keep-remote" class="settings-action">${ct('Keep cloud copy','Зберегти хмарну копію')}</button></div>`:''}`}
 if(!activeCloudProfile&&cloud.user)return `<div class="card pref-group"><b>${ct('Local profile','Локальний профіль')}</b>${status}<button data-cloud="open" class="primary settings-action">${ct('Open account','Відкрити акаунт')} @${esc(cloud.user.username)}</button><button class="settings-action" data-cloud="leave">${ct('Sign out','Вийти')}</button>${localInfo}</div>`;
 const reg=cloud.formMode==='register'&&!activeCloudProfile;
 return `<div class="card pref-group"><b>${activeCloudProfile?ct('Sign in to your account again','Увійди до свого акаунта знову'):reg?ct('Create account (invitation)','Створити акаунт (за запрошенням)'):ct('Sign in','Увійти')}</b>${status}<form id="ht-cloud-form" class="cloud-form">${reg?`<label>${ct('Display name','Ім’я')}<input name="display_name" required maxlength="60" autocomplete="off"></label><label>${ct('Invitation code','Код запрошення')}${secretControl(`<input name="invitation" placeholder="HT-…" type="password" spellcheck="false" autocapitalize="none" autocorrect="off" required maxlength="256" autocomplete="off">`)}</label>`:''}<label>${ct('Username','Логін')}<input name="username" required pattern="[A-Za-z0-9_]{3,32}" maxlength="32" autocapitalize="none" autocomplete="username"></label><label>${ct('Password (8+ characters)','Пароль (від 8 символів)')}${secretControl(`<input name="password" type="password" spellcheck="false" autocapitalize="none" autocorrect="off" required minlength="8" maxlength="128" autocomplete="${reg?'new-password':'current-password'}">`)}</label><button type="submit" class="primary settings-action">${reg?ct('Create account','Створити акаунт'):ct('Sign in','Увійти')}</button></form>${reg?'':`<button class="settings-action" data-cloud="forgot">${ct('Forgot password?','Забули пароль?')}</button>`}${activeCloudProfile?`<button data-cloud="leave" class="settings-action">${ct('Return to local profile','До локального профілю')}</button>`:`<button data-cloud="switch-form" class="settings-action">${reg?ct('Back to sign in','Назад до входу'):ct('Create account (invitation)','Створити акаунт (за запрошенням)')}</button>`}${localInfo}</div>`;
}
document.addEventListener('submit',e=>{if(e.target.id==='ht-cloud-form')cloudAuth(e)});
document.addEventListener('click',async e=>{const button=e.target.closest('[data-cloud]');if(!button)return;const a=button.dataset.cloud;if(a==='manage'||a==='forgot'||a==='delete-user'){accountPanel(a,button.dataset.uid);return}if(a==='switch-form'){if(cloud.busy)return;cloud.formMode=cloud.formMode==='login'?'register':'login';cloudRerender()}else if(a==='sync'){await cloudCheck()}else if(a==='leave'){await cloudLeave()}else if(a==='invitations'){openInvites()}else if(a==='owner-refresh'){await cloudOwnerLoad(ownerPanel.offset)}else if(a==='owner-prev'){await cloudOwnerLoad(Math.max(0,ownerPanel.offset-50))}else if(a==='owner-next'){await cloudOwnerLoad(ownerPanel.offset+50)}else if(a==='owner-revoke'){await cloudOwnerRevoke(button.dataset.username)}else if(a==='open'){if(cloud.busy)return;cloud.busy=true;try{await cloudOpenAccount(cloud.user)}catch(err){cloudStatus(cloudError(err))}finally{cloud.busy=false}}else if(a==='export-local')cloudExport(snapshotNow(),'device');else if(a==='export-remote')cloudExport(cloud.conflict?.remote,'cloud');else if(a==='keep-local'||a==='keep-remote'){if(!cloud.conflict||cloud.busy)return;cloudExport(snapshotNow(),'device-before-resolution');cloudExport(cloud.conflict.remote,'cloud-before-resolution');if(confirm(ct('Keep the selected copy? Both copies were offered for download; confirm they are saved.','Зберегти вибрану копію? Обидві копії запропоновано завантажити; підтвердь, що вони збережені.')))await cloudSync(a==='keep-local'?'local':'remote')}});
window.addEventListener('online',cloudCheck);window.addEventListener('offline',()=>cloudStatus(ct('Offline · local changes saved.','Офлайн · зміни збережено локально.')));
window.addEventListener('storage',e=>{if(e.key===CLOUD_PROFILE_POINTER)location.reload();else if(activeCloudProfile&&[key,PREF_KEY,cloudMetaKey].includes(e.key)){cloud.paused=true;cloudStatus(ct('Another tab changed data. Reload before syncing.','Інша вкладка змінила дані. Онови сторінку перед синхронізацією.'))}});
if(cloudEnabled){setInterval(()=>{if(document.visibilityState==='visible'&&activeCloudProfile&&cloud.user&&!cloud.busy)cloudCheck()},45000);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')cloudCheck()})}

/* v0.7.6 beta 2 — pull to refresh, using the same conflict-safe sync path. */
function bindCloudPullRefresh(){
 if(!cloudEnabled||!activeCloudProfile)return;
 const main=document.querySelector('main');if(!main)return;
 const pill=document.createElement('div');pill.className='ht-pull-refresh';pill.hidden=true; pill.setAttribute('role','status');pill.setAttribute('aria-live','polite');
 pill.innerHTML='<span class="ht-pull-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 7v5h-5M4 17v-5h5"/><path d="M6.4 8a6.5 6.5 0 0 1 10.7-2L20 12M4 12l2.9 6A6.5 6.5 0 0 0 17.6 16"/></svg></span><span class="ht-pull-label"></span>';
 document.body.append(pill);const label=pill.querySelector('.ht-pull-label');
 let gesture=null, running=false, hideTimer;const threshold=76;
 const blocked=()=>!!document.querySelector('dialog[open], #onboarding:not([hidden]), #launchSplash:not([hidden])');
 function show(text,phase,offset=0){clearTimeout(hideTimer);const rect=main.getBoundingClientRect();pill.style.left=(rect.left+rect.width/2)+'px';pill.style.setProperty('--ht-pull-offset',offset+'px');pill.dataset.phase=phase;label.textContent=text;pill.hidden=false;}
 function hide(){clearTimeout(hideTimer);pill.hidden=true;delete pill.dataset.phase;}
 function cancel(){gesture=null;if(!running&&(pill.dataset.phase==='pull'||pill.dataset.phase==='ready'))hide();}
 async function refresh(){
  if(running)return;running=true;show(ct('Syncing…','Синхронізація…'),'syncing',48);
  let phase='error',text;
  try{
   if(!navigator.onLine)text=ct('Offline · data saved locally','Офлайн · дані збережено локально');
   else if(cloud.paused||readFailed)text=ct('Sync paused · check Account & Sync','Синхронізацію призупинено · перевір акаунт');
   else if(cloud.conflict)text=ct('Conflict · open Account & Sync','Конфлікт · відкрий налаштування акаунта');
   else if(cloud.busy&&!cloudCheckInFlight)text=ct('Sync in progress · try again','Синхронізація триває · повтори спробу');
   else if(await cloudCheck()){phase='done';text=ct('Up to date','Дані оновлено');}
   else if(cloud.conflict)text=ct('Conflict · open Account & Sync','Конфлікт · відкрий налаштування акаунта');
   else if(!cloud.user||cloud.user.id!==activeCloudProfile)text=ct('Check Account & Sync','Перевір налаштування акаунта');
   else text=ct('Sync not completed · try again','Синхронізацію не завершено · повтори спробу');
  }catch{ text=ct('Sync not completed · try again','Синхронізацію не завершено · повтори спробу'); }
  finally{running=false;show(text,phase,48);hideTimer=setTimeout(hide,1800);}
 }
 main.addEventListener('touchstart',e=>{
  if(running||e.touches.length!==1||main.scrollTop>1||blocked()||e.target.closest('input,textarea,select,[contenteditable],.sort-handle,.svg-choice-scroll')){cancel();return;}
  const p=e.touches[0];gesture={x:p.clientX,y:p.clientY,id:p.identifier,started:false,ready:false};
 },{passive:true});
 main.addEventListener('touchmove',e=>{
  if(!gesture||running)return;
  if(e.touches.length!==1||blocked()){cancel();return;}
  const p=e.touches[0];if(p.identifier!==gesture.id){cancel();return;}
  const dx=p.clientX-gesture.x,dy=p.clientY-gesture.y;
  if(!gesture.started){if(dy<-5||Math.abs(dx)>10&&Math.abs(dx)>dy){cancel();return;}if(dy<7)return;if(main.scrollTop>1||!e.cancelable){cancel();return;}gesture.started=true;}
  if(e.cancelable)e.preventDefault();else{cancel();return;}
  if(dy<=0){gesture.ready=false;hide();return;}
  gesture.ready=dy>=threshold;const offset=Math.min(70,dy*.58);
  show(gesture.ready?ct('Release to sync','Відпусти, щоб оновити'):ct('Pull to refresh','Потягни, щоб оновити'),gesture.ready?'ready':'pull',offset);
 },{passive:false});
 main.addEventListener('touchend',e=>{if(!gesture)return;const ready=gesture.ready&&gesture.started&&e.touches.length===0;gesture=null;if(ready)refresh();else hide();},{passive:true});
 main.addEventListener('touchcancel',cancel,{passive:true});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel()});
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
  const date=n=>new Date(n*1000).toLocaleString(prefs.lang==='uk'?'uk-UA':'en-GB',
    {day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});
  box.innerHTML=`<header><h2 id="inviteHeading">${tr('Invitations','Запрошення')}</h2>
    <button data-inv="close" aria-label="${tr('Close','Закрити')}">×</button></header>
    <form>
      <label>${tr('Label','Назва')}<input name="label" maxlength="60" required autocomplete="off" placeholder="${tr('Friends','Друзі')}"></label>
      <div class="inv-grid">
        <label>${tr('Uses (1–100)','Кількість (1–100)')}<input name="limit" type="number" inputmode="numeric" min="1" max="100" value="1" required></label>
        <label>${tr('Expires in','Строк дії')}<select name="days">${[1,7,30,90,365,0].map(n=>`<option value="${n}" ${n===7?'selected':''}>${!n?tr('Never','Без строку'):n===1?tr('1 day','1 день'):n+tr(' days',' днів')}</option>`).join('')}</select></label>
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
  if(!forgot&&(!account||activeCloudProfile!==account))return;
  const box=document.createElement('dialog');
  box.id='accountPanel';box.setAttribute('aria-labelledby','apTitle');
  const title=forgot?t('Reset password','Відновити пароль'):deleting?t('Delete user','Видалити користувача'):t('Manage account','Керування акаунтом');
  box.innerHTML=`<header><h2 id="apTitle">${title}</h2><button aria-label="${t('Close','Закрити')}" data-act="close">×</button></header>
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
  const group=(label,content)=>`<details><summary>${label}</summary>${content}</details>`;
  const call=(action,data={})=>cloudCall('auth',{...data,account,action:'account_'+action});
  const note=message=>{status.textContent=message;box.scrollTop=0};
  const stamp=n=>new Date(n*1000).toLocaleString(prefs.lang==='uk'?'uk-UA':'en-GB',{dateStyle:'medium',timeStyle:'short'});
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
      area.innerHTML=form('reset',login()+`<label>${t('Recovery method','Спосіб відновлення')}<select name="method"><option value="recover">${t('Backup code','Резервний код')}</option><option value="reset">${t('Email code','Код із листа')}</option></select></label>
        <div data-mail hidden>${btn('request',t('Send email code','Надіслати код на пошту'))}</div>
        <p data-help>${t('Enter the one-time recovery code you saved.','Введи збережений одноразовий код відновлення.')}</p>`+code()+next(),title);
      const reset=area.querySelector('[data-form=reset]');
      reset.elements.username.value=document.querySelector('#ht-cloud-form [name=username]')?.value||'';
      reset.elements.method.onchange=()=>{
        const email=reset.elements.method.value==='reset';
        area.querySelector('[data-mail]').hidden=!email;
        area.querySelector('[data-help]').hidden=email;
        reset.elements.code.value='';maskSecrets(reset);note('');
      };
      return;
    }
    const email=info.email?esc(info.email):t('No verified email','Немає підтвердженої адреси');
    const sessions=info.sessions.map(s=>`<article><b>${s.current?t('This session','Поточна сесія'):t('Other session','Інша сесія')}</b>
      <small>${t('Started','Початок')} · ${stamp(s.start)}</small><small>${t('Expires','Завершення')} · ${stamp(s.end)}</small>
      ${s.current?'':btn('end-'+s.key,t('Sign out','Завершити'))}</article>`).join('');
    area.innerHTML=`<b>@${esc(info.user.username)}</b>`+
      form('profile',field(t('Display name','Ім’я'),'name','text','maxlength="60" value="'+esc(info.user.display_name)+'"'),t('Save name','Зберегти ім’я'))+
      group(t('Recovery email','Пошта для відновлення'),`<p>${email}</p>`+(info.mail?
        form('email',field(t('New email','Нова адреса'),'email','email','autocomplete="email" maxlength="254"')+password(),t('Send code','Надіслати код'))+
        form('verify',code(),t('Verify email','Підтвердити пошту')):
        `<p>${t('Email delivery is not configured. Save a backup code below.','Надсилання пошти не налаштовано. Збережи резервний код нижче.')}</p>`))+
      group(t('Backup code','Резервний код')+(info.backup?' ✓':''),`<p>${t('A new code replaces the old one. Save it outside the app.','Новий код замінить попередній. Збережи його поза застосунком.')}</p>`+
        form('backup',password(),t('Generate code','Створити код')))+
      group(t('Change password','Змінити пароль'),`<p>${t('Ends all other sessions and invalidates your backup code.','Завершить усі інші сесії та анулює резервний код.')}</p>`+
        form('password',password()+next(),t('Change password','Змінити пароль')))+
      group(t('Sessions','Сесії')+' · '+info.sessions.length,sessions+(info.sessions.length>1?btn('others',t('Sign out all others','Завершити всі інші сесії')):''));
  }
  async function refresh(){
    info=await call('info');
    if(!box.open||cloud.user?.id!==account)return;
    cloud.user=info.user;draw();cloudRerender();
  }
  async function perform(fn){
    if(busy||!box.open)return;
    busy=true;box.setAttribute('aria-busy','true');status.textContent=t('Please wait…','Зачекай…');
    try{await fn()}catch(e){
      const messages={
        wrong_password:t('Incorrect current password.','Неправильний поточний пароль.'),
        bad_code:t('Invalid or expired code.','Код недійсний або прострочений.'),
        email_taken:t('Email already in use.','Адреса вже використовується.'),
        mail_offline:t('Email is unavailable. Use your backup code.','Пошта недоступна. Використай резервний код.'),
        mail_failed:t('Delivery failed. Check the sender settings.','Не вдалося надіслати лист. Перевір налаштування пошти.'),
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
    const button=e.target.closest('[data-act]'),a=button?.dataset.act;
    if(!a||busy)return;
    if(a==='request'&&forgot){
      const username=area.querySelector('[name=username]');
      if(!username.reportValidity())return;
      return perform(async()=>{
        await call('request',{username:username.value.trim()});
        note(t('If your email is verified, check your inbox. Codes expire in 15 minutes.','Якщо пошту підтверджено, перевір вхідні. Код діє 15 хвилин.'));
      });
    }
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
      const r=await call(act==='reset'?v.method:act,v);
      if(!box.open)return;
      if(act==='backup'){
        info.backup=true;note(t('Shown once. Save this code now.','Код показується лише раз. Збережи його зараз.'));
        area.innerHTML='<code>'+esc(r.code)+'</code>'+btn('copy',t('Copy','Копіювати'))+btn('done',t('Done','Готово'),'primary');return;
      }
      if(act==='reset'){
        area.innerHTML=btn('close',t('Back to sign in','Назад до входу'));
        note(t('Password reset. Sign in and generate a new backup code.','Пароль змінено. Увійди та створи новий резервний код.'));return;
      }
      if(act==='email'){note(t('Enter the code below within 15 minutes.','Введи код нижче протягом 15 хвилин.'));area.querySelector('[name=code]').focus();return}
      await refresh();
      note(act==='password'?t('Password changed. Generate a fresh backup code.','Пароль змінено. Створи новий резервний код.'):t('Saved.','Збережено.'));
    });
  };
  document.body.append(box);box.showModal();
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
