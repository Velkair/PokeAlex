# Pile photographiée : une photo = un exemplaire = une ligne avec son numéro dans la pile (doubles dispersés, photos choisies dans le désordre).
import os, json, time, base64, tempfile
from playwright.sync_api import sync_playwright
URL = os.environ.get('APP_URL', 'https://velkair.github.io/PokeAlex/')
px = os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy')
ADMIN_H = '6e8c78ff3e5ac0809a4a3c987c13c54367c4fcbb88c9368328587df3f49f21a9'
SYN = open(os.path.join(os.path.dirname(__file__), 'scanlab', 'synth.js')).read()
SHOTS = os.environ.get('SHOTS'); R = []
import atexit; atexit.register(lambda: print('\n'.join(R)))
def ok(n, c, i=''): R.append(('OK ' if c else 'KO ') + n + (' — ' + str(i)[:500] if i and not c else ''))
SHOOT = r"""async ([id,sd])=>{const S=window.__scanDbg,o=S.byId.get(id);for(const u of S.photos({...S.imgObj(o),lang:'fr'})){try{const im=await LAB.load(u);
  const ph=await LAB.photo(im,{seed:sd,W:1500,H:2000,scale:.5+(sd%5)*.08,q:.88,glare:sd%4===0?.5:0});return {j:ph.cv.toDataURL('image/jpeg',.9),c:ph.corners,bg:ph.bg}}catch(e){}}return null}"""
READY = "!document.querySelector('#splash')||document.querySelector('#splash').classList.contains('out')"
IDS = ['swsh11-161', 'swsh11-194', 'sm12-99']
def dated(j, n):  # date de prise de vue dans la photo
    t = b'2026:12:29 09:%02d:00' % n; return j[:2] + b'\xff\xfe' + (len(t) + 2).to_bytes(2, 'big') + t + j[2:]
