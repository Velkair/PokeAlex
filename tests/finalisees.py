# « Lot 2 articles » finalisé : le mail ne dit pas quel acheteur → la plus ancienne commande reçue de 2 articles, jamais une commande pas encore reçue.
import os, time
from playwright.sync_api import sync_playwright
URL = os.environ.get('APP_URL', 'https://velkair.github.io/PokeAlex/'); px = os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy')
H = '6e8c78ff3e5ac0809a4a3c987c13c54367c4fcbb88c9368328587df3f49f21a9'; R = []; E = []
def ok(n, c, i=''): R.append(('OK ' if c else 'KO ') + n + (' — ' + str(i)[:400] if not c else ''))
T = int(time.time() * 1000) - 86400000; U = 'https://script.google.com/macros/s/AKfycbTESTTESTTESTTESTTEST/exec'
def L(b, n, sh, rc): return [{'k': f'v|{b}{x}', 'id': f'swsh11-{b}{x}', 'sid': 'swsh11', 'lang': 'fr', 'n': b, 'no': str(x), 'pr': str(x), 'sn': 'OP', 'q': 1, 't': 1, 'u': 1, 'price': 1, 'pt': 4e12, 'et': 'NM', 'st': 'vendu', 'sp': 1, 'buyer': b, 'vm': 'm' + b, 'lotv': 'L' + b, 'vt': f'lot{n}articles|{n}', 'd': T - 5000000, 'sh': sh, 'sht': {'pack': 1, **({'recv': rc} if rc else {})}} for x in range(n)]
INV = L('ancien', 2, 'recv', T - 90000) + L('recent', 2, 'recv', T - 50000) + L('route', 2, 'sent', 0) + L('trois', 3, 'recv', T - 99000)
with sync_playwright() as p:
    b = p.chromium.launch(proxy={'server': px, 'bypass': 'localhost,127.0.0.1'} if px else None); c = b.new_context(service_workers='block'); c.add_init_script("localStorage.setItem('admH',JSON.stringify('" + H + "'))"); g = c.new_page(); g.on('pageerror', lambda e: 'access control' in str(e) or E.append(str(e)[:200])); EV = [[]]
    c.route(U, lambda r: r.fulfill(json={'v': 1, 'ev': EV[0]}, headers={'access-control-allow-origin': '*'}))
    go = lambda: (g.goto(URL + '?t=' + str(time.time())), g.wait_for_function('window.__vt', timeout=60000), g.wait_for_timeout(400))
    go(); g.evaluate("([i,u])=>{localStorage.setItem('inv',JSON.stringify(i));localStorage.setItem('vms',JSON.stringify({u,ut:1,t0:1,done:{},w:[]}))}", [INV, U]); go()
    S = lambda: (g.evaluate('__vt.vmPull()'), g.wait_for_timeout(500), g.evaluate("Object.fromEntries(__vt.inv.map(i=>[i.buyer,i.sh]))"))[2]; F = lambda n, d, q=2: {'id': f'f{n}', 'k': 'etat', 'd': d, 't': f'Lot {q} articles', 's': 'paid'}
    EV[0] = [F(1, T - 60000)]; s = S(); ok('la plus ancienne reçue passe en finalisée', s == {'ancien': 'paid', 'recent': 'recv', 'route': 'sent', 'trois': 'recv'}, s); s = S(); ok('mail relu : rien ne bouge', s['recent'] == 'recv', s)
    EV[0] += [F(2, T)]; s = S(); ok('la suivante', s['recent'] == 'paid' and s['route'] == 'sent', s); EV[0] += [F(3, T + 9000)]; s = S(); ok('pas encore reçue : jamais finalisée', s['route'] == 'sent' and s['trois'] == 'recv', s)
    b.close()
print('\n'.join(R)); print('AUCUNE ERREUR JS' if not E else 'ERREURS ' + str(E)); raise SystemExit(any(r.startswith('KO') for r in R) or bool(E))
