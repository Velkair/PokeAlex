# Mes photos de la galerie → stock : reconnaissance parmi les cartes du stock, coins, 2 images d'annonce, série VINTED.
# LAB=1 : mesure sur beaucoup de photos simulées (N photos, stock de G cartes). Sinon : test court pour la mise en ligne.
# grc min 99999 : l'alerte « à faire grader » dépend des prix du jour, elle a son propre test (gradation.py)
import os, json, time, base64, tempfile
from playwright.sync_api import sync_playwright
URL = os.environ.get('APP_URL', 'https://velkair.github.io/PokeAlex/')
px = os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy')
ADMIN_H = '6e8c78ff3e5ac0809a4a3c987c13c54367c4fcbb88c9368328587df3f49f21a9'
SYN = open(os.path.join(os.path.dirname(__file__), 'scanlab', 'synth.js')).read()
SHOTS = os.environ.get('SHOTS'); LAB = os.environ.get('LAB')
G, N, OUT = (int(os.environ.get('G', 300)), int(os.environ.get('N', 40)), 5) if LAB else (30, 3, 6)
R = []
import atexit; atexit.register(lambda: print('\n'.join(R)))
def ok(n, c, i=''): R.append(('OK ' if c else 'KO ') + n + (' — ' + str(i)[:400] if i and not c else ''))
PICK = r"""async ([G,N,OUT])=>{const S=window.__scanDbg;await S.loadDB();const r=LAB.rng(23),all=S.DB.cards.filter(c=>/^(sv0\d|swsh\d|sm\d|xy\d|bw\d)/.test(c[0])),ids=[],seen=new Set();
  while(ids.length<G+OUT){const c=all[Math.floor(r()*all.length)];if(!seen.has(c[0])){seen.add(c[0]);ids.push(c[0])}}
  const D=ids.map(id=>{const o=S.byId.get(id);return {...o,im:S.imgObj(o).image}});return D.map((o,n)=>({k:o.id+'|fr|',id:o.id,lang:'fr',n:o.n,sid:o.sid,sn:o.sid,no:o.no,pr:String(o.no),lab:'',img:o.im,price:5+n,pt:Date.now(),t:Date.now(),q:1,et:'EX',paid:2}))}"""
SHOOT = r"""async ([id,sd])=>{const S=window.__scanDbg,o=S.byId.get(id);for(const u of S.photos({...S.imgObj(o),lang:'fr'})){try{const im=await LAB.load(u);
  const ph=await LAB.photo(im,{seed:sd,W:1500,H:2000,scale:.5+(sd%5)*.08,q:.88,glare:sd%4===0?.5:0});return {j:ph.cv.toDataURL('image/jpeg',.9),c:ph.corners,bg:ph.bg}}catch(e){}}return null}"""
