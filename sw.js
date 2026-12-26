/* Service worker : l'appli marche sans réseau, et prend toujours la dernière version quand il y a du réseau.
   build_repo.py remplit trois repères : la liste des fichiers avec l'empreinte de chacun, l'empreinte de
   cette liste (une nouvelle = un nouveau cache, l'ancien est supprimé à l'activation) et le préfixe, ion27-
   en production, ion27rec- en recette : chacun ne lit et ne supprime que ses propres caches.
   Mise à jour (#161) : ce qui n'a pas changé est recopié de l'ancien cache, le reste seul est téléchargé.
   Rien n'entre dans la copie sans ressembler au fichier attendu (#288, voir « bonne »).
   Stratégie : index.html et sw.js en réseau d'abord (1 s max, sinon la copie en cache) ;
   config.js en cache d'abord, rafraîchi en arrière-plan ; le reste (photos, fb.js, icônes) en cache d'abord ; polices Google en cache à part. */
const P="ion27rec-",V=P+"d46a7c56f2",FILES={"index.html": "ad7a6aef3ec79236", "fb.js": "4a8d1b20d9bec9f7", "config.js": "2ce684c9f6f05f47", "manifest.webmanifest": "6502d6019bf7c7b2", "icons/icon-192.png": "28e5b9dd1290e7a6", "icons/icon-512.png": "b7eeb843458fcac5", "icons/apple-touch-icon.png": "ef9947cd2eae12b7", "vendor/libheif-bundle.js": "793b36c913689784", "photos/abelike.jpg": "cb5df8db1ceb8923", "photos/afales.jpg": "8556b5761b9f40fe", "photos/anogi.jpg": "fcbb64a2377706de", "photos/arkoudi.jpg": "4891a3f5a35baace", "photos/atokos.jpg": "09be9ba506b8e346", "photos/boatAerien.jpg": "9a9e953bc203997c", "photos/boatAnnexe.jpg": "790de06b291b7a70", "photos/boatBarre.jpg": "a3458119e7825926", "photos/boatCabine.jpg": "7b1071c8e2fa5d15", "photos/boatCabine2.jpg": "855d428cf48a6b2a", "photos/boatCabine3.jpg": "b1168e965011f9ba", "photos/boatCarre.jpg": "81298ff10b87de51", "photos/boatCartes.jpg": "2c1f9b84a40d2b11", "photos/boatCockpit.jpg": "301483d14da4373e", "photos/boatCockpit2.jpg": "c7e03aab9b2f5020", "photos/boatDouche.jpg": "d37f3c900b862684", "photos/boatExt.jpg": "5b55dd9db46e8202", "photos/boatMat.jpg": "ddcb450c5465e0ea", "photos/boatPlan.jpg": "e65c12fa9fd34803", "photos/boatPointe.jpg": "cd43a7041379075c", "photos/boatSalon.jpg": "3db54bd39fa3aa88", "photos/boatSiege.jpg": "c425d67dcbf8ffb1", "photos/boatSolaire.jpg": "66d5980ae7adf21a", "photos/boatTrampo.jpg": "4d7ec8f7d2b3d169", "photos/dimosari.jpg": "40cf4be64fb0b3e2", "photos/egremni.jpg": "5ba7df6fd5b0014e", "photos/fiskardo.jpg": "6d16b92b256b165d", "photos/foki.jpg": "9371128d3fd07b4b", "photos/gidaki.jpg": "f4ca1609c4e3b739", "photos/grotte.jpg": "26c656b38eb5e477", "photos/kalamos.jpg": "6a5c41e696f84c0d", "photos/kastos.jpg": "e14aec74fd0b0a54", "photos/kastosSunrise.jpg": "8fb4a352dbb24c2d", "photos/kioni.jpg": "d03607f5e42adf46", "photos/kioniMills.jpg": "0b1b1c9a13608dd9", "photos/ligia.jpg": "3c2b100a3ac4facc", "photos/meganisiPlage.jpg": "95d231abfaa67347", "photos/melissani.jpg": "8a6d6d8e04306c59", "photos/phare.jpg": "f46278cf1bbe7995", "photos/pk.jpg": "96fcfb5beb431678", "photos/portLeone.jpg": "78ddf94ed17f3a43", "photos/sarakiniko.jpg": "0345bbb806bc724a", "photos/skorpios.jpg": "0c0f09c019e8446a", "photos/vassiliki.jpg": "5cae38cacea3c4b5", "photos/vathyIth.jpg": "ecade9d1bc237773"},FRESH=["index.html","config.js","./","sw.js"];
/* les anciens caches de cette appli : ni ceux de la recette (ou de la vraie), ni les polices */
const anciens=()=>caches.keys().then(ks=>ks.filter(k=>k.startsWith(P)&&k!==V&&k!=="ion27-fonts"));
const menage=()=>anciens().then(ks=>Promise.all(ks.map(k=>caches.delete(k))));
/* La réponse a-t-elle le contenu attendu ? Recalculé sur les octets, jamais noté à côté : ça marche dès la
   première mise à jour, et une copie abîmée se voit. On lit un clone : l'original reste à ranger. */
