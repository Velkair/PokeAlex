# Tests des ventes gradées automatiques (PokémonPriceTracker) : réseau simulé, aucune vraie clé, aucun vrai appel.
import os, json, time
from playwright.sync_api import sync_playwright
URL = os.environ.get('APP_URL', 'https://velkair.github.io/PokeAlex/')
px = os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy')
ADMIN_H = '6e8c78ff3e5ac0809a4a3c987c13c54367c4fcbb88c9368328587df3f49f21a9'
FAKE = 'FAUSSE_CLE_DE_TEST_0123456789'
R = []
import atexit; atexit.register(lambda: print('\n'.join(R)))
def ok(n, c, i=''): R.append(('OK ' if c else 'KO ') + n + (' — ' + str(i)[:300] if i and not c else ''))

CARD = {'name': 'Charizard ex', 'cardNumber': '199/165', 'setName': 'SV: Scarlet & Violet 151', 'imageCdnUrl200': '',
        'ebay': {'salesByGrade': {'psa10': {'count': 12, 'medianPrice': 410, 'averagePrice': 420},
                                  'psa9': {'count': 20, 'medianPrice': 180},
                                  'cgc9_5': {'count': 2, 'medianPrice': 150},
                                  'bgs10': {'count': 0, 'medianPrice': 0}}}}
OTHER = dict(CARD, cardNumber='4/102', name='Charizard')
mode = {'v': 'ok'}; calls = []; leaks = []

def api(route):
    req = route.request; calls.append(req.url)
    auth = req.headers.get('authorization', '')
    if auth != 'Bearer ' + FAKE: return route.fulfill(status=401, body='{}', headers={'Access-Control-Allow-Origin': '*'})
    if mode['v'] == '401': return route.fulfill(status=401, body='{}', headers={'Access-Control-Allow-Origin': '*'})
    if mode['v'] == '429': return route.fulfill(status=429, body='{}', headers={'Access-Control-Allow-Origin': '*'})
    if '/sets' in req.url: body = {'data': [{'name': '151'}]}
    else: body = {'data': [OTHER if mode['v'] == 'other' else CARD], 'metadata': {'apiCallsConsumed': {'total': 2}}}
    route.fulfill(status=200, body=json.dumps(body), headers={'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Expose-Headers': 'X-RateLimit-Daily-Remaining', 'X-RateLimit-Daily-Remaining': '96'})

