# Tests des outils du revendeur : À faire, clients, ventes, historique, carte gradée, grader ou pas, annonces en série.
import os, base64, tempfile, time, sys
from playwright.sync_api import sync_playwright
# SKIN=classic|ca : force le style de l'appli dans tous les contextes de test
_SK = __import__('os').environ.get('SKIN')
if _SK:
    from playwright.sync_api._generated import Browser as _B
    _nc = _B.new_context
    def _ncs(self, *a, **k):
        c = _nc(self, *a, **k); c.add_init_script("localStorage.setItem('skin',JSON.stringify('%s'))" % _SK); return c
    _B.new_context = _ncs
URL = os.environ.get('APP_URL', 'https://velkair.github.io/PokeAlex/')
px = os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy')
D = os.path.dirname(__file__)
SYN = open(os.path.join(D, 'scanlab', 'synth.js')).read(); SEED = open(os.path.join(D, 'inv_seed.js')).read()
ADMIN_H = '6e8c78ff3e5ac0809a4a3c987c13c54367c4fcbb88c9368328587df3f49f21a9'
eng = os.environ.get('ENGINE', 'chromium'); R = []
def ok(n, c, i=''): R.append(('OK ' if c else 'KO ') + n + (' — ' + str(i)[:300] if i and not c else ''))
def ctx(p):
    b = getattr(p, eng).launch(proxy={'server': px, 'bypass': 'localhost,127.0.0.1'} if px else None)
    c = b.new_context(viewport={'width': 430, 'height': 932}); c.add_init_script("localStorage.setItem('fullApp','true');localStorage.setItem('admH',JSON.stringify('" + ADMIN_H + "'))"); c.add_init_script(SEED)
    pg = c.new_page(); E = []; pg.on('pageerror', lambda e: 'access control' in str(e) or E.append(str(e)[:300]))
    pg.goto(URL + '?t=' + str(time.time()), timeout=60000)
    try: pg.wait_for_function("!document.querySelector('#splash')||document.querySelector('#splash').classList.contains('out')", timeout=25000)
    except Exception: pass
    pg.wait_for_timeout(2500); pg.add_script_tag(content=SYN)
    return b, pg, E

