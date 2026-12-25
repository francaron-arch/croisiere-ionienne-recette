/* Service worker : l'appli marche sans réseau, et prend toujours la dernière version quand il y a du réseau.
   63fd152f76 (empreinte des fichiers) et ["./", "index.html", "fb.js", "config.js", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png", "vendor/libheif-bundle.js", "photos/abelike.jpg", "photos/afales.jpg", "photos/anogi.jpg", "photos/arkoudi.jpg", "photos/atokos.jpg", "photos/boatAerien.jpg", "photos/boatBarre.jpg", "photos/boatCabine.jpg", "photos/boatCockpit.jpg", "photos/boatExt.jpg", "photos/boatPlan.jpg", "photos/boatSalon.jpg", "photos/boatTrampo.jpg", "photos/dimosari.jpg", "photos/egremni.jpg", "photos/fiskardo.jpg", "photos/foki.jpg", "photos/gidaki.jpg", "photos/grotte.jpg", "photos/kalamos.jpg", "photos/kastos.jpg", "photos/kastosSunrise.jpg", "photos/kioni.jpg", "photos/kioniMills.jpg", "photos/ligia.jpg", "photos/meganisiPlage.jpg", "photos/melissani.jpg", "photos/phare.jpg", "photos/pk.jpg", "photos/portLeone.jpg", "photos/sarakiniko.jpg", "photos/skorpios.jpg", "photos/vassiliki.jpg", "photos/vathyIth.jpg"] sont remplis par build_repo.py : une nouvelle
   empreinte = un nouveau cache, l'ancien est supprimé à l'activation. ion27rec- vaut ion27- en
   production et ion27rec- en recette : chacun ne supprime que ses propres caches.
   Stratégie : index.html et sw.js en réseau d'abord (1 s max, sinon la copie en cache) ;
   config.js en cache d'abord, rafraîchi en arrière-plan ; le reste (photos, fb.js, icônes) en cache d'abord ; polices Google en cache à part. */
const P="ion27rec-",V=P+"63fd152f76",FILES=["./", "index.html", "fb.js", "config.js", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png", "vendor/libheif-bundle.js", "photos/abelike.jpg", "photos/afales.jpg", "photos/anogi.jpg", "photos/arkoudi.jpg", "photos/atokos.jpg", "photos/boatAerien.jpg", "photos/boatBarre.jpg", "photos/boatCabine.jpg", "photos/boatCockpit.jpg", "photos/boatExt.jpg", "photos/boatPlan.jpg", "photos/boatSalon.jpg", "photos/boatTrampo.jpg", "photos/dimosari.jpg", "photos/egremni.jpg", "photos/fiskardo.jpg", "photos/foki.jpg", "photos/gidaki.jpg", "photos/grotte.jpg", "photos/kalamos.jpg", "photos/kastos.jpg", "photos/kastosSunrise.jpg", "photos/kioni.jpg", "photos/kioniMills.jpg", "photos/ligia.jpg", "photos/meganisiPlage.jpg", "photos/melissani.jpg", "photos/phare.jpg", "photos/pk.jpg", "photos/portLeone.jpg", "photos/sarakiniko.jpg", "photos/skorpios.jpg", "photos/vassiliki.jpg", "photos/vathyIth.jpg"],FRESH=["index.html","config.js","./","sw.js"];
/* (Re)télécharge la copie hors ligne : tout (installation, « Forcer la mise à jour ») ou seulement ce qui
   manque (à chaque ouverture). On écrit par-dessus sans rien vider d'abord : sans réseau, l'ancienne copie
   reste. cache:"reload" contourne le cache HTTP du navigateur (GitHub Pages garde les fichiers 10 min). */
const remplir=tout=>caches.open(V).then(c=>Promise.all(FILES.map(f=>{const k=f==="./"?"index.html":f;
  return(tout?Promise.resolve():c.match(k)).then(m=>m||fetch(new Request(f,{cache:"reload"})).then(res=>{if(!res.ok)throw new Error(f+" "+res.status);return c.put(k,res)}))})));
/* seulement les anciens caches de cette appli : ni ceux de la recette (ou de la vraie), ni les polices */
const menage=()=>caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith(P)&&k!==V&&k!=="ion27-fonts").map(k=>caches.delete(k))));
self.addEventListener("install",e=>{e.waitUntil(remplir(true).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(menage().then(()=>self.clients.claim()))});
self.addEventListener("message",e=>{if(e.data==="skip")self.skipWaiting();
  if(e.data&&typeof e.data.remplir==="boolean"){const dire=ok=>{if(e.ports[0])e.ports[0].postMessage(ok)};
    e.waitUntil(remplir(e.data.remplir).then(()=>e.data.remplir?menage():0).then(()=>dire(true),()=>dire(false)))}});
self.addEventListener("fetch",e=>{const r=e.request;if(r.method!=="GET")return;const u=new URL(r.url);
  if(u.hostname==="fonts.googleapis.com"||u.hostname==="fonts.gstatic.com"){e.respondWith(caches.open("ion27-fonts").then(c=>c.match(r).then(m=>m||fetch(r).then(res=>{c.put(r,res.clone());return res}))));return}
  if(u.origin!==location.origin)return;
  const rel=u.pathname.slice(self.registration.scope.replace(location.origin,"").length)||"./";
  if(rel.startsWith("recette/"))return; /* la recette a son propre service worker (dossier recette/) */
  /* config.js bloque l'affichage de la page : la copie tout de suite, la nouvelle pour la fois suivante */
  if(rel==="config.js"){const net=fetch(new Request(r,{cache:"no-cache"})).then(res=>{if(res.ok){const c=res.clone();caches.open(V).then(x=>x.put(r,c))}return res});
    e.waitUntil(net.catch(()=>{}));e.respondWith(caches.match(r,{ignoreSearch:true}).then(m=>m||net));return}
  if(r.mode==="navigate"||FRESH.includes(rel)){const key=r.mode==="navigate"?"index.html":r;
    /* réseau d'abord, en revalidant auprès du serveur (pas de copie périmée du cache HTTP) ; au bout
       d'une seconde, la copie gardée : en mer le réseau répond souvent à peine (#137) */
    const net=fetch(r.mode==="navigate"?new Request(u.pathname,{cache:"no-cache",credentials:"same-origin"}):new Request(r,{cache:"no-cache"})).then(res=>{if(res.ok){const c=res.clone();caches.open(V).then(x=>x.put(key,c))}return res});
    e.waitUntil(net.catch(()=>{}));
    /* une réponse en erreur (404, 503 : hébergeur en panne ou publication ratée) ne vaut pas mieux que pas de réseau :
       la copie gardée passe devant (#271). Sans copie, on montre ce que le serveur répond. */
    e.respondWith(caches.match(key,{ignoreSearch:true}).then(m=>m?Promise.race([net,new Promise(ok=>setTimeout(ok,1000))]).then(res=>res&&res.ok?res:m).catch(()=>m):net));return}
  e.respondWith(caches.match(r,{ignoreSearch:true}).then(m=>m||fetch(r).then(res=>{if(res.ok){const c=res.clone();caches.open(V).then(x=>x.put(r,c))}return res})))});
