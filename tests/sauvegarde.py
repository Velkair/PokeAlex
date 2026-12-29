# Sauvegarde réimportée : les gradées et les exemplaires séparés gardent leur ligne, les doublons déjà présents disparaissent.
import os, json, time
from playwright.sync_api import sync_playwright
URL = os.environ.get('APP_URL', 'https://velkair.github.io/PokeAlex/')
px = os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy')
H = '6e8c78ff3e5ac0809a4a3c987c13c54367c4fcbb88c9368328587df3f49f21a9'
R = []
def ok(n, c, i=''): R.append(('OK ' if c else 'KO ') + n + (' — ' + str(i)[:300] if not c else ''))
B = {'t': 1, 'u': 1, 'q': 1, 'lang': 'fr', 'sid': 'svp', 'sn': '', 'pr': '', 'img': None, 'price': 1, 'pt': 4e12, 'et': 'NM'}
G = lambda k, c, **x: {**B, 'k': k, 'id': 'svp-176', 'n': 'Noctali-ex', 'no': '176', 'lab': 'PSA 9', 'gr': {'co': 'PSA', 'n': '9', 'cert': c}, **x}
INV = [G('fr|svp-176|PSA 9#a', '111'), G('fr|svp-176|PSA 9', '111'), G('fr|svp-176|PSA 9#b', '222'), G('fr|svp-176|PSA 9#c', ''), G('fr|svp-176|PSA 9#d', ''),
       {**B, 'k': 'fr|svp-175|', 'id': 'svp-175', 'n': 'Mentali-ex', 'no': '175', 'lab': ''}, {**B, 'k': 'fr|svp-175|#p1', 'id': 'svp-175', 'n': 'Mentali-ex', 'no': '175', 'lab': ''}]
with sync_playwright() as p:
    b = p.chromium.launch(proxy={'server': px, 'bypass': 'localhost,127.0.0.1'} if px else None); c = b.new_context(service_workers='block')
    c.add_init_script("localStorage.setItem('admH',JSON.stringify('" + H + "'))")
    g = c.new_page(); E = []; g.on('pageerror', lambda e: 'access control' in str(e) or E.append(str(e)[:200]))
    go = lambda: (g.goto(URL + '?t=' + str(time.time())), g.wait_for_function("window.__vt", timeout=60000), g.wait_for_timeout(500))
    go(); g.evaluate("i=>localStorage.setItem('inv',JSON.stringify(i))", INV); go()
    K = lambda: sorted(g.evaluate("__vt.inv.map(i=>i.k)"))
    want = sorted(i['k'] for i in INV if i['k'] != 'fr|svp-176|PSA 9')
    ok('même certificat = une seule ligne, sans certificat = rien de supprimé', K() == want, K())
    g.evaluate("i=>__vt.invImport(new File([JSON.stringify({inv:i})],'s.json'))", [i for i in INV if i['k'] in want]); g.wait_for_timeout(300)
    ok('réimporter la sauvegarde ne crée aucun double', K() == want, K())
    # une carte déjà en ligne ne réclame plus de photo, nulle part
    g.evaluate("()=>{const L=JSON.parse(localStorage.getItem('inv'));L.find(i=>i.k==='fr|svp-175|').pub={v:Date.now()};localStorage.setItem('inv',JSON.stringify(L))}"); go()
    g.click('#nav button[data-t=ventes]'); g.click('[data-essm="vm:todo"]'); g.wait_for_timeout(300)
    ok('seules les cartes pas en ligne sont comptées', '1 carte sans photo' in g.inner_text('.essPhG'), g.inner_text('.essPhG'))
    g.click('[data-essm="vm:on"]'); g.wait_for_timeout(200); ok('la carte en ligne ne demande rien', g.locator('#iList .phMiss').count() == 0 and 'sans photo' not in g.inner_text('#iList'), g.inner_text('#iList'))
    g.click('[data-k="fr|svp-175|"] [data-edit]'); g.wait_for_timeout(400); ok('fiche en ligne sans demande de photo', g.locator('#invEd').is_visible() and g.locator('#invEd .edPh').count() == 0)
    b.close()
print('\n'.join(R)); print('AUCUNE ERREUR JS' if not E else 'ERREURS ' + str(E))
raise SystemExit(any(r.startswith('KO') for r in R) or bool(E))
