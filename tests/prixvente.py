# Prix de vente modifiable d'un toucher sur téléphone : liste du stock et onglet Ventes.
import os, json, time
from playwright.sync_api import sync_playwright
URL = os.environ.get('APP_URL', 'https://velkair.github.io/PokeAlex/')
px = os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy')
H = '6e8c78ff3e5ac0809a4a3c987c13c54367c4fcbb88c9368328587df3f49f21a9'; R = []; E = []
def ok(n, c, i=''): R.append(('OK ' if c else 'KO ') + n + (' — ' + str(i)[:300] if not c else ''))
B = {'t': 1, 'u': 1, 'q': 1, 'img': None, 'pt': 4e12, 'et': 'NM', 'lab': '', 'st': 'vente', 'paid': 1, 'lang': 'fr', 'sn': 'Origine Perdue', 'sid': 'swsh11', 'price': 4}
I = lambda n, nm, **x: {**B, 'k': f'fr|swsh11-{n}|', 'id': f'swsh11-{n}', 'n': nm, 'no': n, 'pr': n + '/196', **x}
INV = [I('010', 'Mewtwo', vp=30, pub={'v': 1}), I('011', 'Entei'), I('012', 'Garde', vp=9, st='garde'), I('013', 'Gradee', vp=50, price=None, gr={'co': 'PSA', 'n': '10'})]
with sync_playwright() as p:
    b = p.chromium.launch(proxy={'server': px, 'bypass': 'localhost,127.0.0.1'} if px else None); c = b.new_context(service_workers='block', viewport={'width': 375, 'height': 667}, has_touch=True, is_mobile=True)
    c.add_init_script("localStorage.setItem('admH',JSON.stringify('" + H + "'))"); g = c.new_page(); g.on('pageerror', lambda e: 'access control' in str(e) or E.append(str(e)[:200]))
    go = lambda: (g.goto(URL + '?t=' + str(time.time())), g.wait_for_function('window.__vt', timeout=60000), g.wait_for_timeout(500))
    go(); g.evaluate("i=>localStorage.setItem('inv',JSON.stringify(i))", INV); go()
    V = lambda n: [i for i in g.evaluate('__vt.inv') if i['n'] == n][0].get('vp'); S = lambda n: g.locator('#iList .it', has_text=n).locator('[data-vpe]')
    g.click('#nav button[data-t=inv]'); g.wait_for_timeout(300)
    ok('prix de vente et cote dans la liste', '30,00' in S('Mewtwo').inner_text() and 'cote 4,00' in S('Mewtwo').inner_text(), S('Mewtwo').inner_text())
    ok('prix automatique signalé', 'auto' in S('Entei').inner_text(), S('Entei').inner_text()); ok('carte gardée : pas de bouton', S('Garde').count() == 0)
    z = S('Mewtwo').bounding_box(); ok('bouton assez grand au doigt', z['height'] >= 44 and z['width'] >= 44, z); ok('rien ne déborde', g.evaluate('document.documentElement.scrollWidth<=innerWidth+1'))
    S('Mewtwo').tap(); ok('fenêtre du prix, champ prêt à taper', g.evaluate("document.activeElement.id") == 'vpI' and g.input_value('#vpI').startswith('30'), (g.evaluate('document.activeElement.outerHTML.slice(0,80)'), g.input_value('#vpI'))); ok('la fiche ne s\'ouvre pas', not g.is_visible('#invSheet'))
    g.fill('#vpI', '0,5'); ok('vente à perte signalée', 'Tu perds 0,50' in g.inner_text('#vpN'), g.inner_text('#vpN')); g.fill('#vpI', ''); g.tap('#vpOk'); ok('champ vide : rien ne change', V('Mewtwo') == 30)
    g.fill('#vpI', '12,5'); g.tap('#vpOk'); g.wait_for_timeout(200); ok('prix enregistré', V('Mewtwo') == 12.5, V('Mewtwo')); ok('liste à jour', '12,50' in S('Mewtwo').inner_text())
    S('Mewtwo').tap(); g.tap('#vpAuto'); g.wait_for_timeout(200); ok('retour au prix automatique', V('Mewtwo') is None and 'auto' in S('Mewtwo').inner_text(), V('Mewtwo'))
    S('Gradee').tap(); g.fill('#vpI', '60'); g.press('#vpI', 'Enter'); g.wait_for_timeout(200); ok('gradée, avec Entrée', V('Gradee') == 60, V('Gradee'))
    g.click('#nav button[data-t=ventes]'); g.click('[data-essm="vm:on"]'); S('Mewtwo').tap(); g.fill('#vpI', '7'); g.tap('#vpOk'); g.wait_for_timeout(200); ok('depuis Ventes', V('Mewtwo') == 7 and '7,00' in g.inner_text('#iList'))
    go(); ok('prix gardé après rechargement', V('Mewtwo') == 7, V('Mewtwo')); b.close()
print('\n'.join(R)); print('AUCUNE ERREUR JS' if not E else 'ERREURS ' + str(E))
raise SystemExit(any(r.startswith('KO') for r in R) or bool(E))