const conforme=async(f,res)=>{const h=await crypto.subtle.digest("SHA-256",await res.clone().arrayBuffer());
  return[...new Uint8Array(h)].map(x=>x.toString(16).padStart(2,"0")).join("").startsWith(FILES[f])};
/* À l'usage (hors installation) : une réponse « OK » mérite-t-elle d'être gardée sous ce nom ? (#288)
   La page et config.js sont souvent plus récents que la liste : on les reconnaît à leur contenu (la marque de fin
   de app.html dit que la page est celle de l'appli, et entière). Les autres fichiers de la liste : leur empreinte. */
const MARQUE="<!-- appli complète -->";
const bonne=async(f,res)=>{if(!res.ok)return false;
  if(f==="index.html")return(await res.clone().text()).includes(MARQUE);
  if(f==="config.js"){const t=await res.clone().text();return!t.trimStart().startsWith("<")&&t.includes("window.FIREBASE_CONFIG")&&/\}\s*;\s*$/.test(t)} /* un fichier coupé en route ne finit pas par « }; » */
  return!FILES[f]||conforme(f,res)};
/* range la réponse dans la copie si elle est bonne ; lit un clone, la page reçoit l'original sans attendre */
const ranger=(e,f,cle,res)=>{const c=res.clone();e.waitUntil(bonne(f,c).then(async ok=>{if(ok)await(await caches.open(V)).put(cle,c)}).catch(()=>{}))};
/* Copie déjà gardée et conforme, ou rien. V d'abord (une installation coupée reprend où elle en était).
   Un cache effacé pendant la lecture n'est pas une erreur : le fichier sera téléchargé. */
const gardee=async f=>{for(const n of[V,...await anciens()])try{
    for(const m of await(await caches.open(n)).matchAll(f,{ignoreSearch:true}))if(await conforme(f,m))return m}catch(_){}
  return null};
/* Télécharge un fichier et refuse un contenu inattendu (ancien fichier encore servi, page d'un portail wifi) :
   second essai à une autre adresse, puis erreur. Pareil pour une réponse en erreur, elle aussi gardée en mémoire. cache:"reload" contourne le cache HTTP du navigateur
   (GitHub Pages garde les fichiers 10 min). */
const telecharge=async f=>{let etat;for(const u of[f,f+"?h="+FILES[f]]){const res=await fetch(new Request(u,{cache:"reload"}));
    etat=res.status;if(res.ok&&await conforme(f,res))return res}
  throw new Error(f+" : contenu inattendu ("+etat+")")};
/* Remplit la copie hors ligne. "neuf" (installation) : garde ce qui est conforme, télécharge le reste.
   "manque" (à chaque ouverture) : seulement les fichiers absents ; index.html et config.js y sont souvent plus
   récents que la liste, ne pas les vérifier. "tout" (« Forcer la mise à jour ») : retélécharge tout.
   On écrit par-dessus sans rien vider : un échec laisse l'ancienne copie, et garde ce qui est déjà arrivé.
   Les copies sont vérifiées une par une, pour ne pas charger tous les fichiers en mémoire à la fois. */
const remplir=async mode=>{const c=await caches.open(V),reste=[];
  for(const f in FILES){const la=mode!=="tout"&&await c.match(f);if(la&&(mode==="manque"||await conforme(f,la)))continue;
    const m=mode==="tout"?null:await gardee(f);if(m)await c.put(f,m);else reste.push(f)}
  const rates=(await Promise.allSettled(reste.map(f=>telecharge(f).then(res=>c.put(f,res))
    .catch(err=>{const m=String(err&&err.message||err);throw new Error(m.startsWith(f+" ")?m:f+" : "+m)})))).filter(r=>r.status==="rejected");
  if(rates.length)throw rates[0].reason};