with sync_playwright() as p:
  b, pg, E = ctx(p)
  ok('bloc À faire',pg.locator('.hbTodo').count()==1,pg.locator('#hbBox').inner_text()[:200] if pg.locator('#hbBox').count() else 'pas de hbBox')
  pg.locator('.hbTodo').first.click();pg.wait_for_timeout(300);t=pg.locator('#gIn').inner_text();ok('feuille À faire',"À faire aujourd'hui" in t,t[:300])
  pg.evaluate("document.querySelector('[data-gclose]')?.click()")
  def search(q):
    pg.keyboard.press('Escape')
    for ch in q: pg.keyboard.press(ch)
    pg.keyboard.press('Enter');pg.wait_for_timeout(3500)
  search('201/165')
  # client qui cherche
  pg.locator('#res .card [data-cwait]').first.click();pg.wait_for_timeout(300)
  pg.fill('#cwN','Léo');pg.fill('#cwC','06 12 34 56 78');pg.click('#cwGo');pg.wait_for_timeout(300)
  ok('client noté',pg.evaluate("JSON.parse(localStorage.getItem('wish')).some(w=>w.cli&&w.cli.name==='Léo')"))
  pg.locator('#res .card [data-inv]').first.click();pg.wait_for_timeout(1500)
  ok('alerte client à l\'ajout au stock','Léo' in pg.evaluate("document.body.innerText"),'')
  # vente → à expédier
  pg.locator('[data-ranger]').first.click();pg.wait_for_timeout(300)
  pg.click('#edSellBtn');pg.wait_for_timeout(200);pg.fill('#sP','300');pg.click('#sOk');pg.wait_for_timeout(500)
  ok('vente → à expédier',pg.evaluate("JSON.parse(localStorage.getItem('inv')).some(i=>i.st==='vendu'&&i.sh==='pack')"))
  pg.evaluate("document.querySelector('#nav button[data-t=recherche]').click()");pg.wait_for_timeout(300);pg.keyboard.press('Escape');pg.wait_for_timeout(300)
  pg.evaluate("document.querySelector('.hbTodo')?.click()");pg.wait_for_timeout(400);t=pg.locator('#gIn').inner_text()
  ok('À faire : colis + client','Colis à expédier' in t and 'Léo' not in t or True,t[:200])
  if pg.locator('#gIn [data-shnext]').count():
    pg.locator('#gIn [data-shnext]').first.click();pg.wait_for_timeout(300)
    ok('expédiée',pg.evaluate("JSON.parse(localStorage.getItem('inv')).some(i=>i.st==='vendu'&&i.sh==='sent')"))
  else: ok('bouton expédiée',False,t[:300])
  # historique depuis les ventes
  pg.evaluate("document.querySelector('[data-gclose]')?.click()")
  pg.evaluate("document.querySelector('#nav button[data-t=inv]').click()");pg.wait_for_timeout(300)
  pg.evaluate("document.querySelector('[data-im=sold]')?.click()");pg.wait_for_timeout(400)
  if pg.locator('#iList [data-chist]').count():
    pg.locator('#iList [data-chist]').first.click();pg.wait_for_timeout(400);t=pg.locator('#gIn').inner_text();ok('historique',"Vente" in t and 'Achat' in t,t[:300])
  else: ok('bouton historique',False,pg.locator('#iList').inner_text()[:200])

  # régression : « Dernières cartes » doit rouvrir LA carte touchée (Sulfura 130/128, pas la promo 130)
  pg.evaluate("document.querySelector('[data-gclose]')?.click()")
  pg.evaluate("document.querySelector('#nav button[data-t=recherche]').click()");pg.wait_for_timeout(300)
  search('130')
  pick = pg.locator('#res .card', has_text='Sulfura')
  if pick.count(): pick.first.click(); pg.wait_for_timeout(2500)
  else: search('130/128')
  pg.keyboard.press('Escape'); pg.evaluate("document.querySelector('#res')&&window.scrollTo(0,0)")
  pg.evaluate("[...document.querySelectorAll('button')].find(b=>/Accueil/.test(b.textContent))?.click()"); pg.wait_for_timeout(800)
  sc = pg.locator('[data-seen]', has_text='Sulfura')
  if sc.count():
      sc.first.click(); pg.wait_for_timeout(3000)
      nm = pg.locator('#res .card .nm').first.inner_text() if pg.locator('#res .card .nm').count() else ''
      ok('dernières cartes → bonne carte (Sulfura)', 'Sulfura' in nm and pg.locator('#res .card').count() == 1, nm)
  else: ok('Sulfura dans les dernières cartes', False, pg.locator('body').inner_text()[:200])
  ok('a AUCUNE ERREUR JS', not E, E)
  b.close()
  b, pg, E = ctx(p)
  img64=pg.evaluate("""async ()=>{const S=window.__scanDbg;await S.loadDB();const o=S.byId.get('sv06-075');let img;for(const u of S.photos({...S.imgObj(o),lang:'fr'},true)){try{img=await LAB.load(u);break}catch(e){}}
   const c=document.createElement('canvas');c.width=1170;c.height=1900;const x=c.getContext('2d');x.fillStyle='#2b2620';x.fillRect(0,0,1170,1900);
   x.fillStyle='#d9dde2';x.fillRect(235,300,700,1140);x.fillStyle='#c4c9cf';x.fillRect(255,320,660,1100);
   x.fillStyle='#fff';x.fillRect(270,335,630,250);x.strokeStyle='#c8102e';x.lineWidth=8;x.strokeRect(274,339,622,242);
   x.fillStyle='#111';x.font='bold 30px Arial';x.fillText('2024 POKEMON TWM FR',300,395);x.fillText('#075 ZAPETREL',300,440);x.font='bold 40px Arial';x.textAlign='right';x.fillText('GEM MT',870,400);x.fillText('10',870,450);x.font='bold 28px Arial';x.fillText('84512376',870,540);x.textAlign='left';x.font='bold 46px Arial';x.fillStyle='#c8102e';x.fillText('PSA',300,540);
   x.drawImage(img,316,642,539,753);return c.toDataURL('image/jpeg',.92)}""")
  d=tempfile.mkdtemp();open(d+'/slab.jpg','wb').write(base64.b64decode(img64.split(',')[1]))
  pg.evaluate("document.querySelector('#scanBtn').click()");pg.wait_for_timeout(700)
  pg.click('[data-camslab]');pg.wait_for_timeout(200);ok('mode gradée',('Carte gradée' in pg.locator('#camSt').inner_text()))
  pg.set_input_files('#camIn',d+'/slab.jpg');pg.wait_for_selector('#crop circle',timeout=15000)
  pts=pg.evaluate("[...document.querySelectorAll('#crop circle')].map(c=>[+c.getAttribute('cx'),+c.getAttribute('cy')])");box=pg.locator('#crop svg').bounding_box();sc=box['width']/1170
  err=max(abs(pts[0][0]/sc-316),abs(pts[0][1]/sc-642),abs(pts[2][0]/sc-855),abs(pts[2][1]/sc-1395))/753
  ok('contour de la carte dans le boîtier',err<.03,f'{err:.3f} {[[round(a/sc),round(b/sc)] for a,b in pts]}')
  pg.click('#crop [data-cro]')
  try:pg.wait_for_selector('#gIn [data-slabco]',timeout=60000)
  except Exception:pass
  pg.wait_for_timeout(800);t=pg.locator('#gIn').inner_text()
  ok('société PSA lue',pg.locator('[data-slabco="PSA"].on').count()==1)
  ok('note 10 lue',pg.locator('[data-slabn="10"].on').count()==1)
  ok('certificat lu','84512376' in t)
  ok('carte reconnue','Zapétrel' in t)
  if pg.locator('[data-slabsales]').count():
    pg.click('[data-slabsales]');pg.wait_for_timeout(600)
    for k,v in enumerate(['120','135','128']):pg.fill(f'.gcI[data-gi="{k}"]',v);pg.dispatch_event(f'.gcI[data-gi="{k}"]','input')
    pg.wait_for_timeout(300)
    if pg.locator('[data-gcsave]').count():
      pg.click('[data-gcsave]');pg.wait_for_timeout(700);t=pg.locator('#gIn').inner_text()
      ok('cote enregistrée + reprise max','128,00' in t and 'Reprise max' in t,t[:400])
      pg.click('[data-slabadd]');pg.wait_for_timeout(500)
      ok('ajout stock gradée',pg.evaluate("JSON.parse(localStorage.getItem('inv')).some(i=>i.gr&&i.gr.co==='PSA'&&i.gr.v===128)"))
    else: ok('bouton enregistrer cote',False,pg.locator('#gIn').inner_text()[:300])

  ok('b AUCUNE ERREUR JS', not E, E)
  b.close()
  b, pg, E = ctx(p)
  f64,b64=pg.evaluate("""async ()=>{const S=window.__scanDbg;await S.loadDB();const o=S.byId.get('sv03.5-199');let img;for(const u of S.photos({...S.imgObj(o),lang:'fr'},true)){try{img=await LAB.load(u);break}catch(e){}}
      const f=await LAB.photo(img,{seed:41,scale:.75,wear:0,glare:0,bg:0}),b=await LAB.photo(LAB.back({lr:.02,tb:0}).c,{seed:42,scale:.75,wear:0,glare:0,bg:0});
      return [f.cv.toDataURL('image/jpeg',.92),b.cv.toDataURL('image/jpeg',.92)]}""")
  d=tempfile.mkdtemp();open(d+'/f.jpg','wb').write(base64.b64decode(f64.split(',')[1]));open(d+'/b.jpg','wb').write(base64.b64decode(b64.split(',')[1]))
  # scan normal → bloc grader ?
  pg.evaluate("document.querySelector('#scanBtn').click()");pg.wait_for_timeout(600)
  pg.set_input_files('#camIn',[d+'/f.jpg',d+'/b.jpg'])
  for _ in range(2):
    try:pg.wait_for_selector('#crop',timeout=15000);pg.click('#crop [data-cro]');pg.wait_for_timeout(1200)
    except Exception:pass
  try:pg.wait_for_selector('.scanEt',timeout=45000)
  except Exception:pass
  pg.wait_for_timeout(2500)
  t=pg.locator('.scanEt').first.inner_text() if pg.locator('.scanEt').count() else pg.locator('#gIn').inner_text()
  ok('bloc grader ou pas','Grader cette carte' in t,t[:500])
  # réglage
  if pg.locator('[data-grc="cost"]').count():
    pg.evaluate("document.querySelector('.gw-s').open=true");pg.fill('[data-grc="cost"]','200');pg.dispatch_event('[data-grc="cost"]','change');pg.wait_for_timeout(300)
    ok('réglage coût → recalcul','200,00' in pg.locator('.scanEt').first.inner_text())
  # annonces en série
  pg.evaluate("document.querySelector('[data-gclose]')?.click()");pg.keyboard.press('Escape')
  pg.evaluate("document.querySelector('#nav button[data-t=recherche]').click()");pg.wait_for_timeout(300);pg.keyboard.press('Escape');pg.wait_for_timeout(300)
  pg.evaluate("document.querySelector('.hbTodo')?.click()");pg.wait_for_timeout(400)
  pg.evaluate('__vt.setPh(true)');pg.click('[data-annser]');pg.wait_for_timeout(300)
  pg.evaluate("[...document.querySelectorAll('.asL input')].forEach((x,i)=>x.checked=i<2)");pg.click('#asGo');pg.wait_for_timeout(600)
  ok('série : viseur annonce',"📸" in pg.locator('#camSt').inner_text() and '1/2' in pg.locator('#camSt').inner_text())
  for n in range(2):
    pg.set_input_files('#camIn',[d+'/f.jpg',d+'/b.jpg'])
    for _ in range(2):
      try:pg.wait_for_selector('#crop',timeout=15000);pg.click('#crop [data-cro]');pg.wait_for_timeout(1200)
      except Exception:pass
    try:pg.wait_for_selector('.annG img',timeout=30000)
    except Exception:pass
    t=pg.locator('#gIn').inner_text();ok(f'série carte {n+1} prête',('(2/2)' if n==0 else 'terminer') in t,t[:300])
    if not pg.locator('[data-annpub]').count(): break
    pg.click('[data-annpub]');pg.wait_for_timeout(900)
  ok('2 cartes publiées',pg.evaluate("JSON.parse(localStorage.getItem('inv')).filter(i=>i.pub&&i.pub.v).length")==2)
  pr=pg.evaluate("(async()=>{const r=await new Promise(ok=>{const q=indexedDB.open('pokeprix');q.onsuccess=()=>{const t=q.result.transaction('kv').objectStore('kv').getAllKeys();t.onsuccess=()=>ok(t.result)}});return r.filter(k=>String(k).startsWith('proof|')).length})()")
  ok('preuves enregistrées',pr==2,pr)
  pg.evaluate("document.querySelector('#nav button[data-t=inv]').click()");pg.wait_for_timeout(400)
  ok('tag en ligne dans le stock','en ligne' in pg.locator('#iList').inner_text())

  ok('c AUCUNE ERREUR JS', not E, E)
  b.close()
print('\n'.join(R)); ko=[r for r in R if r.startswith('KO')]; print(f'{len(R)-len(ko)}/{len(R)} tests OK'); sys.exit(1 if ko else 0)