with sync_playwright() as p:
    b = getattr(p, os.environ.get('ENGINE', 'chromium')).launch(proxy={'server': px, 'bypass': 'localhost,127.0.0.1'} if px else None)
    c = b.new_context(viewport={'width': 390, 'height': 844}, service_workers='block')
    c.add_init_script("localStorage.setItem('grc',JSON.stringify({min:99999}));localStorage.setItem('admH',JSON.stringify('" + ADMIN_H + "'))")
    pg = c.new_page(); pg.set_default_timeout(30000); E = []; pg.on('pageerror', lambda e: 'access control' in str(e) or E.append(str(e)[:300]))
    pg.goto(URL + '?t=' + str(time.time()), timeout=90000); pg.wait_for_function(READY, timeout=30000); pg.add_script_tag(content=SYN)
    stock = pg.evaluate("""async ids=>{const S=window.__scanDbg;await S.loadDB();return ids.map((id,n)=>{const o=S.byId.get(id);return {k:id+'|fr|',id,lang:'fr',n:o.n,sid:o.sid,sn:o.sid,no:o.no,pr:String(o.no),lab:'',img:S.imgObj(o).image,price:5+n,pt:4e12,t:1000+n,q:n?1:3,et:'EX',paid:2}})}""", IDS)
    A, B, C = IDS; pile = [A, B, A, C, A]; d = tempfile.mkdtemp(); files = []
    for n, i in enumerate(pile):
        s = pg.evaluate(SHOOT, [i, 701 + n]); f = f'{d}/p{n}.jpg'; open(f, 'wb').write(dated(base64.b64decode(s['j'].split(',')[1]), n)); files.append((f, s['c']))
    pg.evaluate("i=>localStorage.setItem('inv',JSON.stringify(i))", stock); pg.goto(URL + '?t=' + str(time.time()), timeout=90000); pg.wait_for_function(READY, timeout=30000)
    def imp(L, sel=None):  # choisit les photos, force cartes et coins justes (la reconnaissance est testée dans galerie.py)
        pg.click('#nav button[data-t=ventes]'); pg.wait_for_timeout(300)
        with pg.expect_file_chooser() as fc: pg.click('.essPhG')
        fc.value.set_files([files[n][0] for n in L]); pg.wait_for_function("window.__vt.PHI&&__vt.PHI.busy===false", timeout=120000)
        S = pg.evaluate("__vt.PHI.q.map(q=>q.sel)"); return [L[x] for x in S]
    inv = lambda: pg.evaluate("__vt.inv.map(i=>({k:i.k,id:i.id,q:i.q,pos:i.pos||0,ph:!!i.ph,paid:i.paid,st:i.st||''}))")
    place = lambda: [next((i['id'] for i in inv() if i['pos'] == n), None) for n in range(1, 6)]
    def fix(o):
        Q = pg.evaluate("__vt.PHI.q.map(q=>q.key||'')"); W = [(x, pile[n], Q[x]) for x, n in enumerate(o) if not Q[x].startswith(pile[n])]
        pg.evaluate("k=>__vt.PHI.q.forEach((q,n)=>{q.k=k[n];q.conf=.95;q.sure=true;})", [files[n][1] for n in o]); return W
    try:
        pg.click('#nav button[data-t=ventes]'); pg.wait_for_timeout(300); ok('5 exemplaires à photographier', '5 cartes sans photo' in pg.inner_text('.essPhG'), pg.inner_text('.essPhG'))
        o = imp([3, 0, 4, 2, 1]); ok('photos remises dans l\'ordre de prise de vue', o == [0, 1, 2, 3, 4], o); W = fix(o); ok('5 photos reconnues', not W, W)
        ok('numéros affichés', pg.locator('.phL .posN').all_inner_texts() == [f'n° {n}' for n in range(1, 6)]); ok('3 exemplaires : pas d\'alerte', pg.locator('[data-phplus]').count() == 0)
        if SHOTS: pg.screenshot(path=f'{SHOTS}/dbl-review.png')
        pg.click('[data-phord=sel]'); ok('ordre choisi à la main possible', pg.evaluate("__vt.PHI.q.map(q=>q.sel)") == [0, 1, 2, 3, 4]); pg.click('[data-phord=date]')
        pg.click('#phSave'); pg.wait_for_function("document.querySelector('#gSheet').hidden", timeout=60000); I = inv()
        ok('chaque double a sa ligne et sa place', place() == pile and len(I) == 5 and all(i['q'] == 1 and i['ph'] and i['paid'] == 2 for i in I) and len({i['k'] for i in I}) == 5, I)
        pg.click('[data-essvt]'); pg.wait_for_timeout(300); T = pg.evaluate('__vt.vtTodo().map(i=>i.pos)'); ok('annonces dans l\'ordre des photos', T == list(range(1, 6)) and pg.locator('.vtL .posN').count() == 0, T)
        if SHOTS: pg.screenshot(path=f'{SHOTS}/dbl-vt.png')
        pg.click('#vtGo'); pg.click('[data-annpub]'); pg.wait_for_timeout(300); pg.click('[data-annpub]'); pg.wait_for_timeout(300); ok('plus de numéro de pile sur la carte', pg.locator('.posT,.vtH .posN').count() == 0)
        if SHOTS: pg.wait_for_timeout(1500); pg.screenshot(path=f'{SHOTS}/dbl-card.png')
        ok('une seule des 3 publiée', pg.evaluate("a=>__vt.inv.filter(i=>i.id===a&&i.pub&&i.pub.v).length", A) == 1); pg.click('#gIn .close'); pg.wait_for_timeout(200)
        pg.click('#nav button[data-t=inv]'); pg.wait_for_timeout(300); ok('pas de numéro de pile dans le stock', pg.locator('.essR .posN').count() == 0)
        if SHOTS: pg.screenshot(path=f'{SHOTS}/dbl-stock.png')
        # dossier pour Claude : 1 fichier avec annonces + photos (la carte sans état est signalée)
        import zipfile
        pg.click('#nav button[data-t=ventes]'); pg.wait_for_timeout(200); pg.click('[data-essvt]'); pg.wait_for_timeout(200); pg.click('#vtPack'); pg.wait_for_selector('[data-vpk]')
        with pg.expect_download() as dl: pg.click('[data-vpk]')
        z = zipfile.ZipFile(dl.value.path()); J = json.loads(z.read('annonces.json'))['annonces']; ok('dossier pour Claude lisible', z.testzip() is None and [a['pos'] for a in J] == [3, 4, 5] and all(len(a['photos']) == 2 and a['etatVinted'] == 'Très bon état' and a['prix'] > 0 and all(5000 < len(z.read(f)) < 1.8e6 for f in a['photos']) for a in J), J)
        if SHOTS: pg.screenshot(path=f'{SHOTS}/dbl-pack.png')
        pg.click('#gIn .close'); pg.wait_for_timeout(200)
        # nouvelle pile, autre ordre : tout est renuméroté, aucune ligne en plus
        o = imp([4, 3, 2, 1, 0]); fix(o); pg.click('[data-phpile=new]'); pg.click('[data-phord=sel]'); pg.click('#phSave'); pg.wait_for_function("document.querySelector('#gSheet').hidden", timeout=60000)
        ok('nouvelle pile renumérotée', place() == pile[::-1] and len(inv()) == 5, inv())
        # une photo de plus que le stock : rien n'est écrasé ; « +1 en stock » crée l'exemplaire
        o = imp([1, 1]); fix(o); ok('photo de trop signalée', pg.locator('[data-phplus]').count() == 1); pg.evaluate("document.querySelector('[data-phplus]').click()"); pg.click('#phSave'); pg.wait_for_function("document.querySelector('#gSheet').hidden", timeout=60000)
        ok('exemplaire ajouté, à la suite', sorted(i['pos'] for i in inv() if i['id'] == B) == [6, 7], inv())
        pg.reload(); pg.wait_for_function(READY, timeout=30000); ok('tout est gardé après fermeture', len([i for i in inv() if i['pos'] and i['ph']]) == 6, inv()); ok('rien ne dépasse', pg.evaluate("document.documentElement.scrollWidth<=innerWidth+1"))
    except Exception as e: ok('test terminé', False, repr(e))
    ok('AUCUNE ERREUR JS', not E, E); b.close()
print(f"{sum(r.startswith('OK') for r in R)}/{len(R)} tests OK")
raise SystemExit(0 if R and all(r.startswith('OK') for r in R) else 1)