/* Installation ratée : la page seule peut l'écrire au journal technique, et la raison n'est connue qu'ici (#290).
   Seules les pages de cette appli sont prévenues : la recette et la vraie appli partagent la même origine. */
const prevenir=err=>self.clients.matchAll({type:"window",includeUncontrolled:true}).then(cs=>{for(const c of cs)
  if(c.url.startsWith(self.registration.scope))c.postMessage({majRatee:String(err&&err.message||err)})}).catch(()=>{});
self.addEventListener("install",e=>{e.waitUntil(remplir("neuf").then(()=>self.skipWaiting(),err=>prevenir(err).then(()=>{throw err})))});
self.addEventListener("activate",e=>{e.waitUntil(menage().then(()=>self.clients.claim()))});
self.addEventListener("message",e=>{if(e.data==="skip")self.skipWaiting();
  if(e.data&&typeof e.data.remplir==="boolean"){const dire=ok=>{if(e.ports[0])e.ports[0].postMessage(ok)};
    e.waitUntil(remplir(e.data.remplir?"tout":"manque").then(()=>e.data.remplir?menage():0).then(()=>dire(true),()=>dire(false)))}});
self.addEventListener("fetch",e=>{const r=e.request;if(r.method!=="GET")return;const u=new URL(r.url);
  if(u.hostname==="fonts.googleapis.com"||u.hostname==="fonts.gstatic.com"){e.respondWith(caches.open("ion27-fonts").then(c=>c.match(r).then(m=>m||fetch(r).then(res=>{c.put(r,res.clone());return res}))));return}
  if(u.origin!==location.origin)return;
  const rel=u.pathname.slice(self.registration.scope.replace(location.origin,"").length)||"./";
  /* carte détaillée (#242) : la page la garde dans son propre cache et la vérifie ; rien ici, sinon 8 Mo de plus
     dans la copie de l'appli, effacés à la version suivante */
  if(rel.startsWith("cartes/"))return;
  if(rel.startsWith("recette/"))return; /* la recette a son propre service worker (dossier recette/) */
  if(rel==="demo"||rel.startsWith("demo/"))return; /* la démo (#345) n'entre jamais dans la copie de l'appli */
  /* config.js bloque l'affichage de la page : la copie tout de suite, la nouvelle pour la fois suivante */
  if(rel==="config.js"){const net=fetch(new Request(r,{cache:"no-cache"})).then(res=>{ranger(e,rel,r,res);return res});
    e.waitUntil(net.catch(()=>{}));e.respondWith(caches.match(r,{ignoreSearch:true}).then(m=>m||net));return}
  /* seule l'adresse de l'appli est l'appli : un autre fichier ouvert comme une page suit la voie commune (#288) */
  const appli=r.mode==="navigate"&&(rel==="./"||rel==="index.html");
  if(appli||r.mode!=="navigate"&&FRESH.includes(rel)){const key=appli?"index.html":r,nom=appli||rel==="./"?"index.html":rel;
    /* réseau d'abord, en revalidant auprès du serveur (pas de copie périmée du cache HTTP) ; au bout
       d'une seconde, la copie gardée : en mer le réseau répond souvent à peine (#137). La page doit être
       arrivée entière pour être reconnue. */
    const net=fetch(appli?new Request(u.pathname,{cache:"no-cache",credentials:"same-origin"}):new Request(r,{cache:"no-cache"})).then(async res=>{
      const bon=await bonne(nom,res),c=bon&&res.clone();
      return{res,bon,range:bon?caches.open(V).then(x=>x.put(key,c)).catch(()=>{}):0}});
    e.waitUntil(net.then(n=>n.range).catch(()=>{}));
    /* une réponse en erreur (404, 503 : hébergeur en panne ou publication ratée) ou qui n'est pas l'appli ne vaut pas
       mieux que pas de réseau : la copie gardée passe devant (#271, #288). Sans copie, on montre ce que le serveur répond. */
    e.respondWith(caches.match(key,{ignoreSearch:true}).then(m=>m?Promise.race([net,new Promise(ok=>setTimeout(ok,1000))]).then(n=>n&&n.bon?n.res:m).catch(()=>m):net.then(n=>n.res)));return}
  e.respondWith(caches.match(r,{ignoreSearch:true}).then(m=>m||fetch(r).then(res=>{ranger(e,rel,r,res);return res})))});