READY = "!document.querySelector('#splash')||document.querySelector('#splash').classList.contains('out')"
with sync_playwright() as p:
    b = getattr(p, os.environ.get('ENGINE', 'chromium')).launch(proxy={'server': px, 'bypass': 'localhost,127.0.0.1'} if px else None)
    c = b.new_context(viewport={'width': 430, 'height': 932}, service_workers='block')
    c.add_init_script("localStorage.setItem('fullApp','true');localStorage.setItem('grc',JSON.stringify({min:99999}));localStorage.setItem('admH',JSON.stringify('" + ADMIN_H + "'))")
    pg = c.new_page(); pg.set_default_timeout(60000); E = []; pg.on('pageerror', lambda e: 'access control' in str(e) or E.append(str(e)[:300]))
    pg.goto(URL + '?t=' + str(time.time()), timeout=90000); pg.wait_for_function(READY, timeout=30000); pg.add_script_tag(content=SYN)
    inv = pg.evaluate(PICK, [G, N, OUT]); stock, dehors = inv[:G], inv[G:]
    d = tempfile.mkdtemp(); files = []; truth = []
    for n, x in enumerate(stock[:N] + dehors):
        s = pg.evaluate(SHOOT, [x['id'], 700 + n])
        if not s: continue
        f = f'{d}/IMG_{n:04d}.jpg'; open(f, 'wb').write(base64.b64decode(s['j'].split(',')[1])); files.append(f); truth.append({'k': x['k'] if n < N else None, 'c': s['c'], 'bg': s['bg']})
    pg.evaluate("i=>localStorage.setItem('inv',JSON.stringify(i))", stock)
    pg.goto(URL + '?t=' + str(time.time()), timeout=90000); pg.wait_for_function(READY, timeout=30000)
    pg.evaluate("document.querySelector('#nav button[data-t=inv]').click()"); pg.wait_for_timeout(1000)
    ok('bouton « Ajouter mes photos »', pg.locator('#iPhGal').is_visible() and str(G) in pg.locator('#iPhGal').inner_text(), pg.locator('#iPhGal').inner_text())
    t0 = time.time()
    with pg.expect_file_chooser() as fc: pg.click('#iPhGal')
    ok('plusieurs photos à la fois', fc.value.is_multiple()); fc.value.set_files(files)
    pg.wait_for_function("window.__vt.PHI&&__vt.PHI.busy===false", timeout=600000); dt = time.time() - t0
    Q = pg.evaluate("__vt.PHI.q.map(q=>({key:q.key||null,sure:!!q.sure,f1:q.f1||0,conf:q.conf||0,k:q.k||null,st:q.st}))")
    good = bad_sure = found = cor = 0; W = []
    for q, t in zip(Q, truth):
        if t['k'] and q['key'] == t['k']: good += 1
        if q['sure'] and q['key'] != t['k']: bad_sure += 1
        if t['k'] and q['k']:
            e = max(((a[0] - b_[0]) ** 2 + (a[1] - b_[1]) ** 2) ** .5 for a, b_ in zip(q['k'], t['c'])); w = ((t['c'][1][0] - t['c'][0][0]) ** 2 + (t['c'][1][1] - t['c'][0][1]) ** 2) ** .5
            if e < w * .03: cor += 1
            elif q['conf'] >= .8: W.append((t['k'], t['bg'], round(e / w, 3), round(q['conf'], 2)))
        if t['k'] and q['key'] != t['k'] or q['sure'] and q['key'] != t['k']: W.append(('carte', t['k'], q['key'], q['sure'], round(q['f1'], 2), round(q['conf'], 2), t['bg']))
    nk = sum(1 for t in truth if t['k'])
    print(f"reconnues {good}/{nk} · fausses « sûres » {bad_sure} · coins justes {cor}/{nk} · sûres {sum(q['sure'] for q in Q)} · {dt/len(files):.1f} s/photo")
    for w in W: print('  ', w)
    ok('aucune mauvaise carte annoncée comme sûre', bad_sure == 0, W); ok('cartes reconnues', good >= (nk * .85 if LAB else 2), W)
    if SHOTS: pg.screenshot(path=f'{SHOTS}/gal-review.png')
    if not LAB:
        n = next(n for n, t in enumerate(truth) if t['k'] and not Q[n]['key']) if any(t['k'] and not q['key'] for q, t in zip(Q, truth)) else None
        if n is not None:  # contour non trouvé : coins placés à la main → la carte est cherchée à nouveau
            pg.evaluate("([n,k])=>{__vt.PHI.q[n].k=k;__vt.PHI.q[n].conf=.5}", [n, truth[n]['c']]); pg.click(f'[data-phcrop="{n}"]'); pg.wait_for_timeout(500); pg.click('#crop [data-cro]'); pg.wait_for_timeout(2500)
            ok('coins placés à la main : carte retrouvée', pg.evaluate("n=>__vt.PHI.q[n].key", n) == truth[n]['k'], pg.evaluate("n=>__vt.PHI.q[n].key", n))
        nb = pg.evaluate("__vt.PHI.q.filter(q=>q.key&&q.k&&q.sure).length"); tx = pg.locator('#phSave').inner_text()
        ok('doute = pas enregistré sans confirmation', (f'{nb} photo' in tx) and pg.locator('[data-phyes]').count() == pg.evaluate("__vt.PHI.q.filter(q=>q.key&&!q.sure).length"), tx)
        # carte absente du stock : retirée ; le reste enregistré
        for n in range(len(files) - 1, -1, -1):
            if not truth[n]['k']: pg.click(f'[data-phrm="{n}"]')
        for n, t in enumerate(truth):
            if t['k']: pg.select_option(f'[data-phsel="{n}"]', t['k'])
        pg.wait_for_timeout(200); pg.evaluate("__vt.PHI.q.forEach((q,n)=>{q.k=%s[n]})" % json.dumps([t['c'] for t in truth if t['k']])); pg.click('#phSave')
        pg.wait_for_function("document.querySelector('#gSheet').hidden", timeout=60000)
        ks = [t['k'] for t in truth if t['k']]
        ok('photos rattachées au stock', pg.evaluate("ks=>ks.every(k=>{const p=__vt.inv.find(i=>i.k===k).ph;return p&&p.o&&!p.b})", ks))
        # fiche : voir → 2 images (photo d'origine + 4 coins)
        pg.click('#iVinted'); pg.wait_for_timeout(300); ok('liste VINTED : photos prêtes', pg.locator('.vtL em.ok').count() == len(ks))
        pg.uncheck('#vtAll'); pg.check(f'.vtL input[value="{ks[0]}"]'); free = stock[N]['k']; pg.check(f'.vtL input[value="{free}"]'); pg.click('#vtGo')
        def card(k): pg.wait_for_function("k=>document.querySelector('.vtP')?.dataset.k===k", arg=k)
        first = pg.evaluate("__vt.ANNQ.keys[0]")
        for _ in range(2):
            k = pg.evaluate("__vt.ANNQ.keys[__vt.ANNQ.i]"); card(k)
            if k == ks[0]:
                pg.wait_for_selector('#vtPh .annT'); L = pg.locator('#vtPh .annT span').all_inner_texts(); ok('2 images : photo + coins', L == ['Photo', 'Coins'], L)
                if SHOTS:
                    pg.wait_for_timeout(500); pg.screenshot(path=f'{SHOTS}/gal-vt.png')
                    for n in range(2):
                        j = pg.evaluate("n=>new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result);f.readAsDataURL(__vt.ANN.files[n])})", n); open(f'{SHOTS}/gal-{n}.jpg', 'wb').write(base64.b64decode(j.split(',')[1]))
            else:
                with pg.expect_file_chooser() as fc: pg.click('#vtPh [data-phgal]')
                fc.value.set_files(files[1]); pg.wait_for_function("__vt.inv.find(i=>i.k===%s).ph||document.querySelector('#phSave:not(:disabled),[data-phcrop]')" % json.dumps(k), timeout=30000); pg.wait_for_timeout(500)
                if not pg.evaluate("k=>!!__vt.inv.find(i=>i.k===k).ph", k): pg.evaluate("__vt.PHI.q[0].k=%s" % json.dumps(truth[1]['c'])); pg.click('[data-phcrop]'); pg.click('#crop [data-cro]'); pg.wait_for_timeout(300); pg.click('#phSave')
                pg.wait_for_selector('#vtPh .annT'); ok('photo ajoutée pendant la série VINTED', pg.evaluate("__vt.ANNQ&&__vt.ANNQ.vt===1") and pg.locator('.vtP').count() == 1)
            pg.click('[data-annpub]'); pg.wait_for_timeout(400)
        pg.goto(URL + '?t=' + str(time.time())); pg.wait_for_function(READY, timeout=30000)
        ok('photos gardées après fermeture', pg.evaluate("async k=>{const r=await __vt.phGet(k);return !!(r&&r.o&&r.o.blob.size>1000&&r.f&&!r.b)}", ks[0]))
    ok('AUCUNE ERREUR JS', not E, E); b.close()
print(f"{sum(r.startswith('OK') for r in R)}/{len(R)} tests OK")
raise SystemExit(0 if R and all(r.startswith('OK') for r in R) else 1)
