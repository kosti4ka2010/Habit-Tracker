const CACHE='habit-tracker-v1.0.0-beta.1';
const assets=[
  "./install-mono2.html","./manifest-mono2.json","./icon-mono2-192.png","./icon-mono2-512.png",
  "./manifest-dusk.json",
  "./install-dusk.html",
  "./icon-dusk-192.png",
  "./icon-dusk-512.png",
  "./manifest-lagoon.json",
  "./install-lagoon.html",
  "./icon-lagoon-192.png",
  "./icon-lagoon-512.png",
  "./manifest-ember.json",
  "./install-ember.html",
  "./icon-ember-192.png",
  "./icon-ember-512.png",

  "./",
  "./app.css",
  "./icon-192.png",
  "./icon-activity-192.png",
  "./icon-activity-512.png",
  "./icon-christmas-192.png",
  "./icon-christmas-512.png",
  "./icon-classic-192.png",
  "./icon-classic-512.png",
  "./icon-emerald-192.png",
  "./icon-emerald-512.png",
  "./icon-festive-glass-192.png",
  "./icon-festive-glass-512.png",
  "./icon-frost-192.png",
  "./icon-frost-512.png",
  "./icon-glass-192.png",
  "./icon-glass-512.png",
  "./icon-midnight-192.png",
  "./icon-midnight-512.png",
  "./icon-minimal-192.png",
  "./icon-minimal-512.png",
  "./icon.png",
  "./index.html",
  "./install-activity.html",
  "./install-christmas.html",
  "./install-classic.html",
  "./install-emerald.html",
  "./install-festive-glass.html",
  "./install-frost.html",
  "./install-glass.html",
  "./install-midnight.html",
  "./install-minimal.html",
  "./manifest-activity.json",
  "./manifest-christmas.json",
  "./manifest-classic.json",
  "./manifest-emerald.json",
  "./manifest-festive-glass.json",
  "./manifest-frost.json",
  "./manifest-glass.json",
  "./manifest-midnight.json",
  "./manifest-minimal.json",
  "./manifest.json",
  "./winter-evergreen.svg",
  "./winter-midnight.svg",
  "./winter-village.svg",
  "./winter-desktop-evergreen.svg",
  "./winter-desktop-midnight.svg",
  "./winter-desktop-village.svg",
  "./core.js",
  "./habits.js",
  "./interface.js",
  "./backup.js",
  "./onboarding.js",
  "./appearance.js",
  "./history.js",
  "./merge.js",
  "./cloud.js",
  "./app.js"
];
const shell=new Set(assets.map(a=>new URL(a,self.registration.scope).href));
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  await Promise.all(assets.map(async path=>{
    const url=new URL(path,self.registration.scope);
    const key=url.href;
    if(path.startsWith('./install-')&&url.hostname.endsWith('.pages.dev'))url.pathname=url.pathname.replace(/\.html$/,'');
    if(/\.(js|css)$/.test(path))url.searchParams.set('build',CACHE);
    const response=await fetch(url,{cache:'reload'});
    if(!response.ok)throw Error('Could not cache '+path);
    await cache.put(key,response);
  }));
  await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('habit-tracker-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==self.location.origin||!u.href.startsWith(self.registration.scope))return;u.search='';u.hash='';if(/\/install-[a-z0-9-]+$/.test(u.pathname))u.pathname+='.html';if(!shell.has(u.href))return;e.respondWith(caches.open(CACHE).then(async c=>await c.match(u.href)||fetch(e.request)));});
