# Page « À faire cette semaine » : colis, prix trop hauts, réserves, lots à corriger.
import os, json, time
from playwright.sync_api import sync_playwright
URL = os.environ.get('APP_URL', 'https://velkair.github.io/PokeAlex/')
px = os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy')
H = '6e8c78ff3e5ac0809a4a3c987c13c54367c4fcbb88c9368328587df3f49f21a9'; SH = os.environ.get('SHOTS'); R = []; E = []
def ok(n, c, i=''): R.append(('OK ' if c else 'KO ') + n + (' — ' + str(i)[:400] if not c else ''))
N = int(time.time() * 1000)
B = {'t': 1, 'u': 1, 'q': 1, 'img': None, 'pt': 4e12, 'et': 'NM', 'lab': '', 'pub': {'v': 1}, 'st': 'vente', 'paid': 0, 'lang': 'fr', 'sn': 'Origine Perdue'}
I = lambda id, n, price, vp, **x: {**B, 'k': f'fr|{id}|', 'id': id, 'sid': id.rsplit('-', 1)[0], 'n': n, 'no': id.rsplit('-', 1)[1], 'pr': id.rsplit('-', 1)[1] + '/196', 'price': price, 'vp': vp, **x}
INV = [I('swsh11-010', 'Mewtwo', 28, 30, fv={'n': 16}), I('swsh11-011', 'Entei', 8, 5, paid=4.5, fv={'n': 15}), I('swsh11-012', 'Dracaufeu', 90, 95, fv={'n': 20}), I('swsh11-013', 'Nostenfer', 3.8, 4, paid=4, fv={'n': 3}), I('swsh11-014', 'Elecsprint', 2, 9, paid=4.4), I('swsh11-015', 'Siderella', 1.8, 2, q=10), I('swsh11-016', 'Seule', 1.8, 2), I('swsh11-018', 'Recente', 2, 9, pub={'v': N}), I('swsh11-019', 'Premiere', 2, 9, lab='1re Édition'),
       {**I('swsh11-017', 'Vendue', 5, 5), 'st': 'vendu', 'sp': 5, 'sh': 'pack', 'd': N, 'buyer': 'lea', 'plat': 'Vinted', 'lim': N + 3 * 864e5}]
with sync_playwright() as p:
    b = p.chromium.launch(proxy={'server': px, 'bypass': 'localhost,127.0.0.1'} if px else None); c = b.new_context(service_workers='block', viewport={'width': 390, 'height': 844})
    c.add_init_script("localStorage.setItem('admH',JSON.stringify('" + H + "'))"); g = c.new_page(); g.on('pageerror', lambda e: 'access control' in str(e) or E.append(str(e)[:200]))
    go = lambda: (g.goto(URL + '?t=' + str(time.time())), g.wait_for_function('window.__vt', timeout=60000), g.wait_for_timeout(500))
    go(); g.evaluate("i=>{localStorage.setItem('inv',JSON.stringify(i));localStorage.setItem('lots',JSON.stringify([{id:'l1',t:'Lot A',p:3,ks:['fr|swsh11-015|'],u:1,st:'on'},{id:'l2',t:'Lot B',p:3,ks:['fr|swsh11-099|'],u:" + str(N) + ",st:'on'}]))}", INV); go()
    op = lambda: (g.click('#nav button[data-t=ventes]'), g.click('[data-essm="vm:todo"]'), g.wait_for_timeout(200))
    op(); t = g.inner_text('[data-wk]'); ok('bandeau : colis, prix, lot, sans offres', all(x in t for x in ('1 colis', '1 prix', '1 lot')) and 'offre' not in t, t); SH and g.screenshot(path=SH + '/wk0.png')
    g.click('[data-wk]'); g.wait_for_timeout(300); t = g.inner_text('#gIn'); SH and g.screenshot(path=SH + '/wk1.png')
    ok('colis avec acheteur et date', 'lea' in t and 'avant le' in t, t); ok('plus aucune offre aux favoris', 'favori' not in t.replace('sans favori', '') and 'Mewtwo' not in t, t)
    ok('réserve : 10 moins lot moins en ligne = 8', '8 exemplaires' in t and 'Seule' not in t, t); ok('prix choisi récemment ou 1re édition : pas de baisse proposée', 'Recente' not in t and 'Premiere' not in t); ok('lot à corriger', 'Lot B' in t and 'Lot A' not in t)
    ok('réserve : quantité et date d\'ajout affichées', 'quantité notée : 10' in t and 'Ajoutée le' in t, t)
    ok('rien ne déborde', g.evaluate("document.querySelector('#gIn').scrollWidth<=document.querySelector('#gIn').clientWidth+1"))
    g.locator('[data-wkc]').first.check(); g.click('#gIn [data-gclose]'); ok('case cochée : prix retiré du bandeau', 'prix' not in g.inner_text('[data-wk]'), g.inner_text('[data-wk]'))
    old = g.evaluate("localStorage.getItem('wk')"); g.evaluate("localStorage.setItem('wk',JSON.stringify({w:'2020-01-06',d:JSON.parse(localStorage.getItem('wk')).d}))"); go(); op(); ok('cases remises à zéro la semaine suivante', '1 prix' in g.inner_text('[data-wk]'), g.inner_text('[data-wk]')); g.evaluate("o=>localStorage.setItem('wk',o)", old); go(); op()
    g.click('[data-wk]'); ok('case gardée', g.locator('[data-wkc]').first.is_checked()); g.locator('[data-wkdown]').scroll_into_view_if_needed(); SH and g.screenshot(path=SH + '/wk2.png'); g.click('[data-wkdown]'); g.wait_for_timeout(200)
    g.locator('[data-rson]').scroll_into_view_if_needed(); SH and g.screenshot(path=SH + '/wk3.png'); g.click('[data-rsed]'); g.wait_for_timeout(300); ok('corriger : fiche de la carte ouverte', g.locator('#invSheet').is_visible() and 'Siderella' in g.inner_text('#invEd')); g.click('#edClose'); g.click('[data-wk]'); g.click('[data-rson]'); g.wait_for_timeout(200); ok('déjà en ligne : plus en réserve', 'Siderella' not in g.inner_text('#gIn'))
    v = [i for i in g.evaluate('__vt.inv') if i['n'] == 'Elecsprint'][0]['vp']; ok('prix baissé, pas sous le prix d\'achat', v == 4.5, v)
    b.close()
print('\n'.join(R)); print('AUCUNE ERREUR JS' if not E else 'ERREURS ' + str(E))
raise SystemExit(any(r.startswith('KO') for r in R) or bool(E))
