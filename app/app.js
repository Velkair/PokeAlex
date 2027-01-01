{
/* ================= Outils ================= */
const LIM='https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/';
const IMGV='2026-12-05b'; // version de la table des photos vérifiées
const LIMJ='https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpc/';
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ls={get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}},set(k,v){const j=JSON.stringify(v);try{localStorage.setItem(k,j);return true}catch(e){
  // mémoire pleine : on jette ce qui se retélécharge tout seul, on réessaie, et sinon on le DIT (jamais une perte muette)
  try{for(const c of ['phC','pptC','wishP'])if(c!==k)localStorage.removeItem(c);localStorage.setItem(k,j);return true}catch(x){if(Date.now()-(ls.full||0)>6e4){ls.full=Date.now();setTimeout(()=>{try{toast('⚠ Mémoire de cet appareil pleine : la dernière modification n\'est pas enregistrée ici')}catch(y){}},0)}return false}}}};
/* Langue des cartes : FR / JAP / EN (Cardmarket : 2 = français, 7 = japonais, 1 = anglais) */
const LANGS={fr:{code:'FR',flag:'🇫🇷',adj:'française',adjs:'françaises',cm:2,ex:['159/086','4/102','TG05/TG30','SV107/SV122','GG44/GG70']},
  ja:{code:'JAP',flag:'🇯🇵',adj:'japonaise',adjs:'japonaises',cm:7,ex:['201/165','238/172','110/100','001']},
  en:{code:'EN',flag:'🇬🇧',adj:'anglaise',adjs:'anglaises',cm:1,ex:['199/165','4/102','TG05/TG30','GG44/GG70']}};
let LANG=LANGS[ls.get('lang','fr')]?ls.get('lang','fr'):'fr';
const L=()=>LANGS[LANG];
let DESK=matchMedia('(min-width:1024px)').matches,padDesk=ls.get('padDesk',false); // version Mac
const lk=k=>LANG==='fr'?k:k+'-'+LANG; // clé de stockage propre à la langue
const API_=()=>`https://api.tcgdex.net/v2/${LANG}/`;
/* Noms japonais → noms français (Pokémon), pour comprendre une carte japonaise d'un coup d'œil */
let JPN=null,JPK=[];
const JP_EXTRA={'リーリエ':'Lilie','ナンジャモ':'Mashynn','ボスの指令':'Ordres du Boss','博士の研究':'Recherches Professorales','ハイパーボール':'Hyper Ball','ふしぎなアメ':'Super Bonbon'};
const JP_REG=[['アローラ',"d'Alola"],['ガラル','de Galar'],['ヒスイ','de Hisui'],['パルデア','de Paldea'],['ロケット団の','de la Team Rocket'],['ダーク','Obscur']];
async function loadJPN(){
  if(JPN)return JPN;
  let d=await idbGetK('kv','jpn');
  if(!d){try{d=await getJSON('jpnames.json',2,15000);idbPutK('kv','jpn',d)}catch(e){return null}}
  JPN=Object.assign({},d,JP_EXTRA);JPK=Object.keys(JPN).sort((a,b)=>b.length-a.length);return JPN;
}
/* Nom anglais d'une carte japonaise (pour les recherches eBay.com / PriceCharting / PSA) */
let JPEN=null;
// Anciennes cartes japonaises (1996-2001, sans numéro de carte) : le « No. 026 » imprimé est le numéro du Pokédex
let JADEX=null,JADEXR=null;
async function loadJADEX(){if(JADEX)return JADEX;JADEX=await idbGetK('kv','jadex').catch(()=>null);
  if(!JADEX){try{JADEX=await getJSON('jadex.json',2,15000);idbPutK('kv','jadex',JADEX)}catch(e){JADEX=null;return {}}}
  JADEXR={};for(const[d,ids]of Object.entries(JADEX))for(const id of ids)JADEXR[id]=JADEXR[id]||+d;return JADEX}
async function loadJPEN(){if(JPEN)return JPEN;try{JPEN=await getJSON('jpnames-en.json',2,15000)}catch(e){JPEN={}}return JPEN}
const JP_REG_EN=[['アローラ','Alolan '],['ガラル','Galarian '],['ヒスイ','Hisuian '],['パルデア','Paldean '],['ロケット団の',"Team Rocket's "],['ダーク','Dark ']];
function jpEn(n){
  if(!JPEN||!n||!/[\u3040-\u30ff\u4e00-\u9fff]/.test(n))return '';
  const k=Object.keys(JPEN).sort((a,b)=>b.length-a.length).find(x=>n.includes(x));if(!k)return '';
  const i=n.indexOf(k);let pre=n.slice(0,i),post=n.slice(i+k.length).trim().replace(/^([XY])(ex|EX)$/,'$1 $2');
  let px='';if(pre.endsWith('メガ'))px='Mega ';for(const [j,e] of JP_REG_EN)if(pre.includes(j))px=e+px;
  return (px+JPEN[k]+(post&&/^[A-Za-zδ0-9 ]+$/.test(post)?' '+post:'')).trim();
}
function jpFr(n){
  if(!JPN||!n||!/[\u3040-\u30ff\u4e00-\u9fff]/.test(n))return '';
  // anciennes cartes : « ダーク » (obscur) et « 輝く » (brillant), parfois nom tronqué dans la base (ライチュ → ライチュウ)
  let tag='';const P0=[['ダーク',' obscur'],['輝く',' brillant'],['わるい',' obscur'],['ひかる',' brillant'],['やさしい',' lumineux']];
  for(const [j,f] of P0)if(n.startsWith(j)&&!JPK.some(x=>n.startsWith(x)&&x.length>j.length+1&&n.slice(x.length).trim()==='')){const r=n.slice(j.length);if(JPK.some(x=>r.includes(x)||(x.startsWith(r)&&x.length-r.length===1))){tag=f;n=r}break}
  // parmi les noms trouvés, celui qui laisse le moins de caractères non traduits
  const left=x=>{const i=n.indexOf(x);return (n.length-x.length)*2-(i===0?1:0)};
  let k=JPK.filter(x=>n.includes(x)).sort((a,b)=>left(a)-left(b)||b.length-a.length)[0];
  if(!k){k=JPK.find(x=>x.startsWith(n)&&x.length-n.length===1);if(k)n=k}
  if(!k)return '';
  const i=n.indexOf(k);let pre=n.slice(0,i),post=n.slice(i+k.length).trim().replace(/^([XY])(ex|EX)$/,'$1 $2');
  let out=JPN[k]+tag,reg='';
  if(pre.endsWith('メガ')){out='Méga-'+out;pre=pre.slice(0,-2)}
  for(const [j,f] of JP_REG)if(pre.includes(j)){reg+=' '+f;pre=pre.replace(j,'')}
  if(/^[A-Za-zδ0-9 ]+$/.test(post))out+=' '+post;else if(post)out+=' '+post;
  // cartes des champions d'arène (1998-2000) : « マチスのライチュウ » → « Raichu de Major Bob »
  const GYM={'タケシ':'Pierre','カスミ':'Ondine','マチス':'Major Bob','エリカ':'Érika','キョウ':'Koga','ナツメ':'Morgane','カツラ':'Auguste','サカキ':'Giovanni','ロケット団':'la Team Rocket','R団':'la Team Rocket','ハヤト':'Albert','ツクシ':'Hector','アカネ':'Blanche','マツバ':'Mortimer','シジマ':'Chuck','ミカン':'Jasmine','ヤナギ':'Frédo','イブキ':'Sandra','アンズ':'Jeannine','イツキ':'Clément','シバ':'Aldo','カリン':'Marion','ワタル':'Peter','ホロン':'Holon'};
  const gm=pre.match(/^(タケシ|カスミ|マチス|エリカ|キョウ|ナツメ|カツラ|サカキ|ロケット団|R団|ハヤト|ツクシ|アカネ|マツバ|シジマ|ミカン|ヤナギ|イブキ|アンズ|イツキ|シバ|カリン|ワタル|ホロン)の$/);if(gm)return out+' de '+GYM[gm[1]]+reg;
  return (pre&&!/^[のの\s]*$/.test(pre)?pre+' ':'')+out+reg;
}
// Requêtes robustes : délai max 8 s par essai, nouvelles tentatives
async function getJSON(u,tries=3,ms=8000){let e;for(let i=0;i<tries;i++){try{const r=await fetch(u,{signal:AbortSignal.timeout?AbortSignal.timeout(ms):undefined});if(r.ok)return await r.json();e=new Error(r.status);if(r.status===404)break}catch(x){e=x}await new Promise(s=>setTimeout(s,300*(i+1)))}throw e}
const eur=v=>v==null||isNaN(v)?'—':v.toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2})+'\u00a0€';
const nEur=v=>v==null||v===''?'':Number.isInteger(+v)?String(v):(+v).toFixed(2).replace('.',','); // valeur d'une case de prix : 10250,50 et non 10250,5
const plur=(n,m)=>`${n} ${m}${n>1?'s':''}`;
const fold=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
const nn=x=>fold(x).replace(/[^a-z0-9]/g,'');
function ago(t){const h=Math.round((Date.now()-t)/36e5);return h<1?"il y a moins d'1 h":h<48?'il y a '+h+' h':'il y a '+Math.round(h/24)+' jours'}
const hasJp=x=>/[\u3040-\u30ff\u4e00-\u9fff]/.test(String(x||''));
// Comparaison de noms : lettres latines simplifiées, ou texte japonais brut
const nm=x=>hasJp(x)?String(x).replace(/[\s・]/g,''):nn(x);
function nkey(x){const m=String(x).toUpperCase().replace(/\s+/g,'').match(/^([A-Z]*)(\d+)([A-Z]*)$/);return m?m[1]+(+m[2])+m[3]:String(x).toUpperCase()}

/* ================= Réglages ================= */
let cfg=Object.assign({ref:'med',pct:60,rnd:0.1},ls.get('cfg',{}));
let brand=ls.get('brand',{name:'',siret:'',addr:'',contact:'',logo:''});
let cli=Object.assign({pct:Math.max(30,(cfg.pct||60)-5),pin:''},ls.get('cli',{}));
let saleRule=Object.assign({on:true,mm:20},ls.get('saleRule',{})),OFF=null,wish=ls.get('wish',[]),lotMode=ls.get('lotMode',false),fsel=new Set(),lastInvIt=null;
const ADMIN_H='6e8c78ff3e5ac0809a4a3c987c13c54367c4fcbb88c9368328587df3f49f21a9';const USER=ls.get('admH','')!==ADMIN_H; // appli publique tant que le code créateur n'a pas été tapé sur cet appareil
const VIEWCLI=!USER&&(()=>{try{return !!sessionStorage.getItem('client')}catch(e){return false}})(); // créateur qui montre l'appli à un client
let CLIENT=USER||VIEWCLI;
// Appli publique « complète » (collection, wishlist, vendre à distance en Mondial Relay) : en veille pour l'instant.
// Pour la rallumer pour tout le monde : PUB_FULL0=true. Le code reste en place et testé.
const PUB_FULL0=false,PUB_FULL=PUB_FULL0||ls.get('pubFull',false),LITE=(USER&&!PUB_FULL)||VIEWCLI; // LITE : chercher une carte → cote + prix de reprise
const SIMPLE=()=>LITE;
// Appli « essentielle » (par défaut pour Alex) : Prix, Stock, Ventes, Réglages. Tout le reste (Marché, Bilan, Échange, Pokédex, lots…)
// reste en place et se rallume dans Réglages > Application > « Afficher toutes les fonctions ».
const ESS=!USER&&!VIEWCLI&&!ls.get('fullApp',false);let essReady=false; // accueil dessiné une fois tout le fichier chargé
let RQK=ls.get('rqk',null),RQS=ls.get('rqs',{}),RQOUT=ls.get('rqOut',{}),RQCFG=ls.get('rqcfg',{mr:{},shipMax:6,days:7,u:0}),SALES=ls.get('sales',[]); // rachat à distance
let lot=ls.get('lot',[]);
let reg=ls.get('reg',[]);

/* Grille selon l'état : % de la cote Cardmarket pour le rachat et pour la vente */
const ETS=['NM','EX','GD','LP','PL','PO'];
const GRID0={v:2,buy:{NM:75,EX:65,GD:55,LP:45,PL:30,PO:20},sell:{NM:100,EX:90,GD:75,LP:65,PL:50,PO:35},tiers:[{max:2,pct:40},{max:10,pct:60}]};
let grid=ls.get('grid',null);
if(!grid||grid.v!==2){grid=JSON.parse(JSON.stringify(GRID0));ls.set('grid',grid);cfg.pct=grid.buy.NM;ls.set('cfg',cfg)}
if(USER){const P=ls.get('pro',null);if(P)proApply(P)}
const GLAB={NM:'NM',EX:'EX',GD:'GD',LP:'LP',PL:'PL',PO:'PO'};
const etOk=et=>ETS.includes(et)?et:'NM';
const gk=etOk; // compatibilité
const buyBase=et=>{et=etOk(et);return et==='NM'?cfg.pct:grid.buy[et]};
// Palier selon la valeur : les petites cartes sont rachetées moins cher (frais d'envoi, commission, temps)
const tierOf=v=>{if(v==null)return null;for(const t of (grid.tiers||[]).slice().sort((a,b)=>a.max-b.max))if(v<t.max)return t;return null};
const tierPct=v=>tierOf(v)?.pct??null,tierMax=v=>tierOf(v)?.max??null;
const buyPctV=(et,v)=>{const b=buyBase(et),t=tierPct(v);return t==null?b:Math.round(t*b/buyBase('NM'))};
const buyPct=et=>buyBase(et);
const sellPct=et=>grid.sell[etOk(et)]??100;
function bidAt(v,pct){const r=+cfg.rnd||0.01;return Math.max(0,Math.floor(v*pct/100/r+1e-9)*r)}
function bid(v){return bidAt(v,buyPctV('NM',v))}

/* ================= Base des cartes ================= */
let DB=null,byId=new Map(),byKey=new Map(),dbLoading=null,dbLang=null;
const MEM={}; // bases déjà chargées (bascule de langue instantanée)
/* Cartes japonaises absentes de TCGdex : liste Limitless + prix du guide public Cardmarket (data/ja-prices.json, chaque nuit) */
const LIMO=new Map();let JAP=null;
async function loadJaP(){
  if(JAP)return JAP;
  const c=await idbGetK('kv','japrices');
  if(c&&c.av==='__APP_V__'&&Date.now()-c.got<12*36e5){JAP=c.m;return JAP}
  try{const m=await getJSON('data/ja-prices.json?d='+dayKey(),2,20000);JAP=m.prices||{};idbPutK('kv','japrices',{got:Date.now(),av:'__APP_V__',m:JAP})}catch(e){if(c)JAP=c.m}
  return JAP;
}
function limCard(id){
  const o=LIMO.get(id),x=JAP?.[id],S=MEM.ja?.sets?.[o.sid]||{},p=x?.p;
  return {id,localId:o.no,name:o.n,set:{id:o.sid,name:S.n},rarity:x?.r||'',image:null,lim:x||{none:1},cmName:x?.en||'',
    pricing:p?{cardmarket:{idProduct:x.pid,...p}}:null,variants:{normal:true}};
}
function prepDB(d){
  DB=d;byId=new Map();byKey=new Map();MEM[d.lang||'fr']=d;
  for(const c of d.cards){
    const sid=c[0].slice(0,c[0].length-c[1].length-1);
    const o={id:c[0],no:c[1],n:c[2],img:c[3],hp:c[4],il:c[5],sid};
    if(d.lang==='ja'){o.fr=jpFr(o.n);if(c[6]===1){o.lim=1;LIMO.set(o.id,o)}}
    else if(c[6]===2)o.ens=1;
    byId.set(o.id,o);
    const k=nkey(o.no);if(!byKey.has(k))byKey.set(k,[]);byKey.get(k).push(o);
  }
  if(typeof stateUI==='function')stateUI();
}
// Stockage sur le téléphone : base des cartes + fiches déjà consultées (utile si le réseau est faible)
let idbP=null;
function idb(){return idbP||(idbP=new Promise(ok=>{try{const q=indexedDB.open('pokeprix',2);q.onupgradeneeded=()=>{const db=q.result;if(!db.objectStoreNames.contains('kv'))db.createObjectStore('kv');if(!db.objectStoreNames.contains('cards'))db.createObjectStore('cards')};q.onsuccess=()=>ok(q.result);q.onerror=()=>ok(null)}catch(e){ok(null)}}))}
async function idbGetK(st,k){const db=await idb();if(!db)return null;return new Promise(r=>{try{const t=db.transaction(st).objectStore(st).get(k);t.onsuccess=()=>r(t.result||null);t.onerror=()=>r(null)}catch(e){r(null)}})}
async function idbPutK(st,k,v){const db=await idb();if(!db)return;try{db.transaction(st,'readwrite').objectStore(st).put(v,k)}catch(e){}}
const idbGet=()=>idbGetK('kv',lk('db')),idbSet=v=>idbPutK('kv',lk('db'),v);
const CC=new Map(),FRESH=6*36e5;
// noms de séries en français (TCGdex renvoie parfois le nom anglais, ex. « SVP Black Star Promos »)
async function fetchCard(id,lang){const v=await fetchCard0(id,lang),L=lang||LANG,sid=v?.d?.set?.id,n=L==='fr'&&L===LANG&&sid?setOf(sid).n:'';return n&&v.d.set.name!==n?{...v,d:{...v.d,set:{...v.d.set,name:n}}}:v}
async function fetchCard0(id,lang){
  lang=lang||LANG;const key=lang==='fr'?id:lang+':'+id;
  if(lang==='ja'&&LIMO.has(id)){await loadJaP();return {t:Date.now(),d:limCard(id)}}
  const m=CC.get(key);if(m&&!m.stale&&m.av==='__APP_V__'&&Date.now()-m.t<FRESH)return m; // av : une carte gardée d'une version précédente est revérifiée (fiche corrigée la nuit)
  if(navigator.onLine===false&&!m){const c0=await idbGetK('cards',key);if(c0)return {...c0,stale:true};const o=await offFetch(id,lang);if(o)return o}
  const c=m||await idbGetK('cards',key);
  if(c&&!c.stale&&c.av==='__APP_V__'&&Date.now()-c.t<FRESH){CC.set(key,c);return c}
  const ens=lang==='fr'&&byId.get(id)?.ens&&(DB?.lang||'fr')==='fr'?byId.get(id):null;
  try{const net=getJSON(`https://api.tcgdex.net/v2/${ens?'en':lang}/cards/`+encodeURIComponent(id),3,7000);
    // réseau lent (brocante, sous-sol…) : au bout de 4 s on affiche le prix gardé sur l'appareil, sans attendre
    let d=await Promise.race([net,new Promise(r=>setTimeout(()=>r(null),4000))]);
    if(!d){const fb=c?{...c,stale:true}:await offFetch(id,lang);if(fb){net.then(x=>{if(x&&!ens)idbPutK('cards',key,{t:Date.now(),d:x})}).catch(()=>{});return fb}d=await net}
    if(ens&&d){const S=setOf(ens.sid);d={...d,enName:d.name,name:ens.n,ensrc:1,set:{...(d.set||{}),name:S.n||d.set?.name}}}
    // TCGdex n'a pas relié la carte à Cardmarket : prix de la fiche retrouvée par PokéAlex (vérification de nuit)
    if(d){await loadOff(lang);const O=OFFS[lang];
      // contrôle carte par carte de la nuit : la fiche donnée par TCGdex était celle d'une autre carte
      if(O?.fix&&id in O.fix){const oc=O.fix[id]?offCard(id,lang):null;
        d=oc?{...d,variants_detailed:undefined,variants:oc.variants,pricing:{...(d.pricing||{}),cardmarket:oc.pricing.cardmarket},pmatch:3,nightPrice:1}:{...d,variants_detailed:undefined,pricing:{...(d.pricing||{}),cardmarket:null},pbad:1}}
      else if(!d.pricing?.cardmarket?.idProduct){const oc=offCard(id,lang);if(oc)d={...d,variants_detailed:undefined,pricing:{...(d.pricing||{}),cardmarket:oc.pricing.cardmarket},pmatch:oc.pmatch||0,nightPrice:1}}}
    {const o0=lang===LANG?byId.get(id):null;if(d&&o0&&!ens&&o0.n&&d.name!==o0.n)d={...d,name:o0.n,tname:d.name}}
    const v={t:Date.now(),av:'__APP_V__',d};CC.set(key,v);idbPutK('cards',key,v);return v}
  catch(e){if(c){const v={...c,stale:true};CC.set(key,v);return v}return await offFetch(id,lang)}
}
const cached=id=>CC.get(LANG==='fr'?id:LANG+':'+id);
async function fallbackDB(){
  const [cards,sets]=await Promise.all([getJSON(API_()+'cards',3,25000),getJSON(API_()+'sets',3,15000)]);
  const S={};for(const s of sets)S[s.id]={n:s.name,of:s.cardCount?.official||0,tot:s.cardCount?.total||0,ab:'',se:'',rel:0};
  return {updated:Date.now(),lang:LANG,partial:true,cards:cards.filter(c=>!/^(A\d|P-A|B\d)/.test(c.id)).map(c=>[c.id,c.localId,c.name,c.image||0,0,'']),sets:S,dupes:{},extra:{}};
}
function loadDB(force){
  if(LANG==='ja'&&!JADEX)loadJADEX();
  if(dbLoading&&dbLang===LANG)return dbLoading;
  const lang=LANG;dbLang=lang;
  const p=(async()=>{
    if(lang==='ja'){await loadJPN();await loadJaP()}else await loadImgMap();
    setTimeout(()=>loadOff(lang),2500);
    if(!force&&MEM[lang]&&DB!==MEM[lang])prepDB(MEM[lang]);
    if(!force&&!DB){const c=await idbGet();if(c&&lang===LANG){c.lang=c.lang||lang;prepDB(c)}}
    if(DB&&(DB.lang||'fr')===lang&&!DB.partial&&!force&&DB.av==='__APP_V__'&&Date.now()-DB.got<12*36e5)return DB;
    let d=null;
    try{
      d=await getJSON('data/index'+(lang==='fr'?'':'-'+lang)+'.json?d='+dayKey(),2,25000);
      if(d.pending)d=DB&&(DB.lang||'fr')===lang?null:await fallbackDB();
    }catch(e){if(!DB||(DB.lang||'fr')!==lang)d=await fallbackDB()}
    if(d&&lang===LANG){d.lang=lang;d.got=Date.now();d.av='__APP_V__';prepDB(d);idbSet(d)}
    stateUI();
    return DB;
  })().finally(()=>{if(dbLoading===p)dbLoading=null});
  dbLoading=p;
  return p;
}
function stateUI(){if(!DB)return;const n=DB.cards.length.toLocaleString('fr-FR'),off=navigator.onLine===false;
  const el=$('#dbState');if(el)el.innerHTML=off?`<span class="dot off"></span>${n} cartes · hors ligne`:`<span class="dot"></span>${n} cartes<span class="dbX"> · en direct</span>`;
  const nv=$('#navState');if(nv)nv.innerHTML=off?`<span class="dot off"></span>${n} cartes ${L().code} · hors ligne (prix de la nuit)`:`<span class="dot"></span>${n} cartes ${L().code} · prix Cardmarket en direct`}
// Change chaque jour : force la lecture des données de la nuit
function dayKey(){const d=new Date();return d.getUTCFullYear()+''+(d.getUTCMonth()+1)+d.getUTCDate()}
/* Bascule de langue */
function setLang(l,quiet){
  if(!LANGS[l]||l===LANG)return;
  LANG=l;ls.set('lang',l);if(tab==='tendances')setTimeout(loadTrends,0);
  DB=null;byId=new Map();byKey=new Map();dbLoading=null;CS.clear();RES=null;
  if(MEM[l])prepDB(MEM[l]);
  lastSet=ls.get(lk('lastSet'),null);hist=ls.get(lk('hist'),[]);
  stock=null;document.body.dataset.lang=l;langUI();
  if(!quiet){input='';fresh=false;show();idle()}
  loadDB().then(()=>{if(tab==='reglages')dbInfo()}).catch(()=>{});
  if(tab==='stock'){sChips();loadStock()}
}
function langUI(){
  $('#langBtn').innerHTML=`<span class="fl">${L().flag}</span><span>${L().code}</span>`;
  document.querySelectorAll('[data-lang]').forEach(b=>b.classList.toggle('on',b.dataset.lang===LANG));
}
const setOf=sid=>DB?.sets?.[sid]||{n:'',of:0,tot:0,ab:'',se:'',rel:0};
// toutes les séries promo (numéro seul sur la carte, sans « /total ») : Wizards, Nintendo, DP… jusqu'à SVP et MEP
const PROMO_SIDS=new Set(['basep','np','dpp','hgssp','bwp','xyp','smp','swshp','svp','mep','miscp','wp']);
const isPromo=sid=>PROMO_SIDS.has(sid)||/-P$/.test(sid);
// Nom de série affiché : pour le japonais, le code imprimé sur la carte (SV2a…) d'abord
const setLabel=(sid,name)=>{const n=name||setOf(sid).n;return LANG==='ja'?sid+(n?' · '+n:''):n};
const REPRINTS={'cel25cc':'Réédition 25 ans','30th-c':'Réédition 30 ans'};
const noTotal=sid=>{const s=setOf(sid);return !s.of||/promo/i.test(s.n)||isPromo(sid)||!!REPRINTS[sid]};
function printed(no,sid){
  if(LANG==='ja'&&/^(PMCG\d|neo\d)$/.test(sid)){const d=JADEXR?.[sid+'-'+no];return d?'No. '+String(d).padStart(3,'0')+' (Pokédex)':'sans numéro'}
  const s=setOf(sid);if(!s.of||/promo/i.test(s.n)||isPromo(sid)||REPRINTS[sid])return esc(no);
  const m=String(no).match(/^([A-Z]+)(\d+)$/i);
  if(m)return esc(no)+'/'+esc(m[1])+String(s.of).padStart(m[2].length,'0');
  return /^\d+$/.test(no)?esc(no)+'/'+String(s.of).padStart(3,'0'):esc(no);
}

/* ================= Photos ================= */
/* Photos : uniquement des sources vérifiées carte par carte.
   1) photo TCGdex de la carte ; 2) photo vérifiée (nom + numéro contrôlés) de la table imgmap.json ;
   japonais : TCGdex puis Limitless (code de série contrôlé). Jamais de photo « devinée ». */
let IMGMAP=null;
async function loadImgMap(){
  if(IMGMAP)return IMGMAP;
  const c=await idbGetK('kv','imgmap');
  if(c&&c.v===IMGV){IMGMAP=c.m;return IMGMAP}
  try{const m=await getJSON('imgmap.json?v='+IMGV,2,20000);IMGMAP=m;idbPutK('kv','imgmap',{v:IMGV,m})}catch(e){if(c)IMGMAP=c.m}
  return IMGMAP;
}
function mapUrl(code,big){
  if(code[0]==='=')code=code.slice(1);
  if(code[0]==='@')return `https://assets.tcgdex.net/fr/${code.slice(1)}/${big?'high':'low'}.webp`;
  if(code[0]==='!')return LIM+code.slice(1)+(big?'_LG.png':'_SM.png');
  if(code[0]==='~')return `https://images.scrydex.com/pokemon/${code.slice(1)}/${big?'large':'small'}`;
  return `https://images.pokemontcg.io/${code}${big?'_hires':''}.png`;
}
const isProxyImg=(id,img)=>!img&&IMGMAP?.[id]?.[0]==='=';
// Contrôle photo par photo (déc. 2026) : images manquantes retrouvées (même numéro, vérifiées à l'œil) et images fausses écartées
const IMGX={"fr:g1-28":"https://images.pokemontcg.io/g1/28.png","en:g1-28":"https://images.pokemontcg.io/g1/28.png","fr:xy10-43":"https://images.pokemontcg.io/xy10/43.png","en:xy10-43":"https://images.pokemontcg.io/xy10/43.png","fr:xy4-65":"https://images.pokemontcg.io/xy4/65.png","en:xy4-65":"https://images.pokemontcg.io/xy4/65.png","fr:g1-73":"https://images.pokemontcg.io/g1/73.png","en:g1-73":"https://images.pokemontcg.io/g1/73.png","fr:xy6-92":"https://images.pokemontcg.io/xy6/92.png","en:xy6-92":"https://images.pokemontcg.io/xy6/92.png","fr:xy8-146":"https://images.pokemontcg.io/xy8/146.png","en:xy8-146":"https://images.pokemontcg.io/xy8/146.png","fr:ex7-88":"https://images.pokemontcg.io/ex7/88.png","en:ex7-88":"https://images.pokemontcg.io/ex7/88.png","en:bwp-BW04":"https://images.pokemontcg.io/bwp/BW04.png","en:bwp-BW05":"https://images.pokemontcg.io/bwp/BW05.png","en:ecard3-H01":"https://images.pokemontcg.io/ecard3/H1.png","en:ecard3-H02":"https://images.pokemontcg.io/ecard3/H2.png","en:ecard3-H03":"https://images.pokemontcg.io/ecard3/H3.png","en:ecard3-H04":"https://images.pokemontcg.io/ecard3/H4.png","en:ecard3-H05":"https://images.pokemontcg.io/ecard3/H5.png","en:ecard3-H06":"https://images.pokemontcg.io/ecard3/H6.png","en:ecard3-H07":"https://images.pokemontcg.io/ecard3/H7.png","en:ecard3-H08":"https://images.pokemontcg.io/ecard3/H8.png","en:ecard3-H09":"https://images.pokemontcg.io/ecard3/H9.png","en:swshp-SWSH303":"https://images.pokemontcg.io/swshp/SWSH303.png","en:swshp-SWSH304":"https://images.pokemontcg.io/swshp/SWSH304.png","en:swshp-SWSH305":"https://images.pokemontcg.io/swshp/SWSH305.png","en:svp-202":"https://images.pokemontcg.io/svp/202.png"};
const IMGBAD=new Set(['svp-166','svp-174','svp-182','svp-194','svp-202','svp-208','swshp-SWSH301','hgssp-HGSS18'].flatMap(i=>['fr:'+i,'en:'+i])); // toutes les sources montrent une autre carte (ex au lieu de non-ex…) ou le dos : pas de photo plutôt qu'une fausse
const imgBad=(lg,id,sid)=>IMGBAD.has(lg+':'+id)||(lg==='ja'&&sid==='SCS'); // ja SCS : les images Limitless sont celles du deck SCd
function photos(o,big){
  const u=[],lg=o.lang||LANG;
  if(IMGX[lg+':'+o.id])u.push(IMGX[lg+':'+o.id]);
  if(IMGBAD.has(lg+':'+o.id))return u;
  if(o.image)u.push(o.image+(big?'/high.webp':'/low.webp'));
  if(lg==='ja'){
    const n=/^\d+$/.test(o.no)?String(+o.no):String(o.no),pj=JAP?.[o.id]?.img;
    if(pj)u.push('https://www.pokemon-card.com/assets/images/card_images/large/'+pj);
    // photo vérifiée carte par carte (numéro + nom contrôlés) quand Limitless n'a pas la carte
    const jm=IMGMAP?.['ja:'+o.id];if(jm){u.push(mapUrl(jm,big));if(big)u.push(mapUrl(jm,false))}
    if(o.sid!=='SCS')for(const sz of big?['LG','SM']:['SM'])u.push(`${LIMJ}${o.sid}/${o.sid}_${n}_R_JP_${sz}.png`);
  }else if(IMGMAP?.[o.id]){u.push(mapUrl(IMGMAP[o.id],big));if(big)u.push(mapUrl(IMGMAP[o.id],false))}
  return [...new Set(u)];
}
const zoomData=new Map();
function imgTag(o,cls){
  zoomData.set(o.id,o);
  const ph=photos(o);
  return `<img class="${cls||''}" src="${esc(ph[0])}" data-f="${esc(ph.slice(1).join('|'))}" data-z="${esc(o.id)}" alt="" loading="lazy" onerror="nx(this)">`;
}
window.nx=im=>{const r=(im.dataset.f||'').split('|').filter(Boolean);
  if(r.length){im.src=r.shift();im.dataset.f=r.join('|')}
  else{const d=document.createElement('div');d.className=im.className.includes('ph1')?'noimg':'noimg';d.textContent='Pas de photo';im.replaceWith(d);ownPh(im.dataset.z,d,im.className)}};
// Aucune image officielle fiable : ta propre photo du stock prend la place de « Pas de photo »
const OWN=new Map();
async function ownPh(id,d,cls){try{const i=!USER&&!CLIENT&&id&&inv.find(x=>x.id===id&&hasPh(x));if(!i)return;const c=i.k+'|'+i.ph.t;
  if(!OWN.has(c))OWN.set(c,phGet(i.k).then(async r=>{if(!r?.f?.blob)return null;const F=r.f,bm=await createImageBitmap(F.blob),s=Math.min(1,640/F.H),t=document.createElement('canvas');t.width=Math.round(F.W*s);t.height=Math.round(F.H*s);t.getContext('2d').drawImage(bm,F.m||0,F.m||0,F.W,F.H,0,0,t.width,t.height);bm.close?.();return t.toDataURL('image/jpeg',.85)}));
  const u=await OWN.get(c);if(!u){OWN.delete(c);return}if(!d.isConnected)return;const m=new Image();m.className=cls;m.alt='';m.dataset.own='1';m.src=u;d.replaceWith(m)}catch(e){console.warn(e)}}
document.addEventListener('click',e=>{
  const im=e.target.closest('img[data-z]');if(!im||!zoomData.has(im.dataset.z)||im.closest('#nameRes')||im.closest('.pick')||im.closest('.colC,.dxC,.dxS,[data-trk]'))return;
  e.preventDefault();e.stopPropagation();
  const ph=photos(zoomData.get(im.dataset.z),true);
  $('#zoom').innerHTML=`<img src="${esc(ph[0]||im.src)}" data-f="${esc(ph.slice(1).join('|'))}" alt="" onerror="this.dataset.f?nx(this):this.remove()">`;
  $('#zoom').hidden=false;
},true);
/* Survol à la souris (Mac) : grande photo de la carte, sans cliquer */
if(matchMedia('(hover:hover) and (pointer:fine)').matches){
  const hz=$('#hz'),hi=hz.querySelector('img');let cur=null;
  const place=e=>{const w=300,h=419,m=18;let x=e.clientX+m,y=e.clientY-h/2;if(x+w>innerWidth-8)x=e.clientX-w-m;y=Math.max(8,Math.min(y,innerHeight-h-8));hz.style.left=x+'px';hz.style.top=y+'px'};
  document.addEventListener('mouseover',e=>{
    const im=e.target.closest&&e.target.closest('img[data-z]');
    if(!im||im.closest('#zoom')||!zoomData.has(im.dataset.z)){if(cur&&!e.target.closest?.('img[data-z]')){cur=null;hz.hidden=true}return}
    if(im===cur)return;cur=im;
    const ph=photos(zoomData.get(im.dataset.z),true);
    hi.onerror=()=>{const n=ph.shift();if(n)hi.src=n;else hz.hidden=true};
    hi.src=im.currentSrc||im.src;const best=ph.shift();if(best)hi.src=best;
    hz.hidden=false;place(e);
  });
  document.addEventListener('mousemove',e=>{if(cur)place(e)});
  document.addEventListener('mouseout',e=>{if(cur&&e.target===cur&&!cur.contains(e.relatedTarget)){cur=null;hz.hidden=true}});
  addEventListener('scroll',()=>{cur=null;hz.hidden=true},true);
}
$('#zoom').addEventListener('click',()=>{$('#zoom').hidden=true;$('#zoom').innerHTML=''});

/* ================= Prix : versions ================= */
const cmLink=(pid,name)=>pid?`https://www.cardmarket.com/fr/Pokemon/Products?idProduct=${encodeURIComponent(pid)}&language=${L().cm}`:'https://www.cardmarket.com/fr/Pokemon/Products/Search?searchString='+encodeURIComponent(name);
const FOIL={pokeball:'Poké Ball',masterball:'Master Ball',energy:'Énergie',cosmos:'Cosmos'};
const TYPE={normal:'Normale',holo:'Holo',reverse:'Reverse'};
const FX=0.9;
const TPLAB={'normal':'Normale','holofoil':'Holo','reverse-holofoil':'Reverse','reverseHolofoil':'Reverse','1st-edition-holofoil':'Holo 1re Édition','1stEditionHolofoil':'Holo 1re Édition','1st-edition-normal':'Normale 1re Édition','1stEditionNormal':'Normale 1re Édition','unlimited-holofoil':'Holo illimitée','unlimitedHolofoil':'Holo illimitée'};
function refPrice(p,s){
  if(!p)return null;
  const g=k=>{const v=p[k+s];return v!=null&&v>0?v:null};
  if(cfg.ref==='med'){const v=[g('trend'),g('avg7'),g('avg30')].filter(x=>x!=null).sort((a,b)=>a-b);if(v.length)return v.length===3?v[1]:v.reduce((a,b)=>a+b)/v.length}
  for(const k of [cfg.ref,'trend','avg30','avg7','avg','low']){const v=g(k);if(v!=null)return v}
  return null;
}
function usd(tp,type,first){
  if(!tp)return null;
  const keys=type==='reverse'?['reverse-holofoil','reverseHolofoil']:first?['1st-edition-holofoil','1stEditionHolofoil','1st-edition','holofoil']:type==='holo'?['holofoil','unlimited-holofoil','normal']:['normal','holofoil'];
  for(const k of keys){const x=tp[k];if(x&&(x.marketPrice||x.midPrice))return x.marketPrice||x.midPrice}
  return null;
}
function variantsOf(c){
  const top=c.pricing?.cardmarket||null,ttp=c.pricing?.tcgplayer||null;
  const vd=c.variants_detailed||[],out=[],others=[];
  if(vd.length){
    const basePids=new Set(vd.filter(v=>String(v.type).toLowerCase()!=='reverse').map(v=>v.pricing?.cardmarket?.idProduct||v.thirdParty?.cardmarket).filter(Boolean));
    if(top?.idProduct)basePids.add(top.idProduct);
    for(const v of vd){
      const type=String(v.type||'').toLowerCase();
      const stamp=(v.stamp||[]).map(s=>s==='30th-anniversary'?'logo 30 ans':s);
      const first=stamp.some(s=>/1re|1st|first/i.test(s));
      const parts=[TYPE[type]||v.type];
      if(v.subtype)parts.push(v.subtype);
      if(stamp.length)parts.push(stamp.join(', '));
      if(v.size&&!/^standard$/i.test(v.size))parts.push(v.size);
      if(v.foil)parts.push(FOIL[v.foil]||v.foil);
      const special=(stamp.length&&!first)||!!v.foil||(v.size&&!/^standard$/i.test(v.size));
      let p=v.pricing?.cardmarket||null;
      const ownPid=v.thirdParty?.cardmarket||p?.idProduct||null;
      if(!p&&top&&!special&&(!ownPid||ownPid===top.idProduct||vd.length===1||first))p=top;
      const pid=p?.idProduct||ownPid||null;
      let sfx=type==='reverse'&&pid&&basePids.has(pid)?'-holo':'';
      // Reverse vendue comme fiche à part (cartes japonaises Poké Ball / Master Ball…) : prix dans les champs « -holo »
      if(type==='reverse'&&!sfx&&p&&!refPrice(p,'')&&refPrice(p,'-holo'))sfx='-holo';
      if(special&&!refPrice(p,sfx)){others.push(parts.join(' · '));continue}
      const plain=!stamp.length&&!v.foil&&(!v.size||/^standard$/i.test(v.size));
      const tp=v.pricing?.tcgplayer||(plain||first?ttp:null);
      out.push({lab:parts.join(' · '),type,first,special,p,sfx,pid,us:usd(tp,type,first)});
    }
  }else if(top){
    const holoOnly=c.variants&&c.variants.holo&&!c.variants.normal;
    out.push({lab:holoOnly?'Holo':'Normale',type:holoOnly?'holo':'normal',p:top,sfx:'',pid:top.idProduct,us:usd(ttp,holoOnly?'holo':'normal')});
    if(c.variants?.reverse)out.push({lab:'Reverse',type:'reverse',p:top,sfx:'-holo',pid:top.idProduct,us:usd(ttp,'reverse')});
  }
  out.forEach(o=>{o.cm=refPrice(o.p,o.sfx);o.avg=o.p?.['avg'+o.sfx]||null});
  const x2=DB?.extra?.[c.id];
  if(!out.some(o=>o.cm)&&x2){
    out.length=0;
    out.push({lab:'Normale / Holo',type:'normal',p:x2,sfx:'',pid:top?.idProduct||null,src2:true,us:usd(ttp,'holo')});
    if(x2['trend-holo']||x2['avg30-holo'])out.push({lab:'Reverse',type:'reverse',p:x2,sfx:'-holo',pid:top?.idProduct||null,src2:true,us:usd(ttp,'reverse')});
    out.forEach(o=>{o.cm=refPrice(o.p,o.sfx);o.avg=o.p?.['avg'+o.sfx]||null});
  }
  if(!out.some(o=>o.cm)&&ttp){
    const est=[];
    for(const [k,x] of Object.entries(ttp)){const v=x&&typeof x==='object'?(x.marketPrice||x.midPrice||x.lowPrice):null;if(v>0)est.push({lab:TPLAB[k]||k,type:/reverse/i.test(k)?'reverse':'normal',est:v*FX,us:v,pid:top?.idProduct||null})}
    est.sort((a,b)=>(a.type==='reverse')-(b.type==='reverse'));
    if(est.length||!out.length){out.length=0;out.push(...est)}
  }
  // Versions que Cardmarket ne distingue pas : on les regroupe
  const grp={};
  out.forEach(o=>{if(o.cm&&o.pid)(grp[o.pid+o.sfx]=grp[o.pid+o.sfx]||[]).push(o)});
  for(const g of Object.values(grp))if(g.length>1){const names=g.map(o=>o.lab);g.forEach((o,i)=>{o.shared=names;if(i>0)o.hide=true})}
  const vs=out.filter(o=>!o.hide);
  // Version « de base » : celle que Pokécardex cote (normale/holo standard, pas reverse ni 1re Édition)
  const nonRev=vs.filter(o=>o.type!=='reverse'&&o.est==null);
  const base=nonRev.find(o=>!o.first&&!o.special)||(nonRev.length===1?nonRev[0]:null);
  if(base)base.base=true;
  vs.others=others;
  return vs;
}

/* ================= Prix : décision et fiabilité ================= */
const CONF={elevee:'Fiabilité élevée',bonne:'Fiabilité bonne',moyenne:'Fiabilité moyenne',faible:'Fiabilité faible'};
function tpCheck(price,us){if(!us||!price)return null;const e=us*FX;return !((price<e/3&&e-price>0.5)||(price>e*3&&price-e>0.5))}
function decide(v,st){
  if(!v)return null;
  if(st.c.lim&&v.cm){const d=decide0(v,st);if(st.c.lim.amb)return{price:d.price,conf:'faible',why:"Plusieurs fiches Cardmarket portent ce nom dans cette série (version normale / alternative) : l'app a pris la plus probable d'après le numéro. Vérifie la photo sur Cardmarket avant d'acheter."};return{...d,why:d.why+' Carte absente de la base TCGdex : prix du guide officiel Cardmarket du jour.'}}
  return decide0(v,st);
}
function decide0(v,st){
  if(!v)return null;
  if(v.est!=null)return{price:v.est,conf:'faible',why:"Aucune vente sur Cardmarket : estimation d'après le prix américain TCGplayer. À prendre avec prudence."};
  const pc=v.base?st.pcx:null;
  if(!v.cm){
    if(pc?.ok)return{price:pc.price,conf:'moyenne',why:"Pas de prix dans la base Cardmarket : prix moyen relevé par Pokécardex."};
    return null;
  }
  const tp=tpCheck(v.cm,v.us);
  if(pc?.ok){
    const ref=v.avg||v.cm,p=pc.price;
    const agree=Math.abs(p-ref)<=Math.max(0.10,0.15*Math.max(p,ref));
    if(agree&&!st.dupe)return{price:v.cm,conf:tp===false?'bonne':'elevee',why:'Cardmarket et Pokécardex donnent le même prix'+(tp?', cohérent avec TCGplayer.':'.')};
    if(st.dupe||tp===false){
      const tp2=tpCheck(p,v.us);
      return{price:p,conf:tp2===false?'moyenne':'bonne',fixed:true,why:"Prix corrigé par Pokécardex : la base principale donnait le prix d'une autre version de cette carte."};
    }
    return{price:Math.min(p,v.cm),conf:'faible',why:"Cardmarket et Pokécardex ne donnent pas le même prix : l'app retient le plus bas par prudence. Vérifie la fiche avant d'acheter."};
  }
  if(st.dupe&&!st.c?.pmatch)return{price:v.cm,conf:'faible',why:"La fiche Cardmarket de cette carte est aussi utilisée pour une autre carte : prix peut-être faux."+(pc===undefined&&v.base?' Vérification Pokécardex en cours…':'')};
  if(tp===false)return{price:v.cm,conf:'faible',why:"Gros écart avec le prix américain TCGplayer : peut-être le prix d'une autre version."};
  if(v.src2)return{price:v.cm,conf:tp?'bonne':'moyenne',why:'Prix Cardmarket obtenu par une 2ᵉ source (pokemontcg.io).'};
  if(tp)return{price:v.cm,conf:'bonne',why:'Prix Cardmarket cohérent avec TCGplayer.'+(v.base&&pc===undefined?' Vérification Pokécardex en cours…':'')};
  if(LANG!=='fr'){
    // Pas de 2e source pour les cartes japonaises : on juge la stabilité du prix sur Cardmarket
    const xs=[v.p?.['trend'+v.sfx],v.p?.['avg7'+v.sfx],v.p?.['avg30'+v.sfx]].filter(x=>x>0);
    if(xs.length<2)return{price:v.cm,conf:'moyenne',why:'Une seule source (Cardmarket), sans historique pour la confirmer'+(LANG==='ja'?' (fiche japonaise)':'')+'.'};
    const k=Math.max(...xs)/Math.min(...xs);
    const jp=LANG==='ja'?' (fiche japonaise ; TCGplayer ne cote pas les cartes japonaises)':'';
    if(xs.length===3&&k<=1.35)return{price:v.cm,conf:'bonne',why:'Prix Cardmarket stable : tendance et moyennes 7 et 30 jours concordent'+jp+'.'};
    if(k>2.5)return{price:Math.min(...xs),conf:'faible',why:'Prix Cardmarket instable (gros écarts entre tendance et moyennes) : l\'app retient le plus bas. Vérifie les offres.'};
    return{price:v.cm,conf:'moyenne',why:'Une seule source (Cardmarket)'+jp+'.'};
  }
  return{price:v.cm,conf:'moyenne',why:'Une seule source disponible (Cardmarket).'+(v.base&&pc===undefined?' Vérification Pokécardex en cours…':'')};
}

/* ================= Fiche carte (état + rendu) ================= */
const CS=new Map(); // id → {c, vs, sel, pcx, dupe, extra, hint}
function makeState(c,extra,hint){
  const vs=variantsOf(c);
  let sel=0;
  if(hint&&vs.length>1){
    const lab=v=>(v.shared?v.shared.join(' '):v.lab).toLowerCase();
    const m=vs.findIndex(v=>hint.first?/1re|1st/.test(lab(v)):hint.reverse?/reverse/.test(lab(v)):hint.stamp?lab(v).includes(String(hint.stamp).toLowerCase().split(' ')[0]):false);
    if(m>=0)sel=m;
  }
  if(!vs[sel]?.cm&&vs[sel]?.est==null){const i=vs.findIndex(v=>v.cm||v.est!=null);if(i>=0)sel=i}
  // sans indication, on part de la version normale (jamais la reverse, souvent plus chère) : le prix affiché ne doit pas surestimer
  if(!hint&&vs[sel]?.type==='reverse'){const i=vs.findIndex(v=>v.type!=='reverse'&&(v.cm||v.est!=null));if(i>=0)sel=i}
  const st={c,vs,sel,pcx:LANG==='fr'&&PCX?undefined:null,dupe:!!DB?.dupes?.[c.id]&&!c.pmatch&&!(DB.dupes[c.id]||[]).every(x=>OFFS[LANG]?.fix&&x in OFFS[LANG].fix),extra,hint,seenIdx:hint?sel:-1};
  CS.set(c.id,st);return st;
}
const TYPEC={feu:'#ff6a2b',fire:'#ff6a2b','炎':'#ff6a2b',eau:'#3b8cff',water:'#3b8cff','水':'#3b8cff',plante:'#3fbf5a',grass:'#3fbf5a','草':'#3fbf5a',
  'électrique':'#ffd21f',electrique:'#ffd21f',lightning:'#ffd21f','雷':'#ffd21f',psy:'#c26bff',psychic:'#c26bff','超':'#c26bff',combat:'#d0753a',fighting:'#d0753a','闘':'#d0753a',
  'obscurité':'#6a5aa8',obscurite:'#6a5aa8',darkness:'#6a5aa8','悪':'#6a5aa8','métal':'#9aa8b8',metal:'#9aa8b8','鋼':'#9aa8b8',dragon:'#d4a72c','竜':'#d4a72c','fée':'#ff7ec8',fairy:'#ff7ec8',
  incolore:'#c9c9d6',colorless:'#c9c9d6','無色':'#c9c9d6'};
const typeColor=t=>{const k=String((t||[])[0]||'').toLowerCase();return TYPEC[k]||'#9db4ff'};
function cardHTML(st){
  const c=st.c,sid=c.set?.id||'',v=st.vs[st.sel];
  const d=decide(v,st);
  const dupeNames=st.dupe?DB.dupes[c.id].map(id=>{const x=byId.get(id);return x?`${x.n} (${setOf(x.sid).n} ${x.no})`:id}).slice(0,3).join(', '):'';
  const tags=[c.rarity&&!/^(Sans Rareté|None)$/.test(c.rarity)?`<span class="tg">${esc(c.rarity)}</span>`:'',st.extra?`<span class="tg re">${esc(st.extra)}</span>`:'',c.ensrc?'<span class="tg" title="TCGdex n\'a pas la photo française de cette carte : photo de la version anglaise, même fiche et même prix Cardmarket">🇬🇧 Photo VA</span>':''].join('');
  const vers=st.vs.length>1?`<div class="vers">${st.vs.map((x,i)=>{const dx=decide(x,st);return `<button data-v="${i}" class="${i===st.sel?'on':''}">${esc(x.shared?x.shared.join(' / '):x.lab)}${i===st.seenIdx?' ◉':''}<b>${dx?eur(dx.price):'—'}</b></button>`}).join('')}</div>`:'';
  const panel=(CLIENT?'':ownedHTML(c))+scanEtHTML(c.id,d?.price??null)+(CLIENT?clientPanel(d,c):ESS&&d?essPrice(d,c,st):d?`<div class="dec c-${d.conf==='faible'?'faible':d.conf==='moyenne'?'moyenne':'ok'}">
      ${RES&&RES.list.length>1&&RES.list.some(o=>o.id===c.id)&&!st.hint?`<div class="ambW">⚠️ ${RES.list.length} cartes ont ce numéro : vérifie que la photo correspond avant d'acheter</div>`:''}
      <div class="nums"><div><div class="k">TON MAX NM · ${buyPctV('NM',d.price)} %${LANG!=='fr'?` · <span class="lg">${L().flag} ${L().code}</span>`:''}</div>
      <div class="bid" data-to="${bid(d.price)}">${eur(bid(d.price))}</div></div>
      <div class="r"><div class="k">PRIX MARCHÉ</div><span class="px">${eur(d.price)}</span></div></div>
      <div class="etRow">${['EX','GD','LP','PL','PO'].map(e=>{const x=bidAt(d.price,buyPctV(e,d.price));return `<span><b>${e}</b> ${x>0?eur(x):'—'}</span>`}).join('')}${tierPct(d.price)!=null?`<span class="tierN">petite carte (cote sous ${eur(tierMax(d.price))}) : ${tierPct(d.price)} % au lieu de ${buyBase('NM')} %</span>`:''}</div>
      <span class="pill p-${d.conf}"><i></i>${CONF[d.conf]}</span>
      <div class="why">${esc(d.why)}</div>
      <div class="shop"><label for="sh-${esc(c.id)}">Prix demandé</label><input id="sh-${esc(c.id)}" class="shopIn" data-id="${esc(c.id)}" inputmode="decimal" enterkeyhint="done" autocomplete="off" placeholder="4,50" value="${st.shop!=null?String(st.shop).replace('.',','):''}"><span class="eu">€</span></div>
      <div class="shopV" id="sv-${esc(c.id)}">${shopVerdict(st.shop,d)}</div>
    </div>`:`<div class="dec c-aucun"><div class="k">AUCUN PRIX</div><div class="why">${c.lim&&!c.pricing?'Carte bien répertoriée, mais sa fiche Cardmarket n\'a pas pu être reliée automatiquement : touche « Vendeurs JAP Cardmarket » ci-dessous pour voir les prix.':st.vs.length?'Pas encore de vente enregistrée pour cette version.':'Aucune vente enregistrée, ni sur Cardmarket ni sur TCGplayer.'}${v?.base&&st.pcx===undefined?' Vérification Pokécardex en cours…':''}</div></div>`);
  // Détails des sources
  let src='';
  if(v){
    const pc=v.base?st.pcx:null;
    const rows=[];
    if(v.p)rows.push(['Cardmarket — tendance',eur(v.p['trend'+v.sfx])],['Cardmarket — moyenne 7 j / 30 j',`${eur(v.p['avg7'+v.sfx])} / ${eur(v.p['avg30'+v.sfx])}`],['Cardmarket — offre la moins chère',eur(v.p['low'+v.sfx])]);
    if(v.base&&LANG==='fr'&&PCX)rows.push(['Pokécardex — prix moyen',pc===undefined?'<span class="spin sm"></span>':pc?.ok?eur(pc.price):'<span class="mu">indisponible</span>']);
    rows.push(['TCGplayer (US, converti)',v.us?`${eur(v.us*FX)} <span class="mu">(${v.us.toFixed(2).replace('.',',')} $)</span>`:`<span class="mu">${LANG==='ja'?'ne cote pas le japonais':'indisponible'}</span>`]);
    src=`<div class="src">${rows.map(r=>`<span>${r[0]}</span><span>${r[1]}</span>`).join('')}</div>`;
  }
  const notes=[
    st.dupe?`⚠ Fiche Cardmarket partagée avec : ${esc(dupeNames)}.`:'',
    c.lim?(c.lim.src==='pc'?`Carte ajoutée depuis la base officielle japonaise (pokemon-card.com)${c.lim.pid?', prix du guide Cardmarket relié automatiquement : vérifie la photo sur Cardmarket':' : pas de fiche Cardmarket reliée, touche « Vendeurs JAP Cardmarket »'}.`:`Fiche complétée automatiquement (liste Limitless TCG + catalogue Cardmarket) car TCGdex n'a pas cette carte.`)+(c.cmName?` Nom anglais : ${esc(c.cmName)}.`:''):'',
    c.pbad?'⚠ La fiche Cardmarket que TCGdex relie à cette carte est celle d\'une autre carte, et aucune fiche fiable n\'a été trouvée : prix masqué pour ne pas te tromper. Vérifie sur Cardmarket.':'',
    c.pmatch===3?`Fiche Cardmarket corrigée par PokéAlex : la base TCGdex reliait cette carte à une autre (même nom ou mauvais numéro).${c.nightPrice?' Prix du guide Cardmarket de la nuit.':''}`:c.pmatch?`Fiche Cardmarket retrouvée par PokéAlex (${c.pmatch===2?'même place dans la série, vérifiée par les cartes voisines':'même nom dans la même extension'}, contrôlée chaque nuit)${c.nightPrice?', prix du guide Cardmarket de la nuit':''} : vérifie la photo sur Cardmarket avant un gros achat.`:c.nightPrice?'Prix du guide Cardmarket de la nuit (TCGdex n\'a pas encore relié cette carte).':'',
    c.ensrc?`Version française absente de la base TCGdex : fiche et prix repris de la carte anglaise (même fiche Cardmarket). Nom anglais : ${esc(c.enName)}. La photo peut être celle de la version anglaise.`:'',
    v?.shared?`Cardmarket ne sépare pas « ${esc(v.shared.join(' » et « '))} » : un seul prix. Sur Cardmarket, filtre la version dans les offres.`:'',
    st.vs.others?.length?`Autres versions sans prix séparé : ${esc(st.vs.others.join(' ; '))}.`:''
  ].filter(Boolean).map(t=>`<div class="note">${t}</div>`).join('');
  const pcUrl=v?.base&&st.pcx?.url;
  return `<div class="card${SIMPLE()?'':' tabbed'}" id="card-${esc(c.id)}" data-id="${esc(c.id)}" data-tb="${st.ctab||'p'}" style="--amb:${typeColor(c.types)}">
    <div class="ch"><span class="phw">${imgTag({id:c.id,no:c.localId,sid,image:c.image},'ph1')}<i class="holo" aria-hidden="true"></i></span><div class="b">
      <div class="nm">${esc(c.name)}</div>${frName(c.name)}
      <div class="st">${esc(setLabel(sid,c.set?.name))} · ${printed(c.localId,sid)}</div>
      <div class="tags">${tags}${isProxyImg(c.id,c.image)?'<span class="tg">📷 photo : même illustration, autre édition</span>':''}</div>
    </div></div>
    ${SIMPLE()?'':`<div class="ctabs" role="tablist"><button data-ctab="p" role="tab">Prix</button><button data-ctab="h" role="tab">Historique</button><button data-ctab="l" role="tab">Langues</button><button data-ctab="i" role="tab">Infos</button></div>`}
    <div class="ctp" data-cp="p">${panel}${vers}
    ${st.stale&&c.offline?`<div class="note" style="color:var(--warn)">📴 Hors connexion : prix Cardmarket gardés sur ton téléphone (calcul du ${new Date(st.t).toLocaleString('fr-FR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}).</div>`:st.stale?`<div class="note" style="color:var(--warn)">⚠ Hors connexion : prix enregistré le ${new Date(st.t).toLocaleString('fr-FR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}.</div>`:''}
    </div>
    <div class="ctp" data-cp="h">${SIMPLE()||LANG==='ja'?'':`<div class="histBox" data-hist="${esc(c.id)}" data-sid="${esc(sid)}">${sparkHTML(v)}</div>`}${CLIENT?'':`<div class="phBox" data-ph="${esc(v?.pid?String(v.pid)+(/reverse/i.test(v?.lab||'')?'r':''):'')}"></div>`}${LANG==='ja'?sparkHTML(v):''}</div>
    <div class="ctp" data-cp="l">${SIMPLE()?'':`<div class="lvBox" data-lv="${esc(c.id)}"></div>`}</div>
    <div class="ctp" data-cp="i"><details class="det"${DESK||!CLIENT?' open':''}><summary>Détail des prix et des sources</summary>${SIMPLE()||LANG==='ja'?sparkHTML(v):''}${src}${notes}</details>
    <div class="btns"><a href="${esc(cmLink(v?.pid,c.cmName||c.name))}" target="_blank" rel="noopener">Vendeurs ${L().code} Cardmarket</a>${pcUrl?`<a class="alt" href="${esc(pcUrl)}" target="_blank" rel="noopener">Pokécardex</a>`:''}</div></div>
    <div class="ctp" data-cp="p">
${ESS?essCardBtns(c,v):`<button class="addLot" data-lot="1">${USER?'💶 Vendre à '+esc(brandName()):CLIENT?'🧺 Ajouter au panier de rachat':'🧺 Ajouter au lot'}</button>
    <button class="addInv" data-inv="1">${USER?(ownedN(c.id,LANG)?`📚 Dans ma collection (${ownedN(c.id,LANG)}) · en ajouter une`:'📚 Ajouter à ma collection'):'📦 Ajouter à mon stock'}</button>
    ${USER&&!LITE?'<button class="gradeBtn" data-wish="1">⭐ Ajouter à ma wishlist</button>':''}
    ${CLIENT||!d?'':`<button class="gradeBtn pro" data-nego="1">🤝 Négocier avec le vendeur</button>`}
    <button class="gradeBtn pro" data-grade="1">💎 Prix des cartes gradées</button>
    <button class="gradeBtn pro" data-wish="1">🎯 Alerte baisse de prix</button>
    <button class="gradeBtn pro" data-cwait="1">👤 Un client cherche cette carte</button>
    <div class="btns"><a href="${esc(cmLink(v?.pid,c.cmName||c.name))}" target="_blank" rel="noopener">Vendeurs ${L().code} Cardmarket</a></div>`}</div>
  </div>`;
}
const frName=n=>{const f=LANG==='ja'?jpFr(n):'';return f?`<div class="fr">≈ ${esc(f)}</div>`:''};
function rerender(id){const st=CS.get(id),el=document.getElementById('card-'+id);
  if(st&&el&&el.contains(document.activeElement)&&document.activeElement.classList.contains('shopIn')){st.pending=true;return}
  if(st&&el){st.pending=false;const open=el.querySelector('details')?.open;el.outerHTML=cardHTML(st);if(open)document.getElementById('card-'+id).querySelector('details').open=true}}
document.addEventListener('click',e=>{
  const b=e.target.closest('.vers button');if(!b)return;
  const id=b.closest('.card').dataset.id,st=CS.get(id);if(!st)return;
  st.sel=+b.dataset.v;rerender(id);
});

/* ---------- Prix boutique : verdict + mes achats du jour ---------- */
function shopVerdict(shop,d){
  if(shop==null||!d)return '';
  // Bénéfice réel : revente au prix de vente conseillé (état NM), moins les frais Vinted, moins le prix payé
  const b=bid(d.price),sale=Math.round(d.price*sellPct('NM'))/100,net=netOf('Vinted',sale),gain=Math.round((net-shop)*100)/100,pc=shop>0?Math.round(gain/shop*100):null;
  const low=d.conf==='faible'?' <span class="sub">(prix du marché peu fiable : vérifie)</span>':'';
  const g=`Bénéfice estimé à la revente sur Vinted : <b>${eur(gain)}</b>${pc!=null?` (${pc>0?'+':''}${pc} %)`:''}.`;
  const add=`<button class="addBuy" data-buy="1">＋ Ajouter à mes achats</button>`;
  if(shop<=b)return `<div class="v ok">✅ <b>Bonne affaire</b> : sous ton max (${eur(b)}). ${g}${low}</div>${add}`;
  if(gain>0)return `<div class="v mid">🟡 <b>Limite</b> : au-dessus de ton max (${eur(b)}). ${g} Propose <b>${eur(b)}</b>.${low}</div>${add}`;
  return `<div class="v ko">❌ <b>Trop cher</b> : tu perdrais ${eur(-gain)} à la revente. Propose au maximum <b>${eur(b)}</b>.${low}</div>${add}`;
}
// La carte est-elle déjà dans mon stock (ou déjà vendue) ? Où est-elle rangée ?
function ownedHTML(c){
  if(CLIENT)return '';
  const mine=inv.filter(i=>i.id===c.id&&(i.lang||'fr')===LANG),wt=cmWait(setOf(c.set?.id||'').ab||c.set?.id||'',c.localId),wh=wt?`<div><b>🚚 Déjà commandée : ${wt} en route</b></div>`:'';if(!mine.length)return wh&&`<div class="owned">${wh}</div>`;
  const st=mine.filter(i=>i.st!=='vendu'),so=mine.filter(i=>i.st==='vendu');
  const nb=st.reduce((a,i)=>a+i.q,0),where=st.map(i=>i.cl?`${i.cl}${i.pg?' p.'+i.pg:''}${i.cs?' case '+i.cs:''}`:'').filter((x,j,a)=>x&&a.indexOf(x)===j).join(' · ');
  const paid=st.filter(i=>i.paid!=null).map(i=>i.paid);
  const days=so.filter(i=>i.d&&i.t).map(i=>(i.d-i.t)/864e5);
  return `<div class="owned">${nb?`<b>📦 Déjà en stock : ${nb} ex.</b>${where?' — '+esc(where):''}${paid.length?` · payé ${eur(Math.min(...paid))}${Math.max(...paid)>Math.min(...paid)?' à '+eur(Math.max(...paid)):''}`:''}`:''}${so.length?`<div>${nb?'':'<b>'}Déjà vendue ${so.reduce((a,i)=>a+i.q,0)}× (dernière à ${eur(so[0].sp)})${nb?'':'</b>'}${days.length?` · revendue en ${Math.round(days.reduce((a,b)=>a+b,0)/days.length)} j en moyenne`:''}</div>`:''}${wh}</div>`;
}
const parseEur=x=>{const v=parseFloat(String(x).replace(/\s/g,'').replace(',','.'));return isNaN(v)?null:Math.round(v*100)/100};
document.addEventListener('input',e=>{
  const i=e.target.closest('.shopIn');if(!i)return;
  const st=CS.get(i.dataset.id);if(!st)return;
  st.shop=parseEur(i.value);
  const el=document.getElementById('sv-'+i.dataset.id);if(el)el.innerHTML=shopVerdict(st.shop,decide(st.vs[st.sel],st));
});
document.addEventListener('focusout',e=>{const i=e.target.closest&&e.target.closest('.shopIn');if(!i)return;const st=CS.get(i.dataset.id);if(st?.pending)setTimeout(()=>rerender(i.dataset.id),50)});
document.addEventListener('keydown',e=>{if(e.target.classList?.contains('shopIn')&&e.key==='Enter')e.target.blur()});
let buys=ls.get('achats',[]);
function cartBar(){
  if(ESS)return '';
  const lb=typeof lotBar==='function'?lotBar():'';
  if(!buys.length||CLIENT)return lb;
  const paid=buys.reduce((a,b)=>a+(b.shop||0),0),val=buys.reduce((a,b)=>a+(b.price||0),0);
  return lb+`<button class="cart" id="cartBtn">🛒 Mes achats : <b>${buys.length}</b> carte${buys.length>1?'s':''} · payé <b>${eur(paid)}</b> · valeur <b>${eur(val)}</b> ›</button>`;
}
function refreshCart(){const el=document.getElementById('cartBtn');const h=cartBar();if(el){if(h)el.outerHTML=h;else el.remove()}else if(h&&$('#res'))$('#res').insertAdjacentHTML('afterbegin',h)}
document.addEventListener('click',e=>{
  const a=e.target.closest('[data-buy]');
  if(a){const card=a.closest('.card'),st=card&&CS.get(card.dataset.id);if(!st||st.shop==null)return;
    const v=st.vs[st.sel],d=decide(v,st);
    buys.push({id:st.c.id,n:st.c.name+(LANG==='ja'&&jpFr(st.c.name)?' ('+jpFr(st.c.name)+')':''),s:(LANG!=='fr'?L().code+' · ':'')+setLabel(st.c.set?.id||'',st.c.set?.name||''),no:printed(st.c.localId,st.c.set?.id).replace(/<[^>]+>/g,''),lab:st.vs.length>1?(v.shared?v.shared.join(' / '):v.lab):'',shop:st.shop,price:d?.price||null,t:Date.now(),lang:LANG,sid:st.c.set?.id||'',sn:st.c.set?.name||'',lid:st.c.localId,img:st.c.image||null,nm:st.c.name});
    ls.set('achats',buys);a.textContent='✓ Ajoutée à mes achats';a.disabled=true;refreshCart();sideUI();return}
  if(e.target.closest('#cartBtn'))openCart();
});
function openCart(){
  const paid=buys.reduce((a,b)=>a+(b.shop||0),0),val=buys.reduce((a,b)=>a+(b.price||0),0);
  $('#cartList').innerHTML=buys.length?`<div class="tot"><span>Payé</span><b>${eur(paid)}</b><span>Valeur marché</span><b>${eur(val)}</b><span>Marge estimée</span><b class="${val-paid>=0?'okc':'koc'}">${eur(val-paid)}</b></div>`+
    buys.map((b,i)=>`<div class="it"><div class="b"><div class="nm">${esc(b.n)}${b.lab?' · '+esc(b.lab):''}</div><div class="st">${esc(b.s)} · ${esc(b.no)}</div></div><div class="p"><b>${eur(b.shop)}</b><span class="sub">marché ${eur(b.price)}</span></div><button class="del" data-del="${i}" aria-label="Retirer">✕</button></div>`).join(''):'<div class="small">Aucun achat pour l\'instant. Saisis le prix en boutique sous une carte puis « Ajouter à mes achats ».</div>';
  $('#cartSheet').hidden=false;
}
$('#cartList').addEventListener('click',e=>{const d=e.target.closest('[data-del]');if(!d)return;buys.splice(+d.dataset.del,1);ls.set('achats',buys);openCart();refreshCart()});
$('#cartClose').addEventListener('click',()=>{$('#cartSheet').hidden=true});
let cartArm=0;
$('#cartClear').addEventListener('click',e=>{const b=e.currentTarget;
  if(!b.classList.contains('arm')){b.classList.add('arm');b.textContent='Confirmer : tout effacer ?';clearTimeout(cartArm);cartArm=setTimeout(()=>{b.classList.remove('arm');b.textContent='Tout effacer'},3000);return}
  buys=[];ls.set('achats',buys);b.classList.remove('arm');b.textContent='Tout effacer';openCart();refreshCart()});
$('#cartCopy').addEventListener('click',async e=>{
  const paid=buys.reduce((a,b)=>a+(b.shop||0),0),val=buys.reduce((a,b)=>a+(b.price||0),0);
  const t=buys.map(b=>`${b.n}${b.lab?' ('+b.lab+')':''} – ${b.s} ${b.no} : payé ${eur(b.shop)}, marché ${eur(b.price)}`).join('\n')+`\nTotal payé ${eur(paid)} · valeur ${eur(val)} · marge ${eur(val-paid)}`;
  try{await navigator.clipboard.writeText(t);e.target.textContent='Copié ✓'}catch(x){e.target.textContent='Copie impossible'}});

/* 2e avis Pokécardex, pour chaque carte affichée (3 à la fois) */
const PCX=false; // 2e avis Pokécardex : nécessite un serveur (désactivé sur l'hébergement gratuit)
async function fillPcx(ids){
  if(!PCX){for(const id of ids){const st=CS.get(id);if(st&&st.pcx!==null){st.pcx=null;rerender(id)}}return}
  if(LANG!=='fr'){for(const id of ids){const st=CS.get(id);if(st&&st.pcx!==null){st.pcx=null;rerender(id)}}return}
  const queue=ids.filter(id=>{const st=CS.get(id);return st&&st.vs.some(v=>v.base)});
  for(const id of ids)if(!queue.includes(id)){const st=CS.get(id);if(st){st.pcx=null;rerender(id)}}
  async function one(id){
    const st=CS.get(id),c=st.c,sid=c.set?.id,S=setOf(sid),ab=(S.ab||'').split(':')[0];
    if(!ab){st.pcx=null;rerender(id);return}
    // Dénominateur tel qu'imprimé (086, TG30, GG70…) ; pas de dénominateur pour les rééditions et promos
    const m=String(c.localId).match(/^([A-Z]*)\d+$/i);
    const den=REPRINTS[sid]||/promo/i.test(S.n)||!S.of?'':(m&&m[1]?m[1]:'')+S.of;
    try{
      const r=await getJSON(`api/pcx?ab=${encodeURIComponent(ab)}&no=${encodeURIComponent(REPRINTS[sid]?'':c.localId)}&den=${encodeURIComponent(den)}&n=${encodeURIComponent(c.name)}`,2,12000);
      const same=r.found&&r.name&&(nn(r.name)===nn(c.name)||nn(r.name).includes(nn(c.name))||nn(c.name).includes(nn(r.name)));
      st.pcx=same&&r.price>0?{ok:true,price:r.price,url:r.url}:null;
    }catch(e){st.pcx=null}
    rerender(id);
  }
  const q=[...queue];await Promise.all(Array.from({length:3},async()=>{while(q.length)await one(q.shift())}));
}

/* ================= Moteur de recherche ================= */
const PROMO_CODES={SVP:'svp',MEP:'mep'};
function parse(q){
  q=q.toUpperCase().replace(/\s+/g,'');
  if(/^\d{6}$/.test(q))q=q.slice(0,3)+'/'+q.slice(3);
  const m=q.match(/^([A-Z]*\d+[A-Z]*)\/([A-Z]*)(\d+)$/);
  if(m)return{kind:'num',a:m[1],bp:m[2],b:+m[3],label:q};
  const p=q.match(/^([A-Z]*)(\d+[A-Z]?)$/);
  if(p)return{kind:'promo',pre:p[1],n:p[2],label:q};
  return null;
}
function find(qp){
  if(qp.kind==='num'){
    const cand=byKey.get(nkey(qp.a))||[];
    let hits=cand.filter(o=>setOf(o.sid).of===qp.b);
    if(!hits.length)hits=cand.filter(o=>setOf(o.sid).tot===qp.b);
    if(!hits.length&&qp.bp)hits=cand.filter(o=>String(o.no).toUpperCase().startsWith(qp.bp));
    return hits;
  }
  // numéro seul : toutes les cartes imprimées sans « /total » (promos, séries sans total officiel, rééditions)
  if(!qp.pre){const k=nkey(qp.n);return (byKey.get(k)||[]).filter(o=>noTotal(o.sid)||!/\//.test(printed(o.no,o.sid)))}
  if(PROMO_CODES[qp.pre]){const sid=PROMO_CODES[qp.pre];return (byKey.get(nkey(qp.n))||[]).filter(o=>o.sid===sid)}
  return byKey.get(nkey(qp.pre+qp.n))||[];
}
function reprintsOf(o){
  if(LANG!=='fr'||(!o.hp&&!o.il))return [];
  const out=[];for(const c of DB.cards){const sid=c[0].slice(0,c[0].length-c[1].length-1);if(REPRINTS[sid]&&c[2]===o.n&&c[4]===o.hp&&c[5]===o.il)out.push(byId.get(c[0]))}
  return out;
}
const newest=(a,b)=>(setOf(b.sid).rel||0)-(setOf(a.sid).rel||0);
let searchSeq=0;
let lastSet=ls.get(lk('lastSet'),null),RES=null;
const imgObj=o=>{const se=setOf(o.sid).se;return{id:o.id,no:o.no,sid:o.sid,image:typeof o.img==='string'?o.img:o.img&&se?`https://assets.tcgdex.net/${o.ens?'en':LANG}/${se}/${o.sid}/${o.no}`:null}};
function skelHTML(o,extra){
  return `<div class="card" id="card-${esc(o.id)}" data-id="${esc(o.id)}"><div class="ch"><span class="phw">${imgTag(imgObj(o),'ph1')}<i class="holo" aria-hidden="true"></i></span><div class="b">
    <div class="nm">${esc(o.n)}</div>${frName(o.n)}<div class="st">${esc(setLabel(o.sid))} · ${printed(o.no,o.sid)}</div>
    <div class="tags">${extra?`<span class="tg re">${esc(extra)}</span>`:''}</div></div></div>
    <div class="dec c-aucun"><div class="k">PRIX</div><div class="why"><span class="spin sm"></span> Chargement du prix…</div></div></div>`;
}
function quickPrice(c){
  const vs=variantsOf(c),v=vs.find(x=>x.base&&(x.cm||x.est!=null))||vs.find(x=>x.cm||x.est!=null);
  if(!v)return '<span class="sub">pas de prix</span>';
  // même règle que la fiche (corrections, prudence) : le prix de la liste ne doit jamais dépasser celui de la fiche
  let p=v.est!=null?v.est:v.cm;try{const d=decide(v,{c,vs,sel:vs.indexOf(v),pcx:null,dupe:!!DB?.dupes?.[c.id]&&!c.pmatch});if(d?.price>0)p=d.price}catch(e){}
  const warn=DB?.dupes?.[c.id]?' ⚠':'';
  return `<b>≈ ${eur(p)}${warn}</b><span class="sub">max ${eur(bid(p))}</span>`;
}
function rowHTML(o,extra){
  const S=setOf(o.sid),y=S.rel?new Date(S.rel).getFullYear():'';
  return `<button class="pick" data-pick="${esc(o.id)}">${imgTag(imgObj(o))}<span class="b"><b>${esc(o.n)}${o.fr?' · '+esc(o.fr):''}</b><span class="sub">${esc(setLabel(o.sid))}${y?' · '+y:''}${extra?' · '+esc(extra):''}</span></span><span class="pp" id="pp-${esc(o.id)}"><span class="spin sm"></span></span></button>`;
}
function drawRes(){
  const R=RES,main=R.list.find(o=>o.id===R.mainId),others=R.list.filter(o=>o.id!==R.mainId);
  const st=CS.get(main.id);
  // Les autres cartes au même numéro sont EN HAUT, pour comparer les photos avant d'enchérir
  const alt=others.length?`<div class="alt"><div class="altH">⚠ ${others.length+1} cartes ont ce numéro : compare la photo →</div><div class="picks">${others.map(o=>rowHTML(o,R.extra.get(o.id))).join('')}</div></div>`:'';
  $('#res').innerHTML=`<div class="resTop"><button data-home="1">‹ Accueil</button><button data-cat="">📚 Toutes les séries</button></div>`+(R.head||'')+cartBar()+alt+(st&&st.seq===R.seq?cardHTML(st):skelHTML(main,R.extra.get(main.id)));
  for(const o of others){const v=cached(o.id);if(v){const el=document.getElementById('pp-'+o.id);if(el)el.innerHTML=quickPrice(v.d)}}
  $('#res').scrollTop=0;
}
async function loadMain(id,seq,retry){
  const v=await fetchCard(id);
  // Réseau capricieux (boutique, brocante) : une 2e tentative automatique avant d'afficher l'erreur
  if(!v&&!retry&&seq===searchSeq){await new Promise(r=>setTimeout(r,1500));if(seq===searchSeq)return loadMain(id,seq,true);return}
  if(seq!==searchSeq||!RES||RES.mainId!==id)return;
  const el=document.getElementById('card-'+id);
  if(!v){if(el)el.querySelector('.dec').outerHTML=`<div class="dec c-aucun"><div class="k">PAS DE CONNEXION</div><div class="why">La base de prix ne répond pas et cette carte n'a jamais été consultée sur ce téléphone. Vérifie le réseau puis touche OK pour réessayer.</div></div>`;return}
  let st=CS.get(id);
  if(!st||st.c!==v.d||RES.hint)st=makeState(v.d,RES.extra.get(id),RES.hint);
  st.seq=seq;st.stale=!!v.stale;st.t=v.t;
  if(el)el.outerHTML=cardHTML(st);
  try{const o=byId.get(id),d=decide(st.vs[st.sel],st);if(o)addSeen({id,lang:LANG,n:o.n,no:printed(o.no,o.sid),io:imgObj(o),max:d?bid(d.price):null,q:/\d/.test(RES.label||'')&&!/\s/.test(RES.label)?RES.label:null,t:Date.now()})}catch(e){}
  if(st.pcx===undefined)fillPcx([id]);
}
async function renderHits(hits,label,head,seq,hint){
  hits=[...hits].slice(0,40); // jamais couper : la bonne carte doit toujours être proposée
  if(lastSet){const i=hits.findIndex(h=>h.sid===lastSet);if(i>0)hits=[hits[i],...hits.slice(0,i),...hits.slice(i+1)]}
  const extra=new Map(),list=[];
  for(const h of hits){list.push(h);for(const r of reprintsOf(h))if(!hits.includes(r)&&!extra.has(r.id)){extra.set(r.id,`${REPRINTS[r.sid]} du ${h.no}/${String(setOf(h.sid).of).padStart(3,'0')}`);list.push(r)}}
  if(hits.length===1){lastSet=hits[0].sid;ls.set(lk('lastSet'),lastSet)}
  RES={label,head,hint,list,extra,seq,mainId:list[0].id};
  drawRes();
  if(!DESK)padMode(false); // téléphone : la carte trouvée et son prix en plein écran (le clavier revient en touchant le numéro ou « Clavier »)
  loadMain(list[0].id,seq);
  for(const o of list.slice(1))fetchCard(o.id).then(v=>{if(seq!==searchSeq||!v)return;const el=document.getElementById('pp-'+o.id);if(el)el.innerHTML=quickPrice(v.d)});
}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-pick]');if(!b||!RES)return;
  e.preventDefault();e.stopPropagation();
  const o=RES.list.find(x=>x.id===b.dataset.pick);if(!o)return;
  RES.mainId=o.id;if(!REPRINTS[o.sid]){lastSet=o.sid;ls.set(lk('lastSet'),lastSet)}
  drawRes();loadMain(o.id,RES.seq);
},true);
async function search(q){
  let qp=parse(q);
  // des lettres tapées au clavier (Mac) : c'est un nom → recherche par nom
  if(!qp&&/^[A-ZÀ-Ü\s'-]{3,}$/i.test(q.trim())){$('#nameBtn').click();setTimeout(()=>{$('#nameIn').value=q.trim().toLowerCase();nameSearch()},80);input='';show();return}
  if(!qp){$('#res').innerHTML='<div class="msg">Tape le numéro comme sur la carte : <b>159/086</b>, <b>TG01/TG30</b>, <b>SV107/SV122</b>, ou une promo <b>080</b>, <b>SWSH080</b>, puis OK.</div>';return}
  const seq=++searchSeq;
  $('#res').innerHTML='<div class="spin"></div>';
  try{
    await loadDB();
    let hits=find(qp),vint=[];
    if(!hits.length){const lp=parseLoose(q);if(lp&&lp!==qp&&find(lp).length){qp=lp;hits=find(qp)}} // numéro tapé sans « / » (ex. 25165 → 25/165)
    if(LANG==='ja'&&qp.kind==='promo'&&!qp.pre&&+qp.n>0&&+qp.n<=251){const D=await loadJADEX();
      vint=(D[String(+qp.n)]||[]).map(id=>byId.get(id)).filter(Boolean).sort((a,b)=>(setOf(a.sid).rel||0)-(setOf(b.sid).rel||0));
      const vs=new Set(vint.map(o=>o.id));hits=hits.filter(o=>!vs.has(o.id))}
    if(vint.length){await renderHits([...vint,...[...hits].sort(newest)],qp.label,`<div class="hint">Ancienne carte japonaise : le « No. ${esc(qp.n)} » imprimé en bas est le numéro du Pokédex. ${vint.length+hits.length>1?'Compare la photo et le nom de la série pour choisir la bonne.':''}</div>`,seq);addHist(qp.label);return}
    if(!hits.length){$('#res').innerHTML=`<div class="msg">Aucune carte ${L().adj} pour <b>${esc(qp.label)}</b>.<br>Vérifie le numéro ou cherche par nom (🔍).${LANG==='ja'?'<br><span class="sub">La base japonaise ne contient pas encore toutes les séries.</span>':''}</div><div id="olh">${otherLangHint(qp)}</div>`;
      Promise.all(Object.keys(LANGS).filter(l=>l!==LANG).map(peekLang)).then(()=>{const el=$('#olh');if(el&&seq===searchSeq)el.innerHTML=otherLangHint(qp)});return}
    await renderHits([...hits].sort(newest),qp.label,'',seq);
    addHist(qp.label);
  }catch(e){if(seq===searchSeq)$('#res').innerHTML='<div class="msg">Pas de connexion.<br>Vérifie ton réseau puis réessaie (OK).</div>'}
}
async function peekLang(l){if(MEM[l])return MEM[l];try{const d=await getJSON('data/index'+(l==='fr'?'':'-'+l)+'.json?d='+dayKey(),2,25000);if(!d||d.pending)return null;d.lang=l;d.got=Date.now();MEM[l]=d;return d}catch(e){return null}}
// Le numéro existe-t-il dans une autre langue déjà chargée ? (évite de chercher dans la mauvaise langue)
function otherLangHint(qp){
  const out=[];
  for(const l of Object.keys(LANGS)){if(l===LANG||!MEM[l])continue;
    const d=MEM[l];const k=nkey(qp.kind==='num'?qp.a:qp.pre+qp.n);
    const n=d.cards.filter(c=>{if(nkey(c[1])!==k)return false;if(qp.kind!=='num')return true;const sid=c[0].slice(0,c[0].length-c[1].length-1),S=d.sets[sid]||{};return S.of===qp.b||S.tot===qp.b}).length;
    if(n)out.push(`<button class="sec" data-lang="${l}" data-relook="1">${LANGS[l].flag} ${n} carte${n>1?'s':''} en ${LANGS[l].code} : y passer</button>`)}
  return out.length?`<div class="msg" style="padding-top:0">${out.join(' ')}</div>`:'';
}
async function showCard(id,lang,hint){
  if(lang&&lang!==LANG)setLang(lang,true);
  setTab('recherche');scanPend([id]);if(SCANET?.ids?.includes(id))padMode(false); // après un scan : la fiche et la note en plein écran, sans le clavier
  const seq=++searchSeq;
  $('#res').innerHTML='<div class="spin"></div>';
  try{await loadDB();const o=byId.get(id);input=o?(printed(o.no,o.sid).replace(/<[^>]+>/g,'').replace(/\s.*$/,'')||o.no):'';fresh=true;show();await renderHits([o||{id}],o?.no||'',`<div class="hint">${hint||'Fiche ouverte depuis la liste'}</div>`,seq)}
  catch(e){$('#res').innerHTML='<div class="msg">Impossible de charger cette carte.</div>'}
}

/* ================= Clavier ================= */
let input='',fresh=false,hist=ls.get(lk('hist'),[]);
function show(label){
  const d=$('#disp');
  if(label){d.innerHTML=`<span class="ph">${esc(label)}</span>`;return}
  if(!input){d.innerHTML=`<span class="ph">${L().ex[0]}</span><span class="cur"></span>`;return}
  d.innerHTML=esc(input)+(fresh?'':'<span class="cur"></span>');
}
function padMode(open){if(DESK){$('#pad').hidden=!padDesk;$('#padMin').hidden=true;return}$('#pad').hidden=!open;$('#padMin').hidden=open}
function canAuto(q){
  const m=q.match(/^([A-Z]*\d+[A-Z]*)\/([A-Z]*)(\d+)$/);if(!m)return false;
  if(m[3].length>=3)return true;
  if(!DB||m[3].length<2)return false;
  const cand=byKey.get(nkey(m[1]))||[],n=+m[3];
  return cand.some(o=>setOf(o.sid).of===n)&&!cand.some(o=>{const of=setOf(o.sid).of;return of>=n*10&&of<n*10+10});
}
function key(k){
  if(k==='go'){go();return}
  if(fresh&&k!=='del'){input='';fresh=false}
  fresh=false;
  if(k==='del')input=input.slice(0,-1);
  else if(k==='C'){input='';idle()}
  else if(k==='/'){if(input&&!input.includes('/'))input+='/'}
  else if(/^[A-Z]+$/.test(k)){
    const part=input.includes('/')?input.split('/')[1]:input;
    if(!/\d/.test(part))input=(input.includes('/')?input.split('/')[0]+'/':'')+k;
    else if(!input.includes('/'))input=k;
  }
  else if(input.length<14)input+=k;
  show();
  if(canAuto(input))go();
}
function go(){if(!input.trim())return;fresh=true;show();search(input)}
function addHist(q){hist=[q,...hist.filter(h=>h!==q)].slice(0,30);ls.set(lk('hist'),hist);if(typeof sideUI==='function')sideUI()}
/* Dernières cartes consultées : mini-cartes sur l'accueil */
let SEEN=ls.get('seen',[]);
function addSeen(e){SEEN=[e,...SEEN.filter(x=>!(x.id===e.id&&x.lang===e.lang))].slice(0,24);ls.set('seen',SEEN)}
function seenHTML(){const L6=SEEN.filter(x=>x.lang===LANG).slice(0,6);if(!L6.length)return '';
  return `<div class="seenH">Dernières cartes</div><div class="seen">${L6.map(x=>`<button class="sc" data-seen="${esc(x.id)}"><span class="si">${imgTag(x.io)}</span><span class="sb"><b>${esc(x.n)}</b><span>${esc(x.no||'')}</span>${x.max!=null&&Date.now()-(x.t||0)<864e5?`<em>max ${eur(x.max)}</em>`:''}</span></button>`).join('')}</div>`}
document.addEventListener('click',e=>{const b=e.target.closest('[data-seen]');if(!b)return;const x=SEEN.find(s=>s.id===b.dataset.seen&&s.lang===LANG);
  // toujours LA carte touchée (avant : on relançait la recherche du numéro → « 130 » ouvrait la promo Scalpereur au lieu de Sulfura 130/128)
  padMode(false);showCard(b.dataset.seen,x?.lang||LANG,'Carte récente');});
/* Historique quotidien de la valeur du stock (courbe façon Revolut) */
function recVal(v){const H=ls.get('valH',{}),k=new Date().toISOString().slice(0,10);H[k]=Math.round(v*100)/100;const ks=Object.keys(H).sort();while(ks.length>400)delete H[ks.shift()];ls.set('valH',H)}
function valSpark(){const H=ls.get('valH',{}),ks=Object.keys(H).sort().slice(-60),v=ks.map(k=>H[k]);
  if(v.length<2)return `<span class="hs0">La courbe de ta valeur se remplit jour après jour</span>`;
  const mn=Math.min(...v),mx=Math.max(...v),r=mx-mn||1,W=300,Hh=46,pts=v.map((y,i)=>[i/(v.length-1)*W,Hh-4-(y-mn)/r*(Hh-10)]);
  const d=pts.map((p,i)=>(i?'L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1)).join(' '),up=v[v.length-1]>=v[0],c=up?'#4ade80':'#f87171';
  const dv=v[v.length-1]-v[0];
  return `<svg class="hspark" viewBox="0 0 ${W} ${Hh}" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="hsg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${c}" stop-opacity=".35"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient></defs><path d="${d} L${W} ${Hh} L0 ${Hh}Z" fill="url(#hsg)"/><path d="${d}" fill="none" stroke="${c}" stroke-width="2" vector-effect="non-scaling-stroke"/></svg><span class="hs1" style="color:${c}">${dv>=0?'+':''}${eur(dv)} sur ${v.length} jours</span>`}
let padBoot=true; // à l'ouverture de l'appli : clavier réduit (bouton « Clavier » en bas), il s'ouvre dès qu'on touche la barre de recherche
function idle(){
  if(ESS)return essHome();
  if(padBoot){padMode(false);padBoot=false} // ensuite l'accueil ne rouvre plus le clavier tout seul (re-rendus, synchro, langue…)
  const ex0=L().ex[0],jv=LANG==='ja';
  $('#res').innerHTML=cartBar()+`<div class="hello"><span class="eyb"><i></i>COMPTOIR · ${L().flag} CARTES ${L().adjs.toUpperCase()}</span>
    <div class="big serif">Une carte, un numéro,<br><span class="c1">ton</span> <span class="c2">prix.</span></div>
    <div class="gtip2">${jv?'Le numéro est en bas de la carte · anciennes cartes : « No. 026 »':'Le numéro est en bas à gauche de la carte, ex. '+esc(ex0)}</div>
    <div class="homeRow"><button class="catBtn" data-cat="">📚 Séries ${L().code}</button>${USER&&!LITE?`<button class="catBtn" data-colscan="1">📷 Scanner mes cartes</button><button class="catBtn" data-binder="1">📒 Page de classeur</button><button class="catBtn" data-hgo="lot">💶 Vendre à ${esc(brandName())}</button>`:''}<button class="catBtn pro${lotMode?' on':''}" data-lotmode-t="1">${lotMode?'📦 Mode lot <b>activé</b>':'📦 Mode lot'}</button><button class="catBtn pro" data-binder="1">📒 Page de classeur</button><button class="catBtn pro" data-hgo="trade">🔄 Échange</button><button class="catBtn pro" data-serie="1">📷 Rachat en série</button></div>
    ${DESK?'<div class="sub">Tape le numéro au clavier : la recherche part toute seule dès qu\'il est complet.</div>':''}
    <div id="hbBox"></div>
    ${seenHTML()}
    ${hist.length?`<div class="sub" style="margin-top:16px">Derniers numéros</div><div class="ex">${hist.slice(0,12).map(h=>`<button data-h="${esc(h)}">${esc(h)}</button>`).join('')}</div>`:`<div class="sub" style="margin-top:16px">Exemples</div><div class="ex">${L().ex.map(x=>`<button data-h="${x}">${x}</button>`).join('')}</div>`}</div>`;
  setTimeout(hbFill,0);
  if(!USER&&!SIMPLE()&&!stock&&!dealsTry&&HB.includes('deals')){dealsTry=true;setTimeout(()=>loadStock().then(()=>{if(tab==='recherche'&&$('#hbBox'))hbFill()}).catch(()=>{}),1500)}
}
let dealsTry=false;
/* ================= Stock : classeurs visuels, séries et trous, scellé (idées PokéCardex) ================= */
const sidOfRow=c=>c[0].slice(0,c[0].length-c[1].length-1);
const ncmp2=(a,b)=>String(a).localeCompare(String(b),'fr',{numeric:true});
let binV=ls.get('binV',{cl:null,pg:1});
function totPairs(p){$('#iTot').innerHTML=p.map(([k,v,c])=>`<span>${k}</span><b${c?` class="${c}"`:''}>${v}</b>`).join('')}
function binderList(){
  const cls=classeurs(),unr=STK().filter(i=>!i.cl).length;
  if(!cls.length){totPairs([['Classeurs','0'],['Cartes à ranger',String(unr)]]);
    $('#iList').innerHTML=`<div class="msg">Aucun classeur pour l'instant.<br>Indique le <b>classeur, la page et la case</b> dans la fiche d'une carte, ou scanne une page entière.<br><br><button class="sec" data-bscan="1" style="width:auto;padding:0 18px">📷 Scanner une page de classeur</button></div>`;return}
  if(!cls.includes(binV.cl))binV.cl=cls[0];
  const all=STK().filter(i=>i.cl===binV.cl),pages=Math.max(1,...all.map(i=>i.pg||1));binV.pg=Math.min(Math.max(1,binV.pg||1),pages);ls.set('binV',binV);
  const on=all.filter(i=>(i.pg||1)===binV.pg),loose=on.filter(i=>!(i.cs>=1&&i.cs<=9));
  const pv=on.reduce((a,i)=>a+(VP(i)||0)*i.q,0),cv=all.reduce((a,i)=>a+(VP(i)||0)*i.q,0),filled=new Set(on.filter(i=>i.cs>=1&&i.cs<=9).map(i=>i.cs)).size;
  totPairs([['Classeur',esc(binV.cl)],['Pages',String(pages)],['Cartes',String(all.reduce((a,i)=>a+i.q,0))],['Valeur du classeur',eur(cv),'okc'],['Cartes à ranger',String(unr),unr?'warnc':'']]);
  const slot=k=>{const xs=on.filter(i=>i.cs===k);if(!xs.length)return `<div class="bslot free"><span>case ${k}<br>libre</span></div>`;const i=xs[0];
    return `<button class="bslot" data-bk="${esc(i.k)}" title="${esc((i.fr||i.n)+' · '+(i.pr||i.no))}">${imgTag({id:i.id,no:i.no,sid:i.sid,image:i.img,lang:i.lang})}${xs.length>1||i.q>1?`<em>×${xs.reduce((a,x)=>a+x.q,0)}</em>`:''}<span class="bp">${VP(i)!=null?eur(VP(i)):'—'}</span><span class="bn2">${esc(i.fr||i.n)}</span></button>`};
  $('#iList').innerHTML=`<div class="bview">
  <div class="chips bcls">${cls.map(c=>`<button data-bcl="${esc(c)}" class="${c===binV.cl?'on':''}">📒 ${esc(c)}</button>`).join('')}${unr?`<button data-bunr="1">À ranger (${unr})</button>`:''}</div>
  <div class="bnav"><button class="sec" data-bpg="-1"${binV.pg>1?'':' disabled'} aria-label="Page précédente">‹</button><span><b>Page ${binV.pg}</b> / ${pages}</span><button class="sec" data-bpg="1"${binV.pg<pages?'':' disabled'} aria-label="Page suivante">›</button><span class="bpv">${eur(pv)} · ${filled}/9</span></div>
  <div class="bpage">${[1,2,3,4,5,6,7,8,9].map(slot).join('')}</div>
  ${loose.length?`<div class="sub" style="margin:12px 0 6px">Sur cette page, sans case précise</div><div class="bloose">${loose.map(i=>`<button class="chip2" data-bk="${esc(i.k)}">${esc(i.fr||i.n)} · ${esc(i.pr||i.no)}</button>`).join('')}</div>`:''}
  <div class="srow bact"><button class="addInv" data-bscan="1" style="margin:0;flex:2">📷 Scanner cette page</button><button class="sec" data-bpdf="1" style="margin:0;flex:1">⬇ PDF</button></div></div>`;
}
function binderPDF(){
  const all=STK().filter(i=>i.cl===binV.cl),pages=Math.max(1,...all.map(i=>i.pg||1));
  let h=`<div class="bpdf"><h1>📒 Classeur ${esc(binV.cl)}</h1><div class="sub">${all.reduce((a,i)=>a+i.q,0)} cartes · valeur ${eur(all.reduce((a,i)=>a+(VP(i)||0)*i.q,0))} · ${new Date().toLocaleDateString('fr-FR')}</div>`;
  for(let p=1;p<=pages;p++){const on=all.filter(i=>(i.pg||1)===p);if(!on.length)continue;
    h+=`<section><h2>Page ${p} <span>${eur(on.reduce((a,i)=>a+(VP(i)||0)*i.q,0))}</span></h2><div class="pg">${[1,2,3,4,5,6,7,8,9].map(k=>{const i=on.find(x=>x.cs===k);return i?`<div class="c"><img src="${esc(photos({id:i.id,no:i.no,sid:i.sid,image:i.img,lang:i.lang})[0]||'')}" alt=""><b>${esc(i.fr||i.n)}</b><span>${esc(i.pr||i.no)} · ${esc(i.et||'NM')}${i.q>1?' · ×'+i.q:''}</span><i>${VP(i)!=null?eur(VP(i)):'—'}</i></div>`:`<div class="c e">case ${k}</div>`}).join('')}</div>
    ${on.filter(i=>!(i.cs>=1&&i.cs<=9)).map(i=>`<div class="sub">+ ${esc(i.fr||i.n)} · ${esc(i.pr||i.no)}</div>`).join('')}</section>`}
  $('#printArea').innerHTML=h+`</div><div class="noprint pbtn"><button class="primary" onclick="window.print()">🖨 Imprimer / Enregistrer en PDF</button><button class="close" onclick="document.getElementById('printArea').hidden=true">Fermer</button></div>`;
  $('#printArea').hidden=false;$('#printArea').scrollTop=0;
}
/* Séries : ce que tu as, ce qui manque */
let serV=null,serF='all';const SERP=new Map();
function seriesOpen(lang,sid){isf.mode='series';serV=sid?{lang,sid}:null;setTab('inv');if(tab==='inv')invView()}
function seriesList(){
  if(serV)return seriesDetail();
  const S=seriesStats();
  totPairs([[USER?'Mes séries':'Séries en stock',String(S.length)],['Cartes différentes',String(S.reduce((a,x)=>a+x.n,0))],['Valeur',eur(S.reduce((a,x)=>a+x.val,0)),'okc']]);
  if(!S.length){$('#iList').innerHTML=`<div class="msg">${USER?'Ta collection est vide : ajoute des cartes pour voir tes séries.':'Ton stock est vide : ajoute des cartes pour voir tes séries.'}</div>`;return}
  $('#iList').innerHTML=`<div class="serL">${S.map(x=>`<button class="serR" data-ser="${esc(x.lang+'|'+x.sid)}"><span class="ilg ${esc(x.lang)}">${LANGS[x.lang]?.code||''}</span><span class="sn"><b>${esc(x.sn||x.sid)}</b><span class="sub">${x.n}${x.tot?' / '+x.tot:''} carte${x.n>1?'s':''} · ${eur(x.val)}</span>${x.pct!=null?`<span class="pbar"><i style="width:${x.pct}%"></i></span>`:''}</span><em>${x.pct!=null?x.pct+' %':'›'}</em></button>`).join('')}</div>
  <div class="sub" style="margin-top:10px">Pourcentage : cartes différentes que tu as, sur le total de la série (${L().code}). Touche une série pour voir les trous.</div>`;
}
async function seriesDetail(){
  const {lang,sid}=serV;
  if(lang!==LANG){$('#iList').innerHTML=`<div class="msg">Cette série est en ${LANGS[lang]?.flag||''} ${LANGS[lang]?.code||lang}.<br><br><button class="sec" data-serlang="${esc(lang)}" style="width:auto;padding:0 18px">Passer en ${LANGS[lang]?.code||lang} pour la voir</button> <button class="sec" data-serback="1" style="width:auto;padding:0 18px">‹ Séries</button></div>`;return}
  $('#iList').innerHTML='<div class="spin"></div>';await loadDB();
  const cards=DB.cards.filter(c=>sidOfRow(c)===sid).map(c=>byId.get(c[0])).filter(Boolean).sort((a,b)=>ncmp2(a.no,b.no));
  const own=new Map();for(const i of STK())if(i.lang===lang&&i.sid===sid)own.set(i.id,(own.get(i.id)||0)+i.q);
  const miss=cards.filter(o=>!own.has(o.id)),S=setOf(sid);
  const pm=miss.map(o=>SERP.get(lang+':'+o.id)).filter(v=>v!=null),known=pm.length,sum=pm.reduce((a,b)=>a+b,0),cheap=miss.filter(o=>(SERP.get(lang+':'+o.id)??99)<1).length;
  totPairs([['Série',esc(S.n||sid)],[USER?'Dans ma collection':'Dans ton stock',`${own.size} / ${cards.length}`],['Manquantes',String(miss.length),miss.length?'warnc':'okc'],...(known?[['Pour compléter'+(known<miss.length?` (${known}/${miss.length} prix)`:''),eur(sum)],['Manquantes à moins de 1 €',String(cheap),'okc']]:[])]);
  const show=serF==='miss'?miss:serF==='have'?cards.filter(o=>own.has(o.id)):cards;
  const pct=cards.length?Math.round(own.size/cards.length*100):0;
  $('#iList').innerHTML=`<div class="serD"><div class="serH"><button class="sec" data-serback="1" style="width:auto;margin:0;padding:0 14px">‹ Séries</button><b>${esc(S.n||sid)}</b><span>${pct} %</span></div>
  <span class="pbar" style="height:8px;margin:8px 0 12px"><i style="width:${pct}%"></i></span>
  <div class="chips seg"><button data-serf="all" class="${serF==='all'?'on':''}">Toutes (${cards.length})</button><button data-serf="miss" class="${serF==='miss'?'on':''}">Manquantes (${miss.length})</button><button data-serf="have" class="${serF==='have'?'on':''}">${USER?'J\'ai':'En stock'} (${own.size})</button></div>
  ${miss.length?`<div class="srow" style="gap:8px;margin:10px 0"><button class="sec" data-serprice="1" style="margin:0;flex:1">💶 Prix des manquantes</button>${known?`<button class="sec" data-serwish="1" style="margin:0;flex:1">⭐ Les moins de 1 € → Recherchées</button>`:''}</div>`:''}
  <div class="serG">${show.map(o=>{const q=own.get(o.id),p=SERP.get(lang+':'+o.id);return `<button class="scd ${q?'own':'miss'}" data-card="${esc(o.id)}">${imgTag(imgObj(o))}<span class="no">${esc(o.no)}</span>${q?`<em>×${q}</em>`:p!=null?`<i>${eur(p)}</i>`:''}</button>`}).join('')}</div></div>`;
}
async function seriesPrices(){
  const {lang,sid}=serV;const own=new Set(STK().filter(i=>i.lang===lang&&i.sid===sid).map(i=>i.id));
  const miss=DB.cards.filter(c=>sidOfRow(c)===sid&&!own.has(c[0])).map(c=>c[0]).filter(id=>!SERP.has(lang+':'+id)).slice(0,250);
  let n=0;const b=$('[data-serprice]');
  for(let i=0;i<miss.length;i+=5){await Promise.all(miss.slice(i,i+5).map(async id=>{try{const v=await fetchCard(id);const st=makeState(v.d);const d=decide(st.vs[st.sel],st);SERP.set(lang+':'+id,d?.price??null)}catch(e){}}));n+=5;if(b)b.textContent=`💶 Prix… ${Math.min(n,miss.length)}/${miss.length}`}
  if(tab==='inv'&&isf.mode==='series')seriesDetail();
}
function seriesWish(){
  const {lang,sid}=serV;const own=new Set(STK().filter(i=>i.lang===lang&&i.sid===sid).map(i=>i.id));let n=0;
  for(const c of DB.cards){if(sidOfRow(c)!==sid||own.has(c[0]))continue;const p=SERP.get(lang+':'+c[0]);if(p==null||p>=1)continue;const o=byId.get(c[0]),k='w|'+lang+'|'+o.id+'|';if(wish.some(w=>w.k===k))continue;
    wish.unshift({k,id:o.id,lang,n:o.n,fr:o.fr||'',sid,sn:setOf(sid).n||'',no:o.no,pr:printed(o.no,sid).replace(/<[^>]+>/g,''),lab:'',img:imgObj(o).image,pid:null,price:p,target:Math.max(.1,Math.round(p*100)/100),t:Date.now(),u:Date.now()});n++}
  saveWish();toast(`⭐ ${n} carte${n>1?'s':''} ajoutée${n>1?'s':''} à Recherchées (Marché)`);
}
/* Produits scellés : boosters, displays, ETB, coffrets (prix saisis par toi) */
let sealed=ls.get('sealed',[]);
const SEALT=['Booster','Display','ETB','Coffret','Tripack','Blister','Mini-tin','Autre'];
function saveSealed(){ls.set('sealed',sealed);syncSoon()}
const sealLive=()=>sealed.filter(x=>!(invDel[x.k]&&invDel[x.k]>=(x.u||0)));
function sealedList(){
  const S=sealLive(),n=S.reduce((a,x)=>a+x.q,0),val=S.reduce((a,x)=>a+(x.val||0)*x.q,0),paid=S.reduce((a,x)=>a+(x.paid||0)*x.q,0);
  totPairs([['Produits scellés',String(n)],['Valeur (tes prix)',eur(val),'okc'],['Payé',eur(paid)],['Marge potentielle',eur(val-paid),val-paid>=0?'okc':'koc']]);
  $('#iList').innerHTML=`<button class="addInv" data-sadd="1" style="margin:0 0 12px">＋ Ajouter un produit scellé</button>
  ${S.length?`<div class="selL">${S.map(x=>`<button class="selR" data-sk="${esc(x.k)}"><span class="sic">${{Booster:'🎴',Display:'📦',ETB:'🧰',Coffret:'🎁',Tripack:'🎴',Blister:'🎴','Mini-tin':'🥫'}[x.type]||'📦'}</span><span class="sn"><b>${esc(x.n)}</b><span class="sub">${esc(x.type)} · ${LANGS[x.lang]?.flag||''} ${LANGS[x.lang]?.code||''} · ×${x.q}${x.d?' · acheté le '+new Date(x.d).toLocaleDateString('fr-FR'):''}</span></span><span class="sp"><b>${x.val!=null?eur(x.val*x.q):'—'}</b>${x.paid!=null?`<span class="sub">payé ${eur(x.paid*x.q)}</span>`:''}</span></button>`).join('')}</div>`:'<div class="msg">Aucun produit scellé.<br>Ajoute tes boosters, displays, ETB et coffrets pour suivre leur valeur.</div>'}
  <div class="sub" style="margin-top:10px">Les prix du scellé ne sont pas publics gratuitement : tu indiques la valeur toi-même (le bouton Cardmarket dans chaque fiche ouvre la recherche du produit).</div>`;
}
function sealedEdit(k){
  const x=sealed.find(s=>s.k===k)||{k:'s|'+Date.now().toString(36),n:'',type:'Booster',lang:LANG,q:1,paid:null,val:null,d:Date.now(),note:''};
  const v=n=>n!=null?String(n).replace('.',','):'';
  gSheet(`<h2>${sealed.includes(x)?'Produit scellé':'Nouveau produit scellé'}</h2>
  <label class="edl">Nom<input id="seN" value="${esc(x.n)}" placeholder="ex. Display Évolutions Prismatiques" autocomplete="off"></label>
  <div class="edg2"><label>Type<select id="seT">${SEALT.map(t=>`<option${t===x.type?' selected':''}>${t}</option>`).join('')}</select></label><label>Langue<select id="seL">${Object.entries(LANGS).map(([k,l])=>`<option value="${k}"${k===x.lang?' selected':''}>${l.flag} ${l.code}</option>`).join('')}</select></label></div>
  <div class="edg2"><label>Quantité<input id="seQ" inputmode="numeric" value="${x.q}"></label><label>Acheté le<input id="seD" type="date" value="${x.d?new Date(x.d).toISOString().slice(0,10):''}"></label></div>
  <div class="edg2"><label>Prix payé (pièce)<div class="eu"><input id="seP" inputmode="decimal" value="${v(x.paid)}"><span>€</span></div></label><label>Valeur actuelle (pièce)<div class="eu"><input id="seV" inputmode="decimal" value="${v(x.val)}"><span>€</span></div></label></div>
  <label class="edl">Note<input id="seO" value="${esc(x.note||'')}" autocomplete="off"></label>
  ${x.n?`<a class="sec" style="display:grid;place-items:center;text-decoration:none;margin-bottom:8px" target="_blank" rel="noopener" href="https://www.cardmarket.com/fr/Pokemon/Products/Search?searchString=${encodeURIComponent(x.n)}">Voir le prix sur Cardmarket ↗</a>`:''}
  <button class="addInv" data-ssave="${esc(x.k)}">✓ Enregistrer</button>
  ${sealed.includes(x)?`<button class="sec" data-sdel="${esc(x.k)}" style="width:100%">Supprimer</button>`:''}
  <button class="close" data-gclose="1">Fermer</button>`);
}
document.addEventListener('click',e=>{
  if(!e.target.closest('#vInv,#gIn,#printArea'))return;
  const bk=e.target.closest('[data-bk]');if(bk){invEdit(bk.dataset.bk);return}
  const bc=e.target.closest('[data-bcl]');if(bc){binV={cl:bc.dataset.bcl,pg:1};binderList();return}
  if(e.target.closest('[data-bunr]')){isf.mode='stock';isf.cl='none';invView();return}
  const bp=e.target.closest('[data-bpg]');if(bp){binV.pg+= +bp.dataset.bpg;binderList();return}
  if(e.target.closest('[data-bscan]')){if(binV.cl){ls.set('binCl',binV.cl);ls.set('binPg',binV.pg)}const i=$('#binIn');i.value='';i.click();return}
  if(e.target.closest('[data-bpdf]')){binderPDF();return}
  const sr=e.target.closest('[data-ser]');if(sr){const [l,s]=sr.dataset.ser.split('|');serV={lang:l,sid:s};serF='all';seriesDetail();return}
  if(e.target.closest('[data-serback]')){serV=null;seriesList();return}
  const sl=e.target.closest('[data-serlang]');if(sl){setLang(sl.dataset.serlang);setTimeout(()=>{if(tab==='inv'&&isf.mode==='series')seriesDetail()},300);return}
  const sf=e.target.closest('[data-serf]');if(sf){serF=sf.dataset.serf;seriesDetail();return}
  if(e.target.closest('[data-serprice]')){seriesPrices();return}
  if(e.target.closest('[data-serwish]')){seriesWish();return}
  const cd=e.target.closest('#vInv [data-card]');if(cd){showCard(cd.dataset.card);return}
  if(e.target.closest('[data-sadd]')){sealedEdit(null);return}
  const sk=e.target.closest('[data-sk]');if(sk){sealedEdit(sk.dataset.sk);return}
  const ss=e.target.closest('[data-ssave]');if(ss){const k=ss.dataset.ssave,g=id=>$('#'+id)?.value??'';
    if(!g('seN').trim()){toast('Indique le nom du produit');return}
    let x=sealed.find(s=>s.k===k);if(!x){x={k,t:Date.now()};sealed.unshift(x)}
    Object.assign(x,{n:g('seN').trim(),type:g('seT'),lang:g('seL'),q:Math.max(1,parseInt(g('seQ'))||1),paid:parseEur(g('seP')),val:parseEur(g('seV')),d:g('seD')?new Date(g('seD')).getTime():null,note:g('seO').trim(),u:Date.now()});
    delete invDel[k];delPut();saveSealed();gClose();if(tab==='inv')sealedList();toast('📦 Produit scellé enregistré');return}
  const sd=e.target.closest('[data-sdel]');if(sd){const k=sd.dataset.sdel;sealed=sealed.filter(s=>s.k!==k);invDel[k]=Date.now();delPut();saveSealed();gClose();if(tab==='inv')sealedList();return}
});
/* ---------- Vitrine : un lien à envoyer à un acheteur avec tes cartes en vente ---------- */
const b64u=b=>{let s='';const u=new Uint8Array(b);for(let i=0;i<u.length;i+=0x8000)s+=String.fromCharCode(...u.subarray(i,i+0x8000));return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
const ub64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
async function zip(str){const cs=new CompressionStream('deflate-raw'),w=cs.writable.getWriter();w.write(new TextEncoder().encode(str));w.close();return b64u(await new Response(cs.readable).arrayBuffer())}
async function unzip(b){const ds=new DecompressionStream('deflate-raw'),w=ds.writable.getWriter();w.write(ub64(b));w.close();return new TextDecoder().decode(await new Response(ds.readable).arrayBuffer())}
let VIT=Object.assign({who:'',st:'vente',msg:''},ls.get('vit',{}));
const vitItems=()=>STK().filter(i=>VIT.st==='all'?stOf(i)!=='garde':stOf(i)==='vente').filter(i=>askP(i)>0).sort((a,b)=>(askP(b)||0)-(askP(a)||0)).slice(0,150);
async function vitLink(){
  const it=vitItems();
  const data={b:VIT.who||brandName(),m:VIT.msg||'',d:Date.now(),c:it.map(i=>[i.lang,i.id,Math.round(askP(i)*100)/100,i.et||'NM',i.q,(i.fr||i.n),i.pr||i.no,(i.img||'').replace('https://assets.tcgdex.net/',''),i.lang==='ja'?i.sid:i.sn])};
  return location.origin+location.pathname+'#v='+await zip(JSON.stringify(data));
}
async function vitSheet(){
  const n=vitItems().length;
  gSheet(`<h2>🛍️ Ma vitrine</h2><div class="small">Un lien à envoyer à un acheteur (WhatsApp, Vinted, Instagram…). Il voit tes cartes et leur prix, choisit celles qu'il veut et te renvoie sa sélection. Rien n'est publié : tout tient dans le lien.</div>
  <div class="chips" style="margin:10px 0"><button data-vst="vente" class="${VIT.st==='vente'?'on':''}">🏷️ Cartes « En vente »</button><button data-vst="all" class="${VIT.st==='all'?'on':''}">Tout sauf collection</button></div>
  <label class="edl">Nom affiché<input id="vitWho" value="${esc(VIT.who)}" placeholder="${esc(brandName())}" autocomplete="off"></label>
  <label class="edl">Message (facultatif)<input id="vitMsg" value="${esc(VIT.msg)}" placeholder="ex. remise en main propre à Lyon ou envoi suivi" autocomplete="off"></label>
  <div class="small"><b>${n}</b> carte${n>1?'s':''} dans la vitrine · prix = ton prix de vente.</div>
  <div class="srow" style="gap:8px;margin-top:10px"><button class="addInv" id="vitShare" style="flex:1;margin:0"${n?'':' disabled'}>📤 Envoyer le lien</button><button class="sec" id="vitView" style="flex:1;margin:0"${n?'':' disabled'}>👁 Aperçu</button></div>
  <button class="close" data-gclose="1">Fermer</button>`);
}
document.addEventListener('click',async e=>{
  if(e.target.closest('#iVit,[data-vit]')){vitSheet();return}
  const s=e.target.closest('[data-vst]');if(s){VIT.st=s.dataset.vst;ls.set('vit',VIT);vitSheet();return}
  if(e.target.closest('#vitShare')){const u=await vitLink();const t=(VIT.who||brandName())+' : mes cartes Pokémon à vendre';
    if(navigator.share){try{await navigator.share({title:t,text:t,url:u})}catch(x){}}else{try{await navigator.clipboard.writeText(u);toast('🔗 Lien copié : colle-le dans ton message')}catch(x){prompt('Copie ce lien',u)}}return}
  if(e.target.closest('#vitView')){const u=await vitLink();gClose();vitOpen(u.split('#v=')[1])}
});
document.addEventListener('change',e=>{if(e.target.id==='vitWho'||e.target.id==='vitMsg'){VIT.who=$('#vitWho').value.trim();VIT.msg=$('#vitMsg').value.trim();ls.set('vit',VIT)}});
let VSEL=new Set(),VDATA=null,VF='all';
async function vitOpen(code){
  try{VDATA=JSON.parse(await unzip(code))}catch(e){toast('Lien de vitrine illisible');return}
  VSEL=new Set();let el=$('#vitrine');if(!el){document.body.insertAdjacentHTML('beforeend','<div id="vitrine"></div>');el=$('#vitrine')}
  el.hidden=false;document.body.classList.add('vitOn');vitDraw();
}
function vitDraw(){
  const D=VDATA,el=$('#vitrine'),all=D.c.map((c,i)=>({i,lang:c[0],id:c[1],p:c[2],et:c[3],q:c[4],n:c[5],no:c[6],img:c[7]?'https://assets.tcgdex.net/'+c[7]:null,sn:c[8]}));
  const it=all.filter(x=>VF==='all'||(VF==='lt10'?x.p<10:x.lang===VF));
  const sel=all.filter(x=>VSEL.has(x.i)),tot=sel.reduce((a,x)=>a+x.p,0),langs=[...new Set(all.map(x=>x.lang))];
  const own=location.hash.startsWith('#v=')?'':`<button class="vClose" data-vclose="1">✕ Fermer l'aperçu</button>`;
  el.innerHTML=`<div class="vIn">${own}<span class="k">${esc(D.b)}</span><h1>Cartes à vendre</h1>
  <div class="sub">${all.length} carte${all.length>1?'s':''} · prix du ${new Date(D.d).toLocaleDateString('fr-FR')}${D.m?' · '+esc(D.m):''}</div>
  <div class="chips" style="margin:12px 0"><button data-vf="all" class="${VF==='all'?'on':''}">Toutes</button>${langs.length>1?langs.map(l=>`<button data-vf="${l}" class="${VF===l?'on':''}">${LANGS[l]?.flag||''} ${LANGS[l]?.code||l}</button>`).join(''):''}<button data-vf="lt10" class="${VF==='lt10'?'on':''}">Moins de 10 €</button></div>
  <div class="vG">${it.map(x=>`<div class="vC${VSEL.has(x.i)?' on':''}">${imgTag({id:x.id,no:x.id.split('-').pop(),sid:x.id.slice(0,x.id.lastIndexOf('-')),image:x.img,lang:x.lang})}<b>${esc(x.n)}</b><span class="sub">${LANGS[x.lang]?.code||''} · ${esc(x.sn||'')} · ${esc(x.no)} · ${esc(x.et)}${x.q>1?' · '+x.q+' dispo':''}</span><div class="vP"><b>${eur(x.p)}</b><button data-vsel="${x.i}">${VSEL.has(x.i)?'✓ Choisie':'Je la veux'}</button></div></div>`).join('')}</div>
  <div class="vBar"${sel.length?'':' hidden'}><span><b>${sel.length}</b> carte${sel.length>1?'s':''} · ${eur(tot)}</span><button data-vsend="1">Envoyer ma sélection</button></div>
  <div class="sub" style="text-align:center;margin:30px 0 90px">Vitrine créée avec PokéAlex</div></div>`;
}
document.addEventListener('click',async e=>{
  if(!e.target.closest('#vitrine'))return;
  const f=e.target.closest('[data-vf]');if(f){VF=f.dataset.vf;vitDraw();return}
  const s=e.target.closest('[data-vsel]');if(s){const i=+s.dataset.vsel;VSEL.has(i)?VSEL.delete(i):VSEL.add(i);vitDraw();return}
  if(e.target.closest('[data-vclose]')){$('#vitrine').hidden=true;document.body.classList.remove('vitOn');return}
  if(e.target.closest('[data-vsend]')){const sel=VDATA.c.filter((c,i)=>VSEL.has(i));
    const t=`Bonjour ${VDATA.b}, je suis intéressé(e) par :\n`+sel.map(c=>`• ${c[5]} ${c[6]} (${(LANGS[c[0]]?.code||c[0])}, ${c[3]}) : ${eur(c[2])}`).join('\n')+`\nTotal : ${eur(sel.reduce((a,c)=>a+c[2],0))}`;
    if(navigator.share){try{await navigator.share({text:t})}catch(x){}}else{try{await navigator.clipboard.writeText(t);toast('Sélection copiée : colle-la dans ton message au vendeur')}catch(x){prompt('Copie ce message',t)}}}
});
setTimeout(()=>{if(location.hash.startsWith('#v='))vitOpen(location.hash.slice(3))},0);

/* ---------- Mode hors ligne complet : tout télécharger avant un salon ou une brocante ---------- */
async function offlinePrep(btn){
  const say=t=>{if(btn)btn.textContent=t};
  try{
    let n=0;for(const l of Object.keys(LANGS)){say(`📴 Base ${LANGS[l].code}…`);const d=l===LANG?await loadDB():await langIdx(l);if(d&&l!==LANG){d.got=Date.now();d.av='__APP_V__';idbPutK('kv',l==='fr'?'db':'db-'+l,d)}await loadOff(l,true).catch(()=>{});n++}
    say('📴 Lecteur de numéros…');await tessWorker().catch(()=>{});
    if(LANG==='ja'||Object.keys(LANGS).includes('ja')){await loadJPN();await loadJADEX()}
    const urls=[...new Set(STK().flatMap(i=>photos({id:i.id,no:i.no,sid:i.sid,image:i.img,lang:i.lang}).slice(0,1)))];
    for(let i=0;i<urls.length;i+=8){say(`📴 Photos de ton stock ${Math.min(i+8,urls.length)}/${urls.length}`);await Promise.all(urls.slice(i,i+8).map(u=>fetch(u,{mode:'cors'}).catch(()=>fetch(u,{mode:'no-cors'})).catch(()=>{})))}
    ls.set('offT',Date.now());ls.set('offPrep',Date.now());if($('#offInfo'))offInfo();say('✓ Prêt pour le hors ligne');toast('📴 Tout est sur ton appareil : bases, prix de la nuit, lecteur et photos de ton stock');
  }catch(e){say('Réessayer');toast('Préparation interrompue : '+e.message)}
}
document.addEventListener('click',e=>{const b=e.target.closest('#offPrep');if(b){b.disabled=true;offlinePrep(b).finally(()=>b.disabled=false)}});
/* ---------- Accueil à blocs (idée PokéCardex) : tu choisis et tu ranges tes blocs ---------- */
const HB_ALL={todo:'À faire aujourd\'hui',val:'Valeur du stock',deals:'Bonnes affaires du Marché',lot:'Panier de rachat en cours',series:'Séries en stock',dort:'Stock qui dort',mois:'Ventes du mois'};
let HB=ls.get('homeB',['todo','val','deals','lot','series','dort']).filter(k=>k!=='ranger');
if(!HB.includes('todo')&&!ls.get('hbTodo',false)){HB.unshift('todo');ls.set('homeB',HB);ls.set('hbTodo',true)}
const stockItems=()=>inv.filter(i=>i.st!=='vendu');
function seriesStats(lang){
  const m=new Map();
  for(const i of stockItems()){if(lang&&i.lang!==lang)continue;const k=i.lang+'|'+i.sid;if(!m.has(k))m.set(k,{lang:i.lang,sid:i.sid,sn:i.lang==='ja'?i.sid:i.sn,ids:new Set(),val:0});const x=m.get(k);x.ids.add(i.id);x.val+=(VP(i)||0)*i.q}
  return [...m.values()].map(x=>{const S=x.lang===LANG?setOf(x.sid):{};const tot=S.tot||S.of||0;return {...x,n:x.ids.size,tot,pct:tot?Math.min(100,Math.round(x.ids.size/tot*100)):null}}).sort((a,b)=>b.n-a.n);
}
function hbFill(){const b=$('#hbBox');if(b)try{b.innerHTML=homeBlocks();hbSolo()}catch(e){console.error(e)}}
// un bloc seul sur sa ligne prend toute la largeur (pas de trou à droite)
function hbSolo(){requestAnimationFrame(()=>{const L=[...document.querySelectorAll('.hblocks>.hb')];L.forEach(x=>x.classList.remove('hbSolo'));const l=L[L.length-1],p=L[L.length-2];if(l&&!l.classList.contains('hbw')&&(!p||Math.abs(p.offsetTop-l.offsetTop)>4))l.classList.add('hbSolo')})}
function homeBlocks(){
  if(SIMPLE())return '';
  const st=stockItems(),val=st.reduce((a,i)=>a+(VP(i)||0)*i.q,0);
  const B={
    todo:()=>todoHB(),
    val:()=>`<button class="hb hbw" data-hgo="inv"><span class="k">${USER?'Valeur de ma collection':'Valeur du stock'}</span><b class="hv">${eur(val)}</b><span class="hs">${st.reduce((a,i)=>a+i.q,0)} cartes</span>${valSpark()}</button>`,
    ranger:()=>{const n=st.filter(i=>!i.cl&&stOf(i)!=='garde').length;return `<button class="hb" data-hgo="ranger"><span class="k">À ranger</span><b class="${n?'o':'g'}">${n}</b><span class="hs">${n?'cartes sans classeur ›':'tout est rangé ✓'}</span></button>`},
    deals:()=>{const it=stock?.items||[],n=it.filter(i=>!i.warn&&i.avg30>0&&i.trend<=i.avg30*.7).length;return `<button class="hb" data-hgo="stock"><span class="k">Bonnes affaires</span><b class="g">${stock?n:'…'}</b><span class="hs">${stock?'sous 70 % du prix moyen ›':'ouvrir le Marché ›'}</span></button>`},
    lot:()=>{const n=lot.reduce((a,x)=>a+x.q,0),of=lot.reduce((a,x)=>a+(x.offer||0)*x.q,0);return `<button class="hb" data-hgo="lot"><span class="k">${USER?'Vendre à '+esc(brandName()):'Panier de rachat'}</span><b>${n}</b><span class="hs">${n?'offre '+eur(of)+' ›':USER?'aucune carte sélectionnée ›':'vide · scanne en série ›'}</span></button>`},
    series:()=>{const s=seriesStats(LANG).filter(x=>x.pct!=null).slice(0,2);return `<button class="hb" data-hgo="series"><span class="k">${USER?'Mes séries':'Séries en stock'}</span>${s.length?s.map(x=>`<span class="hsr"><span>${esc(x.sn)}</span><em>${x.pct} %</em></span><span class="pbar"><i style="width:${x.pct}%"></i></span>`).join(''):`<span class="hs">${USER?'aucune carte pour l\'instant':'aucune carte en stock'}</span>`}</button>`},
    dort:()=>{const n=st.filter(sleeps).length;return `<button class="hb" data-hgo="dort"><span class="k">Stock qui dort</span><b class="${n?'o':'g'}">${n}</b><span class="hs">${n?'60 jours ou plus ›':'rien ne dort ✓'}</span></button>`},
    mois:()=>{const d0=new Date();d0.setDate(1);d0.setHours(0,0,0,0);const s=inv.filter(i=>i.st==='vendu'&&(i.d||0)>=d0.getTime());return `<button class="hb" data-hgo="ventes"><span class="k">Ventes du mois</span><b>${eur(s.reduce((a,i)=>a+(i.sp||0)*i.q,0))}</b><span class="hs">${s.length} vente${s.length>1?'s':''} ›</span></button>`}
  };
  const h=rqHB()+salesHB()+(USER?['val','series','lot']:HB).filter(k=>B[k]).map(k=>B[k]()).join('');
  return `<div class="hblocks">${h}</div>${USER?'':'<button class="lnk2 hbEdit" data-hbedit="1">✎ Choisir et ranger mes blocs</button>'}`;
}
function hbEdit(){
  const order=[...HB,...Object.keys(HB_ALL).filter(k=>!HB.includes(k))];
  gSheet(`<h2>Mes blocs d'accueil</h2><div class="small">Coche ceux que tu veux voir, flèches pour les ranger.</div>
  <div class="hbL">${order.map((k,i)=>`<div class="hbR"><label class="chk" style="flex:1;margin:0"><input type="checkbox" data-hbk="${k}"${HB.includes(k)?' checked':''}> ${HB_ALL[k]}</label><button class="sec" data-hbup="${k}"${i?'':' disabled'} aria-label="Monter">↑</button><button class="sec" data-hbdn="${k}"${i<order.length-1?'':' disabled'} aria-label="Descendre">↓</button></div>`).join('')}</div>
  <button class="close" data-gclose="1">Terminé</button>`);
  HB_ORDER=order;
}
let HB_ORDER=[];
function hbSave(){HB=HB_ORDER.filter(k=>$(`[data-hbk="${k}"]`)?.checked);ls.set('homeB',HB);if(tab==='recherche'&&!RES)idle()}
document.addEventListener('click',e=>{
  if(e.target.closest('[data-serie]')){e.preventDefault();gClose();camStart('serie');return}
  if(e.target.closest('[data-hbedit]')){hbEdit();return}
  const u=e.target.closest('[data-hbup],[data-hbdn]');if(u){const k=u.dataset.hbup||u.dataset.hbdn,i=HB_ORDER.indexOf(k),j=i+(u.dataset.hbup?-1:1);if(j<0||j>=HB_ORDER.length)return;
    const checked=Object.fromEntries(HB_ORDER.map(x=>[x,$(`[data-hbk="${x}"]`)?.checked]));[HB_ORDER[i],HB_ORDER[j]]=[HB_ORDER[j],HB_ORDER[i]];HB=HB_ORDER.filter(x=>checked[x]);ls.set('homeB',HB);hbEdit();if(!RES)idle();return}
  const g=e.target.closest('[data-hgo]');if(!g)return;const w=g.dataset.hgo;
  if(ESS&&['todo','ventes','up'].includes(w)){gClose();isf.vm=w==='ventes'?'done':'todo';setTab('ventes');return}
  if(w==='todo'){todoSheet();return}
  if(w==='dort'&&$('#gIn')?.dataset.todo)gClose();
  if(w==='inv'){isf.mode='stock';isf.cl='all';setTab('inv')}
  else if(w==='ranger'){isf.mode='stock';isf.cl='none';isf.st='all';setTab('inv')}
  else if(w==='dort'){isf.mode='stock';isf.st='dort';setTab('inv')}
  else if(w==='ventes'){isf.mode='sold';setTab('inv')}
  else if(w==='stock')setTab('stock');
  else if(w==='lot'){lot.length||USER?openLot():camStart('serie')}
  else if(w==='web'){isf.mode='web';setTab('inv')}
  else if(w==='series')seriesOpen();
  else if(XV[w]){isf.mode=w;setTab('inv')}
});
document.addEventListener('change',e=>{if(e.target.dataset?.hbk){hbSave()}});

/* ---------- Recherche tolérante : numéro sans « / », nom avec fautes, suggestions ---------- */
function parseLoose(q){
  const p=parse(q);if(p&&find(p).length)return p;
  const d=String(q).toUpperCase().replace(/\s+/g,'');
  if(/^[A-Z]{0,4}\d{4,7}$/.test(d)&&!d.includes('/')){
    const m=d.match(/^([A-Z]*)(\d+)$/),pre=m[1],num=m[2];
    for(const bl of [3,2]){if(num.length-bl<1)continue;const x=parse(pre+num.slice(0,num.length-bl)+'/'+num.slice(num.length-bl));if(x&&find(x).length)return x}
  }
  return p;
}
const fold2=s=>fold(s).replace(/[^a-z0-9぀-ヿ一-鿿]/g,'');
function lev(a,b,max){if(Math.abs(a.length-b.length)>max)return max+1;let prev=Array.from({length:b.length+1},(_,i)=>i);
  for(let i=1;i<=a.length;i++){const cur=[i];let mn=i;for(let j=1;j<=b.length;j++){cur[j]=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])cur[j]=Math.min(cur[j],prev[j-2]??9+1);if(cur[j]<mn)mn=cur[j]}if(mn>max)return max+1;prev=cur}return prev[b.length]}
// noms proches (fautes de frappe) : « dracofeu » → Dracaufeu
function nameSuggest(q){
  const q2=fold2(q);if(q2.length<4)return [];
  const max=q2.length<=6?1:2,seen=new Map();
  for(const o of byId.values()){for(const nm of [o.n,o.fr].filter(Boolean)){const base=nm.replace(/[-\s]?(ex|gx|v|vmax|vstar|δ)$/i,''),k=fold2(base);if(seen.has(k))continue;
    const pre=k.slice(0,q2.length+1),d=Math.min(lev(q2,k,max),lev(q2,pre,max));if(d<=max)seen.set(k,{n:base,d})}}
  return [...seen.values()].sort((a,b)=>a.d-b.d||a.n.length-b.n.length).slice(0,6).map(x=>x.n);
}
/* Clavier physique (Mac) : chiffres, lettres, /, Entrée, Effacer, Échap */
document.addEventListener('keydown',e=>{
  if(e.key!=='Escape')return;
  const s=[...document.querySelectorAll('.sheet')].reverse().find(x=>!x.hidden);if(!s)return;
  const c=s.querySelector('#edClose,#mvClose,.close,[data-gclose]');e.preventDefault();e.stopImmediatePropagation();
  if(c)c.click();else s.hidden=true;
},true);
const AZ={'&':'1','é':'2','"':'3',"'":'4','(':'5','§':'6','è':'7','!':'8','ç':'9','à':'0',':':'/'};
// Même chose dans toutes les cases de prix et de nombre : & é " ' ( § è ! ç à écrivent 1 à 0 sans Maj, et « ; » la virgule
const AZP={...AZ,'’':'4','É':'2','È':'7','Ç':'9','À':'0',';':',',':':',',...(/Mac|iPhone|iPad/.test(navigator.platform||navigator.userAgent)?{}:{'-':'6','_':'8'})};
document.addEventListener('beforeinput',e=>{const t=e.target;if(e.isComposing||!/^insertText$/.test(e.inputType)||t.tagName!=='INPUT'||!/^(decimal|numeric)$/.test(t.inputMode||t.getAttribute('inputmode')||''))return;const d=AZP[e.data];if(!d)return;
  e.preventDefault();if(d===','&&(t.inputMode==='numeric'||/[.,]/.test(t.value.slice(0,t.selectionStart)+t.value.slice(t.selectionEnd))))return;document.execCommand('insertText',false,d)},true);
document.addEventListener('keydown',e=>{
  if(tab!=='recherche'||e.metaKey||e.ctrlKey||e.altKey)return;
  if(e.target.closest&&e.target.closest('input,textarea,select'))return;
  if(!$('#nameSheet').hidden||!$('#cartSheet').hidden)return;
  let k=AZ[e.key]||e.key;
  if(k==='Enter'){e.preventDefault();go();return}
  if(k==='Escape'){e.preventDefault();key('C');return}
  if(k==='Backspace'){e.preventDefault();key('del');return}
  if(/^[0-9/]$/.test(k)){e.preventDefault();padMode(true);key(k);return}
  if(/^[a-zA-Z]$/.test(k)){e.preventDefault();if(fresh){input='';fresh=false}if(input.length<14)input+=k.toUpperCase();show();return}
});
$('#pad').addEventListener('pointerdown',e=>{const b=e.target.closest('button[data-k]');if(!b)return;e.preventDefault();key(b.dataset.k)});
$('#res').addEventListener('click',e=>{const b=e.target.closest('[data-h]');if(b){input=b.dataset.h;go()}});
$('#openPad').addEventListener('click',()=>{padMode(true);fresh=true});
$('#padHide').addEventListener('click',()=>padMode(false));
$('#openName').addEventListener('click',()=>$('#nameBtn').click());
$('#disp').addEventListener('click',()=>padMode(true));


/* ================= Recherche par nom ================= */
$('#nameBtn').addEventListener('click',()=>{$('#nameSheet').hidden=false;$('#nameIn').value='';$('#nameRes').innerHTML='<div class="small">Tape au moins 3 lettres.</div>';setTimeout(()=>$('#nameIn').focus(),50);loadDB()});
$('#nameClose').addEventListener('click',()=>{$('#nameSheet').hidden=true;$('#nameIn').blur()});
let nameT=0;
$('#nameIn').addEventListener('input',()=>{clearTimeout(nameT);nameT=setTimeout(nameSearch,180)});
async function nameSearch(){
  const q=fold($('#nameIn').value.trim());
  if(q.length<(hasJp(q)?1:3)){$('#nameRes').innerHTML='<div class="small">Tape au moins 3 lettres.</div>';return}
  await loadDB();
  const q2=fold2(q),hits=[],key=o=>o.fr?fold(o.n)+' '+fold(o.fr):fold(o.n),key2=o=>fold2(o.n)+'|'+fold2(o.fr||'');
  for(const o of byId.values())if(key(o).includes(q)||(q2.length>=3&&key2(o).includes(q2)))hits.push(o);
  if(!hits.length){const sg=nameSuggest(q);if(sg.length){$('#nameRes').innerHTML=`<div class="small">Aucune carte « ${esc($('#nameIn').value.trim())} ». Tu voulais dire :</div><div class="ex">${sg.map(n=>`<button data-sugg="${esc(n)}">${esc(n)}</button>`).join('')}</div>`;return}}
  const st0=o=>fold(o.n).startsWith(q)||fold(o.fr||'').startsWith(q)?0:1;
  hits.sort((a,b)=>st0(a)-st0(b)||newest(a,b));
  $('#nameRes').innerHTML=hits.length?`<div class="small">${hits.length} carte${hits.length>1?'s':''}${hits.length>60?' · 60 plus récentes':''}</div>`+hits.slice(0,60).map(o=>{
    return `<div class="it"><button class="lnk" data-card="${esc(o.id)}">${imgTag(imgObj(o))}<div class="b"><div class="nm">${esc(o.n)}</div>${o.fr?`<div class="fr">≈ ${esc(o.fr)}</div>`:''}<div class="st">${esc(setLabel(o.sid))} · ${printed(o.no,o.sid)}</div></div><div class="go">›</div></button></div>`;
  }).join(''):'<div class="small">Aucune carte trouvée.</div>';
}
$('#nameRes').addEventListener('click',e=>{const sg=e.target.closest('[data-sugg]');if(sg){$('#nameIn').value=sg.dataset.sugg;nameSearch();return}const b=e.target.closest('[data-card]');if(!b)return;e.preventDefault();$('#nameSheet').hidden=true;$('#nameIn').blur();showCard(b.dataset.card)},true);

/* ================= Onglets ================= */
let tab='recherche';
const VIEWS={recherche:'#vSearch',inv:'#vInv',stock:'#vStock',tendances:'#vTrend',wish:'#vWish',bilan:'#vBilan',reglages:'#vSet'};
const MKT=['stock','tendances','wish'];
function setTab(t){
  if(LITE&&!['recherche','reglages'].includes(t))t='recherche';
  if(USER&&(t==='bilan'||t==='stock'))t=t==='stock'?'tendances':'recherche';
  if(ESS){if(t==='ventes'){isf.mode='sold';t='inv'}else if(MKT.includes(t)||t==='marche')t='recherche'}else if(t==='ventes')t='inv';
  if(t==='marche')t=ls.get('mkt',USER?'tendances':'stock');
  if(MKT.includes(t)){ls.set('mkt',t);msegUI()}
  tab=t;document.querySelectorAll('#nav button').forEach(b=>b.classList.toggle('on',b.dataset.t===t||(b.dataset.t==='marche'&&MKT.includes(t))));
  for(const [k,v] of Object.entries(VIEWS)){const el=$(v),on=k===t;if(on&&el.hidden){el.classList.remove('vin');void el.offsetWidth;el.classList.add('vin')}el.hidden=!on}
  try{history.replaceState(null,'',t==='recherche'?location.pathname:'#'+t)}catch(e){}
  if(t==='stock'){sChips();if(!stock)loadStock();else sList()}
  if(t==='tendances'){tChips();if(!trends||(trends.lang||'fr')!==LANG)loadTrends();else tList()}
  if(t==='reglages')openSettings();
  if(t==='inv')invView();
  if(t==='wish')wishList();
  if(t==='bilan')statsList();
  essNav();
}
function msegUI(){const cur=MKT.includes(tab)?tab:ls.get('mkt',USER?'tendances':'stock'),n=wishAlive().length;
  document.querySelectorAll('.mseg').forEach(el=>el.innerHTML=[...(USER?[]:[['stock','Petits prix']]),['tendances','Tendances'],['wish',`${USER?'Ma wishlist':'Recherchées'}${n?' ('+n+')':''}`]].map(([k,l])=>`<button data-mk="${k}" class="${cur===k?'on':''}">${l}</button>`).join('')+(USER?'':'<button data-hunt="1">💎 Gradées</button>'))}
document.addEventListener('click',e=>{const b=e.target.closest('[data-mk]');if(b){setTab(b.dataset.mk);msegUI();return}if(e.target.closest('[data-hunt]'))huntSheet()});
function goHome(){input='';fresh=false;RES=null;searchSeq++;show();idle();padMode(true);$('#res').scrollTop=0}
$('#nav').addEventListener('click',e=>{const b=e.target.closest('button[data-t]');if(!b)return;
  if(b.dataset.t==='recherche'&&tab==='recherche'){goHome();return} // 2e appui sur « Recherche » : retour à l'accueil
  if(ESS&&b.dataset.t==='inv'&&isf.mode==='sold')isf.mode='stock';
  setTab(b.dataset.t)});
document.addEventListener('click',e=>{if(e.target.closest('[data-home]')||e.target.closest('#vSearch .brand .lo')){e.preventDefault();setTab('recherche');goHome()}});

/* ================= Mon stock (cartes possédées, FR / JAP / EN) ================= */
let inv=ls.get(USER?'col':'inv',[]);const isf={mode:'stock',lang:'all',st:'all',cl:'all',q:'',sort:'t',sv:'all',gk:'all',vm:'todo'};
// Deux fenêtres ouvertes en même temps (appli du Mac + onglet) partagent le même stock enregistré. « invS » = numéro de la dernière écriture :
// si une autre fenêtre a écrit depuis, on fusionne avant d'enregistrer, sinon la dernière fenêtre effacerait ce que l'autre vient de noter.
const INVK=USER?'col':'inv';let INVS=ls.get('invS',0);
function invMix(){const s=ls.get('invS',0);if(s===INVS)return false;INVS=s;const m=mergeInv({inv:ls.get(INVK,[]),del:ls.get('invDel',{})});inv=m.inv;invDel=m.del;return true}
function invPut(){if(invMix())ls.set('invDel',invDel);INVS=Date.now()+Math.random();ls.set('invS',INVS);return ls.set(INVK,inv)}
function delPut(){if(ls.get('invS',0)!==INVS)for(const[k,t]of Object.entries(ls.get('invDel',{})))if(!(invDel[k]>=t))invDel[k]=t;ls.set('invDel',invDel)}
// L'autre fenêtre vient d'écrire : on reprend ses données tout de suite
const WIN={reg:v=>reg=v,wish:v=>wish=v,sealed:v=>sealed=v,lot:v=>{lot=v;refreshLot()},lots:v=>LOTS=v,cmo:v=>CMO=v,wk:v=>WK=v,vms:v=>Object.assign(VMS,v),rqs:v=>RQS=v,rqOut:v=>RQOUT=v,rqcfg:v=>RQCFG=v,rqk:v=>RQK=v,gcote:v=>GCOTE=v,cfg:v=>Object.assign(cfg,v),grid:v=>grid=v,brand:v=>brand=v,sync:v=>{sync=v;syncUI()}};
let winT;window.addEventListener('storage',e=>{if(e.key==null)return;
  if(WIN[e.key]){const v=ls.get(e.key,null);if(v!=null)try{WIN[e.key](v)}catch(x){}}
  else if(e.key!==INVK&&e.key!=='invDel'&&e.key!=='invS')return;
  clearTimeout(winT);winT=setTimeout(()=>{if(invMix()||WIN[e.key])try{if(tab==='inv')invList();sideUI()}catch(x){}},120)});
const saveInv=()=>{invPut();if(typeof sideUI==='function')sideUI();if(typeof syncSoon==='function')syncSoon()};
const invKey=(id,lang,lab)=>lang+'|'+id+'|'+(lab||'');
const invCount=id=>inv.filter(i=>i.id===id&&i.lang===LANG&&i.st!=='vendu').reduce((a,i)=>a+i.q,0);
const invBadge=id=>{const n=invCount(id);return n?`<span class="tg inv">📦 déjà ${n} en stock</span>`:''};
function invAdd(x){
  const k=invKey(x.id,x.lang,x.lab);const it=inv.find(i=>i.k===k);
  if(it){it.q+=x.q||1;if(x.paid!=null)it.paid=x.paid;if(x.price)it.price=x.price;it.u=Date.now()}
  else{inv.unshift({k,t:Date.now(),...x,q:x.q||1,u:Date.now()});delete invDel[k]}
  saveInv();
  try{const w=cliAlive().filter(w=>w.id===x.id&&(w.lang||'fr')===(x.lang||'fr'));if(w.length)setTimeout(()=>toast(`👤 ${w.map(y=>y.cli.name).join(', ')} cherche cette carte : recontacte-le !`),900)}catch(e){}
}
function invFromState(st){
  const c=st.c,v=st.vs[st.sel],d=decide(v,st);
  return {id:c.id,lang:LANG,n:c.name,fr:LANG==='ja'?jpFr(c.name):'',sid:c.set?.id||'',sn:c.set?.name||'',no:c.localId,
    pr:printed(c.localId,c.set?.id).replace(/<[^>]+>/g,''),lab:st.vs.length>1?(v.shared?v.shared.join(' / '):v.lab):'',
    img:c.image||null,price:d?.price||null,pt:Date.now(),paid:st.shop??null,q:1,pid:v?.pid||c.pricing?.cardmarket?.idProduct||null,...(scanEtFor(c.id)?.et?{et:scanEtFor(c.id).man||scanEtFor(c.id).et}:{})};
}
document.addEventListener('click',e=>{
  const a=e.target.closest('[data-inv]');if(!a)return;
  try{flyToStock(a.closest('.card')?.querySelector('.ph1'))}catch(_){}
  const card=a.closest('.card'),st=card&&CS.get(card.dataset.id);if(!st)return;
  const nx=invFromState(st);invAdd(nx);
  if(!CLIENT&&LASTSHOTS&&SCANET&&SCANET.t===LASTSHOTS.t&&SCANET.ids.includes(nx.id)){const L=LASTSHOTS,k=invKey(nx.id,nx.lang,nx.lab);if(!hasPh(inv.find(x=>x.k===k)))setTimeout(()=>{try{phSave(k,annWarp(L.f),L.b?annWarp(L.b):null,L.cen).then(()=>toast('📸 Photos recto + verso gardées pour Vinted'))}catch(e){}},300)}
  a.classList.add('done');a.textContent=USER?`✓ Dans ma collection (${invCount(st.c.id)})`:`✓ Ajoutée à mon stock (${invCount(st.c.id)} au total)`;
  if(!ESS)toast(USER?`📚 ${st.c.name} ajoutée à ta collection`:`📦 ${st.c.name} ajoutée · ${invCount(st.c.id)} en stock`);
  if(!USER){const o=card.querySelector('.owned'),h=ownedHTML(st.c);if(o)o.outerHTML=h||'';else if(h)card.querySelector('.dec,.cpanel')?.insertAdjacentHTML('beforebegin',h)}
  if(ESS)essAsk(invKey(nx.id,nx.lang,nx.lab),1);
  if(!card.querySelector('[data-ranger]'))a.insertAdjacentHTML('afterend',`<button class="sec" data-ranger="${esc(invKey(st.c.id,LANG,invFromState(st).lab))}" style="width:100%;margin-top:6px">${USER?'📝 État · note':'📝 Prix d\'achat · état · gradée'}</button>`);
});
document.addEventListener('click',e=>{const r=e.target.closest('[data-ranger]');if(r)invEdit(r.dataset.ranger)});
$('#cartToInv').addEventListener('click',()=>{
  let n=0;for(const b of buys){if(!b.id)continue;invAdd({id:b.id,lang:b.lang||'fr',n:b.nm||b.n,fr:'',sid:b.sid||'',sn:b.sn||b.s,no:b.lid||b.no,pr:b.no,lab:b.lab||'',img:b.img||null,price:b.price,pt:b.t,paid:b.shop,q:1});n++}
  $('#cartToInv').textContent=`✓ ${n} carte${n>1?'s':''} ajoutée${n>1?'s':''} à mon stock`;
});
/* ---------- Organisation du stock : statut, état, rangement classeur, ventes ---------- */
/* Valeur de revente selon l'état (grille Réglages : NM/EX 100 %, GD 90 %, LP 80 %, PL/PO 70 %) */
const DMG=i=>!i.gr&&sellPct(i.et)<100;
// Carte gradée : sa valeur est la cote gradée que tu as saisie (pas la grille d'état)
const VP=i=>i.gr?(i.gr.v??null):i.price==null?null:Math.round(i.price*sellPct(i.et)/100*100)/100;
const grTxt=i=>i.gr?`💎 ${i.gr.co} ${i.gr.n}`:'';
const mvTag=i=>{const m=moveOf(i);return m?` <span class="ic ${m.to>m.from?'s-up':'warn'}">${m.to>m.from?'📈':'📉'} ${pct(m.from,m.to)}</span>`:''};
const pxTxt=i=>{const s=i.gr?null:saleP(i);return pxTxt0(i)+(s!=null?` · <span class="vpT">vente <b>${eur(s)}</b>${i.vp==null?' <i>auto</i>':''}</span>`:'')};
const pxTxt0=i=>i.gr?(i.gr.v!=null?`<b style="color:var(--ink)">${eur(i.gr.v)}</b> <span class="ic gr">${esc(grTxt(i))}</span>`:`<span class="ic gr">${esc(grTxt(i))}</span> cote à saisir`):i.price?(DMG(i)?`<b style="color:var(--ink)">${eur(VP(i))}</b> <s class="sub">${eur(i.price)}</s> <span class="ic warn">${sellPct(i.et)} % ${esc(i.et)}</span>`:`<b style="color:var(--ink)">${eur(i.price)}</b>`):'prix inconnu';
const STK=()=>inv.filter(i=>i.st!=='vendu'),SOLD=()=>inv.filter(i=>i.st==='vendu');
const STATUS={stock:'📦 À vendre',vente:'🏷️ En vente',garde:'⭐ Collection'};
const ETATS=[['NM','Near Mint'],['EX','Excellent'],['GD','Good'],['LP','Light Played'],['PL','Played'],['PO','Poor']];
let useEbay=ls.get('useEbay',false); // pour l'instant : ventes sur Vinted uniquement
const SELLP=()=>useEbay?['Vinted','eBay']:['Vinted'];
const PLATS_=()=>[...SELLP(),'Main propre','Autre'];
/* Frais de vente par plateforme (modifiables dans Réglages) */
let fees=Object.assign({Vinted:{pct:0,fix:0},eBay:{pct:12,fix:0.35}},ls.get('fees',{}));
const feeOf=(plat,amount)=>{const f=fees[plat];return f&&amount?Math.round((amount*f.pct/100+f.fix)*100)/100:0};
const netOf=(plat,v)=>v==null?null:Math.round((v-feeOf(plat,v))*100)/100;
// Prix de vente automatique : cote × % selon l'état, jamais sous le prix payé + marge minimum (frais Vinted compris)
const floorP=i=>{if(i.paid==null||!saleRule.on||i.gr)return null;const f=fees.Vinted||{pct:0,fix:0};return Math.ceil(((i.paid*(1+saleRule.mm/100))+(f.fix||0))/(1-(f.pct||0)/100)*10)/10};
const autoP=i=>{const v=VP(i),f=floorP(i),c=v==null?null:Math.ceil(v*10)/10;return c==null?f:f!=null?Math.max(c,f):c};
const saleP=i=>i.vp??autoP(i);
const stOf=i=>i.st&&STATUS[i.st]?i.st:'stock';
const locTxt=i=>i.cl?`📒 ${i.cl}${i.pg?' · p.'+i.pg:''}${i.cs?' · case '+i.cs:''}`:'';
const classeurs=()=>[...new Set(STK().map(i=>i.cl).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'fr',{numeric:true}));
const ncmp=(a,b)=>String(a??'').localeCompare(String(b??''),'fr',{numeric:true});
const locCmp=(a,b)=>(!a.cl)-(!b.cl)||ncmp(a.cl,b.cl)||(a.pg||999)-(b.pg||999)||(a.cs||99)-(b.cs||99);
function nextSlot(cl,skip){
  const used=new Set(STK().filter(i=>i.cl===cl&&i!==skip&&i.pg&&i.cs).map(i=>(i.pg-1)*9+(i.cs-1)));
  let n=0;while(used.has(n))n++;return{pg:Math.floor(n/9)+1,cs:n%9+1};
}
let imOpen=false;
function invView(){
  if(ESS)return essInv();
  if(isf.mode==='wish'||isf.mode==='stats')isf.mode='stock';if(isf.mode!=='sold')isf.fsel=false;
  const L2=[['all','Toutes'],...Object.entries(LANGS).map(([k,x])=>[k,x.flag+' '+x.code])];
  if(USER&&!['stock','cl','series'].includes(isf.mode))isf.mode='stock';
  if(isf.mode==='cl')isf.mode='stock';isf.cl='all';if(isf.sort==='r')isf.sort='t';
  // 3 onglets principaux (+ rachats clients s'ils sont ouverts) ; le reste dans « Plus »
  const imB=([k,l])=>`<button data-im="${k}" class="${isf.mode===k?'on':''}">${l}</button>`;
  if(USER)$('#iMode').innerHTML=[['stock','Mes cartes'],['series','Séries']].map(imB).join('');
  else{const main=[['stock','Stock'],...(PUB_FULL?[['web',`Rachats${rqNew()?' ('+rqNew()+')':''}`]]:[]),['grad','Gradées'],['sold','Ventes'],['reg','Achats']],more=[['ana','📊 Analyse','Courbe, hausses et baisses, répartition'],['trade','🔄 Échange','Est-ce que cet échange est bon pour toi ?'],['dbl','🗂️ Doublons','Ce que tu as en trop, à vendre'],['dex','📖 Pokédex','Les Pokémon que tu as, par génération'],['series','📚 Séries','Tes cartes rangées par série'],['scelle','📦 Scellé','Boosters, coffrets, displays'],['contacts','👥 Contacts','Acheteurs et vendeurs']],cur=more.find(m=>m[0]===isf.mode);
    $('#iMode').innerHTML=main.map(imB).join('')+`<button data-imore="1" class="imMore${cur?' on':''}" aria-expanded="${imOpen}">${cur?cur[1].replace(/^\S+ /,''):'Plus'} <span aria-hidden="true">${imOpen?'▴':'▾'}</span></button>`
      +(imOpen?`<div class="imMenu">${more.map(([k,l,d])=>`<button data-im="${k}" class="${isf.mode===k?'on':''}"><b>${l}</b><i>${d}</i></button>`).join('')}</div>`:'')}
  $('#iLang').innerHTML=L2.map(([k,l])=>`<button data-il="${k}" class="${isf.lang===k?'on':''}">${l}</button>`).join('');
  const xm=isf.mode==='reg'||isf.mode==='stats'||isf.mode==='contacts'||isf.mode==='cl'||isf.mode==='series'||isf.mode==='scelle'||!!XV[isf.mode];
  $('#iLang').hidden=xm;$('#iQ').parentElement.hidden=isf.mode==='stats'||isf.mode==='cl'||isf.mode==='series'||isf.mode==='scelle';$('#iQ').parentElement.classList.toggle('offx',['trade','ana','dbl'].includes(isf.mode));$('#iFltP').style.display=XV[isf.mode]?'none':'';$('#iFlt').style.display=XV[isf.mode]?'none':'';$('#iAdd').parentElement.hidden=xm||isf.mode==='wish'||isf.mode==='grad';$('#iAdd').parentElement.classList.toggle('offx',isf.mode==='grad'||!!XV[isf.mode]);
  $('#iSt').innerHTML=isf.mode!=='stock'||USER?'':[['all','Tous statuts'],...Object.entries(STATUS),['dort',`😴 Qui dort (${STK().filter(sleeps).length})`]].map(([k,l])=>`<button data-is="${k}" class="${isf.st===k?'on':''}">${l}</button>`).join('');
  const cls=classeurs();if(isf.cl!=='all'&&isf.cl!=='none'&&!cls.includes(isf.cl))isf.cl='all';
  $('#iCl').innerHTML=`<option value="all">Tous les classeurs</option>${cls.map(c=>`<option ${isf.cl===c?'selected':''}>${esc(c)}</option>`).join('')}<option value="none" ${isf.cl==='none'?'selected':''}>Pas encore rangées</option>`;
  $('#iCl').hidden=isf.mode==='sold'||isf.mode==='wish'||isf.mode==='contacts'||xm;$('#iSort').hidden=isf.mode==='contacts'||isf.mode==='grad'||xm;
  $('#iSort').innerHTML=(isf.mode==='sold'?[['t','Plus récentes'],['b','Bénéfice ↓'],['n','Nom']]:[['t','Récents'],['a','Achat le plus ancien'],['v','Valeur ↓'],['n','Nom'],['s','Série']]).map(([k,l])=>`<option value="${k}">${l}</option>`).join('');
  if(![...$('#iSort').options].some(o=>o.value===isf.sort))isf.sort='t';
  $('#iSort').value=isf.sort;invList();
}
let invTotals=()=>{};
// Une saisie est en cours dans la liste : un redessin venu de l'arrière-plan (prix, synchro) effacerait ce qui est tapé → il attend la fin de la saisie
let ieLate=false;
const ieBusy=()=>{const a=document.activeElement;return !!(a?.matches?.('#iList input[data-ie]')&&a.offsetParent)};
const ieAfter=()=>{if(!ieLate)return;if(ieBusy())return void setTimeout(ieAfter,250);ieLate=false;if(tab==='inv')invList()};
// Écran redessiné pendant que des champs sont remplis mais pas encore validés : leurs valeurs et le curseur sont remis en place
function keepIn(sel,draw){const at=e=>e.id?'#'+CSS.escape(e.id):[...e.attributes].filter(a=>a.name.startsWith('data-')).map(a=>`[${a.name}="${CSS.escape(a.value)}"]`).join(''),
    box=document.querySelector(sel),foc=document.activeElement,K=[];
  if(box)for(const e of box.querySelectorAll('input:not([type=file]),select,textarea')){const ck=e.type==='checkbox'||e.type==='radio',dirty=e.tagName==='SELECT'?[...e.options].some(o=>o.selected!==o.defaultSelected)&&e.selectedIndex>=0:ck?e.checked!==e.defaultChecked:e.value!==e.defaultValue,a=at(e);
    if(a&&(dirty||e===foc))K.push({a,ck,dirty,v:ck?e.checked:e.value,f:e===foc,p:e===foc&&/^(text|search|)$/.test(e.type||'')?[e.selectionStart,e.selectionEnd]:null})}
  draw();const nb=K.length&&document.querySelector(sel);if(!nb)return;
  for(const k of K){const e=nb.querySelector(k.a);if(!e)continue;if(k.dirty)k.ck?e.checked=k.v:e.value=k.v;if(k.f&&document.activeElement!==e){e.focus({preventScroll:true});if(k.p)try{e.setSelectionRange(...k.p)}catch(x){}}}}
const gTyping=()=>{const a=document.activeElement;return !$('#gSheet').hidden&&!!a?.matches?.('#gIn input:not([type=checkbox]),#gIn textarea')};
function invList(){if(ieBusy()){if(!ieLate){ieLate=true;setTimeout(ieAfter,250)}return}ieLate=false;keepIn('#iselBar',invDraw)}
function invDraw(){
  try{fltUI()}catch(e){}try{vtBadge()}catch(e){}
  const q=fold(isf.q.trim());
  const match=i=>(isf.lang==='all'||i.lang===isf.lang)&&(!q||fold([i.n,i.fr,i.sn,i.sid,i.no,i.pr,i.lab,i.cl,i.note,i.plat].join(' ')).includes(q));
  $('#iMv').innerHTML=USER||isf.mode!=='stock'?'':ESS?essBuyBar():stockTodo();if(ESS)essTabs();
  if(isf.mode==='web')return rqList();
  if(isf.mode==='reg')return regList();
  if(isf.mode==='stats')return statsList();
  if(isf.mode==='wish')return wishList();
  if(isf.mode==='contacts')return contactsList();
  if(isf.mode==='cl')return binderList();
  if(isf.mode==='series')return seriesList();
  if(isf.mode==='scelle')return sealedList();
  if(isf.mode==='grad')return gradList();
  if(XV[isf.mode])return XV[isf.mode]();
  if(ESS&&isf.mode==='sold')return isf.vm==='done'?essSold(SOLD().filter(match)):essSales();
  if(isf.mode==='sold')return soldList(SOLD().filter(match));
  let it=STK().filter(i=>match(i)&&(isf.st==='all'||(isf.st==='dort'?sleeps(i):stOf(i)===isf.st))&&(isf.cl==='all'||(isf.cl==='none'?!i.cl:i.cl===isf.cl)));
  const cmp={a:(a,b)=>(a.bd||a.t)-(b.bd||b.t),f:(a,b)=>(b.rate||0)-(a.rate||0)||b.t-a.t,q:(a,b)=>b.q-a.q,p:(a,b)=>(VP(b)||0)-(VP(a)||0),l:(a,b)=>a.lang.localeCompare(b.lang),t:(a,b)=>b.t-a.t,v:(a,b)=>(VP(b)||0)*b.q-(VP(a)||0)*a.q,n:(a,b)=>(a.fr||a.n).localeCompare(b.fr||b.n,'fr'),s:(a,b)=>(a.sn||'').localeCompare(b.sn||'','fr')||ncmp(a.no,b.no),r:locCmp,e:(a,b)=>ncmp(a.et,b.et),st:(a,b)=>stOf(a).localeCompare(stOf(b))}[isf.sort]||((a,b)=>b.t-a.t);
  if(ESS&&isf.gk!=='all')it=it.filter(i=>!!i.gr===(isf.gk==='gr'));
  it.sort(cmp);lastInvIt=it;
  if(USER)return colList(it);
  const nb=it.reduce((a,i)=>a+i.q,0),val=it.reduce((a,i)=>a+(VP(i)||0)*i.q,0),wp=it.filter(i=>i.paid!=null),paid=wp.reduce((a,i)=>a+i.paid*i.q,0),pv=wp.reduce((a,i)=>a+(VP(i)||0)*i.q,0);
  const unr=STK().filter(i=>!i.cl).length;
  const mvs=liveMoves(),up=mvs.filter(m=>m.to>m.from).length,dn=mvs.length-up;
  const full=STK().reduce((a,i)=>a+(VP(i)||0)*i.q,0);recVal(full);
  invTotals=()=>{const nb=it.reduce((a,i)=>a+i.q,0),val=it.reduce((a,i)=>a+(VP(i)||0)*i.q,0),wp=it.filter(i=>i.paid!=null),paid=wp.reduce((a,i)=>a+i.paid*i.q,0),pv=wp.reduce((a,i)=>a+(VP(i)||0)*i.q,0);
  $('#iTot').innerHTML=`<div class="hero"><span class="hk">Valeur de ton stock</span><span class="hv" data-to="${val}">${eur(val)}</span><span class="hp">${nb} carte${nb>1?'s':''} · ${it.length} différente${it.length>1?"s":""}${mvs.length?` · <em class="u">▲ ${up}</em> <em class="d">▼ ${dn}</em>`:''}</span>${valSpark()}</div>${wp.length?`<span>Payé</span><b>${eur(paid)}</b><span>Marge potentielle</span><b class="${pv-paid>=0?'okc':'koc'}">${eur(pv-paid)}</b>`:''}`};invTotals();
  if(ESS&&!DESK&&it.length)return essStock(it);
  if(!STK().length){$('#iList').innerHTML=`<div class="msg">Ton stock est vide.<br>Cherche une carte puis touche <b>📦 Ajouter à mon stock</b>.</div>`;return}
  if(!it.length){$('#iList').innerHTML='<div class="msg">Aucune carte ne correspond.</div>';return}
  for(const k of [...isel])if(!STK().some(x=>x.k===k))isel.delete(k);
  if(DESK){$('#iList').innerHTML=invTable(it);return}
  let last='';
  $('#iList').innerHTML=`<div class="iselTop"><button class="sec" id="iSelT">${iselOn?'Terminer la sélection':'☑ Modifier plusieurs cartes'}</button>${iselOn?`<button class="sec" data-iselallm="1">Tout sélectionner (${Math.min(it.length,500)})</button>`:''}</div>`+it.slice(0,500).map(i=>{
    let h='';if(isf.sort==='r'){const g=i.cl?`📒 ${i.cl}${i.pg?' · page '+i.pg:''}`:'Pas encore rangées';if(g!==last){h=`<div class="grp">${esc(g)}</div>`;last=g}}
    return h+`<div class="it${isel.has(i.k)?' sel':''}" data-k="${esc(i.k)}">${iselOn?`<button class="fck${isel.has(i.k)?' on':''}" aria-label="Choisir">✓</button>`:''}
    <button class="lnk" data-edit="1">${imgTag({id:i.id,no:i.no,sid:i.sid,image:i.img,lang:i.lang})}
    <div class="b"><div class="nm">${esc(i.n)}</div>${i.fr?`<div class="fr">≈ ${esc(i.fr)}</div>`:''}
    <div class="st"><span class="ilg ${esc(i.lang)}">${LANGS[i.lang]?.code||esc(i.lang)}</span>${esc(i.lang==='ja'?i.sid:i.sn)} · ${esc(i.pr||i.no)}${i.lab?' · '+esc(i.lab):''}</div>
    <div class="st">${pxTxt(i)}${mvTag(i)}${i.paid!=null?` · payé ${eur(i.paid)}`:''}</div>
    <div class="ichips">${sleepTag(i)}${pubTag(i)}<span class="ic s-${stOf(i)}">${STATUS[stOf(i)]}</span>${i.gr?`<span class="ic gr">${esc(grTxt(i))}</span>`:i.et?`<span class="ic">${esc(i.et)}</span>`:''}${needPh(i)?'<span class="ic phMiss">📸 à photographier</span>':''}</div></div></button>
    <div class="qty"><button data-q="-1" aria-label="Retirer un exemplaire">−</button><b>${i.q}</b><button data-q="1" aria-label="Ajouter un exemplaire">+</button></div>
    <div class="iact">${sleeps(i)&&askP(i)!=null?`<button data-lower="${esc(i.k)}">💶 Baisser à ${eur(Math.max(0.5,Math.round(askP(i)*(1-dropPct(i)/100)*10)/10))}</button>`:''}<button data-adq="${esc(i.k)}">📝 Annonce Vinted</button></div></div>`}).join('')
    +(it.length>500?`<div class="small">${it.length-500} autres : affine la recherche.</div>`:'')+iselBar();
}
document.addEventListener('click',e=>{if(e.target.closest('[data-iselallm]')){for(const i of lastInvIt.slice(0,500))isel.add(i.k);invList()}});
// Étapes des ventes : à expédier, puis en attente de paiement, puis terminées
const SVF=[['all','Toutes',()=>true],['pack','À expédier',i=>shOf(i)==='pack'],['due','À encaisser',i=>shOf(i)!=='paid'],['paid','Terminées',i=>shOf(i)==='paid']];
const netDue=i=>shOf(i)==='paid'?0:(i.sp||0)*i.q-(i.fee||0);
function soldList(all){
  const cnt=Object.fromEntries(SVF.map(([k,,f])=>[k,all.filter(f).length]));
  if(!SVF.some(f=>f[0]===isf.sv)||(isf.sv!=='all'&&!cnt[isf.sv]))isf.sv='all';
  const it=all.filter(SVF.find(f=>f[0]===isf.sv)[2]),due=all.reduce((a,i)=>a+netDue(i),0),nd=cnt.due;
  const cmp={t:(a,b)=>(b.d||b.t)-(a.d||a.t),b:(a,b)=>profit(b)-profit(a),n:(a,b)=>(a.fr||a.n).localeCompare(b.fr||b.n,'fr')}[isf.sort]||((a,b)=>(b.d||b.t)-(a.d||a.t));
  it.sort(cmp);
  const nb=it.reduce((a,i)=>a+i.q,0),ca=it.reduce((a,i)=>a+(i.sp||0)*i.q,0),fee=it.reduce((a,i)=>a+(i.fee||0),0);
  const wp=it.filter(i=>i.paid!=null),ben=wp.reduce((a,i)=>a+profit(i),0);
  const m0=new Date();m0.setDate(1);m0.setHours(0,0,0,0);const mo=it.filter(i=>(i.d||i.t)>=m0.getTime()).reduce((a,i)=>a+(i.sp||0)*i.q,0);
  $('#iTot').innerHTML=`${due>0?`<span>On te doit <small>${plur(nd,'vente')} pas encore payée${nd>1?'s':''}</small></span><b class="midc">${eur(due)}</b>`:''}<span>Cartes vendues</span><b>${nb}</b><span>Chiffre d'affaires</span><b class="okc">${eur(ca)}</b><span>Ce mois-ci</span><b>${eur(mo)}</b>${fee?`<span>Frais</span><b>${eur(fee)}</b>`:''}${wp.length?`<span>Bénéfice${wp.length<it.length?' (ventes avec prix d\'achat)':''}</span><b class="${ben>=0?'okc':'koc'}">${eur(ben)}</b>`:''}<span class="sub">Plusieurs ventes à un même acheteur</span><b><button class="lnk2" id="fselOn">${isf.fsel?'Annuler la sélection':'🧾 Reçu groupé ›'}</button></b>`;
  if(!it.length){$('#iList').innerHTML=`<div class="msg">Aucune vente enregistrée.<br>Dans l'onglet <b>Stock</b>, touche une carte puis <b>Vendre</b>.</div>`;return}
  $('#iList').innerHTML=(cnt.due&&!isf.fsel?`<div class="chips svf">${SVF.filter(([k])=>k==='all'||cnt[k]).map(([k,l])=>`<button data-sv="${k}" class="${isf.sv===k?'on':''}">${l} <b>${cnt[k]}</b></button>`).join('')}</div>`:'')+(isf.fsel?'<div class="small" style="margin:0 2px 8px">Coche les ventes à mettre sur le même reçu.</div>':'')+it.map(i=>`<div class="it" data-k="${esc(i.k)}">
    ${isf.fsel?`<button class="fck${fsel.has(i.k)?' on':''}" data-fsel="${esc(i.k)}" aria-label="Choisir">✓</button>`:''}${imgTag({id:i.id,no:i.no,sid:i.sid,image:i.img,lang:i.lang})}
    <div class="b"><div class="nm">${esc(i.n)}${i.q>1?` <span class="sub">× ${i.q}</span>`:''}</div>
    <div class="st"><span class="ilg ${esc(i.lang)}">${LANGS[i.lang]?.code||esc(i.lang)}</span>${esc(i.lang==='ja'?i.sid:i.sn)} · ${esc(i.pr||i.no)}</div>
    <div class="st">${new Date(i.d||i.t).toLocaleDateString('fr-FR')}${i.plat?' · '+esc(i.plat):''}${i.fee?' · frais '+eur(i.fee):''}</div>${i.buyer?`<div class="st">à ${esc(i.buyer)}</div>`:''}${shOf(i)!=='paid'?`<div class="ichips">${shTag(i)}</div>`:''}</div>
    <div class="p"><b>${eur((i.sp||0)*i.q)}</b>${i.paid!=null?`<span class="${profit(i)>=0?'':'koc'}">${profit(i)>=0?'+':''}${eur(profit(i))}</span>`:'<span class="sub">achat ?</span>'}</div>
    <div class="iact">${shNext(i)?`<button class="nextB" data-shnext="${esc(i.k)}">${shAct(i)}</button>`:''}<button data-fac="${esc(i.k)}">🧾 Reçu de vente</button><button data-chist="${esc(i.k)}">📜 Historique</button><button class="undoB" data-undo="1" aria-label="Annuler la vente">↩ Annuler</button></div></div>`).join('')+(isf.fsel?`<div class="fselBar"><button class="addInv" id="fselGo" ${fsel.size?'':'disabled'}>🧾 Créer le reçu (${fsel.size} vente${fsel.size>1?'s':''})</button></div>`:'');
}
/* ================= Appli essentielle : Prix · Stock · Ventes ================= */
const essDue=()=>SOLD().filter(i=>['sent','recv'].includes(shOf(i))),essOn=()=>STK().filter(i=>i.pub?.v),essPack=()=>SOLD().filter(i=>shOf(i)==='pack').sort((a,b)=>shDue(a)-shDue(b)),essLow=()=>STK().filter(i=>stOf(i)==='vente'&&sleeps(i));
const essUp=()=>STK().filter(i=>i.pub?.v&&!i.gr&&i.vp!=null&&VP(i)!=null&&VP(i)-i.vp>=1&&VP(i)>i.vp*1.15).sort((a,b)=>(VP(b)-b.vp)-(VP(a)-a.vp)),upTo=i=>Math.ceil(VP(i)*2)/2;
const essN=()=>essUp().length+VMS.w.length+essGrp(essPack()).length+vtTodo().length+essLow().length;
// Cartes vendues ensemble : une seule ligne, un seul colis
const essGrp=L=>{const m=new Map();for(const i of L){const k=i.lotv||i.k;m.has(k)?m.get(k).push(i):m.set(k,[i])}return [...m.values()]};
const essNm=g=>g.length>1?`Lot de ${g.reduce((a,i)=>a+i.q,0)} cartes`:esc(g[0].fr||g[0].n)+(g[0].q>1?` <em>× ${g[0].q}</em>`:'');
const essImg=i=>imgTag({id:i.id,no:i.no,sid:i.sid,image:i.img,lang:i.lang});
// Colis à préparer : chaque carte avec son image, son numéro imprimé et sa série, à cocher en l'emballant
let PKT=ls.get('pkt',{});
function pkBox(g){const i=g[0],n=g.reduce((a,x)=>a+x.q,0),vn=+((i.vt||'').match(/^lot(\d+)articles?\|/)||[])[1]||0,ex=Math.max(0,vn-n),ok=g.filter(x=>PKT[x.k]).length;
  return `<div class="pkB" data-k="${esc(i.k)}"><div class="pkH"><span><b>${i.buyer?esc(i.buyer):essNm(g)}</b><i>${n+ex} article${n+ex>1?'s':''} · <strong>${eur(g.reduce((a,x)=>a+(x.sp||0)*x.q,0))}</strong> · avant le ${new Date(shDue(i)).toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'})}</i></span><em class="${ok===g.length?'ok':''}">${ok}/${g.length}</em></div>
  ${g.map(x=>`<label class="pkI${PKT[x.k]?' ok':''}"><input type="checkbox" data-pkt="${esc(x.k)}" ${PKT[x.k]?'checked':''}>${essImg(x)}<span><b>${esc(x.fr||x.n)}${x.q>1?' × '+x.q:''}</b><i>${esc(x.pr||x.no)} · ${esc(x.lang==='ja'?'japonaise '+x.sid:x.sn)} · ${x.gr?esc(grTxt(x)):x.et||'NM'}</i></span></label>`).join('')}
  ${ex?`<div class="pkX">+ ${ex} article${ex>1?'s':''} hors stock (classeur, autre…) : ouvre la vente sur Vinted pour vérifier</div>`:''}
  <div class="pkF"><button data-pkm="${esc(i.k)}">Message à l'acheteur</button><button data-essv="${esc(i.k)}">Détail</button><button class="pri" data-essship="${esc(i.k)}">Expédiée</button></div></div>`}
document.addEventListener('change',e=>{const k=e.target.dataset?.pkt;if(!k)return;if(e.target.checked)PKT[k]=Date.now();else delete PKT[k];for(const x in PKT)if(Date.now()-PKT[x]>30*DAY)delete PKT[x];ls.set('pkt',PKT);const b=e.target.closest('.pkB');e.target.closest('.pkI').classList.toggle('ok',e.target.checked);const n=b.querySelectorAll('[data-pkt]').length,o=b.querySelectorAll('[data-pkt]:checked').length,m=b.querySelector('.pkH em');m.textContent=o+'/'+n;m.classList.toggle('ok',o===n)});
document.addEventListener('click',e=>{const b=e.target.closest('[data-raise]'),i=b&&inv.find(x=>x.k===b.dataset.raise);if(!i)return;e.preventDefault();e.stopPropagation();i.vp=upTo(i);i.u=Date.now();saveInv();invList();essNav();toast(`Nouveau prix : ${eur(i.vp)}. Pense à le changer sur Vinted`)},true);
document.addEventListener('click',async e=>{const b=e.target.closest('[data-pkm]');if(!b)return;const g=essG(b.dataset.pkm),n=g.reduce((a,x)=>a+x.q,0);
  try{await navigator.clipboard.writeText(`Bonjour${g[0].buyer?' '+g[0].buyer:''}, merci pour votre achat ! ${n>1?'Vos cartes sont protégées':'Votre carte est protégée'} (sleeve et protection rigide) et le colis est prêt à partir. Pensez à confirmer la réception quand vous l'aurez. Bonne journée !`);toast('Message copié : colle-le dans la conversation Vinted')}catch(_){toast('Copie impossible')}});
const essSub=i=>`<span class="ilg ${esc(i.lang)}">${LANGS[i.lang]?.code||esc(i.lang)}</span>${esc(i.lang==='ja'?i.sid:i.sn)} · ${esc(i.pr||i.no)}`;
const essDays=t=>{const d=Math.max(0,Math.floor((Date.now()-t)/DAY));return d?`depuis ${d} jour${d>1?'s':''}`:'depuis aujourd\'hui'};
// Barre du bas : bon onglet allumé + nombre de choses à faire sur « Ventes »
function essNav(){if(!ESS)return;let n=0;try{n=essN()}catch(e){return}
  const cur=tab==='inv'&&isf.mode==='sold'?'ventes':tab;document.querySelectorAll('#nav button[data-t]').forEach(b=>b.classList.toggle('on',b.dataset.t===cur));
  const b=$('#navTodo');if(b){b.hidden=!n;b.textContent=n>99?'99+':n;b.setAttribute('aria-label',n+' à faire')}}
function essHome(){
  if(!essReady)return;
  if(padBoot){padMode(false);padBoot=false}
  const S=STK(),nb=S.reduce((a,i)=>a+i.q,0),val=S.reduce((a,i)=>a+(VP(i)||0)*i.q,0),up=vtTodo().length,pk=essGrp(essPack()).length,on=essOn().length,n=essN();
  $('#res').innerHTML=`<div class="essHome"><h1>Combien vaut ta carte ?</h1>
    <p>Tape son numéro (en bas de la carte, ex. ${esc(L().ex[0])}), son nom, ou prends-la en photo.</p>
    <div class="essWays"><button data-essgo="pad">🔢 Numéro</button><button data-essgo="name">🔎 Nom</button><button data-essgo="scan">📷 Photo</button></div>
    ${seenHTML()}
    <div class="essTiles"><button data-hgo="todo"><span>À faire sur Vinted</span><b>${n||'✓'}</b><i>${[pk?`${pk} à expédier`:'',up?`${up} à mettre en ligne`:'',essLow().length?`${essLow().length} à baisser`:''].filter(Boolean).join(' · ')||'Rien à faire'}</i></button>
    <button data-essgo="on"><span>En cours</span><b>${on+essGrp(essDue()).length}</b><i>${on} en ligne${essDue().length?` · ${essGrp(essDue()).length} à encaisser`:''}</i></button>
    <button class="w" data-hgo="inv"><span>Mon stock</span><b>${eur(val)}</b><i>${nb} carte${nb>1?'s':''}, dont ${S.filter(i=>i.gr).length} gradée${S.filter(i=>i.gr).length>1?'s':''}</i></button></div>
    <button class="lnk2" data-cat="">📚 Parcourir les séries ${L().code} ›</button></div>`;essNav()}
document.addEventListener('click',e=>{
  const g=e.target.closest('[data-essgo]');if(g){const w=g.dataset.essgo;if(w==='pad')padMode(true);else if(w==='name')$('#nameBtn').click();else if(w==='scan')$('#scanBtn').click();else if(w==='nopd'){isf.vm='done';setTab('ventes');const i=SOLD().find(x=>x.paid==null);if(i)essSale(i.k)}else{isf.vm='on';setTab('ventes')}return}
  const t=e.target.closest('[data-essm]');if(t){const [k,v]=t.dataset.essm.split(':');isf[k]=v;isel.clear();iselOn=false;invView();return}
  if(e.target.closest('[data-essvt]')){vtSheet();return}
  const a=e.target.closest('[data-essad]');if(a){grAd(a.dataset.essad);return}
  const s=e.target.closest('[data-esssell]');if(s){invEdit(s.dataset.esssell);edSell=true;drawEd();sellCalc();$('#invEd .sellf')?.scrollIntoView({block:'center'});return}
  const r=e.target.closest('[data-essgr]');if(r){const o=byId.get(r.dataset.essgr);if(o){GRF={co:ls.get('grCo','PSA'),n:'',l0:LANG,lang:LANG,o};grForm()}return}
});
function essTabs(){const s=isf.mode==='sold',S=STK(),gr=S.filter(i=>i.gr).reduce((a,i)=>a+i.q,0),nb=S.reduce((a,i)=>a+i.q,0);
  if(!s)$('#iAdd').textContent=isf.gk==='gr'?'＋ Carte gradée':'＋ Ajouter une carte';
  const T=s?[['vm','todo','À faire',essN()],['vm','on','En cours',essOn().length+essGrp(essDue()).length],['vm','done','Vendues',essGrp(SOLD()).length]]:[['gk','all','Toutes',nb],['gk','raw','Simples',nb-gr],['gk','gr','Gradées',gr]];
  $('#iMode').innerHTML=T.map(([k,v,l,n])=>`<button data-essm="${k}:${v}" class="${isf[k]===v?'on':''}">${l} <b>${n}</b></button>`).join('');essNav()}
function essInv(){
  if(isf.mode==='grad'){isf.mode='stock';isf.gk='gr'}if(isf.mode!=='sold')isf.mode='stock';if(isf.mode!=='sold'||isf.vm!=='done')isf.fsel=false;isf.cl='all';
  const s=isf.mode==='sold',list=!s||isf.vm==='done';
  $('#invTitle').textContent=s?'Ventes Vinted':'Stock';document.documentElement.toggleAttribute('data-sales',s);document.documentElement.toggleAttribute('data-nolist',!list);
  $('#iLang').innerHTML=[['all','Toutes'],...Object.entries(LANGS).map(([k,x])=>[k,x.flag+' '+x.code])].map(([k,l])=>`<button data-il="${k}" class="${isf.lang===k?'on':''}">${l}</button>`).join('');
  $('#iLang').hidden=false;$('#iSt').innerHTML=s?'':[['all','Tous'],...Object.entries(STATUS)].map(([k,l])=>`<button data-is="${k}" class="${isf.st===k?'on':''}">${l}</button>`).join('');if(isf.st==='dort')isf.st='all';
  $('#iQ').parentElement.hidden=!list;$('#iFltP').style.display=list?'':'none';$('#iAdd').parentElement.hidden=s;$('#iCl').hidden=true;$('#iSort').hidden=false;
  $('#iSort').innerHTML=(s?[['t','Plus récentes'],['b','Bénéfice ↓'],['n','Nom']]:[['t','Plus récentes'],['v','Valeur ↓'],['n','Nom'],['s','Série']]).map(([k,l])=>`<option value="${k}">${l}</option>`).join('');
  if(![...$('#iSort').options].some(o=>o.value===isf.sort))isf.sort='t';$('#iSort').value=isf.sort;invList()}
// Stock sur téléphone : une ligne par carte, on touche pour ouvrir la fiche
function essStock(it){
  for(const k of [...isel])if(!STK().some(x=>x.k===k))isel.delete(k);
  $('#iList').innerHTML=`<div class="iselTop"><span>${it.length} ligne${it.length>1?'s':''}</span><button class="lnk2" id="iSelT">${iselOn?'Terminer':'Modifier plusieurs cartes'}</button>${iselOn?`<button class="lnk2" data-iselallm="1">Tout sélectionner</button>`:''}</div><div class="essL">${it.slice(0,500).map(i=>{const p=i.gr?saleP(i):VP(i);return `<div class="it essR${isel.has(i.k)?' sel':''}" data-k="${esc(i.k)}">${iselOn?`<button class="fck${isel.has(i.k)?' on':''}" aria-label="Choisir">✓</button>`:''}<button class="lnk" data-edit="1">${essImg(i)}
    <span class="b"><b class="nm">${esc(i.fr||i.n)}${i.q>1?` <em>× ${i.q}</em>`:''}</b><span class="st">${essSub(i)}</span><span class="ichips">${i.gr?`<span class="ic gr">${esc(grTxt(i))}</span>`:i.et?`<span class="ic">${esc(i.et)}</span>`:'<span class="ic phMiss">état à choisir</span>'}${i.pub?.v?pubTag(i):stOf(i)==='garde'?'<span class="ic">⭐ Je garde</span>':''}</span></span>
    ${iselOn||stOf(i)==='garde'?`<span class="p"><b>${p?eur(p):'—'}</b>${mvTag(i)||''}</span></button>`:`</button>${vpBtn(i)}`}</div>`}).join('')}</div>`+(it.length>500?`<div class="small">${it.length-500} autres : affine la recherche.</div>`:'')+iselBar()}
// Prix de vente modifiable d'un toucher, depuis la liste du stock et l'onglet Ventes
const vpBtn=i=>{const s=saleP(i),c=i.gr?null:VP(i);return `<button class="vpB" data-vpe="${esc(i.k)}" aria-label="Changer le prix de vente de ${esc(i.fr||i.n)}"><b>${s!=null?eur(s):'Prix ?'}</b><i>${i.vp==null&&s!=null?'auto · ':''}${c!=null?'cote '+eur(c):'à vendre'}</i>${mvTag(i)||''}<em>Modifier</em></button>`};
function vpSheet(k){const i=inv.find(x=>x.k===k&&x.st!=='vendu');if(!i)return;const c=VP(i),a=i.gr?null:autoP(i);
  gSheet(`<h2>Prix de vente</h2><div class="vtH">${essImg(i)}<div><b>${esc(i.lang==='ja'?jaName(i):i.fr||i.n)}</b><span>${esc(i.pr||i.no)}${i.gr?' · '+esc(grTxt(i)):i.et?' · '+esc(i.et):''} · ${c!=null?'cote '+eur(c):'cote inconnue'}${i.paid!=null?' · payé '+eur(i.paid):''}</span></div></div>
  <label class="edl" for="vpI">Ton prix${i.q>1?' (pour 1 carte)':''}</label><div class="vpR"><div class="eu"><input id="vpI" inputmode="decimal" enterkeyhint="done" autocomplete="off" placeholder="${a!=null?'auto '+ieNum(a):'ex. 5'}" value="${ieNum(i.vp)}"><span>€</span></div><button class="addInv" id="vpOk" data-k="${esc(k)}">Enregistrer</button></div>
  <div class="small" id="vpN"></div>${i.vp!=null&&a!=null?`<button class="sec" id="vpAuto" data-k="${esc(k)}" style="width:100%">Revenir au prix automatique · ${eur(a)}</button>`:''}<button class="close" data-gclose="1">Fermer</button>`);vpNote(i);const f=$('#vpI');f.focus();f.select()}
function vpNote(i){const v=parseEur($('#vpI').value),n=$('#vpN');n.innerHTML=v>0&&i.paid!=null?(v>=i.paid?`Bénéfice : <b class="okc">${eur(v-i.paid)}</b>`:`<b class="koc">Tu perds ${eur(i.paid-v)}</b> par rapport à ton prix d'achat.`):''}
function vpSet(k,v){const i=inv.find(x=>x.k===k&&x.st!=='vendu');if(!i)return;const old=saleP(i);i.vp=v;if(i.gr&&i.gr.v==null&&v!=null)i.gr.v=v;i.u=Date.now();saveInv();$('#gIn [data-gclose]')?.click();invList();essNav();const s=saleP(i);toast(`Prix de vente : ${s!=null?eur(s):'à choisir'}${i.pub?.v&&s!==old?'. Change-le aussi sur Vinted':''}`)}
const vpGo=k=>{const v=parseEur($('#vpI').value);if(!(v>0)){$('#vpI').focus();toast('Tape un prix, par exemple 4,50');return}vpSet(k,v)};
document.addEventListener('click',e=>{const b=e.target.closest('[data-vpe]');if(!b)return;e.preventDefault();e.stopPropagation();vpSheet(b.dataset.vpe)},true);
document.addEventListener('click',e=>{const o=e.target.closest('#vpOk'),a=e.target.closest('#vpAuto');if(o)vpGo(o.dataset.k);else if(a)vpSet(a.dataset.k,null)});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='vpI'){e.preventDefault();vpGo($('#vpOk').dataset.k)}});
document.addEventListener('input',e=>{if(e.target.id==='vpI'){const i=inv.find(x=>x.k===$('#vpOk').dataset.k);if(i)vpNote(i)}});
function essRow(x,sub,btns){const g=[].concat(x),i=g[0],L=g.length>1;return `<div class="it essR essS" data-k="${esc(i.k)}"><button class="lnk" data-edit="1">${essImg(i)}<span class="b"><b class="nm">${essNm(g)}</b><span class="st">${L?g.map(y=>esc(y.fr||y.n)).join(', '):`${i.gr?`<b>${esc(grTxt(i))}</b> · `:''}${esc(i.pr||i.no)}`}</span><span class="st">${sub}</span></span></button><span class="essB">${btns}</span></div>`}
// Réponses toutes prêtes aux questions des acheteurs : un toucher copie le texte, à coller dans la messagerie Vinted (modifiables, gardées sur l'appareil)
const REP0=[['Vous avez d\'autres cartes ?','Bonjour, toutes les cartes actuellement en vente sont affichées sur mon profil. Si plusieurs vous intéressent, je fais une réduction sur les lots !'],
  ['Toujours disponible ?','Bonjour, oui, elle est toujours disponible !'],
  ['Vous pouvez baisser le prix ?','Bonjour, à l\'unité le prix est déjà au plus juste. En revanche, je fais une réduction si vous prenez plusieurs cartes.'],
  ['Quel est l\'état ?','Bonjour, l\'état est indiqué dans la description, et la 2e photo montre les 4 coins en gros plan.'],
  ['Envoi : quand et comment ?','Bonjour, j\'expédie souvent sous 48 h. La carte part sous sleeve et toploader, dans une enveloppe rigide.'],
  ['Merci pour l\'achat','Bonjour, merci pour votre achat ! Je prépare votre colis avec soin et je l\'expédie très vite.']];
const reps=()=>{const R=ls.get('reps',null);return Array.isArray(R)&&R.length?R:REP0};
function repSheet(ed){gSheet(`<h2>Réponses aux acheteurs</h2><div class="small">${ed?'Change les textes, puis enregistre.':'Touche une réponse pour la copier, puis colle-la dans la messagerie Vinted.'}</div>
  <div class="repL">${reps().map(([q,t],n)=>ed?`<div class="repE"><input data-rq="${n}" value="${esc(q)}" aria-label="Question"><textarea data-rt="${n}" rows="3" aria-label="Réponse">${esc(t)}</textarea></div>`:`<button data-rep="${n}"><b>${esc(q)}</b><span>${esc(t)}</span></button>`).join('')}${ed?`<div class="repE"><input data-rq="new" placeholder="Nouvelle question" aria-label="Nouvelle question"><textarea data-rt="new" rows="3" placeholder="Ta réponse" aria-label="Nouvelle réponse"></textarea></div>`:''}</div>
  ${ed?'<button class="addInv" id="repOk">Enregistrer</button><div class="small">Vide une réponse pour la supprimer.</div>':'<button class="sec" id="repEd" style="width:100%">Modifier les réponses</button>'}<button class="close" data-gclose="1">Fermer</button>`)}
document.addEventListener('click',async e=>{const T=q=>e.target.closest(q);let b;
  if(T('[data-reps]')){repSheet();return}if(T('#repEd')){repSheet(1);return}
  if(T('#repOk')){const L=[...document.querySelectorAll('[data-rt]')].map(t=>[(document.querySelector(`[data-rq="${t.dataset.rt}"]`).value.trim()||t.value.trim().slice(0,40)),t.value.trim()]).filter(x=>x[1]);if(L.length)ls.set('reps',L);else ls.set('reps',null);repSheet();toast('Réponses enregistrées');return}
  if(b=T('[data-rep]')){try{await navigator.clipboard.writeText(reps()[+b.dataset.rep][1]);document.querySelectorAll('[data-rep]').forEach(x=>x.classList.toggle('on',x===b));toast('Réponse copiée : colle-la dans Vinted')}catch(_){toast('Copie impossible')}}});
function essSales(){
  const sec=(t,n,sub,body)=>n?`<section class="essSec"><h2>${t} <b>${n}</b></h2>${sub?`<p>${sub}</p>`:''}<div class="essL">${body}</div></section>`:'';
  const rp='<div class="essTwo" style="margin:0 0 10px"><button class="gradeBtn" data-vsales="1">Mes ventes Vinted</button><button class="gradeBtn" data-lots="1">Idées de lots</button></div><button class="sec" data-reps="1" style="width:100%;margin:0 0 18px">Réponses aux acheteurs</button>';
  const pk=essGrp(essPack()),up=vtTodo(),low=essLow(),on=essOn().sort((a,b)=>a.pub.v-b.pub.v),due=essDue(),dg=essGrp(due),N=8;
  $('#iTot').innerHTML='';
  if(isf.vm==='todo'){$('#iList').innerHTML=
    vmWait()+wkBar()+gdBar()+sec('À expédier',pk.length,pk.length?'Coche chaque carte en la mettant dans le colis.':'',pk.map(pkBox).join(''))
    +sec('À mettre en ligne',up.length,'Titre, description et prix sont déjà prêts.',`<button class="addInv" data-essvt="1">Préparer ${up.length>1?`les ${up.length} annonces`:'l\'annonce'}</button><button class="sec essPhG" data-phgal="">${phLeft()?`Ajouter mes photos · ${phLeft()} carte${phLeft()>1?'s':''} sans photo`:'Refaire les photos de ma pile'}</button>${/iPhone|iPad|Android/.test(navigator.userAgent)?'':'<div class="small" style="margin:0 12px 8px">Tu peux en ajouter des centaines d\'un coup, ou les glisser ici depuis Photos.</div>'}`+up.slice(0,N).map(i=>essRow(i,saleP(i)!=null?`<strong>${eur(saleP(i))}</strong>`:'prix à mettre',`<button data-essad="${esc(i.k)}">Annonce</button>`)).join('')+(up.length>N?`<div class="small">et ${up.length-N} autre${up.length-N>1?'s':''} carte${up.length-N>1?'s':''}</div>`:''))
    +sec('Prix trop bas',essUp().length,'La cote a dépassé ton prix. Change-le aussi sur Vinted.',essUp().map(i=>essRow(i,`Affichée <strong>${eur(i.vp)}</strong> · cote ${eur(VP(i))}`,`<button data-raise="${esc(i.k)}">${eur(upTo(i))}</button>`)).join(''))
    +sec('Prix à baisser',low.length,'En vente depuis 60 jours ou plus. Pense à changer aussi le prix sur Vinted.',low.map(i=>essRow(i,`<strong>${eur(askP(i))}</strong> · ${ageD(i)} jours`,`<button data-lower="${esc(i.k)}">− ${dropPct(i)} %</button>`)).join(''))
    ||'<div class="msg"><b>Tout est à jour</b><br>Rien à expédier ni à mettre en ligne.</div>'}
  else $('#iList').innerHTML=rp+(STK().some(i=>stOf(i)!=='garde')?'<button class="addInv" data-esslot="sell" style="margin:0 0 18px">Vendre plusieurs cartes en lot</button>':'')+(
    sec('En ligne',on.length,`Total demandé : <strong>${eur(on.reduce((a,i)=>a+(saleP(i)||0)*i.q,0))}</strong>`,on.map(i=>essRow(i,`${saleP(i)!=null?`<strong>${eur(saleP(i))}</strong> · `:''}${essDays(i.pub.v)}`,`<button class="pri" data-esssell="${esc(i.k)}">Vendue</button><button data-vpe="${esc(i.k)}">Prix</button><button class="q" data-unpub="${esc(i.k)}">Retirer</button>`)).join(''))
    +sec('Argent à recevoir',dg.length,`Total : <strong>${eur(due.reduce((a,i)=>a+netDue(i),0))}</strong>`,dg.map(g=>[g,g[0]]).map(([g,i])=>essRow(g,`<strong>${eur(g.reduce((a,x)=>a+netDue(x),0))}</strong> · ${shOf(i)==='recv'?'reçue':'expédiée'}${i.buyer?' · '+esc(i.buyer):''}`,`<button class="pri" data-essship="${esc(i.k)}">${shOf(i)==='sent'?'Reçue':'Payée'}</button>`)).join(''))
    ||'<div class="msg"><b>Aucune vente en cours</b><br>Mets une carte en ligne depuis « À faire ».</div>')}
/* ---------- Lots : un prix total, réparti entre les cartes selon leur cote ---------- */
// rend la part de chaque carte (en euros, somme exacte au centime) ; carte sans cote = cote moyenne du lot
function essSplit(total,L){const v=L.map(x=>(x.i.gr?saleP(x.i):VP(x.i))||0),known=v.filter(x=>x>0),avg=known.length?known.reduce((a,b)=>a+b,0)/known.length:1,w=L.map((x,n)=>(v[n]||avg)*x.q),tw=w.reduce((a,b)=>a+b,0),C=Math.round(total*100);
  let acc=0,done=0;return L.map((x,n)=>{acc+=w[n];const up=n===L.length-1?C:Math.round(C*acc/tw),c=up-done;done=up;return c/100})}
let BL=ls.get('achLot',[]); // lot d'achat en cours : [{k,q}] ajoutées, prix total pas encore donné
const blSave=()=>ls.set('achLot',BL),blOk=()=>BL.map(x=>({i:inv.find(i=>i.k===x.k&&i.st!=='vendu'),q:x.q})).filter(x=>x.i).map(x=>({i:x.i,q:Math.min(x.q,x.i.q)}));
function blAdd(k,q){const e=BL.find(x=>x.k===k);if(e)e.q+=q;else BL.push({k,q});blSave()}
// q exemplaires achetés à u euros pièce : moyenne avec ceux déjà payés sur la même ligne
function essPaid(i,q,u){const o=i.q-q;i.paid=Math.round((o>0&&i.paid!=null?(i.paid*o+u*q)/i.q:u)*1e4)/1e4;i.u=Date.now()}
// Prix d'achat estimé = part d'un total de lot. « pe » garde la valeur calculée : dès que tu tapes un prix, paid ≠ pe et ton prix fait foi.
const pdEst=i=>i.paid!=null&&i.pe!=null&&Math.abs(i.pe-i.paid)<1e-6,pdFix=x=>x.i.paid!=null&&!pdEst(x.i)&&x.q===x.i.q&&!BL.some(b=>b.k===x.i.k);
// total payé pour un lot : les prix tapés à la main ne bougent pas, seul le reste est réparti
function elBuy(L,p){const F=L.filter(pdFix),O=F.length<L.length?L.filter(x=>!pdFix(x)):L,fx=O===L?0:Math.round(F.reduce((a,x)=>a+x.i.paid*x.q,0)*100)/100;return {O,fx,n:O===L?0:F.length,rest:p==null?null:Math.round((p-fx)*100)/100}}
const essNoPd=()=>STK().filter(i=>i.paid==null);
function essBuyBar(){const n=blOk().reduce((a,x)=>a+x.q,0),m=essNoPd().length;
  const w=cmoWait();return `<button class="essBar${w.length?' on':''}" data-cmo="1"><span><b>${w.length?`${w.length} commande${w.length>1?'s':''} en route · ${w.reduce((a,o)=>a+o.ln.reduce((x,l)=>x+l.q,0),0)} cartes`:'Commande Cardmarket'}</b><i>${w.length?'Touche ici quand elle arrive':'Prix trop chers repérés, puis ajout au stock'}</i></span><em>${w.length?'Ouvrir':'Coller'}</em></button>`+pdBar()+(n?`<button class="essBar on" data-esslot="buy"><span><b>Lot d'achat en cours : ${n} carte${n>1?'s':''}</b><i>Touche ici quand toutes les cartes sont ajoutées</i></span><em>Mettre le prix</em></button>`
  :m?`<button class="essBar" data-esslot="buy"><span><b>${m} carte${m>1?'s':''} sans prix d'achat</b><i>Seule ou en lot, pour un bénéfice juste</i></span><em>Compléter</em></button>`:'')}
// Demandé à chaque ajout au stock
function essAsk(k,q){const i=inv.find(x=>x.k===k);if(!i)return;
  if(BL.length){blAdd(k,q);const n=blOk().reduce((a,x)=>a+x.q,0);toast(`Ajoutée au lot d'achat (${n} cartes)`);return}
  gSheet(`<h2>Ajoutée. Combien l'as-tu payée ?</h2><div class="vtH">${essImg(i)}<div><b>${esc(i.fr||i.n)}</b><span>${esc(i.pr||i.no)}${VP(i)?` · cote ${eur(VP(i))}`:''}</span></div></div>
  <label class="edl">Prix d'achat${q<i.q?' de cet exemplaire':''}<div class="eu"><input id="eaP" inputmode="decimal" autocomplete="off" enterkeyhint="done" placeholder="0,00"><span>€</span></div></label>
  <button class="addInv" id="eaOk" data-k="${esc(k)}" data-q="${q}">Valider</button>
  <button class="sec essW" id="eaLot" data-k="${esc(k)}" data-q="${q}">Elle vient d'un lot<i>Ajoute les autres cartes, puis donne le prix total</i></button>
  <button class="close" data-gclose="1">Plus tard</button>`);setTimeout(()=>$('#eaP')?.focus(),60)}
let LOT=null; // fenêtre de lot : {m:'buy'|'sell', sel:Map(k→q), q}
function essLot(m){const sel=new Map();if(m==='buy')blOk().forEach(x=>sel.set(x.i.k,x.q));LOT={m,sel,q:''};
  const S=m==='sell';gSheet(`<h2>${S?'Vendre un lot':'Prix d\'achat d\'un lot'}</h2><div class="small">${S?'Coche les cartes vendues ensemble, puis tape ce que l\'acheteur a payé.':'Coche les cartes achetées ensemble, puis tape le prix total payé.'}</div>
  <input id="elQ" class="grQ" placeholder="Chercher : nom, numéro, série" autocomplete="off"><div class="asL essPick" id="elL"></div>
  <div class="essFoot"><div class="edg2"><label>${S?'Prix payé par l\'acheteur':'Prix payé pour le lot'}<div class="eu"><input id="elP" inputmode="decimal" autocomplete="off" placeholder="0,00"><span>€</span></div></label>${S?'<label>Acheteur (facultatif)<input id="elB" autocomplete="off"></label>':''}</div>
  <div class="small" id="elS"></div><button class="addInv" id="elOk"></button><button class="close" data-gclose="1">Annuler</button></div>`);elDraw()}
function elDraw(){const S=LOT.m==='sell',q=fold(LOT.q.trim());
  const L=STK().filter(i=>(!S||stOf(i)!=='garde')&&(!q||fold([i.n,i.fr,i.sn,i.pr,i.gr?grTxt(i):''].join(' ')).includes(q))).sort((a,b)=>LOT.sel.has(b.k)-LOT.sel.has(a.k)||(S?!!b.pub?.v-!!a.pub?.v:(a.paid!=null)-(b.paid!=null))||b.t-a.t);
  $('#elL').innerHTML=L.slice(0,800).map(i=>`<div class="asR"><label><input type="checkbox" data-elk="${esc(i.k)}" ${LOT.sel.has(i.k)?'checked':''}>${essImg(i)}<span><b>${esc(i.fr||i.n)}</b><i>${esc(i.pr||i.no)}${i.gr?' · '+esc(grTxt(i)):''} · ${S?(i.pub?.v?'en ligne ':'')+(saleP(i)!=null?eur(saleP(i)):'prix ?'):i.paid!=null?'payé '+eur(i.paid):'sans prix d\'achat'}</i></span></label>${i.q>1?`<select data-elq="${esc(i.k)}" aria-label="Nombre d'exemplaires">${Array.from({length:i.q},(_,n)=>`<option ${(LOT.sel.get(i.k)||(S?1:i.q))===n+1?'selected':''}>${n+1}</option>`).join('')}</select>`:''}</div>`).join('')||'<div class="msg">Aucune carte.</div>';elSum()}
const elItems=()=>[...LOT.sel].map(([k,q])=>({i:STK().find(x=>x.k===k),q})).filter(x=>x.i);
function elSum(){const S=LOT.m==='sell',L=elItems(),n=L.reduce((a,x)=>a+x.q,0),p=parseEur($('#elP').value);
  const cost=L.every(x=>x.i.paid!=null)?L.reduce((a,x)=>a+x.i.paid*x.q,0):null,ask=L.reduce((a,x)=>a+(saleP(x.i)||0)*x.q,0),noP=L.filter(x=>x.i.paid==null).length;
  $('#elOk').disabled=!n||p==null||p<0;$('#elOk').textContent=!n?'Coche les cartes du lot':p==null||p<0?'Tape le prix total':S?`Valider la vente · ${n} carte${n>1?'s':''} · ${eur(p)}`:`Enregistrer · ${n} carte${n>1?'s':''} · ${eur(p)}`;
  $('#elS').innerHTML=!n?'':S?`Prix affichés : ${eur(ask)}${p!=null&&cost!=null?` · bénéfice <b class="${p>=cost?'okc':'koc'}">${eur(p-cost)}</b>`:noP?` · ${noP} carte${noP>1?'s':''} sans prix d'achat`:''}`:(B=>B.n?`${B.n} prix tapé${B.n>1?'s':''} à la main gardé${B.n>1?'s':''} (${eur(B.fx)}). ${p==null?'':B.rest<0?'<b class="koc">Le total est plus petit que ces prix.</b>':`Les ${eur(B.rest)} restants sont répartis sur les autres.`}`:p!=null?`Environ ${eur(p/n)} par carte, réparti selon leur cote.`:'')(elBuy(L,p));if(!S&&n&&p!=null&&elBuy(L,p).rest<0)$('#elOk').disabled=true;
  const al=S?0:L.filter(x=>pdEst(x.i)).length;if(al&&al<L.length)$('#elS').insertAdjacentHTML('beforeend',`<br><b class="koc">${al} carte${al>1?'s ont':' a'} déjà un prix venant d'un autre lot : décoche-${al>1?'les':'la'}, sinon ${al>1?'elles seront comptées':'elle sera comptée'} dans les deux.</b>`)}
function elSave(){const L=elItems(),p=parseEur($('#elP').value);if(!L.length||p==null||p<0)return;const part=essSplit(p,L),n=L.reduce((a,x)=>a+x.q,0);
  if(LOT.m==='buy'){const B=elBuy(L,p);if(B.rest<0)return;const pt=essSplit(B.rest,B.O);B.O.forEach((x,j)=>{essPaid(x.i,x.q,pt[j]/x.q);if(B.O.length>1)x.i.pe=x.i.paid});const ks=new Set(L.map(x=>x.i.k));BL=BL.filter(x=>!ks.has(x.k));blSave();toast(`✓ ${eur(p)} répartis sur ${n} carte${n>1?'s':''}`)}
  else{const now=Date.now(),id='L'+now,by=($('#elB').value||'').trim();L.forEach((x,j)=>{const i=x.i,{k,st,vp,...rest}=i;
      inv.unshift({...rest,k:'v|'+now+'|'+i.k,from:i.k,st:'vendu',sh:'pack',sht:{pack:now},q:x.q,sp:Math.round(part[j]/x.q*1e4)/1e4,fee:0,ask:saleP(i)??null,plat:'Vinted',buyer:by,...(L.length>1||LOT.vt?{lotv:id}:{}),...(LOT.vt?{vt:LOT.vt,sh:LOT.sh,sht:{[LOT.sh]:now}}:{}),d:now,t:now,u:now,...(LOT.o||{})});
      if(x.q>=i.q)delItem(i);else{i.q-=x.q;i.u=now}});
    if(LOT.lid){const l=LOTS.find(x=>x.id===LOT.lid);if(l){l.st='sold';l.u=now;lotSave()}}
    if(LOT.vm){VMS.done[LOT.vm]=now;VMS.w=VMS.w.filter(x=>x.id!==LOT.vm);vmSave()}
    toast(`💶 Lot vendu : ${eur(p)}`);isf.vm='todo'}
  saveInv();gClose();LOT=null;if(tab==='inv')invView()}
/* ---------- Commandes Cardmarket : coller un panier ou une commande → prix comparés à la cote, frais répartis, puis ajout au stock ---------- */
let CMO=ls.get('cmo',[]),CMX=null; // CMO = commandes gardées {id,who,t,u,fee,ln,st:'wait'|'got'|'del'} (synchronisées) ; CMX = fenêtre ouverte
const cmoSave=()=>{ls.set('cmo',CMO);syncSoon()},cmoWait=()=>CMO.filter(o=>o.st==='wait');
function cmoMerge(R){const m=new Map();for(const o of [...(Array.isArray(R)?R:[]),...CMO]){const x=m.get(o.id);if(!x||(x.u||0)<(o.u||0)||(x.st==='wait'&&o.st==='got'))m.set(o.id,o)}CMO=[...m.values()].sort((a,b)=>b.t-a.t).slice(0,120);ls.set('cmo',CMO)}
const cmNum=s=>parseEur(String(s).replace(/\.(?=\d{3}\b)/g,''));
// Texte copié depuis Cardmarket (tout sélectionner, copier) : une carte = « Nom (CODE numéro) » suivi de son état puis de son prix
function cmParse(txt){const T=String(txt||'').replace(/[\u00a0\u202f]/g,' '),re=/(?:(\d{1,3})\s*x\s+)?([^\n\t(]{2,60}?(?:\([^)\n]{1,40}\)[^\n\t(]*?)?)\s*\(([A-Za-z0-9.&-]{2,8}) ([A-Za-z0-9\/.-]{1,10})\)/g,M=[...T.matchAll(re)],ln=[];
  M.forEach((m,n)=>{const c=T.slice(m.index+m[0].length,n<M.length-1?M[n+1].index:undefined),p=c.match(/(\d[\d .]*,\d\d)\s*€/);if(!p)return;const h=c.slice(0,p.index),et=(h.match(/(?:^|\s)(MT|NM|EX|GD|LP|PL|PO)(?=\s|$)/)||[])[1];if(!et)return;
    ln.push({q:+(m[1]||1),nm:m[2].trim(),ab:m[3],no:m[4],et:et==='MT'?'NM':et,p:cmNum(p[1])})});
  const at=M.length?T.slice(M[0].index):T,sum=ln.reduce((a,l)=>a+l.p*l.q,0),g=(s,r)=>{const m=s.match(r);return m?cmNum(m[1]):null};
  // frais = port + service, sinon total moins cartes
  const port=g(T,/Frais de port\s*:?\s*(\d[\d .]*,\d\d)\s*€/),tru=g(T,/Trustee Service\s*:?\s*(\d[\d .]*,\d\d)\s*€/),tot=g(T,/(?:^|\n)\s*Total\s*:?\s*(\d[\d .]*,\d\d)\s*€/);
  const fee=port!=null?port+(tru||0):tot!=null&&tot>=sum?tot-sum:0,id=(T.match(/(?:Achat|Commande)\s*#\s*(\d{6,})/)||[])[1]||null;
  const who=id?(T.match(new RegExp('#\\s*'+id+'\\s*\\n+\\s*([^\\s#:]{2,40})\\s*\\n'))||[])[1]||'':'';
  return {ln,fee:Math.round(fee*100)/100,id,who}}
// déjà commandée et pas encore reçue ? (toutes les commandes en route, sauf celle qu'on regarde)
const cmWait=(ab,no,id)=>cmoWait().filter(o=>o.id!==id).reduce((a,o)=>a+o.ln.filter(l=>fold2(l.ab)===fold2(ab)&&cmN(l.no)===cmN(no)).reduce((x,l)=>x+l.q,0),0);
const cmN=s=>String(s).toUpperCase().split('/')[0].replace(/(^|\D)0+(?=\d)/g,'$1');
function cmFind(l){const n=cmN(l.no),ab=fold2(l.ab),w=fold2(l.nm),near=o=>{const a=fold2(o.n),b=o.fr?fold2(o.fr):'';return a===w||(b&&b===w)?2:a&&(w.includes(a)||a.includes(w))||fold(l.nm).split(/[^a-z0-9]+/).some(x=>x.length>3&&(a.includes(x)||b.includes(x)))?1:0};
  const C=DB.cards.map(c=>byId.get(c[0])).filter(o=>o&&(cmN(o.no)===n||cmN(o.no)===cmN(l.ab+l.no))),S=C.filter(o=>fold2(setOf(o.sid).ab||'')===ab||fold2(o.sid)===ab);
  const P=S.length?S:C.filter(o=>near(o)===2);if(!P.length)return null;P.sort((a,b)=>near(b)-near(a));
  if(!S.length&&P.length>1)return null;return {o:P[0],sure:near(P[0])>0}}
async function cmLine(l){const f=cmFind(l);if(!f)return {...l,x:null};
  try{const r=await fetchCard(f.o.id),had=CS.get(f.o.id),st=makeState(r.d),x=invFromState(st);if(had)CS.set(f.o.id,had);x.et=l.et;x.paid=null;return {...l,x,sure:f.sure}}catch(e){return {...l,x:null}}}
const cmSum=()=>CMX.ln.reduce((a,l)=>a+l.p*l.q,0);
// coût réel d'un exemplaire : son prix + sa part des frais, au prorata du prix
function cmCost(l){const s=cmSum();return Math.round((l.p+(s>0?CMX.fee*l.p/s:CMX.fee/CMX.ln.reduce((a,x)=>a+x.q,0)))*1e4)/1e4}
function cmVer(l){const v=l.x?VP(l.x):null,c=cmCost(l);if(v==null)return {k:'na',v,c};const s=cmSum(),r=s>0?1+CMX.fee/s:1,even=Math.floor(v/r*100)/100;return {v,c,d:Math.round((v-c)*100)/100+0,even,k:Math.round((v-c)*100)<0?'ko':c<=bid(v)+.004?'ok':'mid'}}
function cmSheet(){CMX=CMX||{ln:null,l0:LANG,fee:0};const W=cmoWait();
  gSheet(`<h2>Commande Cardmarket</h2>${W.length?`<h3>En route</h3><div class="cmW">${W.map(o=>`<div><span><b>${esc(o.who||'Commande')}</b><i>${o.ln.reduce((a,l)=>a+l.q,0)} cartes · ${eur(o.ln.reduce((a,l)=>a+l.p*l.q,0)+o.fee)}</i></span><button class="pri" data-cmgot="${esc(o.id)}">Reçue</button><button data-cmsee="${esc(o.id)}">Voir</button></div>`).join('')}</div>`:''}
  <div class="small">Avant de payer ou à la réception : sur la page du panier ou de la commande, sélectionne tout (⌘A), copie (⌘C), puis colle ici. Chaque prix est comparé à la cote du jour, frais compris.</div>
  <div class="chips cmLg">${Object.entries(LANGS).map(([k,x])=>`<button data-cmlg="${k}" class="${k===LANG?'on':''}">${x.flag} Cartes ${x.code}</button>`).join('')}</div>
  <textarea id="cmT" rows="4" placeholder="Colle ici le texte de la page Cardmarket"></textarea><div id="cmR"></div><button class="close" data-gclose="1">Fermer</button>`)}
async function cmRead(txt){const P=cmParse(txt),R=$('#cmR');if(!P.ln.length){if(R)R.innerHTML=String(txt).trim().length>20?'<div class="msg">Aucune carte trouvée dans ce texte. Copie bien toute la page, avec les prix.</div>':'';CMX.ln=null;return}
  const my=CMX.run=(CMX.run||0)+1;R.innerHTML=`<div class="msg"><span class="spin"></span> ${P.ln.length} cartes : recherche des cotes…</div>`;await loadDB();
  const out=[];for(let n=0;n<P.ln.length;n+=6){out.push(...await Promise.all(P.ln.slice(n,n+6).map(cmLine)));if(!CMX||CMX.run!==my)return}
  Object.assign(CMX,{ln:out,fee:P.fee,id:P.id,who:P.who});cmDraw()}
function cmDraw(){const R=$('#cmR');if(!R||!CMX?.ln)return;const L=CMX.ln,V=L.map(cmVer),n=L.reduce((a,l)=>a+l.q,0),s=cmSum(),ko=V.map((v,j)=>({v,l:L[j]})).filter(z=>z.v.k==='ko'),over=ko.reduce((a,z)=>a-z.v.d*z.l.q,0),kn=V.map((v,j)=>({v,l:L[j]})).filter(z=>z.v.v!=null),val=kn.reduce((a,z)=>a+z.v.v*z.l.q,0),cost=kn.reduce((a,z)=>a+z.v.c*z.l.q,0),na=L.filter(l=>!l.x).length,was=CMX.id&&CMO.find(o=>o.id===CMX.id&&o.st!=='del');
  R.innerHTML=`<div class="cmS ${ko.length?'ko':'ok'}"><b>${ko.length?`${ko.length} carte${ko.length>1?'s':''} trop chère${ko.length>1?'s':''} : ${eur(over)} au-dessus de la cote`:'Aucune carte au-dessus de sa cote'}</b><span>${n} carte${n>1?'s':''} · ${eur(s+CMX.fee)} frais compris · cote ${eur(val)} · marge <b>${val>=cost?'+':''}${eur(val-cost)}</b></span></div>
  <label class="edl">Frais de port et de service<div class="eu"><input id="cmF" inputmode="decimal" autocomplete="off" value="${ieNum(CMX.fee)}"><span>€</span></div></label>
  <div class="cmL">${L.map((l,j)=>({l,v:V[j]})).sort((a,b)=>(a.v.d??1e6)-(b.v.d??1e6)).map(({l,v})=>`<div class="cmI ${v.k}">${l.x?essImg(l.x):'<span class="noimg"></span>'}<div><b>${esc(l.x?(l.x.fr||l.x.n):l.nm)}${l.q>1?' × '+l.q:''}</b><i>${esc(l.x?l.x.pr:l.ab+' '+l.no)} · ${l.et}${l.x&&!l.sure?' · nom différent, vérifie':''}</i><i>${eur(l.p)}${CMX.fee?` + frais = ${eur(v.c)}`:''} · cote ${v.v!=null?eur(v.v):'inconnue'}</i>${(d=>d?`<i class="cmD">${d}</i>`:'')([(n=>n?`déjà ${n} en stock`:'')(l.x?STK().filter(i=>i.id===l.x.id&&i.lang===l.x.lang).reduce((a,i)=>a+i.q,0):0),(n=>n?`${n} en route`:'')(cmWait(l.ab,l.no,CMX.id))].filter(Boolean).join(' · '))}${v.k==='ko'?`<em>Trop cher de ${eur(-v.d)}. Ne dépasse pas ${eur(v.even)}.</em>`:v.k==='mid'?`<em>${v.d>0?`Marge faible : +${eur(v.d)}`:'Payée au prix de sa cote : aucune marge'}</em>`:v.k==='ok'?`<em>Bonne affaire : +${eur(v.d)}</em>`:`<em>${l.x?'Pas de cote':'Carte non reconnue : à ajouter à la main'}</em>`}</div></div>`).join('')}</div>
  ${na?`<div class="small">${na} carte${na>1?'s':''} non reconnue${na>1?'s':''} ne ser${na>1?'ont':'a'} pas ajoutée${na>1?'s':''} au stock.</div>`:''}
  ${was?.st==='got'?`<div class="small"><b>Commande déjà ajoutée au stock</b> le ${new Date(was.u).toLocaleDateString('fr-FR')}.</div>`:`<button class="addInv" id="cmAdd"${na===L.length?' disabled':''}>Je l'ai reçue : ajouter au stock</button><button class="sec" id="cmKeep" style="width:100%">${was?'Mettre à jour (en route)':'Commandée : garder en route'}</button>`}
  ${was?.st==='wait'?`<button class="lnk2" id="cmDel">Oublier cette commande</button>`:''}`}
const cmOrd=st=>({id:CMX.id||'c'+Date.now(),who:CMX.who||'',t:CMO.find(o=>o.id===CMX.id)?.t||Date.now(),u:Date.now(),fee:CMX.fee,lang:LANG,ln:CMX.ln.map(({q,nm,ab,no,et,p})=>({q,nm,ab,no,et,p})),st});
function cmPut(st){const o=cmOrd(st);CMO=[o,...CMO.filter(x=>x.id!==o.id)];cmoSave();return o}
function cmAdd(){const D=new Date().toLocaleDateString('fr-FR'),src='Cardmarket'+(CMX.who?' · '+CMX.who:'');let n=0;
  for(const l of CMX.ln){if(!l.x)continue;const c=cmCost(l),k=invKey(l.x.id,l.x.lang,l.x.lab),e=inv.find(i=>i.k.split('#p')[0]===k&&i.st!=='vendu'&&!i.gr&&(i.et||'NM')===l.et);n+=l.q;
    if(e&&!e.pub?.v&&!hasPh(e)){e.q+=l.q;essPaid(e,l.q,c);continue}
    // autre état, ou exemplaire déjà photographié / en ligne : sa propre ligne, donc sa propre photo et sa propre annonce
    const kk=inv.some(i=>i.k===k)?k+'#p'+Date.now().toString(36)+n:k;inv.unshift({...l.x,k:kk,q:l.q,paid:c,src,bd:D,t:Date.now(),u:Date.now()});delete invDel[kk]}
  cmPut('got');saveInv();toast(`${n} carte${n>1?'s':''} ajoutée${n>1?'s':''} au stock, frais compris`);gClose();if(tab==='inv')invView()}
async function cmOpen(id){const o=CMO.find(x=>x.id===id);if(!o)return;if(o.lang&&o.lang!==LANG)setLang(o.lang,true);$('#cmR').innerHTML='<div class="msg"><span class="spin"></span> Cotes du jour…</div>';await loadDB();
  const out=await Promise.all(o.ln.map(cmLine));if(!CMX)return;Object.assign(CMX,{ln:out,fee:o.fee,id:o.id,who:o.who});cmDraw();$('#cmR').scrollIntoView({block:'start',behavior:'smooth'})}
document.addEventListener('input',e=>{if(e.target.id==='cmT'&&CMX){clearTimeout(CMX.tm);CMX.tm=setTimeout(()=>CMX&&cmRead($('#cmT').value),350)}});
document.addEventListener('change',e=>{if(e.target.id==='cmF'&&CMX?.ln){CMX.fee=Math.max(0,parseEur(e.target.value)||0);cmDraw()}});
document.addEventListener('click',e=>{const T=q=>e.target.closest(q);let b;
  if(T('[data-cmo]')){cmSheet();return}
  if(b=T('[data-cmlg]')){const t=$('#cmT').value;setLang(b.dataset.cmlg,true);document.querySelectorAll('[data-cmlg]').forEach(x=>x.classList.toggle('on',x===b));if(t.trim())cmRead(t);return}
  if(b=T('[data-cmsee],[data-cmgot]')){cmOpen(b.dataset.cmsee||b.dataset.cmgot);return}
  if(T('#cmAdd')){cmAdd();return}
  if(T('#cmKeep')){cmPut('wait');toast('Commande gardée : touche « Reçue » quand elle arrive');gClose();if(tab==='inv')invView();return}
  if(T('#cmDel')){cmPut('del');gClose();if(tab==='inv')invView()}});
/* ---------- Ventes Vinted collées : « Mes commandes › Ventes » → cartes marquées vendues ---------- */
let VS=null;
const vsK=t=>fold2(t);
function vsParse(txt){const L=String(txt||'').replace(/[\u00a0\u202f]/g,' ').split(/\n+/).map(x=>x.trim()).filter(Boolean),R=[];
  for(let n=1;n<L.length;n++){const m=L[n].match(/^(\d[\d ]*,\d\d) €$/);if(!m||!L[n+1]||/€/.test(L[n-1]))continue;const s=L[n+1];R.push({t:L[n-1],p:cmNum(m[1]),s,no:/annul|rembours/i.test(s),sh:/finalis/i.test(s)?'paid':/livr|reçu/i.test(s)&&!/achemin/i.test(s)?'recv':/exp[ée]di[ée]e/i.test(s)?'sent':'pack'})}
  return R}
// Une ligne de titre Vinted → la carte du stock : titre identique, sinon même numéro + même nom + même langue + même note
function vsMatch(t,used,p){const K=vsK(t),free=STK().filter(i=>(used.get(i.k)||0)<i.q),T=fold(t),best=L=>L.sort((a,b)=>!!b.pub?.v-!!a.pub?.v||(p!=null?Math.abs((saleP(a)||0)-p)-Math.abs((saleP(b)||0)-p):0))[0];
  const A=free.filter(i=>vsK(adText(i,'vinted').title)===K);if(A.length)return best(A);
  const jp=/\bjap/i.test(t),gr=/\b(psa|pca|cgc|bgs|beckett|collect aura|ccc|sfg|ace)\b/i.test(T),B=free.filter(i=>{const pr=String(i.pr||i.no).toLowerCase();if(!/\d/.test(pr)||!new RegExp('(^|[^0-9a-z])'+pr.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?![0-9a-z])').test(T))return false;
    if((i.lang==='ja')!==jp||!!i.gr!==gr)return false;const w=fold(jaName(i)).split(/[^a-z0-9]+/).filter(x=>x.length>2);if(!w.some(x=>T.includes(x)))return false;return !i.gr||new RegExp('(^|[^0-9.])'+String(i.gr.n).replace('.','\\.')+'(?![0-9.])').test(T.split(pr).pop())});
  return B.length?best(B):null}
function vsSheet(){VS={R:[],C:new Map()};gSheet(`<h2>Mes ventes Vinted</h2><div class="small">Sur Vinted : <b>Mes commandes › Ventes › Toutes</b>. Descends jusqu'en bas, sélectionne tout (⌘A), copie (⌘C), puis colle ici. Pour un lot, ouvre la vente, touche ⓘ (Détails) et colle cette page : les cartes du lot sont cochées pour toi.</div>
  <a class="sec" href="https://www.vinted.fr/my_orders?order_type=sold" target="_blank" rel="noopener" style="display:block;text-align:center;text-decoration:none">Ouvrir mes ventes Vinted</a>
  <textarea id="vsT" rows="4" placeholder="Colle ici le texte de la page Vinted"></textarea><div id="vsR"></div>${vmBox()}<button class="close" data-gclose="1">Fermer</button>`)}
function vsRead(txt){const R=vsParse(txt),used=new Map(),take=i=>used.set(i.k,(used.get(i.k)||0)+1);
  // page « Détails » d'un lot : une liste de titres sans prix par carte
  if(R.length<2&&/Statut de la commande|D[ée]tails/i.test(txt)){const sel=new Map();for(const t of new Set(String(txt).split(/\n+/).map(x=>x.trim()).filter(x=>/\d/.test(x)&&x.length>8&&x.length<110))){const i=vsMatch(t,used);if(i){take(i);sel.set(i.k,used.get(i.k))}}
    if(sel.size){const pr=(String(txt).match(/(\d[\d ]*,\d\d) €/)||[])[1];VS=null;essLot('sell');LOT.sel=sel;if(pr)$('#elP').value=pr.replace(' ','');elDraw();toast(`${sel.size} carte${sel.size>1?'s':''} du lot cochée${sel.size>1?'s':''} : vérifie le prix`);return}}
  const done=new Map();for(const i of SOLD())if(i.vt)done.set(i.vt,(done.get(i.vt)||0)+(i.lotv?0:i.q));const lots=new Map();for(const l of new Set(SOLD().filter(i=>i.vt&&i.lotv).map(i=>i.vt+'§'+i.lotv))){const v=l.split('§')[0];lots.set(v,(lots.get(v)||0)+1)}
  VS.R=R.filter(r=>!r.no).map((r,n)=>{const vt=vsK(r.t)+'|'+r.p,lot=/^Lot \d+ articles?$/i.test(r.t),o={...r,n,vt,lot};const D=lot?lots:done;if(D.get(vt)>0){D.set(vt,D.get(vt)-1);return {...o,was:1}}
    if(lot)return o;const i=vsMatch(r.t,used,r.p);if(i){take(i);return {...o,k:i.k,on:1}}
    // vente déjà notée à la main dans l'appli
    if(SOLD().some(i=>!i.vt&&vsK(adText({...i,k:i.from},'vinted').title)===vsK(r.t)))return {...o,was:1};return o});vsDraw()}
function vsDraw(){const R=VS.R,A=R.filter(r=>r.k),L=R.filter(r=>r.lot&&!r.was),W=R.filter(r=>r.was).length,X=R.filter(r=>!r.k&&!r.lot&&!r.was),on=A.filter(r=>r.on);
  $('#vsR').innerHTML=!R.length?($('#vsT').value.trim()?'<div class="msg">Aucune vente trouvée dans ce texte.</div>':''):`
  ${A.length?`<h3>${A.length} vente${A.length>1?'s':''} reconnue${A.length>1?'s':''}</h3><div class="asL essPick">${A.map(r=>{const i=inv.find(x=>x.k===r.k);return `<div class="asR"><label><input type="checkbox" data-vsn="${r.n}" ${r.on?'checked':''}>${essImg(i)}<span><b>${esc(i.fr||i.n)}</b><i>${esc(i.pr||i.no)}${i.gr?' · '+esc(grTxt(i)):''} · vendue ${eur(r.p)} · ${{pack:'à expédier',sent:'expédiée',recv:'reçue',paid:'finalisée'}[r.sh]}</i></span></label></div>`}).join('')}</div><button class="addInv" id="vsOk"${on.length?'':' disabled'}>Marquer ${on.length} carte${on.length>1?'s':''} vendue${on.length>1?'s':''}</button>`:''}
  ${L.length?`<h3>${L.length} lot${L.length>1?'s':''} à détailler</h3><div class="cmW">${L.map(r=>`<div><span><b>${esc(r.t)}</b><i>${eur(r.p)}</i></span><button class="pri" data-vslot="${r.n}">Choisir les cartes</button></div>`).join('')}</div>`:''}
  <div class="small">${[W?`${W} déjà notée${W>1?'s':''}`:'',X.length?`${X.length} sans carte dans ton stock (${esc(X.slice(0,4).map(r=>r.t).join(', '))}${X.length>4?'…':''})`:''].filter(Boolean).join(' · ')}</div>`}
// une carte (ou une part de lot) part du stock vers les ventes
function sellOut(i,q,sp,o){const now=Date.now(),{k,st,vp,...rest}=i;VSN=(VSN||0)+1;inv.unshift({...rest,k:'v|'+now+'n'+VSN+'|'+i.k,from:i.k,st:'vendu',sh:'pack',sht:{pack:now},q,sp,fee:0,ask:saleP(i)??null,plat:'Vinted',buyer:'',d:now,t:now,u:now,...o});if(q>=i.q)delItem(i);else{i.q-=q;i.u=now}}
let VSN=0;
document.addEventListener('input',e=>{if(e.target.id==='vsT'&&VS)vsRead(e.target.value)});
document.addEventListener('change',e=>{const b=e.target.closest?.('[data-vsn]');if(b&&VS){const r=VS.R.find(x=>x.n===+b.dataset.vsn);if(r){r.on=b.checked;const n=VS.R.filter(x=>x.k&&x.on).length,k=$('#vsOk');k.disabled=!n;k.textContent=`Marquer ${n} carte${n>1?'s':''} vendue${n>1?'s':''}`}}});
document.addEventListener('click',async e=>{const T=q=>e.target.closest(q);let b;
  if(T('[data-vsales]')){vsSheet();return}
  if(b=T('[data-vslot]')){const r=VS.R.find(x=>x.n===+b.dataset.vslot);VS=null;essLot('sell');LOT.vt=r.vt;LOT.sh=r.sh;$('#elP').value=ieNum(r.p);elSum();return}
  if(T('#vsOk')){let n=0;const now=Date.now();for(const r of VS.R.filter(x=>x.k&&x.on)){const i=inv.find(x=>x.k===r.k);if(!i)continue;sellOut(i,1,r.p,{vt:r.vt,sh:r.sh,sht:{[r.sh]:now}});n++}
    saveInv();toast(`${n} vente${n>1?'s':''} enregistrée${n>1?'s':''}`);VS.C.clear();vsRead($('#vsT').value);if(tab==='inv')invView();return}
  /* ---------- Idées de lots ---------- */
  if(T('[data-lots]')){liSheet();return}
});
let LI=[],LIS=new Set(ls.get('liSel',[])),LIP={},LIX={},LOTS=ls.get('lots',[]);
// LOTS = lots déjà préparés {id,t:titre,p:prix,ks:[clés des cartes],u,st:'on'|'sold'|'del'} (synchronisés) : leurs cartes ne sont plus reproposées et la vente du lot est reconnue par son titre
const lotsOn=()=>LOTS.filter(l=>l.st==='on'),lotSave=()=>{ls.set('lots',LOTS);syncSoon()},lotLeft=l=>{const c=new Map();return l.ks.map(k=>{const i=STK().find(x=>x.k===k),n=c.get(k)||0;c.set(k,n+1);return i&&n<i.q?i:null})};
function lotsMerge(R){if(!Array.isArray(R))return;const m=new Map();for(const l of [...R,...LOTS]){const x=m.get(l.id);if(!x||(x.u||0)<(l.u||0))m.set(l.id,l)}LOTS=[...m.values()].filter(l=>l.st==='on'||Date.now()-l.u<120*DAY);ls.set('lots',LOTS)}
const liEra=i=>i.lang==='ja'?(/^SV/.test(i.sid)?'Écarlate et Violet':/^S/.test(i.sid)?'Épée et Bouclier':/^M/.test(i.sid)?'Méga-Évolution':''):(/^sv/.test(i.sid)?'Écarlate et Violet':/^swsh/.test(i.sid)?'Épée et Bouclier':/^me/.test(i.sid)?'Méga-Évolution':'');
const liN=i=>jaName(i).replace(/\s+/g,' ').trim(),liKey=g=>g.L.map(i=>i.k).sort().join('~');
/* Cartes conseillées en lot : françaises à 2 € ou moins, japonaises à 4 € ou moins (elles partent mal à l'unité). Le Set de Base reste à part : il se vend seul.
   5 à 10 cartes par lot, jamais deux fois la même dans un lot, par série quand il y en a assez, sinon par génération. */
// Lots de 5 ou 6 cartes, 3 € la carte au plus ; une carte déjà suivie par 3 personnes se vend mieux seule
const LILIM={max:3,a:5,z:6};
function liBuild(){const pris=new Map();for(const l of lotsOn())for(const k of l.ks)pris.set(k,(pris.get(k)||0)+1);
  const U=[];for(const i of STK()){if(i.gr||stOf(i)==='garde'||!i.et||saleP(i)==null||/^(base|PMCG)/.test(i.sid)||saleP(i)>LILIM.max||i.fv?.n>=3)continue;for(let n=pris.get(i.k)||0;n<i.q;n++)U.push(i)}
  const out=[],by=(L,f)=>{const m=new Map();for(const i of L){const k=f(i);(m.get(k)||m.set(k,[]).get(k)).push(i)}return m},
  nid=L=>new Set(L.map(i=>i.id)).size,
  cut1=(L,lab)=>{const ids=nid(L);if(ids<LILIM.a)return L;const c=Math.floor(ids/LILIM.a),mx=Math.min(LILIM.z,Math.ceil(ids/c)),B=Array.from({length:c},()=>({l:[],s:0})),rest=[];
    // les plus belles cartes réparties entre les lots : chacun a ses cartes phares, aucun lot fait de restes
    for(const i of [...L].sort((a,b)=>saleP(b)-saleP(a))){const b=B.filter(b=>b.l.length<mx&&!b.l.some(x=>x.id===i.id)).sort((x,y)=>x.l.length-y.l.length||x.s-y.s)[0];if(b){b.l.push(i);b.s+=saleP(i)}else rest.push(i)}
    // une carte ne vaut jamais plus de la moitié du lot, sinon on la garde pour un autre lot
    for(const b of B){while(b.l.length>=LILIM.a&&saleP(b.l[0])>liText({L:b.l,lab}).p/2)rest.push(b.l.shift());b.l.length>=LILIM.a?out.push({L:b.l,lab}):rest.push(...b.l)}return rest},
  // cartes avec photo ensemble, pour avoir des lots prêts à publier tout de suite
  cut=(L,lab)=>{const P=L.filter(hasPh),N=L.filter(i=>!hasPh(i));return nid(P)>=LILIM.a&&(!N.length||nid(N)>=LILIM.a)?[...cut1(P,lab),...cut1(N,lab)]:cut1(L,lab)};
  let R=[];for(const G of by(U,i=>i.lang+'|'+i.sid).values())R.push(...cut(G,G[0].lang==='ja'?G[0].sid:G[0].sn));
  let D=[];for(const G of by(R,i=>i.lang+'|'+liEra(i)).values())D.push(...cut(G,liEra(G[0])));
  for(const G of by(D,i=>i.lang).values())cut(G,'');
  const T=new Set(lotsOn().map(l=>vsK(l.t)));
  return out.map(g=>liText(g,T)).sort((a,b)=>b.L.filter(hasPh).length/b.L.length-a.L.filter(hasPh).length/a.L.length||b.p-a.p)}
function liText(g,T){const L=g.L,n=L.length,sum=L.reduce((a,i)=>a+saleP(i),0),cost=L.reduce((a,i)=>a+(i.paid||0),0),p=Math.max(Math.floor(sum*.85*2)/2,Math.ceil(cost*2)/2,1),lg={ja:' japonaises',en:' anglaises'}[L[0].lang]||'',ets=[...new Set(L.map(i=>i.et||'NM'))],et=ets.length===1?' - '+ets[0]:'';
  const N=[...L].sort((a,b)=>saleP(b)-saleP(a)).map(liN).filter((x,j,A)=>x!=='Carte Dresseur'&&A.indexOf(x)===j),t0=`Lot ${n} cartes Pokémon${lg}${g.lab?' '+g.lab:''}`;let nm='';for(const x of N){const y=nm?nm+', '+x:x;if((t0+' '+y+et).length>88)break;nm=y}
  let t=vtTitle(`${t0}${nm?' '+nm:''}${et}`),k=2;while(T&&T.has(vsK(t)))t=vtTitle(`${t0} n°${k++}${nm?' '+nm:''}${et}`);T&&T.add(vsK(t));
  return {...g,sum,cost,p,title:t,body:pr=>`Lot de ${n} cartes Pokémon${lg}${g.lab?` ${g.lab}`:''} :\n\n${L.map(i=>`• ${liN(i)} ${i.pr||i.no}${i.lang==='ja'?' '+i.sid:' '+i.sn} (${i.et||'NM'})`).join('\n')}\n\nPrix du lot : ${eur(pr)}\nLangue : ${{ja:'japonais',en:'anglais'}[L[0].lang]||'français'}\n\nEnvoi soigné : cartes sous sleeve, enveloppe rigide.\nToutes mes cartes en vente sont affichées sur mon profil, réduction sur les lots !`}}
const liG=n=>{const g=LI[n],x=LIX[liKey(g)];if(!x?.size)return g;const L=g.L.filter((i,j)=>!x.has(j));return {...liText({L,lab:g.lab}),k0:liKey(g)}};
const liPr=n=>{const g=LI[n];return LIP[liKey(g)]??liG(n).p};
function liSheet(){LI=liBuild();const O=lotsOn();for(const k of [...LIS])if(!LI.some(g=>liKey(g)===k))LIS.delete(k);
  gSheet(`<h2>Idées de lots</h2><div class="small">${LI.length?`<b>${LI.reduce((a,g)=>a+g.L.length,0)} cartes conseillées en ${LI.length} lot${LI.length>1?'s':''}</b> : ${LILIM.a} ou ${LILIM.z} cartes par lot, ${eur(LILIM.max)} la carte au plus. Le Set de Base et les cartes suivies par 3 personnes ou plus n'y sont pas : elles se vendent bien seules. Coche les lots que tu veux, puis crée le fichier à envoyer à Claude.`:`Pas assez de petites cartes libres pour un lot (${LILIM.a} au minimum).`}</div>
  ${O.length?`<h3>Lots déjà préparés</h3><div class="cmW">${O.map(l=>{const m=lotLeft(l).filter(x=>!x).length;return `<div><span><b>${esc(l.t)}</b><i>${l.ks.length} cartes · ${eur(l.p)}</i>${m?`<i class="koc"><b>${m} carte${m>1?'s':''} vendue${m>1?'s':''} à part : modifie ou retire cette annonce</b></i>`:''}</span><button class="pri" data-lovd="${l.id}">Vendu</button><button data-lodel="${l.id}">Défaire</button></div>`}).join('')}</div>${liLast().length<O.length?`<button class="sec" data-loall="2" style="width:100%">Refaire le fichier ${liLast().length>1?`des ${liLast().length} derniers lots`:'du dernier lot'}</button>`:''}<button class="sec" data-loall="1" style="width:100%">Refaire le fichier de tous ces lots</button>`:''}
  ${LI.length>1?'<button class="sec" id="liAll" style="width:100%">Tout cocher</button>':''}
  ${(n=>n?`<button class="sec" data-phgal="" data-phback="lots" style="width:100%">🖼️ Choisir toutes les photos manquantes d'un coup (${n})</button>`:'')(phCards().filter(i=>!hasPh(i)).length)}
  <div id="liL">${LI.map((g,n)=>liCard(n)).join('')}</div>
  <div class="liBar" id="liBar"></div><button class="close" data-gclose="1">Fermer</button>`);liBar()}
function liCard(n){const g0=LI[n],g=liG(n),k=liKey(g0),x=LIX[k]||new Set(),on=LIS.has(k),np=g.L.filter(i=>!hasPh(i)).length,ol=g.L.filter(i=>i.pub?.v).length;
  return `<section class="liC${on?' on':''}" data-lin="${n}"><label class="liH"><input type="checkbox" data-lick="${n}" ${on?'checked':''}><span>${esc(g.title)}</span></label>
  <div class="liI">${g0.L.map((i,j)=>`<button data-lix="${n}:${j}" class="${x.has(j)?'off':''}" aria-label="${x.has(j)?'Remettre':'Enlever'} ${esc(liN(i))}">${essImg(i)}<i>${esc(liN(i))}</i></button>`).join('')}</div>
  <div class="liP"><div class="eu"><input data-lipr="${n}" inputmode="decimal" autocomplete="off" value="${ieNum(liPr(n))}" aria-label="Prix du lot"><span>€</span></div><span>au lieu de ${eur(g.sum)} à l'unité</span></div>
  ${np?`<div class="small"><b>${np} carte${np>1?'s':''} sans photo</b> : touche son nom pour l'ajouter depuis ta galerie.</div><div class="rsB">${g.L.filter(i=>!hasPh(i)).map(i=>`<button data-phgal="${esc(i.k)}" data-phback="lots">🖼️ ${esc(liN(i))} ${esc(i.pr||i.no)}</button>`).join('')}</div>`:''}
  ${ol?`<details class="small"><summary>${ol} annonce${ol>1?'s':''} à l'unité à retirer de Vinted quand le lot est en ligne</summary>${g.L.filter(i=>i.pub?.v).map(i=>esc(adText(i,'vinted').title)).join('<br>')}</details>`:''}</section>`}
function liBar(){const b=$('#liBar');if(!b)return;const S=LI.map((g,n)=>n).filter(n=>LIS.has(liKey(LI[n]))),c=S.reduce((a,n)=>a+liG(n).L.length,0),e=S.reduce((a,n)=>a+liPr(n),0);b.innerHTML=LI.length?`<button class="addInv" id="liGo"${S.length?'':' disabled'}>${S.length?`Créer le fichier · ${S.length} lot${S.length>1?'s':''}, ${c} cartes, ${eur(e)}`:'Coche au moins un lot'}</button>`:'';const a=$('#liAll');if(a)a.textContent=S.length===LI.length?'Tout décocher':'Tout cocher';ls.set('liSel',[...LIS])}
// photo du lot = tes propres photos côte à côte (jamais les images officielles)
function liMosaic(P){const c=Math.ceil(Math.sqrt(P.length)),r=Math.ceil(P.length/c),W=Math.floor(1800/c),H=Math.round(W*4/3),cv=document.createElement('canvas');cv.width=W*c;cv.height=H*r;const x=cv.getContext('2d');x.fillStyle='#111114';x.fillRect(0,0,cv.width,cv.height);
  P.forEach((m,n)=>{const s=Math.max(W/m.width,H/m.height),w=W/s,h=H/s,l=Math.floor(n/c)===r-1?(c*r-P.length)*W/2:0;x.drawImage(m,(m.width-w)/2,(m.height-h)/2,w,h,n%c*W+l,Math.floor(n/c)*H,W,H)});return cv}
// Fichier des lots cochés : photo d'ensemble + photo de chaque carte + titre, description et prix, pour remplir les brouillons Vinted
// les derniers lots préparés = ceux créés ensemble
const liLast=()=>{const O=lotsOn(),k=O.map(l=>l.id.slice(0,9)).sort().pop();return O.filter(l=>l.id.slice(0,9)===k)};
async function liExport(old){const S=old?(old===2?liLast():lotsOn()).map(l=>({l,L:lotLeft(l).filter(Boolean)})).filter(x=>x.L.length>1).map(({l,L})=>({g:{...liText({L,lab:''}),title:l.t},p:l.p})):LI.map((g,n)=>n).filter(n=>LIS.has(liKey(LI[n]))).map(n=>({g:liG(n),p:liPr(n)}));if(!S.length)return;const me=VPK={};
  gSheet('<h2>Fichier des lots</h2><div class="spin"></div><div class="small" id="vpP">Préparation…</div><button class="close" data-gclose="1">Arrêter</button>');
  const parts=[],made=[],miss=[];let F=[],A=[],sz=0;const jpg=(c,q)=>new Promise(r=>c.toBlob(r,'image/jpeg',q)),cut=async()=>{if(!A.length)return;const z=await zipFiles([new File([JSON.stringify({v:1,type:'lots',lots:A},null,1)],'lots.json'),...F]);parts.push(new File([z],`PokeAlex-Lots-${parts.length+1}.zip`,{type:'application/zip'}));F=[];A=[];sz=0};
  for(let n=0;n<S.length;n++){const {g,p}=S[n],el=$('#vpP');if(!el||VPK!==me)return;el.textContent=`Lot ${n+1} sur ${S.length}…`;await new Promise(r=>setTimeout(r,10));
    const id='lot'+String(n+1).padStart(2,'0'),ph=[],BM=[],no=[],fs=[];
    for(let j=0;j<g.L.length;j++){const i=g.L[j];try{const r=await phGet(i.k);if(!r?.f)throw 0;const c=await phBlack(r.f,r.o?.blob||null,r.cen?.nc,1600);BM.push(await createImageBitmap(c));const nm=`${id}-${String(j+2).padStart(2,'0')}.jpg`;fs.push(new File([await jpg(c,.82)],nm));ph.push(nm);c.width=0}catch(e){no.push(liN(i)+' '+(i.pr||i.no))}}
    if(!BM.length)miss.push(g.title);else{const cv=liMosaic(BM),nm0=id+'-01.jpg';fs.unshift(new File([await jpg(cv,.86)],nm0));ph.unshift(nm0);cv.width=0;BM.forEach(m=>m.close?.())}
    const ets=g.L.map(i=>i.et||'NM'),pire=ETATS.map(e=>e[0]).filter(e=>ets.includes(e)).pop()||'NM';
    F.push(...fs);A.push({id,titre:g.title,description:g.body(p),prix:p,etat:pire,etatVinted:VT_ETAT[pire],langue:g.L[0].lang,photos:ph,sansPhoto:no,cartes:g.L.map(i=>({k:i.k,titre:adText(i,'vinted').title,prix:saleP(i),enLigne:!!i.pub?.v}))});made.push({g,p});sz+=fs.reduce((a,f)=>a+f.size,0);if(sz>18e6)await cut()}
  await cut();if(!$('#vpP')||VPK!==me)return;VPK={parts,lots:made,kept:old?1:0};
  gSheet(`<h2>Fichier des lots</h2><div class="small">${made.length?`<b>${made.length} lot${made.length>1?'s':''} prêt${made.length>1?'s':''}</b>, ${made.reduce((a,x)=>a+x.g.L.length,0)} cartes. Envoie ${parts.length>1?'ces fichiers':'ce fichier'} dans ta conversation avec Claude : il remplira les brouillons Vinted.`:'Aucun lot prêt.'}</div>
  ${parts.map((f,n)=>`<button class="addInv" data-vpk="${n}">Envoyer le fichier${parts.length>1?` ${n+1} sur ${parts.length}`:''} · ${Math.max(1,Math.round(f.size/1e6))} Mo</button>`).join('')}
  ${miss.length?`<div class="small"><b>Sans aucune photo</b> : ${miss.map(esc).join(' · ')}. Ils sont dans le fichier, mais leurs photos restent à ajouter.</div>`:''}
  ${made.length&&!old?'<div class="small">Garde ces lots dans l\'appli : leurs cartes ne seront plus proposées ailleurs, et la vente du lot sera reconnue toute seule.</div><button class="sec" id="liKeep" style="width:100%">Garder ces lots</button>':''}<button class="close" data-gclose="1">Fermer</button>`);if(made.length&&!old)liKeep()}
// enregistre les lots du fichier (une seule fois)
function liKeep(){if(!VPK?.lots||VPK.kept)return;VPK.kept=1;const t=Date.now();VPK.lots.forEach(({g,p},n)=>LOTS.unshift({id:'l'+t.toString(36)+n,t:g.title,p,ks:g.L.map(i=>i.k),u:t,st:'on'}));LIS.clear();ls.set('liSel',[]);lotSave();const b=$('#liKeep');if(b){b.textContent='Lots gardés · annuler';b.dataset.undo=t}}
document.addEventListener('change',e=>{const d=e.target.dataset||{};if(d.lick!=null){const k=liKey(LI[+d.lick]);e.target.checked?LIS.add(k):LIS.delete(k);e.target.closest('.liC').classList.toggle('on',e.target.checked);liBar()}
  if(d.lipr!=null){const v=parseEur(e.target.value),n=+d.lipr;if(v>0)LIP[liKey(LI[n])]=v;e.target.value=ieNum(liPr(n));liBar()}});
document.addEventListener('click',e=>{const T=q=>e.target.closest(q);let b;
  if(b=T('[data-lix]')){const [n,j]=b.dataset.lix.split(':').map(Number),k=liKey(LI[n]),x=LIX[k]||(LIX[k]=new Set());if(x.has(j))x.delete(j);else if(LI[n].L.length-x.size<=2){toast('Un lot garde au moins 2 cartes');return}else x.add(j);const s=b.closest('.liC'),sc=s.querySelector('.liI').scrollLeft;s.outerHTML=liCard(n);document.querySelector(`[data-lin="${n}"] .liI`).scrollLeft=sc;liBar();return}
  if(T('#liAll')){const all=LI.every(g=>LIS.has(liKey(g)));for(const g of LI)all?LIS.delete(liKey(g)):LIS.add(liKey(g));$('#liL').innerHTML=LI.map((g,n)=>liCard(n)).join('');liBar();return}
  if(T('#liGo')){liExport();return}
  {const a=T('[data-loall]');if(a){liExport(+a.dataset.loall);return}}
  if(b=T('#liKeep')){if(b.dataset.undo){const t=+b.dataset.undo;for(const l of LOTS)if(l.u===t){l.st='del';l.u=Date.now()}VPK.kept=0;lotSave();delete b.dataset.undo;b.textContent='Garder ces lots'}else liKeep();return}
  if(b=T('[data-lodel]')){if(!b.classList.contains('arm')){b.classList.add('arm');b.textContent='Défaire ?';return}const l=LOTS.find(x=>x.id===b.dataset.lodel);if(l){l.st='del';l.u=Date.now();lotSave()}liSheet();return}
  if(b=T('[data-lovd]')){const l=LOTS.find(x=>x.id===b.dataset.lovd);if(!l)return;essLot('sell');for(const i of lotLeft(l).filter(Boolean))LOT.sel.set(i.k,(LOT.sel.get(i.k)||0)+1);LOT.lid=l.id;$('#elP').value=ieNum(l.p);elDraw()}});
/* ---------- À faire cette semaine : colis, prix trop hauts, réserves, lots (cases remises à zéro chaque lundi, synchronisées) ---------- */
const wkId=(d=new Date())=>{const x=new Date(d.getFullYear(),d.getMonth(),d.getDate());x.setDate(x.getDate()-(x.getDay()+6)%7);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')};
let WK=ls.get('wk',{w:'',d:{}});const wkD=()=>{if(WK.w!==wkId())WK={w:wkId(),d:{}};return WK.d};
function wkMerge(r){if(!r?.w||typeof r.d!=='object')return;wkD();if(r.w===WK.w){for(const [k,v] of Object.entries(r.d))if(!WK.d[k]||Math.abs(v)>Math.abs(WK.d[k]))WK.d[k]=v}ls.set('wk',WK)}
// prix affiché à plus du double de la cote : trop cher pour partir. On propose 1,5 × la cote, jamais sous le prix d'achat
const wkDown=i=>Math.max(Math.ceil(VP(i)*1.5*2)/2,Math.ceil((i.paid||0)*2)/2);
// en ligne depuis 14 jours sans aucun favori ; la cote d'une 1re édition n'est pas fiable, on n'y touche pas
const wkHigh=()=>STK().filter(i=>i.pub?.v&&Date.now()-i.pub.v>14*DAY&&!i.fv?.n&&!/1re|1st/i.test(i.lab||'')&&!i.gr&&i.vp!=null&&VP(i)!=null&&i.vp>=VP(i)*2&&i.vp-VP(i)>=2&&wkDown(i)<i.vp).sort((a,b)=>(b.vp-VP(b))-(a.vp-VP(a)));
// exemplaires en plus de celui affiché, hors lots préparés : à remettre en ligne après chaque vente
const wkRes=()=>{const c=new Map();for(const l of lotsOn())for(const k of l.ks)c.set(k,(c.get(k)||0)+1);return STK().filter(i=>i.pub?.v&&!i.gr).map(i=>({i,n:i.q-(c.get(i.k)||0)-Math.max(1,i.pub.n||1)})).filter(x=>x.n>0).sort((a,b)=>b.n-a.n)};
const wkKo=()=>lotsOn().filter(l=>lotLeft(l).some(x=>!x));
const wkLeft=()=>{const d=wkD(),on=k=>!(d[k]>0);return {pk:essGrp(essPack()).length,hi:wkHigh().filter(i=>on('h|'+i.k)).length,ko:wkKo().length}};
function wkBar(){const n=wkLeft(),t=n.pk+n.hi+n.ko;return `<button class="essBar on" data-wk="1"><span><b>À faire cette semaine</b><i>${t?[n.pk&&`${n.pk} colis`,n.hi&&`${n.hi} prix à revoir`,n.ko&&`${n.ko} lot${n.ko>1?'s':''} à corriger`].filter(Boolean).join(' · '):'Tout est fait, bravo !'}</i></span><em>Ouvrir</em></button>`}
function wkSheet(){const d=wkD(),pk=essGrp(essPack()),hi=wkHigh(),rs=wkRes(),ko=wkKo(),pr=(vtTodo()||[]).length;
  const sec=(t,n,sub,body)=>n?`<section class="wkS"><h3>${t} <b>${n}</b></h3><p>${sub}</p>${body}</section>`:'';
  const row=(i,sub,k,extra='')=>`<div class="wkR${d[k]>0?' ok':''}"><label><input type="checkbox" data-wkc="${esc(k)}" ${d[k]>0?'checked':''} aria-label="Fait : ${esc(i.fr||i.n)}">${essImg(i)}<span><b>${esc(i.lang==='ja'?jaName(i):i.fr||i.n)}</b><i>${sub}</i></span></label>${extra}</div>`;
  const body=sec('Colis à envoyer',pk.length,'Le plus urgent en premier.',pk.map(g=>{const n=g.reduce((a,x)=>a+x.q,0);return `<div class="wkR"><span><b>${esc(g[0].buyer||g[0].fr||g[0].n)}</b><i>${n} carte${n>1?'s':''} · ${eur(g.reduce((a,x)=>a+(x.sp||0)*x.q,0))} · avant le ${new Date(shDue(g[0])).toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'})}</i></span></div>`}).join(''))
  +sec('Lots à corriger',ko.length,'Une carte est partie à part : modifie ou retire l\'annonce du lot sur Vinted.',ko.map(l=>`<div class="wkR"><span><b>${esc(l.t)}</b><i>${lotLeft(l).filter(x=>!x).length} carte vendue à part</i></span></div>`).join(''))
  +sec('Prix à revoir',hi.length,'En ligne depuis 2 semaines, sans favori, à plus du double de la cote. Vérifie sur Vinted à combien elles se vendent.',hi.map(i=>row(i,`${eur(i.vp)} · cote ${eur(VP(i))}`,'h|'+i.k,`<button data-wkdown="${esc(i.k)}" aria-label="Passer à ${eur(wkDown(i))}">${eur(wkDown(i))}</button>`)).join(''))
  +sec('En réserve',rs.reduce((a,x)=>a+x.n,0),'Quand celle en ligne se vend, publie le brouillon suivant.',rs.map(({i,n})=>`<div class="wkR">${essImg(i)}<span><b>${esc(i.lang==='ja'?jaName(i):i.fr||i.n)}</b><i>${n} exemplaire${n>1?'s':''} en réserve · quantité notée : ${i.q}</i><i>Ajoutée le ${new Date(i.bd||i.t||Date.now()).toLocaleDateString('fr-FR',{day:'numeric',month:'long'})}${i.src?' · '+esc(i.src):''}</i><span class="rsB"><button data-rson="${esc(i.k)}">Déjà en ligne</button><button data-rsed="${esc(i.k)}">Corriger la quantité</button></span></span></div>`).join(''));
  gSheet(`<h2>À faire cette semaine</h2><div class="small">Semaine du ${new Date(wkId()+'T12:00').toLocaleDateString('fr-FR',{day:'numeric',month:'long'})}. Les cases se remettent à zéro chaque lundi.</div>${body||'<div class="small"><b>Rien à faire, tout est à jour.</b></div>'}${pr?`<div class="small">${pr} carte${pr>1?'s':''} à mettre en ligne dans Ventes, « À faire ».</div>`:''}<button class="close" data-gclose="1">Fermer</button>`)}
document.addEventListener('change',e=>{const k=e.target.dataset?.wkc;if(!k)return;wkD()[k]=e.target.checked?Date.now():-Date.now();ls.set('wk',WK);e.target.closest('.wkR').classList.toggle('ok',e.target.checked);if(isf.mode==='sold')invList();syncSoon()});
document.addEventListener('click',e=>{const on=e.target.closest('[data-rson]'),ed=e.target.closest('[data-rsed]'),i=(on||ed)&&inv.find(x=>x.k===(on?.dataset.rson??ed.dataset.rsed));if(!i)return;
  if(on){i.pub={...i.pub,n:i.q};touch(i);syncSoon();wkSheet();toast('Tous les exemplaires sont notés en ligne');return}
  gClose();edK=i.k;edSell=false;drawEd();$('#invSheet').hidden=false});
document.addEventListener('click',e=>{if(e.target.closest('[data-wk]')){wkSheet();return}const b=e.target.closest('[data-wkdown]'),i=b&&inv.find(x=>x.k===b.dataset.wkdown);if(!i)return;i.vp=wkDown(i);i.u=Date.now();saveInv();invList();wkSheet();toast(`Nouveau prix : ${eur(i.vp)}. Change-le aussi sur Vinted`)});
/* ---------- Ventes Vinted automatiques : lues dans les mails de Vinted par ton script Google (scripts/vinted-mails), jamais sur le site ---------- */
// VMS = {u: adresse du script, t0: ventes prises en compte à partir de, done:{id:t}, w:[ventes à compléter], ok: dernière lecture, err}
let VMS=Object.assign({u:'',ut:0,t0:0,done:{},w:[],ok:0,err:''},ls.get('vms',{})),vmB=false;
const vmSave=()=>ls.set('vms',VMS),vmUrlOk=u=>/^https:\/\/script\.google\.com\/macros\/s\/[\w-]{20,}\/exec$/.test(u);
function vmMerge(R){if(!R)return;if((R.ut||0)>(VMS.ut||0)){VMS.u=R.u||'';VMS.ut=R.ut;VMS.t0=R.t0||0}for(const[k,t]of Object.entries(R.done||{}))VMS.done[k]=t;for(const k of Object.keys(VMS.done))if(Date.now()-VMS.done[k]>60*DAY)delete VMS.done[k];VMS.w=VMS.w.filter(x=>!VMS.done[x.id]);vmSave()}
const vmCfg=()=>({u:VMS.u,ut:VMS.ut,t0:VMS.t0,done:VMS.done});
// articles d'un bordereau (titres collés les uns aux autres) → cartes du stock dont le titre d'annonce s'y trouve
function vmItems(a){let T=vsK(a),na=0;const out=[],LL=[];for(const l of lotsOn()){const k=vsK(l.t);if(!T.includes(k)||lotLeft(l).some(x=>!x))continue;T=T.replace(k,'|');na++;LL.push(l);for(const i of lotLeft(l)){const o=out.find(y=>y.i===i);o?o.q++:out.push({i,q:1})}}
  const S=STK().map(i=>({i,t:vsK(adText(i,'vinted').title),n:i.q-(out.find(y=>y.i===i)?.q||0)})).filter(x=>x.t.length>8).sort((x,y)=>y.t.length-x.t.length||!!y.i.pub?.v-!!x.i.pub?.v);for(const x of S)while(x.n>0&&T.includes(x.t)){T=T.replace(x.t,'|');x.n--;na++;const o=out.find(y=>y.i===x.i);if(o)o.q++;else out.push({i:x.i,q:1})}
  return {L:out,LL,n:na,rest:T.replace(/\|/g,'')}}
function vmSell(s,L,lim){const W=L.map(x=>(saleP(x.i)||0)*x.q),sw=W.reduce((a,b)=>a+b,0)||1,C=Math.round(s.p*100);let acc=0,dn=0;
  L.forEach((x,j)=>{acc+=W[j]||(sw===1?1/L.length:0);const up=j===L.length-1?C:Math.round(C*acc/sw),c=(up-dn)/100;dn=up;sellOut(x.i,x.q,Math.round(c/x.q*1e4)/1e4,{k:'v|m'+s.id+'|'+x.i.k,vm:s.id,vt:vsK(s.t)+'|'+s.p,buyer:s.by,d:s.d,sht:{pack:s.d},lim:lim||s.d+7*DAY,...(L.length>1?{lotv:'Lm'+s.id}:{})})});VMS.done[s.id]=Date.now()}
// Vinted écrit ses dates à l'heure de Paris : on les lit ainsi même si le téléphone est à l'étranger
function parisT(y,m,d,h,n){const u=Date.UTC(y,m-1,d,h,n),off=t=>{const p={};for(const x of new Intl.DateTimeFormat('en-US',{timeZone:'Europe/Paris',hourCycle:'h23',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric'}).formatToParts(t))p[x.type]=+x.value;return Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute)-t};return u-off(u-off(u))}
function vmApply(ev){const V=ev.filter(e=>e.k==='vente'&&e.d>=VMS.t0).sort((a,b)=>a.d-b.d),B=ev.filter(e=>e.k==='bordereau'&&e.lim).map(e=>({...e,L:parisT(...e.lim)})),W=[],N=[];let ch=0;
  for(const s of V){if(VMS.done[s.id]||inv.some(i=>i.vm===s.id))continue;
    // vente déjà notée à la main ou collée : on complète seulement l'acheteur, la vraie date et la date limite
    const o=SOLD().find(i=>!i.vm&&i.vt===vsK(s.t)+'|'+s.p);if(o){for(const x of o.lotv?SOLD().filter(x=>x.lotv===o.lotv):[o]){x.vm=s.id;x.d=s.d;x.buyer=x.buyer||s.by;x.lim=s.d+7*DAY;if(x.sht?.pack)x.sht.pack=s.d;x.u=Date.now()}VMS.done[s.id]=Date.now();ch=1;continue}const lot=/^Lot (\d+) articles?$/i.exec(s.t);
    // le bordereau d'une vente a pour date limite l'heure de la vente + 7 jours, à la minute près
    const b=B.filter(b=>b.d>=s.d-6e4).map(b=>({b,g:Math.abs(b.L-7*DAY-s.d)})).filter(x=>x.g<3*6e4).sort((x,y)=>x.g-y.g)[0]?.b;
    if(lot){const I=b?vmItems(b.a):null;if(I&&I.n===+lot[1]){vmSell(s,I.L,b.L);for(const l of I.LL){l.st='sold';l.u=Date.now()}if(I.LL.length)lotSave();N.push(s);ch=1}else W.push({id:s.id,d:s.d,by:s.by,t:s.t,p:s.p,lim:s.d+7*DAY,ks:I?I.L.map(x=>[x.i.k,x.q]):[],n:+lot[1],b:!!b})}
    else{const l=lotsOn().find(l=>vsK(l.t)===vsK(s.t));if(l){const G=lotLeft(l),m=new Map();for(const i of G)if(i)m.set(i,(m.get(i)||0)+1);const X=[...m].map(([i,q])=>({i,q}));if(G.every(Boolean)){vmSell(s,X,b?.L);l.st='sold';l.u=Date.now();lotSave();N.push(s);ch=1}else W.push({id:s.id,d:s.d,by:s.by,t:s.t,p:s.p,lim:s.d+7*DAY,ks:X.map(x=>[x.i.k,x.q]),n:G.length,b:1,lid:l.id});continue}
      const i=vsMatch(s.t,new Map(),s.p);if(i){vmSell(s,[{i,q:1}],b?.L);N.push(s);ch=1}else W.push({id:s.id,d:s.d,by:s.by,t:s.t,p:s.p,lim:s.d+7*DAY,ks:[],n:1,hs:1})}}
  // suivi : expédiée, reçue, payée (jamais en arrière) ; annulation = proposée, jamais faite toute seule
  const R=['pack','sent','recv','paid'];for(const e of ev.filter(e=>e.k==='etat').sort((a,b)=>a.d-b.d)){if(VMS.done[e.id])continue;const K=vsK(e.t),G=SOLD().filter(i=>(i.d||0)<=e.d+6e4||!i.vm).filter(i=>vsK(adText({...i,k:i.from||i.k},'vinted').title)===K||(i.vt||'').split('|')[0]===K&&!/^lot\d/.test(K));
    // « Lot 9 articles » finalisé : le mail ne dit ni l'acheteur ni les cartes → la plus ancienne commande REÇUE de 9 articles
    const nl=e.s==='paid'&&/^lot(\d+)articles?$/.exec(K),rv=x=>x.sht?.recv||x.d||0,i0=nl&&SOLD().filter(x=>x.lotv&&shOf(x)==='recv'&&rv(x)<=e.d&&((x.vt||'').split('|')[0]===K||!/^lot\d+articles?$/.test((x.vt||'').split('|')[0])&&SOLD().filter(y=>y.lotv===x.lotv).reduce((a,y)=>a+y.q,0)===+nl[1])).sort((a,b)=>rv(a)-rv(b))[0];
    const i=i0||G.filter(i=>e.s==='x'?shOf(i)!=='paid':R.indexOf(shOf(i))<R.indexOf(e.s)).sort((a,b)=>(a.d||0)-(b.d||0))[0];if(!i)continue;const g=i.lotv?SOLD().filter(x=>x.lotv===i.lotv):[i];
    if(e.s==='x'){W.push({id:e.id,d:e.d,x:i.k,t:e.t,p:g.reduce((a,x)=>a+(x.sp||0)*x.q,0),by:i.buyer||''});continue}
    for(const x of g){x.sh=e.s;x.sht={...(x.sht||{}),[e.s]:e.d};x.u=Date.now()}VMS.done[e.id]=Date.now();ch=1}
  const wc=JSON.stringify(W)!==JSON.stringify(VMS.w);VMS.w=W;vmSave();if(ch)saveInv();
  if(N.length)toast(N.length===1?`Nouvelle vente Vinted : ${N[0].t} · ${eur(N[0].p)}`:`${N.length} nouvelles ventes Vinted · ${eur(N.reduce((a,s)=>a+s.p,0))}`);
  if((ch||wc)&&$('#gSheet').hidden){if(tab==='inv')invView();essNav()}return N.length}
async function vmPull(){if(!VMS.u||USER||CLIENT||vmB||navigator.onLine===false)return;vmB=true;try{const r=await fetch(VMS.u,{cache:'no-store',redirect:'follow'}),j=await r.json();if(j.err||!Array.isArray(j.ev))throw new Error(j.err||'réponse inattendue');VMS.ok=Date.now();VMS.err='';vmSave();vmApply(j.ev)}catch(e){VMS.err=String(e.message||e).slice(0,140);vmSave()}vmB=false;const s=$('#vmSt');if(s)s.innerHTML=vmState()}
const vmState=()=>!VMS.u?'':VMS.err?`<b class="koc">Lecture impossible : ${esc(VMS.err)}</b>`:VMS.ok?`<b class="okc">Relié à tes mails Vinted</b> · vérifié ${agoShort(VMS.ok)}`:'Vérification…';
const vmBox=()=>`<h3>Automatique</h3><div class="small">${VMS.u?`<span id="vmSt">${vmState()}</span><br>Chaque vente arrive seule dans « À expédier », avec l'acheteur, le montant et les cartes.`:'Colle ici l\'adresse de ton script Google (elle commence par https://script.google.com/macros/s/). Chaque vente arrivera ensuite toute seule.'}</div>${VMS.u?'<div class="essTwo"><button class="gradeBtn" id="vmGo">Vérifier maintenant</button><button class="gradeBtn" id="vmOff">Ne plus relier</button></div>':'<input id="vmU" class="grQ" placeholder="https://script.google.com/macros/s/…/exec" autocomplete="off" spellcheck="false"><button class="addInv" id="vmOn">Relier mes ventes</button>'}`;
const vmWait=()=>VMS.w.length?`<section class="essSec"><h2>Ventes à compléter <b>${VMS.w.length}</b></h2><div class="cmW">${VMS.w.map(w=>`<div><span><b>${esc(w.t)}</b><i>${w.x?'Vente annulée d\'après Vinted':`${eur(w.p)} · ${esc(w.by)} · avant le ${new Date(w.lim).toLocaleDateString('fr-FR',{day:'numeric',month:'long'})}`}</i>${w.x?'':`<i>${w.hs?'Pas dans ton stock':!w.b?'Les cartes arriveront avec le bordereau d\'envoi':`${w.ks.reduce((a,x)=>a+x[1],0)} sur ${w.n} articles reconnus : vérifie le prix des cartes`}</i>`}</span>${w.x?`<button class="pri" data-vmx="${esc(w.id)}">Remettre en stock</button>`:`<button class="pri" data-vmc="${esc(w.id)}">Choisir</button>`}<button data-vmi="${esc(w.id)}">Ignorer</button></div>`).join('')}</div></section>`:'';
document.addEventListener('click',e=>{const T=q=>e.target.closest(q);let b;
  if(T('#vmOn')){const u=$('#vmU').value.trim();if(!vmUrlOk(u)){toast('Adresse non valide : elle finit par /exec');return}VMS.u=u;VMS.ut=Date.now();VMS.t0=VMS.t0||Date.now()-5*DAY;VMS.err='';VMS.ok=0;vmSave();syncSoon();vsSheet();vmPull();return}
  if(T('#vmGo')){const s=$('#vmSt');if(s)s.textContent='Vérification…';vmPull();return}
  if(T('#vmOff')){VMS.u='';VMS.ut=Date.now();VMS.w=[];vmSave();syncSoon();vsSheet();return}
  if(b=T('[data-vmi]')){VMS.done[b.dataset.vmi]=Date.now();VMS.w=VMS.w.filter(x=>x.id!==b.dataset.vmi);vmSave();syncSoon();invView();return}
  if(b=T('[data-vmx]')){const w=VMS.w.find(x=>x.id===b.dataset.vmx);if(w){VMS.done[w.id]=Date.now();VMS.w=VMS.w.filter(x=>x!==w);vmSave();essUndo(essG(w.x));invView();toast('Cartes remises en stock')}return}
  if(b=T('[data-vmc]')){const w=VMS.w.find(x=>x.id===b.dataset.vmc);if(!w)return;essLot('sell');for(const[k,q]of w.ks)LOT.sel.set(k,q);LOT.vm=w.id;LOT.lid=w.lid;LOT.vt=vsK(w.t)+'|'+w.p;LOT.sh='pack';LOT.o={vm:w.id,d:w.d,sht:{pack:w.d},lim:w.lim};$('#elP').value=ieNum(w.p);$('#elB').value=w.by;elDraw()}});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&Date.now()-VMS.ok>6e4)vmPull()});setInterval(()=>{if(document.visibilityState==='visible')vmPull()},5*6e4);
/* ---------- Prix d'achat estimés : la liste à corriger, les plus chers d'abord ---------- */
const pdRows=()=>{const G=new Map();for(const i of inv)if(pdEst(i)){const k=i.lotv||i.k;(G.get(k)||G.set(k,[]).get(k)).push(i)}return [...G.values()].map(g=>g[0].lotv?inv.filter(i=>i.lotv===g[0].lotv):g).sort((a,b)=>pdT(b)-pdT(a))},pdT=g=>g.reduce((a,i)=>a+(i.paid||0)*(i.lotv?i.q:1),0);
function pdBar(){const n=inv.filter(pdEst).length;return n?`<button class="essBar" data-pdv="1"><span><b>${n} prix d'achat estimé${n>1?'s':''}</b><i>Calculés d'après un total de lot, pas tapés par toi</i></span><em>Vérifier</em></button>`:''}
let PDN=40;function pdSheet(){const L=pdRows();gSheet(`<h2>Prix d'achat à vérifier</h2><div class="small">Ces prix viennent d'un total réparti selon la cote. Tape le vrai prix quand tu le connais : il est enregistré tout de suite et ne sera plus jamais recalculé.</div>
  <div class="cmL">${L.slice(0,PDN).map(g=>{const i=g[0],t=g.length>1;return `<div class="cmI">${essImg(i)}<div style="flex:1"><b>${t?`Lot vendu de ${g.length} cartes`:esc(i.fr||i.n)}</b><i>${t?g.map(x=>esc(x.fr||x.n)).join(', '):esc(i.pr||i.no)+(i.gr?' · '+esc(grTxt(i)):'')+(i.q>1?' · prix pour 1 (tu en as '+i.q+')':'')}</i><i>${i.st==='vendu'?`vendu${t?'':'e'} ${eur(g.reduce((a,x)=>a+(x.sp||0)*x.q,0))}`:`cote ${i.price!=null?eur(VP(i)):'?'}`}</i></div><div class="eu pdE"><input data-pdk="${esc(t?i.lotv:i.k)}" inputmode="decimal" autocomplete="off" value="${ieNum(pdT(g))}" aria-label="Prix d'achat"><span>€</span></div></div>`}).join('')||'<div class="msg"><b>Tout est vérifié</b></div>'}</div>
  ${L.length>PDN?`<button class="sec" id="pdMore" style="width:100%">Voir les suivantes (${L.length-PDN})</button>`:''}${L.length?`<button class="sec" id="pdAll" style="width:100%">Tous ces prix me conviennent</button>`:''}<button class="close" data-gclose="1">Fermer</button>`)}
document.addEventListener('change',e=>{const k=e.target.dataset?.pdk;if(!k)return;const v=parseEur(e.target.value);if(v==null||v<0)return;const g=inv.filter(i=>i.lotv===k);
  if(g.length>1)essSplit(v,g.map(i=>({i,q:i.q}))).forEach((p,j)=>{g[j].paid=Math.round(p/g[j].q*1e4)/1e4;delete g[j].pe;g[j].u=Date.now()});else{const i=g[0]||inv.find(x=>x.k===k);if(!i)return;i.paid=v;delete i.pe;i.u=Date.now()}saveInv();e.target.closest('.cmI').classList.add('ok');toast('Prix d\'achat enregistré')});
document.addEventListener('click',e=>{if(e.target.closest('[data-pdv]')){PDN=40;pdSheet();return}if(e.target.closest('#pdMore')){PDN+=60;pdSheet();return}
  if(e.target.closest('#pdAll')){const b=e.target.closest('#pdAll');if(!b.dataset.ok){b.dataset.ok=1;b.textContent='Confirmer : ne plus les signaler';return}for(const i of inv)if(pdEst(i)){delete i.pe;i.u=Date.now()}saveInv();gClose();if(tab==='inv')invView()}});
/* ---------- Vendues : une ligne par vente (ou par lot) ---------- */
const essG=k=>{const i=inv.find(x=>x.k===k);return !i?[]:i.lotv?SOLD().filter(x=>x.lotv===i.lotv):[i]};
const gSum=(g,f)=>g.reduce((a,i)=>a+f(i),0),gBen=g=>g.every(i=>i.paid!=null)?gSum(g,profit):null;
function essSold(all){const G=essGrp(all).map(g=>({g,i:g[0],b:gBen(g)})),c={t:(a,b)=>(b.i.d||b.i.t)-(a.i.d||a.i.t),b:(a,b)=>(b.b??-1e9)-(a.b??-1e9),n:(a,b)=>(a.i.fr||a.i.n).localeCompare(b.i.fr||b.i.n,'fr')}[isf.sort];G.sort(c||((a,b)=>b.i.d-a.i.d));
  $('#iTot').innerHTML='';$('#iList').innerHTML=G.length?`<div class="essL">${G.slice(0,400).map(({g,i,b})=>`<div class="it essR" data-k="${esc(i.k)}"><button class="lnk" data-essv="${esc(i.k)}">${essImg(i)}<span class="b"><b class="nm">${essNm(g)}</b><span class="st">${g.length>1?g.map(y=>esc(y.fr||y.n)).join(', '):essSub(i)}</span><span class="st">${new Date(i.d||i.t).toLocaleDateString('fr-FR')}${i.buyer?' · '+esc(i.buyer):''}${shOf(i)!=='paid'?' · '+({pack:'à expédier',sent:'expédiée',recv:'reçue'})[shOf(i)]:''}</span></span>
    <span class="p"><b>${eur(gSum(g,x=>(x.sp||0)*x.q))}</b><span class="${b==null?'warnc':b>=0?'okc':'koc'}">${b==null?'achat ?':(g.some(pdEst)?'≈ ':'')+(b>=0?'+':'')+eur(b)}</span></span></button></div>`).join('')}</div>`:'<div class="msg">Aucune vente.</div>'}
function essSale(k){const g=essG(k),i=g[0];if(!i)return;const b=gBen(g),c=g.every(x=>x.paid!=null)?gSum(g,x=>x.paid*x.q):null;
  gSheet(`<h2>${g.length>1?essNm(g):'Vente'}</h2>${g.map(x=>`<div class="vtH">${essImg(x)}<div><b>${esc(x.fr||x.n)}${x.q>1?' × '+x.q:''}</b><span>${esc(x.pr||x.no)}${x.gr?' · '+esc(grTxt(x)):''}${g.length>1?` · part ${eur(x.sp*x.q)}`:''}</span></div></div>`).join('')}
  <div class="edg2"><label>Prix payé par l'acheteur<div class="eu"><input id="esP" inputmode="decimal" autocomplete="off" value="${ieNum(gSum(g,x=>(x.sp||0)*x.q))}"><span>€</span></div></label><label>Ton prix d'achat<div class="eu"><input id="esA" inputmode="decimal" autocomplete="off" placeholder="à renseigner" value="${c!=null?ieNum(c):''}"><span>€</span></div></label></div>
  <div class="small">${b!=null?`Bénéfice : <b class="${b>=0?'okc':'koc'}">${eur(b)}</b>`:'Mets ton prix d\'achat pour connaître le bénéfice.'}${gSum(g,x=>x.fee||0)?` · frais ${eur(gSum(g,x=>x.fee||0))}`:''}</div>
  <button class="addInv" id="esOk" data-k="${esc(k)}">Enregistrer</button><div class="essTwo"><button class="gradeBtn" id="esR" data-k="${esc(k)}">🧾 Reçu de vente</button><button class="gradeBtn" id="esU" data-k="${esc(k)}">↩ Annuler la vente</button></div><button class="close" data-gclose="1">Fermer</button>`)}
function essUndo(g){for(const i of g){const s=inv.find(x=>x.k===i.from&&x.st!=='vendu');if(s){s.q+=i.q;s.u=Date.now()}else{const {sp,fee,plat,d,from,sh,sht,buyer,lotv,ask,fac,vm,vt,lim,...rest}=i,k=from||invKey(i.id,i.lang,i.lab);inv.unshift({...rest,k,st:'stock',t:Date.now(),u:Date.now()});delete invDel[k]}delItem(i)}saveInv()}
/* ---------- Bilan simple ---------- */
// Ce qui se vend le mieux : par série, avec le délai moyen entre la mise en ligne et la vente
function essBest(V){if(V.length<5)return '';const m=new Map();for(const i of V){const k=i.gr?'Gradées':i.lang==='ja'?'Japonaises':i.lang==='en'?'Anglaises':i.sn||'Autres',r=m.get(k)||m.set(k,{n:0,ca:0,d:[]}).get(k);r.n+=i.q;r.ca+=(i.sp||0)*i.q;if(i.pub?.v&&i.d>i.pub.v)r.d.push((i.d-i.pub.v)/DAY)}
  const on=k=>STK().filter(i=>i.pub?.v&&(i.gr?'Gradées':i.lang==='ja'?'Japonaises':i.lang==='en'?'Anglaises':i.sn||'Autres')===k).reduce((a,i)=>a+i.q,0);
  return `<div class="statB"><h3>Ce qui se vend le mieux</h3><table class="stt"><tr><th>Cartes</th><th>Vendues</th><th>Reste</th><th>Reçu</th></tr>${[...m].sort((a,b)=>b[1].ca-a[1].ca).slice(0,6).map(([k,r])=>`<tr><td>${esc(k)}</td><td>${r.n}</td><td>${on(k)}</td><td>${eur(r.ca)}</td></tr>`).join('')}</table>${(L=>L.length?`<div class="small">Délai moyen pour vendre : ${(d=>d<1?'moins d\'un jour':Math.round(d)+' jour'+(Math.round(d)>1?'s':''))(L.reduce((a,b)=>a+b,0)/L.length)}.</div>`:'')([...m.values()].flatMap(r=>r.d))}</div>`}
function essBilan(){const S=STK(),V=SOLD(),mk=d=>{const x=new Date(d);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')},M={};
  for(const i of V){const r=M[mk(i.d||i.t)]||(M[mk(i.d||i.t)]={ca:0,b:0,n:0});r.ca+=(i.sp||0)*i.q;r.n+=i.q;if(i.paid!=null)r.b+=profit(i)}
  const W=V.filter(i=>i.paid!=null),no=essGrp(V.filter(i=>i.paid==null)),ben=gSum(W,profit),cost=gSum(W,i=>i.paid*i.q),ca=gSum(V,i=>(i.sp||0)*i.q),sp=S.filter(i=>i.paid!=null),ps=gSum(sp,i=>i.paid*i.q),val=gSum(S,i=>(VP(i)||0)*i.q),vs=gSum(sp,i=>(VP(i)||0)*i.q),cm=mk(Date.now()),T=M[cm]||{ca:0,b:0,n:0};
  $('#bTot').innerHTML=`<div class="hero"><span class="hk">Bénéfice total</span><span class="hv ${ben<0?'koc':''}" data-to="${ben}">${eur(ben)}</span><span class="hp">Ce mois-ci : ${eur(T.b)} · ${T.n} carte${T.n>1?'s':''} vendue${T.n>1?'s':''}</span></div>`;
  const l6=[...Array(6)].map((_,j)=>{const x=new Date();x.setDate(1);x.setMonth(x.getMonth()-5+j);return mk(x)}),mx=Math.max(1,...l6.map(k=>Math.abs(M[k]?.b||0))),row=(a,b,c='')=>`<div class="row2"><span>${a}</span><b class="${c}">${b}</b></div>`;
  $('#bList').innerHTML=`${no.length?`<button class="essBar" data-essgo="nopd"><span><b>${no.length} vente${no.length>1?'s':''} sans prix d'achat</b><i>Pas compté dans le bénéfice</i></span><em>Compléter</em></button>`:''}${(n=>n?`<button class="essBar" data-pdv="1"><span><b>Bénéfice approximatif</b><i>${n} carte${n>1?'s':''} vendue${n>1?'s ont':' a'} un prix d'achat estimé</i></span><em>Vérifier</em></button>`:'')(V.filter(pdEst).length)}
  <div class="statB"><h3>Ventes</h3>${row('Reçu des acheteurs',eur(ca))}${row('Prix d\'achat de ces cartes',eur(cost))}${gSum(V,i=>i.fee||0)?row('Frais',eur(gSum(V,i=>i.fee||0))):''}${row('Bénéfice',eur(ben),ben>=0?'okc':'koc')}${cost?row('Marge',Math.round(ben/cost*100)+' %'):''}</div>
  <div class="statB"><h3>Stock actuel</h3>${row('Valeur au prix du marché',eur(val))}${row('Payé pour ces cartes',eur(ps))}${sp.length?row('Bénéfice possible',eur(vs-ps),vs>=ps?'okc':'koc'):''}${S.length>sp.length?`<div class="small">${S.length-sp.length} carte${S.length-sp.length>1?'s':''} sans prix d'achat, pas comptée${S.length-sp.length>1?'s':''} dans le bénéfice possible.</div>`:''}</div>
  ${essBest(V)}<div class="statB"><h3>Bénéfice des 6 derniers mois</h3><div class="mbars">${l6.map(k=>{const b=M[k]?.b||0;return `<div><b style="font-size:11px">${b?Math.round(b)+' €':''}</b><i class="${b<0?'neg':''}" style="height:${Math.max(2,Math.abs(b)/mx*80)}%"></i><span>${new Date(k+'-01').toLocaleDateString('fr-FR',{month:'short'})}</span></div>`}).join('')}</div></div>
  <div class="statB"><h3>Par mois</h3>${Object.keys(M).length?`<table class="stt"><tr><th>Mois</th><th>Ventes</th><th>Bénéfice</th></tr>${Object.keys(M).sort().reverse().map(k=>`<tr><td>${new Date(k+'-01').toLocaleDateString('fr-FR',{month:'long',year:'numeric'})}</td><td>${eur(M[k].ca)}</td><td class="${M[k].b>=0?'okc':'koc'}">${eur(M[k].b)}</td></tr>`).join('')}</table>`:'<div class="small">Aucune vente pour l\'instant.</div>'}</div><button class="lnk2" id="compCsv">⬇ Exporter mes ventes</button>`}
document.addEventListener('input',e=>{if(!LOT)return;if(e.target.id==='elQ'){LOT.q=e.target.value;elDraw()}else if(e.target.id==='elP')elSum()});
document.addEventListener('change',e=>{if(!LOT)return;const t=e.target,k=t.dataset?.elk||t.dataset?.elq;if(!k)return;
  const row=t.closest('.asR'),q=+(row.querySelector('[data-elq]')?.value||1);if(t.dataset.elk&&!t.checked)LOT.sel.delete(k);else{LOT.sel.set(k,q);row.querySelector('[data-elk]').checked=true}elSum()});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='eaP'){e.preventDefault();$('#eaOk').click()}});
document.addEventListener('click',e=>{const T=q=>e.target.closest(q);let b;
  if(b=T('[data-esslot]')){essLot(b.dataset.esslot);return}
  if(T('#elOk')){if(LOT)elSave();return}
  if(b=T('#eaOk')){const i=inv.find(x=>x.k===b.dataset.k),p=parseEur($('#eaP').value);if(p==null||p<0){$('#eaP').focus();toast('Tape le prix payé (0 si on te l\'a donnée)');return}if(i){essPaid(i,+b.dataset.q,p);saveInv()}gClose();toast('✓ Prix d\'achat enregistré');return}
  if(b=T('#eaLot')){blAdd(b.dataset.k,+b.dataset.q);gClose();toast('Lot commencé : ajoute les autres cartes, puis va dans Stock');return}
  if(b=T('[data-essship]')){const g=essG(b.dataset.essship).filter(i=>shOf(i)===shOf(inv.find(x=>x.k===b.dataset.essship)));for(const i of g)shAdvance(i.k);if(tab==='inv')invList();return}
  if(b=T('[data-essv]')){essSale(b.dataset.essv);return}
  if(b=T('#esOk')){const g=essG(b.dataset.k),p=parseEur($('#esP').value),t=$('#esA').value.trim(),a=t?parseEur(t):null;if(p==null||p<0||(t&&!(a>=0))){toast('Prix invalide');return}
    const L=g.map(i=>({i,q:i.q}));if(Math.abs(p-gSum(g,x=>(x.sp||0)*x.q))>.004)essSplit(p,L).forEach((v,j)=>g[j].sp=Math.round(v/g[j].q*1e4)/1e4);
    const c=g.every(x=>x.paid!=null)?gSum(g,x=>x.paid*x.q):null;if(a!=null&&(c==null||Math.abs(a-c)>.004))essSplit(a,L).forEach((v,j)=>g[j].paid=Math.round(v/g[j].q*1e4)/1e4);
    g.forEach(i=>i.u=Date.now());saveInv();gClose();tab==='bilan'?essBilan():invList();toast('✓ Vente mise à jour');return}
  if(b=T('#esR')){const g=essG(b.dataset.k);gClose();g.length>1?printFacGroup(g):printFac(g[0]);return}
  if(b=T('#esU')){if(!b.classList.contains('arm')){b.classList.add('arm');b.textContent='Confirmer l\'annulation';setTimeout(()=>{if(b.isConnected){b.classList.remove('arm');b.textContent='↩ Annuler la vente'}},3000);return}essUndo(essG(b.dataset.k));gClose();invList();toast('↩ Vente annulée : remise en stock');return}
});
// Fiche prix : le prix du marché d'abord, puis le prix selon l'état
function essPrice(d,c,st){const P=e=>Math.round(d.price*sellPct(e))/100;
  return `<div class="essPx c-${d.conf}">${RES&&RES.list.length>1&&RES.list.some(o=>o.id===c.id)&&!st.hint?`<div class="ambW">⚠️ ${RES.list.length} cartes ont ce numéro : vérifie la photo</div>`:''}
    <span class="k">Prix du marché</span><b class="px">${eur(d.price)}</b><span class="pill p-${d.conf}"><i></i>${CONF[d.conf]}</span>
    <div class="etT">Selon l'état de ta carte</div><div class="etRow">${['NM','EX','GD','LP','PL','PO'].map(e=>`<span><b>${e}</b> ${eur(P(e))}</span>`).join('')}</div><div class="why">${esc(d.why)}</div></div>`}
function essCardBtns(c,v){return `<button class="addInv" data-inv="1">＋ Ajouter à mon stock</button>
    <div class="essTwo"><button class="gradeBtn" data-essgr="${esc(c.id)}">💎 Ajouter en gradée</button><button class="gradeBtn" data-grade="1">Prix des gradées</button></div>
    <div class="btns"><a href="${esc(cmLink(v?.pid,c.cmName||c.name))}" target="_blank" rel="noopener">Vendeurs ${L().code} Cardmarket</a></div>`}
document.addEventListener('change',e=>{if(e.target.id==='fullOn'){ls.set('fullApp',e.target.checked);location.reload()}});
const profit=i=>((i.sp||0)-(i.paid||0))*i.q-(i.fee||0);
$('#iMode').addEventListener('click',e=>{if(e.target.closest('[data-imore]')){imOpen=!imOpen;invView();return}const b=e.target.closest('[data-im]');if(!b)return;imOpen=false;isf.mode=b.dataset.im;isf.sort='t';invView()});
$('#iList').addEventListener('click',e=>{const b=e.target.closest('[data-sv]');if(b){isf.sv=b.dataset.sv;invList()}});
$('#iLang').addEventListener('click',e=>{const b=e.target.closest('[data-il]');if(!b)return;isf.lang=b.dataset.il;invView()});
$('#iSt').addEventListener('click',e=>{const b=e.target.closest('[data-is]');if(!b)return;isf.st=b.dataset.is;invView()});
$('#iCl').addEventListener('change',e=>{isf.cl=e.target.value;if(isf.cl!=='all'&&isf.cl!=='none')isf.sort='r';invView()});
$('#iQ').addEventListener('input',e=>{isf.q=e.target.value;invList()});
$('#iSort').addEventListener('change',e=>{isf.sort=e.target.value;invList()});
$('#iAdd').addEventListener('click',()=>{if(ESS&&isf.gk==='gr'){GRF={co:ls.get('grCo','PSA'),n:'',l0:LANG,lang:LANG};grForm();return}setTab('recherche');padMode(true);input='';fresh=false;show();idle()});
$('#iTot').addEventListener('click',e=>{if(e.target.closest('[data-unr]')){isf.cl='none';isf.st='all';invView()}});
function delItem(i){inv=inv.filter(x=>x!==i);invDel[i.k]=Date.now();delPut()}
$('#iList').addEventListener('click',e=>{
  if(e.target.closest('.ie,.isel,.iselBar'))return;
  const row=e.target.closest('[data-k]');if(!row)return;
  if(iselOn&&!DESK&&isf.mode==='stock'&&!e.target.closest('[data-q]')){const k=row.dataset.k;isel.has(k)?isel.delete(k):isel.add(k);row.classList.toggle('sel',isel.has(k));row.querySelector('.fck')?.classList.toggle('on',isel.has(k));iselRefresh();return}
  const i=inv.find(x=>x.k===row.dataset.k);if(!i)return;
  const aq=e.target.closest('[data-adq]');if(aq){invEdit(aq.dataset.adq);adSheet(aq.dataset.adq);return}
  const ub=e.target.closest('[data-undo]');
  if(ub){
    if(!ub.classList.contains('arm')){ub.classList.add('arm');ub.textContent='Annuler ?';setTimeout(()=>{if(ub.isConnected){ub.classList.remove('arm');ub.textContent='↩ Annuler'}},2500);return}
    const s=inv.find(x=>x.k===i.from&&x.st!=='vendu');
    if(s){s.q+=i.q;s.u=Date.now()}
    else{const {sp,fee,plat,d,from,...rest}=i;inv.unshift({...rest,k:i.from||invKey(i.id,i.lang,i.lab),st:'stock',q:i.q,t:Date.now(),u:Date.now()});delete invDel[i.from]}
    delItem(i);saveInv();invList();toast('↩ Vente annulée : carte remise en stock');return;
  }
  const qb=e.target.closest('[data-q]');
  if(qb){
    if(+qb.dataset.q<0&&i.q===1){
      if(!qb.classList.contains('arm')){qb.classList.add('arm');qb.textContent='✕';setTimeout(()=>{if(qb.isConnected){qb.classList.remove('arm');qb.textContent='−'}},2500);return}
      delItem(i);
    }else{i.q+=+qb.dataset.q;i.u=Date.now()}
    saveInv();invList();return;
  }
  if(e.target.closest('img[data-z]'))return;
  if(i.st==='vendu')return;
  if(e.target.closest('[data-open]')){const o=e.target.closest('[data-open]');showCard(o.dataset.open,o.dataset.l);return}
  invEdit(i.k);
});

/* Fiche d'une carte du stock : quantité, statut, état, rangement, prix, vente */
let edK=null,edSell=false;
function invEdit(k){if(USER)return colEdit(k);edK=k;edSell=false;delete $('#invEd').dataset.ad;drawEd();$('#invSheet').hidden=false}
// Frise des étapes de vente : où en est la carte, et un bouton pour l'étape suivante
function saleSteps(i){if(i.st==='vendu'||stOf(i)==='garde')return '';
  const S=[['📦','En stock',true,''],...(i.gr?[]:[['📸','Photos',hasPh(i)||!!i.pub?.v,`data-phgal="${esc(i.k)}"`]]),['🏷️','En vente',stOf(i)==='vente',`data-est="vente"`],['🌍','Publiée',!!i.pub?.v,`data-annpub="${esc(i.k)}"`],['💶','Vendue',false,'data-edsell="1"']];
  const cur=S.findIndex(x=>!x[2]);
  return `<div class="steps" role="list">${S.map(([ic,l,ok,a],n)=>`<button role="listitem" class="stp${ok?' ok':''}${n===cur?' cur':''}" ${n===cur?a:'disabled'} ${n===cur?`aria-label="Étape suivante : ${l}"`:''}><span class="sd">${ok?'✓':ic}</span><span class="sl">${l}</span></button>`).join('')}</div>${cur>=0?`<div class="stNext">Étape suivante : <b>${S[cur][1]}</b> · touche-la ci-dessus</div>`:''}`}
function drawEd(){
  const i=inv.find(x=>x.k===edK);if(!i){$('#invSheet').hidden=true;return}
  const st=stOf(i),cls=classeurs(),mar=i.price!=null&&i.paid!=null?(VP(i)-i.paid)*i.q:null;
  $('#invEd').innerHTML=`
  <div class="edh">${imgTag({id:i.id,no:i.no,sid:i.sid,image:i.img,lang:i.lang},'ph1')}<div class="b">
    <div class="nm">${esc(i.n)}</div>${i.fr?`<div class="fr">≈ ${esc(i.fr)}</div>`:''}
    <div class="st"><span class="ilg ${esc(i.lang)}">${LANGS[i.lang]?.code||esc(i.lang)}</span>${esc(i.lang==='ja'?i.sid+(i.sn?' · '+i.sn:''):i.sn)} · ${esc(i.pr||i.no)}${i.lab?' · '+esc(i.lab):''}</div>
    <div class="edp"><span>Marché <b>${i.price?eur(VP(i)):'—'}</b>${DMG(i)&&i.price?` <s>${eur(i.price)}</s>`:''}</span>${mar!=null?`<span>Marge <b class="${mar>=0?'okc':'koc'}">${eur(mar)}</b></span>`:''}</div></div></div>
  ${saleSteps(i)}
  ${i.gr?'':i.pub?.v&&!hasPh(i)?`<button class="lnk" data-phgal="${esc(i.k)}">Ajouter ma photo (utile pour un lot)</button>`:`<div class="edPh ${hasPh(i)?'ok':''}">${hasPh(i)?`<div class="edPhT">Photos Vinted prêtes <i>${i.ph.b?'recto, verso et coins':'photo + 4 coins'} · ${ago(i.ph.t)}</i></div><div class="srow"><button class="sec edPhB" data-phdir="${esc(i.k)}" style="flex:2;margin:0">📁 Dossier photos</button><button class="sec" data-phopen="${esc(i.k)}" style="flex:1;margin:0">Voir</button></div><button class="lnk" data-phgal="${esc(i.k)}">↺ Changer la photo (galerie)</button>`
    :`<div class="edPhT">Pas encore de photos <i>${phReq()?'obligatoires pour la mettre en vente':'le recto suffit : les 4 coins sont faits tout seuls'}</i></div><div class="srow"><button class="sec edPhB" data-phgal="${esc(i.k)}" style="flex:2;margin:0">🖼️ Ma galerie</button><button class="sec" data-phshoot="${esc(i.k)}" style="flex:1;margin:0">📸 Prendre</button></div>`}</div>`}
  ${gdBox(i)}
  <div class="edrow"><label>Quantité</label><div class="qty big"><button data-eq="-1">−</button><b>${i.q}</b><button data-eq="1">+</button></div></div>
  <div class="edsec">État</div><div class="chips wrap">${ETATS.map(([k,l])=>`<button data-eet="${k}" class="${i.et===k?'on':''}" title="${l}">${k}</button>`).join('')}</div>
  ${DMG(i)?`<div class="note" style="color:var(--warn)">État ${esc(i.et)} : revente à ${sellPct(i.et)} % de la cote (${eur(i.price)} → ${eur(VP(i))}).</div>`:''}
  <div class="edsec">Prix</div>
  <div class="edg2"><label>Payé (pièce)<div class="eu"><input id="edPaid" inputmode="decimal" placeholder="—" value="${nEur(i.paid)}"><span>€</span></div></label>
  <label>Prix de vente affiché<div class="eu"><input id="edVp" inputmode="decimal" placeholder="${autoP(i)!=null?'auto '+nEur(autoP(i)):'—'}" value="${nEur(i.vp)}"><span>€</span></div></label></div>
  ${(()=>{const v=saleP(i);if(!v)return '';const nv=netOf('Vinted',v),ne=netOf('eBay',v);const mv=i.paid!=null?nv-i.paid:null,me=i.paid!=null?ne-i.paid:null;
    return `<div class="netRow"><span>Net Vinted <b>${eur(nv)}</b>${mv!=null?` <i class="${mv>=0?'okc':'koc'}">(${mv>=0?'+':''}${eur(mv)})</i>`:''}</span><span ${useEbay?'':'hidden'}>Net eBay <b>${eur(ne)}</b>${me!=null?` <i class="${me>=0?'okc':'koc'}">(${me>=0?'+':''}${eur(me)})</i>`:''}</span></div>`})()}
  ${st==='vente'?`<label class="edl">En vente sur<select id="edPlat"><option value="">—</option>${(useEbay?['Vinted','eBay','Vinted + eBay']:['Vinted']).map(p=>`<option ${i.plat===p?'selected':''}>${p}</option>`).join('')}</select></label>`:''}
  <div class="edsec">Carte gradée</div>
  ${i.gr?`<div class="edg3" style="grid-template-columns:1fr 80px 1fr"><select id="grCo">${GCOS.map(x=>`<option ${i.gr.co===x?'selected':''}>${x}</option>`).join('')}</select><input id="grN" inputmode="decimal" placeholder="Note" value="${esc(i.gr.n||'')}"><input id="grCert" placeholder="N° certificat" value="${esc(i.gr.cert||'')}"></div>
  <div class="edg2"><label>Cote gradée (pièce)<div class="eu"><input id="grV" inputmode="decimal" placeholder="à saisir" value="${i.gr.v!=null?String(i.gr.v).replace('.',','):''}"><span>€</span></div></label><label>&nbsp;<button class="sec" id="grLinks" style="margin:0;height:44px">💎 Voir les ventes</button></label></div>
  <button class="sec" id="grOff" style="margin-top:6px">Ce n'est pas une carte gradée</button>`
  :`<button class="sec" id="grOn" style="margin-top:4px">💎 C'est une carte gradée (PSA, CGC, PCA…)</button>`}
  <div class="edsec">Statut</div><div class="chips wrap">${Object.entries(STATUS).map(([k,l])=>`<button data-est="${k}" class="${st===k?'on':''}">${l}</button>`).join('')}</div>
  <label class="edl">Acheté où ?<input id="edSrc" list="srcList" placeholder="brocante, boutique, live, particulier…" value="${esc(i.src||'')}" autocomplete="off"></label>
  <datalist id="srcList">${[...new Set(['Brocante','Boutique','Live','Particulier','Vinted','Cardmarket','Leboncoin',...inv.map(x=>x.src).filter(Boolean)])].map(x=>`<option value="${esc(x)}">`).join('')}</datalist>
  <label class="edl">Acheté le<input id="edBd" type="date" value="${new Date(i.bd||i.t||Date.now()).toISOString().slice(0,10)}"></label>
  <label class="edl">Note<input id="edNote" placeholder="ex. petit défaut au dos, toploader…" value="${esc(i.note||'')}"></label>
  ${edSell?sellForm(i):`<button class="addInv" id="edSellBtn">💶 Vendre${i.q>1?' (une partie ou tout)':''}</button>`}
  <button class="sec" id="edAd" style="width:100%;margin-top:8px">📝 Créer l'annonce ${useEbay?'Vinted / eBay':'Vinted'}</button>
  <button class="sec" data-chist="${esc(i.k)}" style="width:100%;margin-top:8px">📜 Historique et preuves</button>
  <div class="btns" style="margin-top:10px"><a href="#" class="alt" id="edOpen" onclick="return false">Fiche prix</a><a href="#" class="alt danger" id="edDel" onclick="return false">Supprimer</a></div>
  <button class="close" id="edClose">Fermer</button>`;
}
function sellForm(i){
  const p=saleP(i);
  return `<div class="sellf"><div class="edsec" style="margin-top:0">Enregistrer une vente</div>
  <div class="edg2"><label>Quantité vendue<select id="sQ">${Array.from({length:i.q},(_,n)=>`<option ${n?'':'selected'}>${n+1}</option>`).join('')}</select></label>
  <label>Prix de vente (pièce)<div class="eu"><input id="sP" inputmode="decimal" value="${p?nEur(p):''}"><span>€</span></div></label>
  <label>Plateforme<select id="sPl">${PLATS_().map(x=>`<option ${(i.plat||'Vinted').startsWith(x)?'selected':''}>${x}</option>`).join('')}</select></label>
  <label>Frais plateforme (total)<div class="eu"><input id="sF" inputmode="decimal" value="${String(feeOf((i.plat||'Vinted').split(' ')[0],p||0)).replace('.',',')}"><span>€</span></div></label></div>
  <label class="edl">Acheteur (pseudo Vinted ou nom, pour le reçu)<input id="sB" autocomplete="off" placeholder="facultatif"></label>
  <div class="small" id="sNet"></div>
  <div class="srow"><button class="addInv" id="sOk" style="flex:2">✓ Valider la vente</button><button class="sec" id="sNo" style="flex:1;margin:0">Annuler</button></div></div>`;
}
const touch=i=>{i.u=Date.now();saveInv()};
// Vente : frais recalculés selon la plateforme, la quantité et le prix
function sellCalc(){const i=inv.find(x=>x.k===edK);if(!i||!$('#sP'))return;const n=+$('#sQ').value,sp=parseEur($('#sP').value)||0,pl=$('#sPl').value;
  if(!$('#sF').dataset.manual)$('#sF').value=String(feeOf(pl,sp*n)).replace('.',',');
  const f=parseEur($('#sF').value)||0,net=sp*n-f;$('#sNet').innerHTML=`Tu touches <b>${eur(net)}</b>${i.paid!=null?` · bénéfice <b class="${net-i.paid*n>=0?'okc':'koc'}">${eur(net-i.paid*n)}</b>`:''}`}
$('#invEd').addEventListener('input',e=>{if(e.target.id==='sF')e.target.dataset.manual='1';if(['sP','sF'].includes(e.target.id))sellCalc()});
$('#invEd').addEventListener('change',e=>{if(['sQ','sPl'].includes(e.target.id))sellCalc()});
$('#invEd').addEventListener('click',e=>{
  const i=inv.find(x=>x.k===edK);if(!i)return;const t=e.target;
  const q=t.closest('[data-eq]');if(q){const n=i.q+ +q.dataset.eq;if(n<1){toast('Pour retirer la carte : bouton Supprimer');return}i.q=n;touch(i);drawEd();return}
  const s=t.closest('[data-est]');if(s){if(s.dataset.est==='vente'&&!phGate(i,1)){$('#invSheet').hidden=true;return}i.st=s.dataset.est;touch(i);drawEd();return}
  const et=t.closest('[data-eet]');if(et){i.et=i.et===et.dataset.eet?undefined:et.dataset.eet;touch(i);drawEd();return}
  const cs=t.closest('[data-cs]');if(cs){const n=+cs.dataset.cs;if(!i.pg)i.pg=1;i.cs=i.cs===n?undefined:n;touch(i);drawEd();return}
  if(t.closest('#edFree')){const cl=$('#edCl').value.trim()||classeurs()[0]||'A';i.cl=cl;ls.set('lastCl',cl);Object.assign(i,nextSlot(cl,i));touch(i);drawEd();toast(`📒 ${locTxt(i)}`);return}
  if(t.closest('#grOn')){i.gr={co:'PSA',n:'10',cert:'',v:null};touch(i);drawEd();return}
  if(t.closest('#grOff')){delete i.gr;touch(i);drawEd();return}
  if(t.closest('#grLinks')){$('#invSheet').hidden=true;gradeSheet(grCtxOf(i));return}
  if(t.closest('#edSellBtn,[data-edsell]')){edSell=true;drawEd();sellCalc();$('#invEd .sellf')?.scrollIntoView({block:'nearest'});return}
  if(t.closest('#sNo')){edSell=false;drawEd();return}
  if(t.closest('#sOk')){
    const n=+$('#sQ').value,sp=parseEur($('#sP').value),fee=parseEur($('#sF').value)||0;
    if(sp==null){$('#sP').focus();toast('Indique le prix de vente');return}
    const {k,st,vp,...rest}=i; // le rangement est gardé : « Annuler la vente » remet la carte à sa place
    inv.unshift({...rest,k:'v|'+Date.now()+'|'+i.k,from:i.k,st:'vendu',sh:'pack',sht:{pack:Date.now()},q:n,sp,fee,plat:$('#sPl').value,buyer:($('#sB')?.value||'').trim(),d:Date.now(),t:Date.now(),u:Date.now()});
    if(n>=i.q)delItem(i);else{i.q-=n;i.u=Date.now()}
    saveInv();$('#invSheet').hidden=true;invList();
    toast(`💶 Vente enregistrée : ${eur(sp*n)}${i.paid!=null?` · bénéfice ${eur((sp-i.paid)*n-fee)}`:''}`);return;
  }
  if(t.closest('#edOpen')){$('#invSheet').hidden=true;showCard(i.id,i.lang);return}
  const d=t.closest('#edDel');if(d){if(!d.classList.contains('arm')){d.classList.add('arm');d.textContent='Confirmer la suppression';setTimeout(()=>{if(d.isConnected){d.classList.remove('arm');d.textContent='Supprimer'}},3000);return}delItem(i);saveInv();$('#invSheet').hidden=true;invList();toast('Carte retirée du stock');return}
  if(t.closest('#edClose')){$('#invSheet').hidden=true;invList()}
});
$('#invEd').addEventListener('change',e=>{
  const i=inv.find(x=>x.k===edK);if(!i)return;const id=e.target.id;
  if(id==='edCl'){const v=e.target.value.trim();if(v){i.cl=v;ls.set('lastCl',v);if(!i.pg)Object.assign(i,nextSlot(v,i))}else{delete i.cl;delete i.pg;delete i.cs}touch(i);drawEd()}
  else if(id==='edPg'){const v=parseInt(e.target.value);if(v>0){i.pg=v;delete i.cs}else delete i.pg;touch(i);drawEd()}
  else if(id==='edPaid'){i.paid=parseEur(e.target.value);touch(i);drawEd()}
  else if(id==='edVp'){i.vp=parseEur(e.target.value);touch(i)}
  else if(id==='edPlat'){i.plat=e.target.value||undefined;touch(i)}
  else if(id==='edNote'){i.note=e.target.value.trim()||undefined;touch(i)}
  else if(id==='edBd'){i.bd=e.target.value?new Date(e.target.value).getTime():undefined;touch(i)}
  else if(id==='edRate'){i.rate=e.target.value?+e.target.value:undefined;touch(i)}
  else if(id==='edSrc'){i.src=e.target.value.trim()||undefined;touch(i)}
  else if(id==='grCo'){i.gr.co=e.target.value;touch(i)}
  else if(id==='grN'){i.gr.n=e.target.value.trim();touch(i)}
  else if(id==='grCert'){i.gr.cert=e.target.value.trim();touch(i)}
  else if(id==='grV'){i.gr.v=parseEur(e.target.value);touch(i);drawEd()}
});
$('#invSheet').addEventListener('click',e=>{if(e.target.id==='invSheet'){$('#invSheet').hidden=true;invList()}});
/* ---------- Prix du stock : mise à jour automatique + cartes dont le prix a bougé ---------- */
// « ref » = prix au moment où tu as vu / réglé la carte ; une alerte apparaît dès que le prix
// du marché s'en éloigne d'au moins 15 % (et 0,30 €). Elle reste jusqu'à ce que tu l'aies traitée.
// La liste des cartes qui ont bougé se déduit du stock lui-même (prix actuel ≠ prix de référence) :
// elle est donc identique sur l'iPhone et le Mac, et une carte traitée (« Vu » / nouveau prix) ne revient plus.
try{localStorage.removeItem('moves')}catch(e){}
const MV_PCT=0.15,MV_EUR=0.3;
const moveOf=i=>{if(!i||i.st==='vendu'||i.gr||i.ref==null||i.price==null)return null;const d=Math.abs(i.price-i.ref);return i.ref>0&&d>=MV_EUR&&d/i.ref>=MV_PCT?{k:i.k,from:i.ref,to:i.price}:null};
const pct=(a,b)=>(b>a?'+':'')+Math.round((b/a-1)*100)+' %';
function notePrice(i,v,t){
  v=Math.round(v*100)/100;
  if(i.ref==null)i.ref=i.price??v;
  i.price=v;i.pt=t||Date.now();
}
const liveMoves=()=>STK().map(moveOf).filter(Boolean);
let refBusy=false;
async function refreshPrices(btn){
  const S=STK();if(refBusy||!S.length)return;refBusy=true;let done=0;
  if(btn)btn.disabled=true;
  const med=(p,s)=>{const xs=['trend','avg7','avg30'].map(k=>p?.[k+s]).filter(x=>x>0).sort((a,b)=>a-b);return xs.length?xs[Math.floor(xs.length/2)]:null};
  const q=S.map(i=>({k:i.k,id:i.id,lang:i.lang}));
  await Promise.all([0,1,2,3].map(async()=>{while(q.length){const c=q.shift();
    const r=await fetchCard(c.id,c.lang).catch(()=>null);const p=r?.d?.pricing?.cardmarket;
    const i=inv.find(x=>x.k===c.k);if(!i)continue; // la synchro a pu remplacer la fiche pendant l'attente
    if(p?.idProduct&&i.pid!==p.idProduct){i.pid=p.idProduct;i.u=Date.now()}
    const pr=/reverse/i.test(i.lab||'')?(med(p,'-holo')||med(p,'')):med(p,'');
    if(pr&&!i.gr)notePrice(i,pr);else if(pr){i.price=Math.round(pr*100)/100;i.pt=Date.now()}
    if(btn)btn.textContent=`↻ ${++done}/${S.length}`}}));
  ls.set('iRefT',Date.now());saveInv();
  refBusy=false;if(btn){btn.disabled=false;btn.textContent='↻ Prix'}
  if(tab==='inv')invList();
  const n=liveMoves().length;if(n)toast(`📊 ${n} prix de ton stock ont bougé : voir Mon stock`);else if(btn)toast('✓ Prix du stock à jour');
}
$('#iRef').addEventListener('click',()=>refreshPrices($('#iRef')));
// Téléphone : les outils secondaires du stock regroupés dans une seule feuille
$('#iTools').addEventListener('click',()=>gSheet(`<h2>Outils du stock</h2><div class="toolG">${(ESS?[['iLotA','🧺','Prix d\'achat d\'un lot','Un prix total, réparti entre les cartes cochées'],['iRef','↻','Mettre à jour les prix','Recharge la cote de toutes tes cartes'],['iCsv','⬇','Exporter en Excel','Tout ton stock dans un tableur']]:[['iRef','↻','Mettre à jour les prix','Recharge la cote de toutes tes cartes'],['iCsv','⬇','Exporter en Excel','Tout ton stock dans un tableur'],['iLab','🏷️','Étiquettes de prix','À imprimer pour tes classeurs'],['iVit','🛍️','Vitrine','Ta sélection à montrer à un client']]).map(([id,ic,t,d])=>`<button class="toolR" data-itool="${id}"><span class="ti">${ic}</span><span class="tt"><b>${t}</b><i>${d}</i></span></button>`).join('')}</div><button class="close" data-gclose="1">Fermer</button>`));
document.addEventListener('click',e=>{const b=e.target.closest('[data-itool]');if(!b)return;gClose();if(b.dataset.itool==='iLotA'){essLot('buy');return}$('#'+b.dataset.itool)?.click()});
function movesBar(){
  const L=liveMoves();if(!L.length)return '';
  const up=L.filter(m=>m.to>m.from).length,dn=L.length-up;
  return `<button class="mvb" id="mvOpen">${up?`<span class="okc">📈 ${up} en hausse</span>`:''}${dn?`<span class="koc">📉 ${dn} en baisse</span>`:''}<b>Ajuster mes prix ›</b></button>`;
}
function openMoves(){
  const L=liveMoves().sort((a,b)=>Math.abs(b.to-b.from)-Math.abs(a.to-a.from));
  if(!L.length){$('#invSheet').hidden=true;invList();return}
  edK=null;
  $('#invEd').innerHTML=`<h2>Prix qui ont bougé</h2><div class="small" style="margin:-6px 0 10px">Depuis la dernière fois que tu as vu ces cartes (écart d'au moins 15 %). Règle ton prix de vente ou marque comme vu.</div>`+
  L.map(m=>{const i=inv.find(x=>x.k===m.k),up=m.to>m.from,nv=Math.ceil(m.to*sellPct(i.et)/100*10)/10;
    return `<div class="it mv" data-mvk="${esc(m.k)}">${imgTag({id:i.id,no:i.no,sid:i.sid,image:i.img,lang:i.lang})}
    <div class="b"><div class="nm">${esc(i.fr||i.n)}</div><div class="st"><span class="ilg ${esc(i.lang)}">${LANGS[i.lang]?.code||esc(i.lang)}</span>${esc(i.pr||i.no)} · ${STATUS[stOf(i)]}${i.q>1?' · ×'+i.q:''}</div>
    <div class="st"><s>${eur(m.from)}</s> → <b class="${up?'okc':'koc'}">${eur(m.to)} (${pct(m.from,m.to)})</b>${i.vp!=null?` · ta vente : <b>${eur(i.vp)}</b>`:''}</div>
    <div class="srow" style="margin-top:6px"><button class="sec" data-mset="${nv}" style="flex:2;margin:0">Prix de vente → ${eur(nv)}</button><button class="sec" data-mok="1" style="flex:1;margin:0">✓ Vu</button></div></div></div>`}).join('')+
  `<div class="srow"><button class="addInv" id="mvAll" style="flex:2;margin:0">Tout mettre au nouveau prix (auto)</button><button class="sec" id="mvSeen" style="flex:1;margin:0">Tout marquer vu</button></div>
  <button class="close" id="mvClose">Fermer</button>`;
  $('#invSheet').hidden=false;
}
function ackMove(k,setVp){const i=inv.find(x=>x.k===k);if(!i)return;i.ref=i.price;i.rt=Date.now();if(setVp!=null){i.vp=setVp}i.u=Date.now()}
document.addEventListener('click',e=>{
  if(e.target.closest('#mvOpen')){openMoves();return}
  if($('#invSheet').hidden||edK)return;
  const row=e.target.closest('[data-mvk]');
  const s=e.target.closest('[data-mset]');if(s&&row){e.stopPropagation();const i=inv.find(x=>x.k===row.dataset.mvk);ackMove(row.dataset.mvk,+s.dataset.mset);saveInv();toast(`✓ ${i?.fr||i?.n||'Carte'} : prix de vente ${eur(+s.dataset.mset)}`);openMoves();return}
  if(e.target.closest('[data-mok]')&&row){e.stopPropagation();ackMove(row.dataset.mvk);saveInv();openMoves();return}
  if(e.target.closest('#mvAll')){let n=0;for(const m of liveMoves()){const i=inv.find(x=>x.k===m.k);ackMove(m.k);if(i){delete i.vp;i.u=Date.now()}n++}saveInv();toast(`✓ ${n} prix de vente mis à jour (prix automatique : suit la cote)`);openMoves();return}
  if(e.target.closest('#mvSeen')){for(const m of liveMoves())ackMove(m.k);saveInv();openMoves();return}
  if(e.target.closest('#mvClose')){$('#invSheet').hidden=true;invList()}
});
// Prix calculés chaque nuit par GitHub (prices.json du dépôt privé), lus au plus toutes les 3 h
async function pullServerPrices(){if(USER)return;
  if(Date.now()-ls.get('prT',0)<3*36e5)return;
  try{const r=await ghApi('prices.json',{headers:{Accept:'application/vnd.github.raw'}});if(!r.ok)return;const j=await r.json();ls.set('prT',Date.now());ls.set('prU',j.updated||0);ls.set('wishP',j.w||{});
    let ch=0;for(const i of STK()){const x=j.p?.[i.k];if(x&&x.t>(i.pt||0)){notePrice(i,x.p,x.t);ch++}}
    if(ch){saveInv();if(tab==='inv')invList();const n=liveMoves().length;if(n)toast(`📊 ${n} prix de ton stock ont bougé : voir Mon stock`)}
  }catch(e){}
}
// Export Excel (CSV, séparateur ; pour Excel français)
$('#iCsv').addEventListener('click',()=>{
  if(!inv.length){toast('Ton stock est vide');return}
  const q=v=>'"'+String(v??'').replace(/"/g,'""')+'"',n=v=>v==null?'':String(v).replace('.',',');
  const rows=[['Statut','Langue','Nom','Nom FR','Série','Code série','Numéro','Version','État','Gradée','Classeur','Page','Case','Quantité','Prix marché pièce (€)','Valeur pièce selon état (€)','Valeur totale (€)','Payé pièce (€)','Prix de vente affiché (€)','Vendu pièce (€)','Frais (€)','Bénéfice (€)','Plateforme','Date','Note']];
  const all=[...STK().sort(locCmp),...SOLD().sort((a,b)=>(a.d||a.t)-(b.d||b.t))];
  for(const i of all){const so=i.st==='vendu';rows.push([so?'Vendu':STATUS[stOf(i)].replace(/^\S+\s/,''),LANGS[i.lang]?.code||i.lang,i.n,i.fr||'',i.sn||'',i.sid||'',i.pr||i.no,i.lab||'',i.et||'',i.gr?`${i.gr.co} ${i.gr.n}${i.gr.cert?' #'+i.gr.cert:''}`:'',i.cl||'',i.pg||'',i.cs||'',i.q,n(i.price),n(VP(i)),n(i.price?Math.round(VP(i)*i.q*100)/100:null),n(i.paid),n(i.vp),so?n(i.sp):'',so?n(i.fee||0):'',so&&i.paid!=null?n(Math.round(profit(i)*100)/100):'',i.plat||'',new Date(so?(i.d||i.t):i.t).toLocaleDateString('fr-FR'),i.note||''])}
  const csv='\ufeff'+rows.map(r=>r.map(q).join(';')).join('\r\n');
  const blob=new Blob([csv],{type:'text/csv'}),a=document.createElement('a');
  a.href=URL.createObjectURL(blob);a.download=`pokealex-stock-${new Date().toISOString().slice(0,10)}.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
  toast('⬇ Fichier Excel créé');
});
// Sauvegarde / restauration du stock (fichier)
function invExport(){
  const blob=new Blob([JSON.stringify({app:'PokeAlex',v:1,date:new Date().toISOString(),inv},null,1)],{type:'application/json'});
  const name=`pokealex-stock-${new Date().toISOString().slice(0,10)}.json`;
  const f=new File([blob],name,{type:'application/json'});
  if(navigator.canShare&&navigator.canShare({files:[f]}))navigator.share({files:[f],title:'Mon stock PokéAlex'}).catch(()=>{});
  else{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
}
async function invImport(file){
  try{const d=JSON.parse(await file.text());const list=d.inv||d;if(!Array.isArray(list))throw 0;
    let n=0;for(const x of list){if(!x.id||!x.lang)continue;const k=x.k||invKey(x.id,x.lang,x.lab);const old=inv.find(i=>i.k===k);if(old)Object.assign(old,x,{k,u:Date.now()});else inv.push({...x,k,u:Date.now()});delete invDel[k];n++}
    saveInv();$('#invMsg').textContent=`✓ ${n} cartes restaurées.`;}
  catch(e){$('#invMsg').textContent='Fichier illisible : choisis un fichier pokealex-stock-….json.'}
}

/* ================= Synchronisation du stock (Mac ↔ iPhone) via un dépôt GitHub PRIVÉ ================= */
// Le stock est enregistré dans le fichier stock.json du dépôt privé de l'utilisateur.
// Chaque appareil garde sa copie et fusionne : la modification la plus récente gagne, carte par carte.
// Chaque synchronisation crée un « commit » : GitHub garde ainsi l'historique complet (sauvegarde automatique).
let sync=ls.get('sync',{repo:'Velkair/pokealex-stock',token:'',on:false,last:0});
let invDel=ls.get('invDel',{}); // cartes supprimées : clé -> date (pour les retirer aussi sur l'autre appareil)
let syncT=null,syncBusy=false,syncAgain=false,syncMsg='';
const b64e=str=>{const b=new TextEncoder().encode(str);let s='';for(let i=0;i<b.length;i+=0x8000)s+=String.fromCharCode(...b.subarray(i,i+0x8000));return btoa(s)};
const b64d=b=>new TextDecoder().decode(Uint8Array.from(atob(b.replace(/\n/g,'')),c=>c.charCodeAt(0)));
function ghApi(path,opt={}){
  return fetch('https://api.github.com/repos/'+sync.repo+'/contents/'+path,{...opt,cache:'no-store',headers:{'Accept':'application/vnd.github+json','Authorization':'Bearer '+sync.token,...(opt.headers||{})}});
}
// Un certificat = un seul boîtier. Une gradée enregistrée deux fois (ancienne sauvegarde réimportée) ne garde qu'une ligne : la vendue d'abord, sinon celle qui a ses photos, sinon la plus ancienne clé.
function grUniq(L,del){const g=new Map(),rm=new Set();for(const i of L){const c=(i.gr?.cert||'').trim();if(!c)continue;const k=[i.lang,i.id,i.gr.co,c].join('|');g.set(k,[...(g.get(k)||[]),i])}
  for(const G of g.values())if(G.length>1){const w=i=>(i.st==='vendu'?4:0)+(i.ph?.t?2:0)+(i.k.includes('#')?1:0);G.sort((a,b)=>w(b)-w(a));for(const x of G.slice(1)){rm.add(x);del[x.k]=Date.now()}}
  return rm.size?L.filter(i=>!rm.has(i)):L}
function mergeInv(remote){
  const del={...(remote.del||{})};for(const[k,t]of Object.entries(invDel))if(!del[k]||del[k]<t)del[k]=t;
  const m=new Map();
  for(const it of [...(remote.inv||[]),...inv]){const u=it.u||it.t||0,o=m.get(it.k);
    if(!o){m.set(it.k,it);continue}
    const nw=(o.u||o.t||0)<u?it:o,l=nw===it?o:it,w={...nw};
    // le prix du marché suit la mise à jour la plus récente, même si l'autre appareil a modifié la carte
    if((l.pt||0)>(w.pt||0)){w.price=l.price;w.pt=l.pt;if(l.pid)w.pid=l.pid}
    if((l.rt||0)>(w.rt||0)||(w.ref==null&&l.ref!=null)){w.ref=l.ref;w.rt=l.rt}
    m.set(it.k,w)}
  const out=grUniq([...m.values()].filter(it=>!(del[it.k]&&del[it.k]>=(it.u||it.t||0))),del);
  for(const k of Object.keys(del))if(Date.now()-del[k]>90*864e5)delete del[k]; // on oublie les suppressions de plus de 3 mois
  out.sort((a,b)=>b.t-a.t);
  const rm=new Map();for(const b of [...(remote.reg||[]),...reg]){const o=rm.get(b.k);if(!o||(o.u||0)<(b.u||0))rm.set(b.k,b)}
  const wm=new Map();for(const w of [...(remote.wish||[]),...wish]){const o=wm.get(w.k);if(!o||(o.u||0)<(w.u||0))wm.set(w.k,w)}
  const sm=new Map();for(const x of [...(remote.sealed||[]),...sealed]){const o=sm.get(x.k);if(!o||(o.u||0)<(x.u||0))sm.set(x.k,x)}
  return {inv:out,del,reg:[...rm.values()].sort((a,b)=>b.d-a.d),wish:[...wm.values()].filter(w=>!(del[w.k]&&del[w.k]>=(w.u||w.t||0))).sort((a,b)=>b.t-a.t),sealed:[...sm.values()].filter(x=>!(del[x.k]&&del[x.k]>=(x.u||0))).sort((a,b)=>(b.t||0)-(a.t||0))};
}
async function syncNow(){if(USER)return;
  if(!sync.on||!sync.token)return;
  if(syncBusy){syncAgain=true;return}
  syncBusy=true;syncUI('Synchronisation…');
  try{
    for(let tries=0;tries<3;tries++){
      let remote={inv:[],del:{}},sha;
      const r=await ghApi('stock.json');
      if(r.status===401||r.status===403)throw new Error('Clé refusée par GitHub : vérifie-la ou recrée-la.');
      if(r.status===404){const rr=await fetch('https://api.github.com/repos/'+sync.repo,{headers:{'Authorization':'Bearer '+sync.token}});if(!rr.ok)throw new Error('Dépôt '+sync.repo+' introuvable avec cette clé.')}
      else if(r.ok){const j=await r.json();sha=j.sha;let t='';
        if(j.content)t=b64d(j.content);
        else if(j.size){const x=await ghApi('stock.json',{headers:{Accept:'application/vnd.github.raw'}});if(!x.ok)throw new Error('GitHub ne répond pas ('+x.status+')');t=await x.text()} // au-delà de 1 Mo, GitHub renvoie le contenu à part
        // une sauvegarde illisible n'est JAMAIS remplacée par le stock de cet appareil seul
        if(t.trim())try{remote=JSON.parse(t)}catch(e){throw new Error('Sauvegarde en ligne illisible : rien n\'a été remplacé, nouvel essai plus tard.')}}
      else throw new Error('GitHub ne répond pas ('+r.status+')');
      invMix();const m=mergeInv(remote);
      if(!sync.ntfy&&remote.cfg?.ntfy){sync.ntfy=remote.cfg.ntfy;ls.set('sync',sync)}
      // rachat à distance : une seule clé pour tous tes appareils (la première créée gagne), demandes et réponses fusionnées
      if(remote.cfg?.rq?.priv){if(RQK?.pub!==remote.cfg.rq.pub){RQK=remote.cfg.rq;ls.set('rqk',RQK)}}else if(!RQK){RQK=await rqKeyNew();ls.set('rqk',RQK)}
      if((remote.cfg?.rqcfg?.u||0)>(RQCFG.u||0)){RQCFG=remote.cfg.rqcfg;ls.set('rqcfg',RQCFG)}
      for(const[k,v]of Object.entries(remote.rqs||{}))if(!RQS[k]||(RQS[k].u||0)<(v.u||0))RQS[k]=v;
      for(const[k,v]of Object.entries(remote.rqOut||{}))if(!RQOUT[k]||(RQOUT[k].u||0)<(v.u||0))RQOUT[k]=v;
      ls.set('rqs',RQS);ls.set('rqOut',RQOUT);m.rqs=RQS;m.rqOut=RQOUT;
      for(const[k,v]of Object.entries(remote.cfg?.gcote||{}))if(!GCOTE[k]||GCOTE[k].t<v.t)GCOTE[k]=v;ls.set('gcote',GCOTE);cmoMerge(remote.cfg?.cmo);lotsMerge(remote.cfg?.lots);wkMerge(remote.cfg?.wk);vmMerge(remote.cfg?.vm);
      m.cfg={...(remote.cfg||{}),cmo:CMO,lots:LOTS,wk:WK,vm:vmCfg(),...(sync.ntfy?{ntfy:sync.ntfy}:{}),pro:{cfg:{ref:cfg.ref,pct:cfg.pct,rnd:cfg.rnd},grid:{v:2,buy:grid.buy,tiers:grid.tiers||[]},brand:{name:brand.name||'',contact:brand.contact||''},rq:{topic:RQK.topic,pub:RQK.pub}},rq:RQK,rqcfg:RQCFG,gcote:GCOTE};
      m.cfg.push=pushMerge(remote.cfg?.push); // appareils qui reçoivent les notifications PokéAlex
      const before=JSON.stringify({inv:remote.inv||[],del:remote.del||{},cfg:remote.cfg||{},reg:remote.reg||[],wish:remote.wish||[],sealed:remote.sealed||[],rqs:remote.rqs||{},rqOut:remote.rqOut||{}}),after=JSON.stringify({inv:m.inv,del:m.del,cfg:m.cfg,reg:m.reg,wish:m.wish,sealed:m.sealed,rqs:m.rqs,rqOut:m.rqOut});
      inv=m.inv;invDel=m.del;reg=m.reg;wish=m.wish;sealed=m.sealed;ls.set('sealed',sealed);ls.set('invDel',invDel);invPut();ls.set('reg',reg);ls.set('wish',wish);
      if(before!==after){
        const body={message:`Stock : ${STK().reduce((a,i)=>a+i.q,0)} cartes (${navigator.platform||'appareil'})`,content:b64e(JSON.stringify({app:'PokeAlex',v:1,date:new Date().toISOString(),...m},null,1))};
        if(sha)body.sha=sha;
        const w=await ghApi('stock.json',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
        if(w.status===409||w.status===422){continue} // l'autre appareil a écrit entre-temps : on refusionne
        if(!w.ok)throw new Error('Écriture refusée par GitHub ('+w.status+') : la clé doit avoir le droit « Contents : Read and write ».');
      }
      sync.last=Date.now();ls.set('sync',sync);syncMsg='';
      pullServerPrices();phResend();
      break;
    }
    if(tab==='inv')invList();sideUI&&sideUI();
    syncUI();
  }catch(e){syncMsg=e.message;syncUI()}
  syncBusy=false;
  if(syncAgain){syncAgain=false;setTimeout(syncNow,500)}
}
const syncSoon=()=>{if(!sync.on||USER)return;clearTimeout(syncT);syncT=setTimeout(syncNow,2500)};
function syncUI(state){
  const el=$('#syncBox');if(!el)return;
  const badge=$('#syncBadge');
  if(!sync.on){
    el.innerHTML=`<div class="small">Pour retrouver le même stock sur ton Mac et ton iPhone, il est enregistré dans ton dépôt GitHub <b>privé</b> <code>${esc(sync.repo)}</code>. Personne d'autre ne peut le voir ni le modifier.</div>
    <ol class="steps"><li>Ouvre <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">github.com → Nouvelle clé (fine-grained token)</a>.</li>
    <li>Nom : <b>PokéAlex</b> · Expiration : <b>No expiration</b> (ou 1 an).</li>
    <li>Repository access : <b>Only select repositories</b> → <b>pokealex-stock</b>.</li>
    <li>Permissions → Repository → <b>Contents : Read and write</b>.</li>
    <li><b>Generate token</b>, copie la clé et colle-la ci-dessous. Fais-le sur le Mac <b>et</b> sur l'iPhone (même clé).</li></ol>
    <input id="syncTok" type="password" placeholder="Colle ta clé github_pat_…" autocomplete="off" spellcheck="false" style="width:100%;height:46px;border-radius:14px;border:1px solid var(--line2);background:var(--inp);color:var(--ink);padding:0 12px;font-size:15px;margin-top:8px;-webkit-user-select:text;user-select:text">
    <button class="primary" id="syncOn">Activer la synchronisation</button>${syncMsg?`<div class="small koc">${esc(syncMsg)}</div>`:''}`;
    syncBadgeUI();
    return;
  }
  el.innerHTML=`<div class="okc">Synchronisation activée ✓</div>
    <div class="small">${state?esc(state):syncMsg?`<span class="koc">${esc(syncMsg)}</span>`:sync.last?'Dernière synchronisation '+agoShort(sync.last)+'.':'En attente…'}<br>Ton stock est enregistré dans ton dépôt privé <code>${esc(sync.repo)}</code>, avec l'historique de chaque modification.</div>
    <button class="sec" id="syncGo">↻ Synchroniser maintenant</button> <button class="sec" id="syncOff">Désactiver sur cet appareil</button>`;
  syncBadgeUI(state);
  mvUI();
}
/* Indicateur de sauvegarde du stock (à côté du titre « Stock ») : toujours visible, en alerte si le stock n'est pas à l'abri */
function syncBadgeUI(state){const b=$('#syncBadge');if(!b)return;
  const n=inv.length,old=sync.last&&Date.now()-sync.last>864e5;let t,warn=false;
  if(state)t='↻ sauvegarde…';
  else if(!sync.on){t=n?'⚠ stock non sauvegardé':'';warn=!!n}
  else if(syncMsg){t='⚠ sauvegarde en échec';warn=true}
  else if(!sync.last)t='☁︎ sauvegarde en attente';
  else{t=(old?'⚠ ':'☁︎ ')+'sauvegardé '+agoShort(sync.last);warn=old}
  b.textContent=t;b.classList.toggle('koc',warn);b.style.cursor=t?'pointer':'';b.title=t?'Voir la sauvegarde du stock':'';b.dataset.syncgo=t?'1':''}
document.addEventListener('click',e=>{if(e.target.closest('#syncBadge[data-syncgo="1"]')){setTab('reglages');setTimeout(()=>setSection('sync'),60)}});
setInterval(()=>{if(document.visibilityState==='visible')syncBadgeUI()},60000);
const agoShort=t=>{const m=Math.round((Date.now()-t)/6e4);return m<1?"à l'instant":m<60?'il y a '+m+' min':'il y a '+Math.round(m/60)+' h'};
document.addEventListener('click',e=>{
  if(e.target.closest('#syncOn')){const t=($('#syncTok').value||'').trim();if(!/^(github_pat_|ghp_)/.test(t)){syncMsg='Ce n\'est pas une clé GitHub (elle commence par github_pat_).';syncUI();return}
    sync.token=t;sync.on=true;ls.set('sync',sync);syncMsg='';syncNow();return}
  if(e.target.closest('#syncGo')){syncNow();return}
  if(e.target.closest('#syncOff')){sync.on=false;sync.token='';ls.set('sync',sync);syncUI();toast('Synchronisation désactivée sur cet appareil');return}
});
{const n=inv.length,L=grUniq(inv,invDel);if(L.length<n){inv=L;delPut();invPut()}}
// synchronise au démarrage, au retour sur l'app, et 2,5 s après chaque modification du stock
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')syncNow()});
window.addEventListener('focus',()=>{if(Date.now()-(sync.last||0)>15000)syncNow()});

/* ================= Réglages ================= */
const sPct=$('#sPct');
function dbInfo(){$('#dbInfo').textContent=DB?`${DB.cards.length.toLocaleString('fr-FR')} cartes ${L().adjs} · liste mise à jour ${ago(DB.updated)} · prix en direct${OFF?.p?' · hors ligne : '+Object.keys(OFF.p).length.toLocaleString('fr-FR')+' prix gardés sur ce téléphone ('+ago(OFF.updated||OFF.got)+')':''}${DB.partial?' · base simplifiée (la base complète arrive avec le calcul de nuit)':''}`:'Chargement…'}
/* ---------- Notifications de l'appli PokéAlex (Web Push : gratuites, sans appli tierce) ----------
   L'appareil s'inscrit ici ; son adresse de notification est rangée dans le dépôt privé (stock.json › cfg.push)
   et GitHub Actions envoie les alertes (scripts/lib/notify.mjs). Sur iPhone : seulement depuis l'icône de l'écran d'accueil. */
const VAPID_PUB='BB3qjsKGjjMgJxPDc_CtIV1SRaKXS0qkIFvZK0HshfnsmRHzvXywX5UjmPA7UKNOv3Y_G82ucMtcvpT_Ggrl_FE';
const DEVID=(()=>{let d=ls.get('devId','');if(!d){d=[...crypto.getRandomValues(new Uint8Array(6))].map(x=>x.toString(16).padStart(2,'0')).join('');ls.set('devId',d)}return d})();
const devLabel=()=>{const u=navigator.userAgent;return /iPhone/.test(u)?'iPhone':/iPad/.test(u)?'iPad':/Android/.test(u)?'Android':/Mac/.test(u)?'Mac':/Windows/.test(u)?'PC':'Appareil'};
const pushCan=()=>'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
const pushIosHome=()=>/iPhone|iPad|iPod/.test(navigator.userAgent)&&!(navigator.standalone||matchMedia('(display-mode: standalone)').matches);
let PUSH=ls.get('push',null); // {s: abonnement, t} de cet appareil
const pushMerge=all=>{const pu={...(all||{})};if(PUSH?.s)pu[DEVID]={s:PUSH.s,d:devLabel(),t:PUSH.t};else if(ls.get('pushOff',false))delete pu[DEVID];return pu};
async function pushSubscribe(){
  const reg=await navigator.serviceWorker.ready;let s=await reg.pushManager.getSubscription();
  if(s&&s.options?.applicationServerKey&&b64u(s.options.applicationServerKey)!==VAPID_PUB){await s.unsubscribe().catch(()=>{});s=null}
  if(!s)s=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:ub64(VAPID_PUB)});
  return s.toJSON();
}
async function pushOn(){
  if(pushIosHome()){toast('Ouvre PokéAlex depuis son icône sur l\'écran d\'accueil pour activer les notifications');return}
  if(!pushCan()){toast('Cet appareil ou ce navigateur ne gère pas les notifications');return}
  let p=Notification.permission;if(p==='default')p=await Notification.requestPermission();
  if(p!=='granted'){toast('Notifications refusées : autorise PokéAlex dans les réglages de l\'appareil');mvUI();return}
  try{PUSH={s:await pushSubscribe(),t:Date.now()};ls.set('push',PUSH);ls.set('pushOff',false);syncNow();toast('🔔 Notifications activées sur cet appareil')}
  catch(e){toast('Activation impossible : '+e.message)}
  mvUI();
}
async function pushOff(){
  try{const s=await (await navigator.serviceWorker.ready).pushManager.getSubscription();if(s)await s.unsubscribe()}catch(e){}
  PUSH=null;ls.set('push',null);ls.set('pushOff',true);syncNow();mvUI();toast('Notifications désactivées sur cet appareil');
}
// au démarrage : l'adresse de notification peut changer (navigateur, mise à jour) → on la remet à jour
setTimeout(async()=>{if(USER||!PUSH||!pushCan())return;try{
  if(Notification.permission!=='granted'){PUSH=null;ls.set('push',null);syncSoon();return}
  const s=await pushSubscribe();if(s.endpoint!==PUSH.s?.endpoint){PUSH={s,t:Date.now()};ls.set('push',PUSH);syncSoon()}}catch(e){}},4000);
function pushHTML(){
  const on=!!PUSH&&pushCan()&&Notification.permission==='granted';
  const head=`<div class="small" style="margin-bottom:6px"><b>🔔 Notifications PokéAlex</b> : alertes de prix du matin, ton stock, ta liste de recherche, le bilan de la semaine et les demandes de rachat, avec le logo de l'appli. Gratuit, sans autre appli à installer.</div>`;
  if(!sync.on)return head+'<div class="small koc">Active d\'abord la synchronisation (elle garde l\'adresse de notification de chaque appareil). <button class="sec" data-sec="sync" style="margin-top:8px">Aller à la synchronisation</button></div>';
  if(pushIosHome())return head+'<div class="small koc">Sur iPhone, les notifications marchent seulement depuis l\'appli sur l\'écran d\'accueil : dans Safari, <b>Partager</b> → <b>Sur l\'écran d\'accueil</b>, puis ouvre PokéAlex depuis son icône et reviens ici.</div>';
  if(!pushCan())return head+'<div class="small koc">Ce navigateur ne gère pas les notifications (sur iPhone : iOS 16.4 ou plus récent).</div>';
  if(Notification.permission==='denied')return head+'<div class="small koc">Les notifications sont bloquées pour PokéAlex : autorise-les dans les réglages de l\'appareil (iPhone : Réglages › Notifications › PokéAlex), puis reviens ici.</div>';
  return head+(on?`<div class="okc">✓ Activées sur cet appareil (${esc(devLabel())})</div><button class="sec" id="pushOff" style="margin-top:8px">Désactiver sur cet appareil</button>`
    :`<button class="primary" id="pushOn">🔔 Activer les notifications sur cet appareil</button>`)+'<div class="small" style="margin-top:6px">Fais-le sur chaque appareil où tu veux les recevoir (iPhone, Mac…).</div>';
}
function mvUI(){
  const el=$('#mvBox');if(!el)return;
  const u=ls.get('prU',0);
  el.innerHTML=`<div class="small">Dans l'app : les prix de ton stock se mettent à jour tout seuls à l'ouverture (une fois par jour). Les cartes qui ont monté ou baissé d'au moins 15 % s'affichent en haut de <b>Mon stock</b> pour régler ton prix de vente.</div>
  <div style="margin-top:12px">${pushHTML()}</div>
  ${!sync.on?'':`<div class="small" style="margin-top:10px">${u?'Dernier contrôle du matin : '+new Date(u).toLocaleString('fr-FR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})+' ✓':'Pas encore de contrôle du matin (il tourne chaque matin vers 7 h une fois la clé ajoutée).'}</div>
  <details style="margin-top:10px"><summary class="small">Réglages avancés : clé GitHub du contrôle du matin, ancienne méthode ntfy</summary>
  <ol class="steps">
   <li>Une seule fois : <button class="sec" id="mvCopyK" style="height:34px;margin:4px 0 0">Copier ma clé GitHub</button> puis ouvre <a href="https://github.com/Velkair/PokeAlex/settings/secrets/actions/new" target="_blank" rel="noopener">GitHub → New secret</a> : Name <b>STOCK_TOKEN</b>, colle la clé dans Secret → <b>Add secret</b>.</li>
   <li>Ancienne méthode, utilisée seulement si aucun appareil n'a activé les notifications PokéAlex : ${sync.ntfy?`sujet ntfy <code>${esc(sync.ntfy)}</code> <button class="sec" id="mvCopyT" style="height:34px;margin:4px 0 0">Copier</button> <button class="sec" id="mvTest" style="height:34px;margin:4px 0 0">Envoyer un test</button>`:`<button class="sec" id="mvTopic" style="margin:4px 0 0">Créer un sujet ntfy</button>`}</li>
  </ol></details>`}`;
}
document.addEventListener('click',e=>{if(e.target.closest('#pushOn')){pushOn();return}if(e.target.closest('#pushOff')){pushOff();return}});
document.addEventListener('click',async e=>{
  if(e.target.closest('#mvTopic')){const a=new Uint8Array(6);crypto.getRandomValues(a);sync.ntfy='pokealex-stock-'+[...a].map(x=>x.toString(16).padStart(2,'0')).join('');ls.set('sync',sync);syncNow();mvUI();return}
  if(e.target.closest('#mvCopyT')){try{await navigator.clipboard.writeText(sync.ntfy);toast('Sujet copié')}catch(_){toast(sync.ntfy)}return}
  if(e.target.closest('#mvCopyK')){try{await navigator.clipboard.writeText(sync.token);toast('Clé copiée : colle-la dans GitHub')}catch(_){toast('Copie impossible sur cet appareil')}return}
  if(e.target.closest('#mvTest')){try{const r=await fetch('https://ntfy.sh/',{method:'POST',body:JSON.stringify({topic:sync.ntfy,title:'PokéAlex',message:'✓ Les alertes de prix de ton stock arriveront ici.',tags:['package']})});toast(r.ok?'Test envoyé : regarde ton iPhone':'Échec de l\'envoi')}catch(_){toast('Échec de l\'envoi')}}
});
/* Réglages : menu par rubriques (iPhone : liste puis rubrique · Mac : menu à gauche) */
const SETS=[['prix','💶','Prix de rachat'],['vente','🏷️','Ventes'],['ent','🏢','Mon nom & vue client'],['sync','☁️','Synchronisation & sauvegarde'],['notif','🔔','Notifications'],['app','⚙️','Application']];
let setSec=null;
function setSub(k){
  switch(k){
    case 'prix':return `NM ${cfg.pct} % · petites ${(grid.tiers||[]).slice().sort((a,b)=>b.max-a.max).map(t=>t.pct).join('/')} % · gradées ${grRate} %`;
    case 'vente':return useEbay?'Vinted + eBay':'Vinted uniquement · 0 % de frais';
    case 'ent':return (brand.name||'Nom à renseigner')+(brand.contact?' · contact ✓':' · contact à renseigner');
    case 'sync':return sync.on?(syncMsg?'⚠ '+syncMsg:'Activée'+(sync.last?' · '+agoShort(sync.last):'')):'Désactivée';
    case 'notif':return PUSH?'🔔 Activées sur cet appareil':sync.ntfy?'Via ntfy · à passer sur PokéAlex':'À activer';
    case 'app':return 'Apparence, base des cartes, version';
  }
}
function setMenuUI(){
  $('#setMenu').innerHTML=SETS.filter(x=>!ESS||x[0]!=='prix').map(([k,i,t])=>[k,i,ESS&&k==='ent'?'Mon nom':t]).map(([k,ic,t])=>`<button data-sec="${k}" class="${setSec===k?'on':''}"><i>${ic}</i><span><b>${t}</b><small>${esc(setSub(k)||'')}</small></span><em>›</em></button>`).join('');
}
function setSection(k){if(k==='app')setTimeout(offInfo,0);if(k==='vente')setTimeout(saleUI,0);
  setSec=k;
  document.querySelectorAll('#vSet .sset').forEach(x=>x.hidden=x.dataset.s!==k);
  $('#setWrap').classList.toggle('open',!!k);
  document.querySelectorAll('.admQ').forEach(x=>x.hidden=!!k&&k!=='app');
  setMenuUI();
  $('#vSet .scroll').scrollTop=0;
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-sec]');if(b){setSection(b.dataset.sec);return}if(e.target.closest('#setBack'))setSection(null)});
['change','click'].forEach(ev=>document.addEventListener(ev,()=>{if(tab==='reglages')setTimeout(setMenuUI,60)}));
function openSettings(){if(USER||VIEWCLI){userSettings();return}$('#fullOn').checked=!ESS;pptUI();if(!$('#admQuit'))$('#setWrap').insertAdjacentHTML('afterend','<div class="box admQ"><b>Mode créateur</b><div class="small">Cet appareil a l\'accès créateur (stock, prix, bilan). Sur un appareil prêté ou vendu, retire-le : l\'appli redevient l\'appli publique (ton stock reste sur ce compte de synchronisation).</div><button class="sec" id="admQuit" style="width:100%;margin-top:8px">🔒 Quitter le mode créateur</button></div>');syncUI();mvUI();brandUI();feeUI();if($('#setVer'))$('#setVer').textContent=APP_V.startsWith('__')?'Version locale':'Version '+APP_V;setSection(DESK?(setSec||'prix'):null);pctChips();$('#sRef').value=cfg.ref;sPct.value=cfg.pct;$('#sRnd').value=String(cfg.rnd);$('#sPv').textContent=cfg.pct+' %';dbInfo();loadDB().then(dbInfo);pushUI()}
function saveCfg(){cfg={ref:$('#sRef').value,pct:+sPct.value,rnd:+$('#sRnd').value};if(typeof syncSoon==='function')syncSoon();grid.buy.NM=cfg.pct;ls.set('grid',grid);ls.set('cfg',cfg);$('#sPv').textContent=cfg.pct+' %';if(typeof gridUI==='function')gridUI();
  for(const st of CS.values()){st.vs=variantsOf(st.c);if(st.sel>=st.vs.length)st.sel=0}
  for(const id of CS.keys())rerender(id);if(stock)sList()}
$('#invExp').addEventListener('click',invExport);
$('#invImp').addEventListener('change',e=>{const f=e.target.files[0];if(f)invImport(f);e.target.value=''});
sPct.addEventListener('input',saveCfg);sPct.addEventListener('change',saveCfg);
// Boutons − / + et choix rapides (plus simple que le curseur, surtout sur Mac)
function pctChips(){$('#pctChips').innerHTML=[50,55,60,65,70,75,80].map(v=>`<button data-pv="${v}" class="${v===cfg.pct?'on':''}">${v} %</button>`).join('')}
document.addEventListener('click',e=>{
  const pm=e.target.closest('[data-pm]'),pv=e.target.closest('[data-pv]');
  if(!pm&&!pv)return;
  sPct.value=pv?pv.dataset.pv:Math.min(100,Math.max(20,+sPct.value+ +pm.dataset.pm));
  saveCfg();pctChips();
});$('#sRnd').addEventListener('change',saveCfg);$('#sRef').addEventListener('change',saveCfg);
$('#dbRefresh').addEventListener('click',async e=>{e.target.textContent='Mise à jour…';await loadDB(true);dbInfo();e.target.textContent='Base à jour ✓'});


/* ================= Stock ================= */
let stock=null,sLoading=false,wl=ls.get('wl',{}),lastIt=null;
const sf=Object.assign({max:1,rar:'all',txt:'',sort:'p',warn:false,wl:false,wlHide:false},ls.get('sf',{}));
const MAXS=[0.5,1,1.2,2,5];
const RARSL={fr:[['all','Toutes'],['AR','AR'],['SAR','SAR'],['FA','Full Art'],['Gold','Gold']],
  ja:[['all','Toutes'],['AR','AR'],['SAR','SAR'],['SR','SR'],['UR','UR'],['CHR','CHR'],['CSR','CSR']],
  en:[['all','Toutes'],['AR','AR'],['SAR','SAR'],['FA','Full Art'],['Gold','Gold']]};
function sChips(){
  const RARS=RARSL[LANG];if(!RARS.some(r=>r[0]===sf.rar))sf.rar='all';
  $('#sLang').innerHTML=Object.entries(LANGS).map(([k,x])=>`<button data-lang="${k}" class="${k===LANG?'on':''}">${x.flag} ${x.code}</button>`).join('');
  $('#sSub').textContent=`AR, SAR${LANG==='ja'?', SR, UR, CHR/CSR':', Full Art et Gold'} ${L().adjs} les moins chères, vérifiées chaque jour.`;
  $('#fMax').innerHTML=MAXS.map(m=>`<button data-m="${m}" class="${sf.max===m?'on':''}">≤ ${eur(m).replace(',00','')}</button>`).join('');
  $('#fRar').innerHTML=RARS.map(([k,l])=>`<button data-r="${k}" class="${sf.rar===k?'on':''}">${l}</button>`).join('');
  $('#fTxt').value=sf.txt;$('#fSort').value=sf.sort;$('#fWarn').checked=sf.warn;
  $('#wlBtn').classList.toggle('on',sf.wl);$('#wlBtn').textContent=sf.wl?'Terminer l\'achat groupé':'🛒 Achat groupé sur Cardmarket';
  $('#wlBox').hidden=!sf.wl;$('#wlHide').checked=sf.wlHide;
}
const saveSf=()=>{ls.set('sf',sf);sChips();sList()};
$('#fMax').addEventListener('click',e=>{const b=e.target.closest('button');if(b){sf.max=+b.dataset.m;saveSf()}});
$('#fRar').addEventListener('click',e=>{const b=e.target.closest('button');if(b){sf.rar=b.dataset.r;saveSf()}});
$('#fTxt').addEventListener('input',e=>{sf.txt=e.target.value;ls.set('sf',sf);sList()});
$('#fSort').addEventListener('change',e=>{sf.sort=e.target.value;ls.set('sf',sf);sList()});
$('#fWarn').addEventListener('change',e=>{sf.warn=e.target.checked;ls.set('sf',sf);sList()});
$('#wlBtn').addEventListener('click',()=>{sf.wl=!sf.wl;if(sf.wl)sf.max=1.2;saveSf()});
$('#wlHide').addEventListener('change',e=>{sf.wlHide=e.target.checked;ls.set('sf',sf);sList()});
let armT=0;
$('#wlReset').addEventListener('click',e=>{
  const b=e.currentTarget;
  if(!b.classList.contains('arm')){b.classList.add('arm');b.textContent='Confirmer : tout décocher ?';clearTimeout(armT);armT=setTimeout(()=>{b.classList.remove('arm');b.textContent='Tout décocher'},3000);return}
  wl={};ls.set('wl',wl);b.classList.remove('arm');b.textContent='Tout décocher';sList();
});
$('#sList').addEventListener('click',e=>{
  const c=e.target.closest('.ck');if(!c)return;e.preventDefault();
  const id=c.dataset.id;if(wl[id])delete wl[id];else wl[id]=1;ls.set('wl',wl);
  const row=c.closest('.it');c.classList.toggle('on',!!wl[id]);row.classList.toggle('done',!!wl[id]);wlProgress();
  if(sf.wlHide&&wl[id])setTimeout(()=>row.remove(),250);
});
function wlProgress(){if(!sf.wl||!lastIt)return;const n=lastIt.filter(i=>wl[i.id]).length,t=lastIt.length;$('#wlTxt').textContent=`${n} / ${t} ajoutée${n>1?'s':''}`;$('#wlFill').style.width=(t?n/t*100:0)+'%'}
async function loadStock(){
  if(sLoading)return;sLoading=true;
  const lang=LANG;
  const c=ls.get(lk('stock'),null);if(c){stock=c;sList()}else $('#sList').innerHTML='<div class="spin"></div>';
  try{
    for(let i=0;i<20;i++){
      const r=await getJSON(`data/stock-${lang}.json?d=`+dayKey(),2,30000);
      if(lang!==LANG)break;
      if(!r.pending){stock=r;ls.set(lk('stock'),r);sList();break}
      if(!stock)$('#sList').innerHTML=`<div class="spin"></div><div class="msg">Préparation de la liste : ${r.progress} / ${r.total} cartes vérifiées…</div>`;
    }
  }catch(e){if(!stock)$('#sList').innerHTML='<div class="msg">Liste pas encore disponible : elle est recalculée chaque nuit et sera là demain matin.</div>'}
  sLoading=false;
}
function sList(){
  if(!stock)return;
  const q=fold(sf.txt.trim());
  if(LANG==='ja')for(const i of stock.items)if(i.fr===undefined)i.fr=jpFr(i.n);
  let it=stock.items.filter(i=>i.trend<=sf.max&&(sf.rar==='all'||i.r===sf.rar)&&(!q||fold(i.n+' '+i.s+' '+i.sid+' '+(i.fr||'')).includes(q)));
  const nW=it.filter(i=>i.warn).length;$('#wN').textContent=nW?`(${nW})`:'';
  if(!sf.warn)it=it.filter(i=>!i.warn);
  const cmp={p:(a,b)=>a.trend-b.trend,pd:(a,b)=>b.trend-a.trend,n:(a,b)=>a.n.localeCompare(b.n,'fr'),s:(a,b)=>a.s.localeCompare(b.s,'fr')||a.trend-b.trend}[sf.sort];
  it.sort(cmp);lastIt=it;wlProgress();
  if(stock.lang&&stock.lang!==LANG)return;
  if(sf.wl&&sf.wlHide)it=it.filter(i=>!wl[i.id]);
  {const deals=it.filter(i=>!i.warn&&i.avg30>0&&i.trend<=i.avg30*.7).length,min=it.length?Math.min(...it.map(i=>i.trend)):null;
   $('#sInfo').innerHTML=DESK?`<b>${it.length} carte${it.length>1?'s':''}</b>${min!=null?`dès ${eur(min)}`:''}${deals?` · <span style="color:#4ade80;font-weight:700">${deals} bonne${deals>1?'s':''} affaire${deals>1?'s':''}</span>`:''}<br>prix fiable Cardmarket · mis à jour ${ago(stock.updated)}`:`${it.length} carte${it.length>1?'s':''} · prix fiable Cardmarket · mis à jour ${ago(stock.updated)}`}
  $('#sList').innerHTML=it.length?it.slice(0,400).map(i=>{
    const ck=sf.wl?`<button class="ck${wl[i.id]?' on':''}" data-id="${esc(i.id)}" aria-label="Ajoutée">✓</button>`:'';
    const num=/^\d+$/.test(i.no)&&i.of?`${esc(i.no)}/${String(i.of).padStart(3,'0')}`:printed(i.no,i.sid);
    return `<div class="it${sf.wl&&wl[i.id]?' done':''}">${ck}<a class="lnk" href="${esc(cmLink(i.pid,i.n))}" target="_blank" rel="noopener">${imgTag({id:i.id,no:i.no,sid:i.sid,ab:i.ab,image:i.img||null})}<div class="b"><div class="nm">${esc(i.n)}</div>${i.fr?`<div class="fr">≈ ${esc(i.fr)}</div>`:''}<div class="st"><span class="rt ${esc(i.r)}">${esc(i.r)}</span>${esc(LANG==='ja'?i.sid+' · '+i.s:i.s)} · ${num}</div>${i.warn?`<div class="warn">⚠ ${esc(i.warn)}</div>`:!i.warn&&i.avg30>0&&i.trend<=i.avg30*.7?`<div class="deal">Bonne affaire · −${Math.round((1-i.trend/i.avg30)*100)} % sur 30 j</div>`:''}</div><div class="p"><b>${eur(i.trend)}</b><span>max ${eur(bid(i.trend))}</span></div><div class="go">›</div></a></div>`;
  }).join('')+(it.length>400?'<div class="msg">Affine le filtre pour voir le reste</div>':''):'<div class="msg">Aucune carte avec ces filtres.</div>';
}

/* ================= Tendances ================= */
let trends=null,tLoading=false;
const tf=Object.assign({min:2,mode:'all',warn:false},ls.get('tf',{}));
const TMINS=[1,2,5,20,50],TMODES=[['all','Toutes les hausses'],['alert','Alertes seulement']];
function tChips(){
  $('#tMin').innerHTML=TMINS.map(m=>`<button data-m="${m}" class="${tf.min===m?'on':''}">≥ ${m} €</button>`).join('');
  $('#tMode').innerHTML=TMODES.map(([k,l])=>`<button data-k="${k}" class="${tf.mode===k?'on':''}">${l}</button>`).join('');
  $('#tWarn').checked=tf.warn;
}
const saveTf=()=>{ls.set('tf',tf);tChips();tList()};
$('#tMin').addEventListener('click',e=>{const b=e.target.closest('button');if(b){tf.min=+b.dataset.m;saveTf()}});
$('#tMode').addEventListener('click',e=>{const b=e.target.closest('button');if(b){tf.mode=b.dataset.k;saveTf()}});
$('#tWarn').addEventListener('change',e=>{tf.warn=e.target.checked;saveTf()});
async function loadTrends(){
  if(tLoading)return;tLoading=true;
  const tl=LANG,sfx=tl==='fr'?'':'-'+tl;
  const c=ls.get('trends'+sfx,null);trends=null;if(c){trends=c;tList()}else $('#tList').innerHTML='<div class="spin"></div>';
  try{
    const r=await getJSON('data/trends'+sfx+'.json?d='+dayKey(),2,15000);
    if(tl!==LANG){tLoading=false;return}
    if(r&&!r.pending)r.lang=tl;
    if(r.pending){if(!trends)$('#tList').innerHTML=`<div class="msg">Première analyse des ${r.total||'20 000'} cartes en cours (${r.progress||0} vérifiées).<br>Elle est recalculée chaque nuit.</div>`}
    else{trends=r;ls.set('trends'+sfx,r);tList()}
  }catch(e){if(!trends)$('#tList').innerHTML=`<div class="msg">Tendances ${L().adjs} pas encore disponibles : elles sont recalculées chaque nuit.</div>`}
  tLoading=false;
}
function tList(){
  if(!trends)return;
  const it=trends.movers.filter(m=>m.avg30>=tf.min&&(tf.mode==='all'||m.alert)&&(tf.warn||!m.warn));
  const tl=trends.lang||'fr';
  $('#tInfo').textContent=`${LANGS[tl].flag} ${it.length} carte${it.length>1?'s':''} ${LANGS[tl].adjs} en hausse · ${Number(trends.checked||0).toLocaleString('fr-FR')} cartes analysées ${ago(trends.updated)}`;
  $('#tList').innerHTML=it.length?it.slice(0,300).map(m=>{
    const r=Math.max(m.rise,m.jump||0);
    return `<div class="it"><button class="lnk" data-card="${esc(m.id)}">${imgTag({id:m.id,no:m.no,sid:m.sid,ab:m.ab,image:m.img||null,lang:tl})}<div class="b"><div class="nm">${esc(m.n)}${tl==='ja'&&jpFr(m.n)?`<span class="sub"> · ${esc(jpFr(m.n))}</span>`:''}${m.alert?'<span class="bell">ALERTE</span>':''}</div><div class="st">${esc(m.s)} · ${printed(m.no,m.sid)}</div><span class="up${r>=0.5?' hot':''}">+${Math.round(r*100)} %</span>${m.warn?`<div class="warn">⚠ ${esc(m.warn)}</div>`:''}</div><div class="p"><b>${eur(m.avg7)}</b><span style="color:var(--mut)">30 j ${eur(m.avg30)}</span></div><div class="go">›</div></button></div>`;
  }).join(''):'<div class="msg">Aucune carte en hausse avec ces filtres.</div>';
}
$('#tList').addEventListener('click',e=>{if(e.target.closest('img[data-z]'))return;const b=e.target.closest('[data-card]');if(b)showCard(b.dataset.card,trends?.lang||'fr')});

/* ================= Notifications ================= */
function pushUI(){
  $('#pushBox').innerHTML=`<div class="small">Une seule notification, le matin vers 7 h, si une carte (française, japonaise ou anglaise) a gagné au moins 30 % (et 2 €) avec une hausse confirmée.<br><br>
  Elles arrivent en notification <b>PokéAlex</b> sur chaque appareil où tu les as activées.</div>
  <button class="btn2" data-sec="notif">🔔 Réglages des notifications</button>`;
}

/* ================= Langue : menu + boutons ================= */
$('#langBtn').addEventListener('click',e=>{e.stopPropagation();const m=$('#langMenu');m.hidden=!m.hidden;langUI()});
document.addEventListener('click',e=>{
  const b=e.target.closest('button[data-lang]');
  if(b){e.preventDefault();$('#langMenu').hidden=true;
    const again=b.dataset.relook&&input;setLang(b.dataset.lang,!!again);if(again)go();return}
  if(!e.target.closest('#langMenu'))$('#langMenu').hidden=true;
});

/* ================= Démarrage ================= */
window.__pp={variantsOf,decide,parse,find,loadDB,setOf,nkey,fetchCard,setLang,jpFr,loadJPN,get LANG(){return LANG},get DB(){return DB},get byKey(){return byKey}};
document.body.dataset.lang=LANG;langUI();
applyLotMode();show();idle();
/* ---------- Version Mac (grand écran) : un vrai site ---------- */
const DESKQ=matchMedia('(min-width:1024px)');
DESK=DESKQ.matches;
function deskMode(){
  DESK=DESKQ.matches;document.body.classList.toggle('desk',DESK);
  const side=$('#side'),pad=$('#pad');
  if(DESK){if(pad.parentElement!==side)side.appendChild(pad)}
  else if(pad.parentElement===side)$('#padMin').before(pad);
  padMode(!$('#pad').hidden);sideUI();
  if(tab==='inv')invList();
  if(tab==='recherche'&&!input&&!RES)idle();
}
function sideUI(){
  essNav();
  if(!DESK)return;
  const S=STK(),nb=S.reduce((a,i)=>a+i.q,0),val=S.reduce((a,i)=>a+(VP(i)||0)*i.q,0);
  const paid=buys.reduce((a,b)=>a+(b.shop||0),0),bval=buys.reduce((a,b)=>a+(b.price||0),0);
  const side=$('#side'),pad=$('#pad');
  side.querySelectorAll('.panel').forEach(p=>p.remove());
  side.insertAdjacentHTML('afterbegin',`
  <div class="panel"><h3>Mon stock <a data-go="inv">Ouvrir ›</a></h3><div class="big">${eur(val)}</div><div class="row"><span>Cartes</span><b>${nb}</b></div><div class="row"><span>Différentes</span><b>${S.length}</b></div></div>
  ${ESS?'':`<div class="panel"><h3>Achats du jour ${buys.length?'<a data-go="cart">Voir ›</a>':''}</h3>${buys.length?`<div class="row"><span>${buys.length} carte${buys.length>1?'s':''}</span><b>${eur(paid)}</b></div><div class="row"><span>Valeur marché</span><b>${eur(bval)}</b></div><div class="row"><span>Marge estimée</span><b class="${bval-paid>=0?'okc':'koc'}">${eur(bval-paid)}</b></div>`:'<div class="row"><span>Aucun achat pour l\'instant</span></div>'}</div>`}
  ${hist.length?`<div class="panel"><h3>Dernières recherches</h3><div class="ex">${hist.map(h=>`<button data-h2="${esc(h)}">${esc(h)}</button>`).join('')}</div></div>`:''}
  <div class="panel"><h3>Raccourcis clavier</h3><div class="keys2">
    <kbd>0-9</kbd> <kbd>/</kbd> <kbd>A-Z</kbd> taper le numéro<br><kbd>Entrée</kbd> chercher · <kbd>Échap</kbd> effacer<br>
    <kbd>⌘</kbd> <kbd>Entrée</kbd> ajouter à mon stock<br><kbd>Tab</kbd> changer de langue<br><kbd>⌘</kbd> <kbd>F</kbd> chercher par nom<br><kbd>⌘</kbd> <kbd>1</kbd>…<kbd>5</kbd> changer de page</div>
    <button class="sec padT" data-padt="1">${padDesk?'Masquer':'Afficher'} le pavé numérique</button></div>`);
  side.appendChild(pad);
}
document.addEventListener('click',e=>{
  const g=e.target.closest('[data-go]');if(g){if(g.dataset.go==='cart')openCart();else setTab(g.dataset.go);return}
  const h=e.target.closest('[data-h2]');if(h){input=h.dataset.h2;go();return}
  if(e.target.closest('[data-padt]')){padDesk=!padDesk;ls.set('padDesk',padDesk);$('#pad').hidden=!padDesk;sideUI()}
});
// Mon stock en tableau (Mac)
function invTable(it){
  const th=(k,l,cls)=>`<th data-sort="${k}" class="${isf.sort===k?'on':''} ${cls||''}">${l}${isf.sort===k?' ↓':''}</th>`;
  const allOn=it.length&&it.every(i=>isel.has(i.k));
  return `<table class="itab"><thead><tr><th class="ckc"><input type="checkbox" class="isel" data-iselall="1" aria-label="Tout sélectionner" ${allOn?'checked':''}></th><th></th>${th('n','Carte')}${th('e','État')}${th('st','Statut')}${th('q','Qté','')}${th('p','Cote','num')}${th('v','Valeur','num cv')}<th class="num">Payé</th><th class="num">Vente</th><th class="num">Marge</th></tr></thead><tbody>`+
  it.map(invRow).join('')+'</tbody></table>'+iselBar();
}
const ieNum=v=>v==null||isNaN(v)?'':(+v).toFixed(2).replace('.',',');
function invRow(i){const val=i.price?VP(i)*i.q:null,mar=i.price!=null&&i.paid!=null?(VP(i)-i.paid)*i.q:null,st=stOf(i);
  return `<tr data-k="${esc(i.k)}" class="ed${isel.has(i.k)?' sel':''}"><td class="ckc"><input type="checkbox" class="isel" data-isel="${esc(i.k)}" aria-label="Sélectionner ${esc(i.n)}" ${isel.has(i.k)?'checked':''}></td><td>${imgTag({id:i.id,no:i.no,sid:i.sid,image:i.img,lang:i.lang})}</td>
    <td class="cc"><div class="nm">${esc(i.n)}</div>${i.fr?`<div class="fr">≈ ${esc(i.fr)}</div>`:''}<div class="sub"><span class="ilg ${esc(i.lang)}">${LANGS[i.lang]?.code||esc(i.lang)}</span> ${esc(i.lang==='ja'?i.sid:i.sn)} · ${esc(i.pr||i.no)}${i.lab?' · '+esc(i.lab):''}</div>${i.note?`<div class="sub">📝 ${esc(i.note)}</div>`:''}${needPh(i)?'<span class="phMiss">📸 à photographier</span>':''}</td>
    <td>${i.gr?`<span class="ic gr">${esc(grTxt(i))}</span>`:`<select class="ie" data-ie="et" aria-label="État">${['',...ETATS.map(x=>x[0])].map(k=>`<option value="${k}" ${(i.et||'')===k?'selected':''}>${k||'—'}</option>`).join('')}</select>`}</td>
    <td><select class="ie ies s-${st}" data-ie="st" aria-label="Statut">${Object.entries(STATUS).map(([k,l])=>`<option value="${k}" ${st===k?'selected':''}>${l}</option>`).join('')}</select></td>
    <td><div class="qty"><button data-q="-1" aria-label="Retirer un exemplaire">−</button><b>${i.q}</b><button data-q="1" aria-label="Ajouter un exemplaire">+</button></div></td>
    <td class="num">${i.price?eur(VP(i)):'—'}${mvTag(i)?`<div>${mvTag(i)}</div>`:''}${DMG(i)&&i.price?`<div class="sub"><s>${eur(i.price)}</s> ${sellPct(i.et)} %</div>`:''}</td><td class="num val">${val?eur(val):'—'}</td>
    <td class="num"><input class="ie ien" data-ie="paid" inputmode="decimal" autocomplete="off" placeholder="—" value="${ieNum(i.paid)}" aria-label="Prix payé (pièce)"></td>
    <td class="num"><input class="ie ien" data-ie="vp" inputmode="decimal" autocomplete="off" placeholder="${!i.gr&&autoP(i)!=null?ieNum(autoP(i)):'—'}" value="${ieNum(i.vp)}" aria-label="Prix de vente (vide = automatique)" title="Vide = prix automatique (${!i.gr&&autoP(i)!=null?ieNum(autoP(i))+' €':'—'})"></td>
    <td class="num mar ${mar==null?'':mar>=0?'okc':'koc'}">${mar==null?'—':eur(mar)}</td></tr>`}
/* ---------- Sélection de plusieurs cartes + modification en série (Mac et iPhone) ---------- */
const isel=new Set();let iselOn=false;
function iselBar(){if(!isel.size)return '';
  return `<div class="iselBar" id="iselBar"><div class="ibh"><b>${isel.size} carte${isel.size>1?'s':''} sélectionnée${isel.size>1?'s':''}</b><button class="lnk2" data-iselnone="1">Tout désélectionner</button></div>
  <div class="ibg"><label>État<select id="ibEt"><option value="">Ne pas changer</option>${ETATS.map(([k,l])=>`<option value="${k}">${k} · ${l}</option>`).join('')}<option value="-">Aucun</option></select></label>
  <label>Statut<select id="ibSt"><option value="">Ne pas changer</option>${Object.entries(STATUS).map(([k,l])=>`<option value="${k}">${l}</option>`).join('')}</select></label>
  <label>Payé<div class="ibp"><select id="ibPm"><option value="each">chacune</option><option value="lot">pour tout le lot</option></select><div class="eu"><input id="ibPaid" inputmode="decimal" autocomplete="off" placeholder="ne pas changer"><span>€</span></div></div></label></div>
  <div class="small" id="ibHint">« Pour tout le lot » : le total est réparti entre les cartes selon leur cote (une carte qui vaut 2 fois plus reçoit 2 fois plus).</div>
  <button class="addInv" id="ibGo">Appliquer à ${isel.size} carte${isel.size>1?'s':''}</button></div>`}
function iselRefresh(){const b=$('#iselBar');const h=iselBar();if(b){if(h)keepIn('#iselBar',()=>{b.outerHTML=h});else b.remove()}else if(h)$('#iList').insertAdjacentHTML('beforeend',h);
  const all=$('#iList [data-iselall]');if(all){const ks=lastInvIt.map(i=>i.k);all.checked=ks.length&&ks.every(k=>isel.has(k))}}
function iselApply(){const ks=[...isel].filter(k=>inv.some(x=>x.k===k&&x.st!=='vendu'));if(!ks.length)return;
  const et=$('#ibEt').value,st=$('#ibSt').value,pv=parseEur($('#ibPaid').value),pm=$('#ibPm').value,its=ks.map(k=>inv.find(x=>x.k===k));
  if(!et&&!st&&pv==null){toast('Choisis au moins un changement (état, statut ou prix payé)');return}
  if(pv!=null&&pv<0){toast('Prix payé invalide');return}
  let lotNo=0;
  if(pv!=null&&pm==='lot'){const w=its.map(i=>(VP(i)||0)*i.q),tw=w.reduce((a,b)=>a+b,0),nq=its.reduce((a,i)=>a+i.q,0);
    // répartition au prorata de la cote ; sans cote connue : à parts égales par exemplaire
    let rest=Math.round(pv*100);its.forEach((i,n)=>{const part=n===its.length-1?rest:Math.round(pv*100*(tw>0?w[n]/tw:i.q/nq)),u=Math.max(0,Math.round(part/i.q));rest-=u*i.q;i.paid=u/100;if(its.length>1)i.pe=i.paid});lotNo=1}
  let noPh=0;for(const i of its){if(et&&!i.gr)i.et=et==='-'?undefined:et;if(st){if(st==='vente'&&phReq()&&needPh(i))noPh++;else i.st=st}if(pv!=null&&pm!=='lot')i.paid=pv;i.u=Date.now()}
  if(noPh)setTimeout(()=>toast(`📸 ${noPh} carte${noPh>1?'s':''} sans photos laissée${noPh>1?'s':''} hors vente : lance la séance photo`),1600);
  saveInv();isel.clear();iselOn=false;invList();
  toast(`✓ ${its.length} carte${its.length>1?'s':''} modifiée${its.length>1?'s':''}${lotNo?` · ${eur(pv)} répartis selon la cote`:''}`)}
document.addEventListener('click',e=>{
  if(e.target.closest('#ibGo')){iselApply();return}
  if(e.target.closest('[data-iselnone]')){isel.clear();iselOn=false;invList();return}
  if(e.target.closest('#iSelT')){iselOn=!iselOn;if(!iselOn)isel.clear();invList();return}
});
$('#iList').addEventListener('change',e=>{
  const a=e.target.closest('[data-iselall]');if(a){for(const i of lastInvIt)a.checked?isel.add(i.k):isel.delete(i.k);document.querySelectorAll('#iList [data-isel]').forEach(c=>{c.checked=isel.has(c.dataset.isel);c.closest('tr')?.classList.toggle('sel',c.checked)});iselRefresh();return}
  const c=e.target.closest('[data-isel]');if(c){c.checked?isel.add(c.dataset.isel):isel.delete(c.dataset.isel);c.closest('tr')?.classList.toggle('sel',c.checked);iselRefresh();return}
  const f=e.target.closest('[data-ie]');if(!f)return;const row=f.closest('[data-k]'),i=row&&inv.find(x=>x.k===row.dataset.k);if(!i)return;
  const k=f.dataset.ie,v=f.value;
  if(k==='st'&&v==='vente'&&!phGate(i,1)){f.value=stOf(i);return}
  if(k==='et')i.et=v||undefined;else if(k==='st')i.st=v;
  else{const n=v.trim()===''?null:parseEur(v);if(v.trim()!==''&&(n==null||n<0)){toast('Prix invalide');f.value=ieNum(i[k]);return}i[k]=n}
  touch(i);
  // on ne redessine que la ligne (le curseur reste où il est) + les totaux
  const foc=document.activeElement,fk=foc?.dataset?.ie,frow=foc?.closest?.('[data-k]')?.dataset.k;
  if(row.tagName==='TR')row.outerHTML=invRow(i);invTotals();
  if(fk&&frow){const n=$(`#iList [data-k="${CSS.escape(frow)}"] [data-ie="${fk}"]`);if(n&&document.activeElement!==n)n.focus()}
  toast('✓ Enregistré');
});
// Entrée = valider et passer à la même case de la carte suivante (saisie rapide en série)
$('#iList').addEventListener('keydown',e=>{const f=e.target.closest('input[data-ie]');if(!f||e.key!=='Enter')return;e.preventDefault();
  const row=f.closest('[data-k]'),nx=row?.nextElementSibling?.querySelector(`[data-ie="${f.dataset.ie}"]`);f.blur();if(nx){nx.focus();nx.select?.()}});
$('#iList').addEventListener('click',e=>{const t=e.target.closest('th[data-sort]');if(!t)return;isf.sort=t.dataset.sort;if([...$('#iSort').options].some(o=>o.value===isf.sort))$('#iSort').value=isf.sort;invList()});
DESKQ.addEventListener('change',deskMode);
deskMode();


/* ================= PRO : mode client, lot, bon de rachat, registre, bilan, annonces ================= */
const saveLot=()=>{ls.set('lot',lot);refreshLot()};
const saveReg=()=>{ls.set('reg',reg);if(typeof syncSoon==='function')syncSoon()};
const r10=v=>Math.floor(v*10+1e-9)/10;
const offerOf=(v,et)=>v==null?null:bidAt(v,buyPctV(et,v));
function brandName(){return brand.name||'PokéAlex'}
const ETAT_TXT={NM:'Near Mint',EX:'Excellent',GD:'Good',LP:'Light Played',PL:'Played',PO:'Poor'};

/* ---------- Liens externes (Cardmarket…) : toujours hors de l'app, pour ne jamais rester bloqué ---------- */
const STANDALONE=navigator.standalone||matchMedia('(display-mode: standalone)').matches;
document.addEventListener('click',e=>{
  const a=e.target.closest('a[href^="http"]');if(!a||e.defaultPrevented)return;
  let u;try{u=new URL(a.href)}catch(_){return}
  if(u.origin===location.origin)return;
  e.preventDefault();
  // Mac : petite fenêtre à part (toujours la même), centrée, qu'on ferme pour revenir à l'app
  const big=matchMedia('(min-width:1024px) and (pointer:fine)').matches;
  let w=null;
  if(big){const W=Math.min(1100,screen.availWidth-120),H=Math.min(780,screen.availHeight-120),L=Math.round((screen.availWidth-W)/2),T=Math.round((screen.availHeight-H)/2);
    w=window.open(a.href,'pokealex-ext',`popup,width=${W},height=${H},left=${L},top=${T}`);if(w){try{w.opener=null;w.focus()}catch(_){}}}
  else w=window.open(a.href,'_blank','noopener');
  if(!w&&!big&&!STANDALONE)location.href=a.href;
});

/* ---------- Cartes gradées : liens gratuits vers les ventes réussies ---------- */
const GCOS=['PSA','CGC','PCA','Collect Aura','BGS','SGC','Autre'];
const enNameCache={};
async function enName(id,lang,fallback){
  if(lang==='en')return fallback;
  if(enNameCache[id])return enNameCache[id];
  if(lang==='fr'){try{const r=await fetch('https://api.tcgdex.net/v2/en/cards/'+encodeURIComponent(id),{signal:AbortSignal.timeout(4000)});if(r.ok){const j=await r.json();if(j.name)return enNameCache[id]={name:j.name,set:j.set?.name||''}}}catch(e){}}
  return fallback;
}
function gradeLinks(ctx){
  // Toutes sociétés : syntaxe eBay « (a,b,c) » = n'importe lequel de ces mots
  const ALLG='(PSA,PCA,CGC,BGS,SGC,"Collect Aura",gradée,graded)';
  const g=ctx.co?[ctx.co==='Collect Aura'?'"Collect Aura"':ctx.co,ctx.n].filter(Boolean).join(' '):(ctx.n?ALLG+' '+ctx.n:ALLG);
  const E=x=>encodeURIComponent(String(x).replace(/-(?=(ex|EX|GX|V|VMAX|VSTAR)\b)/g,' ').replace(/\s+/g,' ').trim());
  const sold='&LH_Sold=1&LH_Complete=1&_sop=13';
  // Langue de la carte : les sites internationaux écrivent « French » / « Japanese » dans le titre
  const JF=ctx.lang==='ja'?'(jap,japonaise,japanese,jp)':'';
  const LW=ctx.lang==='fr'?'French':ctx.lang==='ja'?'Japanese':'',LT=ctx.lang==='fr'?'cartes françaises':ctx.lang==='ja'?'cartes japonaises':'cartes anglaises';
  return [
    [`eBay.fr · ventes réussies (nom + numéro)`,`https://www.ebay.fr/sch/i.html?_nkw=${E(ctx.name+' '+ctx.no+' '+JF+' '+g)}${sold}`,`${ctx.name} ${ctx.no} ${g} · ${LT}`],
    [`eBay.fr · recherche large (nom + série)`,`https://www.ebay.fr/sch/i.html?_nkw=${E(ctx.name+' '+(ctx.lang==='ja'?JF:(ctx.set||''))+' '+g)}${sold}`,`${ctx.name} ${ctx.lang==='ja'?'japonaise':ctx.set||''} ${g}`],
    [`eBay.com · ventes réussies (monde)`,`https://www.ebay.com/sch/i.html?_nkw=${E(ctx.nameEn+' '+ctx.no+' '+LW+' '+g)}${sold}`,`${ctx.nameEn} ${ctx.no} ${LW} ${g} · ${LT} vendues à l'étranger`],
    ['PriceCharting · cote par note',`https://www.pricecharting.com/search-products?q=${E(ctx.nameEn+' '+(LW?LW+' ':'')+(ctx.setEn&&ctx.setEn!=='japanese'?ctx.setEn+' ':'')+ctx.noShort)}&type=prices`,`toutes les notes, en dollars${LW?' · '+LT+' si elles y sont':''}`],
    ['PSA · prix réalisés aux enchères',`https://www.google.com/search?q=${E('site:psacard.com/auctionprices '+ctx.nameEn+' '+LW+' '+(ctx.setEn&&ctx.setEn!=='japanese'?ctx.setEn:''))}`,`historique des ventes PSA${LW?' · '+LT:''}`]
  ];
}
let grCtx=null;
let grRate=ls.get('grRate',70); // rachat carte gradée : % du prix de vente constaté
function gcOut(arr){
  const xs=(arr||[]).map(x=>parseEur(x)).filter(x=>x>0).sort((a,b)=>a-b),pp=!xs.length&&grCtx?.pp;
  if(!xs.length&&!pp)return `<div class="small">Ton max sera ${grRate} % du prix de vente constaté (réglable dans Réglages → Prix de rachat).</div>`;
  if(pp){const max=bidAt(pp.v,grRate),cl=bidAt(pp.v,Math.max(10,grRate-5));
    return `<div class="gcRes"><span>Prix de vente retenu<b>${eur(pp.v)}</b><i>${esc(pp.co)} ${esc(String(pp.n).replace('.',','))} · médiane de ${pp.nb} vente${pp.nb>1?'s':''} eBay</i></span><span class="mx">Ton max · ${grRate} %<b>${eur(max)}</b></span></div>
  ${grCtx?.id?`<button class="sec" data-gcsave="${pp.v}" data-nb="${pp.nb}" style="width:100%;margin:8px 0 0">💾 Enregistrer ${eur(pp.v)} comme cote ${esc(pp.co)} ${esc(String(pp.n).replace('.',','))}</button>`:''}
  <div class="small">Offre de départ conseillée : <b>${eur(cl)}</b> (${Math.max(10,grRate-5)} %).${pp.nb<3?' ⚠ Moins de 3 ventes : cote fragile, vérifie sur eBay.':''}</div>`}
  const med=xs.length%2?xs[(xs.length-1)/2]:(xs[xs.length/2-1]+xs[xs.length/2])/2;
  const max=bidAt(med,grRate),cl=bidAt(med,Math.max(10,grRate-5));
  return `<div class="gcRes"><span>Prix de vente retenu<b>${eur(med)}</b><i>médiane de ${xs.length} vente${xs.length>1?'s':''}</i></span><span class="mx">Ton max · ${grRate} %<b>${eur(max)}</b></span></div>
  ${grCtx?.id?`<button class="sec" data-gcsave="${Math.round(med*100)/100}" data-nb="${xs.length}" style="width:100%;margin:8px 0 0">💾 Enregistrer ${eur(med)} comme cote ${grCtx.co&&grCtx.n?esc(grCtx.co)+' '+esc(String(grCtx.n).replace('.',',')):'(choisis société + note)'}</button>`:''}
  <div class="small">Offre de départ conseillée : <b>${eur(cl)}</b> (${Math.max(10,grRate-5)} %). Prix en dollars : convertis-les en euros avant de les taper.</div>`;
}
document.addEventListener('input',e=>{const g=e.target.dataset?.gi;if(g!=null&&grCtx){(grCtx.salesA=grCtx.salesA||[])[+g]=e.target.value;$('#gcOut').innerHTML=gcOut(grCtx.salesA)}});
document.addEventListener('keydown',e=>{const g=e.target.dataset?.gi;if(g!=null&&e.key==='Enter'){e.preventDefault();const n=document.querySelector(`[data-gi="${+g+1}"]`);if(n)n.focus();else e.target.blur()}});
async function gradeSheet(ctx){
  grCtx=ctx;if(ctx.co==null)ctx.co='';if(ctx.n==null)ctx.n='';ctx.nameEn=ctx.nameEn||ctx.name;ctx.noShort=String(ctx.no).split('/')[0].replace(/^0+(?=\d)/,'');
  const draw=()=>{const L2=gradeLinks(ctx);
    gSheet(`<h2>💎 Prix des cartes gradées</h2><div class="small" style="margin:-6px 0 10px">${esc(ctx.title)}<br>Ventes réellement conclues (les 90 derniers jours sur eBay), toutes sociétés de gradation par défaut : PSA, PCA, CGC, Collect Aura, BGS, SGC. Compare les ventes de la même société et de la même note.</div>
    <div class="chips wrap">${[['','Toutes les sociétés'],...GCOS.filter(x=>x!=='Autre').map(x=>[x,x])].map(([v,l])=>`<button data-gco="${v}" class="${ctx.co===v?'on':''}">${l}</button>`).join('')}</div>
    <div class="chips wrap" style="margin-top:6px">${[['','Toutes notes'],['10','10'],['9.5','9.5'],['9','9'],['8','8'],['7','7']].map(([v,l])=>`<button data-gn="${v}" class="${ctx.n===v?'on':''}">${l}</button>`).join('')}</div>
    ${pptKey()?`<div id="pptOut">${pptBlock(ctx)}</div>`:''}
    <div class="glinks">${L2.map(([t,u,d])=>`<a href="${esc(u)}" target="_blank" rel="noopener"><b>${t}</b><span>${esc(String(d).replace(/\(PSA,PCA[^)]*\)/,'toutes sociétés').replace(/\s+/g,' ').trim())}</span></a>`).join('')}</div>
    <div class="gcalc"><b>💶 Ton prix de rachat</b>
      <div class="small">Tape le prix des 3 à 5 dernières ventes (même société, même note), une vente par case.</div>
      <div class="gcIns">${[0,1,2,3,4].map(k=>`<div class="eu"><input class="gcI" data-gi="${k}" inputmode="decimal" placeholder="Vente ${k+1}" value="${esc((ctx.salesA||[])[k]||'')}" autocomplete="off"><span>€</span></div>`).join('')}</div>
      <div id="gcOut">${gcOut(ctx.salesA)}</div></div>
    <div class="small">Peu ou pas de résultat ? Choisis « Toutes notes » ou essaie la recherche large : certaines cartes gradées (surtout en français) se vendent rarement. Les sites américains affichent des prix en dollars.</div>
    <button class="close" data-gclose="1">Fermer</button>`)};
  // une réponse du réseau arrivée après la fermeture ne doit pas rouvrir la fenêtre, ni remplacer celle ouverte depuis
  draw();ctx.draw=()=>{if(!$('#gSheet').hidden&&$('#gIn .gcalc'))draw()};
  if(ctx.enP){const en=await ctx.enP;if(en&&grCtx===ctx){ctx.nameEn=en.name;ctx.setEn=en.set;ctx.draw()}}
  if(pptKey()&&grCtx===ctx)pptLoad(ctx);
}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-grade]');
  if(b){const card=b.closest('.card'),st=card&&CS.get(card.dataset.id);if(!st)return;const c=st.c;
    const no=printed(c.localId,c.set?.id).replace(/<[^>]+>/g,'');const nm=c.cmName||c.name;
    const name=LANG==='ja'?(jpFr(c.name)||c.cmName||c.name):c.name;
    gradeSheet({id:c.id,lang:LANG,title:`${c.name} · ${c.set?.name||''} · ${no}`,name,no,set:LANG==='ja'?'japanese':(c.set?.name||''),nameEn:LANG==='en'?c.name:(c.cmName||''),setEn:LANG==='en'?c.set?.name:(LANG==='ja'?'japanese':''),enP:LANG==='fr'?enName(c.id,'fr',null):LANG==='ja'&&!c.cmName?loadJPEN().then(()=>{const e=jpEn(c.name);return e?{name:e,set:'japanese'}:null}):null});return}
  const pk=e.target.closest('[data-pptpick]');if(pk&&grCtx){const [co,n,v,nb]=pk.dataset.pptpick.split('|');grCtx.pp={co,n,v:+v,nb:+nb};grCtx.salesA=[];grCtx.draw();setTimeout(()=>$('#gcOut')?.scrollIntoView({block:'nearest',behavior:'smooth'}),50);return}
  if(e.target.closest('[data-pptretry]')&&grCtx){grCtx.ppt=null;pptLoad(grCtx,true);return}
  const co=e.target.closest('[data-gco]');if(co&&grCtx){grCtx.co=co.dataset.gco;grCtx.draw();return}
  const n=e.target.closest('[data-gn]');if(n&&grCtx){grCtx.n=n.dataset.gn;grCtx.draw();return}
});


/* ---------- PokémonPriceTracker : ventes eBay réelles des cartes gradées (clé personnelle, gardée sur l'appareil, jamais synchronisée) ---------- */
const PPT='https://www.pokemonpricetracker.com/api/v2';
const pptKey=()=>{try{return localStorage.getItem('pptKey')||''}catch(e){return ''}};
const PPTCO={psa:'PSA',cgc:'CGC',bgs:'BGS',sgc:'SGC',tag:'TAG',pca:'PCA',ace:'ACE'};
async function pptGet(path){const k=pptKey();if(!k)throw new Error('nokey');
  const r=await fetch(PPT+path,{headers:{Authorization:'Bearer '+k}});
  const left=r.headers.get('X-RateLimit-Daily-Remaining');if(left!=null&&left!=='')ls.set('pptLeft',{n:+left,t:Date.now()});
  if(r.status===401||r.status===403)throw new Error('auth');if(r.status===429)throw new Error('quota');if(!r.ok)throw new Error('http');
  return r.json()}
const PPTERR={nokey:'Aucune clé enregistrée (Réglages › Prix de rachat).',auth:'Clé refusée par PokémonPriceTracker : vérifie-la ou régénère-la sur ton tableau de bord, puis recolle-la.',quota:'Crédits du jour épuisés (100 par jour en gratuit) : ça repart à 1 h du matin, heure de Paris.',http:'PokémonPriceTracker ne répond pas correctement pour l\'instant.',net:'Pas de connexion à PokémonPriceTracker.'};
const pptErr=e=>PPTERR[e?.message]||PPTERR.net;
function pptParse(card){ // → [{co,n,v(€),usd,nb}] trié par société puis note décroissante
  const g=card?.ebay?.salesByGrade||{},out=[];
  for(const[k,x]of Object.entries(g)){const m=/^([a-z]+)[_-]?(\d+(?:[._]\d)?)$/i.exec(k);if(!m||!x)continue;
    const usd=+(x.medianPrice??x.averagePrice??(typeof x.smartMarketPrice==='number'?x.smartMarketPrice:x.smartMarketPrice?.price));const nb=+(x.count||0);
    if(!(usd>0)||!(nb>0))continue;
    out.push({co:PPTCO[m[1].toLowerCase()]||m[1].toUpperCase(),n:m[2].replace('_','.'),usd,v:Math.round(usd*FX*100)/100,nb})}
  const ord=['PSA','CGC','BGS','SGC','TAG','PCA'];
  return out.sort((a,b)=>((ord.indexOf(a.co)+99)%99)-((ord.indexOf(b.co)+99)%99)||parseFloat(b.n)-parseFloat(a.n))}
function pptNum(card){const raw=String(card?.cardNumber??card?.number??card?.localId??'');const m=/^\s*0*([A-Za-z]*\d+)/.exec(raw);return m?m[1].toLowerCase():''}
async function pptLoad(ctx,force){
  const lang=ctx.lang==='ja'?'japanese':'english',q=`${ctx.nameEn||ctx.name} ${ctx.noShort}`.trim(),ck=lang+'|'+q.toLowerCase();
  const C=ls.get('pptC',{});const hit=C[ck];
  if(hit&&!force&&Date.now()-hit.t<864e5){ctx.ppt={ok:1,card:hit.d,t:hit.t};ctx.draw&&grCtx===ctx&&ctx.draw();return}
  ctx.ppt={load:1};ctx.draw&&grCtx===ctx&&ctx.draw();
  try{const j=await pptGet(`/cards?search=${encodeURIComponent(q)}&limit=1&includeEbay=true${lang==='japanese'?'&language=japanese':''}`);
    const card=Array.isArray(j?.data)?j.data[0]:j?.data||null;
    const d=card?{name:card.name||card.cardName||'',set:card.setName||card.set?.name||(typeof card.set==='string'?card.set:''),num:pptNum(card),img:card.imageCdnUrl200||card.imageCdnUrl400||'',ebay:{salesByGrade:card.ebay?.salesByGrade||{}}}:null;
    const keys=Object.keys(C);if(keys.length>150)for(const k of keys.sort((a,b)=>C[a].t-C[b].t).slice(0,keys.length-150))delete C[k];
    C[ck]={t:Date.now(),d};ls.set('pptC',C);ctx.ppt={ok:1,card:d,t:Date.now()};
  }catch(e){ctx.ppt={err:pptErr(e)}}
  if(grCtx===ctx)ctx.draw()}
function pptBlock(ctx){const P=ctx.ppt;
  if(!P||P.load)return `<div class="pptB"><span class="spin sm"></span> Ventes gradées eBay en cours de lecture…</div>`;
  if(P.err)return `<div class="pptB"><b>Ventes gradées automatiques</b><div class="small">${esc(P.err)}</div><button class="sec" data-pptretry="1" style="width:100%;margin-top:8px">Réessayer</button></div>`;
  const c=P.card;if(!c)return `<div class="pptB"><b>Ventes gradées automatiques</b><div class="small">Aucune carte trouvée pour « ${esc(ctx.nameEn||ctx.name)} ${esc(ctx.noShort)} ». Utilise les liens eBay ci-dessous.</div></div>`;
  const want=String(ctx.noShort||'').replace(/^0+(?=\d)/,'').toLowerCase(),bad=c.num&&want&&c.num!==want;
  let rows=pptParse(c);const all=rows.length;
  if(ctx.co)rows=rows.filter(r=>r.co===ctx.co);if(ctx.n)rows=rows.filter(r=>r.n===String(ctx.n));
  const head=`<div class="pptH">${c.img?`<img src="${esc(c.img)}" alt="" loading="lazy">`:''}<div><b>${esc(c.name||'Carte trouvée')}</b><span>${esc(c.set||'')}${c.num?' · n° '+esc(c.num):''}</span>${bad?`<em class="koc">⚠ Numéro différent de ta carte (${esc(want)}) : ces prix ne sont probablement pas les bons.</em>`:'<em>Vérifie que c\'est bien ta carte avant de t\'en servir.</em>'}${ctx.lang==='fr'?'<em class="pptFr">⚠ Ventes de la version anglaise (le marché américain ne sépare pas les françaises) : une française gradée se vend en général moins cher, garde de la marge.</em>':''}</div></div>`;
  const list=rows.length?`<div class="pptL">${rows.slice(0,14).map(r=>`<button data-pptpick="${esc(r.co)}|${esc(r.n)}|${r.v}|${r.nb}" class="${ctx.pp&&ctx.pp.co===r.co&&ctx.pp.n===r.n?'on':''}"><b>${esc(r.co)} ${esc(r.n.replace('.',','))}</b><span>${r.nb} vente${r.nb>1?'s':''}</span><i>${eur(r.v)}</i><small>${Math.round(r.usd)} $</small></button>`).join('')}</div><div class="small">Médiane des ventes eBay conclues (sans les frais de port), convertie à ${String(FX).replace('.',',')} € pour 1 $. Touche une note pour calculer ton max.</div>`
    :`<div class="small">${all?'Aucune vente pour ce filtre : choisis « Toutes les sociétés » ou « Toutes notes ».':'Aucune vente gradée enregistrée pour cette carte : utilise les liens eBay ci-dessous.'}</div>`;
  return `<div class="pptB"><div class="pptT"><b>Ventes gradées réelles</b><span>${P.t?'mis à jour '+agoShort(P.t):''}</span></div>${head}${bad?'':list}</div>`}
function pptUI(){const st=$('#pptSt');if(!st)return;const k=pptKey(),L=ls.get('pptLeft',null);
  st.innerHTML=k?`✅ Clé enregistrée sur cet appareil${L&&Date.now()-L.t<864e5?` · ${L.n} crédits restants aujourd'hui`:''}`:'Aucune clé sur cet appareil.';
  $('#pptTest').hidden=!k;$('#pptDel').hidden=!k;$('#pptKey').value=''}
document.addEventListener('click',async e=>{
  if(e.target.closest('#pptSave')){const v=$('#pptKey').value.trim();
    if(!v){toast('Colle d\'abord ta clé dans la case');return}
    if(/\s/.test(v)||v.length<16){toast('Ça ne ressemble pas à une clé : recopie-la depuis ton tableau de bord');return}
    try{localStorage.setItem('pptKey',v)}catch(x){}$('#pptKey').value='';pptUI();toast('✓ Clé enregistrée : je la teste…');e.target.blur();
    try{await pptGet('/sets?limit=1');toast('✅ Clé valide : les ventes gradées sont branchées')}catch(x){toast('⚠ '+pptErr(x))}pptUI();return}
  if(e.target.closest('#pptTest')){toast('Test en cours…');try{await pptGet('/sets?limit=1');toast('✅ Clé valide')}catch(x){toast('⚠ '+pptErr(x))}pptUI();return}
  if(e.target.closest('#pptDel')){try{localStorage.removeItem('pptKey')}catch(x){}ls.set('pptC',{});pptUI();toast('Clé retirée de cet appareil')}
});
/* ---------- Fermeture des fenêtres : croix fixe en haut, glisser vers le bas, toucher à côté ---------- */
function closeSheet(sh){
  if(!sh||sh.hidden)return;
  const btns=[...sh.querySelectorAll('.close,[data-gclose]')].filter(b=>b.offsetParent!==null&&!b.closest('.xBar'));
  const b=btns.find(b=>/^(Fermer|Annuler|OK|Terminé)/i.test(b.textContent.trim()))||btns[btns.length-1];
  if(b)b.click();
  if(!sh.hidden&&sh.id!=='printArea')sh.hidden=true;
  if(!sh.hidden&&sh.id==='printArea')sh.hidden=true;
}
function addX(box){
  if(!box||box.firstElementChild?.classList.contains('xBar'))return;
  box.insertAdjacentHTML('afterbegin','<div class="xBar"><span class="grabber"></span><button class="xClose" aria-label="Fermer">✕</button></div>');
}
const xInit=()=>document.querySelectorAll('.sheet .in,#printArea').forEach(box=>{
  if(box.dataset.xo)return;box.dataset.xo=1;addX(box);new MutationObserver(()=>addX(box)).observe(box,{childList:true});
});
xInit();if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',xInit);
document.addEventListener('click',e=>{
  const x=e.target.closest('.xClose');if(x){e.preventDefault();e.stopPropagation();closeSheet(x.closest('.sheet,#printArea'));return}
  if(e.target.classList&&e.target.classList.contains('sheet'))closeSheet(e.target);
},true);
// Glisser la fenêtre vers le bas pour la fermer (téléphone)
{let sy=0,dy=0,box=null,drag=false;
document.addEventListener('touchstart',e=>{const b=e.target.closest('.sheet .in');if(!b||e.touches.length>1)return;
  if(b.scrollTop>2&&!e.target.closest('.xBar'))return;
  if(e.target.closest('input,textarea,select,input[type=range]'))return;
  box=b;sy=e.touches[0].clientY;dy=0;drag=false},{passive:true});
document.addEventListener('touchmove',e=>{if(!box)return;dy=e.touches[0].clientY-sy;
  if(!drag&&dy>8&&box.scrollTop<=0)drag=true;
  if(drag){if(dy<0)dy=0;box.style.transition='none';box.style.transform=`translateY(${dy}px)`;if(e.cancelable)e.preventDefault()}
  else if(dy<-4)box=null},{passive:false});
document.addEventListener('touchend',()=>{if(!box)return;const b=box;box=null;
  b.style.transition='transform .22s ease';
  if(drag&&dy>110){b.style.transform='translateY(110%)';setTimeout(()=>{closeSheet(b.closest('.sheet'));b.style.transition='';b.style.transform=''},200)}
  else{b.style.transform='';setTimeout(()=>b.style.transition='',230)}
  drag=false});}

/* ---------- Mode hors ligne : prix Cardmarket de toutes les cartes (FR, JAP, EN) gardés sur l'appareil ---------- */
const OFFS={};
async function loadOff(lang=LANG,force){
  if(!OFFS[lang]){const c=await idbGetK('kv','off-'+lang);if(c&&c.fix)OFFS[lang]=c}
  // rechargé aussi à chaque mise en ligne (nouvelle version) : une fiche corrigée la nuit est prise tout de suite
  if(navigator.onLine!==false&&(force||!OFFS[lang]||OFFS[lang].av!=='__APP_V__'||Date.now()-OFFS[lang].got>12*36e5)){
    try{const m=await getJSON(`data/offline-${lang}.json?v=__APP_V__&d=`+dayKey(),1,60000);if(m?.p){OFFS[lang]={got:Date.now(),av:'__APP_V__',updated:m.updated,p:m.p,fix:m.fix||{}};idbPutK('kv','off-'+lang,OFFS[lang])}}catch(e){}
  }
  OFF=OFFS[LANG]||null;if($('#offInfo'))offInfo();
  return OFFS[lang];
}
function offCard(id,lang=LANG){
  const a=OFFS[lang]?.p?.[id];if(!a)return null;
  const o=byId.get(id),S=o?setOf(o.sid):{};
  const K=['idProduct','trend','avg7','avg30','low','avg1','trend-holo','avg7-holo','avg30-holo','low-holo'],cm={};
  K.forEach((x,i)=>{if(a[i])cm[x]=a[i]});
  return {id,localId:o?.no||'',name:o?.n||id,set:{id:o?.sid||'',name:S.n||''},rarity:'',image:o?imgObj(o).image:null,
    variants:{normal:!(a[10]&2),holo:!!(a[10]&2),reverse:!!(a[10]&1)},pricing:{cardmarket:cm},offline:1,pmatch:a[11]||0};
}
async function offFetch(id,lang){await loadOff(lang);let d=offCard(id,lang),L2=lang;
  if(!d&&lang!=='ja'){const o=lang==='fr'?'en':'fr';await loadOff(o);const a=OFFS[o]?.p?.[id];if(a){OFFS[lang]=OFFS[lang]||{p:{},got:Date.now()};OFFS[lang].p[id]=a;d=offCard(id,lang);L2=o}}
  return d?{t:OFFS[L2].updated||OFFS[L2].got,d,stale:true}:null}
// Prépare tout pour une utilisation sans réseau : les 3 bases de cartes + leurs prix + noms japonais
async function prepOffline(force){
  if(navigator.onLine===false)return;
  for(const l of ['fr','ja','en']){
    const k=l==='fr'?'db':'db-'+l,c=await idbGetK('kv',k);
    if(force||!c||c.av!=='__APP_V__'||Date.now()-(c.got||0)>7*864e5){
      try{const d=await getJSON('data/index'+(l==='fr'?'':'-'+l)+'.json?d='+dayKey(),2,40000);if(d&&!d.pending){d.lang=l;d.got=Date.now();d.av='__APP_V__';await idbPutK('kv',k,d)}}catch(e){}
    }
    await loadOff(l,force);
  }
  try{await loadJPN();await loadJaP()}catch(e){}
  ls.set('offPrep',Date.now());if($('#offInfo'))offInfo();
}
function offInfo(){
  const el=$('#offInfo');if(!el)return;
  el.innerHTML=['fr','ja','en'].map(l=>{const o=OFFS[l];return `<div class="row2"><span>${LANGS[l].flag} Cartes ${LANGS[l].adjs}</span><b>${o?.p?Object.keys(o.p).length.toLocaleString('fr-FR')+' prix · '+ago(o.updated||o.got):'pas encore prêt'}</b></div>`}).join('');
}
function netUI(){
  const off=navigator.onLine===false;document.documentElement.toggleAttribute('data-offline',off);
  stateUI();
}
window.addEventListener('offline',()=>{netUI();toast('📴 Plus de réseau : PokéAlex continue avec les prix de la nuit')});
window.addEventListener('online',()=>{netUI();toast('Réseau retrouvé ✓');try{syncNow()}catch(e){}});
setTimeout(()=>{Promise.all(['fr','ja','en'].map(l=>loadOff(l))).catch(()=>{});if(Date.now()-ls.get('offPrep',0)>20*36e5)setTimeout(()=>prepOffline(),6000)},4000);

/* ---------- Scanner une carte : photo → lecture du numéro (OCR sur le téléphone) → recherche ---------- */
let TESS=null,tessW=null;
function loadTess(){return TESS||(TESS=new Promise((ok,ko)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';s.onload=()=>ok(window.Tesseract);s.onerror=()=>{TESS=null;ko(new Error('ocr'))};document.head.appendChild(s)}))}
async function tessWorker(){
  if(tessW)return tessW;
  const T=await loadTess();
  tessW=await T.createWorker('eng',1,{});
  await tessW.setParameters({tessedit_pageseg_mode:'6'});
  return tessW;
}
// Zone du bas de la carte, agrandie et contrastée (le numéro y est imprimé en petit)
function scanCanvas(bmp,y0,y1,x0=0,x1=1,inv=false){
  const W=bmp.width,H=bmp.height,sy=Math.round(H*y0),sh=Math.round(H*(y1-y0)),sx=Math.round(W*x0),sw=Math.round(W*(x1-x0));
  const sc=Math.min(4,3000/sw),c=document.createElement('canvas');c.width=Math.round(sw*sc);c.height=Math.round(sh*sc);
  const x=c.getContext('2d');x.filter=`grayscale(1) contrast(1.7)${inv?' invert(1)':''}`;x.drawImage(bmp,sx,sy,sw,sh,0,0,c.width,c.height);return c;
}
function numCands(txt){
  const out=[],D={O:'0',o:'0',Q:'0',D:'0',I:'1',l:'1','|':'1',i:'1',Z:'2',z:'2',S:'5',s:'5',B:'8',G:'6',b:'6',g:'9',T:'7'};
  const L={'7':'T','1':'T','6':'G','0':'G','5':'S','8':'B','2':'Z'};
  const PRE=['TG','GG','SV','SWSH','RC','SM','XY','BW','SH','H','SL','SVP','SWSH'];
  const dig=s=>s.split('').map(c=>D[c]||c).join('');
  const t=txt.replace(/[‘’`´]/g,"'").replace(/\s*[\/⁄∕]\s*/g,'/');
  // morceaux « avant / après » la barre oblique
  for(const m of t.matchAll(/([A-Za-z0-9|]{1,8})\/([A-Za-z0-9|]{1,8})/g)){
    let [a,b]=[m[1],m[2]];
    const alts=new Set();
    const mk=(a,b)=>{for(let k=b.length;k>=2;k--)alts.add(a+'/'+b.slice(0,k))};
    // 1) tout en chiffres : 159/086
    mk(dig(a).replace(/\D/g,'').slice(-3),dig(b).replace(/\D/g,''));
    // 2) préfixe lettres (TG, GG, SV…), même mal lu (7G → TG)
    for(const p of PRE){
      const fixP=x=>{const head=x.slice(0,p.length).toUpperCase().split('').map((c,i)=>c===p[i]?c:(L[c]===p[i]?p[i]:c)).join('');return head===p?p+dig(x.slice(p.length)).replace(/\D/g,''):null};
      let A=fixP(a);for(let k=1;!A&&k<=2&&k<a.length-p.length;k++)A=fixP(a.slice(k));const B=fixP(b);if(A&&B&&/\d/.test(A)&&/\d/.test(B))mk(A,B);
      if(A&&!B&&/^\d{2,3}/.test(dig(b)))mk(A,dig(b).replace(/\D/g,''));
      if(A&&!B&&b.length>p.length&&/^\d{2}/.test(dig(b.slice(p.length))))mk(A,p+dig(b.slice(p.length)).replace(/\D/g,''));
    }
    for(const x of alts)if(/^\D{0,4}\d{1,3}\/\D{0,4}\d{2,3}$/.test(x)&&!/^0+\//.test(x))out.push(x);
  }
  for(const m2 of t.matchAll(/\b(SWSH|SVP|SV|SM|XY|BW)\s?([0-9OoIl]{2,3})\b/g))out.push(m2[1]+dig(m2[2]));
  return [...new Set(out)];
}
// Chiffres souvent confondus par la lecture (1↔7, 0↔8…) : variantes testées UNIQUEMENT quand rien de valide n'a été lu.
// Sans danger car chaque variante doit ensuite ressembler à la photo pour être retenue.
const DCONF={0:'869',1:'74',2:'7',3:'851',4:'1',5:'63',6:'508',7:'12',8:'0369',9:'80'};
function fuzzyNums(raw){
  const out=new Set(),valid=x=>{const q=parse(x);return q&&find(q).length};
  for(const x of raw){const m=x.match(/^(\D{0,4})(\d{1,3})\/(\D{0,4})(\d{1,3})$/);if(!m)continue;
    const [,pa,a,pb,b]=m,bs=new Set([b]);if(b.length===2&&a.length===3)for(let d=0;d<10;d++)bs.add(b+d);
    const as=new Set([a]);for(let i=0;i<a.length;i++)for(const r of DCONF[a[i]]||'')as.add(a.slice(0,i)+r+a.slice(i+1));
    const bb=[...bs];for(const v of [...bs])for(let i=0;i<v.length;i++)for(const r of DCONF[v[i]]||'')bb.push(v.slice(0,i)+r+v.slice(i+1));
    for(const A of as)for(const B of bb){const y=pa+A+'/'+pb+B;if(y!==x&&valid(y))out.add(y)}
  }
  return [...out].slice(0,12);
}
async function scanFile(f){
  if(!f)return;
  const url=URL.createObjectURL(f);
  gSheet(`<h2>📷 Lecture du numéro…</h2><img src="${url}" class="scanImg" alt=""><div class="spin"></div><div class="small" id="scanMsg">Première fois : chargement du lecteur (quelques secondes).</div>`);
  try{
    await loadDB();
    const bmp=await createImageBitmap(f);
    const w=await tessWorker();
    $('#scanMsg')&&($('#scanMsg').textContent='Lecture en cours…');
    let c=[];
    const all=new Map(),valid=x=>{const q=parse(x);return q&&find(q).length};
    // bandes horizontales fines et agrandies, en partant du bas de la carte (où est imprimé le numéro)
    const Z=[];for(const y of [.83,.87,.8,.9,.77,.93,.74,.96,.71,.68,.65,.6])Z.push([Math.max(0,y-.04),Math.min(1,y+.04)]);
    // bandes étroites côté gauche (cartes récentes : numéro en bas à gauche) et côté droit (anciennes)
    Z.unshift([.885,.95,0,.42],[.85,.92,0,.5],[.8,.88,0,.5],[.87,.94,.5,1]);
    Z.push([.82,1,0,1,true],[.76,.92,0,1,true]);
    let n=0;
    for(const z of Z){
      const r=await w.recognize(scanCanvas(bmp,...z));n++;
      for(const x of numCands(r.data.text||''))all.set(x,(all.get(x)||0)+1);
      c=[...all.keys()].sort((a,b)=>all.get(b)-all.get(a));
      if($('#scanMsg'))$('#scanMsg').textContent=`Lecture en cours… (${n}/${Z.length})`;
      if(c.some(x=>{const q=parse(x);return q&&find(q).length}))break;
    }
    let ok=c.filter(x=>{const q=parse(x);return q&&find(q).length});
    if(!ok.length)ok=fuzzyNums(c);
    // contrôle par l'image : la photo doit ressembler à l'illustration officielle de la carte trouvée
    if(ok.length){try{
      $('#scanMsg')&&($('#scanMsg').textContent='Vérification de l\'image…');
      const cs=cellSigs(bmp),lbl=o=>o.n+' · '+printed(o.no,o.sid).replace(/<[^>]+>/g,'');
      let rk=await rankCands(cs,ok.flatMap(x=>find(parse(x))),24);
      if(rk[0]&&sure(rk[0].s,rk[1]?.s??-1)){gClose();showCard(rk[0].o.id,null,`📷 Reconnue sur ta photo : numéro lu <b>et</b> image identique (${Math.round(rk[0].s*100)} %)`);toast('📷 '+lbl(rk[0].o));return}
      if(rk.some(a=>a.s!=null)){
        // l'image ne colle pas assez au numéro lu (chiffre mal lu ?) → on compare à toute la série du numéro
        if(!(rk[0].s>=BIN_OK)){
          $('#scanMsg')&&($('#scanMsg').textContent='Le numéro lu ne colle pas à l\'image : recherche dans la série…');
          const sids=[...new Set(rk.map(a=>a.o.sid))].slice(0,2),pool=DB.cards.filter(c=>sids.includes(c[0].slice(0,c[0].length-c[1].length-1))).map(c=>byId.get(c[0])).filter(Boolean).slice(0,500);
          for(let i=0;i<pool.length;i+=16)await Promise.all(pool.slice(i,i+16).map(refSig));
          const r2=(await rankCands(cs,pool,99)).filter(a=>a.s!=null);
          if(r2[0]&&r2[0].s>=.85&&r2[0].s-(r2[1]?.s??-1)>=.3){gClose();showCard(r2[0].o.id,null,`📷 Reconnue par l'image (${Math.round(r2[0].s*100)} %) — le numéro était mal lu`);toast('📷 '+lbl(r2[0].o));return}
          if(r2[0]&&r2[0].s>(rk[0].s??-1))rk=r2;
        }
        // pas de certitude : on ne choisit jamais à ta place
        gSheet(`<h2>📷 Laquelle est-ce ?</h2><div class="small">Je ne suis pas sûr à 100 % : touche la bonne carte (classées par ressemblance avec ta photo).</div>
          <div class="bpick"><img src="${url}" alt="" class="bbig"><div class="balts">${rk.slice(0,4).map(a=>`<button class="balt" data-scanid="${esc(a.o.id)}">${imgTag(imgObj(a.o))}<span><b>${esc(a.o.n)}</b><br>${esc(printed(a.o.no,a.o.sid).replace(/<[^>]+>/g,''))} · ${esc(setOf(a.o.sid).n||a.o.sid)}<br><i>${a.s==null?'image indisponible':Math.max(0,Math.round(a.s*100))+' % de ressemblance'}</i></span></button>`).join('')}</div></div>
          <button class="addInv" id="scanAgain">📷 Reprendre une photo</button><button class="close" data-gclose="1">Fermer</button>`);
        return;
      }
    }catch(e){}}
    if(ok.length===1){gClose();input=ok[0];fresh=true;scanPend(find(parse(input)).map(o=>o.id));show();search(input);toast('📷 Numéro lu : '+ok[0]);return}
    const list=ok;
    gSheet(`<h2>📷 ${list.length?'Quel numéro ?':'Numéro non lu'}</h2><img src="${url}" class="scanImg" alt="">
      ${list.length?`<div class="ex">${list.map(x=>`<button data-scanq="${esc(x)}">${esc(x)}</button>`).join('')}</div>`:'<div class="small">Je n\'ai pas réussi à lire le numéro. Prends la carte bien à plat, en entier, sans reflet, puis réessaie — ou tape le numéro.</div>'}
      <button class="addInv" id="scanAgain">📷 Reprendre une photo</button><button class="close" data-gclose="1">Fermer</button>`);
  }catch(e){
    gSheet(`<h2>📷 Scan indisponible</h2><div class="small">Le lecteur de numéro n'a pas pu se charger (il faut du réseau la première fois). Tape le numéro au clavier.</div><button class="close" data-gclose="1">Fermer</button>`);
  }
}
document.addEventListener('click',e=>{
  if(e.target.closest('#scanBtn')||e.target.closest('#scanAgain')){e.preventDefault();gClose();camStart();return}
  const q=e.target.closest('[data-scanq]');if(q){gClose();input=q.dataset.scanq;fresh=true;scanPend(find(parse(input)).map(o=>o.id));show();search(input)}
  const si=e.target.closest('[data-scanid]');if(si){if(SCAN_PENDING?.rk&&si.dataset.scanid in SCAN_PENDING.rk)SCAN_PENDING.auth=SCAN_PENDING.rk[si.dataset.scanid];{const P=SCAN_PENDING,id=si.dataset.scanid;if(P&&!CLIENT)setTimeout(()=>authRun(P,id),600)}gClose();showCard(si.dataset.scanid,null,'📷 Carte choisie après le scan')}
});
document.addEventListener('change',e=>{if(e.target.id==='scanIn')scanFile(e.target.files[0])});

/* ================= Scan pro : cadrage caméra, recto + verso, état estimé ================= */
const RW=630,RH=880,RR=30; // carte redressée (63×88 mm) et rayon des coins arrondis
let CAM=null,SCANET=null,SCAN_PENDING=null,LASTSHOTS=null;
function scanPend(ids){if(SCAN_PENDING&&Date.now()-SCAN_PENDING.t<6e5&&ids?.length){SCANET=Object.assign(SCAN_PENDING,{ids});SCAN_PENDING=null}} // même objet : les analyses lancées en parallèle (authenticité) mettent à jour le rapport affiché
const scanEtFor=id=>SCANET&&SCANET.ids.includes(id)?SCANET:null;
/* --- géométrie : gradients, droites des 4 bords, homographie --- */
function gradOf(d,w,h){
  const gx=new Float32Array(w*h),gy=new Float32Array(w*h);
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=(y*w+x)*4,l=i-4,r=i+4,u=i-w*4,b=i+w*4;
    gx[y*w+x]=Math.abs(d[r]-d[l])+Math.abs(d[r+1]-d[l+1])+Math.abs(d[r+2]-d[l+2]);
    gy[y*w+x]=Math.abs(d[b]-d[u])+Math.abs(d[b+1]-d[u+1])+Math.abs(d[b+2]-d[u+2])}
  return {gx,gy};
}
// Bord de carte = droite (presque) continue, la plus à l'extérieur parmi les plus nettes de la fenêtre
function fitLine(g,w,h,vert,pLo,pHi,outer){
  const Q=vert?h:w,P=vert?w:h,at=vert?(p,q)=>g[q*w+p]:(p,q)=>g[p*w+q];
  const qs=[];for(let q=Math.round(Q*.2);q<Q*.8;q+=Math.max(1,Math.round(Q/140)))qs.push(q);
  pLo=Math.max(1,Math.round(pLo));pHi=Math.min(P-2,Math.round(pHi));if(pHi<=pLo)return null;
  const qc=Q/2,S=qs.map(q=>{let m=0;for(let p=pLo;p<=pHi;p++){const v=at(p,q);if(v>m)m=v}const th=Math.max(36,m*.35),row=new Uint8Array(P);for(let p=pLo;p<=pHi;p++)if(at(p,q)>=th)row[p]=1;return row});
  let best=0;const C=[];
  for(let ti=-10;ti<=10;ti++){const t=ti*.01;
    for(let p0=pLo;p0<=pHi;p0++){let s=0;for(let i=0;i<qs.length;i++){const p=Math.round(p0+t*(qs[i]-qc));if(p<1||p>=P-1)continue;const r=S[i];if(r[p]||r[p-1]||r[p+1])s++}
      if(s>best)best=s;C.push(p0,t,s)}}
  let po=null;for(let k=0;k<C.length;k+=3)if(C[k+2]>=best*.72&&(po==null||(outer<0?C[k]<po:C[k]>po)))po=C[k];
  // dans ce groupe de droites, la plus nette (le centre du bord, pas sa bavure côté fond)
  let pk=null,ps=-1;for(let k=0;k<C.length;k+=3)if(Math.abs(C[k]-po)<=5&&C[k+2]>ps){ps=C[k+2];pk=[C[k],C[k+1]]}
  return pk?{p0:pk[0],t:pk[1],qc,score:best/qs.length}:null;
}
function quadOf(d,w,h,win){
  const {gx,gy}=gradOf(d,w,h);
  const L=fitLine(gx,w,h,true,win.l[0]*w,win.l[1]*w,-1),R=fitLine(gx,w,h,true,win.r[0]*w,win.r[1]*w,1),
        T=fitLine(gy,w,h,false,win.t[0]*h,win.t[1]*h,-1),B=fitLine(gy,w,h,false,win.b[0]*h,win.b[1]*h,1);
  if(!L||!R||!T||!B)return null;
  const X=(V,Hh)=>{const x=(V.p0+V.t*(Hh.p0-Hh.t*Hh.qc-V.qc))/(1-V.t*Hh.t);return [x,Hh.p0+Hh.t*(x-Hh.qc)]};
  const q=[X(L,T),X(R,T),X(R,B),X(L,B)],dd=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  const ar=(dd(q[0],q[1])+dd(q[3],q[2]))/(dd(q[0],q[3])+dd(q[1],q[2]));
  return {q,ar,score:Math.min(L.score,R.score,T.score,B.score)};
}
/* --- détection précise : bord choisi par contraste avec le fond, puis calage au sous-pixel --- */
// Couleurs du fond : pourtour de l'image (la carte est au centre)
function bgModel(d,w,h){
  const S=[],band=Math.max(2,Math.round(Math.min(w,h)*.03));
  for(let k=0;k<192;k++){const t=(k>>2)/48+.01,side=k&3,o=(k*5)%band;let x,y;
    if(side===0){x=Math.round(t*(w-1));y=o}else if(side===1){x=w-1-o;y=Math.round(t*(h-1))}else if(side===2){x=Math.round(t*(w-1));y=h-1-o}else{x=o;y=Math.round(t*(h-1))}
    const i=(y*w+x)*4;S.push(d[i],d[i+1],d[i+2])}
  // la carte peut toucher le pourtour (carte plus grande que le cadre) : on ne garde que les couleurs majoritaires
  const n=S.length/3,cnt=new Array(n).fill(0),lk=(a,b)=>{const t=S[a]+S[a+1]+S[a+2]+1,u=S[b]+S[b+1]+S[b+2]+1,l=t/u;return l>.7&&l<1.43&&Math.abs(S[a]/t-S[b]/u)+Math.abs(S[a+1]/t-S[b+1]/u)+Math.abs(S[a+2]/t-S[b+2]/u)<.05};
  for(let a=0;a<n;a++)for(let b=0;b<n;b++)if(lk(a*3,b*3))cnt[a]++;
  const mx=Math.max(...cnt),K=[];for(let a=0;a<n;a++)if(cnt[a]>=mx*.3)K.push(S[a*3],S[a*3+1],S[a*3+2]);
  return K;
}
function bgNear(S,d,i,thr){const r=d[i],g=d[i+1],b=d[i+2];for(let k=0;k<S.length;k+=3)if(Math.abs(S[k]-r)+Math.abs(S[k+1]-g)+Math.abs(S[k+2]-b)<thr)return 1;return 0}
// Pour un côté : droites candidates (vote), puis la bonne = nette, continue, avec le fond juste à l'extérieur
function sideLine(g,d,w,h,vert,pLo,pHi,outer,S,qLo,qHi,lim,tmax=.12){
  const Q=vert?h:w,P=vert?w:h,at=vert?(p,q)=>g[q*w+p]:(p,q)=>g[p*w+q];
  qLo=qLo??Q*.18;qHi=qHi??Q*.82;const qs=[];for(let q=Math.round(qLo);q<qHi;q+=Math.max(1,Math.round((qHi-qLo)/100)))qs.push(q);if(qs.length<8)return null;
  pLo=Math.max(2,Math.round(pLo));pHi=Math.min(P-3,Math.round(pHi));if(pHi<=pLo)return null;
  const qc=(qLo+qHi)/2,rows=qs.map(q=>{let m=0;for(let p=pLo;p<=pHi;p++){const v=at(p,q);if(v>m)m=v}const th=Math.max(30,m*.3),row=new Uint8Array(P);for(let p=pLo;p<=pHi;p++)if(at(p,q)>=th)row[p]=1;return row});
  const best=new Map();let top=0;
  const tn=Math.round(tmax/.01);for(let ti=-tn;ti<=tn;ti++){const t=ti*.01;
    for(let p0=pLo;p0<=pHi;p0++){let s=0;for(let i=0;i<qs.length;i++){const p=Math.round(p0+t*(qs[i]-qc));if(p<1||p>=P-1)continue;const r=rows[i];if(r[p]||r[p-1]||r[p+1])s++}
      const k=p0;if(!best.has(k)||best.get(k)[1]<s)best.set(k,[t,s]);if(s>top)top=s}}
  if(!top)return null;
  // pics locaux (une droite par groupe de positions voisines)
  const C=[...best.entries()].filter(([p,[t,s]])=>s>=top*.3&&[1,2].every(k=>(best.get(p-k)?.[1]??0)<=s&&(best.get(p+k)?.[1]??0)<=s)).map(([p,[t,s]])=>({p0:p,t,s}));
  const thr=Math.max(30,Math.min(70,w*.0)+48),off=3,ix=(p,q)=>{const x=vert?p:q,y=vert?q:p;return ((Math.max(0,Math.min(h-1,y))*w)+Math.max(0,Math.min(w-1,x)))*4};
  let pick=null,ps=-1;
  for(const c of C){let o=0,n=0,inn=0;
    for(let i=0;i<qs.length;i+=3){const p=Math.round(c.p0+c.t*(qs[i]-qc));o+=bgNear(S,d,ix(p+outer*off,qs[i]),thr);inn+=bgNear(S,d,ix(p-outer*off,qs[i]),thr);n++}
    const out=o/n,ins=inn/n,v=(c.s/top)*(.25+out)*(1.15-ins);c.out=out;c.ins=ins;if(v>ps){ps=v;pick=c}}
  if(!pick)return null;
  // bordure de la même couleur que le fond (argentée sur table grise…) : la ligne choisie est alors le cadre intérieur.
  // S'il existe une droite nette juste à l'extérieur, séparée par une bande unie (la bordure), c'est elle le vrai bord.
  lim=lim??P*.06;
  for(const c of C.filter(c=>outer*(c.p0-pick.p0)>2&&Math.abs(c.p0-pick.p0)<=lim&&c.s>=top*.4&&c.out>=.5).sort((a,b)=>outer*(b.p0-a.p0))){
    let sd=0,n=0;const mean=[0,0,0],vals=[];
    for(let i=0;i<qs.length;i+=2){const pm=Math.round((c.p0+pick.p0)/2+((c.t+pick.t)/2)*(qs[i]-qc)),j=ix(pm,qs[i]);vals.push([d[j],d[j+1],d[j+2]])}
    for(const v of vals)for(let k=0;k<3;k++)mean[k]+=v[k]/vals.length;for(const v of vals){for(let k=0;k<3;k++)sd+=(v[k]-mean[k])**2;n+=3}
    if(Math.sqrt(sd/n)<22){pick=c;break}}
  return {p0:pick.p0,t:pick.t,qc,score:pick.s/qs.length,out:pick.out};
}
// Zone de la carte : plus grand bloc de pixels qui ne ressemblent pas au fond
function cardBox(d,w,h,S){
  const st=4,gw=Math.floor(w/st),gh=Math.floor(h/st),m=new Uint8Array(gw*gh);
  for(let y=0;y<gh;y++)for(let x=0;x<gw;x++)m[y*gw+x]=bgNear(S,d,((y*st+2)*w+x*st+2)*4,54)?0:1;
  // ouverture : on enlève les points isolés (grain du fond)
  const m2=new Uint8Array(gw*gh);for(let y=1;y<gh-1;y++)for(let x=1;x<gw-1;x++){const i=y*gw+x;if(!m[i])continue;let n=0;for(const j of [i-1,i+1,i-gw,i+gw,i-gw-1,i-gw+1,i+gw-1,i+gw+1])n+=m[j];m2[i]=n>=4?1:0}
  const lab=new Int32Array(gw*gh);let best=null,id=0;
  for(let s0=0;s0<gw*gh;s0++){if(!m2[s0]||lab[s0])continue;id++;const st2=[s0];lab[s0]=id;let n=0,x0=1e9,x1=-1,y0=1e9,y1=-1;
    while(st2.length){const i=st2.pop(),x=i%gw,y=(i/gw)|0;n++;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;
      for(const j of [i-1,i+1,i-gw,i+gw])if(j>=0&&j<gw*gh&&m2[j]&&!lab[j]&&Math.abs((j%gw)-x)<=1){lab[j]=id;st2.push(j)}}
    if(!best||n>best.n)best={n,x0,x1,y0,y1}}
  if(!best||best.n<gw*gh*.03)return null;
  const b={x0:best.x0*st,x1:(best.x1+1)*st,y0:best.y0*st,y1:(best.y1+1)*st};b.fill=best.n*st*st/((b.x1-b.x0)*(b.y1-b.y0));
  return b.fill>.45?b:null;
}
function quadOf2(d,w,h,win,tmax=.12){
  const {gx,gy}=gradOf(d,w,h),S=bgModel(d,w,h),bx=cardBox(d,w,h,S);
  let L,R,T,B;
  if(bx&&(bx.x1-bx.x0)<w*.92&&(bx.y1-bx.y0)<h*.92){ // la carte ne remplit pas l'image : on cherche ses bords autour du bloc
    const bw=bx.x1-bx.x0,bh=bx.y1-bx.y0,mx=Math.max(6,bw*.07),my=Math.max(6,bh*.07);
    const lx=bw*.085,ly=bh*.065;
    L=sideLine(gx,d,w,h,true,bx.x0-mx-lx,bx.x0+mx*1.4+bw*tmax*.4,-1,S,bx.y0+bh*.15,bx.y1-bh*.15,lx,tmax);R=sideLine(gx,d,w,h,true,bx.x1-mx*1.4-bw*tmax*.4,bx.x1+mx+lx,1,S,bx.y0+bh*.15,bx.y1-bh*.15,lx,tmax);
    T=sideLine(gy,d,w,h,false,bx.y0-my-ly,bx.y0+my*1.4+bh*tmax*.4,-1,S,bx.x0+bw*.15,bx.x1-bw*.15,ly,tmax);B=sideLine(gy,d,w,h,false,bx.y1-my*1.4-bh*tmax*.4,bx.y1+my+ly,1,S,bx.x0+bw*.15,bx.x1-bw*.15,ly,tmax);
  }
  if(!L||!R||!T||!B){
    L=sideLine(gx,d,w,h,true,win.l[0]*w,win.l[1]*w,-1,S,null,null,null,tmax);R=sideLine(gx,d,w,h,true,win.r[0]*w,win.r[1]*w,1,S,null,null,null,tmax);
    T=sideLine(gy,d,w,h,false,win.t[0]*h,win.t[1]*h,-1,S,null,null,null,tmax);B=sideLine(gy,d,w,h,false,win.b[0]*h,win.b[1]*h,1,S,null,null,null,tmax)}
  if(!L||!R||!T||!B)return null;
  const X=(V,Hh)=>{const x=(V.p0+V.t*(Hh.p0-Hh.t*Hh.qc-V.qc))/(1-V.t*Hh.t);return [x,Hh.p0+Hh.t*(x-Hh.qc)]};
  const q=[X(L,T),X(R,T),X(R,B),X(L,B)],dd=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  const ar=(dd(q[0],q[1])+dd(q[3],q[2]))/(dd(q[0],q[3])+dd(q[1],q[2]));
  return {q,ar,score:Math.min(L.score,R.score,T.score,B.score),bg:Math.min(L.out,R.out,T.out,B.out),S};
}
// Calage fin : profils perpendiculaires au bord sur la photo pleine résolution, pic de contraste au sous-pixel, droite robuste
// Fond (y compris son ombre) : même teinte que le pourtour de l'image, luminosité proche ou plus sombre
function bgLike(S,r,g,b){const t=r+g+b+1;for(let k=0;k<S.length;k+=3){const u=S[k]+S[k+1]+S[k+2]+1,l=t/u;if(l<.35||l>1.25)continue;if(Math.abs(r/t-S[k]/u)+Math.abs(g/t-S[k+1]/u)+Math.abs(b/t-S[k+2]/u)<.035)return 1}return 0}
// Lignes candidates d'un côté : pics de contraste sur des profils perpendiculaires, regroupés en droites (position + inclinaison)
function sideCands(px,q,s,S,Rin,Rout,NP=48){
  const cx=(q[0][0]+q[1][0]+q[2][0]+q[3][0])/4,cy=(q[0][1]+q[1][1]+q[2][1]+q[3][1])/4,side=Math.hypot(q[3][0]-q[0][0],q[3][1]-q[0][1]),st=.5,far=Math.max(3,side*.012);
  const A=q[s],B=q[(s+1)%4],dx=B[0]-A[0],dy=B[1]-A[1],L=Math.hypot(dx,dy),ux=dx/L,uy=dy/L;let nx=-uy,ny=ux;
  {const mx2=(A[0]+B[0])/2,my2=(A[1]+B[1])/2;if((mx2+nx*5-cx)**2+(my2+ny*5-cy)**2<(mx2-cx)**2+(my2-cy)**2){nx=-nx;ny=-ny}}
  const peaks=[],base=[];let gmax=0;
  for(let k=0;k<NP;k++){const u=.1+.8*k/(NP-1),bx=A[0]+dx*u,by=A[1]+dy*u,prof=[];base.push([bx,by]);
    for(let r=-Rin;r<=Rout;r+=st){const x=bx+nx*r,y=by+ny*r;prof.push([px(x,y,0),px(x,y,1),px(x,y,2)])}
    const n=prof.length,D=new Float32Array(n),D6=new Float32Array(n);
    for(let i=6;i<n-6;i++){let v=0,w=0;for(let c=0;c<3;c++){v+=Math.abs(prof[i+2][c]-prof[i-2][c]);w+=Math.abs(prof[i+6][c]-prof[i-6][c])}D[i]=v;D6[i]=w}
    for(let i=7;i<n-7;i++){if(D[i]>gmax)gmax=D[i];if(D[i]>=D[i-1]&&D[i]>D[i+1]&&D[i]>=20){const a=D[i-1],b=D[i],c=D[i+1],sub=Math.max(-.5,Math.min(.5,(a-c)/(2*(a-2*b+c)||1)));
      peaks.push({k,r:-Rin+(i+sub)*st,D:b,sh:b/(D6[i]+1)})}}}
  const pk=peaks.filter(p=>p.D>=Math.max(28,gmax*.07)),tk=k=>(.1+.8*k/(NP-1)-.5)*L,cand=[];
  for(let sl=-.06;sl<=.0601;sl+=.004){const H=new Map();for(const p of pk){const b=Math.round((p.r-sl*tk(p.k))/1.2);let e=H.get(b);if(!e){e=new Set();H.set(b,e)}e.add(p.k)}
    for(const [b,e] of H){const n=new Set([...e,...(H.get(b-1)||[]),...(H.get(b+1)||[])]).size;if(n>=NP*.35)cand.push({r:b*1.2,sl,n})}}
  cand.sort((a,b)=>b.n-a.n);const lns=[];for(const c of cand)if(!lns.some(l=>Math.abs(l.r-c.r)<2.5))lns.push(c);
  const out=[];
  const l0=lns.reduce((m,x)=>!m||Math.abs(x.r)<Math.abs(m.r)?x:m,null),LS=lns.slice(0,10);if(l0&&!LS.includes(l0))LS.push(l0);
  for(const l of LS){const m=pk.filter(p=>Math.abs(p.r-l.sl*tk(p.k)-l.r)<=1.6);if(m.length<NP*.3)continue;
    const pts=m.map(p=>[base[p.k][0]+nx*p.r,base[p.k][1]+ny*p.r]);
    let P=pts,ln=null;for(let it=0;it<4;it++){const mxp=P.reduce((a,p)=>a+p[0],0)/P.length,myp=P.reduce((a,p)=>a+p[1],0)/P.length;let sxx=0,syy=0,sxy=0;for(const [x,y] of P){sxx+=(x-mxp)**2;syy+=(y-myp)**2;sxy+=(x-mxp)*(y-myp)}
      const th=.5*Math.atan2(2*sxy,sxx-syy),dxl=Math.cos(th),dyl=Math.sin(th);ln=[mxp,myp,dxl,dyl];
      const res=pts.map(p=>Math.abs((p[0]-mxp)*-dyl+(p[1]-myp)*dxl)),srt=[...res].sort((a,b)=>a-b),mad=srt[srt.length>>1]||.3;
      P=pts.filter((p,i)=>res[i]<=Math.max(.8,2.5*mad));if(P.length<8)break}
    out.push({ln,r:l.r,sup:new Set(m.map(p=>p.k)).size/NP,D:m.reduce((a,p)=>a+p.D,0)/m.length})}
  return {out,nx,ny};
}
const lineX=(a,b)=>{const [x1,y1,d1x,d1y]=a,[x2,y2,d2x,d2y]=b,den=d1x*d2y-d1y*d2x;if(Math.abs(den)<1e-6)return null;const t=((x2-x1)*d2y-(y2-y1)*d2x)/den;return [x1+d1x*t,y1+d1y*t]};
// Note d'un contour : sur chaque côté, fond juste dehors, carte juste dedans, net contraste ; proportions de carte
function quadScore(px,c,S,arW){
  const cx=(c[0][0]+c[1][0]+c[2][0]+c[3][0])/4,cy=(c[0][1]+c[1][1]+c[2][1]+c[3][1])/4,side=Math.hypot(c[3][0]-c[0][0],c[3][1]-c[0][1]),far=Math.max(3,side*.012);
  let tot=1;
  for(let s=0;s<4;s++){const A=c[s],B=c[(s+1)%4],dx=B[0]-A[0],dy=B[1]-A[1],L=Math.hypot(dx,dy);let nx=-dy/L,ny=dx/L;
    {const mx2=(A[0]+B[0])/2,my2=(A[1]+B[1])/2;if((mx2+nx*5-cx)**2+(my2+ny*5-cy)**2<(mx2-cx)**2+(my2-cy)**2){nx=-nx;ny=-ny}}
    let sc=0;const N=28;
    for(let k=0;k<N;k++){const u=.12+.76*k/(N-1),bx=A[0]+dx*u,by=A[1]+dy*u,o=[0,1,2].map(j=>px(bx+nx*far,by+ny*far,j)),i=[0,1,2].map(j=>px(bx-nx*far,by-ny*far,j));
      const g=Math.min(1,(Math.abs(o[0]-i[0])+Math.abs(o[1]-i[1])+Math.abs(o[2]-i[2]))/90),ob=bgLike(S,...o),ib=bgLike(S,...i);
      sc+=g*(.35+.65*ob)*(1-.6*ib)}
    tot*=Math.max(.01,sc/N)}
  const dd=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),ar=(dd(c[0],c[1])+dd(c[3],c[2]))/(dd(c[0],c[3])+dd(c[1],c[2]));
  return Math.pow(tot,.25)*Math.exp(-(((ar-.716)/arW)**2));
}
function refineQuad(full,sw,sh,q,S,wide){
  const px=(x,y,o)=>{x=Math.max(0,Math.min(sw-1.001,x));y=Math.max(0,Math.min(sh-1.001,y));const x0=x|0,y0=y|0,fx=x-x0,fy=y-y0,i=(y0*sw+x0)*4+o;
    return full[i]*(1-fx)*(1-fy)+full[i+4]*fx*(1-fy)+full[i+sw*4]*(1-fx)*fy+full[i+sw*4+4]*fx*fy};
  const side=Math.hypot(q[3][0]-q[0][0],q[3][1]-q[0][1]),Rin=Math.max(4,side*(wide?.1:.015)),Rout=Math.max(5,side*(wide?.12:.015));
  const SC=[0,1,2,3].map(s=>sideCands(px,q,s,S||[],Rin,Rout).out);
  if(SC.some(a=>!a.length))return null;
  if(!wide){ // calage fin : la droite la plus continue et la plus contrastée près du bord déjà trouvé
    const ls=SC.map(a=>a.sort((x,y)=>y.sup*y.D-x.sup*x.D)[0].ln),c=[lineX(ls[3],ls[0]),lineX(ls[0],ls[1]),lineX(ls[1],ls[2]),lineX(ls[2],ls[3])];
    if(c.some(p=>!p))return null;const mv=Math.max(...c.map((p,i)=>Math.hypot(p[0]-q[i][0],p[1]-q[i][1])));return mv>side*.04?null:c}
  // recherche large : toutes les combinaisons des meilleures droites de chaque côté, on garde le meilleur contour
  const top=SC.map(a=>{const t=a.sort((x,y)=>y.sup*y.D-x.sup*x.D).slice(0,6),n0=a.reduce((m,x)=>Math.abs(x.r)<Math.abs(m.r)?x:m,a[0]);if(!t.includes(n0))t.push(n0);return t});let best=null,bs=-1;
  for(const t of top[0])for(const r of top[1])for(const b of top[2])for(const l of top[3]){
    const c=[lineX(l.ln,t.ln),lineX(t.ln,r.ln),lineX(r.ln,b.ln),lineX(b.ln,l.ln)];if(c.some(p=>!p))continue;
    const v=quadScore(px,c,S||[],wide===2||wide===3?.12:.2);if(v>bs){bs=v;best=c}}
  return best;
}
function homog(dst,src){ // H : point de la carte redressée → point de la photo
  const A=[],b=[];for(let i=0;i<4;i++){const [x,y]=dst[i],[u,v]=src[i];A.push([x,y,1,0,0,0,-u*x,-u*y]);b.push(u);A.push([0,0,0,x,y,1,-v*x,-v*y]);b.push(v)}
  for(let c=0;c<8;c++){let p=c;for(let r=c+1;r<8;r++)if(Math.abs(A[r][c])>Math.abs(A[p][c]))p=r;[A[c],A[p]]=[A[p],A[c]];[b[c],b[p]]=[b[p],b[c]];
    for(let r=0;r<8;r++)if(r!==c){const f=A[r][c]/A[c][c];for(let k=c;k<8;k++)A[r][k]-=f*A[c][k];b[r]-=f*b[c]}}
  const h=b.map((v,i)=>v/A[i][i]);return [...h,1];
}
const hApply=(H,x,y)=>{const z=H[6]*x+H[7]*y+1;return [(H[0]*x+H[1]*y+H[2])/z,(H[3]*x+H[4]*y+H[5])/z]};
function warp(src,sw,sh,H,W,Hh){
  const out=new ImageData(W,Hh),o=out.data;
  for(let y=0;y<Hh;y++)for(let x=0;x<W;x++){let [u,v]=hApply(H,x+.5,y+.5);u-=.5;v-=.5;
    const x0=Math.max(0,Math.min(sw-2,Math.floor(u))),y0=Math.max(0,Math.min(sh-2,Math.floor(v))),fx=Math.min(1,Math.max(0,u-x0)),fy=Math.min(1,Math.max(0,v-y0)),i=(y0*sw+x0)*4,j=(y*W+x)*4;
    for(let c=0;c<3;c++){const a=src[i+c]*(1-fx)+src[i+4+c]*fx,b2=src[i+sw*4+c]*(1-fx)+src[i+sw*4+4+c]*fx;o[j+c]=a*(1-fy)+b2*fy}o[j+3]=255}
  return out;
}
// Photo (canvas) → carte redressée 630×880 + contrôle qualité. prior = la carte est dans le cadre de visée
function rectify(cv,prior){
  const sw=cv.width,sh=cv.height,full=cv.getContext('2d',{willReadFrequently:true}).getImageData(0,0,sw,sh).data;
  const s1=480/Math.max(sw,sh),w1=Math.round(sw*s1),h1=Math.round(sh*s1),c1=document.createElement('canvas');c1.width=w1;c1.height=h1;const x1=c1.getContext('2d',{willReadFrequently:true});x1.filter='blur(.6px)';x1.drawImage(cv,0,0,w1,h1);
  const d1=x1.getImageData(0,0,w1,h1).data;
  const win=prior?{l:[.01,.32],r:[.68,.99],t:[.01,.32],b:[.68,.99]}:{l:[.01,.47],r:[.53,.99],t:[.01,.47],b:[.53,.99]};
  const q1=quadOf2(d1,w1,h1,win,prior?.1:.3);
  let corners=null,coarse=null,S=q1?.S||bgModel(d1,w1,h1);
  if(q1&&q1.score>=.4&&q1.ar>=.6&&q1.ar<=.84){coarse=q1.q.map(([x,y])=>[x/s1,y/s1]);corners=refineQuad(full,sw,sh,coarse,S,prior?3:true)||coarse}
  else if(prior){ // viseur : la carte est dans le cadre → on part du cadre et on cherche chaque bord autour
    const m=CM/(1+2*CM);coarse=[[m*sw,m*sh],[(1-m)*sw,m*sh],[(1-m)*sw,(1-m)*sh],[m*sw,(1-m)*sh]];corners=refineQuad(full,sw,sh,coarse,S,2)}
  if(!corners)return {err:'card'};
  // 2e passe de calage, plus serrée
  const c2=refineQuad(full,sw,sh,corners,S,false);if(c2)corners=c2;
  // bordure unie (dos bleu marine, bord argenté…) prise pour le fond : on élargit jusqu'au vrai bord
  {const gr=borderGrow(cv,corners);if(gr)corners=gr}
  const pxF=(x,y,o)=>{x=Math.max(0,Math.min(sw-1.001,x));y=Math.max(0,Math.min(sh-1.001,y));const x0=x|0,y0=y|0,fx=x-x0,fy=y-y0,i=(y0*sw+x0)*4+o;return full[i]*(1-fx)*(1-fy)+full[i+4]*fx*(1-fy)+full[i+sw*4]*(1-fx)*fy+full[i+sw*4+4]*fx*fy};
  const conf=quadScore(pxF,corners,S,prior?.12:.2);
  const dd=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),ar=(dd(corners[0],corners[1])+dd(corners[3],corners[2]))/(dd(corners[0],corners[3])+dd(corners[1],corners[2]));if(ar<.6||ar>.84)return {err:'card'};
  const Hf=homog([[0,0],[RW,0],[RW,RH],[0,RH]],corners),img=warp(full,sw,sh,Hf,RW,RH);
  return {img,qual:quality(img),corners,coarse,ar,conf};
}
const lumA=(d,i)=>d[i]*.299+d[i+1]*.587+d[i+2]*.114;
const satA=(d,i)=>{const mx=Math.max(d[i],d[i+1],d[i+2]),mn=Math.min(d[i],d[i+1],d[i+2]);return mx?(mx-mn)/mx:0};
function quality(img){
  const d=img.data,W=img.width,H=img.height;let s=0,s2=0,n=0,gl=0,tot=0;
  for(let y=40;y<H-40;y+=2)for(let x=40;x<W-40;x+=2){const i=(y*W+x)*4,l=lumA(d,i),lap=4*l-lumA(d,i-4)-lumA(d,i+4)-lumA(d,i-W*4)-lumA(d,i+W*4);s+=lap;s2+=lap*lap;n++;tot++;if(l>242&&satA(d,i)<.1)gl++}
  const m=s/n;return {sharp:s2/n-m*m,glare:gl/tot};
}
/* --- état : blanchiment des coins et des bords, centrage --- */
function edgeDist(x,y){ // distance au bord de la carte (coins arrondis compris)
  const cx=x<RR?RR:x>RW-1-RR?RW-1-RR:x,cy=y<RR?RR:y>RH-1-RR?RH-1-RR:y;
  if(cx!==x&&cy!==y)return RR-Math.hypot(x-cx,y-cy);
  return Math.min(x,RW-1-x,y,RH-1-y);
}
function wearOf(img,back){
  const d=img.data,band=[];const C=[[0,0],[0,0],[0,0],[0,0]],E=[[0,0],[0,0],[0,0],[0,0]];
  const zone=(x,y)=>{const cz=RR+16;if(x<cz&&y<cz)return['c',0];if(x>RW-1-cz&&y<cz)return['c',1];if(x>RW-1-cz&&y>RH-1-cz)return['c',2];if(x<cz&&y>RH-1-cz)return['c',3];
    const m=Math.min(x,RW-1-x,y,RH-1-y);return['e',m===y?0:m===RW-1-x?1:m===RH-1-y?2:3]}; // bords : haut, droite, bas, gauche
  const px=[];for(let y=0;y<RH;y++)for(let x=0;x<RW;x++){if(y>18&&y<RH-19&&x>18&&x<RW-19)continue;const e=edgeDist(x,y);if(e>=4&&e<=15)px.push(x,y)}
  // couleur de la bordure (médiane)
  const Ls=[],Ss=[];for(let k=0;k<px.length;k+=14){const i=(px[k+1]*RW+px[k])*4;Ls.push(lumA(d,i));Ss.push(satA(d,i))}
  const med=a=>{const b=[...a].sort((x,y)=>x-y);return b[b.length>>1]},rl=med(Ls),rs=med(Ss),spread=med(Ls.map(l=>Math.abs(l-rl)));
  // bordure mesurable : unie et colorée (bleu du verso, jaune…) ; argentée / sans bordure = blanchiment invisible
  const meas=rs>.3&&spread<14&&rl<215;
  // référence locale (un éclairage inégal éclaircit une partie de la bordure sans que ce soit du blanchiment)
  const ref={};for(let k=0;k<px.length;k+=6){const x=px[k],y=px[k+1],[t,z]=zone(x,y),i=(y*RW+x)*4,key=t+z;(ref[key]??=[[],[]]);ref[key][0].push(lumA(d,i));ref[key][1].push(satA(d,i))}
  const thr={};for(const k in ref){/* bordure jaune : le blanc n'est que ~65 au-dessus, le seuil doit rester atteignable */let l=med(ref[k][0]),sa=med(ref[k][1]);if(meas&&k[0]==='c'&&l>rl+70&&sa<rs*.4){l=rl;sa=rs} // coin presque tout blanc : sa propre couleur ne peut pas servir de référence
    thr[k]=[l+Math.min(Math.max(70,(255-l)*.45),(255-l)*.6),sa*.4+.02]}
  const wpx=[];for(let k=0;k<px.length;k+=2){const x=px[k],y=px[k+1],i=(y*RW+x)*4,[t,z]=zone(x,y),A=t==='c'?C:E,[hiL,loS]=thr[t+z]||[rl+70,rs*.4+.02];A[z][1]++;if(lumA(d,i)>hiL&&satA(d,i)<loS){A[z][0]++;if(t==='c'&&wpx.length<4000)wpx.push(x,y)}}
  return {meas,corners:C.map(([a,b])=>b?a/b:0),edges:E.map(([a,b])=>b?a/b:0),center:centerOf(img,back),wpx};
}
function centerOf(img,back){
  // Largeur de chaque bordure = position de la transition bordure → intérieur la plus nette, ligne par ligne (41 lignes par côté).
  // Un reflet blanchit la bordure ET l'intérieur : la transition y devient faible, ces lignes sont écartées au lieu de fausser la mesure.
  const d=img.data,J=Math.round(RW*(back?.13:.1)),N=41;
  const side=s=>{const L=[];
    for(let k=0;k<N;k++){const f=.15+k*.7/(N-1),P=[];
      for(let j=0;j<=J+3;j++){let r=0,g=0,b=0;for(const o of [-1,0,1]){const x=s===0||s===2?Math.min(RW-1,Math.max(0,Math.round(f*RW)+o)):s===1?RW-1-j:j,y=s===1||s===3?Math.min(RH-1,Math.max(0,Math.round(f*RH)+o)):s===0?j:RH-1-j,i=(y*RW+x)*4;r+=d[i];g+=d[i+1];b+=d[i+2]}P.push([r/3,g/3,b/3])}
      let bj=-1,be=0;for(let j=7;j<=J;j++){let e=0;for(let c=0;c<3;c++)e+=Math.abs((P[j-1][c]+P[j-2][c]+P[j-3][c])-(P[j][c]+P[j+1][c]+P[j+2][c]))/3;if(e>be){be=e;bj=j}}
      L.push({j:bj,e:be})}
    const es=L.map(a=>a.e).sort((a,b)=>a-b),G=L.filter(a=>a.e>=Math.max(40,es[es.length>>1]*.6));if(G.length<12)return null;
    const js=G.map(a=>a.j).sort((a,b)=>a-b),m=js[js.length>>1],mad=js.map(v=>Math.abs(v-m)).sort((a,b)=>a-b)[js.length>>1];if(mad>3)return null;
    const inl=G.filter(a=>Math.abs(a.j-m)<=Math.max(2,2*mad)),w=inl.reduce((t,a)=>t+a.j,0)/inl.length;
    return (back?w>=8&&w<=RW*.12:w>=10&&w<=50)?w:null};
  const t=side(0),r=side(1),b=side(2),l=side(3);
  // une bordure trop fine pour être mesurée en face d'une large = carte très décentrée
  let ex=false;const pair=(a,z)=>a!=null&&z!=null?Math.round(a/(a+z)*100):!back?null:a!=null&&a>RW*.07?(ex=true,96):z!=null&&z>RW*.07?(ex=true,4):null;
  const lr=pair(l,r),tb=pair(t,b),R1=v=>v==null?null:Math.round(v);
  return lr==null&&tb==null?null:{lr,tb,w:{t:R1(t),r:R1(r),b:R1(b),l:R1(l)},ex};
}
/* ---------- Note de gradation (façon PSA / Holodex) : centrage, coins, bords, surface → note sur 10 ---------- */
// Centrage : barème des grandes sociétés de gradation (recto 55/45 pour un 10, verso 75/25)
function cenGrade(c,back){if(!c)return null;const dev=Math.max(c.lr!=null?Math.abs(c.lr-50):0,c.tb!=null?Math.abs(c.tb-50):0)+50;
  const T=back?[[75,10],[90,9],[90,8],[90,7],[95,6],[95,5]]:[[55,10],[60,9],[65,8],[70,7],[80,6],[85,5],[90,4]];for(const [m,g] of T)if(dev<=m)return g;return back?4:3}
const cornGrade=v=>v<.012?10:v<.03?9:v<.06?8:v<.1?7:v<.16?6:v<.25?5:4;
const edgeGrade=v=>v<.005?10:v<.012?9:v<.025?8:v<.04?7:v<.06?6:v<.09?5:4;
const half=v=>Math.floor(v*2)/2;
function gradeReport(S){
  const A=S.wear,ans=S.ans||{},sides=['f','b'].filter(k=>A[k]),notes=[];let conf=1;
  // centrage (recto : seulement si la carte a une bordure unie)
  const cf=A.f?.center?.ex?null:A.f?.center,cb=A.b?.center,gF=cenGrade(cf&&cf.lr!=null?cf:null,false),gB=cenGrade(cb&&cb.lr!=null&&cb.tb!=null?cb:null,true);
  const cen=gF!=null&&gB!=null?Math.min(gF,gB):gF??gB;if(cen==null){notes.push('Centrage non mesurable (carte sans bordure unie, et pas de verso)');conf-=.2}
  // coins et bords (blanchiment) sur les faces mesurables
  // blanchiment : mesuré sur le verso (bordure bleue unie, là où il se voit) ; le recto seulement s'il n'y a pas de verso
  const C=[],E=[];for(const k of (A.b?['b']:['f'])){const x=A[k];if(!x.meas)continue;x.corners.forEach((v,i)=>C.push({k,i,v,g:cornGrade(v)}));x.edges.forEach((v,i)=>E.push({k,i,v,g:edgeGrade(v)}))}
  if(!C.length){notes.push('Coins et bords non mesurables : photographie le verso (bordure bleue) pour les évaluer');conf-=.3}
  const sub=a=>{if(!a.length)return null;const m=Math.min(...a.map(x=>x.g)),av=a.reduce((s,x)=>s+x.g,0)/a.length;return half(Math.min(av,m+1.5))};
  const cor=sub(C),edg=sub(E);
  // surface : ce que la photo ne voit pas toujours → réponses du vendeur
  let sur=ans.dech===1?2:ans.pli===2?4:ans.pli===1?6:ans.ray===2?6:ans.ray===1?8:9.5;
  if(!sides.includes('b'))conf-=.15;if(S.lowres){conf-=.2;notes.push('Image en basse résolution (capture d\'écran ?) : coins et bords moins précis qu\'une vraie photo')}if((S.conf??1)<.86){conf-=.15;notes.push('Contour de la carte incertain : refais la photo sur un fond sombre et uni pour une note plus fiable')}
  const parts=[[cen,.3],[cor,.25],[edg,.25],[sur,.2]].filter(([v])=>v!=null),ws=parts.reduce((s,[,w])=>s+w,0);
  if(!parts.length)return null;
  const avg=parts.reduce((s,[v,w])=>s+v*w,0)/ws,low=Math.min(...parts.map(([v])=>v));
  let g=half(Math.min(avg,low+1));if(ans.dech===1)g=Math.min(g,2);if(ans.pli===2)g=Math.min(g,4);if(ans.pli===1)g=Math.min(g,6);
  g=Math.max(1,Math.min(10,g));
  const et=g>=8.5?'NM':g>=7?'EX':g>=5.5?'GD':g>=4?'LP':g>=2.5?'PL':'PO';
  const psa=Math.floor(g);
  // ce qui fait baisser la note
  const worst=[...C.filter(x=>x.g<=8).map(x=>`Coin ${CNAME[x.i]} (${x.k==='f'?'recto':'verso'}) blanchi`),...E.filter(x=>x.g<=8).map(x=>`Bord ${ENAME[x.i]} (${x.k==='f'?'recto':'verso'}) blanchi`)].slice(0,4);
  return {g,psa,et,conf:Math.max(.2,Math.min(1,conf)),cen,cor,edg,sur,cf,cb,C,E,notes:[...worst,...notes]};
}
// Zooms des coins (recto et verso) avec le blanchiment repéré en rouge
function cornerZooms(img,x){
  const out=[],z=96,d=img.data;
  for(let i=0;i<4;i++){const X=i===1||i===2?RW-z:0,Y=i>=2?RH-z:0,c=document.createElement('canvas');c.width=z;c.height=z;const t=c.getContext('2d'),im=t.createImageData(z,z);
    for(let yy=0;yy<z;yy++)for(let xx=0;xx<z;xx++){const j=((Y+yy)*RW+X+xx)*4,o=(yy*z+xx)*4;im.data[o]=d[j];im.data[o+1]=d[j+1];im.data[o+2]=d[j+2];im.data[o+3]=255}
    t.putImageData(im,0,0);
    if(x?.meas&&x.wpx){t.fillStyle='rgba(255,60,60,.85)';for(let k=0;k<x.wpx.length;k+=2){const px=x.wpx[k]-X,py=x.wpx[k+1]-Y;if(px>=0&&py>=0&&px<z&&py<z)t.fillRect(px-1,py-1,2.5,2.5)}}
    const o=document.createElement('canvas');o.width=80;o.height=80;o.getContext('2d').drawImage(c,0,0,80,80);out.push(o.toDataURL('image/jpeg',.8))}
  return out;
}
// Vignette de centrage : bordures mesurées tracées sur la carte
function cenThumb(img,c){
  const cv=document.createElement('canvas');cv.width=RW;cv.height=RH;const t=cv.getContext('2d');t.putImageData(img,0,0);
  if(c?.w){t.strokeStyle='#ffd23f';t.lineWidth=5;t.setLineDash([16,10]);const {l,r,t:tp,b}=c.w;
    if(l!=null&&r!=null){t.beginPath();t.moveTo(l,0);t.lineTo(l,RH);t.moveTo(RW-1-r,0);t.lineTo(RW-1-r,RH);t.stroke()}
    if(tp!=null&&b!=null){t.beginPath();t.moveTo(0,tp);t.lineTo(RW,tp);t.moveTo(0,RH-1-b);t.lineTo(RW,RH-1-b);t.stroke()}}
  const o=document.createElement('canvas');o.width=180;o.height=251;o.getContext('2d').drawImage(cv,0,0,180,251);return o.toDataURL('image/jpeg',.8);
}
const CNAME=['haut gauche','haut droite','bas droite','bas gauche'],ENAME=['haut','droite','bas','gauche'];
function gradeOf(S){
  const A=S.wear,ans=S.ans||{};let n=0,s=0;const notes=[],okS=[];
  for(const k of ['f','b']){const x=A[k];if(!x)continue;const nm=k==='f'?'recto':'verso';
    if(!x.meas){notes.push(`Bords du ${nm} : bordure argentée ou sans bordure, blanchiment non mesurable`);continue}
    okS.push(nm);
    x.corners.forEach((v,i)=>{if(v>.12){s++;n++;notes.push(`⚠️ Coin ${CNAME[i]} (${nm}) nettement blanchi`)}else if(v>.03){n++;notes.push(`Coin ${CNAME[i]} (${nm}) légèrement blanchi`)}});
    x.edges.forEach((v,i)=>{if(v>.06){s++;n++;notes.push(`⚠️ Bord ${ENAME[i]} (${nm}) nettement blanchi`)}else if(v>.015){n++;notes.push(`Bord ${ENAME[i]} (${nm}) légèrement blanchi`)}});
  }
  const dmg=n+2*s;let g=!okS.length?null:dmg===0?0:dmg<=2&&!s?1:dmg<=5?2:dmg<=9?3:4;
  if(g!=null&&!n)notes.unshift(`✓ Coins et bords nets (${okS.join(' et ')})`);
  const cap=(v,c)=>v==null?c:Math.max(v,c);
  if(ans.pli===1)g=cap(g,3);if(ans.pli===2)g=cap(g,4);if(ans.ray===1)g=cap(g,1);if(ans.ray===2)g=cap(g,2);if(ans.dech===1)g=5;
  const cf=A.f?.center?.lr!=null?A.f.center:null,cb=A.b?.center?.lr!=null&&A.b.center.tb!=null?A.b.center:null,dev=c=>c?Math.max(Math.abs(c.lr-50),Math.abs(c.tb-50)):null;
  // recto : seul le centrage gauche/droite est fiable (le haut et le bas dépendent du dessin de la carte)
  if(cf)notes.push(`Centrage recto gauche/droite ${cf.lr}/${100-cf.lr}`);if(cb)notes.push(`Centrage verso ${cb.lr}/${100-cb.lr} · ${cb.tb}/${100-cb.tb}`);
  const psa=g===0&&cf&&Math.abs(cf.lr-50)<=5&&cb&&dev(cb)<=25&&!ans.ray&&!ans.pli;
  if(!A.b)notes.push('Verso non photographié : estimation partielle');
  return {et:g==null?null:ETS[g],notes,psa};
}
function markThumb(img,x){ // vignette avec les zones abîmées entourées
  const c=document.createElement('canvas');c.width=RW;c.height=RH;const t=c.getContext('2d');t.putImageData(img,0,0);
  if(x?.meas){t.lineWidth=7;const cz=RR+16;
    x.corners.forEach((v,i)=>{if(v>.03){t.strokeStyle=v>.12?'#ff4d4d':'#f2c45a';const X=i===1||i===2?RW-cz:0,Y=i>=2?RH-cz:0;t.strokeRect(X+3,Y+3,cz-6,cz-6)}});
    x.edges.forEach((v,i)=>{if(v>.015){t.strokeStyle=v>.06?'#ff4d4d':'#f2c45a';if(i===0)t.strokeRect(cz,3,RW-2*cz,24);if(i===2)t.strokeRect(cz,RH-27,RW-2*cz,24);if(i===1)t.strokeRect(RW-27,cz,24,RH-2*cz);if(i===3)t.strokeRect(3,cz,24,RH-2*cz)}})}
  const o=document.createElement('canvas');o.width=150;o.height=209;o.getContext('2d').drawImage(c,0,0,150,209);return o.toDataURL('image/jpeg',.8);
}
function scanEtHTML(id,price){
  const S=scanEtFor(id);if(!S)return '';
  const G=gradeReport(S),et=S.man||G?.et,q=(k,lab,opts)=>`<div class="se-qr"><span>${lab}</span>${opts.map((o,i)=>`<button data-seq="${k}:${i}" class="${(S.ans?.[k]||0)===i?'on':''}">${o}</button>`).join('')}</div>`;
  const bar=(lab,v,extra)=>`<div class="gr-s"><span>${lab}</span><i><b style="width:${v==null?0:v*10}%" class="${v==null?'':v>=9?'hi':v>=7?'mid':'lo'}"></b></i><em>${v==null?'—':String(v).replace('.',',')}</em>${extra?`<small>${extra}</small>`:''}</div>`;
  const cr=c=>c?[c.lr!=null?`G/D ${c.lr}/${100-c.lr}`:'',c.tb!=null?`H/B ${c.tb}/${100-c.tb}`:''].filter(Boolean).join(' · '):'';
  const offer=et&&price!=null?(CLIENT?`<span class="se-max">Offre de rachat en ${et} <b>${eur(offerOf(price,et))}</b></span>`:`<span class="se-max">Ton max en ${et} <b>${eur(bidAt(price,buyPctV(et,price)))}</b></span>`):'';
  const zl=(a,k)=>a?a.map((u,i)=>{const c=G?.C.find(x=>x.k===k&&x.i===i);return `<figure><img src="${u}" alt=""><figcaption class="${c?(c.g>=9?'hi':c.g>=7?'mid':'lo'):''}">${c?c.g:'–'}</figcaption></figure>`}).join(''):'';
  return `<div class="scanEt gr" data-seid="${esc(id)}" data-px="${price??''}">
    <div class="gr-top"><div class="gr-ring" style="--p:${G?G.g*10:0}"><b>${G?String(G.g).replace('.',','):'?'}</b><span>/10</span></div>
      <div class="gr-h"><span class="se-k">🔍 NOTE DE GRADATION ESTIMÉE</span>${G?`<b class="gr-psa">≈ ${esc(grCo())} ${grNote(G)}</b>`:''}
      <span class="se-t">État pour le rachat : <b>${et||'?'}</b> ${et?ETAT_TXT[et]:''}${S.man?' · choisi par toi':''}</span>${offer}
      ${G?`<span class="gr-conf">Fiabilité <i><b style="width:${Math.round(G.conf*100)}%"></b></i> ${Math.round(G.conf*100)} %</span>`:''}</div></div>
    ${G?`<div class="gr-subs">${bar('Centrage',G.cen,[G.cf?.lr!=null?'recto '+cr(G.cf):'',G.cb?.lr!=null?'verso '+cr(G.cb):''].filter(Boolean).join(' · '))}${bar('Coins',G.cor)}${bar('Bords',G.edg)}${bar('Surface',G.sur,'déclarée')}</div>`:''}
    <div class="gr-vis">${S.cth?.f?`<figure><img src="${S.cth.f}" alt="Recto"><figcaption>Recto</figcaption></figure>`:''}${S.cth?.b?`<figure><img src="${S.cth.b}" alt="Verso"><figcaption>Verso</figcaption></figure>`:''}
      <div class="gr-zoom"><div class="gr-zt">Coins${S.zoom?.b?' · recto puis verso':''}</div><div class="gr-zg">${zl(S.zoom?.f,'f')}${zl(S.zoom?.b,'b')}</div></div></div>
    ${G?.notes.length?`<ul class="se-n">${G.notes.map(n=>`<li>${esc(n)}</li>`).join('')}</ul>`:''}
    <div class="se-qs"><div class="se-qt">Surface : incline la carte sous la lumière et réponds</div>
    ${q('pli','Pli / coin corné',['Non','Léger','Marqué'])}${q('ray','Rayures / marques',['Non','Légères','Nettes'])}${q('dech','Déchirure / eau / tache',['Non','Oui'])}</div>
    <div class="se-c"><span>Corriger l'état :</span>${ETS.map(k=>`<button data-seet="${k}" class="${et===k?'on':''}">${k}</button>`).join('')}</div>
    ${!CLIENT&&price!=null?gradeWorth(S,price,id,LANG):''}${CLIENT?'':authHTML(S)}
    ${!CLIENT&&LASTSHOTS&&LASTSHOTS.t===S.t?`<button class="addInv" data-annscan="${esc(id)}" style="width:100%;margin:10px 0 0">📸 Créer les photos d'annonce (recto, planche des coins, verso)</button>`:''}
    <div class="se-f">Estimation calculée sur tes photos (centrage mesuré, blanchiment des coins et des bords). Ce n'est pas une gradation officielle.</div>
  </div>`;
}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-seq],[data-seet]');if(!b)return;const box=b.closest('.scanEt'),S=box&&scanEtFor(box.dataset.seid);if(!S)return;
  if(b.dataset.seq){const [k,v]=b.dataset.seq.split(':');S.ans={...(S.ans||{}),[k]:+v};S.man=null}else S.man=b.dataset.seet;
  S.et=S.man||gradeReport(S)?.et;box.outerHTML=scanEtHTML(box.dataset.seid,box.dataset.px?+box.dataset.px:null);
});

/* ====================== Outils du revendeur (scan gradée, grader ou pas, À faire, ventes, annonces en série, clients) ====================== */
// société de gradation visée (Collect Aura par défaut : ~9,90 € la carte + envoi) — réglable dans « Grader cette carte ? »
const GRC0={co:'Collect Aura',cost:10,min:4,x10:2.5,x9:1.2,x8:.8};let GRC={...GRC0,...ls.get('grc',{})};if(GRC.cost===15)GRC.cost=GRC0.cost; // 15 € = ancien réglage par défaut
const grCo=()=>GRC.co||'Collect Aura',grNote=G=>grCo()==='PSA'?String(G.psa):String(G.g).replace('.',',');
let GCOTE=ls.get('gcote',{}); // cote gradée réelle notée par le créateur : "id|lang|co|n" → {v,t,nb}
const gKey=(id,lang,co,n)=>[id,lang||'fr',co||'',String(n||'').replace(',','.')].join('|');
const gCote=(id,lang,co,n)=>GCOTE[gKey(id,lang,co,n)]||null;
function gCoteSet(id,lang,co,n,v,nb){if(!id||!co||!n||!(v>0))return;GCOTE[gKey(id,lang,co,n)]={v:Math.round(v*100)/100,t:Date.now(),nb:nb||0};ls.set('gcote',GCOTE);
  let ch=0;for(const i of inv)if(i.gr&&i.id===id&&(i.lang||'fr')===(lang||'fr')&&i.gr.co===co&&String(i.gr.n).replace(',','.')===String(n).replace(',','.')){i.gr.v=Math.round(v*100)/100;i.u=Date.now();ch++}
  if(ch)saveInv();if(typeof syncSoon==='function')syncSoon();return ch}
/* ---------- Grader ou pas ? ---------- */
function gradeProbs(g,conf){const p=g>=9.5?[.45,.45,.1]:g>=9?[.2,.55,.25]:g>=8.5?[.07,.45,.48]:g>=8?[.03,.3,.67]:[.01,.12,.87];
  if(conf<.6){const m=[.15,.4,.45];return p.map((x,i)=>Math.round((x*.6+m[i]*.4)*100)/100)}return p}
function gradeWorth(S,price,id,lang){
  const G=gradeReport(S);if(!G||!(price>0))return '';
  const [p10,p9,p8]=gradeProbs(gdNote(G),G.conf),co=grCo(),c10=gCote(id,lang,co,'10'),c9=gCote(id,lang,co,'9'),c8=gCote(id,lang,co,'8');
  const v10=c10?.v??price*GRC.x10,v9=c9?.v??price*GRC.x9,v8=c8?.v??price*GRC.x8,net=v=>netOf('Vinted',v)??v;
  const et=S.man||G.et,raw=net(Math.round(price*sellPct(et))/100);
  const ev=p10*net(v10)+p9*net(v9)+p8*net(v8)-GRC.cost,gain=Math.round(ev-raw),ok=gain>=GRC.min;
  const real=[c10,c9,c8].some(Boolean);
  return `<div class="gw ${ok?'ok':gain>0?'mid':'no'}"><div class="gw-h"><b>💎 Grader cette carte ?</b><span>${ok?'✅ À grader':gain>0?'🤔 Limite':'❌ Pas rentable'}</span></div>
    <div class="gw-r"><span>Vendue brute (${esc(et||'NM')})<b>${eur(raw)}</b></span><span>Gradée, en moyenne<b>${eur(Math.round(ev))}</b></span><span>Différence<b class="${gain>0?'okc':'koc'}">${gain>0?'+':''}${eur(gain)}</b></span></div>
    <div class="small">Chances estimées chez ${esc(co)} : 10 <b>${Math.round(p10*100)} %</b> · 9 <b>${Math.round(p9*100)} %</b> · 8 ou moins <b>${Math.round(p8*100)} %</b>. Coût de gradation ${eur(GRC.cost)} par carte (envoi en plus), frais de vente déduits.
    ${real?'Cotes gradées : tes relevés de ventes réelles.':`Cotes gradées estimées (10 ≈ ×${String(GRC.x10).replace('.',',')}, 9 ≈ ×${String(GRC.x9).replace('.',',')} du prix brut) : touche « 💎 Prix des cartes gradées » et enregistre la vraie cote pour un calcul exact.`}
    ${G.conf<.6?' Photos peu fiables : refais-les pour affiner.':''}</div>
    <details class="gw-s"><summary>Régler le calcul</summary><div class="edg2"><label>Société<select data-grco>${GCOS.filter(x=>x!=='Autre').map(x=>`<option ${x===co?'selected':''}>${x}</option>`).join('')}</select></label><label>Coût par carte<div class="eu"><input data-grc="cost" inputmode="decimal" value="${String(GRC.cost).replace('.',',')}"><span>€</span></div></label><label>Note 10 = brut ×<input data-grc="x10" inputmode="decimal" value="${String(GRC.x10).replace('.',',')}"></label><label>Note 9 = brut ×<input data-grc="x9" inputmode="decimal" value="${String(GRC.x9).replace('.',',')}"></label><label>Note 8 = brut ×<input data-grc="x8" inputmode="decimal" value="${String(GRC.x8).replace('.',',')}"></label></div></details></div>`;
}
document.addEventListener('change',e=>{if(e.target.matches?.('[data-grco]')){GRC={...GRC,co:e.target.value};ls.set('grc',GRC);const box=e.target.closest('.scanEt');if(box)box.outerHTML=scanEtHTML(box.dataset.seid,box.dataset.px?+box.dataset.px:null);return}
  const k=e.target.dataset?.grc;if(!k)return;const v=parseEur(e.target.value);if(v==null||v<0)return;GRC={...GRC,[k]:v};ls.set('grc',GRC);const box=e.target.closest('.scanEt');if(box)setTimeout(()=>{if(box.isConnected)box.outerHTML=scanEtHTML(box.dataset.seid,box.dataset.px?+box.dataset.px:null)},0);toast('✓ Calcul mis à jour')});
/* ---------- 💎 Vaut le coup d'être gradée ? Calculé dès que le recto est en photo ---------- */
// Règle : revente gradée ≥ valeur de la carte + coût de gradation + bénéfice minimum (6 € + 10 € + 4 € = 20 €)
// Coins jamais mesurés (bordure argentée, pas de verso) : pas plus de 9, on ne promet pas un 10 sans l'avoir vu
const gdNote=G=>G.C.length?G.g:Math.min(9,G.g);
function gdRead(F,B){
  const px=A=>{const c=document.createElement('canvas');c.width=RW;c.height=RH;const x=c.getContext('2d',{willReadFrequently:true});x.imageSmoothingQuality='high';x.drawImage(A.c,A.m,A.m,A.W,A.H,0,0,RW,RH);return x.getImageData(0,0,RW,RH)};
  const wear={f:wearOf(px(F),false)};if(B)wear.b=wearOf(px(B),true);
  const G=gradeReport({wear,ans:{},conf:1,lowres:(F.hs??F.H)<700});if(!G)return null;
  return {t:Date.now(),g:gdNote(G),c:Math.round(G.conf*100)/100,m:G.C.length?1:0,b:B?1:0,w:G.notes.filter(n=>/blanchi/.test(n)).slice(0,2),...(G.cf?.lr!=null?{cf:Math.round(G.cf.lr)}:{})}}
const GDPSA=.6; // vente PSA (surtout cartes anglaises) → prudence pour une française chez une autre société
function gdEval(i){
  const D=i?.gd,raw=i?VP(i):null;if(!D?.g||i.gr||i.st==='vendu'||!(raw>0))return null;
  const co=grCo(),real=n=>{const c=gCote(i.id,i.lang,co,n);if(c)return [c.v,'cote'];const p=co!=='PSA'&&gCote(i.id,i.lang,'PSA',n);if(p)return [p.v*GDPSA,'psa'];const r=D.r?.[n];return r>0?[co==='PSA'&&i.lang==='en'?r:r*GDPSA,'psa']:null};
  const r=['10','9','8'].map(real),e=[GRC.x10,GRC.x9,GRC.x8].map(x=>i.price*x),v=r.map((x,n)=>x?x[0]:e[n]);if(!r[1])v[1]=Math.min(v[1],v[0]);if(!r[2])v[2]=Math.min(v[2],v[1]);
  const et=i.et||'NM',g=et==='NM'||et==='MT'?D.g:Math.min(D.g,et==='EX'?7:5),p=gradeProbs(g,D.c),ev=p[0]*v[0]+p[1]*v[1]+p[2]*v[2],need=raw+GRC.cost+GRC.min;
  return {lv:ev>=need?'oui':v[0]>=need&&g>=8.5?'dix':'non',raw,need,v10:v[0],v9:v[1],ev,g,low:g<8.5,src:r[0]?.[1]||null,co}}
const gdList=lv=>STK().map(i=>({i,e:i.gd?.x?null:gdEval(i)})).filter(x=>x.e?.lv===lv).sort((a,b)=>(b.e.ev-b.e.need)-(a.e.ev-a.e.need));
const gdTxt=L=>{const o=L.filter(i=>gdEval(i)?.lv==='oui').length;return o?`💎 ${o} carte${o>1?'s valent':' vaut'} le coup d'être gradée${o>1?'s':''} : vois « À faire »`:`💎 ${L.length} carte${L.length>1?'s':''} à vérifier pour la gradation : vois « À faire »`};
const gdSrc=e=>e.src==='cote'?`Prix gradés : tes ventes ${esc(e.co)} enregistrées.`:e.src==='psa'?`Prix gradés : ventes PSA réelles, baissées de ${Math.round((1-GDPSA)*100)} % par prudence.`:'Prix gradés <b>estimés</b> : regarde les vraies ventes avant d\'envoyer.';
function gdBox(i){const e=i&&!i.gd?.x&&gdEval(i);if(!e)return '';const D=i.gd,calc=`<b>${eur(e.raw)}</b> la carte + <b>${eur(GRC.cost)}</b> de gradation`;
  if(e.lv==='non')return `<div class="gdB no" data-gdk="${esc(i.k)}"><b>Gradation : pas rentable</b><p>${e.low?`Défauts vus sur la photo ou état ${esc(i.et||'NM')} : note trop basse. `:''}Il faudrait la revendre au moins ${eur(e.need)}, elle ferait environ ${eur(e.v10)} avec un 10.</p></div>`;
  return `<div class="gdB ${e.lv}" data-gdk="${esc(i.k)}"><b>💎 ${e.lv==='oui'?'Vaut le coup d\'être gradée':'À vérifier : rentable seulement avec un 10'}</b>
    <div class="gdN"><span>Avec un 10<b>${eur(e.v10)}</b></span><span>Avec un 9<b>${eur(e.v9)}</b></span><span>Minimum<b>${eur(e.need)}</b></span></div>
    <p>${calc}, avec ${eur(GRC.min)} de bénéfice. ${gdSrc(e)}</p>
    <p>${D.w?.length?D.w.map(esc).join(', ')+'. ':''}${D.m?'':'Bordure argentée ou claire : l\'usure des coins ne se voit pas en photo. '}${D.b?'Contrôle les rayures avant l\'envoi.':'Seul le recto est vu : contrôle le dos, les coins et les rayures avant l\'envoi.'}</p>
    <div class="srow"><button class="sec" data-gdv="1" style="flex:2;margin:0">Voir les ventes gradées</button><button class="sec" data-gdx="1" style="flex:1;margin:0">Ignorer</button></div></div>`}
function gdBar(){const o=gdList('oui').length,d=gdList('dix').length;return o+d?`<button class="essBar on" data-gd="1"><span><b>💎 Cartes à faire grader</b><i>${[o&&`${o} ${o>1?'valent':'vaut'} le coup`,d&&`${d} à vérifier`].filter(Boolean).join(' · ')}</i></span><em>Ouvrir</em></button>`:''}
function gdSheet(){const o=gdList('oui'),d=gdList('dix'),x=STK().filter(i=>i.gd?.x&&!i.gr).length;
  const row=({i,e})=>`<div class="wkR"><button class="gdL" data-gdo="${esc(i.k)}">${essImg(i)}<span><b>${esc(i.lang==='ja'?jaName(i):i.fr||i.n)}</b><i>${eur(e.raw)} · avec un 10 : ${eur(e.v10)} · minimum ${eur(e.need)}${e.src?'':' · estimé'}</i></span></button></div>`;
  const sec=(t,L,s)=>L.length?`<section class="wkS"><h3>${t} <b>${L.length}</b></h3><p>${s}</p>${L.map(row).join('')}</section>`:'';
  gSheet(`<h2>💎 Cartes à faire grader</h2>${o.length+d.length?'':'<div class="small">Aucune carte photographiée n\'est rentable pour l\'instant. Le calcul suit la cote : une carte qui monte apparaîtra ici.</div>'}
  ${sec('Valent le coup',o,'Rentables en moyenne, même sans avoir un 10 à chaque fois.')}${sec('À vérifier',d,'Rentables seulement si elles obtiennent un 10. Regarde les vraies ventes gradées.')}
  <div class="gdSet edg2"><label>Gradation par carte<div class="eu"><input data-grc="cost" inputmode="decimal" value="${nEur(GRC.cost)}"><span>€</span></div></label><label>Bénéfice minimum<div class="eu"><input data-grc="min" inputmode="decimal" value="${nEur(GRC.min)}"><span>€</span></div></label></div>
  <div class="small">L'envoi à ${esc(grCo())} n'est pas compté : groupe plusieurs cartes, ou ajoute sa part au coût.</div>
  ${x?`<button class="sec" data-gdback="1" style="width:100%">Revoir les ${x} carte${x>1?'s':''} ignorée${x>1?'s':''}</button>`:''}<button class="close" data-gclose="1">Fermer</button>`);}
const gdOpen=()=>!$('#gSheet').hidden&&!!$('#gIn .gdSet');
const gdUI=()=>{if(gdOpen()&&!$('#gIn').contains(document.activeElement))gdSheet();document.querySelectorAll('.gdB').forEach(b=>{const i=inv.find(x=>x.k===b.dataset.gdk);if(i)b.outerHTML=gdBox(i)})};
// Vraies ventes gradées, si la clé PokémonPriceTracker est sur cet appareil : même numéro ET même série, au moins 3 ventes, sinon on n'y touche pas
let gdQ=Promise.resolve();
function gdLive(L){if(!pptKey())return;gdQ=gdQ.then(async()=>{let ch=0;for(const i of L){try{
    if(!i.gd||i.gr||i.lang==='ja'||!(VP(i)>=2)||i.gd.g<8.5||Date.now()-(i.gd.rt||0)<30*DAY)continue;
    const en=await enName(i.id,i.lang,i.lang==='en'?{name:i.n,set:i.sn}:null);if(!en?.name||!en.set)continue;
    const c={name:i.n,nameEn:en.name,lang:i.lang,noShort:String(i.pr||i.no).split('/')[0].replace(/^0+(?=\d)/,'')};await pptLoad(c);if(c.ppt?.err)break;
    const N=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]/g,''),k=c.ppt?.card,r={};if(k&&k.num===c.noShort.toLowerCase()&&N(k.set)&&N(k.set).endsWith(N(en.set)))for(const x of pptParse(k))if(x.co==='PSA'&&x.nb>=3&&['10','9','8'].includes(x.n))r[x.n]=x.v;
    if(!i.gd)continue;i.gd.rt=Date.now();if(Object.keys(r).length)i.gd.r=r;else delete i.gd.r;i.u=Date.now();ch++}catch(e){console.warn(e)}}
  if(ch){saveInv();syncSoon();gdUI()}}).catch(e=>console.warn(e))}
// Cartes déjà photographiées avant cette fonction : seulement celles dont le prix peut rendre la gradation rentable
let gdBusy=0;
async function gdFill(max=12){if(USER||CLIENT||gdBusy||PHI)return 0;gdBusy=1;let n=0;const done=[];try{
  for(const i of STK().filter(i=>hasPh(i)&&!i.gd&&!i.gr&&!i.ph.cen?.nc&&i.price>0&&(['MT','NM'].includes(i.et||'NM'))&&(i.price*GRC.x10>=VP(i)+GRC.cost+GRC.min||gCote(i.id,i.lang,grCo(),'10')||gCote(i.id,i.lang,'PSA','10'))).sort((a,b)=>b.price-a.price)){
    if(n>=max||PHI)break;const t=i.ph.t,r=await phGet(i.k).catch(()=>null);if(!r?.f?.blob)continue;n++;
    try{const A=async x=>x?.blob?{c:await phCv(x.blob),W:x.W,H:x.H,m:x.m}:null,F=await A(r.f),B=await A(r.b),g=gdRead(F,B);F.c.width=0;if(B)B.c.width=0;if(g&&i.ph?.t===t&&!i.gd){i.gd=g;i.u=Date.now();done.push(i)}}catch(e){console.warn(e)}
    await new Promise(r=>setTimeout(r,60))}
  if(done.length){saveInv();syncSoon();gdLive(done);gdUI();if(tab==='inv'&&isf.mode==='sold')invList()}
  gdLive(STK().filter(i=>i.gd&&!done.includes(i)&&Date.now()-(i.gd.rt||0)>30*DAY).sort((a,b)=>(b.price||0)-(a.price||0)).slice(0,10))}finally{gdBusy=0}return done.length}
setTimeout(()=>{gdFill().catch(()=>{})},9000);
document.addEventListener('change',e=>{if(e.target.dataset?.grc&&e.target.closest('.gdSet'))setTimeout(()=>{if(gdOpen())gdSheet();if(tab==='inv')invList()},0)});
document.addEventListener('click',e=>{const t=e.target;
  if(t.closest('[data-gd]')){gdSheet();gdFill().catch(()=>{});return}
  if(t.closest('[data-gdback]')){for(const i of inv)if(i.gd?.x){delete i.gd.x;i.u=Date.now()}saveInv();syncSoon();gdSheet();if(tab==='inv')invList();return}
  const o=t.closest('[data-gdo]');if(o){const i=inv.find(x=>x.k===o.dataset.gdo);if(i)gSheet(`<h2>${esc(i.lang==='ja'?jaName(i):i.fr||i.n)}</h2><div class="small">${esc(i.sn||i.sid)} · ${esc(i.pr||i.no)}</div>${gdBox(i)}<button class="sec" data-gd="1" style="width:100%">Retour à la liste</button><button class="close" data-gclose="1">Fermer</button>`);return}
  const b=t.closest('.gdB'),i=b&&inv.find(x=>x.k===b.dataset.gdk);if(!i)return;
  if(t.closest('[data-gdx]')){i.gd.x=1;touch(i);syncSoon();b.remove();toast('Carte ignorée pour la gradation');if(tab==='inv')invList();return}
  if(t.closest('[data-gdv]')){$('#invSheet').hidden=true;gradeSheet({...grCtxOf({...i,gr:{co:grCo(),n:'10'}})})}});
/* ---------- Contrôle d'authenticité (ressemblance avec l'image officielle) ---------- */
// ---------- Contrôle d'authenticité : plusieurs indices mesurés sur les photos + tests physiques guidés ----------
const BACKREF=new Int8Array([33, -30, -11, -52, -32, -11, 7, -36, -29, 3, -26, 28, 12, 10, -19, 32, -22, 24, 28, -6, -4, -12, 0, -10, 11, 1, 0, -9, -5, 6, -4, 0, 0, -19, -12, 3, -3, 9, 4, -15, 5, 3, -4, 19, 6, -4, 5, -14, -17, 16, -3, -11, -8, -2, 2, 6, -7, -1, -1, -5, -4, 4, 13, -11, 10, -8, 25, -8, 31, -23, -43, 36, 17, -45, -77, -5, -13, 33, 25, 3, -20]); // empreinte du dos officiel (international)
function backHue(cv){const x=cv.getContext('2d',{willReadFrequently:true}).getImageData(0,0,cv.width,cv.height).data;let sx=0,sy=0,n=0;
  for(let i=0;i<x.length;i+=16){const r=x[i]/255,g=x[i+1]/255,b=x[i+2]/255,mx=Math.max(r,g,b),mn=Math.min(r,g,b),sa=mx?(mx-mn)/mx:0;if(sa<.35||mx<.2)continue;
    let h=mx===r?((g-b)/(mx-mn))%6:mx===g?(b-r)/(mx-mn)+2:(r-g)/(mx-mn)+4;h*=60;sx+=Math.cos(h*Math.PI/180);sy+=Math.sin(h*Math.PI/180);n++}
  if(n<500)return null;let h=Math.atan2(sy,sx)*180/Math.PI;return h<0?h+360:h}
// zone de la carte reprise dans la photo d'origine en pleine définition (texte fin : numéro, PV)
function zoneHi(S,y0,y1,x0,x1,inv){const sh=S.fsh;if(!sh)return scanCanvas(S.fcv,y0,y1,x0,x1,inv);
  const H=homog([[0,0],[RW,0],[RW,RH],[0,RH]],sh.k),P=(x,y)=>hApply(H,x*RW,y*RH),q=[P(x0,y0),P(x1,y0),P(x1,y1),P(x0,y1)],W=1400,Hh=Math.max(40,Math.round(W*(y1-y0)*RH/((x1-x0)*RW)));
  const full=sh.src.getContext('2d',{willReadFrequently:true}).getImageData(0,0,sh.src.width,sh.src.height).data,img=warp(full,sh.src.width,sh.src.height,homog([[0,0],[W,0],[W,Hh],[0,Hh]],q),W,Hh);
  const c=document.createElement('canvas');c.width=W;c.height=Hh;c.getContext('2d').putImageData(img,0,0);const o=document.createElement('canvas');o.width=W;o.height=Hh;const x=o.getContext('2d');x.filter=`grayscale(1) contrast(1.7)${inv?' invert(1)':''}`;x.drawImage(c,0,0);return o}
async function authRun(S,id,lang){
  if(!S||!id||S.acFor===id)return;S.acFor=id;S.ac={busy:1};authRefresh(S);
  const o=byId.get(id),ac={};lang=lang||LANG;
  try{const w=await tessWorker(),f=S.fcv;
    if(f&&o){
      // 1) numéro imprimé : doit être celui de la carte reconnue
      const reads=new Map();for(const z of [[.935,.98,.05,.42],[.885,.95,0,.42],[.85,.92,0,.5],[.87,.94,.5,1],[.935,.98,.55,.98]]){const r=await w.recognize(zoneHi(S,...z));for(const x of numCands(r.data.text||''))reads.set(x,(reads.get(x)||0)+1)}
      const okN=[...reads.keys()].filter(x=>{const q=parse(x);return q&&find(q).some(h=>h.id===id)});
      const bad=[...reads.entries()].filter(([x,n])=>{const q=parse(x);return q&&q.kind==='num'&&!okN.includes(x)&&n>=2});
      const exp=printed(o.no,o.sid).replace(/<[^>]+>/g,'');
      ac.num=okN.length?{st:'ok',t:`Numéro imprimé conforme (${exp})`}:bad.length?{st:'ko',t:`Numéro imprimé lu « ${bad[0][0]} » au lieu de ${exp}`}:{st:'na',t:'Numéro imprimé illisible sur la photo'};
      // 2) points de vie : doivent être ceux de la carte officielle
      const c=(await fetchCard(id,lang).catch(()=>null))?.d,hp=+c?.hp||0;
      if(hp){const seen=new Map();for(const z of [[.02,.095,.62,.92],[.025,.09,.70,.90],[.012,.115,.42,.99],[.012,.115,.42,.99,true]]){const r=await w.recognize(zoneHi(S,...z));for(const m of (r.data.text||'').matchAll(/(\d{2,3})/g)){const v=+m[1];if(v>=30&&v<=400&&v%10===0)seen.set(v,(seen.get(v)||0)+1)}}
        const sure=[...seen.entries()].filter(([v,n])=>n>=2).sort((a,b)=>b[1]-a[1]);ac.hp=seen.has(hp)?{st:'ok',t:`Points de vie conformes (${hp})`}:sure.length?{st:'ko',t:`Points de vie lus ${sure[0][0]} au lieu de ${hp}`}:{st:'na',t:'Points de vie illisibles sur la photo'}}
    }
    // 3) dos : dessin et bleu du dos officiel (cartes françaises / anglaises) ; dos différent pour les japonaises
    if(S.bcv&&(S.bconf??1)>=.8){const d=visDesc(S.bcv,0,0,S.bcv.width,S.bcv.height);let g=0;for(let i=0;i<63;i++)g+=d[i]*BACKREF[i];g/=16129;const h=backHue(S.bcv);
      if(lang==='ja')ac.back=g>=.8?{st:'ko',t:'Dos international sur une carte japonaise : les cartes japonaises ont un dos différent'}:{st:'ok',t:'Dos différent du dos international, normal pour une carte japonaise'};
      else ac.back=g<.6?{st:'ko',t:`Dessin du dos différent du dos officiel (${Math.round(g*100)} %)`}:h!=null&&(h<205||h>235)?{st:'ko',t:`Bleu du dos inhabituel (teinte ${Math.round(h)}°, normal ≈ 220°) : trop ${h>235?'violet':'clair / cyan'}`}:{st:'ok',t:'Dos conforme au dos officiel (dessin et bleu)'}}
    else ac.back={st:'na',t:S.bcv?'Dos mal cadré : refais la photo du verso sur un fond clair':'Dos non photographié'};
  }catch(e){console.error(e)}
  S.ac=ac;authRefresh(S);
}
function authRefresh(S){const box=document.querySelector('.scanEt');if(box&&scanEtFor(box.dataset.seid)===S)box.outerHTML=scanEtHTML(box.dataset.seid,box.dataset.px?+box.dataset.px:null)}
const AMAN=[['lum','Test de la lampe','Lampe du téléphone derrière la carte : une vraie laisse passer peu de lumière, régulière. Une fausse est souvent très translucide ou pas du tout.'],
  ['poids','Poids','≈ 1,7–1,8 g pour une carte standard (balance au 0,01 g). Une fausse est souvent plus légère.'],
  ['tranche','Tranche','Regarde le bord de près : les vraies cartes récentes ont une fine couche sombre au milieu de l\'épaisseur.'],
  ['toucher','Toucher et brillance','Ni trop brillante ni « plastique », ni cireuse ; les reliefs et l\'holographie sont nets.'],
  ['texte','Texte et symboles','Police, accents, symboles d\'énergie et logo d\'extension identiques à une carte sûre ; pas de faute d\'orthographe.']];
function authHTML(S,compact){
  if(!S)return '';const ac=S.ac||{},m=S.am||{},img=S.auth==null?null:S.auth>=.6?{st:'ok',t:`Illustration conforme (${Math.round(S.auth*100)} % de ressemblance)`}:{st:'ko',t:`Illustration peu ressemblante (${Math.round(S.auth*100)} %) : photo floue/reflet… ou contrefaçon`};
  const auto=[img,ac.num,ac.hp,ac.back].filter(Boolean),ko=auto.filter(x=>x.st==='ko').length+AMAN.filter(([k])=>m[k]===2).length,ok=auto.filter(x=>x.st==='ok').length+AMAN.filter(([k])=>m[k]===1).length;
  const strong=(ac.num?.st==='ko')+(ac.hp?.st==='ko')+(ac.back?.st==='ko')+(m.lum===2)+(m.poids===2),v=strong>=2||(strong&&ko>=3)?['no','🔴 Très probablement fausse : n\'achète pas']:ko?['mid','🟠 À vérifier avant d\'acheter']:['ok',`🟢 Aucun signe de contrefaçon (${ok} contrôle${ok>1?'s':''} conforme${ok>1?'s':''})`];
  const ic=st=>st==='ok'?'✅':st==='ko'?'⚠️':'➖';
  return `<div class="auth ${v[0]}"><div class="au-h"><b>🛡️ Vraie ou fausse ?</b><span>${S.ac?.busy?'Analyse en cours…':v[1]}</span></div>
    <div class="au-l">${auto.map(x=>`<div class="${x.st}">${ic(x.st)} ${esc(x.t)}</div>`).join('')}${S.ac?.busy?'<div class="na">⏳ Lecture du numéro, des PV et du dos…</div>':''}</div>
    ${compact?'':`<div class="au-m"><div class="small">Tests à faire à la main (30 s) : touche ✓ si c'est bon, ✗ si ça cloche.</div>${AMAN.map(([k,t,d])=>`<div class="au-r"><div><b>${t}</b><span>${d}</span></div><button data-am="${k}:1" class="${m[k]===1?'on':''}">✓</button><button data-am="${k}:2" class="${m[k]===2?'on ko':''}">✗</button></div>`).join('')}</div>`}
    <div class="small">Ce contrôle repère les contrefaçons courantes ; aucune appli ne remplace une authentification par un professionnel pour une carte de grande valeur.</div></div>`}
document.addEventListener('click',e=>{const b=e.target.closest('[data-am]');if(!b)return;const box=b.closest('.scanEt'),S=box&&scanEtFor(box.dataset.seid);if(!S)return;const [k,v]=b.dataset.am.split(':');S.am={...(S.am||{}),[k]:S.am?.[k]===+v?0:+v};authRefresh(S)});
/* ---------- Scan d'une carte gradée : étiquette lue (société, note, certificat) + carte reconnue ---------- */
const GWORDS=/(GEM\s*M(?:IN)?T|PRISTINE|PERFECT|BLACK\s*LABEL|MINT|NM[\s-]*MT|NEAR\s*MINT|NM|EX[\s-]*MT|EX|VG[\s-]*EX|VG|GOOD|FAIR|POOR|AUTHENTIC)\s*\+?\s*(10|[1-9](?:[.,]5)?)\b/i;
function parseSlab(t){const T=String(t||'').toUpperCase().replace(/[|]/g,'I');
  const co=/\bPSA\b|P\.S\.A/.test(T)?'PSA':/\bCGC\b/.test(T)?'CGC':/BECKETT|\bBGS\b/.test(T)?'BGS':/\bPCA\b/.test(T)?'PCA':/COLLECT\s*AURA|\bAURA\b/.test(T)?'Collect Aura':/\bSGC\b/.test(T)?'SGC':'';
  let n='';const m=T.match(GWORDS);if(m)n=m[2].replace(',','.');
  else{const xs=[...T.matchAll(/(?:^|[^\d.,])(10|[1-9](?:[.,]5)?)(?![\d.,]*\d{2})(?=\s|$)/gm)].map(x=>x[1].replace(',','.'));if(xs.length)n=xs[xs.length-1]}
  const cert=(T.replace(/\s+/g,'').match(/\d{7,10}/)||[''])[0];return {co,n,cert}}
async function slabRead(cv,k){
  const H=homog([[0,0],[RW,0],[RW,RH],[0,RH]],k),P=(x,y)=>hApply(H,x,y);
  const x0=-.12*RW,x1=1.12*RW,y0=-.42*RH,y1=-.015*RH,W=1100,Hh=Math.round(W*(y1-y0)/(x1-x0));
  const q=[P(x0,y0),P(x1,y0),P(x1,y1),P(x0,y1)],full=cv.getContext('2d',{willReadFrequently:true}).getImageData(0,0,cv.width,cv.height).data;
  const img=warp(full,cv.width,cv.height,homog([[0,0],[W,0],[W,Hh],[0,Hh]],q),W,Hh),c=document.createElement('canvas');c.width=W;c.height=Hh;c.getContext('2d').putImageData(img,0,0);
  let txt='';try{const w=await tessWorker();const g=document.createElement('canvas');g.width=W;g.height=Hh;const gx=g.getContext('2d');gx.filter='grayscale(1) contrast(1.6)';gx.drawImage(c,0,0);txt=(await w.recognize(g)).data.text||''}catch(e){}
  return {lab:c,txt,...parseSlab(txt)}}
let SLAB=null;
async function slabFinish(cv,k){
  camStop();const R=rectifyAt(cv,k),c2=document.createElement('canvas');c2.width=RW;c2.height=RH;c2.getContext('2d').putImageData(R.img,0,0);
  gSheet(`<h2>💎 Carte gradée</h2><img src="${c2.toDataURL('image/jpeg',.8)}" class="scanImg" alt=""><div class="spin"></div><div class="small" id="scanMsg">Lecture de l'étiquette et reconnaissance de la carte…</div>`);
  const [L,r]=await Promise.all([slabRead(cv,k),identifyCard(c2,t=>{$('#scanMsg')&&($('#scanMsg').textContent=t)}).catch(()=>null)]);
  SLAB={lab:L.lab.toDataURL('image/jpeg',.85),co:L.co,n:L.n,cert:L.cert,raw:L.txt,img:c2.toDataURL('image/jpeg',.7),r,id:r?.sure?r.o.id:null,lang:LANG,auth:r?.s??null};
  if(SLAB.id){await showCard(SLAB.id,null,'💎 Carte gradée scannée');setTimeout(slabSheet,350)}else slabSheet();
}
function slabSheet(){const S=SLAB;if(!S)return;const o=S.id&&byId.get(S.id),card=o&&$(`#res .card[data-id="${CSS.escape(S.id)}"]`),st=card&&CS.get(S.id);
  const d=st?decide(st.vs[st.sel],st):null,raw=d?.price??null,co=S.co,n=S.n,gc=o&&co&&n?gCote(S.id,S.lang,co,n):null;
  const pick=!o&&S.r?.rk?.length?`<div class="small">Quelle carte est dans le boîtier ?</div><div class="balts">${S.r.rk.slice(0,4).map(a=>`<button class="balt" data-slabid="${esc(a.o.id)}">${imgTag(imgObj(a.o))}<span><b>${esc(a.o.n)}</b><br>${esc(printed(a.o.no,a.o.sid).replace(/<[^>]+>/g,''))} · ${esc(setOf(a.o.sid).n||a.o.sid)}</span></button>`).join('')}</div>`:'';
  const ver=co==='PSA'&&S.cert?`https://www.psacard.com/cert/${S.cert}`:co==='CGC'&&S.cert?`https://www.cgccards.com/certlookup/${S.cert}/`:co==='BGS'&&S.cert?`https://www.beckett.com/grading/card-lookup?item_id=${S.cert}`:co==='PCA'&&S.cert?`https://www.pca-cartes.com/verification?cert=${S.cert}`:'';
  gSheet(`<h2>💎 Carte gradée</h2>
    <div class="slabTop"><img src="${S.img}" alt=""><div><img src="${S.lab}" alt="Étiquette" class="slabLab"><div class="small">${o?`<b>${esc(o.n)}</b> · ${esc(printed(o.no,o.sid).replace(/<[^>]+>/g,''))} · ${esc(setOf(o.sid).n||o.sid)}`:'Carte non reconnue avec certitude'}</div></div></div>
    ${pick}
    <div class="small" style="margin-top:8px">Société ${co?'lue sur l\'étiquette':'(non lue : choisis-la)'}</div><div class="chips wrap">${GCOS.filter(x=>x!=='Autre').map(x=>`<button data-slabco="${x}" class="${co===x?'on':''}">${x}</button>`).join('')}</div>
    <div class="small" style="margin-top:6px">Note ${n?'lue':'(non lue : choisis-la)'}</div><div class="chips wrap">${['10','9.5','9','8.5','8','7','6','5'].map(x=>`<button data-slabn="${x}" class="${n===x?'on':''}">${x.replace('.',',')}</button>`).join('')}</div>
    ${S.cert?`<div class="small" style="margin-top:6px">Certificat n° <b>${esc(S.cert)}</b>${ver?` · <a href="${ver}" target="_blank" rel="noopener">vérifier sur le site ${esc(co)} ↗</a> (protection contre les faux boîtiers)`:''}</div>`:''}
    ${o&&co&&n?`<div class="slabP">${gc?`<span>Cote ${esc(co)} ${esc(n.replace('.',','))}<b>${eur(gc.v)}</b><i>ton relevé du ${new Date(gc.t).toLocaleDateString('fr-FR')}</i></span><span class="mx">Reprise max · ${grRate} %<b>${eur(bidAt(gc.v,grRate))}</b><i>offre de départ ${eur(bidAt(gc.v,Math.max(10,grRate-5)))}</i></span>`:`<span>Cote ${esc(co)} ${esc(n.replace('.',','))}<b>à relever</b><i>touche le bouton ci-dessous</i></span><span>Prix brut (non gradée)<b>${raw!=null?eur(raw):'—'}</b><i>repère : une gradée vaut plus</i></span>`}</div>
      <button class="addInv" data-slabsales="1">💎 Voir les ventes ${esc(co)} ${esc(n.replace('.',','))} et noter la cote</button>
      ${st?`<button class="sec" data-slabadd="1" style="width:100%">📦 Ajouter à mon stock (${esc(co)} ${esc(n.replace('.',','))})</button>`:''}`:o?'<div class="small koc" style="margin-top:8px">Choisis la société et la note pour voir le prix.</div>':''}
    ${authHTML(S,true)}
    <button class="sec" data-slabagain="1" style="width:100%">📷 Scanner une autre carte gradée</button><button class="close" data-gclose="1">Fermer</button>`)}
document.addEventListener('click',async e=>{
  if(!SLAB||!e.target.closest('#gIn'))return;
  const c=e.target.closest('[data-slabco]');if(c){SLAB.co=c.dataset.slabco;slabSheet();return}
  const n=e.target.closest('[data-slabn]');if(n){SLAB.n=n.dataset.slabn;slabSheet();return}
  const p=e.target.closest('[data-slabid]');if(p){SLAB.id=p.dataset.slabid;gClose();await showCard(SLAB.id,null,'💎 Carte gradée scannée');setTimeout(slabSheet,350);return}
  if(e.target.closest('[data-slabagain]')){gClose();camStart('slab');return}
  const o=byId.get(SLAB.id);if(!o)return;
  if(e.target.closest('[data-slabsales]')){const card=$(`#res .card[data-id="${CSS.escape(SLAB.id)}"]`),b=card?.querySelector('[data-grade]');
    if(b){b.click();setTimeout(()=>{if(grCtx){grCtx.co=SLAB.co;grCtx.n=SLAB.n;grCtx.id=SLAB.id;grCtx.lang=SLAB.lang;grCtx.back=slabSheet;grCtx.draw()}},50)}return}
  if(e.target.closest('[data-slabadd]')){const st=CS.get(SLAB.id);if(!st)return;const x=invFromState(st),gc=gCote(SLAB.id,SLAB.lang,SLAB.co,SLAB.n);
    invAdd({...x,lab:`${SLAB.co} ${SLAB.n.replace('.',',')}`,et:undefined,gr:{co:SLAB.co,n:SLAB.n,cert:SLAB.cert||'',v:gc?.v??null}});toast(`📦 ${o.n} ${SLAB.co} ${SLAB.n} ajoutée au stock`);gClose();return}
});
// cote relevée depuis les ventes réussies → enregistrée (stock gradé valorisé automatiquement)
document.addEventListener('click',e=>{const b=e.target.closest('[data-gcsave]');if(!b||!grCtx)return;const v=+b.dataset.gcsave,nb=+b.dataset.nb;
  const usePP=grCtx.pp&&!(grCtx.salesA||[]).some(x=>parseEur(x)>0),co=usePP?grCtx.pp.co:grCtx.co,n=usePP?grCtx.pp.n:grCtx.n;
  if(!co||!n){toast('Choisis d\'abord la société et la note');return}
  const ch=gCoteSet(grCtx.id,grCtx.lang,co,n,v,nb);toast(`💾 Cote ${co} ${n} : ${eur(v)}${ch?` · ${ch} carte${ch>1?'s':''} du stock mise${ch>1?'s':''} à jour`:''}`);if(grCtx.back){const f=grCtx.back;gClose();f()}});
/* ---------- Suivi des ventes : à expédier → expédiée → reçue → payée ---------- */
const SHIP=[['pack','📦 À expédier'],['sent','🚚 Expédiée'],['recv','📬 Reçue'],['paid','💶 Payée']];
const shOf=i=>i.sh||'paid',shNext=i=>{const j=SHIP.findIndex(x=>x[0]===shOf(i));return SHIP[j+1]||null};
const shAct=i=>({sent:'🚚 Marquer expédiée',recv:'📬 Marquer reçue',paid:'💶 Marquer payée'})[shNext(i)?.[0]]||'';
const shDue=i=>i.lim||(i.d||i.t)+((i.plat||'').startsWith('Vinted')?5:3)*DAY;
const shTag=i=>{const s=shOf(i);if(s==='paid')return '';const late=s==='pack'&&Date.now()>shDue(i)-DAY;return `<span class="ic ${late?'warn':'s-vente'}">${(SHIP.find(x=>x[0]===s)||SHIP[0])[1]}${s==='pack'?` · avant le ${new Date(shDue(i)).toLocaleDateString('fr-FR',{day:'2-digit',month:'2-digit'})}`:''}</span>`};
function shAdvance(k){const i=inv.find(x=>x.k===k);if(!i)return;const nx=shNext(i);if(!nx)return;i.sh=nx[0];i.sht={...(i.sht||{}),[nx[0]]:Date.now()};i.u=Date.now();saveInv();toast(nx[1]+' : '+(i.fr||i.n));return nx}
document.addEventListener('click',e=>{const b=e.target.closest('[data-shnext]');if(!b)return;e.preventDefault();e.stopPropagation();shAdvance(b.dataset.shnext);if($('#gIn')?.dataset.todo)todoSheet();else if(tab==='inv')invList();},true);
/* ---------- Publication des annonces ---------- */
const pubTag=i=>{const t=i.pub?.v||i.pub?.e;if(!t||i.st==='vendu')return '';return `<span class="ic s-vente">🟢 en ligne ${Math.max(0,Math.floor((Date.now()-t)/DAY))} j</span>`};
function setPub(k,on){const i=inv.find(x=>x.k===k);if(!i)return;if(on&&!phGate(i,1))return false;i.pub={...(i.pub||{}),v:on?Date.now():null};if(on&&stOf(i)==='stock')i.st='vente';i.lw=on?Date.now():i.lw;i.u=Date.now();saveInv()}
/* ---------- Clients qui cherchent une carte (liste d'attente) ---------- */
const cliAlive=()=>wish.filter(w=>w.cli&&!w.cli.done&&!(invDel[w.k]&&invDel[w.k]>=(w.u||w.t||0)));
const cliReady=()=>cliAlive().filter(w=>STK().some(i=>i.id===w.id&&(i.lang||'fr')===(w.lang||'fr')&&stOf(i)!=='garde'));
function cliSheet(st){const c=st.c;gSheet(`<h2>👤 Un client cherche cette carte</h2><div class="small">${esc(c.name)} · ${esc(printed(c.localId,c.set?.id).replace(/<[^>]+>/g,''))}<br>Dès qu'elle arrive dans ton stock, l'appli te prévient pour le recontacter en premier.</div>
  <label class="edl">Prénom / pseudo<input id="cwN" autocomplete="off"></label><label class="edl">Téléphone, Insta, Vinted…<input id="cwC" autocomplete="off"></label><label class="edl">Son budget max (facultatif)<div class="eu"><input id="cwM" inputmode="decimal"><span>€</span></div></label>
  <button class="addInv" id="cwGo" data-cwid="${esc(c.id)}">✓ Noter la demande</button><button class="close" data-gclose="1">Annuler</button>`);
  $('#gIn').dataset.cw=JSON.stringify({id:c.id,lang:LANG,n:c.name,fr:LANG==='ja'?jpFr(c.name):'',sid:c.set?.id||'',sn:c.set?.name||'',no:c.localId,pr:printed(c.localId,c.set?.id).replace(/<[^>]+>/g,''),img:c.image||null})}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-cwait]');if(b){const card=b.closest('.card'),st=card&&CS.get(card.dataset.id);if(st)cliSheet(st);return}
  if(e.target.closest('#cwGo')){const x=JSON.parse($('#gIn').dataset.cw||'null'),nm=$('#cwN').value.trim(),ct=$('#cwC').value.trim();if(!x)return;if(!nm){$('#cwN').focus();toast('Indique le prénom du client');return}
    wish.unshift({...x,k:'c|'+Date.now(),t:Date.now(),u:Date.now(),cli:{name:nm,ct,max:parseEur($('#cwM').value)}});saveWish();gClose();
    toast(STK().some(i=>i.id===x.id&&(i.lang||'fr')===x.lang)?`👤 Déjà en stock : recontacte ${nm} !`:`👤 Noté : je te préviens quand elle arrive`);return}
  const d=e.target.closest('[data-clidone]');if(d){const w=wish.find(x=>x.k===d.dataset.clidone);if(w){w.cli={...w.cli,done:Date.now()};w.u=Date.now();saveWish()}todoSheet();return}
});
const ctLink=c=>{const t=String(c||'').trim(),tel=t.replace(/[^\d+]/g,'');return tel.length>=9&&/^[\d\s.+()-]+$/.test(t)?`<a href="sms:${tel}">💬 ${esc(t)}</a>`:esc(t)};
/* ---------- À faire aujourd'hui ---------- */
function todoData(){
  const S=STK().filter(i=>stOf(i)!=='garde'),V=SOLD();
  const pack=V.filter(i=>shOf(i)==='pack').sort((a,b)=>shDue(a)-shDue(b)),wait=V.filter(i=>['sent','recv'].includes(shOf(i))),due=wait.reduce((a,i)=>a+netDue(i),0),dueAll=V.reduce((a,i)=>a+netDue(i),0);
  const up=S.map(i=>({i,m:moveOf(i)})).filter(x=>x.m&&x.m.to>x.m.from).sort((a,b)=>(b.m.to/b.m.from)-(a.m.to/a.m.from));
  const low=S.filter(i=>sleeps(i)&&stOf(i)==='vente'),dorm=S.filter(i=>ageD(i)>=90),dv=dorm.reduce((a,i)=>a+(VP(i)||0)*i.q,0);
  const cli=cliReady(),nopub=S.filter(i=>!i.pub?.v&&!i.gr&&(VP(i)||0)>=2);
  const dn=S.filter(i=>{const m=moveOf(i);return m&&m.to<m.from}).length;return {dn,pack,wait,due,dueAll,up,low,dorm,dv,cli,nopub,n:pack.length+cli.length+up.length+low.length};
}
function todoHB(){const T=todoData();const parts=[T.pack.length?`${T.pack.length} colis`:'',T.cli.length?`${T.cli.length} client${T.cli.length>1?'s':''}`:'',T.up.length?`${T.up.length} à vendre`:'',T.low.length?`${T.low.length} à baisser`:'',T.nopub.length?`${T.nopub.length} pas encore en ligne`:''].filter(Boolean);
  return `<button class="hb hbw hbTodo" data-hgo="todo"><span class="k">📋 À faire aujourd'hui</span><b class="${T.n?'o':'g'}">${T.n||'✓'}</b><span class="hs">${parts.join(' · ')||'rien d\'urgent'}${T.dueAll>0?` · on te doit ${eur(T.dueAll)}`:''}${T.dv>0?` · ${eur(T.dv)} qui dorment`:''} ›</span></button>`}
// Stock : une seule carte « À faire aujourd'hui » (les 3 points les plus importants), au lieu de bandeaux empilés
function stockTodo(){let T;try{T=todoData()}catch(e){T={pack:[],cli:[],low:[],up:[]}}
  const L=liveMoves(),up=L.filter(m=>m.to>m.from).length,dn=L.length-up,ph=phTodo().length,R=[];
  if(!sync.on&&inv.length)R.push(['warn','⚠️','Stock non sauvegardé','Active la synchronisation : sauvegarde + iPhone ↔ Mac','data-gosync="1"']);
  if(T.pack.length)R.push(['','📦',`${T.pack.length} colis à expédier`,'Le plus urgent en premier','data-hgo="todo"']);
  if(ph)R.push(['','📸',`${ph} carte${ph>1?'s':''} à photographier`,'Séance photo : recto + verso, à la suite','data-phseance="1"']);
  if(T.cli.length)R.push(['','👤',`${T.cli.length} client${T.cli.length>1?'s':''} à recontacter`,'Leur carte est arrivée','data-hgo="todo"']);
  if(L.length)R.push(['','📈',[up?`${up} en hausse`:'',dn?`${dn} en baisse`:''].filter(Boolean).join(' · '),'Ajuster mes prix de vente','id="mvOpen"']);
  if(T.low.length)R.push(['','📉',`${T.low.length} annonce${T.low.length>1?'s':''} à baisser`,'En vente depuis 60 jours ou plus','data-hgo="todo"']);
  if(!R.length)return '';
  return `<div class="todoC"><div class="todoH"><b>À faire aujourd'hui</b>${R.length>3||T.pack.length+T.cli.length+T.low.length?`<button data-hgo="todo">Tout voir ›</button>`:''}</div>${R.slice(0,3).map(([c,ic,t,sub,a])=>`<button class="todoR ${c}" ${a}><span class="ti">${ic}</span><span class="tt"><b>${t}</b><i>${sub}</i></span><span class="ta">›</span></button>`).join('')}${R.length>3?`<button class="todoMore" data-hgo="todo">+ ${R.length-3} autre${R.length>4?'s':''} chose${R.length>4?'s':''} à faire</button>`:''}</div>`}
function todoSheet(){
  const T=todoData(),row=(i,extra,act)=>`<div class="tdR">${imgTag({id:i.id,no:i.no,sid:i.sid,image:i.img,lang:i.lang})}<div><b>${esc(i.fr||i.n)}</b><span>${esc(i.pr||i.no)}${extra?' · '+extra:''}</span></div>${act||''}</div>`;
  const sec=(t,sub,body)=>body?`<div class="tdS"><div class="tdH">${t}${sub?`<i>${sub}</i>`:''}</div>${body}</div>`:'';
  gSheet(`<h2>📋 À faire aujourd'hui</h2>
    ${sec('📦 Colis à expédier',T.pack.length?T.pack.length+' vente'+(T.pack.length>1?'s':''):'',T.pack.map(i=>row(i,`${esc(i.plat||'')} · avant le ${new Date(shDue(i)).toLocaleDateString('fr-FR',{day:'2-digit',month:'2-digit'})}${i.buyer?' · '+esc(i.buyer):''}`,`<button class="tdB" data-shnext="${esc(i.k)}">✓ Expédiée</button>`)).join(''))}
    ${sec('👤 Clients à recontacter','leur carte est arrivée',T.cli.map(w=>`<div class="tdR">${imgTag({id:w.id,no:w.no,sid:w.sid,image:w.img,lang:w.lang})}<div><b>${esc(w.cli.name)}</b><span>${esc(w.fr||w.n)} ${esc(w.pr||'')}${w.cli.max?' · budget '+eur(w.cli.max):''}<br>${ctLink(w.cli.ct)}</span></div><button class="tdB" data-clidone="${esc(w.k)}">✓ Fait</button></div>`).join(''))}
    ${sec('📈 Bon moment pour vendre','la cote a monté',T.up.slice(0,12).map(({i,m})=>row(i,`<span class="okc">${pct(m.from,m.to)}</span> · ${eur(m.from)} → <b>${eur(m.to)}</b>`,stOf(i)==='vente'?'':`<button class="tdB" data-tdsell="${esc(i.k)}">🏷️ Mettre en vente</button>`)).join(''))}
    ${sec('📉 Annonces à baisser','en vente depuis 60 jours ou plus',T.low.slice(0,12).map(i=>row(i,`${ageD(i)} j · ${eur(askP(i))}`,`<button class="tdB" data-lower="${esc(i.k)}">−${dropPct(i)} %</button>`)).join(''))}
    ${T.dn?sec('📉 Cote en baisse',`${T.dn} carte${T.dn>1?'s':''}`,`<div class="small">Leur cote a baissé : vérifie que ton prix de vente reste dans le marché.</div><button class="sec" data-tdmv="1" style="width:100%">Ajuster mes prix ›</button>`):''}
    ${T.wait.length?sec('💶 Argent à recevoir',eur(T.due),T.wait.map(i=>row(i,`${(SHIP.find(x=>x[0]===shOf(i))||SHIP[0])[1].replace(/^\S+ /,'')} · ${eur((i.sp||0)*i.q-(i.fee||0))}`,`<button class="tdB" data-shnext="${esc(i.k)}">${shAct(i)}</button>`)).join('')):''}
    ${T.dorm.length?sec('😴 Argent qui dort',`${eur(T.dv)} · ${T.dorm.length} carte${T.dorm.length>1?'s':''} depuis 90 jours ou plus`,`<div class="small">De la trésorerie bloquée : baisse leur prix, fais-en un lot, ou propose-les à tes clients fidèles.</div><button class="sec" data-hgo="dort" style="width:100%">Voir ces cartes ›</button>`):''}
    ${phTodo().length?sec('📸 À photographier',`${phTodo().length} carte${phTodo().length>1?'s':''} sans photos`,`<div class="small">Recto + verso de chaque carte : les photos Vinted et le dossier se préparent tout seuls.</div><button class="addInv" data-phseance="1" style="width:100%">📸 Lancer la séance photo</button>`):''}
    ${T.nopub.length?sec('🛍️ Pas encore en ligne',`${T.nopub.length} carte${T.nopub.length>1?'s':''} à vendre`,`<button class="addInv" data-annser="1" style="width:100%">📸 Créer les annonces en série</button>`):''}
    ${T.n||T.dn||T.wait.length||T.dorm.length||T.nopub.length?'':'<div class="msg">Rien d\'urgent aujourd\'hui ✓</div>'}
    <button class="close" data-gclose="1">Fermer</button>`);$('#gIn').dataset.todo=1;
}
document.addEventListener('click',e=>{if(e.target.closest('[data-tdmv]')){gClose();openMoves();}});
document.addEventListener('click',e=>{const b=e.target.closest('[data-tdsell]');if(!b)return;const i=inv.find(x=>x.k===b.dataset.tdsell);if(!i)return;if(!phGate(i,1))return;i.st='vente';i.lw=Date.now();i.u=Date.now();saveInv();toast('🏷️ En vente à '+eur(saleP(i)));todoSheet()});
/* ---------- Annonces en série ---------- */
let ANNQ=null;
function annSel(){const L=STK().filter(i=>stOf(i)!=='garde'&&!i.gr&&!i.pub?.v).sort((a,b)=>(VP(b)||0)-(VP(a)||0));
  gSheet(`<h2>📸 Annonces en série</h2><div class="small">Coche les cartes à mettre en ligne : pour chacune, photo recto + verso → 3 images + texte prêts. Les plus chères en premier.</div>
  <div class="asL">${L.map((i,n)=>`<label class="asR"><input type="checkbox" value="${esc(i.k)}" ${n<10?'checked':''}>${imgTag({id:i.id,no:i.no,sid:i.sid,image:i.img,lang:i.lang})}<span><b>${esc(i.fr||i.n)}</b><i>${esc(i.pr||i.no)} · ${eur(saleP(i))}</i></span></label>`).join('')||'<div class="msg">Toutes tes cartes à vendre sont déjà en ligne ✓</div>'}</div>
  ${L.length?'<button class="addInv" id="asGo">📸 Commencer</button>':''}<button class="close" data-gclose="1">Fermer</button>`)}
function annNext(){if(!ANNQ)return;const k=ANNQ.keys[ANNQ.i],i=inv.find(x=>x.k===k);if(!i){ANNQ=null;toast('✓ Annonces en série terminées');return}
  if(ANNQ.vt){vtCard(k);return} // bouton VINTED : jamais d'appareil photo
  if(hasPh(i)){phOpen(k);return} // recto + verso déjà pris : on va droit aux photos + au texte de l'annonce
  gClose();camStart(null,{n:i.fr||i.n,no:i.pr||i.no,sn:i.sn||i.sid,lang:i.lang,et:i.et,k:i.k,q:`${ANNQ.i+1}/${ANNQ.keys.length}`})}
document.addEventListener('click',async e=>{
  if(e.target.closest('[data-annser]')){phReq()?annSel():vtSheet();return}
  if(e.target.closest('#asGo')){const ks=[...document.querySelectorAll('.asL input:checked')].map(x=>x.value);if(!ks.length){toast('Coche au moins une carte');return}ANNQ={keys:ks,i:0};annNext();return}
  const pb=e.target.closest('[data-annpub]');if(pb&&pb.closest('#invEd')){if(setPub(pb.dataset.annpub,true)===false)return;toast('🟢 Publiée sur Vinted');adSheet(pb.dataset.annpub);return}
  if(pb){if(setPub(pb.dataset.annpub,true)===false)return;toast('🟢 Publiée sur Vinted');if(ANNQ){ANNQ.i++;if(ANNQ.i>=ANNQ.keys.length){const vt=ANNQ.vt;ANNQ=null;gClose();toast('✓ Toutes les annonces sont prêtes');vt?(tab==='inv'&&invList()):todoSheet()}else annNext()}else annDraw();return}
  if(e.target.closest('[data-annskip]')){if(ANNQ){ANNQ.i++;if(ANNQ.i>=ANNQ.keys.length){const vt=ANNQ.vt;ANNQ=null;gClose();vt?(tab==='inv'&&invList()):todoSheet()}else annNext()}return}
  if(e.target.closest('[data-anncopy]')){const i=inv.find(x=>x.k===ANN?.info?.k);if(!i)return;const a=adText(i,'vinted');try{await navigator.clipboard.writeText(a.title+'\n\n'+a.body);toast('📋 Titre + description copiés · prix '+(a.p?eur(a.p):'—'))}catch(_){toast('Copie impossible')}return}
  const up=e.target.closest('[data-unpub]');if(up){setPub(up.dataset.unpub,false);toast('Annonce marquée hors ligne');if(ESS&&tab==='inv')invList();if(!$('#invSheet').hidden&&$('#invEd').dataset.ad)adSheet(up.dataset.unpub);return}
});
/* ---------- Bouton VINTED du stock : mise en ligne rapide, carte après carte ---------- */
const VT_NEW='https://www.vinted.fr/items/new';
// Ordre : celui où les photos ont été ajoutées ; puis les cartes sans photo, de la première ajoutée au stock à la dernière
const phLeft=()=>phCards().filter(i=>stOf(i)!=='garde'&&!i.pub?.v).reduce((a,i)=>a+(hasPh(i)?i.q-1:i.q),0);
const vtOrd=i=>i.ph?.a||i.ph?.t||0;
// Place de la carte dans la pile photographiée ; « après … » = la carte encore en stock juste avant elle (reste juste quand des cartes sont parties)
const vtTodo=()=>{const at=new Map(inv.map((i,n)=>[i.k,n]));return STK().filter(i=>stOf(i)!=='garde'&&!i.pub?.v).sort((a,b)=>{if(a.pos||b.pos)return (a.pos||1e9)-(b.pos||1e9);const x=vtOrd(a),y=vtOrd(b);return x&&y?x-y:x||y?(x?-1:1):(a.t||0)-(b.t||0)||at.get(b.k)-at.get(a.k)})};
function vtBadge(){const b=$('#iVinted');if(!b)return;const n=vtTodo().length,on=STK().filter(i=>i.pub?.v).length;
  b.hidden=USER||CLIENT||isf.mode!=='stock';const g=$('#iPhGal');if(g){g.hidden=b.hidden;const m=phCards().filter(wantPh).length;g.lastElementChild.textContent=m?`${m} carte${m>1?'s':''} sans photo`:'aucune photo à ajouter ✓'}
  $('#iVintedN').textContent=n?`${n} carte${n>1?'s':''} à mettre en ligne${on?` · ${on} déjà en ligne`:''}`:`Tout est en ligne${on?` (${on} annonce${on>1?'s':''})`:''} ✓`;b.classList.toggle('done',!n)}
function vtSheet(gr){const L=gr===1?vtTodo().filter(i=>i.gr):vtTodo();
  gSheet(`<h2>🛍️ Mettre en ligne sur Vinted</h2>
  <div class="small">Titre, description et prix sont prêts pour chaque carte. Dans l'ordre où tu as ajouté tes photos, puis les cartes sans photo.</div>
  ${L.length?`<div class="vtAll"><label><input type="checkbox" id="vtAll" checked> Tout cocher</label><span id="vtTot"></span></div>`:''}
  <div class="asL vtL">${L.map((i,n)=>`<label class="asR"><input type="checkbox" value="${esc(i.k)}" checked>${imgTag({id:i.id,no:i.no,sid:i.sid,image:i.img,lang:i.lang})}<span><b>${esc(i.fr||i.n)}${i.q>1?` × ${i.q}`:''}</b><i>${esc(i.pr||i.no)} · ${i.gr?esc(grTxt(i)):i.et||'⚠️ état ?'} · ${saleP(i)!=null?eur(saleP(i)):'prix ?'}</i>${hasPh(i)?'<em class="ok">📸 photo prête</em>':''}</span></label>`).join('')||'<div class="msg">Toutes tes cartes à vendre sont déjà en ligne ✓</div>'}</div>
  ${L.length?'<button class="addInv vtGo" id="vtGo">🛍️ Commencer</button><button class="sec" id="vtPack" style="width:100%">Préparer le dossier pour Claude</button><button class="sec" id="vtDone" style="width:100%">✓ Elles sont déjà publiées sur Vinted</button>':''}<button class="close" data-gclose="1">Fermer</button>`);vtCount()}
// Annonces publiées sur Vinted sans passer par la série : les marquer toutes d'un coup (annulable)
let VTU=null;
function vtMark(ks){const L=ks.map(k=>inv.find(i=>i.k===k)).filter(i=>i&&!i.pub?.v);if(!L.length)return;VTU=[];const t=Date.now();
  for(const i of L){VTU.push({k:i.k,pub:i.pub,st:i.st,lw:i.lw});i.pub={...(i.pub||{}),v:t};if(stOf(i)==='stock')i.st='vente';i.lw=t;i.u=t}saveInv();if(tab==='inv')invList();essReady&&tab==='ventes'&&essNav();
  gSheet(`<h2>${L.length} carte${L.length>1?'s':''} publiée${L.length>1?'s':''}</h2><div class="msg">Elles sont marquées en ligne dans l'appli. Rien n'a été envoyé à Vinted.</div><button class="sec" id="vtUndo" style="width:100%">↩ Annuler</button><button class="close" data-gclose="1">Fermer</button>`)}
document.addEventListener('click',e=>{const T=q=>e.target.closest(q);let b;
  if(b=T('#vtDone')){const ks=b.dataset.n?VPK?.ks||[]:[...document.querySelectorAll('.vtL input:checked')].map(x=>x.value);if(!ks.length){toast('Coche au moins une carte');return}
    if(!b.classList.contains('arm')){const o=b.textContent;b.classList.add('arm');b.textContent=`Marquer ${ks.length} carte${ks.length>1?'s':''} en ligne ? Touche encore`;setTimeout(()=>{if(b.isConnected){b.classList.remove('arm');b.textContent=o}},4000);return}vtMark(ks);return}
  if(T('#vtUndo')&&VTU){for(const u of VTU){const i=inv.find(x=>x.k===u.k);if(i){i.pub=u.pub;i.st=u.st;i.lw=u.lw;i.u=Date.now()}}VTU=null;saveInv();gClose();if(tab==='inv')invList();if(tab==='ventes')essNav();toast('Annulé')}});
// Dossier pour Claude : photos + annonces des cartes cochées, en un ou plusieurs fichiers (30 cartes chacun), pour remplir Vinted à la place d'Alex
const VT_ETAT={NM:'Neuf sans étiquette',EX:'Très bon état',GD:'Bon état',LP:'Satisfaisant',PL:'Satisfaisant',PO:'Satisfaisant'};
let VPK=null;
async function vtPack(ks){const all=ks.map(k=>inv.find(i=>i.k===k)).filter(Boolean),L=all.filter(i=>hasPh(i)&&i.et&&saleP(i)!=null&&!i.gr),bad=all.filter(i=>!L.includes(i));
  gSheet('<h2>Dossier pour Claude</h2><div class="spin"></div><div class="small" id="vpP">Préparation…</div><button class="close" data-gclose="1">Arrêter</button>');
  const parts=[],lost=[];let F=[],A=[],me=VPK={};
  const cut=async()=>{if(!A.length)return;const z=await zipFiles([new File([JSON.stringify({v:1,annonces:A},null,1)],'annonces.json'),...F]);parts.push(new File([z],`PokeAlex-Vinted-${parts.length+1}.zip`,{type:'application/zip'}));F=[];A=[]};
  for(let n=0;n<L.length;n++){const i=L[n],el=$('#vpP');if(!el||VPK!==me)return;el.textContent=`Carte ${n+1} sur ${L.length}…`;await new Promise(r=>setTimeout(r,10));
    try{const x=await phGet(i.k);if(!x){lost.push(i);continue}
      const G={info:phInfo(i),F:await phA(x.f),B:await phA(x.b),O:x.o?.blob||null,cen:x.cen};await annBuild(G);G.urls.forEach(u=>URL.revokeObjectURL(u));
      const a=adText(i,'vinted'),id=String(i.pos||n+1).padStart(3,'0'),ph=[];
      for(let m=0;m<G.files.length;m++){const c=phShrink(await phCv(G.files[m]),1600),b=await new Promise(r=>c.toBlob(r,'image/jpeg',.84)),nm=`${id}-${m+1}.jpg`;F.push(new File([b],nm));ph.push(nm)}
      A.push({k:i.k,pos:i.pos||null,titre:a.title,description:a.body,prix:a.p,etat:i.et,etatVinted:VT_ETAT[i.et],langue:i.lang,q:i.q,photos:ph})}
    catch(e){console.warn(e);lost.push(i)}
    if(A.length===30)await cut()}
  await cut();if(!$('#vpP')||VPK!==me)return;VPK={parts,ks:L.filter(i=>!lost.includes(i)).map(i=>i.k)};const nb=L.length-lost.length,no=[...bad,...lost];
  gSheet(`<h2>Dossier pour Claude</h2><div class="small">${nb?`<b>${nb} annonce${nb>1?'s':''} prête${nb>1?'s':''}</b>. Envoie ${parts.length>1?'ces fichiers':'ce fichier'} dans ta conversation avec Claude.`:'Aucune annonce prête.'}</div>
    ${parts.map((f,n)=>`<button class="addInv" data-vpk="${n}">Envoyer le fichier${parts.length>1?` ${n+1} sur ${parts.length}`:''} · ${Math.max(1,Math.round(f.size/1e6))} Mo</button>`).join('')}
    ${no.length?`<div class="small"><b>${no.length} carte${no.length>1?'s':''} à compléter</b> (photo, état ou prix manquant, ou carte gradée) : ${no.slice(0,12).map(i=>esc(i.fr||i.n)).join(', ')}${no.length>12?'…':''}</div>`:''}
    ${nb?'<button class="sec" id="vtDone" data-n="1" style="width:100%">✓ Elles sont publiées sur Vinted</button>':''}
    <button class="close" data-gclose="1">Fermer</button>`)}
// Une carte de la série : texte + prix à copier, photos à prendre dans la galerie
function vtCard(k){const i=inv.find(x=>x.k===k);if(!i||!ANNQ)return;const n=ANNQ.i,t=ANNQ.keys.length;
  gSheet(`<h2>🛍️ Annonce Vinted</h2>
  <div class="vtH">${imgTag({id:i.id,no:i.no,sid:i.sid,image:i.img,lang:i.lang})}<div><b>${esc(i.fr||i.n)}</b><span>${esc(i.lang==='ja'?i.sid:i.sn)} · ${esc(i.pr||i.no)}${i.gr?' · '+esc(grLab(i.gr.co,i.gr.n)):i.et?' · '+esc(i.et):''}${i.q>1?` · ${i.q} exemplaires`:''}</span></div></div>
  ${i.gr?grEdit(i):`<div class="vtE${i.et?'':' miss'}"><span>${i.et?'État':'⚠️ État pas renseigné : choisis-le'}</span><div>${ETATS.map(([e,l])=>`<button data-vte="${e}" class="${i.et===e?'on':''}" title="${l}">${e}</button>`).join('')}</div></div>
  <div class="vtPh" id="vtPh">${hasPh(i)?'<span class="spin sm"></span> Préparation de tes photos…':`<button class="sec" data-phgal="${esc(k)}" data-phback="vt">🖼️ Ajouter ma photo (les 4 coins se font tout seuls)</button>`}</div>`}
  ${vtPanel({info:{k}},1)}
  <button class="addInv vtGo" data-annpub="${esc(k)}">✓ Publiée sur Vinted${n+1<t?` · carte suivante (${n+2}/${t})`:t>1?' · terminer':''}</button>
  ${t>1?'<button class="sec" data-annskip="1" style="width:100%">Passer cette carte</button>':''}
  <button class="close" data-gclose="1">${t>1?'Arrêter la série':'Fermer'}</button>`);$('#gIn').scrollTop=0;if(hasPh(i))vtPhotos(k)}
async function vtPhotos(k){const i=inv.find(x=>x.k===k),here=()=>ANNQ?.vt&&ANNQ.keys[ANNQ.i]===k&&$('#vtPh'),again=`<button class="sec" data-phgal="${esc(k)}" data-phback="vt">🖼️ Ajouter ma photo</button>`;
  try{const r=await phGet(k);if(!here())return;if(!r){$('#vtPh').innerHTML=again;return}
    const A={info:phInfo(i),F:await phA(r.f),B:await phA(r.b),O:r.o?.blob||null,cen:r.cen,saved:1};await annBuild(A);if(!here())return;ANN=A;
    const sh=!!(navigator.canShare&&navigator.canShare({files:A.files})&&/iPhone|iPad|Android/.test(navigator.userAgent));
    $('#vtPh').innerHTML=annThumbs(A)+(sh?`<button class="sec" data-vtshare="1">📤 Enregistrer les ${A.files.length} photos dans ma galerie</button>`:`<div class="small">Glisse ces photos dans la page Vinted, ou touche-les pour les enregistrer.</div>`)+`<button class="lnk" data-phgal="${esc(k)}" data-phback="vt">Changer la photo</button>`}
  catch(e){console.warn(e);if(here())$('#vtPh').innerHTML=again}}
function vtCount(){const n=document.querySelectorAll('.vtL input:checked').length,g=$('#vtGo'),t=$('#vtTot');if(g)g.textContent=n?`🛍️ Commencer (${n} carte${n>1?'s':''})`:'Coche au moins une carte';if(t){const v=[...document.querySelectorAll('.vtL input:checked')].reduce((a,x)=>a+(saleP(inv.find(i=>i.k===x.value))||0),0);t.textContent=n?'≈ '+eur(v)+' en vente':''}}
let VTAD=null; // annonce affichée : texte et prix figés, pour que description et prix copiés soient toujours les mêmes
function vtPanel(A,gal){const i=inv.find(x=>x.k===A.info.k);if(!i||typeof adText!=='function')return '';const a=adText(i,'vinted');VTAD={k:i.k,a};
  const ph=/iPhone|iPad|Android/.test(navigator.userAgent),share=!!(A.files&&navigator.canShare&&navigator.canShare({files:A.files}));
  return `<div class="vtP" data-k="${esc(i.k)}">${ANNQ&&ANNQ.keys.length>1?`<div class="vtQ">Carte ${ANNQ.i+1} sur ${ANNQ.keys.length}</div>`:''}
    ${gal?`<div class="vtS"><b>1</b><span>${i.gr?'Ouvre une nouvelle annonce et ajoute tes photos : boîtier de face, dos, étiquette lisible':'Ouvre une nouvelle annonce et ajoute ta photo depuis ta galerie'}</span><a class="vtOpen" href="${VT_NEW}" target="_blank" rel="noopener">Ouvrir Vinted</a></div>
    <div class="vtS"><b>2</b><span>Touche un champ pour le copier, puis colle-le dans Vinted</span></div>`
    :`<div class="vtS"><b>1</b><span>${share?'Enregistre les photos dans ta galerie':ph?'Enregistre les photos (touche chaque photo)':'Glisse les photos dans Vinted, ou crée le dossier'}</span>${share?'<button class="sec" data-vtshare="1">📤 Photos</button>':''}</div>
    <div class="vtS"><b>2</b><span>Ouvre une nouvelle annonce Vinted</span><a class="vtOpen" href="${VT_NEW}" target="_blank" rel="noopener">Ouvrir Vinted</a></div>
    <div class="vtS"><b>3</b><span>Touche un champ pour le copier, puis colle-le dans Vinted</span></div>`}
    <div class="vtC"><button data-vtc="t"><i>Titre</i><span>${esc(a.title)}</span></button><button data-vtc="d"><i>Description</i><span>${esc(a.body.split('\n').filter(Boolean).slice(1,3).join(' · '))}</span></button><button data-vtc="p"><i>Prix</i><b>${a.p!=null?eur(a.p):'—'}</b></button></div></div>`}
document.addEventListener('change',e=>{if(e.target.id==='vtAll'){document.querySelectorAll('.vtL input').forEach(x=>x.checked=e.target.checked);vtCount();return}if(e.target.closest('.vtL'))vtCount()});
document.addEventListener('click',async e=>{
  if(e.target.closest('#iVinted')){vtSheet();return}
  if(e.target.closest('[data-vtshare]')&&ANN?.files){try{await navigator.share({files:ANN.files,title:ANN.info.n||'Photos'});toast('📸 Photos prêtes')}catch(x){if(x?.name!=='AbortError')toast('Partage impossible : touche chaque photo pour l\'enregistrer')}return}
  if(e.target.closest('#vtPack')){const ks=[...document.querySelectorAll('.vtL input:checked')].map(x=>x.value);if(!ks.length){toast('Coche au moins une carte');return}vtPack(ks);return}
  const vk=e.target.closest('[data-vpk]');if(vk&&VPK?.parts){const f=VPK.parts[+vk.dataset.vpk];
    if(/iPhone|iPad|Android/.test(navigator.userAgent)&&navigator.canShare?.({files:[f]})){try{await navigator.share({files:[f]})}catch(x){if(x?.name!=='AbortError')toast('Envoi impossible : réessaie')}return}
    const u=URL.createObjectURL(f),a=document.createElement('a');a.href=u;a.download=f.name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),6e4);toast('Fichier dans Téléchargements');return}
  if(e.target.closest('#vtGo')){const ks=[...document.querySelectorAll('.vtL input:checked')].map(x=>x.value);if(!ks.length){toast('Coche au moins une carte');return}ANNQ={keys:ks,i:0,vt:1};annNext();return}
  const c=e.target.closest('[data-vtc]');
  const ve=e.target.closest('[data-vte]');if(ve&&ANNQ){const i=inv.find(x=>x.k===ANNQ.keys[ANNQ.i]);if(i){i.et=ve.dataset.vte;touch(i);if(tab==='inv')invList();vtCard(i.k)}return}
  const ck=c?.closest('.vtP')?.dataset.k;
  if(ck){const i=inv.find(x=>x.k===ck);if(!i)return;const a=VTAD?.k===ck?VTAD.a:adText(i,'vinted'),f=c.dataset.vtc;
    const t=f==='t'?a.title:f==='d'?a.body:(a.p!=null?String(a.p).replace('.',','):'');if(!t){toast('Pas de prix : mets-le dans la fiche de la carte');return}
    try{await navigator.clipboard.writeText(t);document.querySelectorAll('[data-vtc]').forEach(b=>b.classList.toggle('on',b===c));toast(f==='t'?'📋 Titre copié':f==='d'?'📋 Description copiée':'📋 Prix copié : '+eur(a.p))}catch(_){toast('Copie impossible')}
    return}
});
/* ---------- Catégorie « Gradées » : carte + société + note → annonce prête (titre, description, prix) ---------- */
const GRN=['10','9.5','9','8.5','8','7','6','5','4','3','2','1'],GRTX={PSA:{10:'Gem Mint',9:'Mint',8:'NM-MT',7:'Near Mint',6:'EX-MT',5:'Excellent',4:'VG-EX',3:'Very Good',2:'Good',1:'Poor'}};
const GRURL={PSA:c=>`https://www.psacard.com/cert/${c}`,CGC:c=>`https://www.cgccards.com/certlookup/${c}/`,BGS:c=>`https://www.beckett.com/grading/card-lookup?item_id=${c}`};
let GRF=null; // {q,o,co,n,cert,vp,paid,own,l0}
const grN=n=>String(n).replace('.',','),grLab=(co,n)=>`${co} ${grN(n)}`,grTodo=()=>STK().filter(i=>i.gr&&stOf(i)!=='garde'&&!i.pub?.v);
const grCtxOf=i=>({id:i.id,lang:i.lang,title:`${i.n} · ${i.sn||i.sid} · ${i.pr||i.no}`,name:i.lang==='ja'?(i.fr||i.n):i.n,no:i.pr||i.no,set:i.lang==='ja'?'japanese':i.sn,nameEn:i.lang==='en'?i.n:'',setEn:i.lang==='en'?i.sn:'',enP:i.lang==='fr'?enName(i.id,'fr',null):i.lang==='ja'?loadJPEN().then(()=>{const e=jpEn(i.n);return e?{name:e,set:'japanese'}:null}):null,co:i.gr.co,n:i.gr.n});
function gradList(){
  const q=fold(isf.q.trim()),all=STK().filter(i=>i.gr),L=all.filter(i=>(isf.lang==='all'||i.lang===isf.lang)&&(!q||fold([i.n,i.fr,i.sn,i.pr,i.gr.co,i.gr.n,i.gr.cert].join(' ')).includes(q))).sort((a,b)=>(saleP(b)||0)-(saleP(a)||0)),val=all.reduce((a,i)=>a+(saleP(i)||0)*i.q,0),td=grTodo().length;
  totPairs([['Cartes gradées',String(all.reduce((a,i)=>a+i.q,0))],['Total en prix de vente',eur(val),'okc'],['Pas encore en ligne',String(td),td?'warnc':'okc']]);
  $('#iList').innerHTML=`<button class="addInv" data-gradd="1" style="margin:0 0 10px">＋ Ajouter une carte gradée</button>${td?`<button class="vtBtn" data-grgo="1" style="margin:0 0 12px"><b>VINTED</b><span>${td} gradée${td>1?'s':''} à mettre en ligne</span><i aria-hidden="true">›</i></button>`:''}
  ${L.length?L.map(i=>`<div class="it grI"><button class="lnk" data-grad="${esc(i.k)}">${imgTag({id:i.id,no:i.no,sid:i.sid,image:i.img,lang:i.lang})}
    <div class="b"><div class="nm">${esc(i.fr||i.n)}</div><div class="st"><span class="ilg ${esc(i.lang)}">${LANGS[i.lang]?.code||esc(i.lang)}</span>${esc(i.lang==='ja'?i.sid:i.sn)} · ${esc(i.pr||i.no)}</div>
    <div class="st">${saleP(i)!=null?`vente <b style="color:var(--ink)">${eur(saleP(i))}</b>`:'<span class="koc">prix à mettre</span>'}${i.paid!=null?` · payé ${eur(i.paid)}`:''}</div>
    <div class="ichips"><span class="ic gr">${esc(grTxt(i))}</span>${pubTag(i)}</div></div></button><div class="iact"><button data-grad="${esc(i.k)}">📝 Annonce Vinted</button><button data-grfi="${esc(i.k)}">Fiche</button></div></div>`).join('')
  :`<div class="msg">${all.length?'Aucune carte ne correspond.':'Ajoute ta première carte gradée : choisis la carte, sa note, et l\'annonce est prête.'}</div>`}`}
function grForm(keep){const F=GRF;if(!F)return;
  if(!F.o){gSheet(`<h2>💎 Ajouter une carte gradée</h2><div class="chips">${Object.entries(LANGS).map(([k,x])=>`<button data-grl="${k}" class="${LANG===k?'on':''}">${x.flag} ${x.code}</button>`).join('')}</div>
    <input id="grQ" class="grQ" placeholder="Numéro (199/165) ou nom (Dracaufeu 151)" autocomplete="off" autocapitalize="off" value="${esc(F.q||'')}"><div class="asL" id="grR"></div><button class="close" data-gclose="1">Fermer</button>`);grFind();setTimeout(()=>$('#grQ')?.focus(),60);return}
  const o=F.o,raw=STK().find(i=>!i.gr&&i.id===o.id&&i.lang===F.lang),gc=F.n&&F.co?gCote(o.id,F.lang,F.co,F.n):null,top=$('#gIn').scrollTop;
  gSheet(`<h2>💎 Quelle note ?</h2><div class="vtH">${imgTag({...imgObj(o),lang:F.lang})}<div><b>${esc(F.lang==='ja'&&jpFr(o.n)||o.n)}</b><span>${esc(setOf(o.sid).n||o.sid)} · ${esc(grPr(o))}</span><button class="lnk2" data-grback="1">Changer de carte</button></div></div>
  <div class="edsec">Société</div><div class="chips wrap">${GCOS.map(x=>`<button data-grco="${x}" class="${F.co===x?'on':''}">${x}</button>`).join('')}</div>
  <div class="edsec">Note</div><div class="chips wrap">${GRN.map(x=>`<button data-grn="${x}" class="${F.n===x?'on':''}">${grN(x)}</button>`).join('')}</div>
  <div class="edg2" style="margin-top:12px"><label>Prix de vente<div class="eu"><input id="grP" inputmode="decimal" autocomplete="off" placeholder="${gc?ieNum(gc.v):'à saisir'}" value="${esc(F.vp||'')}"><span>€</span></div></label><label>${ESS?'Prix d\'achat':'Payé (facultatif)'}<div class="eu"><input id="grPd" inputmode="decimal" autocomplete="off" placeholder="—" value="${esc(F.paid||'')}"><span>€</span></div></label></div>
  <label class="edl">N° de certificat (facultatif, rassure l'acheteur)<input id="grCt" autocomplete="off" value="${esc(F.cert||'')}"></label>
  ${raw?`<label class="grOwn"><input type="checkbox" id="grOw" ${F.own?'checked':''}> C'est celle déjà dans mon stock : la passer en gradée</label>`:''}
  <button class="addInv" id="grSv" ${F.co&&F.n?'':'disabled'}>${F.co&&F.n?`✓ Créer l'annonce ${esc(grLab(F.co,F.n))}`:'Choisis la société et la note'}</button><button class="close" data-gclose="1">Annuler</button>`);if(keep)$('#gIn').scrollTop=top;else $('#gIn').scrollTop=0}
const grPr=o=>printed(o.no,o.sid).replace(/<[^>]+>/g,'');
let grSeq=0;
async function grFind(){const F=GRF,box=$('#grR');if(!F||!box)return;const q=(F.q||'').trim(),sq=++grSeq;if(q.length<2){box.innerHTML='';return}
  try{await loadDB()}catch(e){box.innerHTML='<div class="msg">Pas de connexion.</div>';return}
  if(sq!==grSeq||!$('#grR'))return;const p=/\d/.test(q)&&!/[a-zà-ü]{3,}/i.test(q)?parse(q)||parseLoose(q):null;let H=p?find(p):[];
  if(!H.length){const w=fold(q).split(/\s+/).filter(Boolean);H=[...byId.values()].filter(o=>{const t=fold([o.n,LANG==='ja'?jpFr(o.n):'',setOf(o.sid).n,o.sid,grPr(o)].join(' '));return w.every(x=>t.includes(x))})}
  H.sort(newest);F.hits=H.slice(0,40);
  $('#grR').innerHTML=F.hits.map(o=>`<button class="asR" data-grpick="${esc(o.id)}">${imgTag({...imgObj(o),lang:LANG})}<span><b>${esc(LANG==='ja'&&jpFr(o.n)||o.n)}</b><i>${esc(setOf(o.sid).n||o.sid)} · ${esc(grPr(o))}</i></span></button>`).join('')+(H.length>40?`<div class="small">${H.length-40} autres : ajoute le nom de la série ou le numéro.</div>`:'')||'<div class="msg">Aucune carte trouvée.</div>'}
function grSave(){const F=GRF,o=F?.o;if(!o||!F.co||!F.n)return;const num=v=>{const t=String(v||'').trim();return t?parseEur(t):null},vp=num(F.vp),paid=num(F.paid);
  if([[F.vp,vp],[F.paid,paid]].some(([t,v])=>String(t||'').trim()&&!(v>=0))){toast('Prix invalide');return}
  if(ESS&&paid==null&&!F.noPd&&!BL.length&&!(F.own&&STK().some(i=>!i.gr&&i.id===o.id&&i.lang===F.lang&&i.paid!=null))){F.noPd=1;$('#grPd')?.focus();toast('Combien l\'as-tu payée ? (touche encore pour le mettre plus tard)');return}
  const gc=gCote(o.id,F.lang,F.co,F.n),gr={co:F.co,n:F.n,cert:(F.cert||'').trim(),v:gc?.v??vp??null},raw=F.own&&STK().find(i=>!i.gr&&i.id===o.id&&i.lang===F.lang);
  const x={id:o.id,lang:F.lang,n:o.n,fr:F.lang==='ja'?jpFr(o.n):'',sid:o.sid,sn:setOf(o.sid).n||'',no:o.no,pr:grPr(o),img:imgObj(o).image||null,price:null,pt:0};
  if(raw){if(paid==null&&raw.paid!=null)x.paid=raw.paid;Object.assign(x,{price:raw.price,pt:raw.pt,pid:raw.pid});if(raw.q>1){raw.q--;raw.u=Date.now()}else delItem(raw)}
  // chaque boîtier est unique : une ligne par carte, jamais regroupée
  const k=invKey(o.id,F.lang,grLab(F.co,F.n))+'#'+Date.now().toString(36);if(paid!=null)x.paid=paid;
  inv.unshift({...x,k,t:Date.now(),u:Date.now(),q:1,lab:grLab(F.co,F.n),gr,...(vp!=null?{vp}:{})});if(ESS&&x.paid==null&&BL.length)blAdd(k,1);saveInv();ls.set('grCo',F.co);const l0=F.l0;GRF=null;if(l0!==LANG)setLang(l0,true);
  if(tab==='inv')invList();toast('💎 Ajoutée à tes gradées');grAd(k)}
function grAd(k){ANNQ={keys:[k],i:0,vt:1};vtCard(k)}
// ligne « note » de l'annonce d'une gradée : tout se corrige sur place
const grEdit=i=>`<div class="grE"><select data-gre="co" aria-label="Société">${GCOS.map(x=>`<option ${i.gr.co===x?'selected':''}>${x}</option>`).join('')}</select><label>Note<input data-gre="n" autocomplete="off" value="${esc(grN(i.gr.n))}"></label><label>Prix €<input data-gre="vp" inputmode="decimal" autocomplete="off" class="${saleP(i)==null?'miss':''}" placeholder="${autoP(i)!=null?ieNum(autoP(i)):'à saisir'}" value="${ieNum(i.vp)}"></label><label class="w">N° de certificat<input data-gre="cert" autocomplete="off" placeholder="facultatif" value="${esc(i.gr.cert||'')}"></label></div>
  <button class="lnk" data-grsales="${esc(i.k)}">💎 Voir les ventes ${esc(grLab(i.gr.co,i.gr.n))} pour fixer le prix</button>`;
document.addEventListener('input',e=>{const F=GRF;if(!F)return;const m={grP:'vp',grPd:'paid',grCt:'cert'}[e.target.id];if(m)F[m]=e.target.value;else if(e.target.id==='grQ'){F.q=e.target.value;clearTimeout(F.tm);F.tm=setTimeout(grFind,180)}});
document.addEventListener('change',e=>{if(e.target.id==='grOw'&&GRF){GRF.own=e.target.checked;return}
  const f=e.target.closest('[data-gre]');if(f&&ANNQ){const i=inv.find(x=>x.k===ANNQ.keys[ANNQ.i]);if(!i?.gr)return;const k=f.dataset.gre,v=f.value.trim();
    if(k==='vp'){const n=v?parseEur(v):null;if(v&&!(n>=0)){toast('Prix invalide');vtCard(i.k);return}i.vp=n;if(i.gr.v==null&&n!=null)i.gr.v=n}
    else{if(k==='n'&&!v){vtCard(i.k);return}const old=grLab(i.gr.co,i.gr.n);i.gr[k]=k==='n'?v.replace(',','.'):v;if(i.lab===old)i.lab=grLab(i.gr.co,i.gr.n)}
    touch(i);if(tab==='inv')invList();const tp=$('#gIn').scrollTop;vtCard(i.k);$('#gIn').scrollTop=tp}});
document.addEventListener('click',async e=>{const T=s=>e.target.closest(s);let b;
  if(T('[data-gradd]')){GRF={co:ls.get('grCo','PSA'),n:'',l0:LANG,lang:LANG};grForm();return}
  if(T('[data-grgo]')){vtSheet(1);return}
  if(b=T('[data-grad]')){grAd(b.dataset.grad);return}
  if(b=T('[data-grfi]')){invEdit(b.dataset.grfi);return}
  if(b=T('[data-grsales]')){const i=inv.find(x=>x.k===b.dataset.grsales),Q=ANNQ;if(!i)return;gradeSheet({...grCtxOf(i),back:()=>{ANNQ=Q;vtCard(i.k)}});return}
  const F=GRF;if(!F)return;
  if(b=T('[data-grl]')){setLang(b.dataset.grl,true);F.lang=LANG;grForm();return}
  if(b=T('[data-grpick]')){F.o=byId.get(b.dataset.grpick);F.lang=LANG;F.own=false;if(F.o)grForm();return}
  if(T('[data-grback]')){F.o=null;grForm();return}
  if(b=T('[data-grco]')){F.co=b.dataset.grco;grForm(1);return}
  if(b=T('[data-grn]')){F.n=b.dataset.grn;grForm(1);return}
  if(T('#grSv'))grSave()});
/* ================= Idées reprises des meilleures applis (déc. 2026) : Échange, Analyse, Pokédex, Doublons ================= */
/* ---------- Échange : ce que je donne / ce que je reçois, valeur selon l'état, soulte en argent ---------- */
let TR=ls.get('trd',null)||{g:[],r:[],cash:'',pc:100};let trS='g',trQ='',trSeq=0;
const trLog=()=>ls.get('trades',[]),trSave=()=>ls.set('trd',TR);
const trBase=x=>x.p==null?null:Math.round(x.p*sellPct(x.et)/100*100)/100; // cote selon l'état
const trV=x=>x.v??trBase(x);
function trSum(){const s=(L,m)=>L.reduce((a,x)=>a+(trV(x)||0)*x.q*m,0),G=s(TR.g,1),Rv=s(TR.r,1),Rk=Rv*TR.pc/100,c=parseEur(TR.cash)||0;return {G,Rv,Rk,c,d:Rk+c-G}} // c > 0 : on me donne de l'argent
function trVerdict(){const S=trSum(),ref=Math.max(S.G,S.Rk,.01),r=S.d/ref,ko=[...TR.g,...TR.r].some(x=>trV(x)==null);
  if(!TR.g.length&&!TR.r.length)return '<div class="trVd">Ajoute les cartes de chaque côté : le verdict s\'affiche ici.</div>';
  const cls=ko?'mid':r>=-.03?'ok':r>=-.1?'mid':'ko',t=ko?'Il manque un prix':Math.abs(r)<=.03?'Échange équilibré':S.d>0?`Bon pour toi : +${eur(S.d)}`:`Tu perds ${eur(-S.d)}`;
  return `<div class="trVd ${cls}"><b>${t}</b><span>${ko?'Touche « prix ? » pour le saisir.':S.d<-.5&&r<-.03?`Demande <b>${eur(Math.ceil(-S.d))}</b> en plus, ou retire une carte.`:S.d>.5&&r>.03?'Tu peux ajouter une petite carte pour conclure.':'Les deux côtés se valent.'}</span></div>`}
function tradeView(){
  const S=trSum(),row=(x,s,n)=>`<div class="trR">${imgTag({id:x.id,no:x.no,sid:x.sid,image:x.img,lang:x.lang})}<div class="trM"><b>${esc(x.fr||x.n)}</b><span>${esc(x.sn||x.sid)} · ${esc(x.pr||x.no)}${x.q>1?' · ×'+x.q:''}</span>
    <div class="trE">${x.gr?`<span class="ic gr">${esc(grLab(x.gr.co,x.gr.n))}</span>`:`<select data-tret="${s}|${n}" aria-label="État">${ETATS.map(([k])=>`<option ${(x.et||'NM')===k?'selected':''}>${k}</option>`).join('')}</select>`}<button data-trq="${s}|${n}|-1" aria-label="Moins">−</button><button data-trq="${s}|${n}|1" aria-label="Plus">+</button></div></div>
    <button class="trP${trV(x)==null?' miss':''}" data-trp="${s}|${n}">${x.load?'…':trV(x)==null?'prix ?':eur(trV(x)*x.q)}${x.v!=null?'<i>modifié</i>':''}</button></div>`;
  const side=(s,t,L,v)=>`<div class="trB"><div class="trH"><b>${t}</b><span>${eur(v)}</span></div>${L.map((x,n)=>row(x,s,n)).join('')}<button class="sec" data-tradd="${s}">＋ ${s==='g'?'Une carte de mon stock':'Une carte de l\'autre'}</button></div>`;
  totPairs([['Je donne',eur(S.G)],['Je reçois',eur(S.Rv+Math.max(0,S.c)),'okc'],['Écart',(S.d>=0?'+':'')+eur(S.d),S.d>=-.5?'okc':'koc']]);
  const lg=trLog();
  $('#iList').innerHTML=`<div id="trVd">${trVerdict()}</div><div class="trW">${side('g','Je donne',TR.g,S.G)}${side('r','Je reçois',TR.r,S.Rv)}</div>
  <div class="statB"><div class="edg2"><label>Argent en plus (−10 si c'est toi qui donnes)<div class="eu"><input id="trC" inputmode="text" autocomplete="off" placeholder="0" value="${esc(TR.cash||'')}"><span>€</span></div></label><label>Je compte ses cartes à<select id="trPc">${[100,95,90,85,80,75,70].map(p=>`<option value="${p}" ${TR.pc===p?'selected':''}>${p} % de la cote</option>`).join('')}</select></label></div>
  <div class="small">Moins de 100 % : ta marge pour revendre ce que tu reçois.</div></div>
  <button class="addInv" id="trOk" ${TR.r.length&&TR.g.length?'':'disabled'}>✓ Échange fait : mettre mon stock à jour</button>
  ${TR.g.length||TR.r.length?'<button class="sec" id="trX" style="width:100%">Tout effacer</button>':''}
  ${lg.length?`<div class="statB" style="margin-top:12px"><h3>Derniers échanges</h3>${lg.slice(0,8).map((t,n)=>`<div class="row2"><span>${new Date(t.d).toLocaleDateString('fr-FR')} · ${esc(t.g.join(', '))} → ${esc(t.r.join(', '))}</span><b class="${t.e>=0?'okc':'koc'}">${t.e>=0?'+':''}${eur(t.e)}</b></div>${n===0&&t.u?'<button class="lnk2" id="trUndo">Annuler ce dernier échange</button>':''}`).join('')}</div>`:''}`}
function trPick(s){trS=s;trQ='';gSheet(`<h2>${s==='g'?'Une carte de mon stock':'La carte de l\'autre'}</h2>${s==='g'?'':`<div class="chips">${Object.entries(LANGS).map(([k,x])=>`<button data-trl="${k}" class="${LANG===k?'on':''}">${x.flag} ${x.code}</button>`).join('')}</div>`}
  <input id="trI" class="grQ" placeholder="Numéro ou nom" autocomplete="off" autocapitalize="off"><div class="asL pkL" id="trL"></div><button class="close" data-gclose="1">Fermer</button>`);trFind();setTimeout(()=>$('#trI')?.focus(),60)}
// recherche commune : numéro (199/165) ou mots (nom, série)
function catFind(q){const p=/\d/.test(q)&&!/[a-zà-ü]{3,}/i.test(q)?parse(q)||parseLoose(q):null;let H=p?find(p):[];
  if(!H.length){const w=fold(q).split(/\s+/).filter(Boolean);H=[...byId.values()].filter(o=>{const t=fold([o.n,o.fr,setOf(o.sid).n,o.sid,grPr(o)].join(' '));return w.every(x=>t.includes(x))})}
  return [...H].sort(newest)}
async function trFind(){const q=trQ.trim(),sq=++trSeq,li=(k,im,b,i,p)=>`<button class="asR" data-trk="${esc(k)}">${im}<span><b>${esc(b)}</b><i>${esc(i)}</i></span>${p?`<em>${p}</em>`:''}</button>`;
  if(trS==='g'){const w=fold(q).split(/\s+/).filter(Boolean),used=k=>TR.g.filter(x=>x.k===k).reduce((a,x)=>a+x.q,0);
    const L=STK().filter(i=>stOf(i)!=='garde'&&i.q>used(i.k)&&w.every(x=>fold([i.n,i.fr,i.sn,i.pr,i.et].join(' ')).includes(x))).sort((a,b)=>(VP(b)||0)-(VP(a)||0));
    $('#trL').innerHTML=L.slice(0,40).map(i=>li(i.k,imgTag({id:i.id,no:i.no,sid:i.sid,image:i.img,lang:i.lang}),i.fr||i.n,`${i.lang==='ja'?i.sid:i.sn} · ${i.pr||i.no}${i.gr?' · '+grLab(i.gr.co,i.gr.n):i.et?' · '+i.et:''}`,VP(i)!=null?eur(VP(i)):'')).join('')||'<div class="msg">Aucune carte dans ton stock.</div>';return}
  if(q.length<2){$('#trL').innerHTML='';return}
  try{await loadDB()}catch(e){$('#trL')&&($('#trL').innerHTML='<div class="msg">Pas de connexion.</div>');return}
  if(sq!==trSeq||!$('#trL'))return;const H=catFind(q);
  $('#trL').innerHTML=H.slice(0,40).map(o=>li(o.id,imgTag({...imgObj(o),lang:LANG}),o.fr||o.n,`${setOf(o.sid).n||o.sid} · ${grPr(o)}`)).join('')||'<div class="msg">Aucune carte trouvée.</div>'}
async function trTake(k){
  if(trS==='g'){const i=inv.find(x=>x.k===k);if(!i)return;const h=TR.g.find(x=>x.k===k);if(h)h.q++;else TR.g.push({k,id:i.id,lang:i.lang,n:i.n,fr:i.fr||'',sid:i.sid,sn:i.sn,no:i.no,pr:i.pr,img:i.img,et:i.et||'NM',q:1,p:i.gr?i.gr.v:i.price,gr:i.gr?{co:i.gr.co,n:i.gr.n}:undefined,...(i.gr&&i.gr.v!=null?{v:i.gr.v}:{})})}
  else{const o=byId.get(k);if(!o)return;const x={id:o.id,lang:LANG,n:o.n,fr:o.fr||'',sid:o.sid,sn:setOf(o.sid).n||o.sid,no:o.no,pr:grPr(o),img:imgObj(o).image||null,et:'NM',q:1,p:null,load:1};TR.r.push(x);
    fetchCard(o.id,LANG).then(v=>{const st=makeState(v.d);x.p=decide(st.vs[st.sel],st)?.price??null;x.pid=v.d.pricing?.cardmarket?.idProduct||null}).catch(()=>{}).finally(()=>{delete x.load;trSave();if(tab==='inv'&&isf.mode==='trade')tradeView()})}
  trSave();gClose();tradeView()}
function trDone(){
  const S=trSum(),bad=TR.g.find(x=>{const i=inv.find(y=>y.k===x.k);return !i||i.st==='vendu'||i.q<x.q});if(bad){toast(`${bad.fr||bad.n} n'est plus dans ton stock`);return}
  // prix payé des cartes reçues = ce que m'ont coûté celles que je donne (± argent), réparti selon la valeur : la marge reste juste à la revente
  const pay=TR.g.map(x=>{const i=inv.find(y=>y.k===x.k);return i.paid!=null?i.paid*x.q:null}),cost=pay.every(p=>p!=null)?Math.max(0,pay.reduce((a,b)=>a+b,0)-S.c):null,nr=TR.r.reduce((a,x)=>a+x.q,0);
  const undo={del:[],put:[],dec:[]},nm=x=>x.fr||x.n,note='Échange du '+new Date().toLocaleDateString('fr-FR')+' contre '+TR.g.map(nm).join(', ');
  for(const x of TR.g){const i=inv.find(y=>y.k===x.k);undo.put.push(JSON.parse(JSON.stringify(i)));if(i.q>x.q){i.q-=x.q;i.u=Date.now()}else delItem(i)}
  TR.r.forEach((x,n)=>{const paid=cost==null?null:Math.round(cost*(S.Rv>0?(trV(x)||0)/S.Rv:1/nr)*100)/100,k=invKey(x.id,x.lang,'')+'#e'+Date.now().toString(36)+n;
    inv.unshift({k,id:x.id,lang:x.lang,n:x.n,fr:x.fr,sid:x.sid,sn:x.sn,no:x.no,pr:x.pr,lab:'',img:x.img,price:x.p,pt:Date.now(),pid:x.pid||null,et:x.et,q:x.q,...(paid!=null?{paid}:{}),src:'Échange',bd:Date.now(),note,t:Date.now(),u:Date.now()});undo.del.push(k)});
  const L=trLog();L.forEach(t=>delete t.u);L.unshift({d:Date.now(),g:TR.g.map(nm),r:TR.r.map(nm),e:Math.round(S.d*100)/100,u:undo});ls.set('trades',L.slice(0,40));
  saveInv();TR={g:[],r:[],cash:'',pc:TR.pc};trSave();tradeView();toast('🔄 Échange enregistré, stock à jour')}
function trUndo(){const L=trLog(),u=L[0]?.u;if(!u)return;
  if(u.del.some(k=>!inv.some(i=>i.k===k&&i.st!=='vendu'))){toast('Impossible : une carte reçue a déjà été vendue ou retirée');return}
  for(const k of u.del)delItem(inv.find(i=>i.k===k));for(const o of u.put){inv=inv.filter(i=>i.k!==o.k);inv.unshift({...o,u:Date.now()+1});delete invDel[o.k]}delPut();
  L.shift();ls.set('trades',L);saveInv();tradeView();toast('Échange annulé, stock remis comme avant')}
/* ---------- Analyse du stock : courbe, hausses / baisses, répartition ---------- */
let anaR=30,anaSeq=0;
function anaCurve(){const H=ls.get('valH',{}),lim=new Date(Date.now()-anaR*DAY).toISOString().slice(0,10),ks=Object.keys(H).sort().filter(k=>k>=lim),v=ks.map(k=>H[k]);
  if(v.length<2)return '<div class="small">La courbe se remplit chaque jour où tu ouvres l\'appli.</div>';
  const mn=Math.min(...v),mx=Math.max(...v),W=320,Hh=110,r=mx-mn||1,t0=+new Date(ks[0]),t1=+new Date(ks[ks.length-1]),X=k=>(new Date(k)-t0)/(t1-t0||1)*W,Y=y=>Hh-8-(y-mn)/r*(Hh-20),d=ks.map((k,i)=>(i?'L':'M')+X(k).toFixed(1)+' '+Y(v[i]).toFixed(1)).join(' '),dv=v[v.length-1]-v[0],dd=k=>new Date(k).toLocaleDateString('fr-FR',{day:'numeric',month:'short'});
  return `<div class="anaV"><b>${eur(v[v.length-1])}</b><span class="${dv>=0?'okc':'koc'}">${dv>=0?'+':''}${eur(dv)}${v[0]>0?` (${dv>=0?'+':''}${(dv/v[0]*100).toFixed(1).replace('.',',')} %)`:''}</span></div><svg class="anaS" viewBox="0 0 ${W} ${Hh}" preserveAspectRatio="none" role="img" aria-label="Valeur du stock"><path d="${d} L${W} ${Hh} L0 ${Hh}Z" fill="var(--pri)" opacity=".12"/><path d="${d}" fill="none" stroke="var(--pri)" stroke-width="2.2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg><div class="anaX"><span>${dd(ks[0])}</span><span>bas ${eur(mn)} · haut ${eur(mx)}</span><span>${dd(ks[ks.length-1])}</span></div><div class="small">Comprend tes ajouts et tes ventes, pas seulement la variation des prix.</div>`}
async function anaMoves(){const S=STK().filter(i=>i.lang==='fr'&&!i.gr&&i.price),sids=[...new Set(S.map(i=>i.sid))],H=new Map();
  for(let i=0;i<sids.length;i+=8)await Promise.all(sids.slice(i,i+8).map(async s=>H.set(s,await loadHist(s))));
  const lim=new Date(Date.now()-anaR*DAY).toISOString().slice(0,10),out=[];
  for(const i of S){const h=H.get(i.sid),a=h?.p?.[i.id];if(!a)continue;const p=a.map((y,n)=>[h.days[n],y]).filter(x=>x[1]>0&&x[0]>=lim);if(p.length<4)continue;const f=x=>x.reduce((s,y)=>s+y[1],0)/x.length,a0=f(p.slice(0,2)),a1=f(p.slice(-2)); // moyenne de 2 nuits : un relevé isolé ne fausse rien
    const e=(a1-a0)*sellPct(i.et)/100*i.q;if(Math.abs(a1/a0-1)>=.05&&Math.abs(e)>=.3)out.push({i,r:a1/a0-1,e,days:Math.round((new Date(p[p.length-1][0])-new Date(p[0][0]))/DAY)})}
  return out.sort((a,b)=>b.e-a.e)}
function anaView(){
  const S=STK(),V=i=>(VP(i)||0)*i.q,val=S.reduce((a,i)=>a+V(i),0),wp=S.filter(i=>i.paid!=null),paid=wp.reduce((a,i)=>a+i.paid*i.q,0),lat=wp.reduce((a,i)=>a+V(i),0)-paid,n=S.reduce((a,i)=>a+i.q,0);recVal(val);
  totPairs([['Valeur du stock',eur(val),'okc'],['Cartes',String(n)],...(wp.length?[[`Gain possible (${wp.length} cartes avec prix payé)`,(lat>=0?'+':'')+eur(lat),lat>=0?'okc':'koc']]:[])]);
  if(!S.length){$('#iList').innerHTML='<div class="msg">Ajoute des cartes à ton stock pour voir l\'analyse.</div>';return}
  const grp=(f,k=99)=>{const m=new Map();for(const i of S){const g=f(i),x=m.get(g)||{v:0,n:0};x.v+=V(i);x.n+=i.q;m.set(g,x)}return [...m.entries()].sort((a,b)=>b[1].v-a[1].v).slice(0,k)};
  const bars=L=>{const mx=Math.max(.01,...L.map(x=>x[1].v));return L.map(([k,x])=>`<div class="anaB"><span>${esc(k)}</span><i><u style="width:${Math.max(1,x.v/mx*100)}%"></u></i><b>${eur(x.v)}</b><em>${x.n}</em></div>`).join('')};
  const TRN=[[50,'50 € et plus'],[20,'20 à 50 €'],[5,'5 à 20 €'],[1,'1 à 5 €'],[0,'moins de 1 €']],tr=TRN.map(([m,l],n)=>{const X=S.filter(i=>{const v=VP(i)||0;return v>=m&&(n===0||v<TRN[n-1][0])});return [l,{v:X.reduce((a,i)=>a+V(i),0),n:X.reduce((a,i)=>a+i.q,0)}]}).filter(x=>x[1].n);
  const top=[...S].sort((a,b)=>V(b)-V(a)).slice(0,10),pt=val?Math.round(top.reduce((a,i)=>a+V(i),0)/val*100):0,low=tr.find(x=>x[0]==='moins de 1 €')?.[1];
  $('#iList').innerHTML=`<div class="statB"><div class="chips seg">${[[30,'1 mois'],[90,'3 mois'],[180,'6 mois'],[365,'1 an']].map(([k,l])=>`<button data-anar="${k}" class="${anaR===k?'on':''}">${l}</button>`).join('')}</div>${anaCurve()}</div>
  <div class="statB"><h3>Ce qui bouge dans ton stock</h3><div id="anaM"><span class="spin sm"></span></div></div>
  <div class="statB"><h3>À retenir</h3><div class="small anaT"><p>Tes 10 cartes les plus chères font <b>${pt} %</b> de la valeur.${pt>=50?' Mets-les en vente en premier : c\'est là qu\'est ton argent.':''}</p>${low&&low.n>=20?`<p><b>${low.n}</b> cartes à moins de 1 € valent <b>${eur(low.v)}</b> au total : vends-les en lots plutôt qu'à l'unité.</p>`:''}${wp.length<S.length?`<p>Prix payé manquant sur <b>${S.length-wp.length}</b> cartes : sans lui, le gain affiché est incomplet.</p>`:''}</div></div>
  <div class="statB"><h3>Tes 10 plus belles cartes</h3>${top.map(i=>`<button class="anaC" data-anak="${esc(i.k)}">${imgTag({id:i.id,no:i.no,sid:i.sid,image:i.img,lang:i.lang})}<span><b>${esc(i.fr||i.n)}</b><i>${esc(i.lang==='ja'?i.sid:i.sn)} · ${esc(i.pr||i.no)}</i></span><b>${eur(V(i))}</b></button>`).join('')}</div>
  <div class="statB"><h3>Par prix</h3>${bars(tr)}</div><div class="statB"><h3>Par série</h3>${bars(grp(i=>i.lang==='ja'?i.sid:i.sn||i.sid,8))}</div>
  <div class="statB"><h3>Par état</h3>${bars(grp(i=>i.gr?'Gradées':i.et||'Pas renseigné'))}</div><div class="statB"><h3>Par langue</h3>${bars(grp(i=>LANGS[i.lang]?.code||i.lang))}</div>`;
  const sq=++anaSeq;anaMoves().then(M=>{const el=$('#anaM');if(!el||sq!==anaSeq)return;const up=M.filter(x=>x.e>0).slice(0,5),dn=M.filter(x=>x.e<0).reverse().slice(0,5),dy=Math.max(0,...M.map(x=>x.days)),li=x=>`<button class="anaC" data-anak="${esc(x.i.k)}">${imgTag({id:x.i.id,no:x.i.no,sid:x.i.sid,image:x.i.img,lang:x.i.lang})}<span><b>${esc(x.i.fr||x.i.n)}</b><i>${esc(x.i.sn)} · ${esc(x.i.pr||x.i.no)}</i></span><b class="${x.e>0?'okc':'koc'}">${x.e>0?'+':''}${eur(x.e)}<i>${x.r>0?'+':''}${Math.round(x.r*100)} %</i></b></button>`;
    el.innerHTML=M.length?`${up.length?`<div class="edsec">En hausse</div>${up.map(li).join('')}`:''}${dn.length?`<div class="edsec">En baisse : à vendre vite ?</div>${dn.map(li).join('')}`:''}<div class="small">Sur ${dy} jours de relevés, cartes françaises.</div>`:'<div class="small">Rien de notable : moins de 5 % de variation sur la période.</div>'}).catch(()=>{const el=$('#anaM');if(el)el.innerHTML='<div class="small">Historique indisponible sans réseau.</div>'})}
/* ---------- Pokédex : quels Pokémon j'ai, génération par génération ---------- */
const DXG=[[1,151,'Kanto'],[152,251,'Johto'],[252,386,'Hoenn'],[387,493,'Sinnoh'],[494,649,'Unys'],[650,721,'Kalos'],[722,809,'Alola'],[810,905,'Galar'],[906,1025,'Paldea']];
let DX=null,dxG=0,dxF='all';const dxIdx=new Map();
const dxN=s=>fold(s).replace(/[\u2010-\u2015\u2212]/g,'-').replace(/’/g,"'").replace(/\s*([♂♀])/g,'$1').replace(/\s+/g,' ').trim();
async function dxLoad(){if(DX)return DX;const F=await loadJPN(),E=await loadJPEN();if(!F||!Object.keys(E).length)throw 0;const J=Object.keys(E);
  // noms cherchés mot à mot dans une table (rapide : 17 000 cartes) ; le nom le plus long gagne (Mewtwo ≠ Mew, Porygon-Z ≠ Porygon)
  const fr=J.map(j=>F[j]),en=J.map(j=>E[j]),mk=L=>new Map(L.map((n,i)=>[dxN(n),i+1])),FR=mk(fr),EN=mk(en);
  const of=(s,m)=>{const w=dxN(s).split(/([\s\-'&(),]+)/),o=[];for(let i=0;i<w.length;i+=2)for(let j=Math.min(w.length,i+7);j>i;j-=2){const n=m.get(w.slice(i,j).join(''));if(n){if(!o.includes(n))o.push(n);i=j-1;break}}return o};
  return DX={fr,of:(n,frn,lg)=>of(lg==='fr'?n:lg==='ja'?frn||'':n,lg==='en'?EN:FR)}}
async function dexView(){
  $('#iList').innerHTML='<div class="spin"></div>';let D;try{D=await dxLoad()}catch(e){$('#iList').innerHTML='<div class="msg">Pokédex indisponible sans réseau.</div>';return}
  if(tab!=='inv'||isf.mode!=='dex')return;const own=new Map();for(const i of STK())for(const n of D.of(i.n,i.fr,i.lang)){const x=own.get(n)||{q:0,b:null};x.q+=i.q;if(!x.b||(VP(i)||0)>(VP(x.b)||0))x.b=i;own.set(n,x)}
  const cnt=([a,b])=>{let c=0;for(let n=a;n<=b;n++)if(own.has(n))c++;return c},g=DXG[dxG],q=dxN(isf.q||'');
  totPairs([['Pokémon différents',`${own.size} / 1025`],[`Génération ${dxG+1} (${g[2]})`,`${cnt(g)} / ${g[1]-g[0]+1}`,'okc']]);
  let L=[];if(q){for(let n=1;n<=1025;n++)if(dxN(D.fr[n-1]).includes(q)||String(n)===q)L.push(n)}else for(let n=g[0];n<=g[1];n++)L.push(n);
  if(dxF!=='all')L=L.filter(n=>own.has(n)===(dxF==='have'));
  $('#iList').innerHTML=`<div class="chips dxG">${DXG.map((x,i)=>`<button data-dxg="${i}" class="${i===dxG&&!q?'on':''}">${x[2]} <i>${cnt(x)}/${x[1]-x[0]+1}</i></button>`).join('')}</div><span class="pbar" style="height:8px;margin:4px 0 10px"><i style="width:${cnt(g)/(g[1]-g[0]+1)*100}%"></i></span>
  <div class="chips seg">${[['all','Tous'],['have','J\'ai'],['miss','Il me manque']].map(([k,l])=>`<button data-dxf="${k}" class="${dxF===k?'on':''}">${l}</button>`).join('')}</div>
  <div class="dxL">${L.map(n=>{const x=own.get(n),b=x?.b;return `<button class="dxC${x?' own':''}" data-dxp="${n}">${b?imgTag({id:b.id,no:b.no,sid:b.sid,image:b.img,lang:b.lang}):`<span class="dx0">${n}</span>`}<b>${esc(D.fr[n-1])}</b><i>N° ${n}${x&&x.q>1?` · ×${x.q}`:''}</i></button>`}).join('')||'<div class="msg">Aucun Pokémon ici.</div>'}</div>`}
async function dexSheet(n){gSheet('<div class="spin"></div>');const D=await dxLoad();await loadDB();const lg=LANG;
  if(!dxIdx.has(lg)){const m=new Map();for(const o of byId.values())if(o.hp)for(const k of D.of(o.n,o.fr,lg)){if(!m.has(k))m.set(k,[]);m.get(k).push(o)}dxIdx.set(lg,m)}
  const L=[...(dxIdx.get(lg).get(n)||[])].sort(newest),own=new Map();for(const i of STK())if(i.lang===lg)own.set(i.id,(own.get(i.id)||0)+i.q);L.sort((a,b)=>(own.has(b.id)?1:0)-(own.has(a.id)?1:0));
  gSheet(`<h2>${esc(D.fr[n-1])}</h2><div class="small">N° ${n} · ${L.length} carte${L.length>1?'s':''} ${L_ADJ()} · tu en as ${L.filter(o=>own.has(o.id)).length}</div><div class="serG dxS">${L.slice(0,90).map(o=>{const q=own.get(o.id);return `<button class="scd ${q?'own':'miss'}" data-dxc="${esc(o.id)}">${imgTag(imgObj(o))}<span class="no">${esc(grPr(o))}</span>${q?`<em>×${q}</em>`:''}</button>`}).join('')}</div>${L.length>90?`<div class="small">Les 90 plus récentes sur ${L.length}.</div>`:''}<button class="close" data-gclose="1">Fermer</button>`)}
const L_ADJ=()=>L().adjs||L().adj||'';
/* ---------- Doublons : garde 1 exemplaire, vends le reste ---------- */
function dblGroups(){const m=new Map();for(const i of STK())if(!i.gr&&stOf(i)!=='garde'){const k=i.lang+'|'+i.id+'|'+(i.lab||'').replace(/^(normale?|holo)$/i,'');(m.get(k)||m.set(k,[]).get(k)).push(i)}
  return [...m.values()].map(x=>{x.sort((a,b)=>(VP(b)||0)-(VP(a)||0));const q=x.reduce((a,i)=>a+i.q,0);let r=q-1,v=0;for(const i of [...x].reverse()){const t=Math.min(i.q,r);v+=t*(saleP(i)||0);r-=t}return {x,q,ex:q-1,v}}).filter(g=>g.ex>0).sort((a,b)=>b.v-a.v)}
function dblView(){const G=dblGroups(),n=G.reduce((a,g)=>a+g.ex,0),v=G.reduce((a,g)=>a+g.v,0),off=G.flatMap(g=>g.x).filter(i=>!i.pub?.v&&i.q>0).length;
  totPairs([['Cartes en double',String(G.length)],['Exemplaires en trop',String(n)],['Ce que tu peux en tirer',eur(v),'okc']]);
  $('#iList').innerHTML=G.length?`${off?`<button class="vtBtn" data-dblgo="1" style="margin:0 0 12px"><b>VINTED</b><span>Mettre mes doublons en ligne</span><i aria-hidden="true">›</i></button>`:''}${G.map(({x,q,ex,v})=>{const i=x[0];return `<button class="anaC dbl" data-anak="${esc(i.k)}">${imgTag({id:i.id,no:i.no,sid:i.sid,image:i.img,lang:i.lang})}<span><b>${esc(i.fr||i.n)}</b><i>${esc(i.lang==='ja'?i.sid:i.sn)} · ${esc(i.pr||i.no)} · ${x.map(y=>`${y.q} ${y.et||''}`.trim()).join(' + ')}</i></span><b>×${q}<i>${eur(v)} en trop</i></b></button>`}).join('')}<div class="small">Calculé en gardant ton plus bel exemplaire de chaque carte.</div>`:'<div class="msg">Aucun doublon dans ton stock.</div>'}
const XV={trade:tradeView,ana:anaView,dex:dexView,dbl:dblView};
document.addEventListener('input',e=>{if(e.target.id==='trI'){trQ=e.target.value;clearTimeout(trFind.t);trFind.t=setTimeout(trFind,180)}
  else if(e.target.id==='trC'){TR.cash=e.target.value;trSave();const b=$('#trVd');if(b)b.innerHTML=trVerdict()}});
document.addEventListener('change',e=>{const s=e.target.closest('[data-tret]');if(s){const [a,n]=s.dataset.tret.split('|');TR[a][n].et=s.value;delete TR[a][n].v;trSave();tradeView()}
  else if(e.target.id==='trPc'){TR.pc=+e.target.value;trSave();tradeView()}else if(e.target.id==='trC')tradeView()});
document.addEventListener('click',e=>{let b;const T=s=>e.target.closest(s);
  if(b=T('[data-tradd]')){trPick(b.dataset.tradd);return}if(b=T('[data-trk]')){trTake(b.dataset.trk);return}
  if(b=T('[data-trl]')){setLang(b.dataset.trl,true);trPick('r');return}
  if(b=T('[data-trq]')){const [a,n,d]=b.dataset.trq.split('|'),x=TR[a][n];if(+d>0&&a==='g'&&x.q>=(inv.find(i=>i.k===x.k)?.q||0)){toast('Tu n\'en as pas plus dans ton stock');return}x.q+=+d;if(x.q<1)TR[a].splice(n,1);trSave();tradeView();return}
  if(b=T('[data-trp]')){const [a,n]=b.dataset.trp.split('|'),x=TR[a][n];gSheet(`<h2>Prix de ${esc(x.fr||x.n)}</h2><div class="small">Cote en ${esc(x.et||'NM')} : ${trBase(x)!=null?eur(trBase(x)):'inconnue'}. Laisse vide pour la reprendre.</div><div class="eu"><input id="trPv" class="grQ" inputmode="decimal" autocomplete="off" value="${ieNum(x.v)}"><span>€</span></div><button class="addInv" data-trps="${a}|${n}">✓ Valider</button><button class="close" data-gclose="1">Fermer</button>`);setTimeout(()=>$('#trPv')?.focus(),60);return}
  if(b=T('[data-trps]')){const [a,n]=b.dataset.trps.split('|'),t=$('#trPv').value.trim(),v=t?parseEur(t):null;if(t&&!(v>=0)){toast('Prix invalide');return}if(v==null)delete TR[a][n].v;else TR[a][n].v=v;trSave();gClose();tradeView();return}
  if(T('#trOk')){trDone();return}if(T('#trUndo')){trUndo();return}if(T('#trX')){TR={g:[],r:[],cash:'',pc:TR.pc};trSave();tradeView();return}
  if(b=T('[data-anar]')){anaR=+b.dataset.anar;anaView();return}if(b=T('[data-anak]')){invEdit(b.dataset.anak);return}
  if(b=T('[data-dxg]')){dxG=+b.dataset.dxg;if(isf.q){isf.q='';$('#iQ').value=''}dexView();return}if(b=T('[data-dxf]')){dxF=b.dataset.dxf;dexView();return}
  if(b=T('[data-dxp]')){dexSheet(+b.dataset.dxp);return}if(b=T('[data-dxc]')){const id=b.dataset.dxc;gClose();showCard(id,LANG);return}
  if(T('[data-dblgo]')){const ks=dblGroups().flatMap(g=>g.x).filter(i=>!i.pub?.v).map(i=>i.k);if(ks.length){ANNQ={keys:ks,i:0,vt:1};annNext()}return}});
/* ---------- Historique d'une carte (preuves en cas de litige) ---------- */
async function histCard(k){const i=inv.find(x=>x.k===k);if(!i)return;const k0=i.from||i.k,pf=await idbGetK('kv','proof|'+k0);
  const D=t=>t?new Date(t).toLocaleDateString('fr-FR',{day:'2-digit',month:'2-digit',year:'numeric'}):'—',L=[];
  L.push(['🛒 Achat',`${D(i.t)}${i.paid!=null?' · '+eur(i.paid):''}${i.src?' · '+esc(i.src):''}${i.et?' · état '+esc(i.et):''}`]);
  if(i.gr)L.push(['💎 Gradée',`${esc(i.gr.co)} ${esc(i.gr.n)}${i.gr.cert?' · certificat '+esc(i.gr.cert):''}`]);
  if(pf)L.push(['📸 Photos avant envoi',`prises le ${D(pf.t)} (recto, verso, 8 coins)`]);
  if(i.pub?.v)L.push(['🟢 Annonce en ligne',D(i.pub.v)]);
  if(i.st==='vendu'){L.push(['💶 Vente',`${D(i.d)} · ${eur((i.sp||0)*i.q)}${i.plat?' · '+esc(i.plat):''}${i.buyer?' · '+esc(i.buyer):''}`]);for(const [s,l] of SHIP)if(i.sht?.[s])L.push([l,D(i.sht[s])])}
  gSheet(`<h2>🧾 Historique</h2><div class="small">${esc(i.fr||i.n)} · ${esc(i.pr||i.no)}</div><div class="hiL">${L.map(([a,b])=>`<div><b>${a}</b><span>${b}</span></div>`).join('')}</div>
  ${pf?`<img src="${pf.img}" alt="Photos avant envoi" class="hiImg"><div class="small">Garde cette planche : en cas de litige (« carte abîmée à la réception »), elle prouve l'état des coins avant l'envoi.</div><a class="sec" href="${pf.img}" download="preuve-${esc((i.n||'carte').replace(/[^\w]+/g,'-'))}.jpg" style="display:grid;place-items:center;text-decoration:none">📥 Télécharger la preuve</a>`:'<div class="small">Pas encore de photos : fais les « 📸 Photos de l\'annonce » avant l\'envoi, elles servent aussi de preuve.</div>'}
  <button class="close" data-gclose="1">Fermer</button>`)}
document.addEventListener('click',e=>{const b=e.target.closest('[data-chist]');if(!b)return;e.preventDefault();e.stopPropagation();if(!$('#invSheet').hidden)$('#invSheet').hidden=true;histCard(b.dataset.chist)},true);

/* ---------- Photos d'annonce : 1 photo par face → couverture recto, planche des 8 coins, verso ---------- */
document.addEventListener('click',e=>{const b=e.target.closest('[data-annscan]');if(!b)return;const id=b.dataset.annscan,o=byId.get(id),S=scanEtFor(id);if(!o)return;
  annOpen({n:o.n,no:printed(o.no,o.sid).replace(/<[^>]+>/g,''),sn:setOf(o.sid).n||o.sid,lang:LANG,et:S?(S.man||gradeReport(S)?.et):null})});
let ANNOPT=ls.get('annOpt',{cen:true}),ANN=null;
// carte redressée en haute définition, avec une marge autour (pour voir le bord réel des coins)
function annWarp(sh){const cv=sh.src,k=sh.k,dd=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),hs=(dd(k[0],k[3])+dd(k[1],k[2]))/2;
  const H=Math.round(Math.max(880,Math.min(1760,hs*1.15))),W=Math.round(H*RW/RH),m=Math.round(W*.035),full=cv.getContext('2d',{willReadFrequently:true}).getImageData(0,0,cv.width,cv.height).data;
  const Hm=homog([[m,m],[W+m,m],[W+m,H+m],[m,H+m]],k),img=warp(full,cv.width,cv.height,Hm,W+2*m,H+2*m),c=document.createElement('canvas');c.width=W+2*m;c.height=H+2*m;c.getContext('2d').putImageData(img,0,0);return {c,W,H,m,hs}}
function annRR(x,X,Y,w,h,r){x.beginPath();x.moveTo(X+r,Y);x.arcTo(X+w,Y,X+w,Y+h,r);x.arcTo(X+w,Y+h,X,Y+h,r);x.arcTo(X,Y+h,X,Y,r);x.arcTo(X,Y,X+w,Y,r);x.closePath()}
function annCard(x,A,X,Y,w){const h=w*A.H/A.W,r=w*.045;x.save();x.shadowColor='rgba(0,0,0,.55)';x.shadowBlur=w*.06;x.shadowOffsetY=w*.025;annRR(x,X,Y,w,h,r);x.fillStyle='#000';x.fill();x.restore();
  x.save();annRR(x,X,Y,w,h,r);x.clip();x.imageSmoothingQuality='high';x.drawImage(A.c,A.m,A.m,A.W,A.H,X,Y,w,h);x.restore();return h}
function annBg(x,W,H){const g=x.createLinearGradient(0,0,0,H);g.addColorStop(0,'#1b1f27');g.addColorStop(1,'#0c0e12');x.fillStyle=g;x.fillRect(0,0,W,H)}
const annFont=(w,sz)=>`${w} ${sz}px Inter,-apple-system,system-ui,sans-serif`;
function annCover(A,info,face){const W=1080,H=1350,c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');annBg(x,W,H);
  const w=Math.min(W-150,(H-190)*A.W/A.H),h=w*A.H/A.W;annCard(x,A,(W-w)/2,(H-h)/2-18,w);
  x.font=annFont(700,22);x.fillStyle='rgba(255,255,255,.7)';x.textAlign='left';x.fillText(face,40,52);return c}
const annBlob=c=>new Promise(r=>c.toBlob(r,'image/jpeg',.92));
async function annOpen(info){
  const L=LASTSHOTS;if(!L?.f){toast('Prends d\'abord la photo du recto');return}
  gSheet(`<h2>📸 Photos de l'annonce</h2><div class="spin"></div><div class="small">Préparation des images en haute définition…</div>`);
  await new Promise(r=>setTimeout(r,60));
  try{
    const F=annWarp(L.f),B=L.b?annWarp(L.b):null;ANN={info,F,B,cen:L.cen,low:Math.min(F.hs,B?.hs??1e9)<700};annDraw();
  }catch(e){console.error(e);gSheet(`<h2>📸 Photos de l'annonce</h2><div class="small">Impossible de préparer les images : reprends les photos.</div><button class="close" data-gclose="1">Fermer</button>`)}
}
/* Fond noir partout : la carte détourée (fond de table, support et pochette enlevés) sur le même fond que la planche des coins.
   Photo déjà sur fond noir : gardée telle quelle. Bords jamais trouvés (nc) : photo d'origine, on ne coupe pas au hasard. */
async function phBlack(f,o,nc,H=2000){
  if(o){const m=await createImageBitmap(o),c=document.createElement('canvas');c.width=40;c.height=54;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(m,0,0,40,54);const d=x.getImageData(0,0,40,54).data;let t=0,n=0;for(let q=0;q<2160;q++){const X=q%40,Y=q/40|0;if(X<2||X>37||Y<2||Y>51){t+=d[q*4]+d[q*4+1]+d[q*4+2];n+=3}}
    if(nc||t/n<38){const k=Math.min(1,H/m.height),z=document.createElement('canvas');z.width=Math.round(m.width*k);z.height=Math.round(m.height*k);z.getContext('2d').drawImage(m,0,0,z.width,z.height);m.close?.();return z}m.close?.()}
  const b=f.c||await createImageBitmap(f.blob),k=H/2000,z=document.createElement('canvas');z.width=Math.round(1500*k);z.height=H;const x=z.getContext('2d'),e=f.W*.004;x.fillStyle='#0e0f13';x.fillRect(0,0,z.width,H);x.imageSmoothingQuality='high';x.beginPath();x.roundRect(150*k,162*k,1200*k,1676*k,54*k);x.clip();x.drawImage(b,f.m+e,f.m+e,f.W-2*e,f.H-2*e,150*k,162*k,1200*k,1676*k);b.close?.();return z}
async function annBuild(A){
  const L=A.O&&!A.B?[['Photo',await phBlack(A.F,A.O,A.cen?.nc)],...(A.cen?.nc?[]:[['Coins',annCorners(A.F,A.info,'recto',A.cen?.f)]])] // photo de la galerie sur fond noir + planche des 4 coins
    :A.O&&A.B?[['Recto',await phBlack(A.F,A.O,A.cen?.nc)],['Verso',await phBlack(A.B,null,0)],['Coins du recto',annCorners(A.F,A.info,'recto',A.cen?.f)],['Coins du verso',annCorners(A.B,A.info,'verso',A.cen?.b)]] // recto et verso photographiés : même fond noir
    :[['Recto',annCover(A.F,A.info,'RECTO')],...(A.B?[['Verso',annCover(A.B,A.info,'VERSO')]]:[]),['Coins du recto',annCorners(A.F,A.info,'recto',A.cen?.f)],...(A.B?[['Coins du verso',annCorners(A.B,A.info,'verso',A.cen?.b)]]:[])];
  A.cor=L.find(x=>/^Coins/.test(x[0]))?.[1]||null;const bl=await Promise.all(L.map(x=>x[1] instanceof Blob?x[1]:annBlob(x[1]))),lbs=L.map(x=>x[0]),base=(A.info.n||'carte').normalize('NFD').replace(/[^\w]+/g,'-').replace(/^-|-$/g,'').toLowerCase()+'-'+String(A.info.no||'').replace(/[^\w]+/g,'-');
  const nm=lbs.map((l,n)=>`${n+1}-`+l.toLowerCase().replace(/ du /,'-'));A.files=bl.map((b,i)=>new File([b],`${base}-${nm[i]}.jpg`,{type:'image/jpeg'}));(A.urls||[]).forEach(u=>URL.revokeObjectURL(u));A.urls=bl.map(b=>URL.createObjectURL(b));A.lbs=lbs;return A}
const annThumbs=A=>`<div class="annG">${A.urls.map((u,i)=>`<a href="${u}" download="${A.files[i].name}" class="annT" draggable="true" data-n="${i}"><img src="${u}" alt="" draggable="false"><span>${A.lbs[i]}</span></a>`).join('')}</div>`;
async function annDraw(){
  const A=ANN;if(!A)return;await annBuild(A);if(ANN!==A)return;
  const share=!!(navigator.canShare&&navigator.canShare({files:A.files}));
  gSheet(`<h2>📸 Photos de l'annonce</h2><div class="small">${A.files.length} photos prêtes pour Vinted : ${A.O&&!A.B?'ta carte sur fond noir, puis ses 4 coins en gros plan':'recto en couverture'+(A.B?', verso, puis les coins de chaque face':', puis ses 4 coins')}.${canDir()?' Glisse une photo vers ton bureau ou dans Vinted, ou crée le dossier complet.':''}</div>
    ${A.info.k?vtPanel(A):''}
    ${annThumbs(A)}${A.info.k?gdBox(inv.find(x=>x.k===A.info.k)):''}
    <button class="addInv" id="annDir">📁 ${canDir()?'Créer le dossier de la carte':/iPhone|iPad|Android/.test(navigator.userAgent)?'Enregistrer les photos':'Télécharger le dossier de la carte'}</button>${canDir()?'<button class="lnk" id="annDirPick">Choisir un autre emplacement pour les dossiers</button>':''}
    ${A.low?'<div class="small" style="color:var(--warn,#e8a33a)">⚠️ Image peu détaillée : pour des zooms nets, prends la photo avec l\'appareil photo de l\'iPhone (à 20 cm, sans zoom) puis 🖼️ Galerie.</div>':''}
    <label class="annO"><input type="checkbox" id="annCen" ${ANNOPT.cen?'checked':''}> Afficher le centrage mesuré</label>
    ${share?`<button class="sec" id="annShare" style="width:100%">📤 Partager les photos</button>`:''}
    ${A.info.k?`<button class="sec" data-anncopy="1" style="width:100%">📋 Copier titre + description</button>`:''}
    ${A.info.k&&!inv.find(x=>x.k===A.info.k)?.pub?.v?`<button class="addInv" data-annpub="${esc(A.info.k)}" style="width:100%">✓ Publiée sur Vinted${ANNQ?(ANNQ.i+1<ANNQ.keys.length?` · carte suivante (${ANNQ.i+2}/${ANNQ.keys.length})`:' · terminer'):''}</button>`:''}
    ${ANNQ?`<button class="sec" data-annskip="1" style="width:100%">Passer cette carte</button>`:A.info.k?`<button class="sec" id="annAd" style="width:100%">📝 Revenir à l'annonce</button>`:''}<button class="close" data-gclose="1">Fermer</button>`);
  if(A.info.k&&!A.saved&&A.cor){A.saved=1;try{const c=A.cor,t=document.createElement('canvas');t.width=540;t.height=675;t.getContext('2d').drawImage(c,0,0,540,675);idbPutK('kv','proof|'+A.info.k,{t:Date.now(),img:t.toDataURL('image/jpeg',.72)})}catch(e){}}
}
document.addEventListener('change',e=>{if(!ANN)return;if(e.target.id==='annCen'){ANNOPT={...ANNOPT,cen:e.target.checked};ls.set('annOpt',ANNOPT);annDraw()}});
document.addEventListener('click',async e=>{
  if(!ANN)return;
  if(e.target.closest('#annShare')){try{await navigator.share({files:ANN.files,title:ANN.info.n||'Photos'});toast('📸 Photos prêtes')}catch(x){if(x?.name!=='AbortError')toast('Partage impossible : touche chaque photo pour l\'enregistrer')}return}
  if(e.target.closest('#annDl')){ANN.files.forEach((f,i)=>setTimeout(()=>{const a=document.createElement('a');a.href=ANN.urls[i];a.download=f.name;document.body.appendChild(a);a.click();a.remove()},i*350));toast('📥 Téléchargement des photos');return}
  if(e.target.closest('#annAd')){const k=ANN.info.k;gClose();$('#invSheet').hidden=false;adSheet(k);return}
});
/* ---------- Photos du stock : recto + verso gardés pour chaque carte (sur l'appareil + dépôt privé, pour le Mac et l'iPhone) ---------- */
const phReq=()=>ls.get('phObl',false); // photos recto + verso obligatoires avant la mise en vente (facultatif : les photos viennent de la galerie)
const PHC=new Map(),phKey=k=>'ph|'+k,phPath=(k,s)=>'photos/'+k.replace(/[^\w.-]+/g,'_')+'-'+s+'.jpg';
const hasPh=i=>!!i?.ph?.t,needPh=i=>phReq()&&wantPh(i);
// Une carte déjà en ligne a ses photos sur Vinted : on n'en redemande jamais
function wantPh(i){return !!i&&!i.gr&&!hasPh(i)&&!i.pub?.v&&stOf(i)!=='garde'}
async function phJpeg(A,maxH=1500){const s=Math.min(1,maxH/A.c.height),c=document.createElement('canvas');c.width=Math.round(A.c.width*s);c.height=Math.round(A.c.height*s);
  const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(A.c,0,0,c.width,c.height);
  return {blob:await new Promise(r=>c.toBlob(r,'image/jpeg',.88)),W:Math.round(A.W*s),H:Math.round(A.H*s),m:Math.round(A.m*s)}}
// rangées en octets et non en « Blob » : Safari / iPhone perd parfois les Blob gardés dans sa base
async function phPut(k,rec){const o={...rec};for(const s of ['f','b','o'])if(rec[s]){const {blob,...d}=rec[s];o[s]={...d,buf:await blob.arrayBuffer()}}return idbPutK('kv',phKey(k),o)}
const phUnpack=r=>{if(!r)return r;const o={...r};for(const s of ['f','b','o'])if(r[s]?.buf){const {buf,...d}=r[s];o[s]={...d,blob:new Blob([buf],{type:'image/jpeg'})}}return o};
let phQ=Promise.resolve();
async function phSave(k,F,B,cen,o){
  const f=await phJpeg(F),b=B?await phJpeg(B):null,rec={t:Date.now(),f,b,o:o||null,cen:cen||null};
  await phPut(k,rec);phKeep(k,rec);let gd=null;if(!USER&&!CLIENT&&!cen?.nc)try{gd=gdRead(F,B)}catch(e){console.warn('gradation',e)}
  const i=inv.find(x=>x.k===k);if(i){i.ph={t:rec.t,a:vtOrd(i)||rec.t,f:[f.W,f.H,f.m],b:b?[b.W,b.H,b.m]:null,...(o?{o:[o.W,o.H,0]}:{}),cen:rec.cen,z:[f.blob.size,b?b.blob.size:0,o?o.blob.size:0]};if(gd)i.gd=gd;else delete i.gd;touch(i);if(gd)gdLive([i])}
  phQ=phQ.then(async()=>{const x=phUnpack(await idbGetK('kv',phKey(k)));if(x)await phUp(k,x)}).catch(e=>console.warn('photos non envoyées',e));return rec}
// Cartes pas encore en ligne dont les coins manquent (image officielle absente ou fausse ce jour-là) : 2e essai sur la photo gardée, sans rien demander
async function phRetry(){if(USER||CLIENT||PHI||navigator.onLine===false)return 0;const T=ls.get('phRe2',{});let n=0;for(const i of STK().filter(i=>i.ph?.cen?.nc&&!i.pub?.v&&!i.gr)){const tk=i.ph.t+'|__APP_V__';if(T[i.k]===tk)continue;
    try{const r=await phGet(i.k);if(!r?.o?.blob)continue;const cv=await phCv(r.o.blob),L=await phLocate(cv,i);if(PHI)return n;if(L&&L.f>=.45){await phSave(i.k,annWarp({src:cv,k:L.k}),null,null,r.o);n++}else T[i.k]=tk;cv.width=0}catch(e){console.warn(e)}}
  ls.set('phRe2',T);if(n){saveInv();toast(`Coins ajoutés à ${n} carte${n>1?'s':''} qui n'en avai${n>1?'ent':'t'} pas`)}return n}
// Photo refaite sur un autre appareil : celle gardée ici est périmée, on reprend la nouvelle (sinon l'annonce part avec l'ancienne)
async function phGet(k){const i=inv.find(x=>x.k===k),old=r=>!!r&&!!i?.ph&&r.t<i.ph.t,m=PHC.get(k);if(m&&!old(m))return m;let r=phUnpack(await idbGetK('kv',phKey(k)));
  if((!r||old(r))&&i?.ph&&sync.on&&sync.token)r=await phDown(k,i.ph).catch(()=>null);
  if(r)phKeep(k,r);return r}
// peu de photos gardées en mémoire vive : l'iPhone ferme l'appli au-delà (300 photos d'un coup)
function phKeep(k,r){PHC.delete(k);PHC.set(k,r);while(PHC.size>8)PHC.delete(PHC.keys().next().value)}
const blob64=b=>new Promise(r=>{const f=new FileReader();f.onload=()=>r(String(f.result).split(',')[1]);f.readAsDataURL(b)});
async function phUp(k,rec,have){if(USER||!sync.on||!sync.token)return false;
  for(const s of ['f','b','o']){const x=rec[s];if(!x)continue;const p=phPath(k,s);if(have?.get(p.slice(7))===x.blob.size)continue;let done=false;
    // GitHub refuse deux écritures en même temps (autre appareil, stock enregistré) : on réessaie au lieu d'abandonner la photo
    for(let n=0;n<5&&!done;n++){if(n)await new Promise(r=>setTimeout(r,800*2**n));
      try{const h=await ghApi(p);if(h.status===401||h.status===403)return false;const sha=h.ok?(await h.json()).sha:null;
        const w=await ghApi(p,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:'Photo '+({f:'recto',b:'verso',o:'photo'})[s]+' · '+k,content:await blob64(x.blob),...(sha?{sha}:{})})});done=w.ok}catch(e){}}
    if(!done)return false}
  const S=ls.get('phSent',{});S[k]=rec.t;ls.set('phSent',S);return true}
// Photos prises sur cet appareil mais jamais arrivées en ligne (coupure, appli fermée) : renvoyées toutes seules après chaque synchronisation
let phRsT=0;
function phResend(){if(USER||!sync.on||!sync.token||Date.now()-phRsT<12e4)return;phRsT=Date.now();
  phQ=phQ.then(async()=>{const S=ls.get('phSent',{}),L=inv.filter(i=>hasPh(i)&&S[i.k]!==i.ph.t);if(!L.length)return;let have=null;
    for(const i of L){const x=phUnpack(await idbGetK('kv',phKey(i.k)));if(!x||x.t!==i.ph.t)continue;
      if(!have){have=new Map();const r=await ghApi('photos');if(r.ok)for(const f of await r.json())have.set(f.name,f.size);else if(r.status!==404)return}
      if(!await phUp(i.k,x,have))return}}).catch(e=>console.warn('photos non envoyées',e))}
async function phDown(k,ph){const rec={t:ph.t,cen:ph.cen||null};
  for(const s of ['f','b','o']){const d=ph[s];if(!d)continue;const r=await ghApi(phPath(k,s),{headers:{Accept:'application/vnd.github.raw'}});if(!r.ok)return null;const bl=await r.blob(),z=ph.z?.['fbo'.indexOf(s)];if(z&&bl.size!==z)return null; // l'autre appareil n'a pas fini d'envoyer la nouvelle photo
    rec[s]={blob:bl,W:d[0],H:d[1],m:d[2]}}
  await phPut(k,rec);return rec}
async function phA(x){if(!x)return null;const bm=await createImageBitmap(x.blob),c=document.createElement('canvas');c.width=bm.width;c.height=bm.height;c.getContext('2d').drawImage(bm,0,0);bm.close?.();return {c,W:x.W,H:x.H,m:x.m,hs:x.H}}
const phInfo=i=>({n:i.fr||i.n,no:i.pr||i.no,sn:i.sn||i.sid,lang:i.lang,et:i.et,k:i.k});
async function phOpen(k){const i=inv.find(x=>x.k===k);if(!i)return;
  gSheet(`<h2>📸 Photos Vinted</h2><div class="spin"></div>`);
  const r=await phGet(k);if(!r){gSheet(`<h2>📸 Photos Vinted</h2><div class="msg">Photos introuvables sur cet appareil${i.ph?' (elles n\'ont pas encore été envoyées par l\'autre appareil)':''}.</div><button class="addInv" data-phgal="${esc(k)}">🖼️ Ma galerie</button><button class="sec" data-phshoot="${esc(k)}" style="width:100%">📸 Prendre avec l'appareil photo</button>${ANNQ?'<button class="sec" data-annskip="1" style="width:100%">Passer cette carte</button>':''}<button class="close" data-gclose="1">Fermer</button>`);return}
  ANN={info:phInfo(i),F:await phA(r.f),B:await phA(r.b),O:r.o?.blob||null,cen:r.cen};annDraw()}
/* ---------- Mes photos de la galerie → photos du stock (recto seul) ----------
   On choisit une ou plusieurs photos ; chaque photo est rattachée à sa carte du stock par l'image (on ne compare qu'aux cartes du stock),
   la carte est détourée, et l'annonce a 2 images : la photo d'origine + une planche avec les 4 coins. */
let PHBIG=null,PHI=null; // {q:[{f,th,k,sc,conf,key,sure,alts,st}],fixed,back}
const PHG=new Map();
const phPick=(key,back)=>{let x=$('#phIn');if(!x){document.body.insertAdjacentHTML('beforeend','<input type="file" id="phIn" accept="image/*" hidden>');x=$('#phIn')}x.multiple=!key;x.value='';PHI={q:[],fixed:key||null,back:back||null};x.click()};
async function phCv(f){const bm=await createImageBitmap(f),s=Math.min(1,2400/Math.max(bm.width,bm.height)),c=document.createElement('canvas');c.width=Math.round(bm.width*s);c.height=Math.round(bm.height*s);c.getContext('2d',{willReadFrequently:true}).drawImage(bm,0,0,c.width,c.height);bm.close?.();return c}
const phShrink=(c,h)=>{const s=Math.min(1,h/c.height),t=document.createElement('canvas');t.width=Math.round(c.width*s);t.height=Math.round(c.height*s);const x=t.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(c,0,0,t.width,t.height);return t};
function stkGrad(i){const g=i.lang+'|'+i.id;if(PHG.size>700&&!PHG.has(g))for(const o of [...PHG.keys()].slice(0,250))PHG.delete(o);if(!PHG.has(g))PHG.set(g,(async()=>{await loadImgMap();for(const u of photos({id:i.id,no:i.no,sid:i.sid,image:i.img,lang:i.lang})){for(let n=0;n<2;n++){try{return gradMap(await loadImgCors(u))}catch(e){await new Promise(r=>setTimeout(r,500))}}}PHG.delete(g);return null})());return PHG.get(g)}
const phCards=()=>STK().filter(i=>!i.gr);
// Quelle carte du stock est sur la photo ? empreinte (si l'index est disponible) puis comparaison fine
async function phMatch(cv){
  const S=phCards(),U=[...new Map(S.map(i=>[i.lang+'|'+i.id,i])).values()];if(!U.length)return null;let C=U;
  if(U.length>24){const W=cv.width,H=cv.height,qs=[];for(const dy of [-.015,0,.015])for(const dx of [-.015,0,.015])qs.push(visDesc(cv,W*dx,H*dy,W,H));
    const sc=[],no=[];for(const lg of new Set(U.map(i=>i.lang))){const X=await loadVis(lg).catch(()=>null),at=X&&(X.at||(X.at=new Map(X.ids.map((id,n)=>[id,n]))));
      for(const i of U)if(i.lang===lg){const n=at?.get(i.id);if(n==null)no.push(i);else{let m=-1;for(const q of qs){const v=visSim(q,0,X.b,n*VIS_N);if(v>m)m=v}sc.push([m,i])}}}
    sc.sort((a,b)=>b[0]-a[0]);C=[...sc.slice(0,16).map(a=>a[1]),...no]}
  const A=gradMap(cv),F=(await Promise.all(C.map(async i=>{const B=await stkGrad(i);return B?{i,f:fineOf(A,B)}:null}))).filter(Boolean).sort((a,b)=>b.f-a.f);
  if(!F[0])return null;return {F,cv,f1:F[0].f,gap:F[0].f-(F[1]?.f??0)}}
// Carte absente du stock ? On cherche la photo dans TOUTES les cartes : si une autre ressemble nettement plus, celle du stock n'est pas la bonne.
async function phOther(cv,i,f){
  const X=await loadVis(i.lang).catch(()=>null);if(!X)return f>=.6?null:{}; // sans index (hors ligne) : on demande confirmation
  const W=cv.width,H=cv.height,qs=[];for(const dy of [-.015,0,.015])for(const dx of [-.015,0,.015])qs.push(visDesc(cv,W*dx,H*dy,W,H));
  const top=[];for(let n=0;n<X.ids.length;n++){let m=-1;for(const q of qs){const v=visSim(q,0,X.b,n*VIS_N);if(v>m)m=v}if(top.length<8||m>top[7][0]){top.push([m,X.ids[n]]);top.sort((a,b)=>b[0]-a[0]);top.length=Math.min(8,top.length)}}
  if(top[0]?.[1]===i.id)return null;
  const A=gradMap(cv),R=(await Promise.all(top.filter(t=>t[1]!==i.id).map(async([,id])=>{const no=id.slice(id.lastIndexOf('-')+1),B=await stkGrad({id,no,sid:id.slice(0,id.lastIndexOf('-')),lang:i.lang});return B?{id,B,f:fineOf(A,B)}:null}))).filter(Boolean).sort((a,b)=>b.f-a.f);
  const me=await stkGrad(i),diff=R.find(r=>r.f>f+.04&&!(me&&r.B&&fineOf(r.B,me)>=.5&&zncc(r.B,me,.22,.5,.1,.9)>=.35));return diff||null} // même cadre (Dresseurs, Énergies) mais dessin différent = une autre carte
// exemplaires de la même carte (états / versions différents) : d'abord celui qui n'a pas encore de photo
const phBest=(i,Q)=>{const L=phCards().filter(x=>x.id===i.id&&x.lang===i.lang&&(!Q.keep||(x.lab||'')===(i.lab||''))).sort((a,b)=>!!a.pub?.v-!!b.pub?.v||(a.pos||1e9)-(b.pos||1e9)),u=k=>Q.filter(q=>q.key===k).length;
  return L.find(x=>!hasPh(x)&&u(x.k)<x.q)||L.find(x=>u(x.k)<x.q)||L[0]};
// Date de prise de vue (écrite dans la photo) : remet les photos dans l'ordre de la pile, même si elles ont été choisies dans le désordre
async function phDate(f){try{const t=new TextDecoder('latin1').decode(await f.slice(0,524288).arrayBuffer()),d=(t.match(/(?:19|20)\d\d:[01]\d:[0-3]\d [0-2]\d:[0-5]\d:[0-5]\d/g)||[]).sort();return d[0]||''}catch(e){return ''}}
function phSort(P){P.q.sort(P.ord==='date'?(a,b)=>a.d<b.d?-1:a.d>b.d?1:a.sel-b.sel:(a,b)=>a.sel-b.sel)}
const posMax=()=>STK().reduce((a,i)=>Math.max(a,i.pos||0),0);
// Un exemplaire = une photo = une ligne : une carte notée « × 3 » se sépare au fur et à mesure, chaque ligne garde sa photo et sa place
function phLine(k,done){const i=inv.find(x=>x.k===k);if(!i)return null;
  if(i.pub?.v&&!hasPh(i)&&!done.has(k)){done.add(k);return i} // déjà en ligne : la photo va sur la ligne en vente
  if(i.q>1){const {ph,pub,pos,...o}=i,n={...o,k:i.k.split('#p')[0]+'#p'+Date.now().toString(36)+(phLine.n=(phLine.n||0)+1),q:1,u:Date.now()};i.q--;i.u=Date.now();inv.splice(inv.indexOf(i),0,n);done.add(n.k);return n}
  if(done.has(k))return null;done.add(k);return i}
/* Carte introuvable par ses bords (pochette, fond clair, table encombrée, main…) : on cherche directement son ILLUSTRATION dans la photo.
   La photo est réduite à plusieurs tailles et penchée de quelques degrés ; à chaque endroit, l'empreinte est comparée aux cartes du stock (ou à la seule carte demandée),
   puis les meilleurs endroits sont vérifiés et calés coin par coin sur l'image officielle. */
const PHD=new Map();
async function phDescs(U){const X={},out=[];for(const lg of new Set(U.map(i=>i.lang))){const x=X[lg]=await loadVis(lg).catch(()=>null);if(x&&!x.at)x.at=new Map(x.ids.map((id,n)=>[id,n]))}
  await Promise.all(U.map(async i=>{const x=X[i.lang],n=IMGX[i.lang+':'+i.id]?null:x?.at?.get(i.id);if(n!=null){out.push({i,d:x.b.subarray(n*VIS_N,(n+1)*VIS_N)});return}
    const g=i.lang+'|'+i.id;if(!PHD.has(g)){let d=null;for(const u of photos({id:i.id,no:i.no,sid:i.sid,image:i.img,lang:i.lang})){try{const im=await loadImgCors(u);d=visDesc(im,0,0,im.naturalWidth,im.naturalHeight);break}catch(e){}}if(!d)return;PHD.set(g,d)}
    const d=PHD.get(g);if(d)out.push({i,d})}));return out}
const PHH=new Map();
async function phHalf(i){const k=i.lang+'|'+i.id;if(PHH.has(k))return PHH.get(k);const B=await stkGrad(i),w=FW>>1,h=FH>>1;let o=null;
  if(B){o=new Float32Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const j=2*y*FW+2*x;o[y*w+x]=(B[j]+B[j+1]+B[j+FW]+B[j+FW+1])/4}}if(o)PHH.set(k,o);return o}
let phHB=null,phHM=null;
function phHalfSim(g,W,H,p,f,B){if(!phHB){phHB=new Float32Array((FW>>1)*(FH>>1));phHM=new Float32Array((FW>>1)*(FH>>1))}const w=FW>>1,h=FH>>1,ca=Math.cos(p.a)*p.cw*f/w,sa=Math.sin(p.a)*p.cw*f/w,cb=Math.cos(p.a)*p.ch*f/h,sb=Math.sin(p.a)*p.ch*f/h,q=phHB,m=phHM;
  for(let y=0;y<h;y++){const v=y+.5-h/2;for(let x=0;x<w;x++){const u=x+.5-w/2,X=p.cx+u*ca-v*sb-.5,Y=p.cy+u*sa+v*cb-.5;if(X<0||Y<0||X>=W-1||Y>=H-1){q[y*w+x]=128;continue}const x0=X|0,y0=Y|0,a=X-x0,b=Y-y0,o=y0*W+x0;q[y*w+x]=(g[o]*(1-a)+g[o+1]*a)*(1-b)+(g[o+W]*(1-a)+g[o+W+1]*a)*b}}
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=y*w+x,gx=q[i+1]-q[i-1],gy=q[i+w]-q[i-w];m[i]=Math.sqrt(Math.sqrt(gx*gx+gy*gy))}
  const z=(y0,y1,x0,x1)=>{let best=-1;for(let dy=-2;dy<=2;dy+=2)for(let dx=-2;dx<=2;dx+=2){let sa=0,sb=0,aa=0,bb=0,ab=0,n=0;for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const A=m[y*w+x],C=B[(y+dy)*w+x+dx];sa+=A;sb+=C;aa+=A*A;bb+=C*C;ab+=A*C;n++}const v=(ab-sa*sb/n)/(Math.sqrt((aa-sa*sa/n)*(bb-sb*sb/n))||1);if(v>best)best=v}return best};
  return .6*z(9,45,5,58)+.4*z(47,82,5,58)}
async function phLocate(cv,only,pr){ // pr : place habituelle de la carte dans cette série de photos (même support) → recherche limitée à cet endroit
  const S=only?[only]:phCards(),U=[...new Map(S.map(i=>[i.lang+'|'+i.id,i])).values()],D=await phDescs(U);if(!D.length)return null;
  const N=D.length,T=new Float32Array(N*35),DC=new Float32Array(6*16);
  // recherche rapide : 16×16 points et les 35 formes les plus larges (mêmes empreintes que l'index, 4 fois moins de calcul)
  for(let u=0;u<6;u++)for(let n=0;n<16;n++)DC[u*16+n]=Math.cos(Math.PI*(n+.5)*u/16);
  D.forEach((c,n)=>{let q=0,k=0;for(let v=0;v<6;v++)for(let u=v?0:1;u<6;u++){const t=c.d[v*8+u-1];T[n*35+k++]=t;q+=t*t}q=Math.sqrt(q)||1;for(let j=0;j<35;j++)T[n*35+j]/=q});
  const sw=cv.width,sh=cv.height,sm=phShrink(cv,Math.round(sh*Math.min(1,640/Math.max(sw,sh)))),z=sm.width/sw,W=sm.width,H=sm.height,c=document.createElement('canvas'),x=c.getContext('2d',{willReadFrequently:true}),S1=new Float64Array(N),S2=new Float64Array(N),B1=new Float32Array(N).fill(-1),P1=[],P2=[],P3=[];let nw=0;
  const run=async(angs,scs)=>{for(const deg of angs){const a=deg*Math.PI/180,ca=Math.cos(a),sa=Math.sin(a),RWd=Math.abs(W*ca)+Math.abs(H*sa),RHt=Math.abs(W*sa)+Math.abs(H*ca);
    await new Promise(r=>setTimeout(r,0));
    for(const f of scs){const ch=Math.min(H,W/.716)*f,cw=ch*.716,fx=16/(cw*.84),fy=16/(ch*.42),w=Math.ceil(RWd*fx),h=Math.ceil(RHt*fy);if(w<17||h<17)continue;
      c.width=w;c.height=h;x.imageSmoothingQuality='high';x.setTransform(fx,0,0,fy,0,0);x.translate(RWd/2,RHt/2);x.rotate(-a);x.drawImage(sm,-W/2,-H/2);x.setTransform(1,0,0,1,0,0);
      const d=x.getImageData(0,0,w,h).data,g=new Float32Array(w*h);for(let i=0;i<w*h;i++)g[i]=d[i*4]*.299+d[i*4+1]*.587+d[i*4+2]*.114;
      const nx=w-16,ro=new Float32Array(6*(nx+1)*h);
      for(let y=0;y<h;y++)for(let px=0;px<=nx;px++){const o=y*w+px,q=(y*(nx+1)+px)*6;for(let u=0;u<6;u++){let v=0;const b=u*16;for(let n=0;n<16;n++)v+=g[o+n]*DC[b+n];ro[q+u]=v}}
      const e=new Float32Array(35),st=(nx+1)*6;
      for(let y=0;y+16<=h;y++)for(let px=0;px<=nx;px++){
        // la carte entière (pas seulement l'illustration) doit tenir dans la photo, à un petit débord près
        const X0=px/fx-cw*.08,Y0=y/fy-ch*.1;const mx=X0+cw/2-RWd/2,my=Y0+ch/2-RHt/2,cx=mx*ca-my*sa+W/2,cy=mx*sa+my*ca+H/2;if(cx-cw/2<-cw*.09||cx+cw/2>W+cw*.09||cy-ch/2<-ch*.09||cy+ch/2>H+ch*.09)continue;if(pr&&(Math.abs(cx/W-pr.x)>.09||Math.abs(cy/H-pr.y)>.09))continue;
        let k=0,q=0;for(let v=0;v<6;v++){const b=v*16;for(let u=v?0:1;u<6;u++){let t=0,o=y*st+px*6+u;for(let n=0;n<16;n++,o+=st)t+=ro[o]*DC[b+n];e[k++]=t;q+=t*t}}
        q=Math.sqrt(q);if(q<50)continue;nw++;
        // meilleur endroit de CHAQUE carte : une carte au dessin flou ressemble un peu à tout et prendrait toutes les places
        for(let n=0;n<N;n++){let t=0;const o=n*35;for(let j=0;j<35;j++)t+=e[j]*T[o+j];t/=q;S1[n]+=t;S2[n]+=t*t;if(t>B1[n]){if(!P1[n]||Math.abs(P1[n].cx-cx)>cw*.1||Math.abs(P1[n].cy-cy)>ch*.1||Math.abs(P1[n].ch/ch-1)>.12){P3[n]=P2[n];P2[n]=P1[n]}B1[n]=t;P1[n]={n,cx,cy,cw,ch,a}}}}}}};
  const SC=[];for(let f=1;f>.3;f/=1.1)SC.push(f);
  if(pr){const f=pr.h*H/Math.min(H,W/.716);await run([pr.a,pr.a-3,pr.a+3],[f*1.12,f*1.06,f,f*.94,f*.88].filter(v=>v<=1.02))}else await run([0,-6,6,-12,12],SC);
  // note d'une carte = de combien son meilleur endroit dépasse sa ressemblance habituelle avec le reste de la photo
  const zs=()=>D.map((_,n)=>{const m=S1[n]/nw,v=Math.sqrt(Math.max(1e-6,S2[n]/nw-m*m));return {n,z:(B1[n]-m)/v+4*B1[n]}}).filter(t=>P1[t.n]).sort((a,b)=>b.z-a.z);
  if(!pr&&(!nw||!(Math.max(...B1)>=.7)))await run([90,-90,180],SC);if(!nw)return null;
  // 2e tri : contours comparés en petit (63×88) pour chaque carte, à ses meilleurs endroits et à 3 tailles proches
  const gs=(()=>{const d=sm.getContext('2d',{willReadFrequently:true}).getImageData(0,0,W,H).data,g=new Float32Array(W*H);for(let i=0;i<W*H;i++)g[i]=d[i*4]*.299+d[i*4+1]*.587+d[i*4+2]*.114;return g})();
  const cand=zs().slice(0,500);for(let i=0;i<cand.length;i+=24)await Promise.all(cand.slice(i,i+24).map(async t=>{t.h=await phHalf(D[t.n].i)}));
  let pick=[];for(let i=0;i<cand.length;i++){const t=cand[i];if(!t.h)continue;let bs=-1,bp=null;for(const p of [P1[t.n],P2[t.n],P3[t.n]])if(p)for(const f of [.94,1,1.065]){const v=phHalfSim(gs,W,H,p,f,t.h);if(v>bs){bs=v;bp={...p,cw:p.cw*f,ch:p.ch*f}}}
    if(bp){bp.s=bs;pick.push(bp)}if(i%60===59)await new Promise(r=>setTimeout(r,0))}
  pick=pick.sort((a,b)=>b.s-a.s).slice(0,14);
  const full=cv.getContext('2d',{willReadFrequently:true}).getImageData(0,0,sw,sh).data,C=[];
  for(const t of pick){const i=D[t.n].i,B=await stkGrad(i);if(!B)continue;const ca=Math.cos(t.a),sa=Math.sin(t.a),k=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>{const u=a*t.cw/2,v=b*t.ch/2;return [(t.cx+u*ca-v*sa)/z,(t.cy+u*sa+v*ca)/z]});
    const tmp=document.createElement('canvas');tmp.width=FW*2;tmp.height=FH*2;tmp.getContext('2d').putImageData(warp(full,sw,sh,homog([[0,0],[FW*2,0],[FW*2,FH*2],[0,FH*2]],k),FW*2,FH*2),0,0);C.push({i,B,k,f:fineOf(gradMap(tmp),B)});if(C.length%6===0)await new Promise(r=>setTimeout(r,0))}
  C.sort((a,b)=>b.f-a.f);let R=null;
  for(const t of C.slice(0,8)){if(R?.f>=.45&&t.f<C[0].f-.05)break;const a=alignFast(full,sw,sh,t.k,t.B);await new Promise(r=>setTimeout(r,0));if(a&&(!R||a.f>R.f))R={i:t.i,k:a.k,f:a.f,B:t.B};if(R?.f>=.6)break}
  // coins encore un peu à côté : calage fin
  if(R&&R.f>=.4&&R.f<.88){const a=await alignQuad(cv,R.k,null,full,R.B);if(a&&a.f>R.f){R.k=a.k;R.f=a.f}}
  return R}
// Coins sûrs = calés sur l'image officielle. Sinon on garde la photo seule (sans zoom sur les coins) : jamais de coins à placer à la main.
async function phFix(cv,q,only){const L=await phLocate(cv,only);if(!L)return null;if(L.f>=.45&&L.f>(q.f1||0)-.02){q.k=L.k;q.conf=.9;q.f1=L.f}return L}
// carte choisie ou confirmée à la main : ses coins sont cherchés tout seuls, en arrière-plan
function phCoins(q){const P=PHI,it=inv.find(x=>x.k===q.key);if(!it||it.gr)return;
  const me=q.loc=(async()=>{try{const cv=await phCv(q.f);let L=await phLocate(cv,it);if(!L||L.f<.45){const pr=phPrior(P),L2=pr&&await phLocate(cv,it,pr);if(L2&&(!L||L2.f>L.f))L=L2}cv.width=0;if(q.loc===me){if(L&&L.f>=.45){q.k=L.k;q.conf=.9;q.f1=L.f}else q.nk=1}}catch(e){console.warn(e)}if(q.loc===me){q.loc=null;if(PHI===P&&!$('#phPg')&&!P.busy)phReview()}})()}
// place, taille et inclinaison d'un contour, en proportion de la photo
const phPose=(k,W,H)=>({x:k.reduce((s,p)=>s+p[0],0)/4/W,y:k.reduce((s,p)=>s+p[1],0)/4/H,h:(Math.hypot(k[3][0]-k[0][0],k[3][1]-k[0][1])+Math.hypot(k[2][0]-k[1][0],k[2][1]-k[1][1]))/2/H,a:Math.atan2(k[1][1]-k[0][1]+k[2][1]-k[3][1],k[1][0]-k[0][0]+k[2][0]-k[3][0])*180/Math.PI});
function phPrior(P){const L=P.q.filter(q=>q.sure&&q.k&&(q.f1||0)>=.55&&q.dim).slice(-15).map(q=>phPose(q.k,q.dim[0],q.dim[1]));if(L.length<2)return null;
  const m=k=>L.map(o=>o[k]).sort((a,b)=>a-b)[L.length>>1];return {x:m('x'),y:m('y'),h:m('h'),a:m('a')}}
const phWarp=(cv,k)=>{const c=document.createElement('canvas');c.width=RW;c.height=RH;c.getContext('2d').putImageData(rectifyAt(cv,k).img,0,0);return c};
/* Normale ou reverse : même dessin, mais le motif brillant couvre le texte. On mesure les contours en trop autour de l'illustration. */
async function phRev(c,i){const B=await stkGrad(i);if(!B)return null;const A=gradMap(c),e=(M,y0,y1)=>{let s=0,n=0;for(let y=Math.round(FH*y0);y<FH*y1;y++)for(let x=Math.round(FW*.1);x<FW*.9;x++){s+=M[y*FW+x];n++}return s/n};
  const art=e(A,.16,.48)/e(B,.16,.48),c1=zncc(A,B,.55,.86,.07,.93),c0=zncc(A,B,.14,.5,.08,.92);return {x:e(A,.55,.86)/e(B,.55,.86)/(art||1),d:c0-c1}}
/* Même dessin en plusieurs versions dans le stock (français / japonais, réimpression) : on compare le TEXTE, en plus grand, zone par zone. */
const TXW=252,TXH=352,PHX=new Map();
function txMap(src){const sw=src.naturalWidth||src.width,sh=src.naturalHeight||src.height,c=document.createElement('canvas');c.width=TXW;c.height=TXH;const x=c.getContext('2d',{willReadFrequently:true});x.imageSmoothingQuality='high';x.drawImage(src,0,0,sw,sh,0,0,TXW,TXH);
  const d=x.getImageData(0,0,TXW,TXH).data,n=TXW*TXH,g=new Float32Array(n),m=new Float32Array(n);for(let i=0;i<n;i++)g[i]=d[i*4]*.299+d[i*4+1]*.587+d[i*4+2]*.114;
  for(let y=1;y<TXH-1;y++)for(let xx=1;xx<TXW-1;xx++){const i=y*TXW+xx,a=g[i+1]-g[i-1],b=g[i+TXW]-g[i-TXW];m[i]=Math.sqrt(Math.sqrt(a*a+b*b))}c.width=0;return m}
async function txRef(i){const k=i.lang+'|'+i.id;if(PHX.has(k))return PHX.get(k);let o=null;for(const u of photos({id:i.id,no:i.no,sid:i.sid,image:i.img,lang:i.lang})){try{o=txMap(await loadImgCors(u));break}catch(e){}}if(PHX.size>60)PHX.clear();PHX.set(k,o);return o}
function txZ(a,b,y0,y1,x0,x1){let best=-1;const Y0=Math.round(TXH*y0),Y1=Math.round(TXH*y1),X0=Math.round(TXW*x0),X1=Math.round(TXW*x1);
  for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){let sa=0,sb=0,aa=0,bb=0,ab=0,n=0;for(let y=Y0;y<Y1;y++)for(let x=X0;x<X1;x++){const p=a[y*TXW+x],q=b[(y+dy)*TXW+x+dx]||0;sa+=p;sb+=q;aa+=p*p;bb+=q*q;ab+=p*q;n++}const v=(ab-sa*sb/n)/(Math.sqrt((aa-sa*sa/n)*(bb-sb*sb/n))||1);if(v>best)best=v}return best}
const txSim=(a,b)=>(1.5*txZ(a,b,.045,.105,.24,.72)+txZ(a,b,.52,.62,.08,.92)+txZ(a,b,.62,.72,.08,.92)+txZ(a,b,.72,.84,.08,.92))/4.5;
const artSim=(a,b)=>{const w=FW>>1;let best=-1;for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){let sa=0,sb=0,aa=0,bb=0,ab=0,n=0;for(let y=14;y<42;y++)for(let x=7;x<56;x++){const p=a[y*w+x],q=b[(y+dy)*w+x+dx];sa+=p;sb+=q;aa+=p*p;bb+=q*q;ab+=p*q;n++}const v=(ab-sa*sb/n)/(Math.sqrt((aa-sa*sa/n)*(bb-sb*sb/n))||1);if(v>best)best=v}return best};
// même illustration dans l'autre langue (même absente du stock) : sert à voir si la photo est japonaise ou française
const PHO=new Map();
async function phAlt(i){const key=i.lang+'|'+i.id;if(PHO.has(key))return PHO.get(key);const lg=i.lang==='ja'?'fr':'ja',D=(await phDescs([i]))[0],X=await loadVis(lg).catch(()=>null),A=await phHalf(i),out=[];
  if(D&&X&&A){const top=[],d=D.d;for(let n=0;n<X.ids.length;n++){const v=visSim(d,0,X.b,n*VIS_N);if(top.length<6||v>top[5][0]){top.push([v,X.ids[n]]);top.sort((a,b)=>b[0]-a[0]);top.length=Math.min(6,top.length)}}
    for(const [,id] of top){const c=id.lastIndexOf('-'),x={id,no:id.slice(c+1),sid:id.slice(0,c),lang:lg,alt:1},B=await phHalf(x);if(B&&artSim(A,B)>=.6){out.push(x);if(out.length===2)break}}}
  PHO.set(key,out);return out}
async function phTwin(cv,k,i){const A=await phHalf(i);if(!A)return null;const U=[...new Map(phCards().map(x=>[x.lang+'|'+x.id,x])).values()].filter(x=>!(x.id===i.id&&x.lang===i.lang)),T=[];
  for(const x of U){const B=PHH.get(x.lang+'|'+x.id)||await phHalf(x);if(B&&artSim(A,B)>=.6)T.push(x)}
  const c=phWarp(cv,k),m=txMap(c);c.width=0;const L=[];for(const x of [i,...T,...(await phAlt(i)).filter(a=>!T.some(t=>t.id===a.id&&t.lang===a.lang))]){const B=await txRef(x);if(B)L.push({i:x,s:txSim(m,B)})}L.sort((a,b)=>b.s-a.s);
  return L[0]?{i:L[0].i,s:L[0].s,gap:L[0].s-(L[1]?.s??-1),L}:null}
/* Réimpression à l'identique (même carte dans deux séries) : seuls le code de série et le numéro, en bas à gauche, changent. On agrandit cette bande et on la compare. */
const NBW=300,NBH=106,NBZ=[.03,.886,.42,.0996],PHN=new Map();
function nbMap(src,sx,sy){const sw=src.naturalWidth||src.width,sh=src.naturalHeight||src.height,c=document.createElement('canvas');c.width=NBW;c.height=NBH;const x=c.getContext('2d',{willReadFrequently:true});x.imageSmoothingQuality='high';
  x.drawImage(src,sw*NBZ[0],sh*NBZ[1],sw*NBZ[2],sh*NBZ[3],0,0,NBW,NBH);const d=x.getImageData(0,0,NBW,NBH).data,n=NBW*NBH,g=new Float32Array(n);for(let i=0;i<n;i++)g[i]=d[i*4]*.299+d[i*4+1]*.587+d[i*4+2]*.114;
  const m=new Float32Array(n);for(let y=2;y<NBH-2;y++)for(let xx=2;xx<NBW-2;xx++){const i=y*NBW+xx,a=g[i+2]-g[i-2],b=g[i+2*NBW]-g[i-2*NBW];m[i]=Math.sqrt(Math.sqrt(a*a+b*b))}c.width=0;return m}
async function nbRef(i){const k=i.lang+'|'+i.id;if(PHN.has(k))return PHN.get(k);let o=null;const U=photos({id:i.id,no:i.no,sid:i.sid,image:i.img,lang:i.lang});for(const u of [...U.filter(u=>/\/low\.webp$/.test(u)).map(u=>u.replace('/low.','/high.')),...U]){try{const im=await loadImgCors(u);if(im.naturalWidth<360)continue;o=nbMap(im);break}catch(e){}}PHN.set(k,o);return o}
// on ne note que les endroits où les deux références DIFFÈRENT : le reste (illustrateur, cadre) est commun et noierait l'écart
function nbVote(m,A,B){const D=new Float32Array(NBW*NBH);let mx=0;for(let y=1;y<NBH-1;y++)for(let x=1;x<NBW-1;x++){let v=0;for(let j=-1;j<2;j++)for(let i=-1;i<2;i++){const o=(y+j)*NBW+x+i;v+=Math.abs(A[o]-B[o])}D[y*NBW+x]=v;if(v>mx)mx=v}
  const z=(R,dx,dy,P)=>{let sa=0,sb=0,aa=0,bb=0,ab=0,c=0;for(const o of P){const p=m[o+dy*NBW+dx],q=R[o];sa+=p;sb+=q;aa+=p*p;bb+=q*q;ab+=p*q;c++}return (ab-sa*sb/c)/(Math.sqrt((aa-sa*sa/c)*(bb-sb*sb/c))||1)};
  const all=[],dif=[];for(let y=20;y<NBH-20;y++)for(let x=16;x<NBW-16;x++){const o=y*NBW+x;all.push(o);if(D[o]>mx*.3)dif.push(o)}if(dif.length<60)return null;
  let b=[-1,0,0];for(let dy=-19;dy<=19;dy++)for(let dx=-15;dx<=15;dx++){const v=z(A,dx,dy,all)+z(B,dx,dy,all);if(v>b[0])b=[v,dx,dy]}
  return [A,B].map(R=>{let t=-1;for(let dy=-3;dy<=3;dy++)for(let dx=-4;dx<=4;dx++){const X=b[1]+dx,Y=b[2]+dy;if(Math.abs(X)>15||Math.abs(Y)>19)continue;t=Math.max(t,z(R,X,Y,dif))}return t})}
async function phNum(cv,k,a,b){const [A,B]=[await nbRef(a),await nbRef(b)];if(!A||!B)return null;const c=phWarp(cv,k),m=nbMap(c);c.width=0;return nbVote(m,A,B)}
const isRev=i=>/reverse/i.test(i.lab||'');
async function phVer(q,cv){let it=inv.find(x=>x.k===q.key);if(!it||!q.k)return;
  const tw=await phTwin(cv,q.k,it);if(tw){q.tw=tw.L.map(x=>[x.i.k||x.i.id,+x.s.toFixed(3)]);
    // la photo ressemble davantage à la version de l'autre langue, qui n'est pas dans le stock
    const me=tw.L.filter(x=>!x.i.alt),al=tw.L.find(x=>x.i.alt);if(!me[0])return;
    if(al&&al.s>=.57&&al.s-me[0].s>=.15){q.sure=false;q.ver=2;return}tw.i=me[0].i;tw.gap=me[0].s-(me[1]?.s??-1);
    if(tw.i.id!==it.id||tw.i.lang!==it.lang){q.key=null;q.key=phBest(tw.i,PHI.q).k;it=tw.i}if(tw.gap<.06&&me[1]&&me[1].i.lang===me[0].i.lang){const v=await phNum(cv,q.k,me[0].i,me[1].i);q.nb=v&&[me[0].i.id,me[1].i.id,...v];
      if(v&&Math.max(...v)>=.35&&Math.abs(v[0]-v[1])>=.06){const w=v[0]>v[1]?me[0].i:me[1].i;tw.gap=1;if(w.id!==it.id||w.lang!==it.lang){q.key=null;q.key=phBest(w,PHI.q).k;it=w}}}
    if(tw.gap<.04){q.sure=false;q.ver=1}}
  const L=phCards().filter(x=>x.id===it.id&&x.lang===it.lang);if(!L.some(isRev)||L.every(isRev))return;
  const c=phWarp(cv,q.k),v=await phRev(c,it);c.width=0;if(!v)return;q.rv=v;const sc=(v.x-1.1)/.15+(v.d-.18)/.08,rev=sc>0,near=Math.abs(sc)<1,M=L.filter(x=>isRev(x)===rev),u=k=>PHI.q.filter(z=>z!==q&&z.key===k).length;
  const b=M.find(x=>!hasPh(x)&&u(x.k)<x.q)||M.find(x=>u(x.k)<x.q)||M[0];if(b)q.key=b.k;if(near){q.sure=false;q.ver=1}}
async function phImport(files){
  files=[...files].filter(f=>/^image\//.test(f.type)||/\.(jpe?g|png|webp|heic|heif)$/i.test(f.name||''));if(!files.length)return;
  const P=PHI=PHI||{q:[]};if(P.fixed)files=files.slice(0,1);P.q=files.map((f,sel)=>({f,sel,st:'wait'}));P.busy=true;
  if(!P.fixed){gSheet(`<h2>🖼️ Mes photos</h2><div class="spin"></div><div class="small">Lecture de ${files.length} photo${files.length>1?'s':''}…</div>`);for(let n=0;n<P.q.length;n+=8)await Promise.all(P.q.slice(n,n+8).map(async q=>{q.d=await phDate(q.f);q.sig=(q.f.name||'')+'|'+q.f.size+'|'+q.d}));if(PHI!==P)return;P.dated=P.q.length>1&&P.q.every(q=>q.d)&&P.q.some((q,n)=>n&&q.d<P.q[n-1].d);P.ord=P.dated?'date':'sel';phSort(P);P.pile=posMax()?'suite':'new';
    // mêmes photos que la dernière fois (import coupé ou refait) : on reprend la même pile
    const old=new Set(STK().map(i=>i.psig).filter(Boolean));if(old.size&&new Set(P.q.map(q=>q.sig).filter(x=>old.has(x))).size>=old.size*.8)P.pile='new'}
  const memo=ls.get('phMemo2',{}),t0=Date.now();let calc=0,wl=null;try{wl=await navigator.wakeLock?.request('screen')}catch(e){}
  const vis=()=>{if(document.visibilityState==='visible'&&P.busy)navigator.wakeLock?.request('screen').then(w=>{if(P.busy)wl=w;else w.release()}).catch(()=>{})};document.addEventListener('visibilitychange',vis);
  const end=()=>{document.removeEventListener('visibilitychange',vis);wl?.release().catch(()=>{});ls.set('phMemo2',Object.fromEntries(Object.entries(memo).slice(-700)))};P.t0=t0;
  phReview();
  for(const q of [...P.q]){if(PHI!==P){end();return}q.st='run';phReview();await new Promise(r=>setTimeout(r,30));
    try{const cv=await phCv(q.f);q.th=phShrink(cv,260).toDataURL('image/jpeg',.7);
      q.dim=[cv.width,cv.height];
      // photo déjà analysée : résultat repris tout de suite
      const m=!P.fixed&&memo[q.sig],mi=m&&(phCards().find(x=>x.id===m.id&&x.lang===m.lang&&(x.lab||'')===(m.lab||''))||phCards().find(x=>x.id===m.id&&x.lang===m.lang));
      if(mi){q.key=phBest(mi,Object.assign([...P.q],{keep:1})).k;q.sure=true;q.k=m.k;q.conf=m.k?.9:0;q.f1=m.f1;q.st='ok';q.done=1;cv.width=0;continue}
      calc++;
      // même support pour toute la série : on regarde d'abord là où étaient les cartes précédentes
      const pr=!P.fixed&&phPrior(P);if(pr){const L=await phLocate(cv,null,pr);if(L&&L.f>=.55){const c3=phWarp(cv,L.k),ot=L.f<.75&&await phOther(c3,L.i,L.f);c3.width=0;
        if(!ot){q.key=phBest(L.i,P.q).k;q.k=L.k;q.conf=.9;q.f1=L.f;q.sure=true;await phVer(q,cv);if(q.sure){const z=inv.find(x=>x.k===q.key);memo[q.sig]={id:z.id,lang:z.lang,lab:z.lab||'',k:q.k.map(p=>p.map(v=>Math.round(v*10)/10)),f1:q.f1}}if(calc%10===0)ls.set('phMemo2',memo);cv.width=0;q.st='ok';q.done=1;continue}}}
      let R=rectifyFile(cv),c2=null;
      if(!R.err){q.k=R.corners;q.conf=R.conf;c2=document.createElement('canvas');c2.width=RW;c2.height=RH;c2.getContext('2d').putImageData(R.img,0,0)}
      if(P.fixed){q.key=P.fixed;q.sure=true}
      else{let M=c2&&await phMatch(c2);
        if(!M||M.f1<.35){const z=await phMatch(cv);if(z&&(!M||z.f1>M.f1)){M=z;if(z.f1>=.35){q.k=[[0,0],[cv.width,0],[cv.width,cv.height],[0,cv.height]];q.conf=.6;c2=cv}}} // photo déjà recadrée au bord de la carte
        if(M&&M.f1>=.25){const b=phBest(M.F[0].i,P.q);q.key=b.k;q.sure=M.f1>=.42&&M.gap>=.08;q.f1=M.f1;
          if(q.sure&&M.f1<.75&&await phOther(M.cv,M.F[0].i,M.f1))q.sure=false}
        if(!q.sure||q.conf<.8){const L=await phLocate(cv);
          // les deux méthodes désignent la même carte : c'est elle (les éditions identiques sont départagées juste après)
          if(L&&!q.sure&&q.k&&(q.f1||0)>=.6&&L.f>=.5&&(z=>z&&z.id===L.i.id&&z.lang===L.i.lang)(inv.find(x=>x.k===q.key)))q.sure=true;
          if(L&&L.f>=.45&&L.f>(q.f1||0)-.02){const c3=document.createElement('canvas');c3.width=RW;c3.height=RH;c3.getContext('2d').putImageData(rectifyAt(cv,L.k).img,0,0);
            const same=q.key&&(z=>z&&z.id===L.i.id&&z.lang===L.i.lang)(inv.find(x=>x.k===q.key));if(!same){q.key=null;q.key=phBest(L.i,P.q).k}
            q.k=L.k;q.conf=.9;q.f1=L.f;q.sure=L.f>=.75||!await phOther(c3,L.i,L.f);c2=c3}}}
      // contour vérifié sur l'image officielle : mal calé, il est ajusté coin par coin
      const it=q.key&&q.sure&&inv.find(x=>x.k===q.key),B=it&&q.k&&!it.gr&&await stkGrad(it);
      if(B){const f0=q.f1??fineOf(gradMap(c2),B);if(f0<.72){const a=await alignQuad(cv,q.k,null,null,B);if(a&&a.f>f0+.03){q.k=a.k;q.f1=a.f;if(a.f>=.5)q.conf=Math.max(q.conf,.85)}else q.f1=f0}else q.f1=f0;if(P.fixed&&q.f1<.35)q.conf=Math.min(q.conf,.7)}
      if(P.fixed&&it&&!it.gr&&(!q.k||q.conf<.8||(q.f1||0)<.45))await phFix(cv,q,it);
      if(q.conf<.8||(q.sure&&it&&!it.gr&&(q.f1||0)<.4)){q.k=null;q.conf=0} // contour douteux : photo seule plutôt que de faux coins
      if(!P.fixed&&q.sure&&q.k)await phVer(q,cv);
      const ki=q.sure&&inv.find(x=>x.k===q.key);if(ki&&!P.fixed){memo[q.sig]={id:ki.id,lang:ki.lang,lab:ki.lab||'',k:q.k?.map(p=>p.map(v=>Math.round(v*10)/10))||null,f1:q.f1};if(calc%10===0)ls.set('phMemo2',memo)}
      cv.width=0;if(c2)c2.width=0;q.st='ok'}
    catch(e){console.warn('photo illisible',e);q.st='ko'}
    q.done=1}
  // 2e chance pour les photos passées avant de connaître la place de la carte
  const p2=!P.fixed&&phPrior(P);if(p2)for(const q of P.q)if(PHI===P&&q.st==='ok'&&!q.sure&&!q.ver){try{const cv=await phCv(q.f),L=await phLocate(cv,null,p2);if(L&&L.f>=.45&&L.f>(q.f1||0)){const c3=phWarp(cv,L.k);
    if(L.f>=.75||!await phOther(c3,L.i,L.f)){q.key=null;q.key=phBest(L.i,P.q).k;q.k=L.k;q.conf=.9;q.f1=L.f;q.sure=true;await phVer(q,cv)}c3.width=0}cv.width=0}catch(e){console.warn(e)}phReview()}
  end();if(PHI!==P)return;P.busy=false;
  if(P.fixed&&P.q[0].st==='ok'){phStore();return}
  phReview()}
const phOk=q=>q.st==='ok'&&q.key&&q.sure; // un doute = rien d'enregistré sans confirmation
function phBusy(P){const N=P.q.length,dn=P.q.filter(q=>q.done).length,okN=P.q.filter(phOk).length,el=(Date.now()-P.t0)/1000,left=dn>2?el/dn*(N-dn):0,lt=left>90?`environ ${Math.round(left/60)} min`:left>5?`environ ${Math.round(left/5)*5} s`:'';
  if(!$('#phBz')){gSheet('<h2>🖼️ Mes photos</h2><div id="phBz"></div><button class="close" data-gclose="1">Arrêter</button>');$('#gIn').dataset.phi='1'}
  $('#phBz').innerHTML=`<div class="phPr"><b>${dn} sur ${N}</b><span>${lt?'encore '+lt:'je cherche tes cartes…'}</span></div><progress max="${N}" value="${dn}"></progress>
    <div class="phLast">${P.q.filter(q=>q.done&&q.th).slice(-4).map(q=>`<div class="${phOk(q)?'ok':''}"><img src="${q.th}" alt=""></div>`).join('')}</div>
    <div class="small">${okN} carte${okN>1?'s':''} reconnue${okN>1?'s':''}${dn-okN?` · ${dn-okN} à vérifier à la fin`:''}. ${N>15?'Garde l\'appli ouverte. Si elle se ferme, choisis les mêmes photos : elle reprend où elle en était.':''}</div>`}
function phReview(){const P=PHI;if(!P)return;if(P.busy&&!P.fixed){phBusy(P);return}const L=phCards().sort((a,b)=>(a.fr||a.n).localeCompare(b.fr||b.n,'fr')),n=P.q.filter(phOk).length,dn=P.q.filter(q=>q.done).length;
  const over=q=>{const i=inv.find(z=>z.k===q.key);return !!i&&P.q.filter(z=>z.key===q.key&&z.st==='ok').indexOf(q)>=i.q},p0=P.pile==='suite'?posMax():0,nm=i=>`${i.fr||i.n} · ${i.pr||i.no}${i.lab?' · '+i.lab:''}${i.et?' · '+i.et:''}${i.lang!=='fr'?' · '+(i.lang==='ja'?'JAP':'EN'):''}`,top=$('#gIn')?.dataset.phi?$('#gIn').scrollTop:0,big=P.q.length>20;let nw=0;
  const ro=P.q.map((q,x)=>{const i=q.key&&inv.find(z=>z.k===q.key),w=q.st==='wait'||q.st==='run'?'':q.st==='ko'?'Photo illisible (format non pris en charge) : ouvre l\'appli dans Safari ou exporte-la en JPEG':!i?'Carte non trouvée dans ton stock : choisis-la':q.ver===2&&!q.sure?'Cette photo semble être la version '+(i.lang==='ja'?'française':'japonaise')+', absente de ton stock':q.ver&&!q.sure?'Plusieurs versions se ressemblent : choisis la bonne dans la liste':!q.sure?'À vérifier : cette carte n\'est peut-être pas dans ton stock':over(q)?`Tu as ${i.q} exemplaire${i.q>1?'s':''} en stock, et une photo de plus`:'';
    if(w)nw++;const sel=!big||w||q.ed;return [w?0:1,`<div class="phR${w?' chk':q.st==='ok'?' ok':''}">${q.th?`<div class="phT"><img src="${q.th}" alt="Ta photo">${q.k?`<svg viewBox="0 0 ${q.dim[0]} ${q.dim[1]}" preserveAspectRatio="none"><polygon points="${q.k.map(p=>p.map(Math.round).join(',')).join(' ')}"/></svg>`:''}</div>`:`<div class="phT wt">${q.st==='run'?'<span class="spin sm"></span>':'…'}</div>`}
      ${i?imgTag({id:i.id,no:i.no,sid:i.sid,image:i.img,lang:i.lang}):'<div class="ph0">?</div>'}
      <div class="phM">${P.fixed?'':`<span class="posN">n° ${p0+x+1}</span>`}${q.st==='ok'?(P.fixed||(!sel&&i)?`<b>${esc(nm(i))}</b>`:`<select data-phsel="${x}" aria-label="Carte du stock"><option value="">— Choisir la carte —</option>${L.map(z=>`<option value="${esc(z.k)}" ${z.k===q.key?'selected':''}>${esc(nm(z))}</option>`).join('')}</select>`):''}
        ${w?`<i>${w}</i>`:q.st==='ok'?`<i class="g">✓ Carte reconnue${q.loc?' · je cale les coins…':q.k?' · coins prêts':i?.gr?' · photo seule':''}</i>${!q.loc&&!q.k&&i&&!i.gr?'<i>Coins non trouvés : touche « Coins » pour les placer, sinon l\'annonce n\'aura qu\'une photo</i>':''}`:''}
        <div class="phA">${q.st==='ok'&&i&&!q.sure?`<button class="y" data-phyes="${x}">✓ C'est elle</button>`:''}${q.st==='ok'&&i&&!P.fixed&&over(q)?`<button class="y" data-phplus="${esc(i.k)}">+1 en stock</button>`:''}${q.st==='ok'?`<button data-phcrop="${x}">✂️ Coins</button>`:''}${sel?'':`<button data-phed="${x}">Changer</button>`}${q.done?`<button data-phrm="${x}">Retirer</button>`:''}</div></div></div>`]}),A=ro.filter(z=>!z[0]).map(z=>z[1]),O=ro.filter(z=>z[0]).map(z=>z[1]);
  // beaucoup de photos : d'abord celles à vérifier (25 à la fois), les autres repliées
  const lst=big?`${A.length?`<h3 class="phH">À vérifier · ${A.length}</h3><div class="phL">${A.slice(0,25).join('')}</div>${A.length>25?`<div class="small">Les ${A.length-25} suivantes s'affichent au fur et à mesure.</div>`:''}`:''}${O.length?`<button class="sec" data-phall="1" style="width:100%">${P.all?'Masquer':'Voir'} les ${O.length} cartes reconnues</button>${P.all?`<div class="phL">${O.join('')}</div>`:''}`:''}`:`<div class="phL">${ro.map(z=>z[1]).join('')}</div>`;
  gSheet(`<h2>🖼️ Mes photos</h2><div class="small">${P.busy?`<b>Photo ${Math.min(dn+1,P.q.length)} sur ${P.q.length}</b> : je cherche la carte dans ton stock…`:P.fixed?'Vérifie que les 4 coins sont bien placés.':`<b>${n} photo${n>1?'s':''} prête${n>1?'s':''}</b> sur ${P.q.length}. Vérifie la carte proposée ; corrige-la dans la liste si besoin.`}</div>
  ${P.busy||P.fixed?'':`${P.dated?`<div class="phOpt"><span>Ordre</span><div class="chips seg"><button data-phord="date" class="${P.ord==='date'?'on':''}">Prise de vue</button><button data-phord="sel" class="${P.ord==='sel'?'on':''}">Mon choix</button></div></div>`:''}${posMax()?`<div class="phOpt"><span>Ta pile</span><div class="chips seg"><button data-phpile="suite" class="${P.pile==='suite'?'on':''}">À la suite</button><button data-phpile="new" class="${P.pile==='new'?'on':''}">Nouvelle pile</button></div></div>`:''}`}
  ${lst}
  ${P.busy?'':`<button class="addInv" id="phSave" ${n?'':'disabled'}>${n?`✓ Enregistrer ${n} photo${n>1?'s':''}`:'Rien à enregistrer'}</button>`}<button class="close" data-gclose="1">${P.busy?'Arrêter':'Fermer'}</button>`);
  const g=$('#gIn');g.dataset.phi='1';if(top)g.scrollTop=top}
async function phStore(){const P=PHI;if(!P)return;const Q=P.q.filter(phOk);if(!Q.length)return;const b=$('#phSave');if(b){b.disabled=true}
  await Promise.all(Q.map(q=>q.loc));if(PHI!==P)return;
  gSheet(`<h2>🖼️ Mes photos</h2><div class="spin"></div><div class="small" id="phPg">Préparation des coins…</div>`);let n=0,no=0,last=null;const done=new Set(),p0=P.pile==='suite'?posMax():0;
  if(!P.fixed&&P.pile==='new')for(const i of STK())if(i.pos){delete i.pos;i.u=Date.now()}
  for(const q of Q){const pg=$('#phPg');if(pg)pg.textContent=`Enregistrement : ${n+1} sur ${Q.length}. Garde l'appli ouverte.`;await new Promise(r=>setTimeout(r,20));
    try{const cv=await phCv(q.f),F=annWarp({src:cv,k:q.k||[[0,0],[cv.width,0],[cv.width,cv.height],[0,cv.height]]}),o=phShrink(cv,cv.height>cv.width?1800:1400);
      const i=P.fixed?inv.find(x=>x.k===q.key):phLine(q.key,done);if(!i){no++;continue}
      if(!P.fixed){i.pos=p0+P.q.indexOf(q)+1;if(q.sig)i.psig=q.sig}
      last=i.k;await phSave(i.k,F,null,q.k?null:{nc:1},{blob:await new Promise(r=>o.toBlob(r,'image/jpeg',.88)),W:o.width,H:o.height});cv.width=0;o.width=0;n++}
    catch(e){console.error(e);toast('Une photo n\'a pas pu être enregistrée')}}
  const back=P.back,one=Q.length===1&&last;PHI=null;toast(`✓ ${n} photo${n>1?'s':''} enregistrée${n>1?'s':''}, coins prêts${no?` · ${no} photo${no>1?'s':''} en trop ignorée${no>1?'s':''}`:''}`);if(tab==='inv')invList();
  const gk=[...done].length?[...done]:[last],go=inv.filter(i=>gk.includes(i.k)&&['oui','dix'].includes(gdEval(i)?.lv));
  if(back==='vt'&&ANNQ?.vt){if(go.length)toast(gdTxt(go));vtCard(ANNQ.keys[ANNQ.i]);return}
  if(back==='lots'){liSheet();return}
  if(one&&n){phOpen(one);return}if(go.some(i=>gdEval(i).lv==='oui')){gdSheet();return}if(go.length)toast(gdTxt(go));gClose()}
document.addEventListener('change',e=>{
  if(e.target.id==='phIn'){const fs=[...e.target.files];e.target.value='';if(fs.length){$('#invSheet').hidden=true;
    // gros envoi : sur le Mac (plus puissant, pas de mise en veille) ; l'iPhone garde les petits ajouts
    if(fs.length>20&&/iPhone/.test(navigator.userAgent)){PHBIG=fs;gSheet(`<h2>${fs.length} photos d'un coup</h2><div class="small" style="font-size:15px;line-height:1.5">Fais-le plutôt sur ton <b>Mac</b> : c'est plus rapide et l'appli ne risque pas de se fermer. Sur le Mac, ouvre <b>Ventes</b>, puis <b>Ajouter mes photos</b>, ou glisse les photos sur la page.<br><br>Sur l'iPhone, ajoute 20 photos à la fois au maximum.</div><button class="addInv" data-phbig="1">Ajouter les 20 premières</button><button class="close" data-gclose="1">Fermer</button>`);return}
    phImport(fs)}return}
  const s=e.target.closest('[data-phsel]');if(s&&PHI){const q=PHI.q[+s.dataset.phsel];q.key=s.value||null;q.sure=true;const P=PHI;if(q.key&&!P.busy){q.k=null;q.f1=0;q.nk=0;phCoins(q)}
    if(!P.busy)phReview()}});
document.addEventListener('click',async e=>{
  if(e.target.closest('[data-phbig]')){const f=PHBIG;PHBIG=null;if(f){PHI={q:[]};phImport(f.slice(0,20))}return}
  const g=e.target.closest('[data-phgal]');if(g){phPick(g.dataset.phgal||null,g.dataset.phback);return}
  if(!PHI)return;if(e.target.closest('#phSave')){phStore();return}
  if(e.target.closest('[data-phall]')){PHI.all=!PHI.all;phReview();return}
  const ed=e.target.closest('[data-phed]');if(ed){PHI.q[+ed.dataset.phed].ed=true;phReview();return}
  const od=e.target.closest('[data-phord]');if(od){PHI.ord=od.dataset.phord;phSort(PHI);phReview();return}
  const pl=e.target.closest('[data-phpile]');if(pl){PHI.pile=pl.dataset.phpile;phReview();return}
  const pp=e.target.closest('[data-phplus]');if(pp){const i=inv.find(x=>x.k===pp.dataset.phplus);if(i){i.q++;touch(i);phReview()}return}
  const r=e.target.closest('[data-phrm]');if(r){if(PHI.busy)return;PHI.q.splice(+r.dataset.phrm,1);if(PHI.q.length)phReview();else{PHI=null;gClose()}return}
  const y=e.target.closest('[data-phyes]');if(y){const q=PHI.q[+y.dataset.phyes];q.sure=true;if(!PHI.busy){if(!q.k)phCoins(q);phReview()}return}
  const c=e.target.closest('[data-phcrop]');if(c&&!PHI.busy){const q=PHI.q[+c.dataset.phcrop];const cv=await phCv(q.f),k=await cropUI(cv,q.k||null,'Photo',q.conf<.8);if(k&&PHI){q.loc=null;q.k=k;q.conf=.95;
    if(!q.key){const t=document.createElement('canvas');t.width=RW;t.height=RH;t.getContext('2d').putImageData(rectifyAt(cv,k).img,0,0);const M=await phMatch(t).catch(()=>null);if(M&&M.f1>=.25&&PHI){q.key=phBest(M.F[0].i,PHI.q).k;q.sure=M.f1>=.42&&M.gap>=.08}}
    if(PHI)phReview()}}});
// Mac : glisser ses photos (Photos, Finder) sur la page Stock
document.addEventListener('dragover',e=>{if(!CLIENT&&tab==='inv'&&[...(e.dataTransfer?.types||[])].includes('Files'))e.preventDefault()});
document.addEventListener('drop',e=>{if(CLIENT||tab!=='inv'||!e.dataTransfer?.files?.length)return;e.preventDefault();PHI={q:[]};phImport(e.dataTransfer.files)});
// Obligation : pas de mise en vente sans le recto et le verso
function phGate(i,go){if(!phReq()||!needPh(i))return true;
  gSheet(`<h2>📸 Photos obligatoires</h2><div class="small">Avant de mettre <b>${esc(i.fr||i.n)}</b> (${esc(i.pr||i.no)}) en vente, prends le recto et le verso : les photos Vinted et le dossier seront prêts tout seuls.</div>
    <button class="addInv" data-phshoot="${esc(i.k)}" data-phthen="${go?'vente':''}">📸 Prendre recto + verso</button><button class="close" data-gclose="1">Plus tard</button>`);return false}
// Séance photo : toutes les cartes sans photos, à la suite (recto, verso, carte suivante)
let PHS=null;
const phTodo=()=>STK().filter(needPh).sort((a,b)=>(VP(b)||0)-(VP(a)||0));
function phSeance(keys){PHS={keys:keys||phTodo().map(i=>i.k),i:0,n:0};if(!PHS.keys.length){PHS=null;toast('✓ Toutes tes cartes ont leurs photos');return}phNext()}
function phNext(){if(!PHS)return;const k=PHS.keys[PHS.i],i=inv.find(x=>x.k===k);
  if(!i){const n=PHS.n;PHS=null;gClose();toast(`✓ Séance terminée : ${n} carte${n>1?'s':''} photographiée${n>1?'s':''}`);if(tab==='inv')invList();return}
  camStart(null,{...phInfo(i),q:`${PHS.i+1}/${PHS.keys.length}`,seance:1})}
// Après le recto + verso d'une carte du stock : photos gardées, puis carte suivante (séance) ou photos d'annonce
async function phAfterShots(ann,f,b,cen){
  try{const F=annWarp(f),B=b?annWarp(b):null;await phSave(ann.k,F,B,cen);
    if(ann.then==='vente'){const i=inv.find(x=>x.k===ann.k);if(i&&stOf(i)!=='vente'){i.st='vente';i.lw=Date.now();touch(i)}}
    if(ann.seance&&PHS){PHS.n++;PHS.i++;toast(`✓ ${ann.n} : photos enregistrées`);setTimeout(phNext,500);return}
    ANN={info:ann,F,B,cen,low:Math.min(F.hs,B?.hs??1e9)<700};annDraw();if(tab==='inv')invList()}
  catch(e){console.error(e);toast('Photos non enregistrées : reprends-les')}}
/* --- Dossier photos : un dossier au nom de la carte avec les photos + le texte de l'annonce --- */
const fsName=s=>String(s||'').replace(/[\/\\:*?"<>|]+/g,'-').replace(/\s+/g,' ').trim().slice(0,80)||'Carte';
function crc32(u){let t=crc32.t;if(!t){t=crc32.t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}}let c=0xFFFFFFFF;for(let i=0;i<u.length;i++)c=t[(c^u[i])&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0}
async function zipFiles(files,dir){ // ZIP sans compression (les JPEG le sont déjà) ; Safari sur Mac le transforme tout seul en dossier
  const enc=new TextEncoder(),parts=[],cen=[];let off=0;
  for(const f of files){const data=new Uint8Array(await f.arrayBuffer()),name=enc.encode((dir?dir+'/':'')+f.name),crc=crc32(data);
    const h=new DataView(new ArrayBuffer(30));h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x0800,true);h.setUint16(12,0x21,true);h.setUint32(14,crc,true);h.setUint32(18,data.length,true);h.setUint32(22,data.length,true);h.setUint16(26,name.length,true);
    parts.push(h.buffer,name,data);
    const c=new DataView(new ArrayBuffer(46));c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x0800,true);c.setUint16(14,0x21,true);c.setUint32(16,crc,true);c.setUint32(20,data.length,true);c.setUint32(24,data.length,true);c.setUint16(28,name.length,true);c.setUint32(42,off,true);
    cen.push(c.buffer,name);off+=30+name.length+data.length}
  const cs=cen.reduce((a,b)=>a+b.byteLength,0),e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,cs,true);e.setUint32(16,off,true);
  return new Blob([...parts,...cen,e.buffer],{type:'application/zip'})}
const canDir=()=>!!window.showDirectoryPicker&&!/iPhone|iPad|Android/.test(navigator.userAgent);
async function phDirSave(name,files,pick){
  let dir=pick?null:await idbGetK('kv','phDir');
  if(dir){try{if((await dir.queryPermission({mode:'readwrite'}))!=='granted'&&(await dir.requestPermission({mode:'readwrite'}))!=='granted')dir=null}catch(e){dir=null}}
  if(!dir){dir=await showDirectoryPicker({id:'pokealex-vinted',mode:'readwrite',startIn:'desktop'});idbPutK('kv','phDir',dir)}
  const sub=await dir.getDirectoryHandle(name,{create:true});
  for(const f of files){const h=await sub.getFileHandle(f.name,{create:true}),w=await h.createWritable();await w.write(f);await w.close()}
  return dir.name}
function annTxt(info){const i=info.k&&inv.find(x=>x.k===info.k);if(!i||typeof adText!=='function')return null;try{const a=adText(i,'vinted');return new File([`${a.title}\n\n${a.body}\n`],'annonce.txt',{type:'text/plain'})}catch(e){return null}}
async function phFolder(pick){const A=ANN;if(!A?.files)return;
  const name=fsName(`${A.info.n||'Carte'} ${String(A.info.no||'').replace(/\//g,'-')}${A.info.sn?' ('+A.info.sn+')':''}`),txt=annTxt(A.info),files=[...A.files,...(txt?[txt]:[])];
  try{
    if(canDir()){const where=await phDirSave(name,files,pick);toast(`📁 Dossier « ${name} » créé dans « ${where} »`);return}
    if(navigator.canShare&&/iPhone|iPad|Android/.test(navigator.userAgent)&&navigator.canShare({files:A.files})){await navigator.share({files:A.files,title:name});toast('📸 Photos prêtes');return}
    const z=await zipFiles(files,name),u=URL.createObjectURL(z),a=document.createElement('a');a.href=u;a.download=name+'.zip';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),6e4);
    toast(`📁 Dossier « ${name} » dans Téléchargements`)}
  catch(e){if(e?.name!=='AbortError'){console.error(e);toast('Dossier non créé : réessaie')}}}
async function phFolderK(k){const i=inv.find(x=>x.k===k);if(!i)return;const r=await phGet(k);if(!r){toast('Pas encore de photos pour cette carte');return}
  ANN={info:phInfo(i),F:await phA(r.f),B:await phA(r.b),O:r.o?.blob||null,cen:r.cen};await annDraw();await phFolder()}
document.addEventListener('click',e=>{
  const s=e.target.closest('[data-phshoot]');if(s){const i=inv.find(x=>x.k===s.dataset.phshoot);if(!i)return;gClose();$('#invSheet').hidden=true;camStart(null,{...phInfo(i),then:s.dataset.phthen||''});return}
  const o=e.target.closest('[data-phopen]');if(o){$('#invSheet').hidden=true;phOpen(o.dataset.phopen);return}
  const d=e.target.closest('[data-phdir]');if(d){phFolderK(d.dataset.phdir);return}
  if(e.target.closest('[data-phseance]')){if(!$('#gSheet').hidden)gClose();phSeance();return}
  if(e.target.closest('#annDir')){phFolder();return}
  if(e.target.closest('#annDirPick')){phFolder(true);return}
});
// Glisser une photo vers le bureau (Chrome : le fichier garde son nom ; Safari : la photo est enregistrée)
document.addEventListener('dragstart',e=>{const a=e.target.closest?.('.annT');if(!a||!ANN?.files)return;const n=+a.dataset.n,f=ANN.files[n],u=ANN.urls?.[n];if(!f||!u)return;
  try{e.dataTransfer.setData('DownloadURL',`image/jpeg:${f.name}:${u}`);e.dataTransfer.setData('text/uri-list',u)}catch(_){}});
// Planche des coins d'une face : la carte au centre, ses 4 coins en médaillon (zoom ×2,5 environ, pas plus : on voit le coin ET le bord)
function annCorners(A,info,face,cen){const W=1080,H=1350,c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');annBg(x,W,H);
  x.textAlign='center';x.fillStyle='#fff';x.font=annFont(800,34);let t=info.n||'Carte Pokémon';while(x.measureText(t).width>W-120&&t.length>4)t=t.slice(0,-2)+'…';x.fillText(t,W/2,68);
  const ct=ANNOPT.cen&&cen&&cen.lr!=null&&!cen.ex?`centrage ${Math.max(cen.lr,100-cen.lr)}/${Math.min(cen.lr,100-cen.lr)}`:'';
  x.font=annFont(600,22);x.fillStyle='rgba(255,255,255,.62)';x.fillText([`Coins du ${face}`,info.no,info.et?'État '+info.et:'',ct].filter(Boolean).join(' · '),W/2,104);
  const z=272,pad=40,top=146,bot=H-70-z,cw=420,ch=cw*A.H/A.W,cx=(W-cw)/2,cy=top+z*.5+(bot+z*.5-top-z*.5-ch)/2;
  annCard(x,A,cx,cy,cw);
  const s=Math.round(A.W*.25),o=Math.round(s*.16),mx=A.c.width-s,my=A.c.height-s,cl=(v,m)=>Math.max(0,Math.min(m,v));
  const src=[[A.m-o,A.m-o],[A.m+A.W-s+o,A.m-o],[A.m+A.W-s+o,A.m+A.H-s+o],[A.m-o,A.m+A.H-s+o]].map(([a,b])=>[cl(a,mx),cl(b,my)]);
  const pos=[[pad,top],[W-pad-z,top],[W-pad-z,bot],[pad,bot]],cc=[[cx,cy],[cx+cw,cy],[cx+cw,cy+ch],[cx,cy+ch]],near=[[pad+z,top+z],[W-pad-z,top+z],[W-pad-z,bot],[pad+z,bot]];
  const lab=['Haut gauche','Haut droit','Bas droit','Bas gauche'];
  pos.forEach(([X,Y],i)=>{ // trait fin du médaillon vers le coin de la carte
    x.save();x.strokeStyle='rgba(255,255,255,.28)';x.lineWidth=2;x.setLineDash([6,6]);x.beginPath();x.moveTo(near[i][0],near[i][1]);x.lineTo(cc[i][0],cc[i][1]);x.stroke();x.restore();
    x.beginPath();x.arc(cc[i][0],cc[i][1],7,0,7);x.fillStyle='#f2c45a';x.fill();
    x.save();x.shadowColor='rgba(0,0,0,.5)';x.shadowBlur=24;x.shadowOffsetY=8;annRR(x,X,Y,z,z,26);x.fillStyle='#000';x.fill();x.restore();
    x.save();annRR(x,X,Y,z,z,26);x.clip();x.imageSmoothingQuality='high';x.drawImage(A.c,src[i][0],src[i][1],s,s,X,Y,z,z);x.restore();
    x.strokeStyle='rgba(255,255,255,.35)';x.lineWidth=3;annRR(x,X,Y,z,z,26);x.stroke();
    x.font=annFont(700,18);const tw=x.measureText(lab[i]).width+22,ly=i<2?Y+z+12:Y-40;x.fillStyle='rgba(255,255,255,.1)';annRR(x,X+(z-tw)/2,ly,tw,30,15);x.fill();x.fillStyle='rgba(255,255,255,.85)';x.textAlign='center';x.fillText(lab[i],X+z/2,ly+21)});
  return c}
/* --- viseur caméra --- */
function camUI(){
  if($('#cam'))return;
  document.body.insertAdjacentHTML('beforeend',`<div id="cam" hidden><video id="camV" playsinline muted autoplay></video><svg id="camMask"></svg>
  <svg id="camOv"><polygon id="camQuad" points=""/></svg><div class="cam-fr" id="camFr"><i></i><i></i><i></i><i></i><div class="cam-ghost" id="camGhost"></div></div>
  <div class="cam-top"><button class="cam-x" data-camx aria-label="Fermer">✕</button><div class="cam-st" id="camSt"></div>${CLIENT?'<div style="width:40px"></div>':'<button class="cam-x cam-slab" data-camslab aria-label="Carte gradée">💎</button>'}</div>
  <div class="cam-tip" id="camTip"></div>
  <div class="cam-q" id="camQ"><span data-q="card">Carte cadrée</span><span data-q="net">Net</span><span data-q="glare">Sans reflet</span></div>
  <div class="cam-ser" id="camSer" hidden></div>
  <div class="cam-help" id="camHelp" hidden><kbd>Espace</kbd> photo · <kbd>Échap</kbd> fermer</div>
  <div class="cam-bot"><button class="cam-b" data-camfile>🖼️ Galerie</button><button class="cam-shot" data-camshot aria-label="Prendre la photo"><i></i></button><button class="cam-b" data-camskip hidden>Passer le verso</button></div>
  <input type="file" id="camIn" accept="image/*" multiple hidden></div>`);
}
// voile sombre autour du cadre (SVG : fiable au-dessus de la vidéo sur iPhone)
function camMask(){const m=$('#camMask'),f=$('#camFr');if(!m||!f)return;const W=innerWidth,H=innerHeight,r=f.getBoundingClientRect(),k=14;
  m.setAttribute('viewBox',`0 0 ${W} ${H}`);m.innerHTML=`<path fill="rgba(5,8,20,.62)" fill-rule="evenodd" d="M0 0H${W}V${H}H0Z M${r.left+k} ${r.top}H${r.right-k}Q${r.right} ${r.top} ${r.right} ${r.top+k}V${r.bottom-k}Q${r.right} ${r.bottom} ${r.right-k} ${r.bottom}H${r.left+k}Q${r.left} ${r.bottom} ${r.left} ${r.bottom-k}V${r.top+k}Q${r.left} ${r.top} ${r.left+k} ${r.top}Z"/>`}
addEventListener('resize',()=>{if(CAM)camMask()});
const MAC=matchMedia('(pointer:fine)').matches&&!/iPhone|iPad|Android/.test(navigator.userAgent);
function camStepUI(){$('#cam').classList.toggle('slab',!!CAM.slab);$('[data-camslab]')?.classList.toggle('on',!!CAM.slab);if($('[data-camslab]'))$('[data-camslab]').hidden=!!(CAM.serie||CAM.ann);
  if(CAM.slab){$('#camSt').innerHTML='<b>💎 Carte gradée</b>';$('#camTip').textContent=CAM.msg||'Photographie le boîtier entier, étiquette bien lisible, sans reflet · ou 🖼️ Galerie';$('[data-camskip]').hidden=true;$('#camGhost').style.backgroundImage='';$('#camQuad')?.setAttribute('points','');if($('#camHelp'))$('#camHelp').hidden=!MAC;return}
  camMask();
  const v=CAM.step===1;$('#camSt').innerHTML=CAM.serie?'<b>Rachat en série</b>':`<b>${CAM.ann?'📸 '+(CAM.ann.q?CAM.ann.q+' · ':'')+esc(CAM.ann.n||'')+' '+esc(CAM.ann.no||'')+' · ':''}${v?'Verso':'Recto'}</b>`;
  if(CAM.ann&&!CAM.msg&&!v){$('#camTip').textContent=MAC?'Photo de la carte ici, ou 🖼️ Galerie pour une photo prise à l\'iPhone (zooms plus nets)':'Astuce : pour des zooms ultra nets, prends la photo avec l\'appareil photo de l\'iPhone puis 🖼️ Galerie';$('[data-camskip]').hidden=true;$('#camGhost').style.backgroundImage='';camMask();if($('#camHelp'))$('#camHelp').hidden=!MAC;return}
  $('#camTip').textContent=CAM.msg||(CAM.serie?'Pose les cartes du vendeur une par une dans le cadre : chaque carte reconnue va dans le panier':v?'Retourne la carte. Verso sur un fond CLAIR (feuille blanche) : le bord bleu foncé ne se voit pas sur une table sombre':MAC?'Tiens la carte face à la caméra du Mac, dans le cadre · ou 🖼️ Photo pour une photo de l\'iPhone':'Place la carte dans le cadre, à plat, sur un fond uni');
  if($('#camHelp'))$('#camHelp').hidden=!MAC||CAM.serie;
  $('[data-camskip]').hidden=!v;$('#camGhost').style.backgroundImage=v&&CAM.shots[0]?`url(${CAM.shots[0].th})`:'';
}
async function camStart(mode,ann){
  camUI();CAM={slab:mode==='slab',ann:ann||null,step:0,shots:[],ok:0,busy:false,t0:Date.now(),serie:mode==='serie'||mode==='col',col:mode==='col',added:[],empty:true};$('#camSer').hidden=true;$('#camSer').innerHTML='';if(CAM.serie)serieUI();$('#cam').hidden=false;document.body.classList.add('camOn');camStepUI();
  if(!navigator.mediaDevices?.getUserMedia){CAM.msg='Caméra indisponible ici : touche 🖼️ Galerie (photo ou capture d\'écran)';camStepUI();return}
  try{
    clearTimeout(camsT);const live=CAMS&&CAMS.getVideoTracks().some(t=>t.readyState==='live');
    const s=live?CAMS:await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}},audio:false});CAMS=s;
    if(!CAM){s.getTracks().forEach(t=>t.stop());return}
    CAM.stream=s;const v=$('#camV');v.srcObject=s;await v.play().catch(()=>{});CAM.timer=setInterval(camTick,250);
  }catch(e){if(!CAM)return; // caméra déjà refermée (ex. photo prise depuis la galerie) avant la réponse
    CAM.msg=MAC?'Caméra non autorisée : touche 🖼️ Galerie, ou autorise la caméra dans Safari › Réglages pour ce site web':'Accès caméra refusé : touche 🖼️ Galerie (ou autorise la caméra dans Réglages › Safari)';camStepUI()}
}
/* ---------- Rachat en série : on scanne les cartes du vendeur à la suite, elles vont dans le panier ---------- */
// Identification sans écran : numéro lu + contrôle par l'image (même méthode que le scan d'une carte)
async function identifyCard(bmp,msg){
  await loadDB();
  // 1) par l'image : instantané, sans lire le numéro
  let V=null,P=null;try{const cv=bmp instanceof HTMLCanvasElement?bmp:(()=>{const c=document.createElement('canvas');c.width=bmp.width;c.height=bmp.height;c.getContext('2d').drawImage(bmp,0,0);return c})();P=await visPick(cv,msg);V=P?.V||null}catch(e){console.warn(e)}
  if(P?.sure){const t=P.F[0];return {o:t.o,s:t.s,f:t.f,sure:true,rk:P.F.slice(0,4),how:'vis'}}
  if(P&&P.f1>=.3){ // l'image a trouvé, mais il reste un doute (réimpressions, ou deux cartes proches) : le numéro imprimé départage
    const C=(P.tw.length>1?P.tw:P.F.filter(a=>a.f>=P.f1-.12)).slice(0,6);
    msg&&msg('Lecture du numéro…');
    try{const w=await tessWorker(),all=new Set();
      for(const z of [[.885,.95,0,.42],[.93,.985,0,.5],[.87,.94,.5,1],[.85,.92,0,.5],[.84,.95],[.87,.99]]){const r=await w.recognize(scanCanvas(bmp,...z));for(const x of numCands(r.data.text||''))all.add(x);
        const ids=new Set([...all].flatMap(x=>{const q=parse(x);return q?find(q).map(o=>o.id):[]})),hit=C.filter(a=>ids.has(a.o.id));
        if(hit.length===1&&hit[0].f>=.35)return {o:hit[0].o,s:hit[0].s,f:hit[0].f,sure:true,rk:C,how:'vis+num'}}}catch(e){}
    return {o:C[0].o,s:C[0].s,f:C[0].f,sure:false,rk:C.slice(0,4)}}
  if(P)V=null; // aucune candidate ne ressemble vraiment à la photo : on passe par le numéro imprimé
  // 2) plusieurs fiches avec la même illustration, ou image pas assez nette : le numéro imprimé départage
  msg&&msg('Lecture du numéro…');
  const w=await tessWorker(),all=new Map();
  const Z=[[.885,.95,0,.42],[.93,.985,0,.5],[.85,.92,0,.5],[.87,.94,.5,1],[.8,.88,0,.5],[.84,.95],[.8,.92],[.87,.99],[.82,1,0,1,true],[.76,.88]];
  let ok=[];
  for(const z of Z){const r=await w.recognize(scanCanvas(bmp,...z));for(const x of numCands(r.data.text||''))all.set(x,(all.get(x)||0)+1);
    ok=[...all.keys()].filter(x=>{const q=parse(x);return q&&find(q).length});if(ok.length)break}
  if(!ok.length)ok=fuzzyNums([...all.keys()]);
  if(P?.A&&ok.length){const cs0=[...new Map(ok.flatMap(x=>find(parse(x))).map(o=>[o.id,o])).values()].slice(0,30);
    msg&&msg('Vérification de la carte…');
    const F=(await fineRank(P.A,cs0.map(o=>({o,s:null})))).sort((a,b)=>b.f-a.f),t=F[0],g=t?t.f-(F.find(a=>a.f<t.f-.015)?.f??0):0,tw=t?F.filter(a=>a.f>=t.f-.015):[];
    if(t&&t.f>=.35&&g>=.12&&tw.length===1)return {o:t.o,s:null,f:t.f,sure:true,rk:F.slice(0,4),how:'num+vis'};
    if(t&&t.f>=.25)return {o:t.o,s:null,f:t.f,sure:false,rk:F.filter(a=>a.f>=t.f-.12).slice(0,4)}}
  if(V&&V.s1>=.6){const nums=new Set(ok.flatMap(x=>find(parse(x)).map(o=>o.id))),hit=V.rk.filter(a=>a.s>=V.s1-.08&&nums.has(a.o.id));
    if(hit.length===1)return {o:hit[0].o,s:hit[0].s,sure:true,rk:V.rk,how:'vis+num'};
    if(V.s1>=.68&&!ok.length&&V.gap>=.08&&new Set(V.twins.map(a=>a.o.n)).size===1)return {o:V.rk[0].o,s:V.s1,sure:false,rk:V.twins.slice(0,4)};
    return {o:V.rk[0].o,s:V.s1,sure:false,rk:(hit.length?hit:V.rk.filter(a=>a.s>=V.s1-.08)).slice(0,4)}}
  const cs=cellSigs(bmp);let rk=ok.length?await rankCands(cs,ok.flatMap(x=>find(parse(x))),24):[];
  if(rk[0]&&sure(rk[0].s,rk[1]?.s??-1))return {o:rk[0].o,s:rk[0].s,sure:true,rk};
  // numéro mal lu ou illisible : on compare aux séries probables (celle du numéro lu, sinon celles du panier)
  const sids=[...new Set(rk.map(a=>a.o.sid).concat(lot.filter(x=>x.lang===LANG).map(x=>x.sid)))].slice(0,3);
  if(sids.length){msg&&msg('Comparaison avec les images de la série…');
    const pool=DB.cards.filter(c=>sids.includes(c[0].slice(0,c[0].length-c[1].length-1))).map(c=>byId.get(c[0])).filter(Boolean).slice(0,600);
    for(let i=0;i<pool.length;i+=16)await Promise.all(pool.slice(i,i+16).map(refSig));
    const r2=(await rankCands(cs,pool,99)).filter(a=>a.s!=null);
    if(r2[0]&&r2[0].s>=.85&&r2[0].s-(r2[1]?.s??-1)>=.3)return {o:r2[0].o,s:r2[0].s,sure:true,rk:r2};
    if(r2[0]&&r2[0].s>(rk[0]?.s??-1))rk=r2}
  return {o:rk[0]?.o||null,s:rk[0]?.s??null,sure:false,rk:rk.filter(a=>a.s==null||a.s>=BIN_MIN).slice(0,3)};
}
function ownedN(id,lang){return inv.filter(i=>i.id===id&&i.lang===lang&&i.st!=='vendu').reduce((a,i)=>a+i.q,0)}
async function serieAdd(o){
  const v=await fetchCard(o.id).catch(()=>null);if(!v?.d){toast('Prix indisponible pour '+o.n);return false}
  const st=makeState(v.d);if(CAM?.col){invAdd(invFromState(st));CAM.added.push({id:st.c.id,n:st.c.name,no:st.c.localId,img:st.c.image,p:st.d?.price??null,lang:LANG});serieUI();return true}lotAdd(st);serieUI();return true;
}
function serieUI(msg){
  const el=$('#camSer');if(!el||!CAM?.serie)return;
  const n=lot.reduce((a,x)=>a+x.q,0),of=lot.reduce((a,x)=>a+(x.offer||0)*x.q,0);
  el.hidden=false;
  if(CAM.col){const A=CAM.added;el.innerHTML=`${msg||''}<div class="csH"><span>Ajoutées à ma collection · <b>${A.length}</b></span><b class="g">${eur(A.reduce((a,x)=>a+(x.p||0),0))}</b></div><div class="csL">${A.slice(-3).reverse().map(x=>`<div class="csR">${imgTag({id:x.id,no:x.no,image:x.img,lang:x.lang})}<span><b>${esc(x.n)}</b><em>${esc(x.no||'')}</em></span><b class="g">${x.p!=null?eur(x.p):'—'}</b></div>`).join('')}</div><div class="csB"><button data-serend="1" class="csOk">Terminer · voir ma collection</button></div>`;return}
  el.innerHTML=`${msg||''}<div class="csH"><span>Panier · <b>${n}</b> carte${n>1?'s':''}</span><b class="g">${eur(of)}</b></div>
  <div class="csL">${lot.slice(-3).reverse().map(x=>`<div class="csR">${imgTag({id:x.id,no:x.no,sid:x.sid,image:x.img,lang:x.lang})}<span><b>${esc(x.fr||x.n)}</b>${x.q>1?' ×'+x.q:''}<em>${esc(x.pr)}${ownedN(x.id,x.lang)?` · <i class="o">déjà ${ownedN(x.id,x.lang)} en stock</i>`:''}</em></span><b class="g">${eur((x.offer||0)*x.q)}</b></div>`).join('')}</div>
  <div class="csB"><button data-serend="1" class="csOk">Terminer · voir l'offre</button></div>`;
}
async function serieShot(cv){
  const tip=t=>{CAM.msg=t;camStepUI()};
  tip('Lecture de la carte…');
  try{
    const bmp=await createImageBitmap(cv),r=await identifyCard(bmp,tip);if(!CAM)return;
    if(r.sure){
      const n0=ownedN(r.o.id,LANG);await serieAdd(r.o);navigator.vibrate?.(30);
      tip(`✓ ${r.o.n} ajoutée${n0?` · tu en as déjà ${n0} ${USER?'dans ta collection':'en stock'}`:''} · pose la suivante`);
    }else if(r.rk.length){
      navigator.vibrate?.([30,40,30]);tip('Laquelle est-ce ? Touche la bonne carte');
      serieUI(`<div class="csQ">${r.rk.map(a=>`<button data-serpick="${esc(a.o.id)}">${imgTag(imgObj(a.o))}<span><b>${esc(a.o.n)}</b><em>${esc(printed(a.o.no,a.o.sid).replace(/<[^>]+>/g,''))} · ${a.s==null?'?':Math.max(0,Math.round(a.s*100))+' %'}</em></span></button>`).join('')}<button data-serpick="">Aucune · ignorer</button></div>`);
      CAM.wait=true;return;
    }else{navigator.vibrate?.([40,60,40]);tip('Carte non reconnue : recadre-la ou tape son numéro après')}
  }catch(e){console.error(e);tip('Lecture impossible, réessaie')}
  CAM.empty=false;CAM.ok=0;setTimeout(()=>{if(CAM&&!CAM.wait){CAM.busy=false}},700);
}
document.addEventListener('click',async e=>{
  if(!CAM?.serie)return;
  const p=e.target.closest('[data-serpick]');if(p){CAM.wait=false;if(p.dataset.serpick){const o=byId.get(p.dataset.serpick);if(o)await serieAdd(o)}else serieUI();CAM.msg='Pose la carte suivante';camStepUI();CAM.empty=false;CAM.ok=0;CAM.busy=false;return}
  if(e.target.closest('[data-serend]')){const col=CAM?.col;camStop();if(col){isf.mode='stock';setTab('inv')}else if(lot.length)openLot()}
});
function sameSide(a,b){const sa=sigOf(imgCv(a),0,0,RW,RH),sb=sigOf(imgCv(b),0,0,RW,RH);return sigSim(sa,sb)>.75}
function imgCv(img){const c=document.createElement('canvas');c.width=img.width;c.height=img.height;c.getContext('2d').putImageData(img,0,0);return c}
// La caméra reste ouverte en arrière-plan entre deux scans (iPhone redemande l'autorisation à chaque ouverture) :
// coupée après 3 min sans scan, ou dès que l'appli passe en arrière-plan.
let CAMS=null,camsT=0;
function camRelease(){clearTimeout(camsT);if(CAMS){CAMS.getTracks().forEach(t=>t.stop());CAMS=null}const v=$('#camV');if(v)v.srcObject=null}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!CAM)camRelease()});
function camStop(){if(!CAM)return;clearInterval(CAM.timer);if(CAM.stream){CAMS=CAM.stream;clearTimeout(camsT);camsT=setTimeout(()=>{if(!CAM)camRelease()},180000);try{$('#camV').pause()}catch(e){}}$('#cam').hidden=true;document.body.classList.remove('camOn');CAM=null}
function camRegion(m){ // cadre de visée → pixels de la vidéo (vidéo en « cover »)
  const v=$('#camV'),vw=v.videoWidth,vh=v.videoHeight;if(!vw)return null;
  const er=v.getBoundingClientRect(),fr=$('#camFr').getBoundingClientRect(),s=Math.max(er.width/vw,er.height/vh),ox=(er.width-vw*s)/2,oy=(er.height-vh*s)/2;
  let x=(fr.left-er.left-ox)/s,y=(fr.top-er.top-oy)/s,w=fr.width/s,h=fr.height/s;x-=w*m;y-=h*m;w*=1+2*m;h*=1+2*m;
  const x0=Math.max(0,x),y0=Math.max(0,y);return {x:x0,y:y0,w:Math.min(vw,x+w)-x0,h:Math.min(vh,y+h)-y0};
}
const CM=.22; // marge autour du cadre de visée analysée (la carte peut dépasser un peu du cadre)
function camTick(){
  if(!CAM||CAM.busy||CAM.slab)return;const r=camRegion(CM);if(!r||r.w<20)return;
  const w=240,h=Math.round(w*r.h/r.w),c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage($('#camV'),r.x,r.y,r.w,r.h,0,0,w,h);
  const d=x.getImageData(0,0,w,h).data,q=quadOf2(d,w,h,{l:[.01,.32],r:[.68,.99],t:[.01,.32],b:[.68,.99]},.1);
  const card=!!(q&&q.score>=.45&&q.ar>.62&&q.ar<.82);
  let s=0,s2=0,n=0,gl=0;for(let yy=Math.round(h*.2);yy<h*.8;yy++)for(let xx=Math.round(w*.2);xx<w*.8;xx++){const i=(yy*w+xx)*4,l=lumA(d,i),lp=4*l-lumA(d,i-4)-lumA(d,i+4)-lumA(d,i-w*4)-lumA(d,i+w*4);s+=lp;s2+=lp*lp;n++;if(l>242&&satA(d,i)<.1)gl++}
  const lap=s2/n-(s/n)**2;CAM.lapH=[...(CAM.lapH||[]).slice(-9),lap];const net=lap>=Math.max(...CAM.lapH)*.55&&s2/n>30,glare=gl/n<.02;
  // contour trouvé, dessiné en direct sur l'image (vert = prêt)
  const qd=$('#camQuad');
  if(qd){if(card){const v=$('#camV'),er=v.getBoundingClientRect(),sc=Math.max(er.width/v.videoWidth,er.height/v.videoHeight),ox=(er.width-v.videoWidth*sc)/2,oy=(er.height-v.videoHeight*sc)/2;
      const P=q.q.map(([a,b])=>[er.left+ox+(r.x+a*r.w/w)*sc,er.top+oy+(r.y+b*r.h/h)*sc]);
      // lissage : le contour ne tremble pas
      CAM.qs=CAM.qs?CAM.qs.map((p,i)=>[p[0]*.5+P[i][0]*.5,p[1]*.5+P[i][1]*.5]):P;
      qd.setAttribute('points',CAM.qs.map(p=>p.join(',')).join(' '));qd.style.opacity=1}
    else{qd.style.opacity=0;CAM.qs=null}
    qd.classList.toggle('ok',card&&net&&glare)}
  // stabilité : la carte ne bouge plus
  const stable=card&&CAM.last&&q.q.every((p,i)=>Math.hypot(p[0]-CAM.last[i][0],p[1]-CAM.last[i][1])<w*.012);CAM.last=card?q.q:null;
  for(const [k,v] of [['card',card],['net',net],['glare',glare]])$(`#camQ [data-q="${k}"]`).classList.toggle('ok',v);
  $('#camFr').classList.toggle('ok',card&&net&&glare);
  // conseils en direct
  const bg=bgModel(d,w,h),light=bg.length?bg.reduce((a,v)=>a+v,0)/bg.length:0;
  const tip=!card?(light>175?'Fond trop clair : pose la carte sur un fond sombre et uni':'Place toute la carte dans le cadre'):!glare?'Reflet sur la carte : incline-la un peu':!net?'Tiens le téléphone immobile':!stable?'Ne bouge plus…':null;
  if(!CAM.msg&&$('#camTip'))$('#camTip').textContent=tip||(CAM.serie?'Pose les cartes une par une : elles sont reconnues toutes seules':CAM.step===1?'Parfait : photo du verso…':'Parfait : photo…');
  if(!card)CAM.empty=true; // pour le verso : il faut d'abord voir la carte quitter le cadre (retournement)
  CAM.ok=card&&net&&glare&&stable&&((CAM.step===0&&!CAM.serie)||CAM.empty)&&!CAM.wait?CAM.ok+1:0;if(CAM.ok>=2)camShoot();
}
async function camShoot(file){
  if(!CAM||CAM.busy||$('#crop'))return;CAM.busy=true;CAM.shooting=true;
  if(CAM.slab){try{await slabShoot(file)}catch(e){console.error(e);if(CAM){CAM.msg='Erreur de lecture, réessaie';camStepUI()}}finally{if(CAM){CAM.busy=false;CAM.shooting=false}}return}
  try{
    let cv,prior=true;
    let src=null;
    if(file){const bm=await createImageBitmap(file),s=Math.min(1,2400/Math.max(bm.width,bm.height));cv=document.createElement('canvas');cv.width=Math.round(bm.width*s);cv.height=Math.round(bm.height*s);cv.getContext('2d').drawImage(bm,0,0,cv.width,cv.height);bm.close?.();prior=false;src={s}}
    else{const r=camRegion(CM);if(!r){CAM.busy=false;return}cv=document.createElement('canvas');cv.width=Math.round(r.w);cv.height=Math.round(r.h);cv.getContext('2d').drawImage($('#camV'),r.x,r.y,r.w,r.h,0,0,cv.width,cv.height)}
    if(!src){$('#cam').classList.add('flash');setTimeout(()=>$('#cam')?.classList.remove('flash'),250)}
    let R=src?rectifyFile(cv):rectify(cv,prior);
    if(src){ // photo ou capture d'écran (annonce Vinted…) : on montre le contour trouvé, ajustable coin par coin
      const k=await cropUI(cv,R.err?null:R.corners,CAM.serie?'Carte':CAM.step?'Verso':'Recto',!R.err&&R.conf<.8);if(!CAM)return;
      if(!k){CAM.busy=false;return}
      R=rectifyAt(cv,k);const dd=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);src.h=(dd(k[0],k[3])+dd(k[1],k[2]))/2/src.s;
      if(src.h<520)CAM.lowres=true}
    const back=CAM.step===1,bad=src?null:R.err?'Carte non trouvée : cadre-la en entier sur un fond uni, puis réessaie':R.conf<.62?(back?'Bords du verso mal vus : pose la carte sur un fond clair et uni (feuille blanche)':'Bords de la carte mal vus : mets-la entièrement dans le cadre, sur un fond sombre et uni'):R.qual.sharp<8?'Photo floue : tiens le téléphone immobile et réessaie':R.qual.glare>(back?.015:.06)?'Reflet sur la carte : incline-la un peu ou éloigne la lumière':null;
    if(bad&&file&&CAM.step===0&&R.err&&!CAM.serie){camStop();SCAN_PENDING=null;toast('État non estimé : carte mal cadrée sur la photo. Identification seule.');scanFile(file);return}
    if(bad){CAM.msg=bad;camStepUI();navigator.vibrate?.([40,60,40]);setTimeout(()=>{if(CAM){CAM.msg=null;camStepUI();CAM.busy=false;CAM.ok=0}},1800);return}
    navigator.vibrate?.(30);
    const c2=document.createElement('canvas');c2.width=RW;c2.height=RH;c2.getContext('2d').putImageData(R.img,0,0);
    if(CAM.serie){CAM.shooting=false;serieShot(c2);return}
    CAM.shots[CAM.step]={img:R.img,cv:c2,th:c2.toDataURL('image/jpeg',.5),conf:src?Math.max(R.conf,.86):R.conf,src:cv,k:R.corners};
    if(back&&CAM.shots[0]&&sameSide(CAM.shots[0].img,R.img)){CAM.shots.length=1;CAM.empty=false;CAM.msg='C\'est encore le recto : retourne la carte';camStepUI();setTimeout(()=>{if(CAM){CAM.msg=null;camStepUI();CAM.busy=false;CAM.ok=0}},1800);return}
    if(CAM.step===0){CAM.step=1;CAM.ok=0;CAM.empty=false;CAM.msg=null;camStepUI();setTimeout(()=>{if(CAM)CAM.busy=false},900)}
    else camFinish();
  }catch(e){console.error(e);if(CAM){CAM.msg='Erreur de lecture, réessaie';camStepUI();CAM.busy=false}}
  finally{if(CAM)CAM.shooting=false}
}
async function camFinish(){
  const [f,b]=CAM.shots,lowres=CAM.lowres,ann=CAM.ann;camStop();
  const wear={f:wearOf(f.img),b:b?wearOf(b.img,true):null};
  const S={wear,ans:{},th:{f:markThumb(f.img,wear.f),b:b?markThumb(b.img,wear.b):null},zoom:{f:cornerZooms(f.img,wear.f),b:b?cornerZooms(b.img,wear.b):null},cth:{f:cenThumb(f.img,wear.f.center),b:b?cenThumb(b.img,wear.b.center):null},t:Date.now(),conf:Math.min(f.conf??1,b?.conf??1),lowres:!!lowres};
  for(const k of ['f','b'])if(wear[k])delete wear[k].wpx;S.et=gradeReport(S)?.et;SCAN_PENDING=S;S.fcv=f.cv;S.fsh=f.src&&f.k?{src:f.src,k:f.k}:null;S.bcv=b?.cv||null;S.bconf=b?.conf??null;
  LASTSHOTS={t:S.t,f,b,cen:{f:wear.f.center,b:wear.b?.center}};
  if(ann){SCAN_PENDING=null;if(ann.k){gSheet(`<h2>📸 Photos</h2><div class="spin"></div><div class="small">Préparation en haute définition…</div>`);await new Promise(r=>setTimeout(r,40));return phAfterShots(ann,f,b,LASTSHOTS.cen)}annOpen(ann);return}
  const blob=await new Promise(r=>f.cv.toBlob(r,'image/jpeg',.92)),url=URL.createObjectURL(blob);
  gSheet(`<h2>🔍 Reconnaissance…</h2><img src="${url}" class="scanImg" alt=""><div class="spin"></div><div class="small" id="scanMsg">Comparaison avec toutes les cartes…</div>`);
  try{
    const r=await identifyCard(f.cv,t=>{$('#scanMsg')&&($('#scanMsg').textContent=t)}),lbl=o=>o.n+' · '+printed(o.no,o.sid).replace(/<[^>]+>/g,'');
    S.auth=r.s??null;S.rk=Object.fromEntries((r.rk||[]).slice(0,6).map(a=>[a.o.id,a.s]));
    if(r.sure){gClose();if(!CLIENT)setTimeout(()=>authRun(S,r.o.id),600);showCard(r.o.id,null,`📷 Reconnue ${r.how==='vis'?'par l\'image':'par l\'image et le numéro'} (${Math.round(r.s*100)} %)`);toast('📷 '+lbl(r.o));return}
    if(r.rk?.length){
      gSheet(`<h2>📷 Laquelle est-ce ?</h2><div class="small">Plusieurs cartes se ressemblent : touche la bonne (classées par ressemblance avec ta photo).</div>
        <div class="bpick"><img src="${url}" alt="" class="bbig"><div class="balts">${r.rk.slice(0,4).map(a=>`<button class="balt" data-scanid="${esc(a.o.id)}">${imgTag(imgObj(a.o))}<span><b>${esc(a.o.n)}</b><br>${esc(printed(a.o.no,a.o.sid).replace(/<[^>]+>/g,''))} · ${esc(setOf(a.o.sid).n||a.o.sid)}<br><i>${a.s==null?'?':Math.max(0,Math.round(a.s*100))+' % de ressemblance'}</i></span></button>`).join('')}</div></div>
        <button class="addInv" id="scanAgain">📷 Reprendre une photo</button><button class="close" data-gclose="1">Fermer</button>`);return}
  }catch(e){console.error(e)}
  scanFile(blob);
}
document.addEventListener('click',e=>{
  if(!CAM)return;
  if(e.target.closest('[data-camx]')){camStop();if(PHS){const n=PHS.n;PHS=null;toast(`Séance photo en pause : ${n} carte${n>1?'s':''} faite${n>1?'s':''}`);if(tab==='inv')invList()}return}
  if(e.target.closest('[data-camslab]')){if(CAM.busy)return;CAM.slab=!CAM.slab;CAM.step=0;CAM.shots=[];CAM.ok=0;CAM.msg=null;camStepUI();return}
  if(e.target.closest('[data-camshot]')){camShoot();return}
  if(e.target.closest('[data-camskip]')){if(!CAM.shooting&&CAM.shots[0]&&CAM.step===1)camFinish();return}
  if(e.target.closest('[data-camfile]')){const i=$('#camIn');i.value='';i.click()}
});
// carte gradée : photo du boîtier → on propose le contour de la carte à l'intérieur (le boîtier est plus haut, étiquette en haut)
async function slabShoot(file){let cv;
  if(file){const bm=await createImageBitmap(file),s=Math.min(1,2400/Math.max(bm.width,bm.height));cv=document.createElement('canvas');cv.width=Math.round(bm.width*s);cv.height=Math.round(bm.height*s);cv.getContext('2d').drawImage(bm,0,0,cv.width,cv.height);bm.close?.()}
  else{const v=$('#camV');if(!v.videoWidth)return;cv=document.createElement('canvas');cv.width=v.videoWidth;cv.height=v.videoHeight;cv.getContext('2d').drawImage(v,0,0);$('#cam').classList.add('flash');setTimeout(()=>$('#cam')?.classList.remove('flash'),250)}
  let g=null;try{const s1=Math.min(1,1400/Math.max(cv.width,cv.height)),c1=document.createElement('canvas');c1.width=Math.round(cv.width*s1);c1.height=Math.round(cv.height*s1);c1.getContext('2d').drawImage(cv,0,0,c1.width,c1.height);
    const q=quadOf2(c1.getContext('2d',{willReadFrequently:true}).getImageData(0,0,c1.width,c1.height).data,c1.width,c1.height,{l:[.01,.47],r:[.53,.99],t:[.01,.47],b:[.53,.99]},.3);
    if(q&&q.ar>=1.6&&q.ar<=4.5){const L=q.q.map(([x,y])=>[x/s1,y/s1]),lw=(L[1][0]-L[0][0]+L[2][0]-L[3][0])/2,cx=(L[0][0]+L[1][0]+L[2][0]+L[3][0])/4,lb=(L[2][1]+L[3][1])/2;
      if(lb<cv.height*.5){const w=lw*.9,h=w*88/63,t=lb+lw*.12,k0=[[cx-w/2,t],[cx+w/2,t],[cx+w/2,t+h],[cx-w/2,t+h]];
        try{const R=rectifyAt(cv,k0),c2=document.createElement('canvas');c2.width=RW;c2.height=RH;c2.getContext('2d').putImageData(R.img,0,0);
          const P=await visPick(c2),o=P?.F?.[0];if(o&&o.f>=.1){const a=await alignQuad(cv,k0,o.o);if(a&&a.f>=.4)g=a.k}}catch(e){console.warn(e)}
        if(!g)g=k0}}
    else if(q&&q.ar>=.5&&q.ar<=.8){const Q=q.q.map(([x,y])=>[x/s1,y/s1]);if(q.ar<.67){const P=(u,v)=>{const a=[Q[0][0]+(Q[1][0]-Q[0][0])*u,Q[0][1]+(Q[1][1]-Q[0][1])*u],b=[Q[3][0]+(Q[2][0]-Q[3][0])*u,Q[3][1]+(Q[2][1]-Q[3][1])*u];return [a[0]+(b[0]-a[0])*v,a[1]+(b[1]-a[1])*v]};g=[P(.115,.30),P(.885,.30),P(.885,.955),P(.115,.955)]}else g=Q}}catch(e){}
  const k=await cropUI(cv,g,'Carte dans le boîtier',!g,'Place les 4 coins sur la carte elle-même (pas sur le boîtier) : l\'étiquette au-dessus sera lue automatiquement');
  if(!k||!CAM)return;await slabFinish(cv,k)}
async function camFiles(fs){fs=[...fs].filter(f=>/^image\//.test(f.type)||!f.type);if(!fs.length||!CAM)return;
  for(let i=0;i<fs.length;i++){if(!CAM)break;const st=CAM.step;CAM.busy=false;await camShoot(fs[i]);if(!CAM)break;if(!CAM.serie&&CAM.step===st)break}}
document.addEventListener('change',e=>{if(e.target.id==='camIn'&&e.target.files.length&&CAM){const fs=[...e.target.files];e.target.value='';camFiles(fs)}});
document.addEventListener('paste',e=>{if(!CAM||$('#crop'))return;const fs=[...(e.clipboardData?.files||[])];if(fs.length){e.preventDefault();camFiles(fs)}});
/* Contour ajustable : la carte trouvée sur la photo, 4 coins à glisser (loupe sous le doigt) */
// Photo de la galerie / capture d'écran : la carte peut être petite dans l'image → 2e passe recadrée autour d'elle
function rectifyFile(cv){return rectifyFile0(cv)}
function rectifyFile0(cv){
  let R=rectify(cv,false);if(R.err)return R;
  const xs=R.corners.map(p=>p[0]),ys=R.corners.map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys),h=y1-y0;
  if(h>cv.height*.6&&x1-x0>cv.width*.6)return R;
  const m=h*.22,X=Math.max(0,x0-m),Y=Math.max(0,y0-m),W=Math.min(cv.width,x1+m)-X,H=Math.min(cv.height,y1+m)-Y,c=document.createElement('canvas');c.width=Math.round(W);c.height=Math.round(H);c.getContext('2d').drawImage(cv,X,Y,W,H,0,0,c.width,c.height);
  const R2=rectify(c,false);if(R2.err||R2.conf<R.conf-.02)return R;
  return {...R2,corners:R2.corners.map(p=>[p[0]+X,p[1]+Y])};
}
// Bordure argentée/grise sur fond clair : le contour s'arrête souvent sur le cadre intérieur.
// Si, sur les 4 côtés, une bande unie de même épaisseur (1,5–6 % de la largeur) se termine par une marche nette, on élargit jusqu'au vrai bord.
function borderGrow(cv,k){
  const sw=cv.width,sh=cv.height,d=cv.getContext('2d',{willReadFrequently:true}).getImageData(0,0,sw,sh).data,dd=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  // luminance + bleu (le dos bleu marine sur une table sombre ne se distingue que par sa couleur)
  const L=(x,y)=>{x=Math.round(x);y=Math.round(y);if(x<0||y<0||x>=sw||y>=sh)return null;const i=(y*sw+x)*4;return d[i]*.299+d[i+1]*.587+d[i+2]*.114+1.5*(d[i+2]-(d[i]+d[i+1])/2)};
  const w=(dd(k[0],k[1])+dd(k[3],k[2]))/2,D=Math.round(w*.08),lo=Math.max(3,Math.round(w*.012)),hi=Math.round(w*.065),tol=Math.max(2,w*.012),cx=k.reduce((s,p)=>s+p[0],0)/4,cy=k.reduce((s,p)=>s+p[1],0)/4,lines=[],meds=[];
  for(let s=0;s<4;s++){const a=k[s],b=k[(s+1)%4],len=dd(a,b),u=[(b[0]-a[0])/len,(b[1]-a[1])/len];let n=[u[1],-u[0]];const m=[(a[0]+b[0])/2,(a[1]+b[1])/2];if((m[0]-cx)*n[0]+(m[1]-cy)*n[1]<0)n=[-n[0],-n[1]];
    const T=30,pts=[];
    for(let j=0;j<T;j++){const t=.12+.76*j/(T-1),p=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t],r=[];for(let q=0;q<=D;q++)r.push(L(p[0]+n[0]*q,p[1]+n[1]*q));if(r.some(v=>v==null))return null;
      // marche la plus forte au-delà du cadre trouvé, précédée d'une bande unie
      let bq=-1,bg=0;for(let q=lo;q<=Math.min(hi,D-2);q++){const g=Math.abs(r[q+2]-r[q-2]);if(g>bg){bg=g;bq=q}}
      if(bq<0||bg<9)continue;const band=r.slice(2,bq-2);if(band.length<2)continue;const bm=[...band].sort((x,y)=>x-y)[band.length>>1];if(band.filter(v=>Math.abs(v-bm)<Math.max(6,bg*.3)).length<band.length*.8)continue;
      pts.push({p,q:bq})}
    if(pts.length<T*.55)return null;
    const qs=pts.map(x=>x.q).sort((x,y)=>x-y),med=qs[qs.length>>1];
    // ligne ajustée sur les points de la vraie bordure (pente comprise : corrige un bord trouvé de travers)
    const P=pts.map(x=>[x.p[0]+n[0]*x.q,x.p[1]+n[1]*x.q]),A=[a[0]+n[0]*med,a[1]+n[1]*med];
    const res=P.map(p=>(p[0]-A[0])*n[0]+(p[1]-A[1])*n[1]);let fit=null;
    for(let it=0;it<3;it++){const I=it?P.filter((p,i)=>Math.abs(res[i]-fit(p))<tol*(it===1?2:1)):P;if(I.length<T*.45)return null;
      const tt=I.map(p=>(p[0]-a[0])*u[0]+(p[1]-a[1])*u[1]),rr=I.map(p=>(p[0]-A[0])*n[0]+(p[1]-A[1])*n[1]),mt=tt.reduce((s,v)=>s+v,0)/tt.length,mr=rr.reduce((s,v)=>s+v,0)/rr.length;
      let sxy=0,sxx=0;tt.forEach((v,i)=>{sxy+=(v-mt)*(rr[i]-mr);sxx+=(v-mt)**2});const sl=sxx?sxy/sxx:0,c0=mr-sl*mt;fit=p=>{const t=(p[0]-a[0])*u[0]+(p[1]-a[1])*u[1];return c0+sl*t}}
    const p0=[A[0]+n[0]*fit(a),A[1]+n[1]*fit(a)],p1=[b[0]+n[0]*(med+fit(b)),b[1]+n[1]*(med+fit(b))];
    lines.push([p0,[p1[0]-p0[0],p1[1]-p0[1]]]);meds.push(med)}
  if(Math.max(...meds)-Math.min(...meds)>w*.02)return null;
  const X=(A,B)=>{const [p,r]=A,[q,t]=B,cr=r[0]*t[1]-r[1]*t[0];if(Math.abs(cr)<1e-9)return null;const u=((q[0]-p[0])*t[1]-(q[1]-p[1])*t[0])/cr;return [p[0]+r[0]*u,p[1]+r[1]*u]};
  const c=[X(lines[3],lines[0]),X(lines[0],lines[1]),X(lines[1],lines[2]),X(lines[2],lines[3])];if(c.some(p=>!p))return null;
  const ar=(dd(c[0],c[1])+dd(c[3],c[2]))/(dd(c[0],c[3])+dd(c[1],c[2]));return ar>.67&&ar<.76?c:null;
}
function rectifyAt(cv,k){const sw=cv.width,sh=cv.height,full=cv.getContext('2d',{willReadFrequently:true}).getImageData(0,0,sw,sh).data;
  const img=warp(full,sw,sh,homog([[0,0],[RW,0],[RW,RH],[0,RH]],k),RW,RH);return {img,qual:quality(img),corners:k,conf:.9}}
function cropUI(cv,k0,lbl,unsure,hint){return new Promise(done=>{
  $('#crop')?.remove();
  document.body.insertAdjacentHTML('beforeend',`<div id="crop"><div class="cr-h"><b>${lbl} : vérifie le contour</b><span>${hint?hint:k0?(unsure?'Contour incertain (bord clair sur fond clair ?) : glisse chaque coin sur le vrai coin de la carte':'Glisse un coin s\'il ne tombe pas pile sur le bord de la carte'):'Carte non trouvée automatiquement : place les 4 coins sur ceux de la carte'}</span></div>
    <div class="cr-st"><canvas></canvas><svg><polygon/></svg><div class="cr-l" hidden><canvas width="112" height="112"></canvas></div></div>
    <div class="cr-b"><button data-crx>Annuler</button><button data-crr>Rétablir</button><button class="ok" data-cro>Valider</button></div></div>`);
  const root=$('#crop'),st=root.querySelector('.cr-st'),c=st.querySelector('canvas'),svg=st.querySelector('svg'),pg=svg.querySelector('polygon'),lp=st.querySelector('.cr-l'),lc=lp.querySelector('canvas'),lx=lc.getContext('2d');
  const W=cv.width,H=cv.height,def=()=>{const h=Math.min(H*.8,W*.8/.716),w=h*.716;return [[(W-w)/2,(H-h)/2],[(W+w)/2,(H-h)/2],[(W+w)/2,(H+h)/2],[(W-w)/2,(H+h)/2]]};
  let K=(k0||def()).map(p=>[...p]),sc=1,drag=-1,off=[0,0];
  const fit=()=>{const r=st.getBoundingClientRect();sc=Math.min(r.width/W,r.height/H);const w=W*sc,h=H*sc,ox=(r.width-w)/2,oy=(r.height-h)/2;
    for(const e of [c,svg]){e.style.left=ox+'px';e.style.top=oy+'px';e.style.width=w+'px';e.style.height=h+'px'}c.width=Math.round(w*devicePixelRatio);c.height=Math.round(h*devicePixelRatio);c.getContext('2d').drawImage(cv,0,0,c.width,c.height);svg.setAttribute('viewBox',`0 0 ${w} ${h}`);off=[ox,oy];draw()};
  const draw=()=>{pg.setAttribute('points',K.map(p=>p[0]*sc+','+p[1]*sc).join(' '));svg.querySelectorAll('circle').forEach(x=>x.remove());
    K.forEach((p,i)=>{const e=document.createElementNS('http://www.w3.org/2000/svg','circle');e.setAttribute('cx',p[0]*sc);e.setAttribute('cy',p[1]*sc);e.setAttribute('r',drag===i?9:12);e.setAttribute('class','cr-k');svg.appendChild(e)})};
  const loupe=i=>{const p=K[i],z=3/sc*.5;lx.fillStyle='#000';lx.fillRect(0,0,112,112);lx.imageSmoothingEnabled=true;lx.drawImage(cv,p[0]-56*z/1.5,p[1]-56*z/1.5,112*z/1.5,112*z/1.5,0,0,112,112);
    const r=st.getBoundingClientRect(),x=off[0]+p[0]*sc,y=off[1]+p[1]*sc;lp.hidden=false;lp.style.left=Math.max(0,Math.min(r.width-112,x-56))+'px';lp.style.top=(y>140?y-150:y+40)+'px'};
  const pos=e=>{const r=svg.getBoundingClientRect();return [(e.clientX-r.left)/sc,(e.clientY-r.top)/sc]};
  svg.addEventListener('pointerdown',e=>{const p=pos(e);let bi=-1,bd=1e9;K.forEach((q,i)=>{const d=Math.hypot(q[0]-p[0],q[1]-p[1])*sc;if(d<bd){bd=d;bi=i}});if(bd>60)return;drag=bi;svg.setPointerCapture(e.pointerId);e.preventDefault();loupe(bi);draw()});
  svg.addEventListener('pointermove',e=>{if(drag<0)return;const p=pos(e);K[drag]=[Math.max(0,Math.min(W,p[0])),Math.max(0,Math.min(H,p[1]))];loupe(drag);draw()});
  const up=()=>{if(drag<0)return;drag=-1;lp.hidden=true;draw()};svg.addEventListener('pointerup',up);svg.addEventListener('pointercancel',up);
  const end=v=>{removeEventListener('resize',fit);document.removeEventListener('keydown',kd,true);root.remove();done(v)};
  const kd=e=>{if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();end(null)}else if(e.key==='Enter'){e.preventDefault();e.stopImmediatePropagation();ok()}};
  const ok=()=>{const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),t=K,ar=(d(t[0],t[1])+d(t[3],t[2]))/(d(t[0],t[3])+d(t[1],t[2]));
    // coins remis dans l'ordre (haut-gauche, haut-droit, bas-droit, bas-gauche) même si on les a croisés ; carte couchée → redressée
    const cx=t.reduce((s,p)=>s+p[0],0)/4,cy=t.reduce((s,p)=>s+p[1],0)/4,o=[...t].sort((a,b)=>Math.atan2(a[1]-cy,a[0]-cx)-Math.atan2(b[1]-cy,b[0]-cx));
    let i0=0;o.forEach((p,i)=>{if(p[0]+p[1]<o[i0][0]+o[i0][1])i0=i});let q=[0,1,2,3].map(i=>o[(i0+i)%4]);
    if(ar>1.15)q=[q[3],q[0],q[1],q[2]];
    const a2=(d(q[0],q[1])+d(q[3],q[2]))/(d(q[0],q[3])+d(q[1],q[2]));if(a2<.5||a2>.95){toast('Ce contour ne ressemble pas à une carte : replace les coins');return}
    end(q)};
  root.addEventListener('click',e=>{if(e.target.closest('[data-crx]'))end(null);else if(e.target.closest('[data-crr]')){K=(k0||def()).map(p=>[...p]);draw()}else if(e.target.closest('[data-cro]'))ok()});
  document.addEventListener('keydown',kd,true);addEventListener('resize',fit);requestAnimationFrame(fit);
})}
window.__scanDbg={imgFix:l=>[...Object.entries(IMGX).filter(([k])=>k.startsWith(l+":")).map(([k,u])=>[k.slice(3),u]),...[...IMGBAD].filter(k=>k.startsWith(l+":")).map(k=>[k.slice(3),""])],alignQuad,rectifyAt,slabRead,tessWorker,scanCanvas,numCands,fuzzyNums,parse,find,visPick,fineRank,gradMap,rectifyFile0,borderGrow,gradeReport,visDesc,visSim,visFind,loadVis,async visBuildBatch(ids){await loadDB();const out=[];await Promise.all(ids.map(async id=>{const o=byId.get(id);if(!o)return;for(const u of photos({...imgObj(o),lang:LANG})){try{const im=await loadImgCors(u);const d=visDesc(im,0,0,im.naturalWidth,im.naturalHeight);let b='';for(const v of new Uint8Array(d.buffer))b+=String.fromCharCode(v);out.push([id,btoa(b)]);return}catch(e){}}}));return out},async allIds(){await loadDB();return DB.cards.map(c=>c[0])},scoreOf(cv,c,arW=.06){const sw=cv.width,sh=cv.height,full=cv.getContext('2d').getImageData(0,0,sw,sh).data,s1=480/Math.max(sw,sh),w1=Math.round(sw*s1),h1=Math.round(sh*s1),c1=document.createElement('canvas');c1.width=w1;c1.height=h1;c1.getContext('2d').drawImage(cv,0,0,w1,h1);const S=bgModel(c1.getContext('2d').getImageData(0,0,w1,h1).data,w1,h1);
  const px=(x,y,o)=>{x=Math.max(0,Math.min(sw-1.001,x));y=Math.max(0,Math.min(sh-1.001,y));const x0=x|0,y0=y|0,fx=x-x0,fy=y-y0,i=(y0*sw+x0)*4+o;return full[i]*(1-fx)*(1-fy)+full[i+4]*fx*(1-fy)+full[i+sw*4]*(1-fx)*fy+full[i+sw*4+4]*fx*fy};return quadScore(px,c,S,arW)},rectify,rectifyFile,cardBox,quadOf2,refineQuad,gradOf,sideLine,bgModel,wearOf,gradeOf,quality,identifyCard,loadDB,photos,imgObj,cellSigs,rankCands,sigOf,get byId(){return byId},get DB(){return DB},get CAM(){return CAM},get SCANET(){return SCANET}};

/* ---------- Liste de recherche : cartes voulues + prix cible (alerte ntfy la nuit) ---------- */
const saveWish=()=>{ls.set('wish',wish);if(typeof syncSoon==='function')syncSoon()};
const wishAlive=()=>wish.filter(w=>!w.cli&&!(invDel[w.k]&&invDel[w.k]>=(w.u||w.t||0)));
function wishSheet(st){
  const it=invFromState(st),k='w|'+it.lang+'|'+it.id+'|'+(it.lab||''),ex=wish.find(w=>w.k===k);
  const def=ex?.target??(it.price?Math.max(0.5,Math.round(it.price*0.85*2)/2):'');
  gSheet(`<h2>${USER?'⭐ Ma wishlist':'🎯 Alerte baisse de prix'}</h2>
    <div class="small" style="margin:-6px 0 10px"><b>${esc(it.fr||it.n)}</b> · ${esc(it.pr)}${it.lab?' · '+esc(it.lab):''} · ${L().flag} ${L().code}<br>Cote actuelle : <b>${eur(it.price)}</b>. ${USER?'Dans Marché › Ma wishlist, la carte est signalée dès que sa cote passe sous ton prix cible.':'Tu reçois une notification (ntfy) le matin où la cote passe sous ton prix.'}</div>
    <label class="edl">Mon prix cible<div class="eu"><input id="wT" inputmode="decimal" value="${def!==''?String(def).replace('.',','):''}"><span>€</span></div></label>
    ${it.pid||USER?'':'<div class="small koc">Pas de fiche Cardmarket reliée : la carte sera listée, mais sans alerte automatique.</div>'}
    <button class="addInv" id="wOk">✓ ${ex?'Modifier':'Ajouter à ma liste'}</button>
    ${ex?'<button class="sec" id="wDel" style="width:100%">Retirer de ma liste</button>':''}
    <button class="close" data-gclose="1">Fermer</button>`);
  $('#gIn').dataset.wk=k;$('#gIn')._wit=it;
}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-wish]');if(b){const card=b.closest('.card'),st=card&&CS.get(card.dataset.id);if(st)wishSheet(st);return}
  if(e.target.closest('#wOk')){const it=$('#gIn')._wit,k=$('#gIn').dataset.wk,t=parseEur($('#wT').value);if(!it)return;
    const ex=wish.find(w=>w.k===k);
    if(ex)Object.assign(ex,{target:t,u:Date.now()});else wish.unshift({k,id:it.id,lang:it.lang,n:it.n,fr:it.fr,sid:it.sid,sn:it.sn,no:it.no,pr:it.pr,lab:it.lab,img:it.img,pid:it.pid,price:it.price,target:t,t:Date.now(),u:Date.now()});
    delete invDel[k];delPut();saveWish();gClose();toast('🎯 Ajoutée à ta liste de recherche (Marché › Recherchées)');return}
  if(e.target.closest('#wDel')){const k=$('#gIn').dataset.wk;wish=wish.filter(w=>w.k!==k);invDel[k]=Date.now();delPut();saveWish();gClose();toast('Retirée de ta liste');if(tab==='wish'){wishList();msegUI()}}
});
function wishList(){
  const W=ls.get('wishP',{});
  const it=wishAlive();
  const cur=w=>W[w.k]?.p??w.price,hits=it.filter(w=>w.target!=null&&cur(w)!=null&&cur(w)<=w.target);
  $('#wTot').innerHTML=`<span>Cartes recherchées</span><b>${it.length}</b><span>Sous ton prix aujourd'hui</span><b class="${hits.length?'okc':''}">${hits.length}</b><span class="sub">Notification chaque matin où une cote passe sous ton prix</span><b></b>`;
  if(!it.length){$('#wList').innerHTML='<div class="msg">Ta liste de recherche est vide.<br>Cherche une carte puis touche <b>Alerte baisse de prix</b>.</div>';return}
  it.sort((a,b)=>{const ha=cur(a)!=null&&a.target!=null&&cur(a)<=a.target,hb=cur(b)!=null&&b.target!=null&&cur(b)<=b.target;return hb-ha||b.t-a.t});
  $('#wList').innerHTML=it.map(w=>{const c=cur(w),hit=c!=null&&w.target!=null&&c<=w.target,lw=W[w.k]?.low;
    return `<div class="it" data-wk="${esc(w.k)}"><button class="lnk" data-wopen="1">${imgTag({id:w.id,no:w.no,sid:w.sid,image:w.img,lang:w.lang})}
    <div class="b"><div class="nm">${esc(w.n)}</div>${w.fr&&w.lang==='ja'?`<div class="fr">≈ ${esc(w.fr)}</div>`:''}
    <div class="st"><span class="ilg ${esc(w.lang)}">${LANGS[w.lang]?.code||''}</span>${esc(w.lang==='ja'?w.sid:w.sn)} · ${esc(w.pr||w.no)}${w.lab?' · '+esc(w.lab):''}</div>
    <div class="st">Cote <b style="color:var(--ink)">${eur(c)}</b>${lw?` · dès ${eur(lw)}`:''} · ton prix <b>${eur(w.target)}</b></div>
    <div class="ichips">${hit?'<span class="ic s-vente">✅ Sous ton prix : achète !</span>':w.target&&c?`<span class="ic">encore ${eur(c-w.target)} au-dessus</span>`:''}</div></div></button>
    <div class="qty"><button data-wedit="1" aria-label="Modifier">✏️</button></div></div>`}).join('');
}
document.addEventListener('click',e=>{
  const r=e.target.closest('[data-wk]');if(!r||!e.target.closest('#wList'))return;
  const w=wish.find(x=>x.k===r.dataset.wk);if(!w)return;
  if(e.target.closest('[data-wedit]')){const t=prompt('Ton prix cible pour '+(w.fr||w.n)+' (€) — vide = retirer de la liste',w.target!=null?String(w.target).replace('.',','):'');if(t===null)return;
    if(!t.trim()){wish=wish.filter(x=>x!==w);invDel[w.k]=Date.now();delPut()}else{w.target=parseEur(t);w.u=Date.now()}saveWish();wishList();msegUI();return}
  if(e.target.closest('[data-wopen]'))showCard(w.id,w.lang);
},true);

/* ---------- Stock qui dort : cartes non vendues depuis longtemps → baisse de prix conseillée ---------- */
const DAY=864e5;
const ageD=i=>Math.floor((Date.now()-(i.lw||i.t||Date.now()))/DAY);
const sleeps=i=>i.st!=='vendu'&&stOf(i)!=='garde'&&ageD(i)>=60;
const dropPct=i=>ageD(i)>=180?25:ageD(i)>=120?20:10;
const askP=i=>saleP(i);
const sleepTag=i=>sleeps(i)?`<span class="ic warn">😴 ${ageD(i)} j · baisse conseillée −${dropPct(i)} %</span>`:'';
function lowerPrice(i){const b=askP(i);if(b==null)return;i.vp=Math.max(0.5,Math.round(b*(1-dropPct(i)/100)*10)/10);if(stOf(i)==='stock')i.st='vente';i.lw=Date.now();i.u=Date.now();saveInv()}
document.addEventListener('click',e=>{const b=e.target.closest('[data-lower]');if(!b)return;e.preventDefault();e.stopPropagation();const i=inv.find(x=>x.k===b.dataset.lower);if(i){const old=askP(i);lowerPrice(i);toast(`💶 ${i.fr||i.n} : ${eur(old)} → ${eur(i.vp)} (compteur remis à zéro)`);if(tab==='bilan')statsList();else invList()}},true);

/* ---------- Mode lot (achat d'un lot / classeur entier) : panier visible aussi hors mode client ---------- */
function applyLotMode(){document.documentElement.toggleAttribute('data-lotmode',!!lotMode);document.querySelectorAll('[data-lotmode-t]').forEach(b=>{b.classList.toggle('on',!!lotMode);b.innerHTML=lotMode?'📦 Mode lot <b>activé</b>':'📦 Mode lot'});if(typeof refreshLot==='function')refreshLot()}
document.addEventListener('click',e=>{if(e.target.closest('[data-lotmode-t]')){lotMode=!lotMode;ls.set('lotMode',lotMode);applyLotMode();toast(lotMode?'📦 Mode lot : ajoute chaque carte au lot (bouton 🧺)':'Mode lot désactivé');if(lotMode&&tab==='recherche'&&!RES)idle()}});
const lotResale=()=>lot.reduce((a,x)=>{const v=x.price==null?null:netOf('Vinted',Math.round(x.price*sellPct(x.et))/100);return a+(v||0)*x.q},0);
// Offre globale pour tout le lot : répartie au prorata de la cote de chaque carte
function lotGlobal(total){
  const mk=lot.reduce((a,x)=>a+(x.price||0)*x.q,0);if(!mk||total==null)return;
  let rest=Math.round(total*100);
  lot.forEach((x,i)=>{const share=i===lot.length-1?rest/100/x.q:Math.floor((x.price||0)/mk*total*100/x.q)/100;x.offer=Math.max(0,Math.round(share*100)/100);rest-=Math.round(x.offer*x.q*100)});
  saveLot();
}
function lotToStock(){
  const d=new Date().toLocaleDateString('fr-FR'),lieu=($('#lotLieu')?.value||'').trim();
  for(const x of lot)invAdd({id:x.id,lang:x.lang,n:x.n,fr:x.fr,sid:x.sid,sn:x.sn,no:x.no,pr:x.pr,lab:x.lab,img:x.img,price:x.price,pt:Date.now(),paid:x.offer,q:x.q,et:x.et,pid:x.pid,src:lieu||'Lot',note:'Lot du '+d+(lieu?' · '+lieu:'')});
  const n=lot.reduce((a,x)=>a+x.q,0);lot=[];saveLot();gClose();toast(`📦 ${n} carte${n>1?'s':''} ajoutée${n>1?'s':''} à ton stock`);
}

/* ---------- Reçu de vente ---------- */
function facNo(i){
  if(i.fac)return i.fac;
  const y=new Date(i.d||Date.now()).getFullYear(),pre='R'+y+'-';
  const n=1+Math.max(0,...inv.filter(x=>x.fac&&x.fac.startsWith(pre)).map(x=>+x.fac.slice(pre.length)||0));
  i.fac=pre+String(n).padStart(4,'0');i.u=Date.now();saveInv();return i.fac;
}
function facHTML(i){
  const d=new Date(i.d||i.t),tot=(i.sp||0)*i.q;
  return `<div class="bon">
  <div class="bh"><div>${brand.logo?`<img src="${esc(brand.logo)}" alt="">`:''}<b>${esc(brandName())}</b><div>${esc(brand.addr||'')}</div><div>${esc(brand.contact||'')}</div></div>
  <div class="br"><h1>REÇU DE VENTE</h1><div>N° <b>${esc(i.fac)}</b></div><div>Date : ${d.toLocaleDateString('fr-FR')}</div>${i.plat?`<div>Vente via ${esc(i.plat)}</div>`:''}</div></div>
  <div class="bs"><b>Acheteur</b><div>${esc(i.buyer||'Particulier')}</div></div>
  <div class="tw"><table><thead><tr><th>Désignation</th><th>Langue</th><th>Série · n°</th><th>État</th><th>Qté</th><th>Prix unitaire</th><th>Total</th></tr></thead><tbody>
  <tr><td>Carte Pokémon ${esc(i.fr||i.n)}${i.lab?' ('+esc(i.lab)+')':''}${i.gr?' — gradée '+esc(i.gr.co+' '+i.gr.n):''}</td><td>${LANGS[i.lang]?.code||''}</td><td>${esc(i.lang==='ja'?i.sid:i.sn)} · ${esc(i.pr||i.no)}</td><td>${esc(i.gr?'—':(i.et||'NM'))}</td><td>${i.q}</td><td>${eur(i.sp)}</td><td><b>${eur(tot)}</b></td></tr>
  </tbody><tfoot><tr><td colspan="5">TOTAL</td><td></td><td><b>${eur(tot)}</b></td></tr></tfoot></table></div>
  <p class="bm">${shOf(i)==='paid'?`Paiement reçu${i.plat?' via '+esc(i.plat):''}.`:'Paiement en attente.'}</p></div>`;
}
function printFac(i){
  facNo(i);
  $('#printArea').innerHTML=facHTML(i)+`<div class="noprint pbtn"><button class="primary" onclick="window.print()">🖨 Imprimer / Enregistrer en PDF</button><button class="close" onclick="document.getElementById('printArea').hidden=true">Fermer</button></div>`;
  $('#printArea').hidden=false;$('#printArea').scrollTop=0;
}
document.addEventListener('click',e=>{
  const f=e.target.closest('[data-fac]');if(f){e.preventDefault();e.stopPropagation();const i=inv.find(x=>x.k===f.dataset.fac);if(i)printFac(i);return}
},true);

/* ---------- Icônes : un seul jeu d'icônes dessinées à la place des emojis des boutons et titres ---------- */
const ICO={
  '📦':'<path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
  '💎':'<path d="M6 3h12l4 6-10 12L2 9z"/><path d="M2 9h20M12 21L8 9l4-6 4 6-4 12"/>',
  '🎯':'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  '🧺':'<path d="M4 10h16l-1.6 9.2a1 1 0 0 1-1 .8H6.6a1 1 0 0 1-1-.8z"/><path d="M8 10l3-6M16 10l-3-6M9 14v3M15 14v3"/>',
  '📚':'<path d="M4 19V5a1 1 0 0 1 1-1h4v16H5a1 1 0 0 1-1-1z"/><path d="M9 4h4v16H9M15 5l3.5-1 3 15-3.5 1z"/>',
  '🛒':'<circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2 3h3l2.6 12.4a1 1 0 0 0 1 .8h9.6a1 1 0 0 0 1-.8L21 7H6"/>',
  '📒':'<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/>',
  '💶':'<path d="M18 7a6 6 0 1 0 0 10"/><path d="M4 10h9M4 14h9"/>',
  '📝':'<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/>',
  '✏':'<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/>',
  '🧾':'<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
  '📋':'<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4h6v3H9z"/>',
  '🛍':'<path d="M5 8h14l-1 13H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
  '🏷':'<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.3"/>',
  '📷':'<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  '🖨':'<path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/>',
  '⬇':'<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  '↻':'<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>',
  '＋':'<path d="M12 5v14M5 12h14"/>',
  '✓':'<path d="M5 12.5l4.5 4.5L19 7"/>',
  '⚠':'<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/>',
  '👤':'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  '☀':'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/>',
  '🌙':'<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  '😴':'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  '📊':'<path d="M4 20h16M7 16v-5M12 16V6M17 16v-8"/>',
  '🔍':'<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
  '🌍':'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  '↩':'<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
  '👥':'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6.5 6.5 0 0 1 3.5 6"/>',
  '🔗':'<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
};
Object.assign(ICO,{
  '📸':ICO['📷'],'🔄':'<path d="M4 9h14l-3.5-3.5M20 15H6l3.5 3.5"/>','🖼️':'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="M4 18l5.5-5 4 3.5L16 14l5 4"/>','🌐':ICO['🌍'],
  '📜':'<path d="M7 3h10a2 2 0 0 1 2 2v16H9a2 2 0 0 1-2-2z"/><path d="M7 7H4v2h3M11 8h4M11 12h4M11 16h2"/>',
  '🚚':'<path d="M2 6h12v10H2zM14 10h4l4 3v3h-8z"/><circle cx="7" cy="17.5" r="2"/><circle cx="17.5" cy="17.5" r="2"/>',
  '📬':'<path d="M3 7h18v12H3z"/><path d="M3 8l9 6 9-6"/>',
  '🤝':'<path d="M4 5h16v11H11l-4 4v-4H4z"/><path d="M8 9h8M8 12h5"/>',
  '🔒':'<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  '📴':'<path d="M3 3l18 18M8.5 16a5 5 0 0 1 7 0M5 12.5a10 10 0 0 1 4-2.4M19 12.5a10 10 0 0 0-5-2.7M12 19.5v.1"/>',
  '📁':'<path d="M3 6h6l2 2h10v11H3z"/>',
  '📈':'<path d="M3 17l6-6 4 4 8-9"/><path d="M15 6h6v6"/>',
  '📉':'<path d="M3 7l6 6 4-4 8 9"/><path d="M15 18h6v-6"/>',
  '⭐':'<path d="M12 3l2.8 5.9 6.2.8-4.6 4.4 1.2 6.4-5.6-3.1-5.6 3.1 1.2-6.4L3 9.7l6.2-.8z"/>',
  '👁':'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  '💬':'<path d="M4 5h16v11H10l-4 4v-4H4z"/>',
  '🏢':'<path d="M5 21V4h10v17M15 9h4v12M3 21h18M8 8h4M8 12h4M8 16h4"/>',
  '☁':'<path d="M7 19a5 5 0 0 1-.5-10A6 6 0 0 1 18 10.5 4.3 4.3 0 0 1 17.500 19z"/>',
  '🔔':'<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>',
  '⚙':'<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
});
const icoSvg=k=>`<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICO[k]}</svg>`;
const ICK=Object.keys(ICO);
function iconize(root){
  for(const el of (root||document).querySelectorAll('button,a,h2,h3,.ic,.ti,.tdH,.sd,.hb .k,.setMenu i,.phMiss,.owned b,.phGal b')){
    const t=el.firstChild;if(!t||t.nodeType!==3)continue;
    const s=t.nodeValue.replace(/^\s+/,'');if(!s)continue;
    const k=ICK.find(x=>s.startsWith(x));if(!k)continue;
    const rest=s.slice(k.length).replace(/^️/,'').replace(/^\s+/,'');
    const sp=document.createElement('span');sp.className='ico';sp.innerHTML=icoSvg(k);if(!rest&&el.childNodes.length===1)sp.classList.add('solo');
    t.nodeValue=rest;el.insertBefore(sp,t);
  }
}
let icoQ=false;
new MutationObserver(()=>{if(icoQ)return;icoQ=true;requestAnimationFrame(()=>{icoQ=false;iconize()})}).observe(document.body,{childList:true,subtree:true,characterData:true});
iconize();

/* ---------- Reçu groupé : plusieurs ventes pour un même acheteur ---------- */
function facNoGroup(items){
  const same=items.every(x=>x.fac&&x.fac===items[0].fac);if(same)return items[0].fac;
  const y=new Date().getFullYear(),pre='R'+y+'-';
  const n=1+Math.max(0,...inv.filter(x=>x.fac&&x.fac.startsWith(pre)).map(x=>+x.fac.slice(pre.length)||0));
  const no=pre+String(n).padStart(4,'0');for(const i of items){i.fac=no;i.u=Date.now()}saveInv();return no;
}
function facGroupHTML(items,buyer){
  const no=items[0].fac,d=new Date(Math.max(...items.map(i=>i.d||i.t))),tot=items.reduce((a,i)=>a+(i.sp||0)*i.q,0);
  const pl=[...new Set(items.map(i=>i.plat).filter(Boolean))].join(', ');
  return `<div class="bon">
  <div class="bh"><div>${brand.logo?`<img src="${esc(brand.logo)}" alt="">`:''}<b>${esc(brandName())}</b><div>${esc(brand.addr||'')}</div><div>${esc(brand.contact||'')}</div></div>
  <div class="br"><h1>REÇU DE VENTE</h1><div>N° <b>${esc(no)}</b></div><div>Date : ${d.toLocaleDateString('fr-FR')}</div>${pl?`<div>Vente via ${esc(pl)}</div>`:''}</div></div>
  <div class="bs"><b>Acheteur</b><div>${esc(buyer||'Particulier')}</div></div>
  <div class="tw"><table><thead><tr><th>Désignation</th><th>Langue</th><th>Série · n°</th><th>État</th><th>Qté</th><th>Prix unitaire</th><th>Total</th></tr></thead><tbody>
  ${items.map(i=>`<tr><td>Carte Pokémon ${esc(i.fr||i.n)}${i.lab?' ('+esc(i.lab)+')':''}${i.gr?' — gradée '+esc(i.gr.co+' '+i.gr.n):''}</td><td>${LANGS[i.lang]?.code||''}</td><td>${esc(i.lang==='ja'?i.sid:i.sn)} · ${esc(i.pr||i.no)}</td><td>${esc(i.gr?'—':(i.et||'NM'))}</td><td>${i.q}</td><td>${eur(i.sp)}</td><td><b>${eur((i.sp||0)*i.q)}</b></td></tr>`).join('')}
  </tbody><tfoot><tr><td colspan="5">TOTAL (${items.reduce((a,i)=>a+i.q,0)} carte${items.reduce((a,i)=>a+i.q,0)>1?'s':''})</td><td></td><td><b>${eur(tot)}</b></td></tr></tfoot></table></div>
  <p class="bm">${items.every(i=>shOf(i)==='paid')?`Paiement reçu${pl?' via '+esc(pl):''}.`:'Paiement en attente.'}</p></div>`;
}
function printFacGroup(items){
  const buyers=[...new Set(items.map(i=>i.buyer).filter(Boolean))];
  let buyer=buyers[0]||'';
  if(buyers.length>1){const b=prompt('Plusieurs acheteurs dans la sélection. Nom de l\'acheteur sur le reçu :',buyers[0]);if(b===null)return;buyer=b.trim()}
  facNoGroup(items);for(const i of items)if(buyer&&!i.buyer)i.buyer=buyer;saveInv();
  $('#printArea').innerHTML=facGroupHTML(items,buyer)+`<div class="noprint pbtn"><button class="primary" onclick="window.print()">🖨 Imprimer / Enregistrer en PDF</button><button class="close" onclick="document.getElementById('printArea').hidden=true">Fermer</button></div>`;
  $('#printArea').hidden=false;$('#printArea').scrollTop=0;
}
document.addEventListener('click',e=>{
  if(e.target.closest('#fselOn')){isf.fsel=!isf.fsel;fsel.clear();invList();return}
  const c=e.target.closest('[data-fsel]');if(c){e.preventDefault();e.stopPropagation();const k=c.dataset.fsel;fsel.has(k)?fsel.delete(k):fsel.add(k);c.classList.toggle('on',fsel.has(k));const b=$('#fselGo');if(b){b.disabled=!fsel.size;b.textContent=`🧾 Créer le reçu (${fsel.size} vente${fsel.size>1?'s':''})`}return}
  if(e.target.closest('#fselGo')){const items=SOLD().filter(i=>fsel.has(i.k));if(!items.length)return;isf.fsel=false;fsel.clear();invList();printFacGroup(items)}
},true);

/* ---------- Fichier contacts : vendeurs (bons de rachat) et acheteurs (ventes) ---------- */
function contacts(){
  const S=new Map(),B=new Map();
  for(const b of reg){const k=fold((b.seller.pre+' '+b.seller.nom).trim());if(!k)continue;const c=S.get(k)||{k,name:`${b.seller.pre} ${b.seller.nom.toUpperCase()}`,tel:'',adr:'',n:0,tot:0,last:0,items:[]};
    c.n+=b.items.reduce((a,x)=>a+x.q,0);c.tot+=b.total;c.last=Math.max(c.last,b.d);c.tel=c.tel||b.seller.tel||'';c.adr=c.adr||b.seller.adr||'';c.items.push(b);S.set(k,c)}
  for(const i of SOLD()){if(!i.buyer)continue;const k=fold(i.buyer.trim());const c=B.get(k)||{k,name:i.buyer.trim(),n:0,tot:0,due:0,last:0,items:[]};
    c.n+=i.q;c.tot+=(i.sp||0)*i.q;c.due+=netDue(i);c.last=Math.max(c.last,i.d||i.t);c.items.push(i);B.set(k,c)}
  const so=(a,b)=>b.last-a.last;return {S:[...S.values()].sort(so),B:[...B.values()].sort(so)};
}
function contactsList(){
  const {S,B}=contacts(),q=fold(isf.q.trim()),f=c=>!q||fold(c.name+' '+(c.tel||'')).includes(q);
  const s=S.filter(f),b=B.filter(f);
  $('#iTot').innerHTML=`<span>Vendeurs (tes rachats)</span><b>${S.length}</b><span>Acheteurs (tes ventes)</span><b>${B.length}</b><span>Clients fidèles (2 fois ou plus)</span><b>${[...S,...B].filter(c=>c.items.length>1).length}</b>`;
  const row=(c,t)=>`<div class="it"><button class="lnk" data-ct="${t}|${esc(c.k)}"><span class="cAv">${esc(c.name.trim()[0]||'?').toUpperCase()}</span><div class="b"><div class="nm">${esc(c.name)}${c.items.length>1?' <span class="ic s-vente">fidèle</span>':''}</div><div class="st">${c.items.length} ${t==='S'?'rachat':'achat'}${c.items.length>1?'s':''} · ${c.n} carte${c.n>1?'s':''} · dernier le ${new Date(c.last).toLocaleDateString('fr-FR')}</div>${c.tel?`<div class="st">${esc(c.tel)}</div>`:''}</div><div class="p"><b>${eur(c.tot)}</b><span class="${t!=='S'&&c.due>0?'midc':'sub'}">${t==='S'?'payé':c.due>0?'à encaisser '+eur(c.due):'encaissé'}</span></div></button></div>`;
  $('#iList').innerHTML=(s.length||b.length)?`${s.length?`<div class="grp">Vendeurs · ils t'ont vendu des cartes</div>${s.map(c=>row(c,'S')).join('')}`:''}${b.length?`<div class="grp">Acheteurs · ils t'ont acheté des cartes</div>${b.map(c=>row(c,'B')).join('')}`:''}`
    :'<div class="msg">Aucun contact pour l\'instant.<br>Les vendeurs viennent de tes <b>bons de rachat</b>, les acheteurs du champ « Acheteur » quand tu enregistres une vente.</div>';
}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-ct]');if(!b)return;e.preventDefault();e.stopPropagation();
  const [t,k]=b.dataset.ct.split('|'),{S,B}=contacts(),c=(t==='S'?S:B).find(x=>x.k===k);if(!c)return;
  gSheet(`<h2>${t==='S'?'📦':'💶'} ${esc(c.name)}</h2><div class="small" style="margin:-6px 0 10px">${t==='S'?'Vendeur':'Acheteur'} · ${c.items.length} transaction${c.items.length>1?'s':''} · ${eur(c.tot)}${c.tel?' · '+esc(c.tel):''}${c.adr?'<br>'+esc(c.adr):''}</div>
  ${t==='S'?c.items.map(x=>`<div class="row2"><span>Bon ${esc(x.no)} · ${new Date(x.d).toLocaleDateString('fr-FR')}<br><span class="sub">${x.items.map(y=>esc(y.fr||y.n)).slice(0,4).join(', ')}${x.items.length>4?'…':''}</span></span><button class="lnk2" data-bonk="${esc(x.k)}">${eur(x.total)} ›</button></div>`).join('')
  :c.items.map(x=>`<div class="row2"><span>${esc(x.fr||x.n)} <span class="sub">${esc(x.pr||'')} · ${new Date(x.d||x.t).toLocaleDateString('fr-FR')}${x.plat?' · '+esc(x.plat):''}</span></span><b>${eur((x.sp||0)*x.q)}</b></div>`).join('')}
  <button class="close" data-gclose="1">Fermer</button>`);
},true);
document.addEventListener('click',e=>{const b=e.target.closest('[data-bonk]');if(b){const x=reg.find(r=>r.k===b.dataset.bonk);if(x){gClose();printBon(x)}}});

/* ---------- Étiquettes de prix (toploaders, stand, boutique) ---------- */
let labOpt=Object.assign({fmt:'a4',what:'vente',qr:true,brand:true},ls.get('labOpt',{}));
let QRL=null;
function loadQR(){return QRL||(QRL=new Promise((ok,ko)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js';s.onload=()=>ok(window.qrcode);s.onerror=()=>{QRL=null;ko()};document.head.appendChild(s)}))}
const labPrice=i=>{const p=saleP(i);return p==null?null:Math.ceil(p*2)/2};
function labItems(){
  const base=STK().filter(i=>stOf(i)!=='garde');
  return labOpt.what==='vente'?base.filter(i=>stOf(i)==='vente'):labOpt.what==='aff'?(lastInvIt||base):base;
}
function labSheet(){
  const n=labItems().reduce((a,i)=>a+i.q,0);
  const ch=(k,opts)=>`<div class="chips wrap">${opts.map(([v,l])=>`<button data-lab="${k}" data-lv="${v}" class="${labOpt[k]===v?'on':''}">${l}</button>`).join('')}</div>`;
  gSheet(`<h2>🏷️ Étiquettes de prix</h2>
  <div class="small" style="margin:-6px 0 10px">Planche à imprimer (ou PDF) avec le nom, la série, le numéro, la langue, l'état et ton prix de vente. Le QR code ouvre la fiche Cardmarket de la carte : ton client voit la cote officielle.</div>
  <div class="edsec">Cartes</div>${ch('what',[['vente','En vente'],['tout','Tout mon stock (hors collection)'],['aff','Cartes affichées dans la liste']])}
  <div class="edsec">Format</div>${ch('fmt',[['a4','Planche A4 (21 étiquettes 70 × 42 mm)'],['tl','Petites (toploader, 56 × 25 mm)']])}
  <label class="chk"><input type="checkbox" id="labQr" ${labOpt.qr?'checked':''}> QR code vers Cardmarket</label>
  <label class="chk"><input type="checkbox" id="labBr" ${labOpt.brand?'checked':''}> Mon nom</label>
  <button class="addInv" id="labGo" ${n?'':'disabled'}>🖨 Créer ${n} étiquette${n>1?'s':''}</button>
  <button class="close" data-gclose="1">Fermer</button>`);
}
async function labPrint(){
  const it=labItems();let qr=null;
  if(labOpt.qr){try{qr=await loadQR()}catch(e){toast('QR codes indisponibles (réseau) : étiquettes sans QR')}}
  const one=i=>{const p=labPrice(i);let q='';
    if(qr&&i.pid){const g=qr(0,'M');g.addData(cmLink(i.pid,i.n));g.make();q=`<div class="lq">${g.createSvgTag({cellSize:2,margin:0,scalable:true})}</div>`}
    return `<div class="lab">${q}<div class="lt">${labOpt.brand&&brand.name?`<div class="lb">${esc(brand.name)}</div>`:''}<div class="ln">${esc(i.lang==='ja'&&i.fr?i.fr:i.n)}</div>
      <div class="ls">${esc(i.lang==='ja'?i.sid:i.sn)} · ${esc(i.pr||i.no)} · ${LANGS[i.lang]?.code||''}${i.lab?' · '+esc(i.lab):''}</div>
      <div class="lf"><span>${i.gr?esc(i.gr.co+' '+i.gr.n):esc(i.et||'NM')}</span><b>${p!=null?eur(p):'—'}</b></div></div></div>`};
  const all=[];for(const i of it)for(let k=0;k<i.q;k++)all.push(one(i));
  $('#printArea').innerHTML=`<div class="labs ${labOpt.fmt}">${all.join('')}</div><div class="noprint pbtn"><button class="primary" onclick="window.print()">🖨 Imprimer / Enregistrer en PDF</button><button class="close" onclick="document.getElementById('printArea').hidden=true">Fermer</button></div>`;
  gClose();$('#printArea').hidden=false;$('#printArea').scrollTop=0;
}
document.addEventListener('click',e=>{
  if(e.target.closest('#iLab')){labSheet();return}
  const b=e.target.closest('[data-lab]');if(b){labOpt[b.dataset.lab]=b.dataset.lv;ls.set('labOpt',labOpt);labSheet();return}
  if(e.target.closest('#labGo')){labPrint()}
});
document.addEventListener('change',e=>{if(e.target.id==='labQr'){labOpt.qr=e.target.checked;ls.set('labOpt',labOpt)}if(e.target.id==='labBr'){labOpt.brand=e.target.checked;ls.set('labOpt',labOpt)}});


/* ---------- Courbe du prix sur 3 mois (historique enregistré chaque nuit par PokéAlex) ---------- */
const HIST=new Map();
function loadHist(sid){if(!HIST.has(sid))HIST.set(sid,getJSON('data/h-'+sid.replace(/[^a-zA-Z0-9._-]/g,'_')+'.json?d='+dayKey(),1,15000).catch(()=>null));return HIST.get(sid)}
function histHTML(days,a){
  const pts=a.map((y,i)=>[i,y]).filter(p=>p[1]>0).slice(-92);
  if(pts.length<7)return '';
  const ys=pts.map(p=>p[1]),mn=Math.min(...ys),mx=Math.max(...ys),W=300,H=74,pad=6,i0=pts[0][0],i1=pts[pts.length-1][0];
  const X=i=>pad+(i-i0)/(i1-i0||1)*(W-2*pad),Y=y=>mx===mn?H/2:H-pad-(y-mn)/(mx-mn)*(H-2*pad);
  const ch=ys[ys.length-1]/ys[0]-1,col=ch>=0.02?'var(--ok)':ch<=-0.02?'var(--bad)':'var(--mut)';
  const d=k=>new Date(days[k]).toLocaleDateString('fr-FR',{day:'numeric',month:'short'});
  const line=pts.map(p=>X(p[0]).toFixed(1)+','+Y(p[1]).toFixed(1)).join(' ');
  return `<div class="spark"><div class="k">Prix sur ${Math.round((i1-i0))} jours <b style="color:${col}">${ch>=0?'+':''}${Math.round(ch*100)} %</b> <span class="sub">(relevé chaque nuit)</span></div>
  <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><polygon fill="${col}" opacity=".12" points="${X(i0)},${H} ${line} ${X(i1)},${H}"/><polyline fill="none" stroke="${col}" stroke-width="2.2" stroke-linejoin="round" points="${line}"/></svg>
  <div class="spl"><span>${d(i0)}<b>${eur(ys[0])}</b></span><span>plus bas<b>${eur(mn)}</b></span><span>plus haut<b>${eur(mx)}</b></span><span>${d(i1)}<b>${eur(ys[ys.length-1])}</b></span></div></div>`;
}
function fillHists(){
  document.querySelectorAll('.histBox:not([data-done])').forEach(async el=>{
    el.dataset.done=1;const h=await loadHist(el.dataset.sid),a=h?.p?.[el.dataset.hist];
    if(!a)return;const x=histHTML(h.days,a);if(x&&el.isConnected)el.innerHTML=x;
  });
}
new MutationObserver(()=>requestAnimationFrame(()=>{fillHists();document.querySelectorAll('.card[data-tb=l] .lvBox:not([data-done])').forEach(langVersions);document.querySelectorAll('.card[data-tb=h] .phBox:not([data-done])').forEach(privHist)})).observe(document.body,{childList:true,subtree:true});


/* ---------- Fiche à onglets : Prix · Historique · Langues · Infos ---------- */
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-ctab]');if(!b)return;const card=b.closest('.card');if(!card)return;
  const st=CS.get(card.dataset.id),t=b.dataset.ctab;if(st)st.ctab=t;card.dataset.tb=t;
  if(t==='l')langVersions(card.querySelector('.lvBox'));
  if(t==='h')privHist(card.querySelector('.phBox'));
});
/* Historique de tes cartes (stock + recherchées), relevé chaque nuit dans ton dépôt privé (180 jours) */
let PH=null;
async function loadPH(){
  if(PH)return PH;const c=ls.get('phC',null);if(c&&Date.now()-c.t<6*36e5)return PH=c.d;
  if(!sync.on||!sync.token)return PH={};
  try{const r=await ghApi('history.json',{headers:{Accept:'application/vnd.github.raw'}});PH=r.ok?await r.json():{};try{ls.set('phC',{t:Date.now(),d:PH})}catch(e){}}catch(e){PH={}}
  return PH;
}
async function privHist(el){
  if(!el||el.dataset.done||!el.dataset.ph)return;el.dataset.done=1;
  const H=await loadPH(),a=H?.h?.[el.dataset.ph];if(!a||a.filter(x=>x>0).length<2)return;
  const d0=Date.parse(H.d0),days=a.map((_,i)=>new Date(d0+i*864e5).toISOString().slice(0,10));
  const x=histHTML(days,a.map(v=>v||0)),pub=el.closest('.ctp')?.querySelector('.histBox .spark');
  if(x&&el.isConnected&&(!pub||pub.textContent.includes('moyennes')))el.innerHTML=x.replace('(relevé chaque nuit)','(ton suivi privé, chaque nuit)');
}
/* La même carte dans les autres langues (FR · JAP · EN) avec son prix */
const LIDX={};
function langIdx(l){if(MEM[l])return Promise.resolve(MEM[l]);return LIDX[l]||(LIDX[l]=getJSON('data/index'+(l==='fr'?'':'-'+l)+'.json?d='+dayKey(),2,30000).then(d=>{d.lang=l;return d}).catch(()=>null))}
const cmPrice=d=>{const c=d?.pricing?.cardmarket;if(!c)return null;const v=[c.trend,c.avg7,c.avg30].filter(x=>x>0).sort((a,b)=>a-b);return v.length?v[Math.floor(v.length/2)]:null};
async function langVersions(el){
  if(!el||el.dataset.done)return;el.dataset.done=1;
  const id=el.dataset.lv,o=byId.get(id),st=CS.get(id);if(!o||!st){el.innerHTML='<div class="small">Indisponible.</div>';return}
  const d0=decide(st.vs[st.sel],st),p0=d0?.price??null;
  el.innerHTML='<div class="small">Recherche de la même carte dans les autres langues…</div><div class="spin sm"></div>';
  const targets=Object.keys(LANGS).filter(l=>l!==LANG),out=[];
  if(LANG==='ja'||targets.includes('ja'))await loadJPN();
  const myName=LANG==='ja'?(jpFr(o.n)||''):o.n,mySig=await refSig(o).catch(()=>null);
  for(const t of targets){
    const D=await langIdx(t);if(!D){out.push({t,none:'base indisponible'});continue}
    let cand=[];
    const sidOf=c=>c[0].slice(0,c[0].length-String(c[1]).length-1);
    if(LANG!=='ja'&&t!=='ja'){const r=D.cards.find(c=>c[0]===id);if(r)cand=[r]}
    if(!cand.length){
      const nmOf=c=>t==='ja'?(jpFr(c[2])||''):c[2],full=fold2(myName||''),key=fold2((myName||'').replace(/[-\s]?(ex|gx|v|vmax|vstar)$/i,''));
      const rel=c=>(D.sets?.[c[0].slice(0,c[0].length-String(c[1]).length-1)]?.rel)||0;
      if(full.length>=3)cand=D.cards.filter(c=>fold2(nmOf(c))===full);
      if(!cand.length&&key.length>=3)cand=D.cards.filter(c=>fold2(nmOf(c).replace(/[-\s]?(ex|gx|v|vmax|vstar)$/i,''))===key);
      cand=cand.sort((a,b)=>rel(b)-rel(a)).slice(0,40);
    }
    // même illustration = même carte : on classe par ressemblance de l'image
    const S=D.sets||{},objs=cand.map(c=>{const sid=sidOf(c),se=S[sid]?.se;return {id:c[0],no:c[1],n:c[2],sid,lang:t,image:typeof c[3]==='string'?c[3]:c[3]&&se?`https://assets.tcgdex.net/${t}/${se}/${sid}/${c[1]}`:null,sn:S[sid]?.n||sid}});
    if(mySig&&objs.length>1){const sc=await Promise.all(objs.map(async x=>{try{for(const u of photos({id:x.id,no:x.no,sid:x.sid,image:x.image,lang:t})){try{const im=await loadImgCors(u);return {x,s:bestSim([sigOf(im,0,0,im.naturalWidth,im.naturalHeight)],mySig)}}catch(e){}}}catch(e){}return {x,s:-1}}));
      sc.sort((a,b)=>b.s-a.s);const good=sc.filter(z=>z.s>=.45);
      out.push(good.length?{t,list:good.slice(0,3).map(z=>({...z.x,sim:z.s}))}:{t,list:[],other:cand.length})}
    else out.push({t,list:objs.slice(0,3).map(x=>({...x,sim:objs.length===1&&cand.length===1&&LANG!=='ja'&&t!=='ja'?1:null}))});
  }
  // prix de chaque version trouvée
  for(const g of out)for(const x of g.list||[]){try{const v=await fetchCard(x.id,x.t||g.t);x.p=cmPrice(v?.d)}catch(e){x.p=null}}
  if(!el.isConnected)return;
  const row=(g,x,i)=>`<button class="lvR${i?' alt':''}" data-lvopen="${esc(g.t+'|'+x.id)}">${imgTag({id:x.id,no:x.no,sid:x.sid,image:x.image,lang:g.t})}<span class="b"><b>${LANGS[g.t].flag} ${esc(x.n)}</b><span class="sub">${esc(x.sn)} · ${esc(x.no)}${x.sim!=null&&x.sim<1?` · image ${Math.max(0,Math.round(x.sim*100))} %`:''}</span></span><span class="p"><b>${x.p!=null?eur(x.p):'—'}</b>${x.p!=null&&p0?`<em class="${x.p<p0?'g':'o'}">${x.p<p0?'':'+'}${eur(x.p-p0)}</em>`:''}</span></button>`;
  el.innerHTML=`<div class="lvH"><span>${L().flag} ${L().code} (cette fiche)</span><b>${p0!=null?eur(p0):'—'}</b></div>`+out.map(g=>g.none?`<div class="small">${LANGS[g.t].flag} ${LANGS[g.t].code} : ${g.none}</div>`:g.list.length?`<div class="lvG">${g.list.map((x,i)=>row(g,x,i)).join('')}</div>`:`<div class="small">${LANGS[g.t].flag} ${LANGS[g.t].code} : ${g.other?`${g.other} carte${g.other>1?'s':''} « ${esc(myName)} », mais aucune avec la même illustration.`:'pas trouvée sous ce nom.'} <button class="lnk2" data-lvname="${esc(g.t+'|'+myName)}">Chercher par nom en ${LANGS[g.t].code}</button></div>`).join('')+
  `<div class="small" style="margin-top:8px">Même carte retrouvée par le numéro (FR ↔ EN) ou par le nom et l'illustration (JAP). Prix : médiane Cardmarket. Écart par rapport à cette fiche.</div>`;
}
document.addEventListener('click',e=>{const n=e.target.closest('[data-lvname]');if(n){const [l,q]=n.dataset.lvname.split('|');setLang(l);setTimeout(()=>{$('#nameBtn').click();setTimeout(()=>{$('#nameIn').value=q;nameSearch()},100)},400);return}const b=e.target.closest('[data-lvopen]');if(!b)return;const [l,id]=b.dataset.lvopen.split('|');if(l!==LANG){setLang(l);setTimeout(()=>showCard(id,l),400)}else showCard(id,l)});
/* ---------- Règle de prix de vente automatique ---------- */
function saleUI(){
  const b=$('#saleBox');if(!b)return;
  const man=STK().filter(i=>i.vp!=null).length;
  b.innerHTML=`<div class="small">Sans prix saisi à la main, chaque carte de ton stock est mise en vente à <b>la cote × le % de son état</b>, et suit la cote chaque jour.</div>
  <label class="chk"><input type="checkbox" id="srOn" ${saleRule.on?'checked':''}> Ne jamais vendre sous le prix payé + une marge minimum (frais Vinted compris)</label>
  <label class="edl">Marge minimum<div class="eu"><input id="srMm" inputmode="decimal" value="${saleRule.mm}"><span>%</span></div></label>
  <div class="small">Ex. carte payée 10 € avec ${saleRule.mm} % : prix de vente d'au moins ${eur(floorP({paid:10})??10)}.</div>
  ${man?`<button class="sec" id="srReset" style="width:100%">Remettre les ${man} prix saisis à la main en automatique</button>`:''}
  <label class="chk"><input type="checkbox" id="phReqOn" ${phReq()?'checked':''}> 📸 Photos recto + verso obligatoires avant de mettre une carte en vente</label>`;
}
document.addEventListener('change',e=>{
  if(e.target.id==='srOn'){saleRule.on=e.target.checked;ls.set('saleRule',saleRule);saleUI()}
  if(e.target.id==='phReqOn'){ls.set('phObl',e.target.checked);saleUI();if(tab==='inv')invList()}
  if(e.target.id==='srMm'){const v=parseEur(e.target.value);if(v!=null&&v>=0&&v<500){saleRule.mm=v;ls.set('saleRule',saleRule)}saleUI()}
});
document.addEventListener('click',e=>{const b=e.target.closest('#srReset');if(!b)return;
  if(!b.classList.contains('arm')){b.classList.add('arm');b.textContent='Confirmer : tous les prix redeviennent automatiques';return}
  let n=0;for(const i of STK())if(i.vp!=null){delete i.vp;i.u=Date.now();n++}saveInv();saleUI();toast(`✓ ${n} prix repassés en automatique`)});

/* ---------- Rentabilité par lieu d'achat ---------- */
function srcHTML(){
  const all=inv.filter(i=>i.paid!=null),by=new Map();
  for(const i of all){const k=i.src||'Non renseigné';const x=by.get(k)||{k,bq:0,paid:0,sq:0,rev:0,cost:0,ben:0,days:[]};
    x.bq+=i.q;x.paid+=i.paid*i.q;
    if(i.st==='vendu'){x.sq+=i.q;x.rev+=(i.sp||0)*i.q;x.cost+=i.paid*i.q;x.ben+=profit(i);if(i.d&&i.t)x.days.push((i.d-i.t)/864e5)}
    by.set(k,x)}
  const L=[...by.values()].sort((a,b)=>b.ben-a.ben||b.paid-a.paid);
  if(!L.length)return '';
  return `<div class="statB"><h3>📊 Rentabilité par lieu d'achat</h3>
  <div class="srcT"><div class="h"><span>Lieu</span><span>Acheté</span><span>Vendu</span><span>Bénéfice</span><span>Marge</span><span>Délai</span></div>
  ${L.map(x=>`<div><span>${esc(x.k)}</span><span>${x.bq}<i class="mb"> achetée${x.bq>1?'s':''}</i> · ${eur(x.paid)}</span><span>${x.sq}<i class="mb"> vendue${x.sq>1?'s':''}</i></span><b class="${x.ben>=0?'okc':'koc'}">${x.sq?eur(x.ben):'—'}</b><span><i class="mb">marge </i>${x.cost?Math.round(x.ben/x.cost*100)+' %':'—'}</span><span>${x.days.length?Math.round(x.days.reduce((a,b)=>a+b,0)/x.days.length)+' j':'—'}</span></div>`).join('')}</div>
  <div class="small">Renseigne « Acheté où ? » dans chaque carte (rempli tout seul pour les lots et les bons de rachat) pour savoir où tu fais vraiment ta marge.</div></div>`;
}


/* ---------- Stock : filtres repliés sur téléphone ---------- */
let fltOpen=false;
function fltUI(){const p=$('#iFltP'),b=$('#iFlt');if(!p||!b)return;
  const n=(isf.lang&&isf.lang!=='all'?1:0)+(isf.st&&isf.st!=='all'?1:0)+(isf.cl&&isf.cl!=='all'?1:0);
  p.classList.toggle('open',fltOpen);b.classList.toggle('on',fltOpen||n>0);b.innerHTML=`Filtres${n?` <b>${n}</b>`:''} ${fltOpen?'▴':'▾'}`;
  b.hidden=!['stock','sold'].includes(isf.mode)}
document.addEventListener('click',e=>{if(e.target.closest('#iFlt')){fltOpen=!fltOpen;fltUI()}});

/* ---------- Catalogue : toutes les séries et toutes leurs cartes ---------- */
let catQ='';
const natNo=(a,b)=>String(a.no).localeCompare(String(b.no),'en',{numeric:true});
function catSets(){
  const n=new Map();for(const o of byId.values())n.set(o.sid,(n.get(o.sid)||0)+1);
  return [...n].map(([sid,c])=>({sid,c,S:setOf(sid)})).sort((a,b)=>(b.S.rel||0)-(a.S.rel||0)||a.sid.localeCompare(b.sid));
}
async function catSheet(sid){
  if($('#gSheet').hidden)gSheet('<div class="spin"></div>');
  await loadDB();
  if(!sid){
    const q=catQ.trim().toLowerCase(),all=catSets();
    const list=q?all.filter(x=>(x.S.n+' '+(x.S.en||'')+' '+x.sid+' '+(x.S.ab||'')).toLowerCase().includes(q)):all;
    const nb=all.reduce((a,x)=>a+x.c,0);
    gSheet(`<h2>📚 Toutes les séries ${L().flag}</h2>
    <div class="small" style="margin:-6px 0 10px">${all.length} séries · ${nb.toLocaleString('fr-FR')} cartes ${L().adjs} dans l'app. Touche une série pour voir toutes ses cartes.</div>
    <input id="catQ" class="catQ" placeholder="Chercher une série (nom, code…)" value="${esc(catQ)}" autocomplete="off">
    <div class="catList">${list.map(x=>{const y=x.S.rel?new Date(x.S.rel).getFullYear():'';const comp=x.S.of&&x.c<x.S.of;
      return `<button data-cat="${esc(x.sid)}"><b>${esc(x.S.n||x.sid)}</b><span>${esc(x.S.ab||x.sid)}${y?' · '+y:''} · ${x.c} carte${x.c>1?'s':''}${x.S.of?' (numérotées sur '+x.S.of+')':''}${comp?' <i class="warnI">incomplète</i>':''}</span></button>`}).join('')||'<div class="small">Aucune série trouvée.</div>'}</div>
    <button class="close" data-gclose="1">Fermer</button>`);
    return;
  }
  const S=setOf(sid),cards=[...byId.values()].filter(o=>o.sid===sid).sort(natNo);
  gSheet(`<button class="catBack" data-cat="">‹ Toutes les séries</button>
    <h2>${esc(S.n||sid)}</h2>
    <div class="small" style="margin:-6px 0 10px">${esc(S.ab||sid)}${S.rel?' · sortie '+new Date(S.rel).toLocaleDateString('fr-FR',{month:'long',year:'numeric'}):''} · ${cards.length} carte${cards.length>1?'s':''}${S.of?' (numérotées sur '+S.of+')':''}. Touche une carte pour voir son prix.</div>
    <div class="catCards">${cards.map(o=>`<button data-catc="${esc(o.id)}">${imgTag(imgObj(o),'ci')}<span class="cn">${esc(o.no)}${S.of&&/^\d+$/.test(o.no)?'/'+String(S.of).padStart(String(o.no).length,'0'):''}</span><span class="cnm">${esc(o.n)}${o.fr?`<i>${esc(o.fr)}</i>`:''}${o.lim||o.ens?'<i class="sup">ajoutée</i>':''}</span></button>`).join('')}</div>
    <button class="close" data-gclose="1">Fermer</button>`);
  $('#gIn').scrollTop=0;
}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-cat]');if(b){e.preventDefault();e.stopPropagation();catSheet(b.dataset.cat);return}
  const c=e.target.closest('[data-catc]');if(c){e.preventDefault();e.stopPropagation();$('#gSheet').hidden=true;showCard(c.dataset.catc)}
},true);
document.addEventListener('input',e=>{if(e.target.id==='catQ'){catQ=e.target.value;const pos=e.target.selectionStart;catSheet('').then(()=>{const i=$('#catQ');if(i){i.focus();i.setSelectionRange(pos,pos)}})}});

/* ---------- Chasse aux cartes gradées pas chères (annonces eBay en cours) ---------- */
const HUNT0={game:'pokemon',lang:'',cos:['PSA','PCA','CGC','Collect Aura','BGS','SGC'],min:'9',max:'10',lo:'',type:'bin',loc:'fr'};
let hunt=Object.assign({},HUNT0,ls.get('hunt',{}));
function huntUrl(site){
  const grades=['9','9.5','10'].filter(g=>+g>=+hunt.min);
  const ph=[];for(const c of hunt.cos)for(const g of grades)ph.push(`"${c} ${g}"`);
  const game={pokemon:'pokemon',onepiece:'"one piece"',all:'(pokemon,"one piece")'}[hunt.game]||'pokemon';
  const lang={fr:'(fr,français,francaise,french)',ja:'(jap,japonaise,japanese,jp)',en:'(eng,anglaise,english)'}[hunt.lang]||'';
  const q=`${game} ${lang} (${ph.join(',')}) -proxy -custom -metal -sticker -fake -ready -potentiel -potential -candidate -candidat -"comme neuf"`;
  const p=new URLSearchParams({_nkw:q.replace(/\s+/g,' ').trim(),_sop:'15',LH_ItemCondition:'2750'});
  if(hunt.max)p.set('_udhi',hunt.max);if(hunt.lo)p.set('_udlo',hunt.lo);
  if(hunt.type==='bin')p.set('LH_BIN','1');else if(hunt.type==='auc')p.set('LH_Auction','1');
  if(site==='ebay.com')p.set('LH_PrefLoc','2');else if(hunt.loc==='fr')p.set('LH_PrefLoc','1');else if(hunt.loc==='eu')p.set('LH_PrefLoc','3');
  return `https://www.${site}/sch/i.html?`+p.toString();
}
function vintedQ(co){
  // Vinted mélange les mots (« PSA pokemon » ramène toutes les cartes Pokémon) : on cherche la société + la note,
  // la catégorie « cartes à l'unité » fait le reste
  const g=hunt.min==='10'?' 10':hunt.min==='9.5'?' 9.5':'';
  const game=hunt.game==='onepiece'?' one piece':'';
  return (co==='gradée'?'carte gradée':co)+g+game;
}
function vintedUrl(co){
  // catégorie Vinted « Cartes à collectionner à l'unité » (4875) : évite les vêtements « PSA » et les lots
  const p=new URLSearchParams({search_text:vintedQ(co),order:'newest_first',currency:'EUR'});
  p.append('catalog[]','4875');
  if(hunt.max)p.set('price_to',hunt.max);
  const lo=Math.max(+hunt.lo||0,+(hunt.vlo??2)||0);if(lo)p.set('price_from',String(lo));
  return 'https://www.vinted.fr/catalog?'+p.toString();
}
function huntSheet(){
  const ch=(k,opts)=>`<div class="chips wrap">${opts.map(([v,l])=>`<button data-hk="${k}" data-hv="${v}" class="${hunt[k]===v?'on':''}">${l}</button>`).join('')}</div>`;
  gSheet(`<h2>💎 Chasse aux gradées</h2>
  <div class="small" style="margin:-6px 0 10px">Uniquement les annonces eBay en état <b>« Gradée »</b> (carte sous slab), de la moins chère à la plus chère (livraison comprise), pour toutes les sociétés de gradation choisies. Vérifie ensuite la cote de chaque carte avec 💎 dans la recherche.</div>
  <div class="edsec">Jeu</div>${ch('game',[['pokemon','Pokémon'],['onepiece','One Piece'],['all','Les deux']])}
  <div class="edsec">Langue des cartes</div>${ch('lang',[['','Toutes'],['fr','🇫🇷 FR'],['ja','🇯🇵 JAP'],['en','🇬🇧 EN']])}
  <div class="edsec">Sociétés de gradation</div><div class="chips wrap">${['PSA','PCA','CGC','Collect Aura','BGS','SGC'].map(c=>`<button data-hco="${c}" class="${hunt.cos.includes(c)?'on':''}">${c}</button>`).join('')}</div>
  <div class="edsec">Note minimum</div>${ch('min',[['9','9 et +'],['9.5','9.5 et +'],['10','10 uniquement']])}
  <div class="edsec">Prix (livraison non comprise)</div>
  <div class="edg2"><label>Prix max<div class="eu"><input id="hMax" inputmode="decimal" value="${esc(hunt.max)}" placeholder="10"><span>€</span></div></label><label>Prix min (facultatif)<div class="eu"><input id="hLo" inputmode="decimal" value="${esc(hunt.lo)}" placeholder="0"><span>€</span></div></label></div>
  <div class="edsec">Type d'annonce</div>${ch('type',[['bin','Achat immédiat'],['auc','Enchères'],['all','Tous']])}
  <div class="edsec">Vendeurs situés</div>${ch('loc',[['fr','En France'],['eu','En Europe'],['all','Partout']])}
  <div class="glinks">
    <a href="${esc(huntUrl('ebay.fr'))}" target="_blank" rel="noopener"><b>🔍 Voir les annonces sur eBay.fr</b><span>${hunt.cos.length} sociétés · note ${hunt.min}+ · ${hunt.lo?hunt.lo+' à ':'jusqu\'à '}${hunt.max||'∞'} €</span></a>
    <a href="${esc(huntUrl('ebay.com'))}" target="_blank" rel="noopener"><b>🌍 Voir sur eBay.com (international)</b><span>plus de choix, mais frais de port et douane possibles</span></a>
  </div>
  <div class="edsec">Sur Vinted (une recherche par société, les plus récentes d'abord)</div>
  <label class="edl">Ignorer les annonces en dessous de<div class="eu"><input id="hVlo" inputmode="decimal" value="${esc(hunt.vlo??'2')}"><span>€</span></div></label>
  <div class="small" style="margin-top:-4px">Les fausses annonces « appât » sont presque toutes à 1 € : elles disparaissent avec un minimum de 2 €.</div>
  ${(+hunt.max||99)<12?`<div class="small koc" style="margin:6px 0">⚠ Sous ${eur(+hunt.max||0)}, il n'existe quasiment pas de vraie carte gradée : faire grader une carte coûte au moins 8 à 15 € (Collect Aura, PCA) et plus de 20 € chez PSA. Tu ne trouveras surtout que des cartes « état PSA 10 » non gradées. Essaie plutôt <button class="lnk2" data-hmax="15">jusqu'à 15 €</button> ou <button class="lnk2" data-hmax="25">25 €</button>.</div>`:''}
  <div class="glinks vtl">${[...hunt.cos,'gradée'].map(c=>`<a href="${esc(vintedUrl(c))}" target="_blank" rel="noopener" data-vq="${esc(vintedQ(c))}"><b>🛍️ ${esc(c==='gradée'?'« carte gradée »':c)}</b><span>${esc(vintedQ(c))} · ${hunt.lo?hunt.lo+' à ':'jusqu\'à '}${hunt.max||'∞'} €</span></a>`).join('')}</div>
  <div class="small"><b>Le mot-clé est copié à chaque appui</b> : si l'appli Vinted s'ouvre sans l'appliquer, colle-le dans sa barre de recherche, puis mets ton prix max et trie par « Plus récents ». Vinted ne sait pas chercher plusieurs sociétés d'un coup : ouvre chaque lien, puis touche « Sauvegarder la recherche » dans Vinted pour être prévenu des nouvelles annonces. À ce prix, beaucoup d'annonces sont des cartes « état PSA 10 » non gradées : vérifie le slab et le n° de certificat sur la photo.</div>
  <div class="small">Astuce : une carte gradée à 10 € n'est intéressante que si sa cote gradée est au-dessus. Avant d'acheter, vérifie aussi le n° de certificat sur le site de la société de gradation (les fausses étiquettes existent).</div>
  <button class="close" data-gclose="1">Fermer</button>`);
}
document.addEventListener('click',e=>{
  const k=e.target.closest('[data-hk]');if(k){hunt[k.dataset.hk]=k.dataset.hv;ls.set('hunt',hunt);huntSheet();return}
  const c=e.target.closest('[data-hco]');if(c){const x=c.dataset.hco;hunt.cos=hunt.cos.includes(x)?hunt.cos.filter(y=>y!==x):[...hunt.cos,x];if(!hunt.cos.length)hunt.cos=[x];ls.set('hunt',hunt);huntSheet();return}
});
document.addEventListener('click',e=>{const v=e.target.closest('[data-vq]');if(v){try{navigator.clipboard.writeText(v.dataset.vq)}catch(_){}toast('📋 « '+v.dataset.vq+' » copié : colle-le dans Vinted si besoin')}},true);
document.addEventListener('click',e=>{const b=e.target.closest('[data-hmax]');if(b){hunt.max=b.dataset.hmax;ls.set('hunt',hunt);huntSheet()}});
document.addEventListener('change',e=>{if(e.target.id==='hVlo'){const v=parseFloat(String(e.target.value).replace(',','.'));hunt.vlo=isNaN(v)?'0':String(v);ls.set('hunt',hunt);huntSheet();return}if(e.target.id==='hMax'||e.target.id==='hLo'){const v=parseFloat(String(e.target.value).replace(',','.').replace(/[^\d.]/g,''));hunt[e.target.id==='hMax'?'max':'lo']=isNaN(v)?'':String(v);ls.set('hunt',hunt);huntSheet()}});

/* ---------- Mode client ---------- */
function applyClient(){
  document.documentElement.toggleAttribute('data-client',CLIENT);document.documentElement.toggleAttribute('data-user',USER||VIEWCLI);document.documentElement.toggleAttribute('data-lite',LITE);document.documentElement.toggleAttribute('data-ess',ESS);document.documentElement.toggleAttribute('data-viewcli',VIEWCLI);
  document.querySelectorAll('[data-client-toggle]').forEach(b=>{b.classList.toggle('on',VIEWCLI);b.innerHTML=VIEWCLI?'👁<span> Revenir</span>':'👁<span> Vue client</span>';b.title=VIEWCLI?'Maintiens appuyé 1 seconde pour revenir à ton espace créateur':'Montrer l\'appli telle que la voit un client'});
  const cb=$('#clientBar');
  cb.hidden=true;
  cb.innerHTML=`${brand.logo?`<img src="${esc(brand.logo)}" alt="">`:''}<div><b>${esc(brandName())}</b><span>Rachat de cartes Pokémon · prix Cardmarket du jour</span></div>`;
  const nb=document.querySelector('.navBrand .lo');
  if(nb&&nb.dataset.orig)nb.innerHTML=nb.dataset.orig;
  if(RES){const st=CS.get(RES.mainId);drawRes()}else if(tab==='recherche'&&!input)idle();
  refreshLot();
}
// Vue client : retour par un appui long (1 s), pour qu'un client ne revienne pas par erreur sur tes prix max
let cliHold=null,cliHeld=false;
document.addEventListener('pointerdown',e=>{const b=VIEWCLI&&e.target.closest('[data-client-toggle]');if(!b)return;cliHeld=false;b.classList.add('hold');
  cliHold=setTimeout(()=>{cliHeld=true;b.classList.remove('hold');try{sessionStorage.removeItem('client')}catch(x){}navigator.vibrate?.(30);toast('🔓 Retour à ton espace créateur');setTimeout(()=>location.reload(),300)},1000)});
['pointerup','pointerleave','pointercancel'].forEach(t=>document.addEventListener(t,e=>{if(!cliHold||cliHeld)return;clearTimeout(cliHold);cliHold=null;document.querySelectorAll('[data-client-toggle].hold').forEach(b=>b.classList.remove('hold'))},true));
document.addEventListener('contextmenu',e=>{if(VIEWCLI&&e.target.closest('[data-client-toggle]'))e.preventDefault()});
function gSheet(html){const was=$('#gSheet').hidden,gi=$('#gIn');delete gi.dataset.todo;delete gi.dataset.cw;gi.innerHTML=html;$('#gSheet').hidden=false;if(was)$('#gIn').scrollTop=0}
const gClose=()=>{PHI=null;VS=null;if(CMX){const l=CMX.l0;CMX=null;if(l!==LANG)setLang(l,true)}if(GRF){const l=GRF.l0;GRF=null;if(l!==LANG)setLang(l,true)}if(ANNQ?.vt)ANNQ=null; // fenêtre fermée = série VINTED arrêtée (les cartes publiées restent marquées)
  $('#gSheet').hidden=true;$('#gIn').innerHTML=''};
document.addEventListener('click',e=>{
  if(e.target.closest('[data-client-toggle]')){e.preventDefault();if(VIEWCLI){if(!cliHeld)toast('Maintiens « Revenir » appuyé 1 seconde');return}try{sessionStorage.setItem('client','1')}catch(x){}toast('👁 Vue client : maintiens « Revenir » 1 s pour retrouver ton espace');setTimeout(()=>location.reload(),400);return}
  if(e.target.closest('[data-gclose]')){gClose();return}
});
function clientPanel(d,c){
  if(!d)return `<div class="dec cli"><div class="k">Prix du marché</div><div class="why">Pas de vente récente enregistrée pour cette carte.</div></div>`;
  return `<div class="dec cli"><div class="cliRow"><div><div class="k">Prix du marché · Cardmarket</div><div class="mk">${eur(d.price)}</div></div>
    <div class="r"><div class="k">Notre offre</div><div class="of">${offerOf(d.price,'NM')>0?eur(offerOf(d.price,'NM')):'<span style="font-size:20px">en lot</span>'}</div></div></div>
    <div class="cliEt">${['EX','GD','LP','PL','PO'].map(e=>{const x=offerOf(d.price,e);return x>0?`<span>${e} <b>${eur(x)}</b></span>`:''}).join('')}</div>
    <div class="small">Offre pour une carte Near Mint (NM), et selon l'état ci-dessus. Prix du marché : moyenne des ventes du jour sur Cardmarket, la place de marché de référence en Europe.</div></div>`;
}

/* ---------- Évolution du prix (moyennes Cardmarket 30 j → aujourd'hui) ---------- */
function sparkHTML(v){
  if(!v?.p)return '';
  const s=v.sfx||'',pts=[['30 j',v.p['avg30'+s]],['7 j',v.p['avg7'+s]],['1 j',v.p['avg1'+s]],['Tendance',v.p['trend'+s]]].filter(x=>x[1]>0);
  if(pts.length<2)return '';
  const ys=pts.map(x=>x[1]),mn=Math.min(...ys),mx=Math.max(...ys),W=260,H=56,pad=6;
  const X=i=>pad+i*(W-2*pad)/(pts.length-1),Y=y=>mx===mn?H/2:H-pad-(y-mn)/(mx-mn)*(H-2*pad);
  const ch=ys[ys.length-1]/ys[0]-1,col=ch>=0.02?'var(--ok)':ch<=-0.02?'var(--bad)':'var(--mut)';
  return `<div class="spark"><div class="k">Évolution du prix <b style="color:${col}">${ch>=0?'+':''}${Math.round(ch*100)} %</b> <span class="sub">(moyennes Cardmarket)</span></div>
  <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><polyline fill="none" stroke="${col}" stroke-width="2.5" stroke-linejoin="round" points="${pts.map((p,i)=>X(i)+','+Y(p[1])).join(' ')}"/>${pts.map((p,i)=>`<circle cx="${X(i)}" cy="${Y(p[1])}" r="3.5" fill="${col}"/>`).join('')}</svg>
  <div class="spl">${pts.map(p=>`<span>${p[0]}<b>${eur(p[1])}</b></span>`).join('')}</div></div>`;
}

/* ---------- Lot : offre de rachat pour plusieurs cartes ---------- */
function lotBar(){
  if(!lot.length)return '';
  const n=lot.reduce((a,x)=>a+x.q,0),of=lot.reduce((a,x)=>a+(x.offer||0)*x.q,0);
  return `<button class="cart lotb" id="lotBtn">🧺 Panier de rachat : <b>${n}</b> carte${n>1?'s':''} · total <b>${eur(of)}</b> ›</button>`;
}
function refreshLot(){const n=lot.reduce((a,x)=>a+x.q,0);document.querySelectorAll('.bkN').forEach(b=>{b.hidden=!n;b.textContent=n});
  const el=document.getElementById('lotBtn');const h=lotBar();if(el){if(h)el.outerHTML=h;else el.remove()}else if(h&&$('#res'))$('#res').insertAdjacentHTML('afterbegin',h)}
const lotMarket=x=>x.price;
function lotAdd(st){
  const c=st.c,v=st.vs[st.sel],d=decide(v,st);
  const lab=st.vs.length>1?(v.shared?v.shared.join(' / '):v.lab):'';
  const k=LANG+'|'+c.id+'|'+lab;const ex=lot.find(x=>x.k===k);
  if(ex)ex.q++;else lot.push({k,id:c.id,lang:LANG,n:c.name,fr:LANG==='ja'?jpFr(c.name):'',sid:c.set?.id||'',sn:c.set?.name||'',no:c.localId,pr:printed(c.localId,c.set?.id).replace(/<[^>]+>/g,''),lab,img:c.image||null,price:d?.price??null,max:d?bid(d.price):null,offer:offerOf(d?.price,'NM'),et:'NM',q:1,pid:v?.pid||null});
  saveLot();toast(`🧺 Ajoutée au panier · ${plur(lot.reduce((a,x)=>a+x.q,0),'carte')}`);
}
document.addEventListener('click',e=>{
  const a=e.target.closest('[data-lot]');if(a){const card=a.closest('.card'),st=card&&CS.get(card.dataset.id);if(st){lotAdd(st);a.textContent='✓ Ajoutée au panier';a.classList.add('done')}return}
  if(e.target.closest('#lotBtn')||e.target.closest('[data-basket]')){openLot();return}
});
function openLot(){
  const n=lot.reduce((a,x)=>a+x.q,0),mk=lot.reduce((a,x)=>a+(lotMarket(x)||0)*x.q,0),of=lot.reduce((a,x)=>a+(x.offer||0)*x.q,0);
  gSheet(`<div class="lotH">${brand.logo?`<img src="${esc(brand.logo)}" alt="">`:''}<div><h2 style="margin:0">${USER?'💶 Vendre à '+esc(brandName()):CLIENT?'Panier de rachat':'📦 Lot en cours'}</h2><div class="sub">${esc(brandName())} · ${new Date().toLocaleDateString('fr-FR',{day:'numeric',month:'long',year:'numeric'})}</div></div></div>
  ${lot.length?`<div class="lotL">${lot.map((x,i)=>`<div class="lotR" data-li="${i}">${imgTag({id:x.id,no:x.no,sid:x.sid,image:x.img,lang:x.lang})}
    <div class="b"><div class="nm">${esc(x.fr||x.n)}${x.q>1?` <span class="sub">× ${x.q}</span>`:''}</div><div class="st"><span class="ilg ${esc(x.lang)}">${LANGS[x.lang]?.code||''}</span>${esc(x.lang==='ja'?x.sid:x.sn)} · ${esc(x.pr)}${x.lab?' · '+esc(x.lab):''}</div>
    <div class="ets">${['NM','EX','GD','LP','PL','PO'].map(k=>`<button data-let="${k}" class="${x.et===k?'on':''}" title="${ETAT_TXT[k]}">${k}</button>`).join('')}</div></div>
    <div class="lp"><span class="sub">Marché</span><b>${eur(lotMarket(x))}</b><span class="sub">Offre</span><div class="eu"><input class="lotOf" inputmode="decimal"${USER?' readonly':''} value="${x.offer!=null?String(Math.round(x.offer*100)/100).replace('.',','):''}"><span>€</span></div>
    <span class="sub">${buyPctV(x.et,x.price)} % de la cote</span>
    <div class="qty"><button data-lq="-1">−</button><b>${x.q}</b><button data-lq="1">+</button></div></div></div>`).join('')}</div>
  <div class="tot lotT"><span>Cartes</span><b>${n}</b><span>Valeur marché (Cardmarket)</span><b>${eur(mk)}</b><span style="font-size:18px;font-weight:800">${USER?'Offre de '+esc(brandName()):'Notre offre'}</span><b style="font-size:24px" class="okc">${eur(of)}</b></div>
  <div class="small">Offre selon l'état (${ETS.map(e=>e+' '+buyBase(e)+' %').join(' · ')} de la cote Cardmarket)${(grid.tiers||[]).length?', moins pour les cartes à petite valeur':''}.</div>
  ${CLIENT?'':(()=>{const rs=lotResale();return `<div class="lotAdm"><div class="tot"><span>Revente estimée (Vinted, selon l'état)</span><b>${eur(rs)}</b><span>Bénéfice estimé si tu paies ${eur(of)}</span><b class="${rs-of>=0?'okc':'koc'}">${eur(rs-of)}${of?' <span class="sub">('+Math.round((rs-of)/of*100)+' %)</span>':''}</b></div>
    <label class="edl">Offre globale pour tout le lot<div class="eu"><input id="lotG" inputmode="decimal" placeholder="${String(Math.round(of)).replace('.',',')}"><span>€</span></div></label>
    <div class="small">Tape le prix négocié pour le lot entier : il est réparti sur chaque carte au prorata de sa cote (c'est le prix payé enregistré dans ton stock).</div>
    <label class="edl">Lieu (facultatif)<input id="lotLieu" placeholder="brocante, boutique, live…" autocomplete="off"></label>
    <button class="sec" id="lotNego" style="width:100%;margin-bottom:8px">🤝 Négocier avec le vendeur (écran à lui montrer)</button>
    <button class="addInv" id="lotStock">✓ Lot acheté → ajouter à mon stock</button></div>`})()}
  <button class="sec" data-serie="1" style="width:100%;margin-bottom:8px">📷 Continuer en scannant (rachat en série)</button>
  ${USER?`<button class="addInv" id="userSend">📤 Envoyer ma sélection à ${esc(brandName())}</button><div class="small">${esc(brandName())} reçoit ta sélection tout de suite et te répond dans l'appli. Offre définitive après vérification des cartes ; tes frais d'envoi te sont remboursés.</div>${SALES.length?'<button class="lnk2" data-sales="1">💶 Mes ventes ('+SALES.length+')</button>':''}`:`<button class="sec" id="lotDevis" style="width:100%;margin-bottom:8px">🖼️ Fiche devis en image (à envoyer au vendeur)</button>
  <button class="${CLIENT?'addInv':'sec'}" id="lotBon" style="${CLIENT?'':'width:100%'}">${CLIENT?'✓ Offre acceptée → bon de rachat':'📝 Faire un bon de rachat (vendeur particulier)'}</button>`}
  <div class="btns" style="margin-top:8px"><a href="#" class="alt" id="lotClear" onclick="return false">Vider le panier</a></div>`
  :`<div class="small">${USER?`Ta sélection est vide. Ouvre une carte puis touche <b>💶 Vendre à ${esc(brandName())}</b>, ou depuis ta collection.`:'Le panier est vide. Cherche une carte puis touche <b>🧺 Ajouter au panier de rachat</b>.'}</div>`}
  <button class="close" data-gclose="1">Fermer</button>`);
}
$('#gIn').addEventListener('click',e=>{
  const row=e.target.closest('[data-li]'),x=row?lot[+row.dataset.li]:null;
  const et=e.target.closest('[data-let]');if(et&&x){x.et=et.dataset.let;x.offer=offerOf(lotMarket(x),x.et);saveLot();openLot();return}
  const q=e.target.closest('[data-lq]');if(q&&x){x.q+= +q.dataset.lq;if(x.q<1)lot.splice(+row.dataset.li,1);saveLot();openLot();return}
  const p=e.target.closest('[data-lpct]');if(p){cli.pct=Math.min(100,Math.max(10,cli.pct+ +p.dataset.lpct));ls.set('cli',cli);lot.forEach(x=>x.offer=offerOf(lotMarket(x)));saveLot();openLot();return}
  const cl=e.target.closest('#lotClear');if(cl){if(!cl.classList.contains('arm')){cl.classList.add('arm');cl.textContent='Confirmer : vider';return}lot=[];saveLot();gClose();return}
  if(e.target.closest('#lotBon')){bonForm();return}
  if(e.target.closest('#lotStock')){lotToStock();return}
  if(e.target.closest('#lotNego')){negoOpen();return}
});
$('#gIn').addEventListener('change',e=>{if(e.target.id==='lotG'){lotGlobal(parseEur(e.target.value));openLot();return}const i=e.target.closest('.lotOf');if(!i)return;const x=lot[+i.closest('[data-li]').dataset.li];x.offer=parseEur(i.value);saveLot();openLot()});

/* ================= Fiche devis : image des cartes du vendeur + prix de rachat ================= */
let DEV={who:'',valid:7,cote:false,mode:'liste'};
try{Object.assign(DEV,ls.get('devis',{}))}catch(e){}
const devImg=x=>new Promise(async ok=>{for(const u of photos({id:x.id,no:x.no,sid:x.sid,image:x.img,lang:x.lang},true)){try{const im=await loadImgCors(u);if(im.naturalWidth){const c=document.createElement('canvas');c.width=c.height=2;const t=c.getContext('2d');t.drawImage(im,0,0,2,2);t.getImageData(0,0,1,1);return ok(im)}}catch(e){}}ok(null)});
function rr(t,x,y,w,h,r){t.beginPath();t.moveTo(x+r,y);t.arcTo(x+w,y,x+w,y+h,r);t.arcTo(x+w,y+h,x,y+h,r);t.arcTo(x,y+h,x,y,r);t.arcTo(x,y,x+w,y,r);t.closePath()}
function fitTxt(t,s,max){if(t.measureText(s).width<=max)return s;while(s.length>1&&t.measureText(s+'…').width>max)s=s.slice(0,-1);return s+'…'}
async function devisCanvas(items){
  await Promise.all(['400 60px "DM Serif Display"','800 40px Inter','600 20px Inter','700 20px Inter'].map(f=>document.fonts.load(f).catch(()=>{})));
  // les plus chères d'abord ; plus il y a de cartes, plus la grille est serrée (3, 4, 5 puis 6 colonnes)
  items=[...items].sort((a,b)=>(b.offer||0)*b.q-(a.offer||0)*a.q);
  const imgs=await Promise.all(items.map(devImg));
  const N=items.length,W=1080,P=56,COLS=N<=2?N||1:N<=6?3:N<=12?4:N<=30?5:6,GAP=N>12?14:22,cw=(W-2*P-GAP*(COLS-1))/COLS,ih=cw*88/63,K=Math.min(1,cw/290),ch=ih+Math.round((DEV.cote?136:112)*Math.max(.78,K));
  // présentation en liste (par défaut) : petite photo, nom, état, prix — 2 colonnes au-delà de 10 cartes
  const LIST=DEV.mode!=='grille',LC=N>10?2:1,LG=12,LW=(W-2*P-LG*(LC-1))/LC,LH=N>10?96:110;
  const rows=LIST?Math.ceil(N/LC):Math.ceil(N/COLS),H=Math.round(330+rows*((LIST?LH+LG:ch+GAP))+250);
  const c=document.createElement('canvas');c.width=W;c.height=H;const t=c.getContext('2d');
  // fond PokéAlex : bleu nuit, halos bleu et violet, quelques étoiles
  t.fillStyle='#0b1022';t.fillRect(0,0,W,H);
  let g=t.createRadialGradient(0,0,0,0,0,W*.9);g.addColorStop(0,'rgba(43,69,200,.55)');g.addColorStop(1,'rgba(43,69,200,0)');t.fillStyle=g;t.fillRect(0,0,W,H);
  g=t.createRadialGradient(W,H,0,W,H,W*.9);g.addColorStop(0,'rgba(122,52,190,.5)');g.addColorStop(1,'rgba(122,52,190,0)');t.fillStyle=g;t.fillRect(0,0,W,H);
  let sd=7;const rnd=()=>(sd=(sd*9301+49297)%233280)/233280;
  for(let i=0;i<90;i++){t.fillStyle=`rgba(255,255,255,${.15+rnd()*.5})`;t.beginPath();t.arc(rnd()*W,rnd()*H,rnd()*1.6+.3,0,7);t.fill()}
  // en-tête
  t.textBaseline='alphabetic';
  t.font='700 19px Inter';t.fillStyle='#9db4ff';t.fillText((brandName()+' · RACHAT DE CARTES POKÉMON').toUpperCase(),P,P+18);
  t.font='400 64px "DM Serif Display", Georgia, serif';t.fillStyle='#eef1ff';t.fillText('Proposition de rachat',P,P+92);
  t.font='500 22px Inter';t.fillStyle='#aab4d8';
  const date=new Date().toLocaleDateString('fr-FR',{day:'numeric',month:'long',year:'numeric'});
  t.fillText((DEV.who?'Pour '+DEV.who+' · ':'')+date,P,P+132);
  // résumé
  const n=items.reduce((a,x)=>a+x.q,0),of=items.reduce((a,x)=>a+(x.offer||0)*x.q,0),mk=items.reduce((a,x)=>a+(x.price||0)*x.q,0);
  const y0=P+168;rr(t,P,y0,W-2*P,92,22);t.fillStyle='rgba(18,26,51,.78)';t.fill();t.strokeStyle='rgba(157,180,255,.22)';t.lineWidth=1.5;t.stroke();
  t.font='600 18px Inter';t.fillStyle='#8e9ac0';t.fillText('CARTES',P+26,y0+36);t.fillText(DEV.cote?'COTE CARDMARKET':'BASE DE CALCUL',P+230,y0+36);
  t.textAlign='right';t.fillText('NOTRE OFFRE',W-P-26,y0+36);t.textAlign='left';
  t.font='800 34px Inter';t.fillStyle='#eef1ff';t.fillText(String(n),P+26,y0+74);
  if(DEV.cote)t.fillText(eur(mk),P+230,y0+74);else{t.font='700 24px Inter';t.fillText('Cote Cardmarket du jour',P+230,y0+72)}
  t.textAlign='right';t.fillStyle='#4ade80';t.font='800 40px Inter';t.fillText(eur(of),W-P-26,y0+76);t.textAlign='left';
  // grille des cartes
  const gy=y0+92+34;
  if(LIST)items.forEach((x,i)=>{
    // en 2 colonnes : on remplit la 1re colonne de haut en bas, puis la 2e (les plus chères restent en haut à gauche)
    const col=LC===2?Math.floor(i/rows):0,row=LC===2?i%rows:i,cx=P+col*(LW+LG),cy=gy+row*(LH+LG);
    rr(t,cx,cy,LW,LH,16);t.fillStyle='rgba(18,26,51,.82)';t.fill();t.strokeStyle='rgba(157,180,255,.16)';t.lineWidth=1.5;t.stroke();
    const th=LH-18,tw=th*63/88,tx=cx+10,ty0=cy+9;
    t.save();rr(t,tx,ty0,tw,th,6);t.clip();
    if(imgs[i])t.drawImage(imgs[i],tx,ty0,tw,th);else{const gg=t.createLinearGradient(tx,ty0,tx+tw,ty0+th);gg.addColorStop(0,'#fff1a8');gg.addColorStop(1,'#e9a200');t.fillStyle=gg;t.fillRect(tx,ty0,tw,th)}
    t.restore();
    const sm=LC===2,x0=tx+tw+14,pw=sm?118:170,maxw=cx+LW-x0-pw-12;
    t.font=`700 ${sm?18:21}px Inter`;t.fillStyle='#eef1ff';t.fillText(fitTxt(t,x.fr||x.n,maxw),x0,cy+(sm?34:38));
    t.font=`500 ${sm?13.5:15}px Inter`;t.fillStyle='#8e9ac0';t.fillText(fitTxt(t,`${LANGS[x.lang]?.code||''} · ${x.lang==='ja'?x.sid:x.sn} · ${x.pr||x.no}`,maxw),x0,cy+(sm?56:62));
    // état + quantité
    t.font=`800 ${sm?12.5:14}px Inter`;let bx=x0;const by=cy+LH-(sm?30:34),bh=sm?22:26;
    for(const lab of [x.et||'NM',...(x.q>1?['×'+x.q]:[])]){const w=t.measureText(lab).width+(sm?16:20);rr(t,bx,by,w,bh,bh/2);t.fillStyle=lab[0]==='×'?'rgba(242,196,90,.18)':'rgba(157,180,255,.16)';t.fill();t.fillStyle=lab[0]==='×'?'#f2c45a':'#cfd6ff';t.fillText(lab,bx+(sm?8:10),by+bh*.72);bx+=w+6}
    t.textAlign='right';t.font=`800 ${sm?24:30}px Inter`;t.fillStyle='#4ade80';t.fillText(eur((x.offer||0)*x.q),cx+LW-16,cy+LH/2+(DEV.cote?2:10));
    if(DEV.cote){t.font=`500 ${sm?12.5:14}px Inter`;t.fillStyle='#8e9ac0';t.fillText('cote '+eur((x.price||0)*x.q),cx+LW-16,cy+LH/2+(sm?22:26))}
    t.textAlign='left';
  });
  else items.forEach((x,i)=>{
    const cx=P+(i%COLS)*(cw+GAP),cy=gy+Math.floor(i/COLS)*(ch+GAP);
    rr(t,cx,cy,cw,ch,N>12?14:20);t.fillStyle='rgba(18,26,51,.82)';t.fill();t.strokeStyle='rgba(157,180,255,.18)';t.lineWidth=1.5;t.stroke();
    const pd=N>12?8:12,ix=cx+pd,iy=cy+pd,iw=cw-2*pd,ihh=iw*88/63,fs=v=>Math.round(v*Math.max(.72,K));
    t.save();rr(t,ix,iy,iw,ihh,10);t.clip();
    if(imgs[i])t.drawImage(imgs[i],ix,iy,iw,ihh);
    else{const gg=t.createLinearGradient(ix,iy,ix+iw,iy+ihh);gg.addColorStop(0,'#fff1a8');gg.addColorStop(.35,'#ffcb05');gg.addColorStop(1,'#e9a200');t.fillStyle=gg;t.fillRect(ix,iy,iw,ihh);
      t.fillStyle='rgba(11,16,34,.75)';t.font='700 16px Inter';t.textAlign='center';t.fillText('Photo indisponible',ix+iw/2,iy+ihh/2);t.textAlign='left'}
    t.restore();
    if(x.q>1){const bw=fs(52),bh=fs(32);rr(t,ix+iw-bw-fs(10),iy+fs(10),bw,bh,bh/2);t.fillStyle='rgba(11,16,34,.85)';t.fill();t.font=`800 ${fs(17)}px Inter`;t.fillStyle='#eef1ff';t.textAlign='center';t.fillText('×'+x.q,ix+iw-bw/2-fs(10),iy+fs(10)+bh*.69);t.textAlign='left'}
    let ty=iy+ihh+fs(32);
    t.font=`700 ${fs(20)}px Inter`;t.fillStyle='#eef1ff';t.fillText(fitTxt(t,x.fr||x.n,iw),ix,ty);
    ty+=fs(26);t.font=`500 ${fs(15)}px Inter`;t.fillStyle='#8e9ac0';t.fillText(fitTxt(t,`${LANGS[x.lang]?.code||''} · ${x.lang==='ja'?x.sid:x.sn} · ${x.pr||x.no}`,iw),ix,ty);
    ty+=fs(40);
    // état
    t.font=`800 ${fs(14)}px Inter`;const ew=t.measureText(x.et||'NM').width+fs(20),eh=fs(30);rr(t,ix,ty-eh*.8,ew,eh,eh/2);t.fillStyle='rgba(157,180,255,.16)';t.fill();t.fillStyle='#cfd6ff';t.fillText(x.et||'NM',ix+fs(10),ty-eh*.13);
    t.textAlign='right';t.font=`800 ${fs(27)}px Inter`;t.fillStyle='#4ade80';t.fillText(eur((x.offer||0)*x.q),ix+iw,ty);t.textAlign='left';
    if(DEV.cote){t.font=`500 ${fs(14)}px Inter`;t.fillStyle='#8e9ac0';t.textAlign='right';t.fillText('cote '+eur((x.price||0)*x.q),ix+iw,ty+fs(24));t.textAlign='left'}
  });
  // pied : total + conditions
  const fy=gy+rows*(LIST?LH+LG:ch+GAP)+12;
  rr(t,P,fy,W-2*P,120,26);g=t.createLinearGradient(P,fy,W-P,fy+120);g.addColorStop(0,'rgba(43,69,200,.45)');g.addColorStop(1,'rgba(122,52,190,.35)');t.fillStyle=g;t.fill();t.strokeStyle='rgba(157,180,255,.3)';t.stroke();
  t.font='700 20px Inter';t.fillStyle='#cfd6ff';t.fillText(`Total pour ${n} carte${n>1?'s':''}`,P+30,fy+52);
  t.font='500 16px Inter';t.fillStyle='#aab4d8';t.fillText(`Offre valable ${DEV.valid} jour${DEV.valid>1?'s':''}, selon l'état constaté à la remise des cartes.`,P+30,fy+84);
  t.textAlign='right';t.font='800 58px Inter';t.fillStyle='#4ade80';t.fillText(eur(of),W-P-30,fy+80);t.textAlign='left';
  t.font='500 15px Inter';t.fillStyle='#8e9ac0';
  const foot=[brand.contact].filter(Boolean).join(' · ');
  t.fillText(foot||'Prix de rachat calculés sur la cote Cardmarket du jour.',P,fy+164);
  t.textAlign='right';t.fillStyle='#9db4ff';t.font='700 15px Inter';t.fillText('Fait avec PokéAlex',W-P,fy+164);t.textAlign='left';
  return c;
}
async function devisOpen(){
  if(!lot.length){toast('Le panier de rachat est vide');return}
  gSheet(`<h2>🖼️ Fiche devis</h2><div class="small">Image des cartes du vendeur avec ton prix de rachat, à lui envoyer ou à lui montrer.</div>
  <div class="edg2"><label>Pour (prénom du vendeur)<input id="dvWho" value="${esc(DEV.who)}" placeholder="facultatif" autocomplete="off"></label><label>Offre valable<select id="dvVal">${[1,3,7,14,30].map(v=>`<option value="${v}"${DEV.valid==v?' selected':''}>${v} jour${v>1?'s':''}</option>`).join('')}</select></label></div>
  <div class="chips" style="margin:6px 0"><button data-dvm="liste" class="${DEV.mode!=='grille'?'on':''}">☰ En liste</button><button data-dvm="grille" class="${DEV.mode==='grille'?'on':''}">▦ Grandes photos</button></div>
  <label class="chk"><input type="checkbox" id="dvCote"${DEV.cote?' checked':''}> Montrer la cote Cardmarket de chaque carte</label>
  <div id="dvPrev" class="dvPrev"><span class="spin"></span> Création de l'image…</div>
  <div class="srow" style="gap:8px"><button class="addInv" id="dvShare" style="flex:1;margin:0" disabled>📤 Envoyer l'image</button><button class="sec" id="dvSave" style="flex:1;margin:0" disabled>⬇ Enregistrer</button></div>
  <button class="close" id="dvBack">Retour au panier</button>`);
  devisDraw();
}
let devBlob=null,devSeq=0;
async function devisDraw(){
  const s=++devSeq;devBlob=null;['#dvShare','#dvSave'].forEach(k=>$(k)&&($(k).disabled=true));
  try{const c=await devisCanvas(lot);if(s!==devSeq)return;
    devBlob=await new Promise(r=>c.toBlob(r,'image/png'));
    const u=URL.createObjectURL(devBlob);$('#dvPrev').innerHTML=`<img src="${u}" alt="Fiche devis">`;
    ['#dvShare','#dvSave'].forEach(k=>$(k)&&($(k).disabled=false));
  }catch(e){console.error(e);$('#dvPrev').textContent='Impossible de créer l\'image : '+e.message}
}
const devName=()=>`rachat-${(DEV.who||'cartes').normalize('NFD').replace(/[^\w]+/g,'-').toLowerCase()}-${new Date().toISOString().slice(0,10)}.png`;
$('#gIn').addEventListener('change',e=>{
  if(!['dvWho','dvVal','dvCote'].includes(e.target.id))return;
  DEV.who=$('#dvWho').value.trim();DEV.valid=+$('#dvVal').value;DEV.cote=$('#dvCote').checked;ls.set('devis',DEV);devisDraw();
});
$('#gIn').addEventListener('click',async e=>{
  if(e.target.closest('#lotDevis')){devisOpen();return}
  const dm=e.target.closest('[data-dvm]');if(dm){DEV.mode=dm.dataset.dvm;ls.set('devis',DEV);document.querySelectorAll('[data-dvm]').forEach(b=>b.classList.toggle('on',b===dm));devisDraw();return}
  if(e.target.closest('#dvBack')){openLot();return}
  if(e.target.closest('#dvSave')&&devBlob){const a=document.createElement('a');a.href=URL.createObjectURL(devBlob);a.download=devName();document.body.appendChild(a);a.click();a.remove();return}
  if(e.target.closest('#dvShare')&&devBlob){
    const f=new File([devBlob],devName(),{type:'image/png'});
    if(navigator.canShare?.({files:[f]})){try{await navigator.share({files:[f],title:'Proposition de rachat'})}catch(x){}}
    else{const a=document.createElement('a');a.href=URL.createObjectURL(devBlob);a.download=devName();document.body.appendChild(a);a.click();a.remove();toast('Image enregistrée : envoie-la depuis tes fichiers')}
  }
});
/* ---------- Bon de rachat (avec signature) + registre des achats ---------- */
let sigDirty=false;
let BONREM=null;
function bonForm(pre){BONREM=pre||null;
  const of=lot.reduce((a,x)=>a+(x.offer||0)*x.q,0);
  gSheet(`<h2>Bon de rachat</h2><div class="small" style="margin:-6px 0 8px">${lot.reduce((a,x)=>a+x.q,0)} cartes · total <b>${eur(of)}</b>. Les informations du vendeur vont dans ton registre des achats (livre de police).</div>
  <div class="edg2"><label>Nom<input id="bNom" autocomplete="off"></label><label>Prénom<input id="bPre" autocomplete="off"></label></div>
  <label class="edl">Adresse<input id="bAdr" autocomplete="off"></label>
  <div class="edg2"><label>Pièce d'identité<select id="bIdT"><option>Carte d'identité</option><option>Passeport</option><option>Permis de conduire</option><option>Titre de séjour</option></select></label><label>N° de la pièce<input id="bIdN" autocomplete="off"></label></div>
  <div class="edg2"><label>Délivrée le / par<input id="bIdD" autocomplete="off" placeholder="ex. 12/03/2021, préfecture…"></label><label>Téléphone / e-mail<input id="bTel" autocomplete="off"></label></div>
  <div class="edg2"><label>Paiement<select id="bPay"><option>Espèces</option><option>Virement</option><option>PayPal</option><option>Lydia / Wero</option><option>Échange</option></select></label><label>Lieu<input id="bLieu" autocomplete="off" placeholder="ex. boutique, brocante…"></label></div>
  <label class="chk"><input type="checkbox" id="bCert"> Le vendeur certifie être propriétaire des cartes, avoir plus de 18 ans, et les céder librement.</label>
  <div class="edsec">Signature du vendeur</div>
  <canvas id="sig" class="sig" width="600" height="200"></canvas>
  <div class="srow" style="margin-top:4px"><button class="sec" id="sigClr" style="margin:0">Effacer la signature</button></div>
  <label class="chk"><input type="checkbox" id="bInv" checked> Ajouter les cartes à mon stock (prix payé = offre)</label>
  <div class="small koc" id="bMsg"></div>
  <button class="addInv" id="bOk">✓ Valider et créer le bon</button>
  <button class="close" id="bBack">Retour au panier</button>`);
  initSig();
  if(pre){const set=(i,v)=>{if(v&&$('#'+i))$('#'+i).value=v};set('bNom',pre.nom);set('bPre',pre.pre);set('bAdr',pre.adr);set('bTel',pre.tel);set('bLieu','À distance (Mondial Relay)');if(pre.pay)set('bPay',pre.pay);
    if(pre.cert&&$('#bCert')){$('#bCert').checked=true;$('#bCert').parentElement.insertAdjacentHTML('afterend',`<div class="small">✓ Certifié à distance par le vendeur le ${new Date(pre.cert).toLocaleString('fr-FR')} (vente ${esc(pre.ref)}) : la signature n'est pas nécessaire.</div>`)}}
}
function initSig(){
  const c=$('#sig');if(!c)return;const x=c.getContext('2d');sigDirty=false;
  x.lineWidth=3;x.lineCap='round';x.lineJoin='round';x.strokeStyle='#111';
  let dr=false;const pos=e=>{const r=c.getBoundingClientRect();return[(e.clientX-r.left)*c.width/r.width,(e.clientY-r.top)*c.height/r.height]};
  c.onpointerdown=e=>{dr=true;c.setPointerCapture(e.pointerId);const[a,b]=pos(e);x.beginPath();x.moveTo(a,b);e.preventDefault()};
  c.onpointermove=e=>{if(!dr)return;const[a,b]=pos(e);x.lineTo(a,b);x.stroke();sigDirty=true;e.preventDefault()};
  c.onpointerup=c.onpointercancel=()=>dr=false;
}
$('#gIn').addEventListener('click',e=>{
  if(e.target.closest('#sigClr')){const c=$('#sig');c.getContext('2d').clearRect(0,0,c.width,c.height);sigDirty=false;return}
  if(e.target.closest('#bBack')){openLot();return}
  if(e.target.closest('#bOk')){
    const g=id=>($('#'+id)?.value||'').trim();
    if(!g('bNom')||!g('bPre')){$('#bMsg').textContent='Indique le nom et le prénom du vendeur.';return}
    if(!g('bIdN')){$('#bMsg').textContent='Indique le numéro de la pièce d\'identité (obligatoire pour le registre).';return}
    if(!$('#bCert').checked){$('#bMsg').textContent='Le vendeur doit cocher la case de certification.';return}
    if(!sigDirty&&!BONREM?.cert){$('#bMsg').textContent='Le vendeur doit signer dans le cadre.';return}
    const now=new Date(),pad=n=>String(n).padStart(2,'0');
    const no=`${now.getFullYear()}${pad(now.getMonth()+1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
    const sig=$('#sig').toDataURL('image/png');
    const b={k:'b|'+no,no,d:Date.now(),u:Date.now(),seller:{nom:g('bNom'),pre:g('bPre'),adr:g('bAdr'),idT:g('bIdT'),idN:g('bIdN'),idD:g('bIdD'),tel:g('bTel')},pay:g('bPay'),lieu:g('bLieu'),
      items:lot.map(x=>({id:x.id,n:x.n,fr:x.fr,lang:x.lang,sn:x.sn,sid:x.sid,pr:x.pr,lab:x.lab,et:x.et,q:x.q,offer:x.offer,price:x.price})),total:Math.round(lot.reduce((a,x)=>a+(x.offer||0)*x.q,0)*100)/100,sig:sigDirty?sig:'',...(BONREM?{remote:{ref:BONREM.ref,cert:BONREM.cert}}:{})};
    if(BONREM&&RQS[BONREM.ref]){RQS[BONREM.ref].bon=no;RQS[BONREM.ref].u=Date.now();saveRqs()}
    reg.unshift(b);saveReg();
    if($('#bInv').checked)for(const x of lot)invAdd({id:x.id,lang:x.lang,n:x.n,fr:x.fr,sid:x.sid,sn:x.sn,no:x.no,pr:x.pr,lab:x.lab,img:x.img,price:x.price,pt:Date.now(),paid:x.offer,q:x.q,et:x.et,pid:x.pid,src:'Particulier',note:'Bon '+no});
    lot=[];saveLot();gClose();printBon(b);toast('✓ Bon de rachat créé');
  }
});
function bonHTML(b){
  const s=b.seller,d=new Date(b.d);
  return `<div class="bon">
  <div class="bh"><div>${brand.logo?`<img src="${esc(brand.logo)}" alt="">`:''}<b>${esc(brandName())}</b><div>${esc(brand.addr||'')}</div><div>${esc(brand.contact||'')}</div></div>
  <div class="br"><h1>BON DE RACHAT</h1><div>N° <b>${esc(b.no)}</b></div><div>${d.toLocaleDateString('fr-FR')} à ${d.toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'})}</div>${b.lieu?`<div>${esc(b.lieu)}</div>`:''}</div></div>
  <div class="bs"><b>Vendeur</b><div>${esc(s.pre)} ${esc(s.nom.toUpperCase())}</div><div>${esc(s.adr||'')}</div><div>${esc(s.idT)} n° ${esc(s.idN)}${s.idD?' · '+esc(s.idD):''}</div>${s.tel?`<div>${esc(s.tel)}</div>`:''}</div>
  <div class="tw"><table><thead><tr><th>Carte</th><th>Langue</th><th>Série · n°</th><th>État</th><th>Qté</th><th>Prix marché</th><th>Prix payé</th></tr></thead><tbody>
  ${b.items.map(x=>`<tr><td>${esc(x.fr||x.n)}${x.lab?' ('+esc(x.lab)+')':''}</td><td>${LANGS[x.lang]?.code||''}</td><td>${esc(x.lang==='ja'?x.sid:x.sn)} · ${esc(x.pr)}</td><td>${esc(x.et||'NM')}</td><td>${x.q}</td><td>${eur(x.price)}</td><td><b>${eur((x.offer||0)*x.q)}</b></td></tr>`).join('')}
  </tbody><tfoot><tr><td colspan="4">TOTAL PAYÉ (${esc(b.pay)})</td><td></td><td></td><td><b>${eur(b.total)}</b></td></tr></tfoot></table></div>
  <p class="bm">Le vendeur certifie être le propriétaire des cartes ci-dessus, être majeur et les céder librement et définitivement contre la somme indiquée. Prix de référence : Cardmarket au ${d.toLocaleDateString('fr-FR')}.</p>
  <div class="bsig"><div><span>Signature du vendeur</span>${b.sig?`<img src="${b.sig}" alt="">`:`<p style="font-size:11px">Vente à distance n° ${esc(b.remote?.ref||'')} : certifié par le vendeur dans l\'appli le ${b.remote?.cert?new Date(b.remote.cert).toLocaleString('fr-FR'):'—'}</p>`}</div><div><span>Pour ${esc(brandName())}</span></div></div></div>`;
}
function printBon(b){
  $('#printArea').innerHTML=bonHTML(b)+`<div class="noprint pbtn"><button class="primary" onclick="window.print()">🖨 Imprimer / Enregistrer en PDF</button><button class="close" onclick="document.getElementById('printArea').hidden=true">Fermer</button></div>`;
  $('#printArea').hidden=false;$('#printArea').scrollTop=0;
}
function regList(){
  const q=fold(isf.q.trim());
  const it=reg.filter(b=>!q||fold([b.no,b.seller.nom,b.seller.pre,b.lieu,...b.items.map(x=>x.n+' '+(x.fr||''))].join(' ')).includes(q));
  const tot=it.reduce((a,b)=>a+b.total,0),n=it.reduce((a,b)=>a+b.items.reduce((s,x)=>s+x.q,0),0);
  $('#iTot').innerHTML=`<span>Bons de rachat</span><b>${it.length}</b><span>Cartes achetées</span><b>${n}</b><span>Total payé</span><b>${eur(tot)}</b><span class="sub">Registre des achats (livre de police)</span><b><button class="lnk2" id="regCsv">⬇ Exporter ›</button></b>`;
  $('#iList').innerHTML=it.length?it.map(b=>`<div class="it" data-bon="${esc(b.k)}"><div class="b"><div class="nm">${esc(b.seller.pre)} ${esc(b.seller.nom.toUpperCase())}</div><div class="st">Bon ${esc(b.no)} · ${new Date(b.d).toLocaleDateString('fr-FR')}${b.lieu?' · '+esc(b.lieu):''} · ${esc(b.pay)}</div><div class="st">${b.items.slice(0,3).map(x=>esc(x.fr||x.n)).join(', ')}${b.items.length>3?'…':''}</div></div><div class="p"><b>${eur(b.total)}</b><span class="sub">${plur(b.items.reduce((s,x)=>s+x.q,0),'carte')}</span></div><div class="go">›</div></div>`).join(''):'<div class="msg">Aucun bon de rachat.<br>Ajoute des cartes à une <b>offre de rachat</b> depuis la recherche, puis valide l\'offre.</div>';
}
$('#iList').addEventListener('click',e=>{const b=e.target.closest('[data-bon]');if(b){const x=reg.find(r=>r.k===b.dataset.bon);if(x)printBon(x)}},true);
document.addEventListener('click',e=>{if(e.target.closest('#regCsv')){
  const q=v=>'"'+String(v??'').replace(/"/g,'""')+'"',n=v=>v==null?'':String(v).replace('.',',');
  const rows=[['Date','N° bon','Nom','Prénom','Adresse','Pièce d\'identité','N° pièce','Délivrée','Contact','Désignation','Langue','Série','Numéro','État','Quantité','Prix payé total (€)','Paiement','Lieu']];
  for(const b of [...reg].reverse())for(const x of b.items)rows.push([new Date(b.d).toLocaleDateString('fr-FR'),b.no,b.seller.nom,b.seller.pre,b.seller.adr,b.seller.idT,b.seller.idN,b.seller.idD,b.seller.tel,'Carte Pokémon '+(x.fr||x.n)+(x.lab?' ('+x.lab+')':''),LANGS[x.lang]?.code||x.lang,x.sn||x.sid,x.pr,x.et,x.q,n(Math.round((x.offer||0)*x.q*100)/100),b.pay,b.lieu]);
  dlCsv(rows,'registre-achats');}});
function dlCsv(rows,name){
  const q=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
  const blob=new Blob(['﻿'+rows.map(r=>r.map(q).join(';')).join('\r\n')],{type:'text/csv'}),a=document.createElement('a');
  a.href=URL.createObjectURL(blob);a.download=`${name}-${new Date().toISOString().slice(0,10)}.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);toast('⬇ Fichier Excel créé');
}

/* ---------- Bilan de l'activité ---------- */
function statsList(){
  if(ESS)return essBilan();
  const S=STK(),V=SOLD();
  const mk=d=>{const x=new Date(d);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')};
  const M={};const m=k=>M[k]||(M[k]={a:0,ca:0,b:0,f:0,n:0});
  for(const b of reg)m(mk(b.d)).a+=b.total;
  for(const i of V){const r=m(mk(i.d||i.t));r.ca+=(i.sp||0)*i.q;r.f+=i.fee||0;r.n+=i.q;if(i.paid!=null)r.b+=profit(i)}
  const inv0=reg.reduce((a,b)=>a+b.total,0),ca=V.reduce((a,i)=>a+(i.sp||0)*i.q,0),ben=V.filter(i=>i.paid!=null).reduce((a,i)=>a+profit(i),0);
  const val=S.reduce((a,i)=>a+(VP(i)||0)*i.q,0),paidS=S.filter(i=>i.paid!=null).reduce((a,i)=>a+i.paid*i.q,0);
  const pl={};for(const i of V){const k=i.plat||'Autre';pl[k]=(pl[k]||0)+(i.sp||0)*i.q}
  const top=[...V].filter(i=>i.paid!=null).sort((a,b)=>profit(b)-profit(a)).slice(0,5);
  const cm0=mk(Date.now()),caM=M[cm0]?.ca||0,benM=M[cm0]?.b||0;
  $('#bTot').innerHTML=`<div class="hero"><span class="hk">Bénéfice réalisé</span><span class="hv ${ben<0?'koc':''}" data-to="${ben}">${eur(ben)}</span><span class="hp">ce mois : ${eur(benM)} · ventes du mois : ${eur(caM)}</span></div>
  <div class="tiles"><div><span>Valeur du stock</span><b class="okc">${eur(val)}</b></div><div><span>Chiffre d'affaires</span><b>${eur(ca)}</b></div><div><span>Total des rachats</span><b>${eur(inv0)}</b></div><div><span>Payé pour le stock</span><b>${eur(paidS)}</b></div></div>
  <div class="exps"><button class="lnk2" id="compCsv">⬇ Exporter mes ventes et achats</button></div>`;
  const months=Object.keys(M).sort().reverse();
  const wp=V.filter(i=>i.paid!=null),paidV=wp.reduce((a,i)=>a+i.paid*i.q,0),benV=wp.reduce((a,i)=>a+profit(i),0);
  const dly=V.filter(i=>i.d&&i.t&&i.d>i.t).map(i=>(i.d-i.t)/864e5),avgD=dly.length?Math.round(dly.reduce((a,b)=>a+b,0)/dly.length):null;
  const zz=S.filter(sleeps),zv=zz.reduce((a,i)=>a+(askP(i)||0)*i.q,0),zp=zz.filter(i=>i.paid!=null).reduce((a,i)=>a+i.paid*i.q,0);
  const cm=mk(Date.now()),pm=(()=>{const x=new Date();x.setDate(1);x.setMonth(x.getMonth()-1);return mk(x)})();
  const last6=[...Array(6)].map((_,j)=>{const x=new Date();x.setDate(1);x.setMonth(x.getMonth()-5+j);return mk(x)}),mx=Math.max(1,...last6.map(k=>Math.abs(M[k]?.b||0)));
  const kpi=`<div class="statB"><h3>En un coup d'œil</h3><div class="kpis">
    <div><span>Bénéfice ce mois</span><b class="${(M[cm]?.b||0)>=0?'okc':'koc'}">${eur(M[cm]?.b||0)}</b><span>mois dernier : ${eur(M[pm]?.b||0)}</span></div>
    <div><span>Marge moyenne</span><b>${paidV?Math.round(benV/paidV*100)+' %':'—'}</b><span>sur le prix payé</span></div>
    <div><span>Délai moyen de vente</span><b>${avgD!=null?avgD+' j':'—'}</b><span>de l'achat à la vente</span></div>
    <div><span>Argent immobilisé</span><b>${eur(paidS)}</b><span>payé pour le stock actuel</span></div></div>
    <div class="mbars">${last6.map(k=>{const b=M[k]?.b||0;return `<div><b style="font-size:10.5px">${b?Math.round(b)+'€':''}</b><i class="${b<0?'neg':''}" style="height:${Math.max(2,Math.abs(b)/mx*80)}%"></i><span>${new Date(k+'-01').toLocaleDateString('fr-FR',{month:'short'})}</span></div>`}).join('')}</div>
    <div class="small">Bénéfice des 6 derniers mois.</div></div>
  <div class="statB"><h3>😴 Stock qui dort</h3>${zz.length?`<div class="row2"><span>${(n=>n+' carte'+(n>1?'s':''))(zz.reduce((a,i)=>a+i.q,0))} en stock depuis plus de 60 jours</span><b>${eur(zv)}</b></div>${zp?`<div class="row2"><span>Argent bloqué dedans</span><b>${eur(zp)}</b></div>`:''}
    ${zz.sort((a,b)=>ageD(b)-ageD(a)).slice(0,6).map(i=>`<div class="row2"><span>${esc(i.fr||i.n)} <span class="sub">${esc(i.pr||'')} · ${ageD(i)} j</span></span><button class="lnk2" data-lower="${esc(i.k)}">${eur(askP(i))} → ${eur(Math.max(0.5,Math.round(askP(i)*(1-dropPct(i)/100)*10)/10))}</button></div>`).join('')}
    <button class="sec" data-godort="1" style="width:100%;margin-top:8px">Voir toutes les cartes qui dorment ›</button>
    <div class="small">Baisse conseillée : −10 % après 60 jours, −20 % après 120 jours, −25 % après 180 jours. Toucher un prix l'applique et passe la carte « En vente ».</div>`:'<div class="small">Aucune carte en stock depuis plus de 60 jours 👍</div>'}</div>`;
  $('#bList').innerHTML=kpi+srcHTML()+`<div class="statB"><h3>Par mois</h3>${months.length?`<table class="stt"><tr><th>Mois</th><th>Rachats</th><th>Ventes</th><th>Bénéfice</th></tr>${months.map(k=>{const r=M[k];return `<tr><td>${new Date(k+'-01').toLocaleDateString('fr-FR',{month:'long',year:'numeric'})}</td><td>${eur(r.a)}</td><td>${eur(r.ca)}</td><td class="${r.b>=0?'okc':'koc'}">${eur(r.b)}</td></tr>`}).join('')}</table>`:'<div class="small">Pas encore d\'achats ni de ventes enregistrés.</div>'}</div>
  <div class="statB"><h3>Ventes par plateforme</h3>${Object.keys(pl).length?Object.entries(pl).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<div class="bar2"><span>${esc(k)}</span><i style="width:${Math.max(4,v/Math.max(...Object.values(pl))*100)}%"></i><b>${eur(v)}</b></div>`).join(''):'<div class="small">Aucune vente.</div>'}</div>
  <div class="statB"><h3>Meilleures ventes</h3>${top.length?top.map(i=>`<div class="row2"><span>${esc(i.fr||i.n)} <span class="sub">${esc(i.pr||'')}</span></span><b class="okc">+${eur(profit(i))}</b></div>`).join(''):'<div class="small">Aucune vente avec prix d\'achat.</div>'}</div>`;
}
document.addEventListener('click',e=>{if(e.target.closest('[data-gosync]')){setTab('reglages');setSection('sync');return}if(e.target.closest('[data-godort]')){isf.mode='stock';isf.st='dort';setTab('inv')}});
document.addEventListener('click',e=>{if(e.target.closest('#compCsv')){
  const n=v=>v==null?'':String(v).replace('.',',');
  const rows=[['Date','Type','Pièce','Description','Plateforme / paiement','Montant (€)','Frais (€)','Coût d\'achat (€)','Bénéfice (€)']];
  const ev=[];
  for(const b of reg)ev.push([b.d,'Achat','Bon '+b.no,`${b.items.reduce((s,x)=>s+x.q,0)} cartes Pokémon (${b.seller.pre} ${b.seller.nom})`,b.pay,-b.total,'','','']);
  for(const i of SOLD())ev.push([i.d||i.t,'Vente','',`${i.q} × ${i.fr||i.n} ${i.pr||''}`,i.plat||'',(i.sp||0)*i.q,i.fee||0,i.paid!=null?i.paid*i.q:'',i.paid!=null?Math.round(profit(i)*100)/100:'']);
  ev.sort((a,b)=>a[0]-b[0]);
  for(const r of ev)rows.push([new Date(r[0]).toLocaleDateString('fr-FR'),...r.slice(1).map((x,j)=>j>=4&&x!==''?n(Math.round(x*100)/100):x)]);
  dlCsv(rows,'ventes-et-achats-pokemon');}});

/* ---------- Annonce de vente en un clic ---------- */
// Titre simple : « Florizarre Set de Base 15/102 - NM » ; langue indiquée seulement si ce n'est pas du français,
// version seulement si elle change la carte (Reverse, 1re édition…). État = celui du stock, jamais inventé s'il n'est pas renseigné.
const adVer=i=>{const l=String(i.lab||'').trim();return !l||i.gr||l.includes(' / ')||/^(normale?|holo|\d+)$/i.test(l)?'':l};
const adEt=i=>i.gr?`${i.gr.co} ${String(i.gr.n).replace('.',',')}`:i.et&&ETAT_TXT[i.et]?i.et:'';
// Vinted refuse les titres avec des caractères japonais ou trop de majuscules
const JPX=/[\u3000-\u30ff\u3400-\u9fff\uff00-\uffef]+/g;
const capR=t=>{const l=[...t].filter(c=>/\p{L}/u.test(c));return l.length?l.filter(c=>c!==c.toLowerCase()).length/l.length:0};
function vtTitle(t){if(capR(t)<=.5)return t;t=t.replace(/\p{Lu}{3,}(?=\d*\b)/gu,w=>w[0]+w.slice(1).toLowerCase());return t}
const JA_TR={'覚醒のドラム':'Tambour Éveil','ガラスのラッパ':'Trompette de Verre','ファイトゴング':'Gong de Combat','Nのポイントアップ':'PP Plus de N'}; // Dresseurs sans nom français dans l'index
const jaName=i=>{const n=i.fr||JA_TR[i.n]||i.n;if(i.lang!=='ja')return n;const t=n.replace(/^かがやく\s*(\S+)$/,'$1 Radieux').replace(JPX,' ').replace(/\s+/g,' ').trim();return !t||/^(ex|V|N|VMAX|VSTAR|GX)$/.test(t)?'Carte Dresseur':t};
function adText(i,plat){
  const p=saleP(i),lg={fr:'français',ja:'japonais',en:'anglais'}[i.lang]||'',nm=jaName(i),ver=adVer(i),et=adEt(i);
  const se=i.lang==='ja'?i.sid:i.sn,L3=i.lang==='ja'?' Jap':i.lang==='en'?' EN':'';
  let title=`${nm} ${se} ${i.pr||i.no}${L3}${ver?' '+ver:''}`.replace(/\s+/g,' ').trim()+(et?' - '+et:'');
  title=plat==='ebay'?('Carte Pokémon '+title).slice(0,80):vtTitle(title);
  const L=[`${nm}${i.lang==='ja'&&i.n!==nm?` (${i.n})`:''} · ${i.lang==='ja'&&i.sn?i.sid+' – '+i.sn:se} · ${i.pr||i.no}`,''];
  if(i.gr){const tx=GRTX[i.gr.co]?.[i.gr.n];L.push(`Carte gradée : ${et}${tx?' ('+tx+')':''}`);if(i.gr.cert)L.push(`Certificat n° ${i.gr.cert}${GRURL[i.gr.co]?` (vérifiable sur le site de ${i.gr.co})`:''}`)}else if(et)L.push(`État : ${ETAT_TXT[et]} (${et})`);
  if(p)L.push('Prix : '+eur(p));
  L.push('Langue : '+lg);if(ver)L.push('Version : '+ver);if(i.note&&!/^(Bon |Lot du |Échange du )/.test(i.note))L.push('Remarque : '+i.note);
  L.push('',i.gr?'Envoi soigné : boîtier emballé dans du papier bulle, en carton rigide, avec suivi.':'Envoi soigné : sleeve + toploader, sous enveloppe rigide.',plat==='ebay'?'Expédition rapide et suivie. Photos réelles de la carte vendue.':'Toutes mes cartes en vente sont affichées sur mon profil, réduction sur les lots !');
  return {title,body:L.join('\n'),p};
}
// Prix changé à la main dans l'annonce → la ligne « Prix » de la description suit
document.addEventListener('input',e=>{if(e.target.id!=='adP')return;const b=$('#adB'),v=parseEur(e.target.value);if(b&&v>0)b.value=b.value.replace(/^Prix : .*$/m,'Prix : '+eur(v))});
function adSheet(k,plat){
  const i=inv.find(x=>x.k===k);if(!i)return;plat=plat||'vinted';const a=adText(i,plat);
  $('#invEd').innerHTML=`<h2>Annonce</h2><div class="chips"><button data-adp="vinted" class="${plat==='vinted'?'on':''}">Vinted</button>${useEbay?`<button data-adp="ebay" class="${plat==='ebay'?'on':''}">eBay</button>`:''}</div>
  <label class="edl">Titre<input id="adT" value="${esc(a.title)}"></label>
  <label class="edl">Description<textarea id="adB" rows="11">${esc(a.body)}</textarea></label>
  ${plat==='vinted'?`<label class="edl">Prix<div class="eu"><input id="adP" inputmode="decimal" value="${a.p!=null?String(a.p).replace('.',','):''}"><span>€</span></div></label>
  <div class="adCp"><button data-cpy="adT">📋 Titre</button><button data-cpy="adB">📋 Description</button><button data-cpy="adP">📋 Prix</button></div>
  <a class="addInv" href="https://www.vinted.fr/items/new" target="_blank" rel="noopener" style="display:block;text-align:center;text-decoration:none">🛍️ Ouvrir Vinted (nouvelle annonce)</a>
  <div class="small">Vinted a un champ pour chaque info : copie le titre, colle-le, puis la description, puis le prix. </div>`:''}
  <button class="addInv" data-adph="${esc(k)}" style="width:100%;margin-top:8px">📸 Photos de l'annonce : recto, verso et coins</button>
  ${i.pub?.v?`<button class="sec" data-unpub="${esc(k)}" style="width:100%;margin-top:8px">🟢 En ligne depuis le ${new Date(i.pub.v).toLocaleDateString('fr-FR')} · marquer hors ligne</button>`:`<button class="sec" data-annpub="${esc(k)}" style="width:100%;margin-top:8px">✓ Je l'ai publiée sur Vinted</button>`}
  <div class="srow"><button class="${plat==='vinted'?'sec':'addInv'}" id="adCopy" style="flex:2;margin:0">📋 Copier titre + description</button><button class="sec" id="adBack" style="flex:1;margin:0">Retour</button></div>
  ${i.st!=='vente'?`<button class="sec" id="adSet" style="width:100%;margin-top:8px">🏷️ Passer la carte « En vente »${a.p?' à '+eur(a.p):''}</button>`:''}`;
  $('#invEd').dataset.ad=k;
}
$('#invEd').addEventListener('click',async e=>{
  const k=$('#invEd').dataset.ad;
  if(e.target.closest('#edAd')){adSheet(edK);return}
  if(!k)return;
  const pb=e.target.closest('[data-adp]');if(pb){adSheet(k,pb.dataset.adp);return}
  const cp=e.target.closest('[data-cpy]');if(cp){const el=$('#'+cp.dataset.cpy);try{await navigator.clipboard.writeText(el.value);toast('📋 '+cp.textContent.replace('📋','').trim()+' copié')}catch(_){el.select();toast('Sélectionne et copie le texte')}return}
  const ph=e.target.closest('[data-adph]');if(ph){const i=inv.find(x=>x.k===ph.dataset.adph);if(!i)return;$('#invSheet').hidden=true;camStart(null,{n:i.n,no:i.pr||i.no,sn:i.sn||i.sid,lang:i.lang,et:i.et,k:i.k});return}
  if(e.target.closest('#adCopy')){try{await navigator.clipboard.writeText($('#adT').value+'\n\n'+$('#adB').value);toast('📋 Annonce copiée')}catch(_){toast('Copie impossible : sélectionne le texte')}return}
  if(e.target.closest('#adSet')){const i=inv.find(x=>x.k===k);if(i){i.st='vente';const a=adText(i);if(i.vp==null&&a.p)i.vp=a.p;i.u=Date.now();saveInv();toast('🏷️ Carte en vente')}delete $('#invEd').dataset.ad;edK=k;drawEd();return}
  if(e.target.closest('#adBack')){delete $('#invEd').dataset.ad;edK=k;drawEd()}
},true);

/* ---------- Frais de vente (réglages) ---------- */
function feeUI(){
  const el=$('#feeBox');if(!el)return;
  el.innerHTML=`<div class="small">Pour calculer ce que tu touches vraiment à chaque vente.</div>
  
  <table class="gridT"><tr><th></th><th>Commission</th><th>Fixe / vente</th></tr>${SELLP().map(k=>`<tr><td><b>${k}</b></td><td><div class="eu"><input data-fp="${k}" inputmode="decimal" value="${String(fees[k].pct).replace('.',',')}"><span>%</span></div></td><td><div class="eu"><input data-ff="${k}" inputmode="decimal" value="${String(fees[k].fix).replace('.',',')}"><span>€</span></div></td></tr>`).join('')}</table>
  <label class="chk"><input type="checkbox" id="useEbay" ${useEbay?'checked':''}> Vendre aussi sur eBay (frais par défaut 12 % + 0,35 €, à vérifier dans ton compte)</label>`;
}
/* ---------- Grille de prix selon l'état (réglages) ---------- */
function gridUI(){
  const el=$('#gridBox');if(!el)return;
  const T=(grid.tiers||[]).slice().sort((x,y)=>x.max-y.max),top=T.length?T[T.length-1].max:0,nm=buyBase('NM');
  const ex=v=>{const x=bidAt(v,buyPctV('NM',v));return x>0?eur(x):'—'};
  // Résumé : une ligne par tranche de cote, du plus cher au moins cher
  const rows=[[`Cote de ${eur(top)} et plus`,nm,Math.max(20,top*2)]];
  for(let i=T.length-1;i>=0;i--){const lo=i?T[i-1].max:0;rows.push([lo?`De ${eur(lo)} à ${eur(T[i].max)}`:`Moins de ${eur(T[i].max)}`,T[i].pct,lo?+((lo+T[i].max)/2).toFixed(2):+(T[i].max/2).toFixed(2)])}
  const sum=$('#prixSum');
  if(sum)sum.innerHTML=`<table class="gridT sumT"><tr><th>Carte NM</th><th>Tu proposes</th><th>Exemple</th></tr>${rows.map(([t,p,v])=>`<tr><td>${t}</td><td><b class="pct">${p} %</b></td><td class="sub">cote ${eur(v)} → <strong style="color:var(--ink)">${ex(v)}</strong></td></tr>`).join('')}</table>
  <div class="small">Pour un autre état, le % baisse selon le tableau 3 (ex. EX = ${buyBase('EX')} % au lieu de ${nm} %). Le chiffre « TON MAX » affiché sur chaque carte applique déjà tout ça.</div>`;
  const tb=$('#tierBox');
  if(tb)tb.innerHTML=`<table class="gridT"><tr><th>Cote de la carte</th><th style="width:130px">Rachat NM</th></tr>${T.map((t,i)=>{const lo=i?T[i-1].max:0;return `<tr><td>${lo?`De ${eur(lo)} à ${eur(t.max)}`:`Moins de ${eur(t.max)}`}</td><td><div class="eu"><input data-gt="${grid.tiers.indexOf(t)}" inputmode="numeric" value="${t.pct}" aria-label="Rachat NM cote sous ${eur(t.max)}"><span>%</span></div></td></tr>`}).join('')}<tr><td>${eur(top)} et plus</td><td class="sub" style="text-align:right;padding-right:12px">${nm} % (réglage 1)</td></tr></table>`;
  el.innerHTML=`<div class="small">Rachat : ce que tu proposes, en % de la cote. Vente : prix conseillé quand tu revends. La ligne NM du rachat est le même réglage que le 1.</div>
  <table class="gridT"><tr><th>État</th><th>Rachat</th><th>Vente</th></tr>${ETS.map(k=>`<tr><td><b>${k}</b> <span class="sub">${ETAT_TXT[k]}</span></td>
  <td><div class="eu"><input data-gb="${k}" inputmode="numeric" value="${buyBase(k)}" aria-label="Rachat ${k}"><span>%</span></div></td>
  <td><div class="eu"><input data-gs="${k}" inputmode="numeric" value="${grid.sell[k]}" aria-label="Vente ${k}"><span>%</span></div></td></tr>`).join('')}</table>`;
  const gb=$('#gradBox');
  if(gb)gb.innerHTML=`<table class="gridT"><tr><td style="white-space:normal">Rachat d'une carte gradée<div class="sub">% du prix de vente constaté sur eBay (ventes terminées)</div></td><td style="width:110px"><div class="eu"><input id="grRateIn" inputmode="numeric" value="${grRate}" aria-label="Rachat carte gradée"><span>%</span></div></td></tr></table>`;
}
document.addEventListener('change',e=>{
  if(e.target.id==='grRateIn'){grRate=Math.min(100,Math.max(10,parseInt(e.target.value)||70));ls.set('grRate',grRate);gridUI();toast('✓ Rachat gradée : '+grRate+' %');return}
  if(e.target.id==='useEbay'){useEbay=e.target.checked;ls.set('useEbay',useEbay);feeUI();toast(useEbay?'eBay activé':'Ventes sur Vinted uniquement');return}
  const fp=e.target.dataset?.fp,ff=e.target.dataset?.ff;
  if(fp||ff){const v=Math.max(0,parseEur(e.target.value)||0);if(fp)fees[fp].pct=v;else fees[ff].fix=v;ls.set('fees',fees);feeUI();toast('✓ Frais enregistrés');return}
  const b=e.target.dataset?.gb,sv=e.target.dataset?.gs,tv=e.target.dataset?.gt;if(!b&&!sv&&tv==null)return;
  const v=Math.min(100,Math.max(1,parseInt(e.target.value)||0));
  if(b){grid.buy[b]=v;if(b==='NM'){cfg.pct=v;ls.set('cfg',cfg);if(typeof sPct!=='undefined'&&sPct){sPct.value=v;$('#sPv').textContent=v+' %'}}}
  else if(sv)grid.sell[sv]=v;
  else grid.tiers[+tv].pct=v;
  ls.set('grid',grid);gridUI();toast('✓ Grille enregistrée');if(typeof syncSoon==='function')syncSoon();if(tab==='inv')invList();
});
document.addEventListener('click',e=>{if(e.target.closest('#gridReset')){grid=JSON.parse(JSON.stringify(GRID0));cfg.pct=grid.buy.NM;ls.set('cfg',cfg);ls.set('grid',grid);grRate=70;ls.set('grRate',grRate);if(sPct){sPct.value=cfg.pct;$('#sPv').textContent=cfg.pct+' %'}pctChips();gridUI();toast('✓ Réglages conseillés remis')}});

/* ---------- Mon nom (réglages) ---------- */
function brandUI(){
  const el=$('#brandBox');if(!el)return;
  el.innerHTML=`<div class="small">${ESS?'Affiché en haut de tes reçus de vente.':'Affiché sur la vue client, les bons de rachat et les reçus de vente.'}</div>
  <label class="edl">Nom affiché<input id="brName" value="${esc(brand.name)}" placeholder="ex. Alex Cartes"></label>
  <label class="edl">Adresse<input id="brAddr" value="${esc(brand.addr)}"></label>
  <label class="edl">Téléphone / e-mail / Instagram<input id="brContact" value="${esc(brand.contact)}"></label>
  <div class="srow" style="align-items:center">${brand.logo?`<img src="${esc(brand.logo)}" alt="" style="width:54px;height:54px;border-radius:12px;object-fit:contain;background:#fff">`:''}<label class="sec" style="display:inline-flex;align-items:center;cursor:pointer;margin:0;height:44px;padding:0 16px;border-radius:15px;border:1px solid var(--line2);background:var(--s2);font-weight:700;font-size:14px">${brand.logo?'Changer le logo':'Ajouter mon logo'}<input type="file" id="brLogo" accept="image/*" hidden></label>${brand.logo?'<button class="sec" id="brLogoDel" style="margin:0">Retirer</button>':''}</div>
  ${ESS?'':`<div class="edsec">Vue client</div>
  <div class="small">Le bouton « 👁 Vue client » montre l'appli exactement comme la voit un client (cote + ton prix de reprise). Pour revenir : maintiens « 👁 Revenir » appuyé 1 seconde, sans code.</div>`}`;
  gridUI();
}
document.addEventListener('change',async e=>{
  const id=e.target.id;
  const map={brName:'name',brAddr:'addr',brContact:'contact'};
  if(map[id]){brand[map[id]]=e.target.value.trim();ls.set('brand',brand);applyClient();if(typeof syncSoon==='function')syncSoon();return}
  if(id==='brLogo'&&e.target.files[0]){const f=e.target.files[0];const img=new Image();img.onload=()=>{const s=Math.min(1,256/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*s);c.height=Math.round(img.height*s);c.getContext('2d').drawImage(img,0,0,c.width,c.height);brand.logo=c.toDataURL('image/png');ls.set('brand',brand);brandUI();applyClient();URL.revokeObjectURL(img.src)};img.src=URL.createObjectURL(f)}
});
document.addEventListener('click',e=>{
  if(e.target.closest('#brLogoDel')){brand.logo='';ls.set('brand',brand);brandUI();applyClient();return}
  const cp=e.target.closest('[data-cp]');if(cp){cli.pct=Math.min(100,Math.max(10,cli.pct+ +cp.dataset.cp));ls.set('cli',cli);brandUI();return}
});

/* ---------- Écran de démarrage : vérifie les mises à jour puis charge les cartes ---------- */
const APP_V='__APP_V__';
// Sécurité : l'écran de démarrage ne reste jamais bloqué plus de 12 s
setTimeout(()=>{const sp=$('#splash');if(sp&&!sp.classList.contains('out')){sp.classList.add('out');setTimeout(()=>sp.remove(),600);try{syncUI();applyClient()}catch(e){}}},12000);
window.__vt={parisT,phBlack,zipFiles,phInfo,liBuildRaw:()=>liBuild(),gdEval,gdRead,gdSheet,gdFill,gdLive,wkHigh,wkRes,phLocate,phCv,annWarp,liBuild2:()=>liBuild().map(g=>({n:g.L.length,t:g.title,p:g.p,sum:g.sum,ph:g.L.filter(hasPh).length,b:g.body(g.p),ids:g.L.map(i=>i.id)})),get LOTS(){return LOTS},vmPull,vmMerge,get VMS(){return VMS},phRetry,cmParse,vsParse,liBuild,get CMO(){return CMO},vtTodo,phSave,adText,invList,get inv(){return inv},get ANNQ(){return ANNQ},get AD(){return VTAD?.a},get GRF(){return GRF},get TR(){return TR},trSum,dblGroups,dxLoad,anaMoves,get LANG(){return LANG},syncT(t){sync={...sync,on:true,token:t}},get PHI(){return PHI},get ANN(){return ANN},phGet,phImport,invImport,setPh:v=>ls.set('phObl',v)}; // tests du bouton VINTED
window.__audit={parse,find,setOf,printed,fetchCard,makeState,decide,bidAt,buyPctV,isPromo,loadDB,setLang,get byId(){return byId},get DB(){return DB},get cfg(){return cfg},get grid(){return grid},get LANG(){return LANG}};
(async function boot(){
  const sp=$('#splash'),msg=t=>$('#spMsg').textContent=t,spQ=[],spT={t:0},fill=p=>{
    // les étapes s'affichent l'une après l'autre (au moins 0,6 s chacune) pour qu'on voie l'animation de lancement
    const at=Date.now();spT.t=at;
    setTimeout(()=>{$('#spFill').style.width=p+'%';document.querySelectorAll('#spSteps li').forEach(li=>{const v=+li.dataset.s;li.classList.toggle('ok',p>=v);li.classList.toggle('now',p<v&&p>=v-45)})},at-Date.now())};
  try{const seen=(ls.get('seen',[])||[]).map(x=>x.io&&photos(x.io)[0]),st=(ls.get(USER?'col':'inv',[])||[]).filter(i=>i.img).map(i=>i.img+'/low.webp');
    let u=[...new Set([...seen,...st].filter(Boolean))].slice(0,28);
    if(u.length<12)u=u.concat(['199','151','025','006','150','205','124','065','009','143','094','038','052','054','113','007'].map(n=>`https://assets.tcgdex.net/fr/sv/sv03.5/${n}/low.webp`));
    const w=$('#spWall');if(w){const n=innerWidth>=700?42:24;w.innerHTML=Array.from({length:n},(_,i)=>`<img alt="" src="${esc(u[i%u.length])}" onload="this.classList.add('on')" onerror="this.remove()">`).join('')}}catch(e){}
  const t0=Date.now();
  $('#spV').textContent=APP_V.startsWith('__')?'version locale':'version '+APP_V;
  fill(15);msg('Recherche de mise à jour…');
  try{
    if(navigator.onLine===false)throw new Error('hors ligne');
    const r=await fetch('version.json?t='+Date.now(),{cache:'no-store',signal:AbortSignal.timeout(1800)});
    const v=(await r.json()).v;
    if(v&&v!==APP_V&&!APP_V.startsWith('__')&&sessionStorage.getItem('upd')!==v){
      sessionStorage.setItem('upd',v);fill(45);msg('Nouvelle version trouvée : installation…');
      // Nettoyage limité à 2 s (sur iPhone, ces appels peuvent ne jamais répondre), puis rechargement forcé
      const clean=(async()=>{try{const ks=await caches.keys();await Promise.all(ks.filter(k=>k!=='pokealex-img').map(k=>caches.delete(k)));const reg=await navigator.serviceWorker?.getRegistration();await reg?.update()}catch(e){}})();
      await Promise.race([clean,new Promise(r=>setTimeout(r,2000))]);
      location.replace(location.pathname+'?v='+encodeURIComponent(v)+location.hash);
      setTimeout(()=>location.reload(),4000);
      return;
    }
    fill(40);msg('Application à jour ✓');
  }catch(e){fill(40);msg('Hors connexion : version enregistrée');}
  fill(55);
  try{await Promise.race([loadDB(),new Promise(r=>setTimeout(r,6000))])}catch(e){}
  fill(85);
  if(tab==='recherche'&&!input&&!RES)idle();
  if(DB)msg(`${DB.cards.length.toLocaleString('fr-FR')} cartes ${L().adjs} · prêt`);
  fill(100);
  await new Promise(r=>setTimeout(r,Math.max(120,450-(Date.now()-t0))));
  sp.classList.add('out');setTimeout(()=>sp.remove(),600);
  syncUI();syncNow();applyClient();
  setTimeout(()=>{if(Date.now()-ls.get('iRefT',0)>20*36e5)refreshPrices()},5000);
})();
/* ---------- Thème clair / sombre ---------- */
let theme=ls.get('theme','dark');
const LIGHTQ=matchMedia('(prefers-color-scheme: light)');
function applyTheme(){
  const r=theme==='auto'?(LIGHTQ.matches?'light':'dark'):theme;
  document.documentElement.dataset.theme=r;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content',r==='light'?'#f2f4f8':'#0b1022');
  document.querySelectorAll('[data-theme-set]').forEach(b=>b.classList.toggle('on',b.dataset.themeSet===theme));
}
LIGHTQ.addEventListener('change',applyTheme);
/* Style de l'appli : « Nouveau » (C + A) ou « Classique » */
let skin=ls.get('skin','ca')==='classic'?'classic':'ca';
function applySkin(){document.documentElement.dataset.skin=skin;document.querySelectorAll('[data-skin-set]').forEach(b=>b.classList.toggle('on',b.dataset.skinSet===skin))}
document.addEventListener('click',e=>{const b=e.target.closest('[data-skin-set]');if(!b)return;skin=b.dataset.skinSet==='classic'?'classic':'ca';ls.set('skin',skin);applySkin();toast(skin==='ca'?'✓ Nouveau style':'✓ Style classique')});
applySkin();
document.addEventListener('click',e=>{
  const set=e.target.closest('[data-theme-set]'),tog=e.target.closest('[data-theme-toggle]');
  if(!set&&!tog)return;
  theme=set?set.dataset.themeSet:(document.documentElement.dataset.theme==='light'?'dark':'light');
  ls.set('theme',theme);applyTheme();
  if(tog)toast(theme==='light'?'☀️ Thème clair':'🌙 Thème sombre');
});
applyTheme();
/* ---------- Petite notification ---------- */
let toastT;function toast(t){const el=$('#toast');el.textContent=t;el.hidden=false;el.style.animation='none';el.offsetHeight;el.style.animation='';clearTimeout(toastT);toastT=setTimeout(()=>el.hidden=true,2200)}
/* ---------- Raccourcis clavier (Mac) ---------- */
document.addEventListener('keydown',e=>{
  if(e.target.closest&&e.target.closest('input,textarea,select'))return;
  const tabs=ESS?['recherche','inv','ventes','bilan','reglages']:['recherche','inv','marche','bilan','reglages'];
  if((e.metaKey||e.ctrlKey)&&/^[1-5]$/.test(e.key)){e.preventDefault();setTab(tabs[+e.key-1]);return}
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='f'){e.preventDefault();if(tab!=='recherche')setTab('recherche');$('#nameBtn').click();return}
  if(tab!=='recherche')return;
  if((e.metaKey||e.ctrlKey)&&e.key==='Enter'){e.preventDefault();e.stopImmediatePropagation();const b=document.querySelector('#res .card [data-inv]');if(b)b.click();else toast('Cherche d\'abord une carte');return}
  if(e.key==='Tab'&&!e.metaKey&&!e.altKey){e.preventDefault();const ks=Object.keys(LANGS);setLang(ks[(ks.indexOf(LANG)+(e.shiftKey?ks.length-1:1))%ks.length]);toast(`${L().flag} Cartes ${L().adjs}`);}
},true);
loadDB().catch(()=>{});
const startTab=location.hash.slice(1);
if(['inv','ventes','tendances','stock','wish','bilan','marche','reglages'].includes(startTab))setTab(startTab);
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
/* ---------- Effets : carte qui vole vers le Stock, chiffres animés, reflet holo ---------- */
const RM=matchMedia('(prefers-reduced-motion: reduce)');
function flyToStock(img){
  if(!img||RM.matches||!img.getBoundingClientRect)return;
  const t=document.querySelector('#nav button[data-t=inv]');if(!t)return;
  const a=img.getBoundingClientRect(),b=t.getBoundingClientRect(),c=document.createElement('img');
  c.src=img.currentSrc||img.src;c.className='flyc';c.alt='';
  Object.assign(c.style,{left:a.left+'px',top:a.top+'px',width:a.width+'px',height:a.height+'px'});
  document.body.appendChild(c);
  const dx=b.left+b.width/2-(a.left+a.width/2),dy=b.top+b.height/2-(a.top+a.height/2);
  c.animate([{transform:'translate(0,0) scale(1) rotate(0)',opacity:1},{transform:`translate(${dx*.5}px,${dy*.35-60}px) scale(.7) rotate(-8deg)`,opacity:1,offset:.45},{transform:`translate(${dx}px,${dy}px) scale(.15) rotate(12deg)`,opacity:.2}],{duration:750,easing:'cubic-bezier(.5,0,.3,1)'}).onfinish=()=>{c.remove();t.animate([{transform:'scale(1)'},{transform:'scale(1.18)'},{transform:'scale(1)'}],{duration:320,easing:'ease-out'})};
}
let LASTN=new WeakMap(),lastBid=0;
function countUp(el){
  const to=+el.dataset.to;if(!isFinite(to)||el.dataset.a)return;el.dataset.a=1;
  // ton max : affiché tout de suite à sa vraie valeur (pas de chiffre qui défile depuis la carte précédente)
  if(el.classList.contains('bid')){lastBid=to;el.textContent=eur(to);el.classList.remove('pop');void el.offsetWidth;el.classList.add('pop');return}
  const from=to*.7;
  if(RM.matches||Math.abs(to-from)<.01){el.textContent=eur(to);return}
  const t0=performance.now(),D=550;
  const step=n=>{const k=Math.min(1,(n-t0)/D),e=1-Math.pow(1-k,3);el.textContent=eur(from+(to-from)*e);if(k<1)requestAnimationFrame(step)};
  requestAnimationFrame(step);
}
new MutationObserver(()=>document.querySelectorAll('[data-to]:not([data-a])').forEach(countUp)).observe(document.getElementById('app'),{childList:true,subtree:true});
/* Reflet holographique : suit l'inclinaison du téléphone (ou la souris sur Mac) */
let gyroOn=false;
function gyro(e){const x=Math.max(-25,Math.min(25,e.gamma||0)),y=Math.max(-25,Math.min(25,(e.beta||0)-50)),r=document.documentElement.style;
  r.setProperty('--gx',(x/2.5).toFixed(1));r.setProperty('--gy',(-y/3).toFixed(1));r.setProperty('--hx',(50+x*2).toFixed(0))}
function startGyro(){if(gyroOn)return;gyroOn=true;document.documentElement.classList.add('gyro');addEventListener('deviceorientation',gyro)}
if(typeof DeviceOrientationEvent!=='undefined'&&!DeviceOrientationEvent.requestPermission&&matchMedia('(pointer:coarse)').matches)startGyro();
document.addEventListener('pointerdown',e=>{if(gyroOn||!e.target.closest('.phw'))return;
  if(typeof DeviceOrientationEvent!=='undefined'&&DeviceOrientationEvent.requestPermission)DeviceOrientationEvent.requestPermission().then(st=>{if(st==='granted')startGyro()}).catch(()=>{})},true);
document.addEventListener('pointermove',e=>{if(gyroOn||e.pointerType!=='mouse')return;const w=e.target.closest&&e.target.closest('.phw');if(!w)return;
  const r=w.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
  w.style.setProperty('--gx',((x-.5)*16).toFixed(1));w.style.setProperty('--gy',((.5-y)*12).toFixed(1));w.style.setProperty('--hx',(x*100).toFixed(0));w.classList.add('live')});
document.addEventListener('pointerout',e=>{const w=e.target.closest&&e.target.closest('.phw');if(w&&!w.contains(e.relatedTarget)){w.classList.remove('live');w.style.removeProperty('--gx');w.style.removeProperty('--gy')}});

/* ---------- Clavier Mac : Échap ferme les écrans plein écran, et la frappe ne part pas dans la recherche derrière ---------- */
addEventListener('keydown',e=>{
  const cam=CAM&&!$('#cam')?.hidden,ng=!$('#nego')?.hidden;if(!cam&&!ng)return;
  if(e.target.closest?.('input,textarea,select'))return;
  if(e.key==='Escape'){if(cam)camStop();else{$('#nego').hidden=true;NEGO=null}}
  else if(cam&&(e.key===' '||e.key==='Enter'))camShoot();
  else if(ng&&e.key==='Enter')$('#nego [data-ngok]')?.click();
  else return;
  e.preventDefault();e.stopImmediatePropagation();
},true);
addEventListener('keydown',e=>{const cam=CAM&&!$('#cam')?.hidden,ng=!$('#nego')?.hidden;if((cam||ng)&&!e.metaKey&&!e.target.closest?.('input,textarea,select'))e.stopImmediatePropagation()},true);
/* ---------- Effets de saison : neige, pétales, lucioles, feuilles ---------- */
function seasonOf(d=new Date()){const m=d.getMonth();return m===11||m<2?'neige':m<5?'petales':m<8?'lucioles':'feuilles'}
const SEA_TXT={neige:'❄️ neige de Noël et d\'hiver',petales:'🌸 pétales de printemps',lucioles:'✨ lucioles d\'été',feuilles:'🍂 feuilles d\'automne'};
/* ================= Appli publique (collection, gratuite) — admin réservé au créateur ================= */
const ADMIN_SALT='pokealex-admin|';
async function sha256(t){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}
async function adminTry(code){const h=await sha256(ADMIN_SALT+String(code||'').trim());if(h===ADMIN_H){ls.set('admH',h);try{sessionStorage.removeItem('client')}catch(x){}toast(VIEWCLI?'🔓 Retour à ton espace créateur':'🔓 Mode créateur activé sur cet appareil');setTimeout(()=>location.reload(),700);return true}return false}
function adminQuit(){try{localStorage.removeItem('admH')}catch(e){}ls.set('admH','');toast('Mode créateur retiré de cet appareil');setTimeout(()=>location.reload(),700)}
// réglages de rachat publiés par le créateur (prix, grille, contact) : lus par l'appli publique
async function proLoad(){
  if(!USER)return;
  // deux sources : la publication de la nuit, et la boîte aux lettres (mise à jour toutes les 20 min) → on garde la plus récente
  const get=async u=>{try{const r=await fetch(u,{cache:'no-store'});return r.ok?await r.json():null}catch(e){return null}};
  const [a,b]=await Promise.all([get('data/pro.json?t='+Math.floor(Date.now()/6e5)),get('https://raw.githubusercontent.com/Velkair/PokeAlex/mailbox/pro.json?t='+Math.floor(Date.now()/6e5))]);
  try{const P=[a,b].filter(x=>x&&x.cfg).sort((x,y)=>String(y.at||'').localeCompare(String(x.at||'')))[0];if(!P)return;const old=JSON.stringify(ls.get('pro',null));if(JSON.stringify(P)!==old){ls.set('pro',P);proApply(P);if(RES)drawRes();else if(tab==='recherche'&&!input)idle()}}catch(e){}
}
function proApply(P){if(!P)return;if(P.cfg)Object.assign(cfg,P.cfg);if(P.grid?.buy)grid={...JSON.parse(JSON.stringify(GRID0)),buy:{...GRID0.buy,...P.grid.buy},tiers:Array.isArray(P.grid.tiers)?P.grid.tiers:GRID0.tiers};if(P.brand)brand={...brand,...Object.fromEntries(Object.entries(P.brand).filter(([k,v])=>v))}}
/* Ma collection (vue publique du stock) */
function colList(it){
  const val=it.reduce((a,i)=>a+(VP(i)||0)*i.q,0),n=it.reduce((a,i)=>a+i.q,0),all=STK(),full=all.reduce((a,i)=>a+(VP(i)||0)*i.q,0);
  $('#iTot').innerHTML=`<div class="hero"><span class="hk">Valeur de ma collection</span><span class="hv" data-to="${full}">${eur(full)}</span><span class="hp">${all.reduce((a,i)=>a+i.q,0)} cartes · ${all.length} différentes</span>${valSpark()}</div>`;
  recVal(full);
  if(!all.length){$('#iList').innerHTML=`<div class="msg">Ta collection est vide.<br>Cherche une carte puis touche <b>📚 Ajouter à ma collection</b>, ou scanne tes cartes à la suite.<br><br><button class="sec" data-colscan="1" style="width:auto;padding:0 18px">📷 Scanner mes cartes</button></div>`;return}
  if(!it.length){$('#iList').innerHTML='<div class="msg">Aucune carte ne correspond.</div>';return}
  $('#iList').innerHTML=`<div class="sub" style="margin:2px 0 10px">${n} carte${n>1?'s':''} affichée${n>1?'s':''} · ${eur(val)}</div><div class="colG">${it.map(i=>`<button class="colC" data-colk="${esc(i.k)}">${imgTag({id:i.id,no:i.no,sid:i.sid,image:i.img,lang:i.lang})}${i.q>1?`<em>×${i.q}</em>`:''}<b>${esc(i.fr||i.n)}</b><span class="sub">${LANGS[i.lang]?.code||''} · ${esc(i.pr||i.no)} · ${esc(i.et||'NM')}</span><span class="cv">${VP(i)!=null?eur(VP(i)*i.q):'—'}</span>${i.cl?`<span class="cl">📒 ${esc(i.cl)}${i.pg?' p.'+i.pg:''}</span>`:''}</button>`).join('')}</div>`;
}
function colEdit(k){
  const i=inv.find(x=>x.k===k);if(!i)return;
  gSheet(`<div class="ceH">${imgTag({id:i.id,no:i.no,sid:i.sid,image:i.img,lang:i.lang})}<div><h2 style="margin:0">${esc(i.fr||i.n)}</h2><div class="sub">${LANGS[i.lang]?.flag||''} ${esc(i.lang==='ja'?i.sid:i.sn)} · ${esc(i.pr||i.no)}${i.lab?' · '+esc(i.lab):''}</div><div class="sub">Cote ${i.price!=null?eur(i.price):'—'} · ${PRO_OFFER(i)}</div></div></div>
  <div class="edsec">Quantité</div><div class="qty big"><button data-ceq="-1" aria-label="Retirer">−</button><b>${i.q}</b><button data-ceq="1" aria-label="Ajouter">+</button></div>
  <div class="edsec">État</div><div class="ets">${ETS.map(e=>`<button data-cet="${e}" class="${(i.et||'NM')===e?'on':''}" title="${ETAT_TXT[e]}">${e}</button>`).join('')}</div>
  <div class="edg2" style="margin-top:12px"><label>Classeur<input id="ceCl" value="${esc(i.cl||'')}" placeholder="ex. A" autocomplete="off"></label><label>Page<input id="cePg" inputmode="numeric" value="${i.pg||''}"></label></div>
  <div class="edg2"><label>Case (1 à 9)<input id="ceCs" inputmode="numeric" value="${i.cs||''}"></label><label>Obtenue le<input id="ceBd" type="date" value="${new Date(i.bd||i.t||Date.now()).toISOString().slice(0,10)}"></label></div>
  <div class="edg2"><label>Mon avis<select id="ceRate"><option value="">—</option>${[1,2,3,4,5].map(r=>`<option value="${r}"${i.rate==r?' selected':''}>${'★'.repeat(r)}</option>`).join('')}</select></label><label>Note<input id="ceNote" value="${esc(i.note||'')}" autocomplete="off"></label></div>
  <button class="sec" data-ceopen="${esc(i.id)}" style="width:100%">Voir la fiche prix</button>
  <button class="sec" data-cesell="${esc(k)}" style="width:100%">💶 La vendre à ${esc(brandName())}</button>
  <button class="sec" data-cedel="${esc(k)}" style="width:100%;color:var(--bad)">Retirer de ma collection</button>
  <button class="close" data-gclose="1">Fermer</button>`);
  $('#gIn').dataset.cek=k;
}
const PRO_OFFER=i=>{const o=i.price!=null?offerOf(i.price,i.et||'NM'):null;return o>0?`${esc(brandName())} te l'achète ${eur(o)}`:''};
document.addEventListener('click',e=>{
  if(!USER)return;
  const c=e.target.closest('[data-colk]');if(c){colEdit(c.dataset.colk);return}
  if(e.target.closest('[data-colscan]')){camStart('col');return}
  const k=$('#gIn')?.dataset.cek,i=k&&inv.find(x=>x.k===k);
  const q=e.target.closest('[data-ceq]');if(q&&i){i.q=Math.max(1,i.q+ +q.dataset.ceq);i.u=Date.now();saveInv();colEdit(k);if(tab==='inv')invList();return}
  const et=e.target.closest('[data-cet]');if(et&&i){i.et=et.dataset.cet;i.u=Date.now();saveInv();colEdit(k);if(tab==='inv')invList();return}
  const op=e.target.closest('[data-ceopen]');if(op){gClose();showCard(op.dataset.ceopen,i?.lang);return}
  const se=e.target.closest('[data-cesell]');if(se&&i){gClose();const ok=lot.find(x=>x.id===i.id&&x.lang===i.lang);if(!ok)lot.push({k:i.lang+'|'+i.id+'|'+(i.lab||''),id:i.id,lang:i.lang,n:i.n,fr:i.fr,sid:i.sid,sn:i.sn,no:i.no,pr:i.pr,lab:i.lab||'',img:i.img,price:i.price,max:i.price!=null?bid(i.price):null,offer:offerOf(i.price,i.et||'NM'),et:i.et||'NM',q:1,pid:i.pid||null});saveLot();openLot();return}
  const d=e.target.closest('[data-cedel]');if(d){const kk=d.dataset.cedel;if(!d.classList.contains('arm')){d.classList.add('arm');d.textContent='Confirmer : retirer cette carte';return}inv=inv.filter(x=>x.k!==kk);saveInv();gClose();if(tab==='inv')invList();toast('Carte retirée de ta collection');return}
});
document.addEventListener('change',e=>{
  if(!USER)return;const k=$('#gIn')?.dataset.cek,i=k&&inv.find(x=>x.k===k);if(!i)return;
  const id=e.target.id,v=e.target.value.trim();
  if(id==='ceCl')i.cl=v||undefined;else if(id==='cePg')i.pg=parseInt(v)||undefined;else if(id==='ceCs')i.cs=Math.min(9,Math.max(1,parseInt(v)||0))||undefined;
  else if(id==='ceBd')i.bd=v?new Date(v).getTime():undefined;else if(id==='ceRate')i.rate=v?+v:undefined;else if(id==='ceNote')i.note=v||undefined;else return;
  i.u=Date.now();saveInv();if(tab==='inv')invList();
});
/* Sauvegarde de la collection : fichier, ou lien de transfert vers un autre appareil */
function colBackup(){
  const n=inv.reduce((a,i)=>a+i.q,0);
  gSheet(`<h2>💾 Sauvegarde</h2><div class="small">Ta collection (${n} cartes) est gardée sur cet appareil. Fais une sauvegarde de temps en temps, ou transfère-la vers un autre appareil.</div>
  <button class="addInv" data-bk2="file">⬇ Enregistrer un fichier de sauvegarde</button>
  <button class="sec" data-bk2="link" style="width:100%">🔗 Lien de transfert (vers mon autre appareil)</button>
  <label class="sec" style="display:grid;place-items:center;width:100%;cursor:pointer">⬆ Restaurer depuis un fichier<input type="file" id="bkIn" accept=".json,application/json" hidden></label>
  <div class="small">Le lien de transfert contient ta collection : envoie-le-toi (AirDrop, e-mail, message) et ouvre-le sur l'autre appareil.</div>
  <button class="close" data-gclose="1">Fermer</button>`);
}
const colPayload=()=>({app:'PokeAlex-collection',v:1,date:new Date().toISOString(),col:inv,wish});
function colMerge(d){if(!d||!Array.isArray(d.col))throw new Error('fichier non reconnu');let n=0;const m=new Map(inv.map(i=>[i.k,i]));for(const i of d.col){const o=m.get(i.k);if(!o||(o.u||0)<(i.u||0)){m.set(i.k,i);n++}}inv=[...m.values()].sort((a,b)=>b.t-a.t);saveInv();if(Array.isArray(d.wish)){const wm=new Map(wish.map(w=>[w.k,w]));for(const w of d.wish)if(!wm.has(w.k))wm.set(w.k,w);wish=[...wm.values()];saveWish()}return n}
document.addEventListener('click',async e=>{
  if(e.target.closest('#iBak,[data-bak]')){colBackup();return}
  const b=e.target.closest('[data-bk2]');if(!b)return;
  if(b.dataset.bk2==='file'){const blob=new Blob([JSON.stringify(colPayload())],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`ma-collection-pokemon-${new Date().toISOString().slice(0,10)}.json`;document.body.appendChild(a);a.click();a.remove();toast('💾 Sauvegarde enregistrée');return}
  if(b.dataset.bk2==='link'){const u=location.origin+location.pathname+'#col='+await zip(JSON.stringify(colPayload()));
    if(navigator.share){try{await navigator.share({title:'Ma collection PokéAlex',url:u})}catch(x){}}else{try{await navigator.clipboard.writeText(u);toast('🔗 Lien copié')}catch(x){prompt('Copie ce lien',u)}}}
});
document.addEventListener('change',async e=>{if(e.target.id!=='bkIn'||!e.target.files[0])return;try{const n=colMerge(JSON.parse(await e.target.files[0].text()));gClose();if(tab==='inv')invList();toast(`✓ Collection restaurée (${n} carte${n>1?'s':''} mises à jour)`)}catch(x){toast('Fichier illisible : '+x.message)}});
setTimeout(async()=>{if(!location.hash.startsWith('#col='))return;try{const d=JSON.parse(await unzip(location.hash.slice(5)));if(!USER){toast('Lien de collection : ouvre-le sur l\'appareil du client (ici tu es en mode créateur)');return}const n=colMerge(d);history.replaceState(null,'',location.pathname);toast(`✓ Collection transférée sur cet appareil (${n} carte${n>1?'s':''})`);setTab('inv')}catch(x){toast('Lien de transfert illisible')}},300);
/* Réglages de l'appli publique */
function userSettings(){
  const el=$('#userSet');if(!el)return;
  el.innerHTML=`<div class="box"><b>Apparence</b><div class="seg3">${[['auto','Auto'],['light','☀︎ Clair'],['dark','☾ Sombre']].map(([k,l])=>`<button data-theme-set="${k}" class="${(ls.get('theme','dark')||'dark')===k?'on':''}">${l}</button>`).join('')}</div><div class="seg3" style="margin-top:8px">${[['ca','Nouveau style'],['classic','Classique']].map(([k,l])=>`<button data-skin-set="${k}" class="${skin===k?'on':''}">${l}</button>`).join('')}</div>
  <label class="chk" style="margin-top:10px"><input type="checkbox" id="seaOnU"${ls.get('season',true)?' checked':''}> Effets de saison</label></div>
  ${LITE?'':`<div class="box"><b>Ma collection</b><div class="small">${inv.reduce((a,i)=>a+i.q,0)} cartes enregistrées sur cet appareil.</div><button class="sec" data-bak="1" style="width:100%;margin-top:8px">💾 Sauvegarder ou transférer</button>
  <button class="sec" id="offPrep" style="width:100%;margin-top:8px">📴 Préparer le mode hors ligne</button></div>`}
  ${LITE?`<div class="box"><b>Revendre tes cartes</b><div class="small">Le prix de reprise affiché sur chaque fiche est l'offre de ${esc(brandName())} pour une carte en bon état (Near Mint), selon la cote Cardmarket du jour.${brand.contact?`<br>Contact : <b>${esc(brand.contact)}</b>`:''}</div></div>`:''}
  ${LITE?'':`<div class="box"><b>Vendre mes cartes</b><div class="small">${esc(brandName())} rachète tes cartes au prix affiché sur chaque fiche (selon leur état). Ajoute-les avec « 💶 Vendre à… » puis envoie ta sélection : tu suis ensuite ta vente ici, comme sur Vinted.${brand.contact?`<br>Contact : <b>${esc(brand.contact)}</b>`:''}</div><button class="sec" data-sales="1" style="width:100%;margin-top:8px">💶 Mes ventes${SALES.length?' ('+SALES.length+')':''}</button></div>`}
  <div class="box"><b>À propos</b><div class="small">PokéAlex est gratuit, sans compte et sans publicité. Prix : Cardmarket, mis à jour chaque jour. ${(APP_V.startsWith('__')?'Version locale':'Version '+esc(APP_V))}</div></div>
  <details class="box adm"><summary>Accès créateur</summary><div class="small">Réservé au créateur de l'appli.</div><div class="srow" style="gap:8px;margin-top:8px"><input id="admIn" type="password" autocomplete="off" placeholder="Code" style="flex:1"><button class="sec" id="admOk" style="margin:0;width:auto;padding:0 16px">Valider</button></div><div class="small koc" id="admMsg"></div></details>`;
}
document.addEventListener('click',async e=>{
  if(e.target.closest('#admOk')){const ok=await adminTry($('#admIn').value);if(!ok){$('#admMsg').textContent='Code incorrect.';$('#admIn').value=''}return}
  if(e.target.closest('#admQuit')){adminQuit();return}
});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='admIn'){e.preventDefault();$('#admOk').click()}});
document.addEventListener('change',e=>{if(e.target.id==='seaOnU'){ls.set('season',e.target.checked);seasonFx()}});
/* Envoyer sa sélection au créateur (depuis le panier) */
async function userSend(){
  if(!lot.length)return;const c=await devisCanvas(lot),blob=await new Promise(r=>c.toBlob(r,'image/png'));
  const n=lot.reduce((a,x)=>a+x.q,0),of=lot.reduce((a,x)=>a+(x.offer||0)*x.q,0);
  const t=`Bonjour ${brandName()}, je souhaite vous vendre ${n} carte${n>1?'s':''} (offre affichée : ${eur(of)}) :\n`+lot.map(x=>`• ${x.fr||x.n} ${x.pr} (${LANGS[x.lang]?.code||x.lang}, ${x.et}${x.q>1?', ×'+x.q:''}) : ${eur((x.offer||0)*x.q)}`).join('\n');
  const f=new File([blob],'ma-selection.png',{type:'image/png'});
  if(navigator.canShare?.({files:[f]})){try{await navigator.share({files:[f],text:t});return}catch(x){if(x.name==='AbortError')return}}
  try{await navigator.clipboard.writeText(t)}catch(x){}
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='ma-selection.png';document.body.appendChild(a);a.click();a.remove();
  toast('Image enregistrée et texte copié : envoie-les à '+brandName()+(brand.contact?' ('+brand.contact+')':''));
}
$('#gIn').addEventListener('click',e=>{if(e.target.closest('#userSend'))sendForm()});
/* Bouton « remonter tout en haut » dans chaque page */
let topEl=null;
document.addEventListener('scroll',e=>{const t=e.target===document?document.scrollingElement:e.target;if(!t||!t.closest||t.closest('#gSheet,#cam,#vitrine,#printArea,.sheet'))return;
  const b=$('#toTop');if(!b)return;if(t.scrollTop>500){topEl=t;b.classList.add('on')}else if(t===topEl)b.classList.remove('on')},true);
document.addEventListener('click',e=>{if(e.target.closest('#toTop')&&topEl){topEl.scrollTo({top:0,behavior:'smooth'});$('#toTop').classList.remove('on')}});
document.addEventListener('click',e=>{if(e.target.closest('#nav button'))$('#toTop')?.classList.remove('on')},true);
setTimeout(proLoad,1500);

/* ================= Rachat à distance : demande chiffrée → validation → colis → vérification → paiement ================= */
/* Transport : ntfy.sh (gratuit, sans compte). Tout ce qui est personnel est chiffré (ECDH P-256 + AES-GCM) :
   seul le créateur lit les demandes, seul le client lit les réponses. Archive durable : dépôt privé (demandes)
   et branche « mailbox » du dépôt public (réponses chiffrées), écrites par .github/workflows/rachat.yml. */
const RQ_BASE=location.origin+location.pathname,MB_RAW='https://raw.githubusercontent.com/Velkair/PokeAlex/mailbox/rq.json';
const EC={name:'ECDH',namedCurve:'P-256'};
async function ecGen(){const k=await crypto.subtle.generateKey(EC,true,['deriveKey']);return{pub:b64u(await crypto.subtle.exportKey('raw',k.publicKey)),priv:await crypto.subtle.exportKey('jwk',k.privateKey)}}
async function seal(pub,obj){
  const eph=await crypto.subtle.generateKey(EC,true,['deriveKey']),P=await crypto.subtle.importKey('raw',ub64(pub),EC,false,[]);
  const k=await crypto.subtle.deriveKey({name:'ECDH',public:P},eph.privateKey,{name:'AES-GCM',length:256},false,['encrypt']);
  const iv=crypto.getRandomValues(new Uint8Array(12)),ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},k,ub64(await zip(JSON.stringify(obj))))),e=new Uint8Array(await crypto.subtle.exportKey('raw',eph.publicKey));
  const o=new Uint8Array(e.length+12+ct.length);o.set(e);o.set(iv,e.length);o.set(ct,e.length+12);return b64u(o);
}
async function unseal(priv,b){
  const u=ub64(b),K=await crypto.subtle.importKey('jwk',{...priv,key_ops:['deriveKey']},EC,false,['deriveKey']),P=await crypto.subtle.importKey('raw',u.slice(0,65),EC,false,[]);
  const k=await crypto.subtle.deriveKey({name:'ECDH',public:P},K,{name:'AES-GCM',length:256},false,['decrypt']);
  return JSON.parse(await unzip(b64u(await crypto.subtle.decrypt({name:'AES-GCM',iv:u.slice(65,77)},k,u.slice(77)))));
}
const rnd=(n,al='abcdefghijkmnpqrstuvwxyz23456789')=>[...crypto.getRandomValues(new Uint8Array(n))].map(x=>al[x%al.length]).join('');
const hex=n=>[...crypto.getRandomValues(new Uint8Array(n))].map(x=>x.toString(16).padStart(2,'0')).join('');
const mbKey=async t=>(await sha256('mb|'+t)).slice(0,24);
// un message = 1 notification ; un gros contenu est découpé (une notif ntfy est limitée à ~4 ko)
async function ntfySend(topic,title,message,blob,tags=[]){
  const parts=blob.match(/.{1,2400}/g),mid=rnd(10);
  for(let i=0;i<parts.length;i++){
    const r=await fetch('https://ntfy.sh/',{method:'POST',body:JSON.stringify({topic,title:i?title+` (${i+1}/${parts.length})`:title,message:i?'(suite)':message,tags,priority:i?1:4,click:`${RQ_BASE}#rq=${mid}.${i}.${parts.length}.${parts[i]}`})});
    if(!r.ok)throw new Error('envoi refusé ('+r.status+')');
  }
}
async function ntfyPoll(topics){
  if(!topics.length)return[];
  const r=await fetch(`https://ntfy.sh/${topics.join(',')}/json?poll=1&since=12h`,{cache:'no-store'});if(!r.ok)return[];
  return (await r.text()).split('\n').filter(Boolean).map(l=>{try{return JSON.parse(l)}catch(e){return null}}).filter(m=>m&&m.event==='message'&&/#rq=/.test(m.click||'')).map(m=>({id:m.id,time:m.time,topic:m.topic,click:m.click}));
}
function rqJoin(msgs){ // regroupe les morceaux → [{mid,blob,time,topic}]
  const G={};for(const m of msgs){const x=(m.click||'').split('#rq=')[1];if(!x)continue;const[mid,i,n,p]=x.split('.');if(!p)continue;(G[mid]??={n:+n,p:[],time:m.time,topic:m.topic}).p[+i]=p}
  return Object.entries(G).filter(([,g])=>g.p.filter(Boolean).length===g.n).map(([mid,g])=>({mid,blob:g.p.join(''),time:g.time,topic:g.topic}));
}
const RQST={new:'Nouvelle',accepted:'Acceptée · colis attendu',refused:'Refusée',shipped:'Colis en route',check:'Vérifiée · réponse du client attendue',received:'Vérifiée · à payer',paid:'Payée',return:'Le client refuse · colis à renvoyer',returned:'Colis renvoyé',cancelled:'Annulée par le client'};
const RQDONE=['refused','paid','returned','cancelled'];
const CARRIERS={mr:'Mondial Relay'}; // envois uniquement en Mondial Relay, de Point Relais à Point Relais
const MR_SEND='https://www.mondialrelay.fr/envoi-de-colis/',MR_FIND='https://www.mondialrelay.fr/trouver-le-point-relais-le-plus-proche-de-chez-moi/';
const mrOk=m=>!!(m&&/^\d{4,8}$/.test(m.num||'')&&m.nom&&/^\d{5}$/.test(m.cp||'')&&m.ville&&m.dest&&/^(\+33|0)[67]\d{8}$/.test((m.tel||'').replace(/[ .]/g,'')));
const mrNum=v=>String(v||'').replace(/\D/g,'');
const trackUrl=s=>!s?.num?'':s.mode==='mr'?`https://www.mondialrelay.fr/suivi-de-colis/?numeroExpedition=${encodeURIComponent(s.num)}&codePostal=${encodeURIComponent(s.cp||RQCFG.mr?.cp||'')}`:['col','ls'].includes(s.mode)?`https://www.laposte.fr/outils/suivre-vos-envois?code=${encodeURIComponent(s.num)}`:'';
const PAYS={paypal:'PayPal (e-mail)',wero:'Wero / Lydia (téléphone)',vir:'Virement (IBAN)'};
const itemTotal=a=>Math.round(a.reduce((s,x)=>s+(x.offer||0)*x.q,0)*100)/100;
const ddmm=t=>new Date(t).toLocaleDateString('fr-FR',{day:'2-digit',month:'2-digit'});
const dmyh=t=>new Date(t).toLocaleString('fr-FR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
function stepper(steps,cur){return `<div class="rqStep">${steps.map(([k,l],i)=>`<span class="${i<cur?'ok':i===cur?'on':''}"><i>${i<cur?'✓':i+1}</i>${l}</span>`).join('')}</div>`}
function rqItemsHTML(items,opt={}){return `<div class="rqItems">${items.map((x,i)=>`<div class="rqI${x.gone?' gone':''}">${imgTag({id:x.id,no:x.no,sid:x.sid,lang:x.lang})}<span><b>${esc(x.n)}</b><em>${LANGS[x.lang]?.flag||''} ${esc(x.no||'')} · ${esc(x.et)}${x.q>1?' · ×'+x.q:''}${x.et2&&x.et2!==x.et?` → <b class="koc">${esc(x.et2)}</b>`:''}${x.gone?' · <b class="koc">absente</b>':''}</em></span>${opt.edit?`<input class="rqOf" data-rqi="${i}" inputmode="decimal" value="${String(x.offer).replace('.',',')}"><button class="rqX" data-rqx="${i}" title="Retirer">${x.gone?'↺':'✕'}</button>`:`<b class="g">${eur((x.offer||0)*x.q)}</b>`}</div>`).join('')}</div>`}

/* ---------- Côté créateur ---------- */
const saveRqs=()=>{ls.set('rqs',RQS);ls.set('rqOut',RQOUT);syncSoon()};
async function rqKeyNew(){const k=await ecGen();return{topic:'pokealex-rachat-'+hex(8),pub:k.pub,priv:k.priv}}
const rqOpen=()=>Object.values(RQS).filter(r=>!RQDONE.includes(r.status));
const rqNew=()=>Object.values(RQS).filter(r=>r.status==='new'||r.status==='shipped'||(r.status==='return'&&!r.retSeen)).length;
function rqApply(m,t){
  const r=RQS[m.id],now=Date.now();
  if(m.k==='req'){if(r)return false;RQS[m.id]={id:m.id,t:m.t||t,name:m.name,contact:m.contact,msg:m.msg||'',cpub:m.cpub,ctopic:m.ctopic,
    items:m.items.map(a=>({id:a[0],lang:a[1],et:a[2],q:a[3],offer:a[4]/100,n:a[5],no:a[6],sid:a[7],price:a[8]!=null?a[8]/100:null})),status:'new',hist:[['new',m.t||t]],u:now};
    RQS[m.id].total=itemTotal(RQS[m.id].items);return true}
  if(!r)return false;
  if(m.k==='ship'&&r.status==='accepted'){r.ship={mode:m.mode,num:m.num,cp:m.cp,cost:+m.cost||0,t};r.pay={m:m.pm,v:m.pv};r.seller=m.seller;r.status='shipped';r.hist.push(['shipped',t]);r.u=now;return true}
  if(m.k==='cancel'&&['new','accepted'].includes(r.status)){r.status='cancelled';r.hist.push(['cancelled',t]);r.u=now;return true}
  if(m.k==='answer'&&r.status==='check'){r.status=m.ok?'received':'return';r.hist.push([r.status,t]);r.u=now;return true}
  return false;
}
let rqBusy=false,rqLastArch=0;
async function rqPoll(force){
  if(USER||!RQK||rqBusy)return;rqBusy=true;
  try{
    let msgs=await ntfyPoll([RQK.topic]).catch(()=>[]);
    if(sync.on&&sync.token&&(force||Date.now()-rqLastArch>6e5)){rqLastArch=Date.now();try{const r=await ghApi('requests.json',{headers:{Accept:'application/vnd.github.raw'}});if(r.ok){const j=await r.json();msgs=msgs.concat(j.msgs||[])}}catch(e){}}
    const seen=new Set(ls.get('rqSeen',[]));let n=0;const news=[];
    for(const g of rqJoin(msgs).sort((a,b)=>a.time-b.time)){if(seen.has(g.mid))continue;
      try{const m=await unseal(RQK.priv,g.blob);if(rqApply(m,g.time*1000)){n++;news.push(m)}}catch(e){}seen.add(g.mid)}
    ls.set('rqSeen',[...seen].slice(-800));
    if(n){saveRqs();const a=news[news.length-1],r=RQS[a.id];toast(a.k==='req'?`📥 Nouvelle demande de rachat : ${r.name} · ${r.items.reduce((s,x)=>s+x.q,0)} cartes · ${eur(r.total)}`:a.k==='ship'?`📦 ${r.name} a envoyé son colis`:a.k==='answer'?`💬 ${r.name} a répondu à la vérification`:`↩ ${r.name} a annulé sa demande`);rqRefresh()}
  }finally{rqBusy=false}
}
function rqRefresh(){if(gTyping()){clearTimeout(rqRefT);rqRefT=setTimeout(rqRefresh,1500);return}if(tab==='inv')invView();else if(tab==='recherche'&&!RES)idle();const id=$('#gIn')?.dataset.rqid;if(id&&!$('#gSheet').hidden)keepIn('#gIn',()=>rqSheet(id))}
let rqRefT;
async function rqSend(r){ // état complet → client (notification + boîte durable)
  const st={k:'st',id:r.id,status:r.status,at:Date.now(),note:r.note||'',offers:r.items.map(x=>x.gone?null:[x.off2??x.offer,x.et2||x.et]),total:r.acc??r.total,
    mr:['accepted','shipped','check','received','paid'].includes(r.status)?RQCFG.mr:null,by:r.by||0,shipMax:RQCFG.shipMax,fin:r.fin||null};
  const b=await seal(r.cpub,st);RQOUT[await mbKey(r.ctopic)]={b,u:st.at};saveRqs();
  try{await ntfySend(r.ctopic,brandName(),{accepted:'✓ Offre acceptée : envoie ton colis',refused:'Offre refusée',check:'Cartes vérifiées : confirme le montant',received:'Cartes vérifiées ✓ paiement en cours',paid:'Paiement envoyé ✓',returned:'Ton colis t\'a été renvoyé'}[r.status]||'Mise à jour de ta vente',b,['card_index'])}catch(e){toast('Réponse enregistrée : elle arrivera chez le client dans 30 min max (réseau)')}
}
function rqList(){
  const all=Object.values(RQS).sort((a,b)=>(RQDONE.includes(a.status)-RQDONE.includes(b.status))||b.u-a.u),open=all.filter(r=>!RQDONE.includes(r.status));
  $('#iTot').innerHTML=`<div class="hero"><span class="hk">Rachats clients en cours</span><span class="hv">${open.length}</span><span class="hp">${eur(open.reduce((a,r)=>a+(r.acc??r.total),0))} d'offres en cours · ${all.filter(r=>r.status==='paid').length} payés</span></div>`;
  $('#iList').innerHTML=(RQK?'':`<div class="msg">Active la synchronisation (Réglages) : la clé de réception des demandes est créée et partagée entre ton iPhone et ton Mac.</div>`)+(!mrOk(RQCFG.mr)?`<button class="syncWarn" data-rqcfg="1">⚠ Choisis ton Point Relais Mondial Relay de réception (envoyé au client quand tu acceptes)</button>`:'')+
  (all.length?`<div class="rqL">${all.map(r=>`<button class="rqC st-${r.status}" data-rqid="${esc(r.id)}"><span class="rqT"><b>${esc(r.name)}</b><em>${esc(RQST[r.status])}</em></span><span class="sub">Réf. ${esc(r.id)} · ${dmyh(r.t)} · ${r.items.reduce((s,x)=>s+x.q,0)} cartes</span><b class="g">${eur(r.fin?.total??r.acc??r.total)}</b></button>`).join('')}</div>`
  :`<div class="msg">Aucune demande pour l'instant.<br>Quand un client touche « Vendre à ${esc(brandName())} » dans l'appli, sa sélection arrive ici et sur ton téléphone (app ntfy).</div>`)+`<button class="sec" data-rqcfg="1" style="width:100%;margin-top:12px">⚙︎ Réglages du rachat à distance</button>`;
}
function rqSheet(id){
  const r=RQS[id];if(!r)return;const S=r.status,ver=S==='shipped'&&r.verif,nc=r.items.reduce((s,x)=>s+x.q,0);
  const stp=S==='refused'||S==='cancelled'?'':stepper([['new','Demande'],['accepted','Acceptée'],['shipped','Colis'],['received','Vérifiée'],['paid','Payée']],{new:0,accepted:1,shipped:2,check:3,return:3,received:3,returned:4,paid:5}[S]??0);
  const c=r.contact||'',link=/^[+0-9 .]{8,}$/.test(c)?`<a class="btn2" href="tel:${esc(c.replace(/[ .]/g,''))}">📞 Appeler</a><a class="btn2" href="sms:${esc(c.replace(/[ .]/g,''))}">💬 SMS</a>`:/@.+\./.test(c)?`<a class="btn2" href="mailto:${esc(c)}?subject=${encodeURIComponent('Ta vente '+r.id)}">✉️ E-mail</a>`:/^@?[\w.]{2,30}$/.test(c)?`<a class="btn2" href="https://instagram.com/${esc(c.replace('@',''))}" target="_blank" rel="noopener">📷 Instagram</a>`:'';
  let body='';
  if(S==='new')body=`<div class="edsec">Cartes proposées · tu peux ajuster chaque prix ou retirer une carte</div>${rqItemsHTML(r.items,{edit:true})}
    <div class="rqTot"><span>Offre totale</span><b class="g" id="rqTotV">${eur(itemTotal(r.items.filter(x=>!x.gone)))}</b></div>
    <label class="edl">Mot pour le client (facultatif)<input id="rqNote" value="${esc(r.note||'')}" placeholder="ex. Merci ! Pense aux toploaders 🙂" autocomplete="off"></label>
    ${mrOk(RQCFG.mr)?`<div class="small">Envoi en <b>Mondial Relay</b> vers ton Point Relais n° ${esc(RQCFG.mr.num)} · ${esc(RQCFG.mr.nom)} (${esc(RQCFG.mr.ville)}) · frais remboursés jusqu'à ${eur(RQCFG.shipMax)} · dépôt sous ${RQCFG.days} jours.</div>`:`<div class="small koc">Choisis d'abord ton Point Relais de réception : <button class="lnk2" data-rqcfg="1">réglages</button></div>`}
    <button class="addInv" data-rqacc="${esc(id)}"${mrOk(RQCFG.mr)?'':' disabled'}>✓ Accepter et envoyer les infos Mondial Relay</button><button class="sec" data-rqref="${esc(id)}" style="width:100%">✕ Refuser</button>`;
  else if(S==='accepted')body=`${rqItemsHTML(r.items.filter(x=>!x.gone))}<div class="rqTot"><span>Offre acceptée</span><b class="g">${eur(r.acc)}</b></div><div class="small">Le client doit envoyer son colis avant le <b>${ddmm(r.by)}</b> (frais à sa charge, remboursés jusqu'à ${eur(RQCFG.shipMax)} au paiement).</div><button class="sec" data-rqresend="${esc(id)}" style="width:100%">🔁 Renvoyer l'offre au client</button>`;
  else if(S==='shipped'){const s=r.ship||{},u=trackUrl(s);
    body=`<div class="rqBox"><b>📦 Mondial Relay</b>${s.num?` · n° <b class="sel">${esc(s.num)}</b>`:''} → ton Point Relais ${esc(RQCFG.mr?.nom||'')}<br>Frais payés par le client : <b>${eur(s.cost||0)}</b> (remboursés : ${eur(Math.min(s.cost||0,RQCFG.shipMax))})${u?`<br><a class="btn2" href="${esc(u)}" target="_blank" rel="noopener">Suivre le colis</a>`:''}</div>
    ${ver?`<div class="edsec">Vérification · état réel de chaque carte</div><div class="rqItems">${r.items.map((x,i)=>x.gone0?'':`<div class="rqI vf"><span><b>${esc(x.n)}</b><em>${esc(x.no||'')} · annoncée ${esc(x.et)} · ${eur(x.offer)}</em></span><div class="ets sm">${ETS.map(e=>`<button data-rqv="${i}|${e}" class="${(x.et2||x.et)===e&&!x.gone?'on':''}">${e}</button>`).join('')}<button data-rqv="${i}|X" class="${x.gone?'on bad':''}">Absente</button></div></div>`).join('')}</div>
      ${(()=>{const f=rqFinal(r);return `<div class="rqTot"><span>Cartes</span><b>${eur(f.cards)}</b><span>Frais d'envoi remboursés</span><b>${eur(f.ship)}</b><span>À payer au client</span><b class="g">${eur(f.total)}</b></div>${f.cards<r.acc-.005?'<div class="small koc">Le montant baisse : le client devra l\'accepter (sinon tu lui renvoies le colis).</div>':''}`})()}
      <button class="addInv" data-rqvok="${esc(id)}">✓ Valider la vérification</button>`
    :`${rqItemsHTML(r.items.filter(x=>!x.gone))}<button class="addInv" data-rqrecv="${esc(id)}">📦 J'ai reçu le colis → vérifier les cartes</button>`}`}
  else if(S==='check')body=`${rqFinHTML(r)}<div class="small">En attente de la réponse du client au nouveau montant.</div><button class="sec" data-rqresend="${esc(id)}" style="width:100%">🔁 Renvoyer au client</button>`;
  else if(S==='received')body=`${rqFinHTML(r)}<div class="rqBox">Paiement demandé : <b>${esc(PAYS[r.pay?.m]||r.pay?.m||'—')}</b><br><b class="sel">${esc(r.pay?.v||'')}</b> <button class="lnk2" data-copy="${esc(r.pay?.v||'')}">Copier</button><br>Montant : <b class="g">${eur(r.fin.total)}</b></div><button class="addInv" data-rqpaid="${esc(id)}">✓ J'ai payé ${eur(r.fin.total)}</button>`;
  else if(S==='return')body=`${rqFinHTML(r)}<div class="rqBox koc">Le client refuse le nouveau montant : renvoie-lui ses cartes à l'adresse ci-dessous.<br><b>${esc([r.seller?.pre,r.seller?.nom].join(' '))}</b><br>${esc(r.seller?.adr||'')}</div><button class="addInv" data-rqret="${esc(id)}">✓ Colis renvoyé</button>`;
  else if(S==='paid')body=`${rqFinHTML(r)}<div class="small">Payée le ${dmyh(r.hist.at(-1)[1])}.</div>${r.bon?`<div class="small">✓ Bon de rachat n° ${esc(r.bon)} créé.</div>`:`<button class="addInv" data-rqbon="${esc(id)}">📝 Bon de rachat + mettre les cartes en stock</button>`}`;
  else body=`${rqItemsHTML(r.items)}${r.note?`<div class="small">${esc(r.note)}</div>`:''}`;
  gSheet(`<h2 style="margin-bottom:2px">${esc(r.name)}</h2><div class="sub">Réf. ${esc(r.id)} · ${dmyh(r.t)} · ${nc} carte${nc>1?'s':''} · <b>${esc(RQST[S])}</b></div>${stp}
  <div class="rqBox">Contact : <b class="sel">${esc(c)}</b> <button class="lnk2" data-copy="${esc(c)}">Copier</button><div class="srow" style="gap:6px;flex-wrap:wrap;margin-top:6px">${link}</div>${r.msg?`<div class="small" style="margin-top:6px">« ${esc(r.msg)} »</div>`:''}</div>
  ${body}${['new','accepted','refused','cancelled','returned'].includes(S)?`<button class="lnk2" data-rqdel="${esc(id)}" style="margin-top:10px;color:var(--bad)">Supprimer cette demande</button>`:''}
  <button class="close" data-gclose="1">Fermer</button>`);
  $('#gIn').dataset.rqid=id;if(S==='return'&&!r.retSeen){r.retSeen=1;saveRqs()}
}
function rqFinal(r){const cards=Math.round(r.items.reduce((s,x)=>s+(x.gone||x.gone0?0:(x.off2??x.offer)*x.q),0)*100)/100,ship=Math.round(Math.min(r.ship?.cost||0,RQCFG.shipMax)*100)/100;return{cards,ship,total:Math.round((cards+ship)*100)/100}}
function rqFinHTML(r){const f=r.fin||rqFinal(r);return `${rqItemsHTML(r.items.filter(x=>!x.gone0).map(x=>({...x,offer:x.gone?0:(x.off2??x.offer)})))}<div class="rqTot"><span>Cartes</span><b>${eur(f.cards)}</b><span>Frais d'envoi remboursés</span><b>${eur(f.ship)}</b><span>Total</span><b class="g">${eur(f.total)}</b></div>`}
function rqCfgSheet(){
  gSheet(`<h2>Rachat à distance</h2><div class="small">Les clients de l'appli t'envoient leur sélection en un geste. Tout ce qui est personnel (nom, contact, adresse, paiement) est chiffré : toi seul peux le lire.</div>
  <div class="edsec">Ton Point Relais Mondial Relay de réception</div>
  <div class="small">Tous les colis arrivent là, de Point Relais à Point Relais. Trouve-le sur <a href="${MR_FIND}" target="_blank" rel="noopener">mondialrelay.fr</a> : son numéro est sur sa fiche. Ces infos ne sont envoyées qu'aux clients dont tu acceptes l'offre, chiffrées.</div>
  <div class="edg2"><label>N° du Point Relais<input id="mrNum" inputmode="numeric" value="${esc(RQCFG.mr?.num||'')}" placeholder="ex. 012345"></label><label>Nom du Point Relais<input id="mrNom" value="${esc(RQCFG.mr?.nom||'')}" placeholder="ex. Tabac de la Gare"></label></div>
  <label class="edl">Adresse du Point Relais<input id="mrAdr" value="${esc(RQCFG.mr?.adr||'')}"></label>
  <div class="edg2"><label>Code postal<input id="mrCp" inputmode="numeric" value="${esc(RQCFG.mr?.cp||'')}"></label><label>Ville<input id="mrVille" value="${esc(RQCFG.mr?.ville||'')}"></label></div>
  <div class="edsec">Destinataire (demandé par Mondial Relay)</div>
  <div class="edg2"><label>Prénom et nom<input id="mrDest" value="${esc(RQCFG.mr?.dest||'')}" autocomplete="name"></label><label>Téléphone portable (SMS d'arrivée)<input id="mrTel" inputmode="tel" value="${esc(RQCFG.mr?.tel||'')}" autocomplete="tel"></label></div>
  <label class="edl">E-mail (facultatif)<input id="mrMail" inputmode="email" value="${esc(RQCFG.mr?.mail||'')}" autocomplete="email"></label>
  <label class="edl">Ton adresse postale (si Mondial Relay la demande au client ; sinon il met celle du Point Relais)<input id="mrPost" value="${esc(RQCFG.mr?.post||'')}" placeholder="facultatif"></label>
  <div class="small koc" id="mrErr"></div>
  <div class="edg2"><label>Frais d'envoi remboursés jusqu'à (€)<input id="rqMax" inputmode="decimal" value="${String(RQCFG.shipMax).replace('.',',')}"></label><label>Délai pour envoyer (jours)<input id="rqDays" inputmode="numeric" value="${RQCFG.days}"></label></div>
  <div class="edsec">Notifications sur ton téléphone</div>
  ${RQK?`<div class="small">Dans l'app <b>ntfy</b> : <b>+</b> → colle ce sujet → <b>Subscribe</b>. Chaque nouvelle demande ou colis envoyé te sonne aussitôt.</div><div class="srow" style="gap:8px;margin-top:6px"><code class="sel" style="flex:1;overflow:hidden;text-overflow:ellipsis">${esc(RQK.topic)}</code><button class="sec" data-copy="${esc(RQK.topic)}" style="margin:0;width:auto;padding:0 14px">Copier</button></div>`:'<div class="small koc">Active la synchronisation pour créer ta clé de réception.</div>'}
  <button class="addInv" id="rqCfgOk">Enregistrer</button><button class="close" data-gclose="1">Fermer</button>`);
}
document.addEventListener('click',async e=>{
  const cp=e.target.closest('[data-copy]');if(cp){try{await navigator.clipboard.writeText(cp.dataset.copy);toast('Copié')}catch(x){toast(cp.dataset.copy)}return}
  if(USER)return;
  if(e.target.closest('[data-rqcfg]')){rqCfgSheet();return}
  if(e.target.closest('#rqCfgOk')){const v=i=>($('#'+i)?.value||'').trim(),mr={num:mrNum(v('mrNum')),nom:v('mrNom'),adr:v('mrAdr'),cp:mrNum(v('mrCp')),ville:v('mrVille'),dest:v('mrDest'),tel:v('mrTel').replace(/[ .]/g,''),mail:v('mrMail'),post:v('mrPost')};
    if(!mrOk(mr)){$('#mrErr').textContent='Vérifie : n° du Point Relais (chiffres), nom, code postal (5 chiffres), ville, ton nom et un portable (06 / 07).';return}
    RQCFG={mr,shipMax:Math.max(0,parseFloat($('#rqMax').value.replace(',','.'))||0),days:Math.max(1,parseInt($('#rqDays').value)||7),u:Date.now()};ls.set('rqcfg',RQCFG);syncSoon();gClose();toast('✓ Réglages du rachat enregistrés');rqRefresh();return}
  const o=e.target.closest('[data-rqid]');if(o&&!o.closest('#gIn')){rqSheet(o.dataset.rqid);return}
  const id=$('#gIn')?.dataset.rqid,r=id&&RQS[id];if(!r)return;
  const x=e.target.closest('[data-rqx]');if(x){const it=r.items[+x.dataset.rqx];it.gone=!it.gone;r.u=Date.now();saveRqs();rqSheet(id);return}
  if(e.target.closest('[data-rqacc]')){const b=e.target.closest('[data-rqacc]');b.disabled=true;r.note=$('#rqNote')?.value.trim()||'';r.items.forEach(x=>{if(x.gone){x.gone0=1}});r.acc=itemTotal(r.items.filter(x=>!x.gone));r.by=Date.now()+RQCFG.days*864e5;r.status='accepted';r.hist.push(['accepted',Date.now()]);r.u=Date.now();await rqSend(r);rqSheet(id);toast(`✓ Offre de ${eur(r.acc)} envoyée à ${r.name}`);return}
  if(e.target.closest('[data-rqref]')){const b=e.target.closest('[data-rqref]');if(!b.classList.contains('arm')){b.classList.add('arm');b.textContent='Confirmer le refus';return}r.note=$('#rqNote')?.value.trim()||'';r.status='refused';r.hist.push(['refused',Date.now()]);r.u=Date.now();await rqSend(r);rqSheet(id);return}
  if(e.target.closest('[data-rqresend]')){await rqSend(r);toast('🔁 Renvoyé au client');return}
  if(e.target.closest('[data-rqrecv]')){r.verif=1;r.u=Date.now();saveRqs();rqSheet(id);return}
  const v=e.target.closest('[data-rqv]');if(v){const[i,et]=v.dataset.rqv.split('|'),it=r.items[+i];if(et==='X'){it.gone=1;delete it.et2;delete it.off2}else{it.gone=0;it.et2=et;it.off2=et===it.et?it.offer:Math.min(it.offer,it.price!=null?offerOf(it.price,et):it.offer)}r.u=Date.now();saveRqs();rqSheet(id);return}
  if(e.target.closest('[data-rqvok]')){r.fin=rqFinal(r);r.status=r.fin.cards<r.acc-.005?'check':'received';r.hist.push([r.status,Date.now()]);r.u=Date.now();await rqSend(r);rqSheet(id);return}
  if(e.target.closest('[data-rqpaid]')){r.status='paid';r.hist.push(['paid',Date.now()]);r.u=Date.now();await rqSend(r);rqSheet(id);toast('✓ Vente réglée');return}
  if(e.target.closest('[data-rqret]')){r.status='returned';r.hist.push(['returned',Date.now()]);r.u=Date.now();await rqSend(r);rqSheet(id);return}
  if(e.target.closest('[data-rqbon]')){lot=r.items.filter(x=>!x.gone&&!x.gone0).map(x=>({k:x.lang+'|'+x.id+'|',id:x.id,lang:x.lang,n:x.n,fr:x.n,sid:x.sid,sn:'',no:x.no,pr:x.no,lab:'',price:x.price,max:x.price!=null?bid(x.price):null,offer:x.off2??x.offer,et:x.et2||x.et,q:x.q}));saveLot();bonForm({ref:r.id,nom:r.seller?.nom,pre:r.seller?.pre,adr:r.seller?.adr,tel:r.contact,pay:{paypal:'PayPal',wero:'Lydia / Wero',vir:'Virement',esp:'Espèces'}[r.pay?.m],cert:r.seller?.cert});return}
  const d=e.target.closest('[data-rqdel]');if(d){if(!d.classList.contains('arm')){d.classList.add('arm');d.textContent='Confirmer la suppression';return}delete RQS[id];saveRqs();gClose();rqRefresh();return}
});
document.addEventListener('input',e=>{if(USER)return;const f=e.target.closest('.rqOf');if(!f)return;const r=RQS[$('#gIn')?.dataset.rqid];if(!r)return;const v=parseFloat(f.value.replace(',','.'));if(v>=0){r.items[+f.dataset.rqi].offer=Math.round(v*100)/100;r.u=Date.now();saveRqs();const t=$('#rqTotV');if(t)t.textContent=eur(itemTotal(r.items.filter(x=>!x.gone)))}});
function rqHB(){if(!PUB_FULL||USER||!Object.keys(RQS).length)return '';const o=rqOpen(),n=rqNew();return `<button class="hb${n?' hot':''}" data-hgo="web"><span class="k">Rachats clients</span><b class="${n?'o':''}">${o.length}</b><span class="hs">${n?n+' à traiter ›':'en cours ›'}</span></button>`}

/* ---------- Côté client ---------- */
const saveSales=()=>ls.set('sales',SALES);
const proRq=()=>{const p=ls.get('pro',null)?.rq;return p?.topic&&p?.pub?p:null};
function sendForm(){
  if(!lot.length)return;
  const me=ls.get('me',{}),n=lot.reduce((a,x)=>a+x.q,0),of=itemTotal(lot);
  gSheet(`<h2>📤 Envoyer à ${esc(brandName())}</h2><div class="small" style="margin:-6px 0 10px">${n} carte${n>1?'s':''} · offre <b>${eur(of)}</b>. ${esc(brandName())} reçoit ta sélection tout de suite et te répond ici, dans l'appli.</div>
  <div class="edg2"><label>Ton prénom<input id="sfName" value="${esc(me.name||'')}" autocomplete="given-name"></label><label>Pour te recontacter<input id="sfCt" value="${esc(me.contact||'')}" placeholder="téléphone, @instagram ou e-mail" autocomplete="off"></label></div>
  <label class="edl">Un message (facultatif)<input id="sfMsg" autocomplete="off" placeholder="ex. cartes sorties de booster, jamais jouées"></label>
  <div class="rqHow"><b>Comment ça marche</b><ol><li>${esc(brandName())} valide ton offre (ou l'ajuste).</li><li>Tu envoies tes cartes en <b>Mondial Relay</b> (Point Relais) : tu avances les frais.</li><li>À la réception, les cartes sont vérifiées.</li><li>Tu es payé : <b>offre + frais d'envoi remboursés</b>.</li></ol></div>
  <div class="small">🔒 Ton prénom et ton contact sont chiffrés : seul ${esc(brandName())} peut les lire.</div><div class="small koc" id="sfErr"></div>
  <button class="addInv" id="sfGo">📤 Envoyer ma sélection</button><button class="close" data-gclose="1">Annuler</button>`);
}
async function saleSend(s,msg,title,text){s.out=s.out||[];s.out.push({msg,title,text});saveSales();return saleFlush(s)}
async function saleFlush(s){ // file d'attente : si le réseau coupe, on réessaie plus tard
  const P=proRq();if(!P)return false;
  while(s.out?.length){const q=s.out[0];try{await ntfySend(P.topic,q.title,q.text,await seal(P.pub,q.msg),['moneybag']);s.out.shift();saveSales()}catch(e){return false}}
  return true;
}
document.addEventListener('click',async e=>{
  if(!USER)return;
  if(e.target.closest('#sfImg')){userSend();return}
  if(e.target.closest('#sfGo')){
    const b=e.target.closest('#sfGo'),name=$('#sfName').value.trim(),contact=$('#sfCt').value.trim(),msg=$('#sfMsg').value.trim();
    if(!name||contact.length<4){$('#sfErr').textContent='Indique ton prénom et un moyen de te recontacter.';return}
    b.disabled=true;b.textContent='Envoi…';ls.set('me',{...ls.get('me',{}),name,contact});
    const kp=await ecGen(),id='R'+rnd(5,'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'),ctopic='pokealex-v-'+hex(8),t=Date.now();
    const items=lot.map(x=>({id:x.id,lang:x.lang,et:x.et,q:x.q,offer:x.offer||0,n:x.fr||x.n,no:x.pr||x.no,sid:x.sid,price:x.price}));
    const s={id,t,ctopic,kp,items,total:itemTotal(items),name,contact,st:null};SALES.unshift(s);
    const ok=await saleSend(s,{k:'req',id,t,name,contact,msg,cpub:kp.pub,ctopic,items:items.map(x=>[x.id,x.lang,x.et,x.q,Math.round(x.offer*100),x.n,x.no,x.sid,x.price!=null?Math.round(x.price*100):null])},
      '💶 Demande de rachat',`${(n=>n+' carte'+(n>1?'s':''))(items.reduce((a,x)=>a+x.q,0))} · ${eur(s.total)} · réf. ${id}`);
    lot=[];saveLot();saleSheet(id,ok?'sent':'queued');return}
  const o=e.target.closest('[data-sale]');if(o&&o.id!=='gIn'){saleSheet(o.dataset.sale);return}
  if(e.target.closest('[data-sales]')){salesSheet();return}
  const id=$('#gIn')?.dataset.sale,s=id&&SALES.find(x=>x.id===id);if(!s)return;
  if(e.target.closest('[data-scancel]')){const b=e.target.closest('[data-scancel]');if(!b.classList.contains('arm')){b.classList.add('arm');b.textContent='Confirmer l\'annulation';return}s.cancel=Date.now();saveSales();await saleSend(s,{k:'cancel',id},'↩ Demande annulée',`réf. ${id}`);saleSheet(id);return}
  if(e.target.closest('[data-sship]')){
    const g=i=>($('#'+i)?.value||'').trim(),mode='mr',pm=g('shPm'),num=mrNum(g('shNum')),cost=parseFloat(g('shCost').replace(',','.')),err=m=>{$('#shErr').textContent=m};
    if(!/^\d{8,12}$/.test(num))return err('Le n° d\'expédition Mondial Relay fait 8 à 12 chiffres : il est sur ton reçu de dépôt et dans ton e-mail Mondial Relay.');
    if(!(cost>=0&&cost<100))return err('Indique le prix payé pour l\'envoi (il te sera remboursé).');
    if(!g('shNom')||!g('shPre')||g('shAdr').length<8)return err('Indique ton nom, prénom et adresse (pour le registre et un éventuel retour).');
    if(g('shPv').length<5)return err('Indique où recevoir ton paiement.');
    if(!$('#shCert').checked)return err('Coche la case de certification.');
    const b=e.target.closest('[data-sship]');b.disabled=true;
    s.ship={mode,num,cp:s.st?.mr?.cp||'',cost:Math.round(cost*100)/100,t:Date.now()};s.pay={m:pm};saveSales();
    ls.set('me',{...ls.get('me',{}),nom:g('shNom'),pre:g('shPre'),adr:g('shAdr'),pm,pv:g('shPv')});
    await saleSend(s,{k:'ship',id,...s.ship,pm,pv:g('shPv'),seller:{nom:g('shNom'),pre:g('shPre'),adr:g('shAdr'),cert:Date.now()}},'📦 Colis déposé en Mondial Relay',`n° ${num} · réf. ${id}`);
    toast('📦 C\'est noté : '+brandName()+' est prévenu');saleSheet(id);return}
  const an=e.target.closest('[data-sans]');if(an){s.ans=an.dataset.sans==='1'?'ok':'no';saveSales();await saleSend(s,{k:'answer',id,ok:s.ans==='ok'},'💬 Réponse du client',`réf. ${id}`);saleSheet(id);return}
  if(e.target.closest('[data-sdelete]')){SALES=SALES.filter(x=>x.id!==id);saveSales();salesSheet();return}
});
function saleStatus(s){const st=s.st?.status;if(s.cancel&&!st)return 'cancelled';if(!st)return s.out?.length?'queued':'sent';if(st==='accepted'&&s.ship)return 'shipped';if(st==='check'&&s.ans)return s.ans==='ok'?'received':'return';return st}
const SST={queued:'Envoi en attente',sent:'Envoyée · en attente de réponse',accepted:'Acceptée · à toi d\'envoyer le colis',refused:'Refusée',shipped:'Colis envoyé · en attente de vérification',check:'Vérifiée · ta réponse est attendue',received:'Vérifiée ✓ · paiement en cours',paid:'Payée ✓',return:'Refusée par toi · colis renvoyé bientôt',returned:'Colis renvoyé',cancelled:'Annulée'};
function salesSheet(){
  gSheet(`<h2>💶 Mes ventes</h2>${SALES.length?`<div class="rqL">${SALES.map(s=>{const k=saleStatus(s);return `<button class="rqC st-${k}" data-sale="${esc(s.id)}"><span class="rqT"><b>Réf. ${esc(s.id)}</b><em>${esc(SST[k])}</em></span><span class="sub">${dmyh(s.t)} · ${s.items.reduce((a,x)=>a+x.q,0)} cartes</span><b class="g">${eur(s.st?.fin?.total??s.st?.total??s.total)}</b></button>`}).join('')}</div>`:`<div class="msg">Tu n'as encore rien vendu.<br>Ouvre une carte et touche <b>💶 Vendre à ${esc(brandName())}</b>.</div>`}<button class="close" data-gclose="1">Fermer</button>`);
  delete $('#gIn').dataset.sale;salesPoll();
}
function saleSheet(id,just){
  const s=SALES.find(x=>x.id===id);if(!s)return;const k=saleStatus(s),st=s.st||{},me=ls.get('me',{});
  const items=s.items.map((x,i)=>{const o=st.offers?st.offers[i]:[x.offer,x.et];return o?{...x,offer:o[0]}:{...x,gone:1}});
  const stp=['refused','cancelled'].includes(k)?'':stepper([['sent','Envoyée'],['accepted','Acceptée'],['shipped','Colis'],['received','Vérifiée'],['paid','Payée']],{queued:0,sent:0,accepted:1,shipped:2,check:3,return:3,received:3,returned:4,paid:5}[k]??0);
  let body='';
  if(k==='queued'||k==='sent')body=`${just==='sent'?`<div class="rqBox ok">✓ Envoyée ! ${esc(brandName())} a reçu ta sélection et va te répondre ici. Tu peux fermer l'appli : la réponse t'attendra dans <b>Mes ventes</b>.</div>`:''}${k==='queued'?`<div class="rqBox koc">${proRq()?'Pas de réseau : ta demande partira automatiquement dès que tu seras connecté.':'✓ Demande enregistrée. Elle partira automatiquement vers '+esc(brandName())+' dans quelques minutes (réception en cours d\'activation) : tu n\'as rien à faire.'}</div>`:''}${rqItemsHTML(items)}<div class="rqTot"><span>Offre</span><b class="g">${eur(s.total)}</b></div><button class="sec" data-scancel="1" style="width:100%">Annuler ma demande</button>`;
  else if(k==='accepted'){const m=st.mr||{},left=Math.ceil((st.by-Date.now())/864e5),cp=(l,v)=>v?`<div class="mrR"><span>${l}</span><b class="sel">${esc(v)}</b><button class="lnk2" data-copy="${esc(v)}">Copier</button></div>`:'';
    body=`<div class="rqBox ok">✓ ${esc(brandName())} accepte : <b>${eur(st.total)}</b>${st.total<s.total-.005?` (au lieu de ${eur(s.total)})`:''}.${st.note?`<br>« ${esc(st.note)} »`:''}</div>${rqItemsHTML(items)}
    <div class="mrHead"><b>Envoi en Mondial Relay</b><span>${left>0?`à déposer avant le <b>${ddmm(st.by)}</b>`:'<b class="koc">délai dépassé : dépose-le vite</b>'}</span></div>
    <div class="edsec">1 · Prépare ton colis</div><div class="small">Chaque carte dans une pochette + un toploader (ou un étui rigide), le tout dans une <b>enveloppe à bulles</b> bien fermée. Glisse un papier avec ta réf. <b>${esc(id)}</b>. Pèse-le : quelques cartes font moins de 500 g.</div>
    <div class="edsec">2 · Crée ton envoi sur Mondial Relay</div>
    <div class="small">Sur le site ou l'appli Mondial Relay : <b>Envoyer un colis</b> → livraison <b>en Point Relais</b> → choisis le Point Relais n° <b>${esc(m.num||'')}</b> ci-dessous. Recopie le destinataire :</div>
    <div class="mrCard"><div class="mrPin">📍</div><div><b>${esc(m.nom||'')}</b><span>${esc(m.adr||'')}<br>${esc(m.cp||'')} ${esc(m.ville||'')}</span></div></div>
    <div class="mrRows">${cp('N° du Point Relais',m.num)}${cp('Destinataire',m.dest)}${cp('Portable',m.tel)}${cp('E-mail',m.mail)}${cp('Adresse',m.post||[m.adr,m.cp+' '+m.ville].filter(Boolean).join(', '))}${cp('Contenu','Cartes à collectionner')}</div>
    <a class="addInv mrGo" href="${MR_SEND}" target="_blank" rel="noopener">Ouvrir Mondial Relay ↗</a>
    <div class="small">Tu paies l'envoi sur Mondial Relay (petit colis). Il t'est <b>remboursé jusqu'à ${eur(st.shipMax||0)}</b> avec le paiement de tes cartes, après vérification : c'est ce qui protège les deux côtés des arnaques.${st.total>=50?` Ta vente vaut ${eur(st.total)} : si Mondial Relay te propose une <b>option d'assurance</b>, prends-la.`:''}</div>
    <div class="edsec">3 · Dépose-le dans le Point Relais de ton choix</div>
    <div class="small">N'importe quel Point Relais ou Locker près de chez toi (<a href="${MR_FIND}" target="_blank" rel="noopener">trouver le plus proche</a>). Pas d'imprimante ? Choisis le QR code : le Point Relais imprime l'étiquette. <b>Garde ton reçu de dépôt</b> jusqu'au paiement.</div>
    <div class="edsec">4 · Indique ton numéro de suivi</div>
    <div class="edg2"><label>N° d'expédition (8 à 12 chiffres)<input id="shNum" inputmode="numeric" autocomplete="off" placeholder="ex. 12345678"></label><label>Prix payé pour l'envoi (€)<input id="shCost" inputmode="decimal" placeholder="ex. 4,40"></label></div>
    <div class="edg2"><label>Nom<input id="shNom" value="${esc(me.nom||'')}" autocomplete="family-name"></label><label>Prénom<input id="shPre" value="${esc(me.pre||s.name||'')}" autocomplete="given-name"></label></div>
    <label class="edl">Ton adresse (registre des achats, et retour si besoin)<input id="shAdr" value="${esc(me.adr||'')}" autocomplete="street-address"></label>
    <div class="edg2"><label>Je veux être payé par<select id="shPm">${Object.entries(PAYS).map(([k2,l])=>`<option value="${k2}"${me.pm===k2?' selected':''}>${l}</option>`).join('')}</select></label><label>E-mail PayPal / téléphone / IBAN<input id="shPv" value="${esc(me.pv||'')}" autocomplete="off"></label></div>
    <label class="chk"><input type="checkbox" id="shCert"> Je certifie être propriétaire de ces cartes, avoir plus de 18 ans (ou l'accord de mes parents) et les céder librement.</label>
    <div class="small">🔒 Ces informations sont chiffrées : seul ${esc(brandName())} peut les lire.</div><div class="small koc" id="shErr"></div>
    <button class="addInv" data-sship="1">📦 C'est déposé : prévenir ${esc(brandName())}</button><button class="sec" data-scancel="1" style="width:100%">Annuler la vente</button>`}
  else if(k==='shipped'){const u=trackUrl(s.ship);body=`<div class="rqBox">📦 Mondial Relay · n° <b class="sel">${esc(s.ship?.num||'')}</b><br>Vers ${esc(st.mr?.nom||'le Point Relais de '+brandName())}${st.mr?.ville?' ('+esc(st.mr.ville)+')':''}${u?`<br><a class="btn2" href="${esc(u)}" target="_blank" rel="noopener">Suivre mon colis</a>`:''}<br><span class="small">Garde ton reçu de dépôt jusqu'au paiement.</span></div><div class="small">Dès réception, tes cartes sont vérifiées et tu es payé : <b>${eur(st.total)}</b> + frais d'envoi (jusqu'à ${eur(st.shipMax||0)}).</div>${rqItemsHTML(items)}`}
  else if(['check','received','paid','return','returned'].includes(k)){const f=st.fin||{};body=`${k==='check'?`<div class="rqBox koc">Certaines cartes ne correspondent pas à l'annonce (état ou carte absente). Nouveau montant : <b>${eur(f.total)}</b>.</div>`:k==='paid'?`<div class="rqBox ok">✓ Paiement de <b>${eur(f.total)}</b> envoyé. Merci pour ta vente !</div>`:k==='received'?`<div class="rqBox ok">✓ Cartes vérifiées. Paiement de <b>${eur(f.total)}</b> en cours.</div>`:`<div class="rqBox">Tes cartes te sont renvoyées.</div>`}
    ${rqItemsHTML(s.items.map((x,i)=>{const o=st.offers?.[i];return o?{...x,offer:o[0],et2:o[1]}:{...x,gone:1,offer:0}}))}<div class="rqTot"><span>Cartes</span><b>${eur(f.cards||0)}</b><span>Frais d'envoi remboursés</span><b>${eur(f.ship||0)}</b><span>Total</span><b class="g">${eur(f.total||0)}</b></div>
    ${k==='check'?`<button class="addInv" data-sans="1">✓ J'accepte ${eur(f.total)}</button><button class="sec" data-sans="0" style="width:100%">✕ Je refuse : renvoyez-moi mes cartes</button>`:''}`}
  else body=`<div class="rqBox">${k==='refused'?esc(brandName())+' ne peut pas racheter cette sélection.':'Vente annulée.'}${st.note?`<br>« ${esc(st.note)} »`:''}</div>${rqItemsHTML(items)}<button class="lnk2" data-sdelete="1" style="margin-top:8px">Retirer de mes ventes</button>`;
  gSheet(`<h2 style="margin-bottom:2px">Vente ${esc(id)}</h2><div class="sub">${dmyh(s.t)} · <b>${esc(SST[k])}</b></div>${stp}${body}<button class="lnk2" data-sales="1" style="margin-top:10px">‹ Toutes mes ventes</button><button class="close" data-gclose="1">Fermer</button>`);
  $('#gIn').dataset.sale=id;
}
let salesBusy=false;
async function salesPoll(){
  if(!USER||salesBusy)return;if(!proRq()&&SALES.some(s=>s.out?.length))await proLoad();const open=SALES.filter(s=>!['paid','returned','refused','cancelled'].includes(s.st?.status)&&!s.cancel);
  for(const s of SALES)if(s.out?.length&&await saleFlush(s)){toast(`📤 Demande ${s.id} envoyée à ${brandName()}`);if($('#gIn')?.dataset.sale===s.id&&!$('#gSheet').hidden)keepIn('#gIn',()=>saleSheet(s.id))}
  if(!open.length)return;salesBusy=true;
  try{
    const blobs=rqJoin(await ntfyPoll(open.map(s=>s.ctopic)).catch(()=>[])).map(g=>({t:g.topic,b:g.blob}));
    try{const r=await fetch(MB_RAW+'?t='+Math.floor(Date.now()/6e4),{cache:'no-store'});if(r.ok){const M=(await r.json()).out||{};for(const s of open){const v=M[await mbKey(s.ctopic)];if(v)blobs.push({t:s.ctopic,b:v.b})}}}catch(e){}
    let ch=null;
    for(const x of blobs){const s=open.find(y=>y.ctopic===x.t);if(!s)continue;try{const st=await unseal(s.kp.priv,x.b);if(st.id===s.id&&(!s.st||st.at>s.st.at)){s.st=st;if(st.status!=='check')delete s.ans;ch=s}}catch(e){}}
    if(ch){saveSales();toast(`📬 ${brandName()} a répondu : vente ${ch.id} · ${SST[saleStatus(ch)]}`);const id=$('#gIn')?.dataset.sale;if(id&&!$('#gSheet').hidden)keepIn('#gIn',()=>saleSheet(id));if(tab==='recherche'&&!RES)idle()}
  }finally{salesBusy=false}
}
function salesHB(){if(LITE||!USER||!SALES.length)return '';const todo=SALES.filter(s=>['accepted','check'].includes(saleStatus(s))).length,o=SALES.filter(s=>!['paid','returned','refused','cancelled'].includes(saleStatus(s))).length;return `<button class="hb${todo?' hot':''}" data-sales="1"><span class="k">Mes ventes</span><b class="${todo?'o':''}">${o}</b><span class="hs">${todo?todo+' action'+(todo>1?'s':'')+' à faire ›':'en cours ›'}</span></button>`}
// réception : au démarrage, au retour dans l'appli et toutes les 2 minutes
setTimeout(()=>{if(LITE)return;USER?salesPoll():rqPoll(true)},2500);
setInterval(()=>{if(!LITE&&document.visibilityState==='visible')USER?salesPoll():rqPoll()},120000);
document.addEventListener('visibilitychange',()=>{if(!LITE&&document.visibilityState==='visible')USER?salesPoll():rqPoll()});
addEventListener('online',()=>USER&&salesPoll());
// lien d'une notification ouvert dans le navigateur
setTimeout(()=>{if(!location.hash.startsWith('#rq='))return;history.replaceState(null,'',location.pathname);if(USER)salesSheet();else{rqPoll(true);isf.mode='web';setTab('inv')}},600);

function seasonFx(){
  const host=document.getElementById('bgfx');if(!host)return;host.querySelector('.sea')?.remove();
  const on=ls.get('season',true),k=seasonOf();
  const sn=document.getElementById('seaName');if(sn)sn.textContent='· '+SEA_TXT[k];const cb=document.getElementById('seaOn');if(cb)cb.checked=on;
  if(!on)return;
  // grand écran (Mac) : plus d'éléments et un peu plus gros pour que l'effet se voie ; « Réduire les animations » : plus lent et plus léger
  const W=innerWidth,big=W>=1024,scale=Math.min(2.6,Math.max(1,W/520)),slow=RM.matches?2.2:1,sz0=big?1.45:1;
  const box=document.createElement('div');box.className='sea '+k;
  const N=Math.round((k==='lucioles'?18:k==='neige'?34:20)*scale*(RM.matches?.5:1));let h='';
  for(let i=0;i<N;i++){const x=Math.random()*100,dl=-Math.random()*20*slow,du=((k==='neige'?9:k==='lucioles'?7:12)+Math.random()*9)*slow*(big?1.25:1),sz=((k==='neige'?2+Math.random()*4:k==='lucioles'?2.5+Math.random()*2.5:8+Math.random()*8)*sz0).toFixed(1),dr=((Math.random()*60-30)*(big?1.8:1)).toFixed(0);
    h+=`<i style="left:${x.toFixed(1)}%;--s:${sz}px;--d:${du.toFixed(1)}s;--dl:${dl.toFixed(1)}s;--dr:${dr}px;--o:${(.45+Math.random()*.5).toFixed(2)}"></i>`}
  box.innerHTML=h;host.appendChild(box);
}
document.addEventListener('change',e=>{if(e.target.id==='seaOn'){ls.set('season',e.target.checked);seasonFx();toast(e.target.checked?'✓ Effets de saison activés':'Effets de saison désactivés')}});
let seaW=innerWidth;addEventListener('resize',()=>{if(Math.abs(innerWidth-seaW)>200){seaW=innerWidth;seasonFx()}});
seasonFx();

/* ---------- Négociation : écran à montrer au vendeur + réglette de marge (pour toi) ---------- */
let NEGO=null;
function negoOpen(single){
  let items;
  if(single){const st=single,v=st.vs[st.sel],d=decide(v,st);if(!d)return;
    items=[{n:st.c.name,pr:printed(st.c.localId,st.c.set?.id).replace(/<[^>]+>/g,''),et:'NM',q:1,offer:bid(d.price),res:netOf('Vinted',Math.round(d.price*sellPct('NM'))/100)||0}];
    NEGO={items,single:st};}
  else{if(!lot.length)return;items=lot.map(x=>({n:x.fr||x.n,pr:x.pr,et:x.et||'NM',q:x.q,offer:x.offer||0,res:(x.price==null?0:netOf('Vinted',Math.round(x.price*sellPct(x.et))/100)||0)}));NEGO={items}}
  const of=items.reduce((a,x)=>a+x.offer*x.q,0),rs=items.reduce((a,x)=>a+x.res*x.q,0);
  NEGO.of=of;NEGO.rs=rs;NEGO.v=Math.round(of);NEGO.hide=true;
  NEGO.min=Math.max(1,Math.floor(of*.5));NEGO.max=Math.max(NEGO.min+5,Math.ceil(Math.max(rs,of*1.2)));
  negoDraw();$('#nego').hidden=false;
}
function negoDraw(){
  const N=NEGO,m=N.rs-N.v,pc=N.v?Math.round(m/N.v*100):0,col=m>=N.v*.35?'#4ade80':m>=0?'#f2c45a':'#f87171';
  $('#nego').innerHTML=`<div class="ngIn">
  <div class="ngTop"><button class="ngX" data-ngx="1" aria-label="Fermer">✕</button><span>Écran à montrer au vendeur</span></div>
  <div class="ngTk">
    <div class="ngH"><div><div class="ngT">Offre de rachat</div><div class="ngS">${esc(brandName())} · ${new Date().toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'})}</div></div><span class="ngPb" aria-hidden="true"><i></i></span></div>
    <div class="ngL">${N.items.map(x=>`<div class="ngR"><div><b>${esc(x.n)}${x.q>1?` × ${x.q}`:''}</b><span>${esc(x.pr||'')} · ${esc(x.et)}</span></div><em>${eur(N.of?x.offer*x.q*N.v/N.of:0)}</em></div>`).join('')}</div>
    <div class="ngTot"><span>Total proposé</span><b data-ngv="1">${eur(N.v)}</b></div>
  </div>
  <div class="ngMe${N.hide?' hid':''}">
    <div class="ngMeH"><span>Négocier · vu par toi seul</span><button data-nghide="1">${N.hide?'👁 Voir ma marge':'🙈 Cacher'}</button></div>
    <div class="ngMg" style="color:${col}">marge ${m>=0?'+':''}${eur(m)} <small>(${pc} %)</small></div>
    <input type="range" id="ngR" min="${N.min}" max="${N.max}" step="1" value="${N.v}" aria-label="Prix proposé">
    <div class="ngLeg"><span>ton offre conseillée ${eur(N.of)}</span><span>revente ≈ ${eur(N.rs)}</span></div>
  </div>
  <div class="ngBtns"><button class="addInv" data-ngok="1">✓ Le vendeur accepte · ${eur(N.v)}</button><button class="sec" data-ngx="1">Refus</button></div></div>`;
}
function negoUpd(){const N=NEGO,m=N.rs-N.v,pc=N.v?Math.round(m/N.v*100):0,col=m>=N.v*.35?'#4ade80':m>=0?'#f2c45a':'#f87171';
  $('#nego [data-ngv]').textContent=eur(N.v);
  $('#nego').querySelectorAll('.ngR em').forEach((el,i)=>{const x=N.items[i];el.textContent=eur(N.of?x.offer*x.q*N.v/N.of:0)});
  const g=$('#nego .ngMg');g.style.color=col;g.innerHTML=`marge ${m>=0?'+':''}${eur(m)} <small>(${pc} %)</small>`;
  $('#nego [data-ngok]').textContent='✓ Le vendeur accepte · '+eur(N.v)}
document.addEventListener('input',e=>{if(e.target.id==='ngR'&&NEGO){NEGO.v=+e.target.value;negoUpd()}});
document.addEventListener('click',e=>{
  if(!NEGO)return;
  if(e.target.closest('[data-nghide]')){NEGO.hide=!NEGO.hide;$('#nego .ngMe').classList.toggle('hid',NEGO.hide);e.target.closest('[data-nghide]').textContent=NEGO.hide?'👁 Voir ma marge':'🙈 Cacher';return}
  if(e.target.closest('[data-ngx]')){$('#nego').hidden=true;NEGO=null;return}
  if(e.target.closest('[data-ngok]')){
    const N=NEGO,k=N.of?N.v/N.of:1;
    if(N.single){N.single.shop=N.v;toast('🤝 Accord à '+eur(N.v)+' : prix payé noté sur la fiche');const el=document.querySelector(`#res .card[data-id="${CSS.escape(N.single.c.id)}"] .shopIn`);if(el){el.value=String(N.v).replace('.',',');el.dispatchEvent(new Event('input',{bubbles:true}))}}
    else{lot.forEach(x=>{if(x.offer!=null)x.offer=Math.round(x.offer*k*100)/100});saveLot();toast('🤝 Lot accepté à '+eur(N.v));if(!$('#gSheet').hidden)openLot()}
    $('#nego').hidden=true;NEGO=null;
  }
});
document.addEventListener('click',e=>{const b=e.target.closest('[data-nego]');if(!b)return;const card=b.closest('.card'),st=card&&CS.get(card.dataset.id);if(st)negoOpen(st)});

/* ---------- Page de classeur : une photo des 9 cartes → reconnues et ajoutées au stock ---------- */
document.addEventListener('click',e=>{if(e.target.closest('[data-binder]')){const i=$('#binIn');i.value='';i.click()}});
document.addEventListener('change',e=>{if(e.target.id==='binIn')binderScan(e.target.files[0])});
let BIN=null;
/* --- Vérification visuelle : la photo de la case est comparée à l'image officielle de chaque carte candidate --- */
// signature = zone de l'illustration (la partie qui change vraiment d'une carte à l'autre), 24×16 en couleur
const SIGW=24,SIGH=16,SIGC=new Map();
/* ---------- Empreinte visuelle d'une carte (reconnaissance instantanée, comme les applis de scan) ----------
   Zone de l'illustration réduite en 32×32 gris → transformée en cosinus (formes, insensible à la lumière) + 3×3 couleurs (teinte).
   Le même calcul est fait chaque nuit sur toutes les images officielles (data/vis-<langue>). */
const VIS_N=63+18;let DCTC=null;
function visDesc(src,sx,sy,sw,sh){
  sx+=sw*.08;sy+=sh*.1;sw*=.84;sh*=.42;
  const c=document.createElement('canvas');c.width=32;c.height=32;const x=c.getContext('2d',{willReadFrequently:true});x.imageSmoothingQuality='high';x.filter='blur(.5px)';x.drawImage(src,sx,sy,sw,sh,0,0,32,32);
  const d=x.getImageData(0,0,32,32).data,g=new Float32Array(1024);for(let i=0;i<1024;i++)g[i]=d[i*4]*.299+d[i*4+1]*.587+d[i*4+2]*.114;
  if(!DCTC){DCTC=new Float32Array(8*32);for(let u=0;u<8;u++)for(let n=0;n<32;n++)DCTC[u*32+n]=Math.cos(Math.PI*(n+.5)*u/32)}
  const tmp=new Float32Array(8*32);for(let u=0;u<8;u++)for(let yy=0;yy<32;yy++){let s=0;for(let n=0;n<32;n++)s+=g[yy*32+n]*DCTC[u*32+n];tmp[u*32+yy]=s}
  const out=new Float32Array(VIS_N);let k=0;for(let v=0;v<8;v++)for(let u=0;u<8;u++){if(!u&&!v)continue;let s=0;for(let yy=0;yy<32;yy++)s+=tmp[u*32+yy]*DCTC[v*32+yy];out[k++]=s}
  // couleurs : teinte moyenne de 3×3 zones (deux axes de couleur, sans la luminosité)
  for(let by=0;by<3;by++)for(let bx=0;bx<3;bx++){let a=0,b=0,n=0;for(let yy=Math.round(by*32/3);yy<Math.round((by+1)*32/3);yy++)for(let xx=Math.round(bx*32/3);xx<Math.round((bx+1)*32/3);xx++){const i=(yy*32+xx)*4,r=d[i],gg=d[i+1],bb=d[i+2],l=r+gg+bb+30;a+=(r-gg)/l;b+=((r+gg)/2-bb)/l;n++}out[k++]=a/n;out[k++]=b/n}
  const q=new Int8Array(VIS_N),nrm=(i0,i1)=>{let s=0;for(let i=i0;i<i1;i++)s+=out[i]*out[i];s=Math.sqrt(s)||1;for(let i=i0;i<i1;i++)q[i]=Math.max(-127,Math.min(127,Math.round(out[i]/s*127)))};
  nrm(0,63);nrm(63,VIS_N);return q;
}
function visSim(a,ao,b,bo){let s1=0,s2=0;for(let i=0;i<63;i++)s1+=a[ao+i]*b[bo+i];for(let i=63;i<VIS_N;i++)s2+=a[ao+i]*b[bo+i];return (.8*s1+.2*s2)/16129}
// Index visuel de toutes les cartes de la langue (calculé la nuit) : gardé sur l'appareil, rechargé seulement s'il change
const VIS={};
// empreintes faites sur une image fausse : neutralisées (la carte ne sera jamais « reconnue » à tort)
function visClean(X,lang){X.ids.forEach((id,i)=>{if(imgBad(lang,id,id.slice(0,id.lastIndexOf('-'))))X.b.fill(0,i*VIS_N,(i+1)*VIS_N)});return X}
function loadVis(lang=LANG){
  if(VIS[lang])return VIS[lang];
  return VIS[lang]=(async()=>{
    try{
      const M=await getJSON('data/vis.json?t='+Math.floor(Date.now()/36e5),1,8000).catch(()=>null),m=M?.[lang];
      const key='vis-'+lang,c=await idbGetK('kv',key);
      if(c&&(!m||c.v===m.v))return visClean({ids:c.ids,b:new Int8Array(c.b),v:c.v},lang);
      if(!m)return null;
      const [J,B]=await Promise.all([getJSON(`data/vis-${lang}.json?v=${m.v}`,2,30000),fetch(`data/vis-${lang}.bin?v=${m.v}`).then(r=>r.ok?r.arrayBuffer():Promise.reject())]);
      if(!J?.ids||B.byteLength!==J.ids.length*VIS_N)return c?{ids:c.ids,b:new Int8Array(c.b),v:c.v}:null;
      idbPutK('kv',key,{v:m.v,ids:J.ids,b:B});return visClean({ids:J.ids,b:new Int8Array(B),v:m.v},lang);
    }catch(e){VIS[lang]=null;return null}
  })();
}
// Cherche la carte par son image dans tout l'index (avec de petits décalages : cadrage imparfait)
async function visFind(cv,lang=LANG){
  const X=await loadVis(lang);if(!X)return null;
  const W=cv.width,H=cv.height,qs=[];for(const dy of [-.015,0,.015])for(const dx of [-.015,0,.015])qs.push(visDesc(cv,W*dx,H*dy,W,H));
  const n=X.ids.length,best=new Float32Array(n);
  for(let i=0;i<n;i++){let m=-1;for(const q of qs){const v=visSim(q,0,X.b,i*VIS_N);if(v>m)m=v}best[i]=m}
  const top=[];for(let i=0;i<n;i++){const v=best[i];if(top.length<40||v>top[top.length-1][0]){top.push([v,i]);top.sort((a,b)=>b[0]-a[0]);if(top.length>40)top.pop()}}
  const all=top.map(([v,i])=>({o:byId.get(X.ids[i]),s:v})).filter(a=>a.o),rk=all.slice(0,12);
  if(!rk.length)return null;
  // même illustration dans plusieurs fiches (réimpressions, versions) : on les garde ensemble
  const s1=rk[0].s,twins=rk.filter(a=>a.s>=s1-.03),other=rk.find(a=>a.s<s1-.03);
  return {rk,all,s1,gap:s1-(other?.s??0),twins,sure:s1>=.7&&s1-(other?.s??0)>=.08&&twins.length===1};
}
/* --- Vérification fine : la photo redressée est comparée, région par région, à l'image officielle de chaque candidate ---
   Contours (gradients) de l'illustration, du texte, du bas de carte et de la carte entière, corrélés avec de petits décalages :
   insensible à la lumière, à la balance des couleurs et aux reflets modérés. Mesuré sur 120 cartes « photographiées » :
   la bonne carte sort en premier dans 9 cas sur 10, et un score bas signale franchement une carte absente des candidates. */
const FW=126,FH=176,FINEC=new Map();
function gradMap(src){const sw=src.naturalWidth||src.width,sh=src.naturalHeight||src.height,c=document.createElement('canvas');c.width=FW;c.height=FH;
  const x=c.getContext('2d',{willReadFrequently:true});x.imageSmoothingQuality='high';x.filter='blur(.7px)';x.drawImage(src,0,0,sw,sh,0,0,FW,FH);
  const d=x.getImageData(0,0,FW,FH).data,g=new Float32Array(FW*FH),m=new Float32Array(FW*FH);for(let i=0;i<FW*FH;i++)g[i]=d[i*4]*.299+d[i*4+1]*.587+d[i*4+2]*.114;
  for(let y=1;y<FH-1;y++)for(let xx=1;xx<FW-1;xx++){const i=y*FW+xx,gx=g[i+1]-g[i-1]+.5*(g[i-FW+1]-g[i-FW-1]+g[i+FW+1]-g[i+FW-1]),gy=g[i+FW]-g[i-FW]+.5*(g[i+FW+1]-g[i-FW+1]+g[i+FW-1]-g[i-FW-1]);m[i]=Math.sqrt(Math.sqrt(gx*gx+gy*gy))}
  return m}
function zncc(a,b,y0,y1,x0,x1,sh=2,stp=1){let best=-1;const Y0=Math.round(FH*y0)+sh,Y1=Math.round(FH*y1)-sh,X0=Math.round(FW*x0)+sh,X1=Math.round(FW*x1)-sh;
  for(let dy=-sh;dy<=sh;dy+=stp)for(let dx=-sh;dx<=sh;dx+=stp){let sa=0,sb=0,saa=0,sbb=0,sab=0,n=0;for(let y=Y0;y<Y1;y++)for(let x=X0;x<X1;x++){const p=a[y*FW+x],q=b[(y+dy)*FW+x+dx];sa+=p;sb+=q;saa+=p*p;sbb+=q*q;sab+=p*q;n++}
    const v=(sab-sa*sb/n)/(Math.sqrt((saa-sa*sa/n)*(sbb-sb*sb/n))||1);if(v>best)best=v}return best}
const fineOf=(A,B)=>.45*zncc(A,B,.1,.52,.08,.92)+.2*zncc(A,B,.55,.86,.05,.95)+.15*zncc(A,B,.86,.97,.04,.96)+.2*zncc(A,B,.02,.98,.02,.98);
function refGrad(o){if(FINEC.has(o.id))return FINEC.get(o.id);
  const p=(async()=>{for(const u of photos({...imgObj(o),lang:o.lang||LANG})){try{return gradMap(await loadImgCors(u))}catch(e){}}return null})();FINEC.set(o.id,p);return p}
async function fineRank(A,cands){const r=await Promise.all(cands.map(async a=>{const B=await refGrad(a.o);return B?{...a,f:fineOf(A,B)}:null}));return r.filter(Boolean)}
// Calage du contour par l'image : on déplace les 4 coins jusqu'à ce que la photo redressée coïncide avec l'image officielle
// (carte dans un boîtier : les bords se perdent dans le plastique, mais l'illustration, elle, ne ment pas)
async function alignQuad(cv,k,o,full,B0){
  const B=B0||await refGrad(o);if(!B)return null;const sw=cv.width,sh=cv.height;full=full||cv.getContext('2d',{willReadFrequently:true}).getImageData(0,0,sw,sh).data;
  const W2=FW*2,H2=FH*2,tmp=document.createElement('canvas');tmp.width=W2;tmp.height=H2;const tx=tmp.getContext('2d');
  const sc=q=>{tx.putImageData(warp(full,sw,sh,homog([[0,0],[W2,0],[W2,H2],[0,H2]],q),W2,H2),0,0);return fineOf(gradMap(tmp),B)};
  let best=sc(k);const w=Math.hypot(k[1][0]-k[0][0],k[1][1]-k[0][1]);
  for(const st of [.06,.03,.015,.008]){const d=w*st;for(let it=0;it<12;it++){let imp=false;
    const c=[(k[0][0]+k[2][0])/2,(k[0][1]+k[2][1])/2],mv=[];
    for(const [dx,dy] of [[d,0],[-d,0],[0,d],[0,-d]])mv.push(k.map(p=>[p[0]+dx,p[1]+dy]));
    for(const f of [1+st,1-st])mv.push(k.map(p=>[c[0]+(p[0]-c[0])*f,c[1]+(p[1]-c[1])*f]));
    if(st<.05)for(let i=0;i<4;i++)for(const [dx,dy] of [[d,0],[-d,0],[0,d],[0,-d]])mv.push(k.map((p,j)=>j===i?[p[0]+dx,p[1]+dy]:p));
    for(const m of mv){const v=sc(m);if(v>best+.002){best=v;k=m;imp=true}}if(!imp)break}}
  return {k,f:best}}
// Même calage, plus rapide (import de centaines de photos) : tolérant au début, exact à la fin, abandon si ça ne ressemble à rien
function alignFast(full,sw,sh,k,B){
  const c=document.createElement('canvas');c.width=FW;c.height=FH;const x=c.getContext('2d',{willReadFrequently:true}),dst=[[0,0],[FW,0],[FW,FH],[0,FH]];
  const g=q=>{x.putImageData(warp(full,sw,sh,homog(dst,q),FW,FH),0,0);return gradMap(c)},ev=(A,s,d)=>.45*zncc(A,B,.1,.52,.08,.92,s,d)+.2*zncc(A,B,.55,.86,.05,.95,s,d)+.15*zncc(A,B,.86,.97,.04,.96,s,d)+.2*zncc(A,B,.02,.98,.02,.98,s,d);
  const w=Math.hypot(k[1][0]-k[0][0],k[1][1]-k[0][1]);let n=0;
  for(const [st,s,d] of [[.05,2,2],[.025,2,2],[.012,0,1],[.006,0,1]]){let best=ev(g(k),s,d);const e=w*st;
    for(let it=0;it<8;it++){let imp=false;const o=[(k[0][0]+k[2][0])/2,(k[0][1]+k[2][1])/2],mv=[];
      for(const [dx,dy] of [[e,0],[-e,0],[0,e],[0,-e]])mv.push(k=>k.map(p=>[p[0]+dx,p[1]+dy]));
      for(const f of [1+st,1-st])mv.push(k=>k.map(p=>[o[0]+(p[0]-o[0])*f,o[1]+(p[1]-o[1])*f]));
      for(const a of [st,-st])mv.push(k=>k.map(p=>{const u=p[0]-o[0],v=p[1]-o[1],C=Math.cos(a),S=Math.sin(a);return [o[0]+u*C-v*S,o[1]+u*S+v*C]}));
      if(st<.04)for(let i=0;i<4;i++)for(const [dx,dy] of [[e,0],[-e,0],[0,e],[0,-e]])mv.push(k=>k.map((p,j)=>j===i?[p[0]+dx,p[1]+dy]:p));
      for(const m of mv){const q=m(k),v=ev(g(q),s,d);n++;if(v>best+.002){best=v;k=q;imp=true}}if(!imp)break}
    if(st>.02&&best<.2)break}
  return {k,f:fineOf(g(k),B),n}}
// Reconnaissance par l'image : empreinte (tout l'index) puis vérification fine des meilleures candidates
async function visPick(cv,msg){
  const V=await visFind(cv);if(!V)return null;
  const A=gradMap(cv);msg&&msg('Vérification de la carte…');
  let F=await fineRank(A,V.all.slice(0,12));F.sort((a,b)=>b.f-a.f);
  if(!F[0]||F[0].f<.5){msg&&msg('Comparaison approfondie…');F=F.concat(await fineRank(A,V.all.slice(12,40)));F.sort((a,b)=>b.f-a.f)}
  const t=F[0];if(!t)return {V,A,F,f1:-1,sure:false,tw:[]};
  // réimpressions identiques (même image, même cadre) : impossible à départager à l'œil, seul le numéro le peut
  const isTw=a=>a.f>=t.f-.015||(a.o.n===t.o.n&&a.f>=t.f-.1),tw=F.filter(isTw),oth=F.find(a=>!isTw(a)),gap=t.f-(oth?.f??0);
  return {V,A,F,f1:t.f,gap,tw,sure:t.f>=.5&&gap>=.15&&tw.length===1}}
function sigOf(src,sx,sy,sw,sh){
  sx+=sw*.08;sy+=sh*.1;sw*=.84;sh*=.42;
  const c=document.createElement('canvas');c.width=SIGW;c.height=SIGH;const x=c.getContext('2d',{willReadFrequently:true});
  x.imageSmoothingQuality='high';x.drawImage(src,sx,sy,sw,sh,0,0,SIGW,SIGH);
  const d=x.getImageData(0,0,SIGW,SIGH).data,n=SIGW*SIGH,v=[new Float32Array(n),new Float32Array(n),new Float32Array(n)];
  for(let i=0;i<n;i++){v[0][i]=d[i*4];v[1][i]=d[i*4+1];v[2][i]=d[i*4+2]}
  // chaque canal centré et normalisé : insensible à la luminosité et à la balance des blancs de la photo
  for(const a of v){let m=0;for(const t of a)m+=t;m/=n;let s=0;for(let i=0;i<n;i++){a[i]-=m;s+=a[i]*a[i]}s=Math.sqrt(s)||1;for(let i=0;i<n;i++)a[i]/=s}
  return v;
}
const sigSim=(a,b)=>{let t=0;for(let k=0;k<3;k++){let s=0;const A=a[k],B=b[k];for(let i=0;i<A.length;i++)s+=A[i]*B[i];t+=s}return t/3};
const imgCors0=u=>new Promise((ok,ko)=>{const i=new Image();i.crossOrigin='anonymous';i.decoding='async';i.onload=()=>ok(i);i.onerror=ko;i.src=u;setTimeout(ko,9000)});
// image déjà affichée ailleurs : le navigateur en garde parfois une copie affichable mais pas lisible → on la redemande en version lisible
const imgCors=u=>imgCors0(u).catch(async e=>{if(navigator.onLine===false||!/^https:/.test(u))throw e;const c=new AbortController(),t=setTimeout(()=>c.abort(),9000);try{const r=await fetch(u,{mode:'cors',credentials:'omit',cache:'reload',signal:c.signal});if(!r.ok)throw e;const o=URL.createObjectURL(await r.blob());try{return await imgCors0(o)}finally{URL.revokeObjectURL(o)}}finally{clearTimeout(t)}});
// Limitless (la plupart des cartes japonaises) laisse afficher ses images mais pas les analyser : on passe par wsrv.nl, un service public d'images qui l'autorise
const loadImgCors=u=>/digitaloceanspaces\.com/.test(u)?imgCors('https://wsrv.nl/?url='+encodeURIComponent(u)+'&w=400&output=webp').catch(()=>imgCors(u)):imgCors(u);
async function refSig(o){
  if(SIGC.has(o.id))return SIGC.get(o.id);
  const p=(async()=>{for(const u of photos({...imgObj(o),lang:o.lang||LANG})){try{const im=await loadImgCors(u);return sigOf(im,0,0,im.naturalWidth,im.naturalHeight)}catch(e){}}return null})();
  SIGC.set(o.id,p);return p;
}
// signatures de la case photo avec plusieurs cadrages (la pochette du classeur décale un peu la carte)
function cellSigs(cb){
  const W=cb.width,H=cb.height,out=[];
  for(const ins of [0,.02,.04,.06,.08,.1])for(const dy of [-.04,-.02,0,.02,.04])for(const dx of [-.04,-.02,0,.02,.04]){
    const sx=W*(ins+dx),sy=H*(ins*.9+dy),sw=W*(1-2*ins),sh=H*(1-1.8*ins);
    if(sx<0||sy<0||sx+sw>W||sy+sh>H)continue;out.push(sigOf(cb,sx,sy,sw,sh));
  }
  return out;
}
const bestSim=(cs,r)=>r?Math.max(...cs.map(s=>sigSim(s,r))):null;
// Classe les cartes candidates par ressemblance avec la photo de la case
async function rankCands(cs,list,max=16){
  const uniq=[...new Map(list.map(o=>[o.id,o])).values()].slice(0,max<99?max:1e4);
  const sc=await Promise.all(uniq.map(async o=>({o,s:bestSim(cs,await refSig(o))})));
  return sc.sort((a,b)=>(b.s??-1)-(a.s??-1)||newest(a.o,b.o));
}
// Verdict : « sûre » seulement si l'image officielle ressemble nettement à la photo ET aucune autre candidate n'est proche
const BIN_OK=.68,BIN_MIN=.5,BIN_GAP=.25,sure=(s,s2)=>s!=null&&((s>=BIN_OK&&s-s2>=BIN_GAP)||(s>=.58&&s-s2>=.4));
function verdict(cell,ranked){
  cell.alts=ranked.slice(0,4);const b=ranked[0],s2=ranked[1]?.s??-1;
  if(!b){cell.st='ko';return}
  cell.o=b.o;cell.sim=b.s;
  if(sure(b.s,s2)){cell.st='ok';cell.sel=true}
  else if(b.s==null||b.s>=BIN_MIN){cell.st='chk';cell.sel=false}
  else{cell.st='chk';cell.sel=false;cell.weak=true}
}
/* --- Découpe de la page : repère les séparations entre pochettes au lieu de couper en tiers fixes --- */
function gridCuts(bmp){
  const S=360/Math.max(bmp.width,bmp.height),w=Math.max(30,Math.round(bmp.width*S)),h=Math.max(30,Math.round(bmp.height*S));
  const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(bmp,0,0,w,h);
  const d=x.getImageData(0,0,w,h).data,g=new Float32Array(w*h);for(let i=0;i<w*h;i++)g[i]=d[i*4]*.3+d[i*4+1]*.59+d[i*4+2]*.11;
  const prof=(len,other,at)=>{const p=new Float32Array(len);for(let a=0;a<len;a++){let s=0;for(let b=1;b<other;b++)s+=Math.abs(at(a,b)-at(a,b-1));p[a]=s/other}
    const r=Math.max(1,Math.round(len*.012)),q=new Float32Array(len);for(let a=0;a<len;a++){let s=0,n=0;for(let k=a-r;k<=a+r;k++)if(k>=0&&k<len){s+=p[k];n++}q[a]=s/n}return q};
  const px=prof(w,h,(a,b)=>g[b*w+a]),py=prof(h,w,(a,b)=>g[a*w+b]);
  const axis=(p,len)=>{
    const med=[...p].sort((a,b)=>a-b)[len>>1]||1,hi=med*.2;
    let lo=0;while(lo<len*.18&&p[lo]<hi)lo++;let up=len-1;while(up>len*.82&&p[up]<hi)up--;
    if(up-lo<len*.6){lo=0;up=len-1}
    const span=up-lo,cut=f=>{const a=Math.round(lo+span*(f-.1)),b=Math.round(lo+span*(f+.1));let m=a;for(let i=a;i<=b;i++)if(p[i]<p[m])m=i;
      // centre de la bande calme (bordures des 2 cartes + séparation)
      const th=p[m]+(med-p[m])*.25;let l=m,r=m;while(l>a&&p[l-1]<=th)l--;while(r<b&&p[r+1]<=th)r++;return (l+r)/2};
    let c1=cut(1/3),c2=cut(2/3);
    const ok=v=>Math.abs((c1-lo)/span-1/3)<.08&&Math.abs((c2-lo)/span-2/3)<.08;if(!ok()){c1=lo+span/3;c2=lo+span*2/3}
    return [lo,c1,c2,up+1].map(v=>v/len);
  };
  return {x:axis(px,w),y:axis(py,h)};
}
window.__binDbg={get B(){return BIN},refSig,bestSim,get DB(){return DB},byId:id=>byId.get(id)};
function trimCard(bmp,sx,sy,sw,sh){
  const S=200/Math.max(sw,sh),w=Math.max(20,Math.round(sw*S)),h=Math.max(20,Math.round(sh*S)),c=document.createElement('canvas');c.width=w;c.height=h;
  const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(bmp,sx,sy,sw,sh,0,0,w,h);const d=x.getImageData(0,0,w,h).data,g=new Float32Array(w*h);
  for(let i=0;i<w*h;i++)g[i]=d[i*4]*.3+d[i*4+1]*.59+d[i*4+2]*.11;
  const pr=(len,oth,at)=>{const p=new Float32Array(len);for(let a=0;a<len;a++){let s=0;for(let b=1;b<oth;b++)s+=Math.abs(at(a,b)-at(a,b-1));p[a]=s/oth}return p};
  const px=pr(w,h,(a,b)=>g[b*w+a]),py=pr(h,w,(a,b)=>g[a*w+b]);
  const lim=(p,len)=>{const med=[...p].sort((a,b)=>a-b)[len>>1]||1,hi=med*.12;let lo=0;while(lo<len*.15&&p[lo]<hi)lo++;let up=len-1;while(up>len*.85&&p[up]<hi)up--;return up-lo<len*.6?[0,1]:[Math.max(0,lo-1)/len,Math.min(len,up+2)/len]};
  const [a,b]=lim(px,w),[c2,d2]=lim(py,h),r=((b-a)*sw)/((d2-c2)*sh);return r>.64&&r<.8?[a,c2,b,d2]:null;
}
async function binderScan(f){
  if(!f)return;
  const url=URL.createObjectURL(f);
  BIN={url,busy:true,cells:Array.from({length:9},(_,i)=>({i,st:'wait'})),cl:ls.get('binCl',''),pg:ls.get('binPg',1)};
  binDraw('Première fois : chargement du lecteur (quelques secondes).');
  try{
    await loadDB();const bmp=await createImageBitmap(f),w=await tessWorker();
    const W=bmp.width,H=bmp.height,G=gridCuts(bmp);BIN.grid=G;
    for(let k=0;k<9;k++){
      const cell=BIN.cells[k];cell.st='run';binDraw(`Lecture de la case ${k+1} sur 9…`);
      const cx=k%3,cy=Math.floor(k/3);let x0=G.x[cx]*W,x1=G.x[cx+1]*W,y0=G.y[cy]*H,y1=G.y[cy+1]*H;
      // recadrage fin sur la carte (retire le fond de pochette autour)
      {const t=trimCard(bmp,x0,y0,x1-x0,y1-y0);if(t)[x0,y0,x1,y1]=[x0+(x1-x0)*t[0],y0+(y1-y0)*t[1],x0+(x1-x0)*t[2],y0+(y1-y0)*t[3]]}
      const tb=[x0,y0,x1,y1];
      {const ex=(x1-x0)*.04,ey=(y1-y0)*.03;x0=Math.max(0,x0-ex);x1=Math.min(W,x1+ex);y0=Math.max(0,y0-ey);y1=Math.min(H,y1+ey)} // marge : la carte n'est jamais coupée
const cb=await createImageBitmap(bmp,Math.round(x0),Math.round(y0),Math.max(8,Math.round(x1-x0)),Math.max(8,Math.round(y1-y0)));
      // vignette de la case, affichée à côté de la carte proposée pour comparer d'un coup d'œil
      {const t=document.createElement('canvas'),r=Math.min(1,180/cb.height);t.width=Math.round(cb.width*r);t.height=Math.round(cb.height*r);t.getContext('2d').drawImage(cb,0,0,t.width,t.height);cell.th=t.toDataURL('image/jpeg',.7)}
      const cs=cellSigs(cb);cell.cs=cs;
      // 1) par l'image (instantané) : la case recadrée sur la carte est comparée à tout l'index, puis vérifiée en détail
      // chaque carte est détourée dans sa case (contour exact, perspective corrigée) : plusieurs cadrages essayés, on garde le plus ressemblant
      let P=null;try{const g0=[G.x[cx]*W,G.y[cy]*H,G.x[cx+1]*W,G.y[cy+1]*H],vars=[];
        for(const [m,pr] of [[.08,false],[.04,false],[.12,true],[.12,false],[.18,true],[.04,true],[.08,true],[.18,false]]){
          const ex=(g0[2]-g0[0])*m,ey=(g0[3]-g0[1])*m,X=Math.max(0,g0[0]-ex),Y=Math.max(0,g0[1]-ey),X1=Math.min(W,g0[2]+ex),Y1=Math.min(H,g0[3]+ey),c=document.createElement('canvas');c.width=Math.round(X1-X);c.height=Math.round(Y1-Y);c.getContext('2d').drawImage(bmp,X,Y,c.width,c.height,0,0,c.width,c.height);
          const R=rectify(c,pr);if(R.err||R.conf<.35)continue;const vc=document.createElement('canvas');vc.width=RW;vc.height=RH;vc.getContext('2d').putImageData(R.img,0,0);
          const Q=await visPick(vc);if(Q){vars.push({c,R,Q});if(!P||Q.f1>P.f1)P=Q}if(P?.sure)break}
        // pochette brillante : contour imprécis. L'empreinte a souvent trouvé la carte : on cale le contour sur son image officielle
        if(!P?.sure&&vars.length){binDraw(`Case ${k+1} sur 9 : vérification approfondie…`);const tried=new Set();let A=null;
          for(const v of vars.sort((a,b)=>b.Q.V.s1-a.Q.V.s1)){const o=v.Q.V.all[0]?.o;if(!o||tried.has(o.id))continue;tried.add(o.id);
            const a=await alignQuad(v.c,v.R.corners,o);if(a&&(!A||a.f>A.f))A={o,f:a.f};if(A?.f>=.5||tried.size>=2)break}
          if(A&&A.f>(P?.f1??-1)&&A.f>=.35){const alt=(P?.F||[]).filter(a=>a.o.id!==A.o.id).slice(0,3),
              same=vars.flatMap(v=>v.Q.V.all.slice(0,12)).filter(a=>a.o.n===A.o.n&&a.o.id!==A.o.id); // réimpression du même nom : seul le numéro départage
            const sm=same.filter((a,i,z)=>z.findIndex(b=>b.o.id===a.o.id)===i).slice(0,3).map(a=>({o:a.o,s:null,f:A.f-.05}));
            P={F:[{o:A.o,s:null,f:A.f},...sm,...alt.filter(a=>!sm.some(b=>b.o.id===a.o.id))],f1:A.f,tw:[A],sure:A.f>=.5&&!same.length}}}
        if(!P?.sure){const vc=document.createElement('canvas');vc.width=RW;vc.height=RH;vc.getContext('2d').drawImage(bmp,tb[0],tb[1],tb[2]-tb[0],tb[3]-tb[1],0,0,RW,RH);const Q=await visPick(vc);if(Q&&(!P||Q.f1>P.f1))P=Q}
      }catch(e){console.warn(e)}
      const pAlts=P?P.F.slice(0,4).map(a=>({o:a.o,s:a.f})):[];
      if(P?.sure){const t=P.F[0];cell.alts=pAlts;cell.o=t.o;cell.sim=t.f;cell.st='ok';cell.sel=true;cell.q='image';continue}
      binDraw(`Case ${k+1} sur 9 : lecture du numéro…`);
      const all=new Map();let ranked=[];
      const Z=[[.885,.95,0,.42],[.93,.985,0,.5],[.88,.96,0,.42,true],[.84,.95],[.87,.94,.5,1],[.87,.99]];
      for(let zi=0;zi<Z.length;zi++){
        const r=await w.recognize(scanCanvas(cb,...Z[zi]));
        for(const x of numCands(r.data.text||''))all.set(x,(all.get(x)||0)+1);
        const ok=[...all.keys()].filter(x=>{const q=parse(x);return q&&find(q).length});
        if(!ok.length)continue;
        // toutes les cartes qui portent un des numéros lus, puis classement par ressemblance visuelle
        ranked=await rankCands(cs,ok.flatMap(x=>find(parse(x)).map(o=>({...o,q:x}))));
        if(ranked[0]&&sure(ranked[0].s,ranked[1]?.s??-1))break; // sûr : inutile de relire
      }
      if(!ranked.length){const fz=fuzzyNums([...all.keys()]);if(fz.length)ranked=await rankCands(cs,fz.flatMap(x=>find(parse(x)).map(o=>({...o,q:x}))),24)}
      // l'image avait un doute : le numéro lu départage les candidates qui ressemblent à la photo
      if(P&&P.f1>=.3&&!(ranked[0]&&sure(ranked[0].s,ranked[1]?.s??-1))){
        const ids=new Set(ranked.map(a=>a.o.id)),C=P.F.filter(a=>a.f>=P.f1-.12).slice(0,6),hit=C.filter(a=>ids.has(a.o.id));
        if(hit.length===1&&hit[0].f>=.35){cell.alts=pAlts;cell.o=hit[0].o;cell.sim=hit[0].f;cell.st='ok';cell.sel=true;cell.q=[...all.keys()][0]||'image';continue}
        if(!ranked.length||P.f1>=.45){cell.alts=C.slice(0,4).map(a=>({o:a.o,s:a.f}));cell.o=C[0].o;cell.sim=C[0].f;cell.st='chk';cell.sel=false;cell.vis=true;cell.fp=true;cell.q='image';continue}}
      if(ranked.length){verdict(cell,ranked);cell.q=cell.o.q||[...all.keys()][0]}else cell.st='ko';
    }
    // 2e passage : numéro illisible → on compare la photo à toutes les cartes des séries déjà trouvées sur la page
    const miss=BIN.cells.filter(c=>c.st==='ko'||(c.st==='chk'&&!c.fp&&(c.weak||c.sim==null||c.sim<BIN_OK)));
    // séries classées par nombre de cartes sûres sur la page, puis celles des numéros mal lus
    const cnt={};BIN.cells.filter(c=>c.st==='ok').forEach(c=>cnt[c.o.sid]=(cnt[c.o.sid]||0)+1);
    const sids=[...new Set(Object.keys(cnt).sort((a,b)=>cnt[b]-cnt[a]).concat(miss.flatMap(c=>(c.alts||[]).map(a=>a.o.sid))))].slice(0,6);
    let left=miss.slice(),pool=[];
    for(const sid of sids){
      if(!left.length)break;
      binDraw(`Numéro illisible sur ${left.length} case${left.length>1?'s':''} : comparaison avec les images de « ${esc(setOf(sid).n||sid)} »…`);
      const add=DB.cards.filter(c=>c[0].slice(0,c[0].length-c[1].length-1)===sid).map(c=>byId.get(c[0])).filter(Boolean).slice(0,400);
      for(let i=0;i<add.length;i+=16)await Promise.all(add.slice(i,i+16).map(refSig));
      pool=pool.concat(add);
      for(const c of left){
        const r=(await rankCands(c.cs,pool.concat((c.alts||[]).map(a=>a.o)),99)).filter(a=>a.s!=null);
        if(r[0]&&r[0].s>=BIN_MIN&&(c.st==='ko'||r[0].s>(c.sim??-1))){c.alts=r.slice(0,4);c.o=r[0].o;c.sim=r[0].s;c.q='image';c.vis=true;c.weak=r[0].s<BIN_OK;
          // trouvée sans numéro : « sûre » seulement si la ressemblance est quasi parfaite et loin devant toutes les autres cartes
          const ok=r[0].s>=.85&&r[0].s-(r[1]?.s??-1)>=.3;c.st=ok?'ok':'chk';c.sel=ok}
      }
      left=left.filter(c=>c.st!=='ok');
    }
    BIN.busy=false;binDraw();
  }catch(err){console.error(err);gSheet(`<h2>📒 Scan indisponible</h2><div class="small">Le lecteur n'a pas pu se charger (il faut du réseau la première fois).</div><button class="close" data-gclose="1">Fermer</button>`)}
}
function binDraw(msg){
  const B=BIN,n=B.cells.filter(c=>(c.st==='ok'||c.st==='chk')&&c.sel).length,done=!B.busy&&B.cells.every(c=>['ok','ko','chk'].includes(c.st));
  const nOk=B.cells.filter(c=>c.st==='ok').length,nChk=B.cells.filter(c=>c.st==='chk').length,nKo=B.cells.filter(c=>c.st==='ko').length;
  const pct=s=>s==null?'':` · ${Math.max(0,Math.round(s*100))} %`;
  gSheet(`<h2>📒 Page de classeur</h2><div class="small">${msg||(done?`<b class="okc">${nOk} sûre${nOk>1?'s':''}</b>${nChk?` · <b style="color:var(--gold)">${nChk} à vérifier</b>`:''}${nKo?` · ${nKo} non lue${nKo>1?'s':''}`:''}. Seules les cartes sûres sont cochées : touche une case orange pour confirmer ou choisir la bonne carte.`:'')}</div>
  <div class="binG">${B.cells.map(c=>`<div class="binC ${c.st}${(c.st==='ok'||c.st==='chk')&&!c.sel?' off':''}" data-bc="${c.i}">
    <span class="bn">case ${c.i+1}</span>
    ${c.st==='ok'||c.st==='chk'?`<div class="bpair">${c.th?`<img src="${c.th}" alt="" class="bth">`:''}${imgTag(imgObj(c.o))}</div><b>${esc(c.o.n)}</b><span>${esc(printed(c.o.no,c.o.sid).replace(/<[^>]+>/g,''))} · ${esc(setOf(c.o.sid).n||c.o.sid)}</span><span class="bv">${c.st==='ok'?'✓ sûre':c.weak?'⚠️ ne ressemble pas':c.vis?'🔎 trouvée par l\'image':'⚠️ à vérifier'}${pct(c.sim)}</span><span class="tick">${c.sel?'✓':'○'}</span>`
    :c.st==='ko'?`${c.th?`<img src="${c.th}" alt="" class="bth solo">`:'<span class="q">?</span>'}<button class="lnk2" data-bq="${c.i}">Taper le n°</button>`:c.st==='run'?'<span class="spin sm"></span>':'<span class="q">…</span>'}
  </div>`).join('')}</div>
  ${done?`<div class="srow binF" style="gap:8px;margin-top:12px"><label class="edl" style="flex:1">Classeur<input id="binCl" value="${esc(B.cl)}" placeholder="ex. A" autocomplete="off"></label><label class="edl" style="width:110px">Page<input id="binPg" inputmode="numeric" value="${B.pg}"></label></div>
  <button class="addInv" data-binadd="1"${n?'':' disabled'}>${USER?'📚':'📦'} Ajouter ${n} carte${n>1?'s':''} ${USER?'à ma collection':'au stock'}</button>`:''}
  <button class="close" data-gclose="1">Fermer</button>`);
}
// Fiche d'une case : photo de la case à côté des cartes possibles, on touche la bonne
function binPick(i){
  const x=BIN.cells[i];BIN.cl=$('#binCl')?.value??BIN.cl;BIN.pg=+($('#binPg')?.value||BIN.pg);
  const pct=s=>s==null?'image indisponible':Math.max(0,Math.round(s*100))+' % de ressemblance';
  gSheet(`<h2>📒 Case ${i+1}</h2><div class="small">À gauche ta photo. Touche la carte qui est vraiment dans la pochette.</div>
  <div class="bpick">${x.th?`<img src="${x.th}" alt="" class="bbig">`:''}<div class="balts">${(x.alts||[]).map((a,j)=>`<button class="balt${a.o.id===x.o?.id?' on':''}" data-bpk="${j}">${imgTag(imgObj(a.o))}<span><b>${esc(a.o.n)}</b><br>${esc(printed(a.o.no,a.o.sid).replace(/<[^>]+>/g,''))} · ${esc(setOf(a.o.sid).n||a.o.sid)}<br><i${a.s!=null&&a.s<BIN_MIN?' style="color:#f87171"':''}>${pct(a.s)}${a.s!=null&&a.s<BIN_MIN?' · ne ressemble pas':''}</i></span></button>`).join('')}</div></div>
  <button class="sec" data-bq="${i}" style="width:100%">Aucune : taper le numéro</button>
  <button class="sec" data-bnone="${i}" style="width:100%">Ne pas ajouter cette case</button>
  <button class="close" data-bback="1">Retour</button>`);
  BIN.pick=i;
}
$('#gIn').addEventListener('click',async e=>{
  if(!BIN)return;
  const c=e.target.closest('[data-bc]'),bq=e.target.closest('[data-bq]');
  if(e.target.closest('[data-bback]')){binDraw();return}
  const pk=e.target.closest('[data-bpk]');if(pk){const x=BIN.cells[BIN.pick],a=x.alts[+pk.dataset.bpk];x.o=a.o;x.sim=a.s;x.q=a.o.q||x.q;x.st=x.st==='ok'&&a===x.alts[0]?'ok':'chk';x.weak=false;x.sel=true;binDraw();return}
  const no=e.target.closest('[data-bnone]');if(no){const x=BIN.cells[+no.dataset.bnone];x.sel=false;binDraw();return}
  if(bq){const i=+bq.dataset.bq,v=prompt('Numéro imprimé en bas de la carte (case '+(i+1)+')','');if(v){const q=parse(v.trim()),r=q?find(q):[];
    if(r.length){const x=BIN.cells[i];const ranked=x.cs?await rankCands(x.cs,r):r.map(o=>({o,s:null}));x.alts=ranked.slice(0,4);x.o=ranked[0].o;x.sim=ranked[0].s;x.q=v.trim();const lone=ranked.length===1&&(ranked[0].s==null||ranked[0].s>=BIN_MIN);x.st=lone?'ok':'chk';x.weak=!lone&&ranked[0].s!=null&&ranked[0].s<BIN_MIN;x.sel=lone;if(!lone){binPick(i);return}}else toast('Numéro introuvable')}binDraw();return}
  if(c&&!e.target.closest('button')){const x=BIN.cells[+c.dataset.bc];BIN.cl=$('#binCl')?.value??BIN.cl;BIN.pg=+($('#binPg')?.value||BIN.pg);
    if(x.st==='chk'){binPick(x.i);return}
    if(x.st==='ok'){x.sel=!x.sel;binDraw()}return}
  const add=e.target.closest('[data-binadd]');if(!add)return;
  const cl=($('#binCl')?.value||'').trim(),pg=+($('#binPg')?.value||0)||null;ls.set('binCl',cl);if(pg)ls.set('binPg',pg+1);
  add.disabled=true;add.textContent='Ajout en cours…';let n=0;
  for(const x of BIN.cells.filter(c=>(c.st==='ok'||c.st==='chk')&&c.sel)){
    const v=await fetchCard(x.o.id).catch(()=>null);
    let it;if(v){const st=makeState(v.d);it=invFromState(st)}else it={id:x.o.id,lang:LANG,n:x.o.n,fr:'',sid:x.o.sid,sn:setOf(x.o.sid).n||'',no:x.o.no,pr:printed(x.o.no,x.o.sid).replace(/<[^>]+>/g,''),lab:'',img:imgObj(x.o).image,price:null,pt:Date.now(),paid:null,q:1};
    if(cl){it.cl=cl;if(pg){it.pg=pg;it.cs=x.i+1}}
    invAdd(it);n++;
  }
  toast(`${USER?'📚':'📦'} ${n} carte${n>1?'s':''} ajoutée${n>1?'s':''} ${USER?'à ta collection':'au stock'}${cl?` · ${cl}${pg?' p.'+pg:''}`:''}`);gClose();BIN=null;
});
essReady=true;setTimeout(()=>phRetry().catch(()=>{}),9000);setTimeout(vmPull,5000);if(ESS){if(tab==='recherche'&&!RES)idle();essNav()}
}
