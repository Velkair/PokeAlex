# Idées de lots : cartes conseillées, cases à cocher, prix, fichier exporté, lot gardé, vente reconnue par le mail Vinted.
import os, json, time, zipfile, io
from playwright.sync_api import sync_playwright
URL = os.environ.get('APP_URL', 'https://velkair.github.io/PokeAlex/')
px = os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy')
H = '6e8c78ff3e5ac0809a4a3c987c13c54367c4fcbb88c9368328587df3f49f21a9'; SH = os.environ.get('SHOTS'); R = []; E = []
def ok(n, c, i=''): R.append(('OK ' if c else 'KO ') + n + (' — ' + str(i)[:500] if not c else ''))
B = {'t': 1, 'u': 1, 'q': 1, 'img': None, 'price': 1, 'pt': 4e12, 'et': 'NM', 'lab': '', 'pub': {'v': 1}, 'st': 'vente', 'paid': .1}
I = lambda id, n, l='fr', **x: {**B, 'k': f"{l}|{id}|", 'id': id, 'lang': l, 'sid': id.rsplit('-', 1)[0], 'n': n, 'no': id.rsplit('-', 1)[1], 'pr': id.rsplit('-', 1)[1] + '/196', 'sn': 'Origine Perdue', 'vp': 1, **x}
ND = ['Goupix', 'Caninos', 'Ponyta', 'Magby', 'Tarsal', 'Kirlia', 'Gardevoir', 'Nosferapti', 'Abo', 'Arbok', 'Mimiqui', 'Zoroark', 'Etourmi']
INV = [I(f'swsh11-0{10 + n}', x) for n, x in enumerate(ND)] + [{**I('swsh11-010', 'Goupix'), 'k': 'fr|swsh11-010|#p2'}] + [I(f'{s}-0{n}', f'{a} V', 'ja') for s, n, a in (('S4a', 11, 'Nostenfer'), ('S4a', 12, 'Zacian'), ('S10a', 13, 'Gallame'), ('S8', 14, 'Crabominable'), ('S9', 15, 'Shaymin'), ('S7D', 16, 'Lougaroc'))]
INV += [I('base1-44', 'Bulbizarre'), I('swsh11-099', 'Chère', vp=9), I('swsh11-098', 'Collection', st='garde'), I('swsh11-097', 'Sans état', et=None)]
with sync_playwright() as p:
    b = p.chromium.launch(proxy={'server': px, 'bypass': 'localhost,127.0.0.1'} if px else None); c = b.new_context(service_workers='block', viewport={'width': 390, 'height': 844}, accept_downloads=True)
    c.add_init_script("localStorage.setItem('grc',JSON.stringify({min:99999}));localStorage.setItem('admH',JSON.stringify('" + H + "'))"); g = c.new_page(); g.on('pageerror', lambda e: 'access control' in str(e) or E.append(str(e)[:200]))
    go = lambda: (g.goto(URL + '?t=' + str(time.time())), g.wait_for_function('window.__vt', timeout=60000), g.wait_for_timeout(500))
    op = lambda: (g.click('#nav button[data-t=ventes]'), g.click('[data-essm="vm:on"]'), g.click('[data-lots]'), g.wait_for_timeout(300))
    go(); g.evaluate("i=>localStorage.setItem('inv',JSON.stringify(i))", INV); go()
    L = g.evaluate('__vt.liBuild2()'); A = [i for l in L for i in l['ids']]
    ok('japonaises et petites françaises, réparties en lots de 5 ou 6', len(L) == 3 and all(5 <= l['n'] <= 6 for l in L) and len(A) >= 18, L); ok('jamais deux fois la même carte dans un lot', all(len(set(l['ids'])) == l['n'] for l in L), L)
    ok('Set de Base, carte chère, collection et sans état laissées de côté', not {'base1-44', 'swsh11-099', 'swsh11-098', 'swsh11-097'} & set(A), A); ok('titres différents, courts, avec des noms', len({l['t'] for l in L}) == 3 and all(len(l['t']) <= 95 for l in L) and any('Nostenfer V' in l['t'] for l in L) and any('japonaises Épée et Bouclier' in l['t'] for l in L), [l['t'] for l in L])
    ok('prix du lot sous le total', all(l['p'] < l['sum'] for l in L), L)
    # grand stock varié : règles tenues sur tous les lots
    S = g.evaluate("""base=>{const old=__vt.inv.splice(0),P=[.5,1,1.5,2,2.5,3,3.01,5];let z=7;const r=()=>(z=z*16807%2147483647)/2147483647;for(let n=0;n<230;n++){const s=['swsh11','sv01','sv02','sm5','xy7'][n%5],no=String(1+Math.floor(r()*90));__vt.inv.push({...base,k:'t'+n,id:s+'-'+no,sid:s,sn:'Série '+s,n:'Carte '+n,no,pr:no,vp:P[Math.floor(r()*8)],q:r()<.1?2:1,fv:r()<.1?{n:4}:undefined,ph:r()<.75?{t:1}:undefined})}
      const out=__vt.liBuildRaw().map(g=>({p:g.p,L:g.L.map(i=>({id:i.id,v:i.vp,f:i.fv?.n||0,c:i.paid}))})),free=__vt.inv.filter(i=>i.vp<=3&&!i.fv).reduce((a,i)=>a+i.q,0);__vt.inv.splice(0);__vt.inv.push(...old);return {out,free}}""", I('swsh11-010', 'x')); O = S['out']; n = sum(len(l['L']) for l in O)
    ok('grand stock : 5 ou 6 cartes, 3 € au plus, favorites gardées seules', O and all(5 <= len(l['L']) <= 6 and all(x['v'] <= 3 and x['f'] < 3 for x in l['L']) for l in O), [len(l['L']) for l in O]); ok('aucune carte au-dessus de la moitié du prix du lot', all(max(x['v'] for x in l['L']) <= l['p'] / 2 for l in O)); ok('jamais sous le prix payé, jamais de doublon', all(l['p'] >= sum(x['c'] for x in l['L']) and len({x['id'] for x in l['L']}) == len(l['L']) for l in O)); ok('presque toutes les cartes utilisées', n >= S['free'] * .9, [n, S['free']]); print('lots', [(len(l['L']), l['p']) for l in O])
    # une photo par carte, sauf une
    g.evaluate("""async()=>{const mk=(t,h)=>{const c=document.createElement('canvas');c.width=600;c.height=800;const x=c.getContext('2d');x.fillStyle='hsl('+h+',70%,60%)';x.fillRect(0,0,600,800);x.fillStyle='#000';x.font='60px sans-serif';x.fillText(t,20,400);return c};let n=0;for(const i of __vt.inv.slice()){n++;if(i.n==='Goupix'&&/#p2/.test(i.k)||i.n==='Etourmi')continue;const cv=mk(i.n,n*37%360),bl=await new Promise(r=>cv.toBlob(r,'image/jpeg',.9));await __vt.phSave(i.k,{c:cv,W:600,H:800,m:0},null,null,{blob:bl,W:600,H:800,m:0})}localStorage.setItem('inv',JSON.stringify(__vt.inv))}""")
    go(); op(); ok('une case par lot', g.locator('[data-lick]').count() == 3); ok('rien de coché : bouton inactif', g.is_disabled('#liGo')); SH and g.screenshot(path=SH + '/li1.png')
    g.locator('[data-lick]').first.check(); g.locator('[data-lick]').nth(1).check(); T1 = g.locator('.liH span').first.inner_text(); n0 = g.locator('.liC').first.locator('[data-lix]').count()
    g.locator('[data-lipr]').first.fill('7,50'); g.locator('[data-lipr]').first.press('Tab'); ok('prix du lot modifiable', '7,50' in g.locator('[data-lipr]').first.input_value() and '2 lots' in g.inner_text('#liGo'), g.inner_text('#liGo'))
    ok('mise en page : titre lisible à côté de la case', g.evaluate("[...document.querySelectorAll('.liH')].every(h=>h.querySelector('input').offsetWidth<30&&h.querySelector('span').offsetWidth>200&&h.offsetHeight<130)") and g.evaluate("document.querySelector('#gIn').scrollWidth<=document.querySelector('#gIn').clientWidth+1"))
    op2 = g.locator('.liC').nth(1); op2.locator('[data-lix]').last.click(); g.wait_for_timeout(200); ok('carte enlevée du lot', g.locator('.liC').nth(1).locator('.off').count() == 1 and 'Lot ' + str(g.locator('.liC').nth(1).locator('[data-lix]').count() - 1) + ' ' in g.locator('.liH span').nth(1).inner_text(), g.locator('.liH span').nth(1).inner_text())
    SH and g.screenshot(path=SH + '/li2.png'); T2 = g.locator('.liH span').nth(1).inner_text(); g.click('#liGo'); g.wait_for_selector('[data-vpk]', timeout=60000)
    with g.expect_download() as d: g.click('[data-vpk]')
    Z = zipfile.ZipFile(d.value.path()); J = json.loads(Z.read('lots.json')); X = J['lots']; SH and open(SH + '/mosaique.jpg', 'wb').write(Z.read(X[0]['photos'][0]))
    ok('fichier : 2 lots, titres et prix', d.value.suggested_filename == 'PokeAlex-Lots-1.zip' and [x['titre'] for x in X] == [T1, T2] and X[0]['prix'] == 7.5 and '7,50' in X[0]['description'], [d.value.suggested_filename, X])
    from PIL import Image; fn = lambda f: (lambda m: [max(m.getpixel(q)) for q in ((8, 8), (m.width - 9, m.height - 9))])(Image.open(io.BytesIO(Z.read(f))).convert('RGB')); ok('photos sur fond noir', all(max(fn(x['photos'][1])) < 40 for x in X), [fn(x['photos'][1]) for x in X])
    ok('fichier : photo d\'ensemble + 1 par carte', all(len(x['photos']) == 1 + len(x['cartes']) - len(x['sansPhoto']) and all(f in Z.namelist() for f in x['photos']) for x in X), [(len(x['photos']), len(x['cartes']), x['sansPhoto']) for x in X]); ok('état Vinted et annonces à retirer', X[0]['etatVinted'] == 'Neuf sans étiquette' and all(y['enLigne'] for y in X[0]['cartes']))
    g.click('#gIn [data-gclose]'); op(); ok('lots gardés, plus reproposés', g.locator('[data-lovd]').count() == 2 and T1 in g.inner_text('#gIn') and not {i for x in X for i in [y['k'] for y in x['cartes']]} & set(sum([['fr|' + i + '|' for i in l['ids']] for l in g.evaluate('__vt.liBuild2()')], [])) - {'fr|swsh11-010|'}, g.evaluate('__vt.liBuild2()')); SH and g.screenshot(path=SH + '/li3.png'); g.click('#gIn [data-gclose]')
    # vente du lot reconnue par le mail
    U = 'https://script.google.com/macros/s/AKfycbTESTTESTTESTTESTTEST/exec'; D = int(time.time() * 1000) - 60000; EV = [[{'id': 'v1', 'k': 'vente', 'd': D, 'by': 'lea', 't': T1, 'p': 7}]]
    c.route(U, lambda r: r.fulfill(json={'v': 1, 'ev': EV[0]}, headers={'access-control-allow-origin': '*'})); g.evaluate("u=>localStorage.setItem('vms',JSON.stringify({u,ut:1,t0:1,done:{},w:[]}))", U); go(); g.evaluate('__vt.vmPull()'); g.wait_for_timeout(500)
    V = [i for i in g.evaluate('__vt.inv') if i['st'] == 'vendu']; ok('vente du lot : toutes les cartes sorties du stock, prix réparti', len(V) == n0 and abs(sum(i['sp'] for i in V) - 7) < .001 and {i['buyer'] for i in V} == {'lea'}, V); ok('lot marqué vendu', [l['st'] for l in g.evaluate('__vt.LOTS') if l['t'] == T1] == ['sold'])
    lm = time.localtime(D / 1000 + 60 + 7 * 86400); EV[0] += [{'id': 'v2', 'k': 'vente', 'd': D + 60000, 'by': 'tom', 't': 'Lot 2 articles', 'p': 12}, {'id': 'b2', 'k': 'bordereau', 'd': D + 70000, 'a': T2 + ' Chère Origine Perdue 099/196 - NM', 'lim': [lm.tm_year, lm.tm_mon, lm.tm_mday, lm.tm_hour, lm.tm_min]}]
    g.evaluate('__vt.vmPull()'); g.wait_for_timeout(500); W = [i for i in g.evaluate('__vt.inv') if i['st'] == 'vendu' and i['buyer'] == 'tom']; ok('lot + carte achetés ensemble', len(W) == len(X[1]['cartes']) + 1 and abs(sum(i['sp'] for i in W) - 12) < .01, [len(W), len(X[1]['cartes']), g.evaluate('__vt.VMS.w')])
    # carte déjà en ligne, sans photo et sans image officielle : ajoutée depuis le lot, puis affichée partout
    from PIL import Image, ImageDraw
    im = Image.new('RGB', (1500, 2000), (14, 15, 19)); dr = ImageDraw.Draw(im); dr.rectangle((150, 162, 1350, 1838), fill=(200, 90, 160)); [dr.ellipse((250 + n * 60, 300 + n * 130, 700 + n * 60, 600 + n * 130), fill=(30 * n, 220 - 20 * n, 90)) for n in range(8)]; buf = io.BytesIO(); im.save(buf, 'JPEG')
    g.evaluate("i=>{localStorage.setItem('inv',JSON.stringify(i));localStorage.removeItem('lots')}", [I('svp-194', 'Ampibidou-ex', q=2)] + [I(f'swsh11-0{20 + n}', x) for n, x in enumerate(ND[:4])]); go(); op()
    ok('lot : carte sans photo nommée', g.locator('#gIn [data-phgal="fr|svp-194|"]').count() == 1, g.inner_text('#gIn'))
    with g.expect_file_chooser() as f: g.click('#gIn [data-phgal="fr|svp-194|"]')
    f.value.set_files({'name': 'a.jpg', 'mimeType': 'image/jpeg', 'buffer': buf.getvalue()}); g.wait_for_function("__vt.inv.some(i=>i.id==='svp-194'&&i.ph)", timeout=90000); g.wait_for_selector('#gIn .liC img[data-own]', timeout=15000)
    Y = [i for i in g.evaluate('__vt.inv') if i['id'] == 'svp-194']; ok('photo sur la ligne en vente, quantité gardée', len(Y) == 1 and Y[0]['q'] == 2 and Y[0].get('pub'), Y); ok('retour aux lots, ma photo affichée', 'Idées de lots' in g.inner_text('#gIn') and g.locator('#gIn [data-phgal="fr|svp-194|"]').count() == 0)
    b.close()
print('\n'.join(R)); print('AUCUNE ERREUR JS' if not E else 'ERREURS ' + str(E))
raise SystemExit(any(r.startswith('KO') for r in R) or bool(E))
