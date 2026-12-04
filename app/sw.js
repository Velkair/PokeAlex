const C='pokealex-__APP_V__',IMG='pokealex-img',SHELL=['./','index.html','manifest.webmanifest','icon-180.png','icon-512.png'];
// Photos de cartes et bibliothèques (scan, QR) : gardées pour marcher sans réseau
const KEEP=/^https:\/\/(assets\.tcgdex\.net|limitlesstcg\.nyc3\.(cdn\.)?digitaloceanspaces\.com|images\.pokemontcg\.io|www\.pokemon-card\.com\/assets|cdn\.jsdelivr\.net)\//;
const MAXIMG=600;
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(SHELL)));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C&&x!==IMG).map(x=>caches.delete(x)))));self.clients.claim()});
async function trim(){const c=await caches.open(IMG),k=await c.keys();for(let i=0;i<k.length-MAXIMG;i++)await c.delete(k[i])}
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  const u=new URL(e.request.url);
  if(KEEP.test(e.request.url)){
    // d'abord l'appareil, sinon le réseau (et on garde une copie)
    e.respondWith(caches.open(IMG).then(c=>c.match(e.request).then(hit=>hit||fetch(e.request).then(r=>{if(r.ok||r.type==='opaque'){c.put(e.request,r.clone());trim()}return r}))));
    return;
  }
  if(u.origin!==location.origin)return; // prix en direct : toujours le réseau
  // fichiers de l'app et données de la nuit : réseau d'abord, copie de l'appareil si pas de réseau
  const key=u.search&&u.pathname.includes('/data/')?u.origin+u.pathname:e.request; // une seule copie par fichier de données
  e.respondWith(fetch(e.request).then(r=>{if(r.ok){const cp=r.clone();caches.open(C).then(c=>c.put(key,cp))}return r})
    .catch(()=>caches.match(key).then(m=>m||caches.match(e.request,{ignoreSearch:true})).then(m=>m||(e.request.mode==='navigate'?caches.match('./'):undefined))));
});