with sync_playwright() as p:
    b = getattr(p, os.environ.get('ENGINE', 'chromium')).launch(proxy={'server': px, 'bypass': 'localhost,127.0.0.1'} if px else None)
    c = b.new_context(viewport={'width': 430, 'height': 932}, service_workers='block')
    c.add_init_script("localStorage.setItem('fullApp','true');localStorage.setItem('admH',JSON.stringify('" + ADMIN_H + "'))")
    c.route(lambda u: 'pokemonpricetracker.com' in u, api)
    pg = c.new_page(); E = []; pg.on('pageerror', lambda e: 'access control' in str(e) or E.append(str(e)[:300]))
    def watch(req):
        if FAKE in req.url or (FAKE in (req.post_data or '')) or ('pokemonpricetracker.com' not in req.url and FAKE in json.dumps(req.headers)): leaks.append(req.url)
    pg.on('request', watch)
    pg.goto(URL + '?t=' + str(time.time()), timeout=60000)
    pg.wait_for_function("!document.querySelector('#splash')||document.querySelector('#splash').classList.contains('out')", timeout=25000)
    pg.wait_for_timeout(800)

    def search(q):
        pg.keyboard.press('Escape')
        for ch in q: pg.keyboard.press(ch)
        pg.keyboard.press('Enter')
        pg.wait_for_function("(()=>{const c=document.querySelector('#res .card .dec');return c&&!/Chargement/.test(c.textContent)})()", timeout=20000)
    def grade():
        pg.evaluate("document.querySelector('[data-gclose]')?.click()"); pg.wait_for_timeout(200)
        pg.locator('#res [data-grade]').first.click(); pg.wait_for_timeout(2500)
        return pg.evaluate("document.querySelector('#gIn').innerText")

    search('199/165'); t = grade()
    ok('sans clé : rien de changé', pg.locator('#pptOut').count() == 0 and len(calls) == 0, t[:200])

    # Réglages : coller la clé
    pg.evaluate("document.querySelector('[data-gclose]')?.click()")
    pg.evaluate("document.querySelector('#nav button[data-t=reglages]').click()"); pg.wait_for_timeout(400)
    if pg.locator('#setBack').is_visible(): pg.click('#setBack')
    pg.click('[data-sec="prix"]'); pg.wait_for_timeout(300)
    ok('case clé visible', pg.locator('#pptKey').is_visible())
    pg.fill('#pptKey', 'abc'); pg.click('#pptSave'); pg.wait_for_timeout(300)
    ok('clé trop courte refusée', pg.evaluate("localStorage.getItem('pptKey')") is None)
    pg.fill('#pptKey', FAKE); pg.click('#pptSave'); pg.wait_for_timeout(1200)
    ok('clé enregistrée sur l\'appareil', pg.evaluate("localStorage.getItem('pptKey')") == FAKE)
    ok('case vidée après enregistrement', pg.input_value('#pptKey') == '')
    st = pg.locator('#pptSt').inner_text(); ok('statut + crédits restants', 'enregistrée' in st and '96' in st, st)
    ok('clé absente de la synchro', FAKE not in pg.evaluate("JSON.stringify(Object.fromEntries(Object.entries(localStorage).filter(([k])=>k!=='pptKey')))"))

    # Fenêtre des gradées
    pg.evaluate("document.querySelector('#nav button[data-t=recherche]').click()"); pg.wait_for_timeout(300)
    search('199/165'); n0 = len(calls); t = grade()
    ok('ventes gradées affichées', 'PSA 10' in t and '369,00' in t and 'PSA 9' in t and '162,00' in t, t[:500])
    ok('alerte version anglaise pour une carte FR', 'version anglaise' in t, t[:500])
    ok('notes sans vente ignorées', 'BGS 10' not in t, t[:500])
    ok('demi-note lue (CGC 9,5)', 'CGC 9,5' in t, t[:500])
    ok('requête unitaire avec ventes eBay', any('includeEbay=true' in u and 'limit=1' in u for u in calls[n0:]), calls[n0:])
    pg.locator('[data-pptpick^="PSA|10|"]').click(); pg.wait_for_timeout(400)
    o = pg.locator('#gcOut').inner_text()
    ok('max calculé depuis PSA 10', '369,00' in o and 'Ton max' in o and 'PSA 10' in o, o)
    ok('bouton enregistrer la cote', pg.locator('#gcOut [data-gcsave="369"]').count() == 1, o)
    pg.locator('#gcOut [data-gcsave]').click(); pg.wait_for_timeout(300)
    ok('cote PSA 10 enregistrée', '369' in pg.evaluate("JSON.stringify(JSON.parse(localStorage.getItem('gcote')||'{}'))"))
    pg.locator('[data-pptpick^="CGC|9.5|"]').click(); pg.wait_for_timeout(300)
    ok('alerte moins de 3 ventes', 'Moins de 3 ventes' in pg.locator('#gcOut').inner_text())
    n1 = len(calls); grade()
    ok('cache 24 h : pas de nouvelle requête', len(calls) == n1, calls[n1:])

    # Mauvaise carte renvoyée → pas de prix affiché
    pg.evaluate("localStorage.setItem('pptC','{}')"); mode['v'] = 'other'; t = grade()
    ok('numéro différent : prix masqués', 'Numéro différent' in t and '369,00' not in t, t[:400])
    # Clé refusée / quota
    pg.evaluate("localStorage.setItem('pptC','{}')"); mode['v'] = '401'; t = grade()
    ok('clé refusée expliquée', 'Clé refusée' in t, t[:300])
    pg.evaluate("localStorage.setItem('pptC','{}')"); mode['v'] = '429'; t = grade()
    ok('quota épuisé expliqué', 'épuisés' in t, t[:300])

    # Retirer la clé
    pg.evaluate("document.querySelector('[data-gclose]')?.click()")
    pg.evaluate("document.querySelector('#nav button[data-t=reglages]').click()"); pg.wait_for_timeout(300)
    if pg.locator('#setBack').is_visible(): pg.click('#setBack')
    pg.click('[data-sec="prix"]'); pg.wait_for_timeout(200); pg.click('#pptDel'); pg.wait_for_timeout(300)
    ok('clé retirée', pg.evaluate("localStorage.getItem('pptKey')") is None)
    ok('la clé ne part nulle part ailleurs', not leaks, leaks)
    ok('AUCUNE ERREUR JS', not E, E)
    b.close()
print(f"{sum(r.startswith('OK') for r in R)}/{len(R)} tests OK")
raise SystemExit(0 if R and all(r.startswith('OK') for r in R) else 1)
