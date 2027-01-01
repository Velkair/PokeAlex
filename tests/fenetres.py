# Rien ne se perd (et les dates Vinted restent justes à l'étranger) : deux fenêtres ouvertes, grosse sauvegarde en ligne, sauvegarde illisible, mémoire pleine
import os, sys, json, time, base64
from playwright.sync_api import sync_playwright
URL = os.environ.get('APP_URL', 'https://velkair.github.io/PokeAlex/'); H = '6e8c78ff3e5ac0809a4a3c987c13c54367c4fcbb88c9368328587df3f49f21a9'
px = os.environ.get('HTTPS_PROXY'); R = []; T0 = int(time.time() * 1000) - 90000000
def ok(n, c, i=''): R.append(('OK ' if c else 'KO ') + n + (' — ' + str(i)[:300] if i and not c else ''))
C = lambda id, n, **x: {'k': f'fr|{id}|', 'id': id, 'lang': 'fr', 'n': n, 'no': id[-3:], 'pr': id[-3:] + '/196', 'sid': 'swsh11', 'sn': 'Origine Perdue', 'lab': '', 'q': 1, 'paid': 1, 'price': 2, 'et': 'NM', 't': T0, 'u': T0, 'pt': int(time.time() * 1000), **x}
INV = [C('swsh11-049', 'Kyurem VMAX'), C('swsh11-050', 'Charmina'), C('swsh11-015', 'Carte A'), C('swsh11-016', 'Carte B')]
with sync_playwright() as p:
    b = p.chromium.launch(proxy={'server': px, 'bypass': 'localhost,127.0.0.1'} if px else None); E = []
    def ctx(extra=''):
        c = b.new_context(service_workers='block', viewport={'width': 1280, 'height': 800})
        c.add_init_script("if(!localStorage.getItem('seed')){localStorage.setItem('seed','1');localStorage.setItem('fullApp','true');localStorage.setItem('admH',JSON.stringify('" + H + "'));localStorage.setItem('inv'," + json.dumps(json.dumps(INV)) + ");" + extra + "}"); return c
    def page(c, sourd=False):
        g = c.new_page(); g.on('pageerror', lambda e: 'access control' in str(e) or E.append(str(e)[:200]))
        if sourd: g.add_init_script("window.addEventListener('storage',e=>e.stopImmediatePropagation(),true)") # fenêtre en veille : elle n'entend pas l'autre
        g.goto(URL + '?t=' + str(time.time())); g.wait_for_function('window.__vt', timeout=60000); g.evaluate("document.querySelector('#nav button[data-t=inv]').click()"); g.wait_for_selector('#iList tr[data-k]'); return g
    lit = lambda g: {i['k'].split('|')[1]: i for i in g.evaluate("JSON.parse(localStorage.getItem('inv'))")}
    def paye(g, id, v): f = g.locator(f'#iList tr[data-k="fr|{id}|"] [data-ie=paid]'); f.fill(v); f.press('Tab'); g.wait_for_timeout(200)
    for sourd in (False, True):
        nm = 'fenêtre en veille : ' if sourd else 'deux fenêtres : '
        c = ctx(); A = page(c, sourd); B = page(c)
        paye(B, 'swsh11-049', '7')
        B.locator('#iList tr[data-k="fr|swsh11-050|"] .cc').first.click(); B.click('#edDel'); B.click('#edDel.arm'); B.wait_for_timeout(300)
        ok(nm + 'carte retirée dans la 2e', 'swsh11-050' not in lit(B), list(lit(B)))
        if not sourd:
            A.wait_for_function("document.querySelector('#iList tr[data-k=\"fr|swsh11-049|\"] [data-ie=paid]').value.startsWith('7')", timeout=15000)
            ok(nm + 'la 1re se met à jour toute seule', A.locator('#iList tr[data-k="fr|swsh11-050|"]').count() == 0)
        paye(A, 'swsh11-015', '9'); L = lit(A)
        ok(nm + 'les deux changements sont gardés', L['swsh11-049']['paid'] == 7 and L['swsh11-015']['paid'] == 9, {k: i['paid'] for k, i in L.items()})
        ok(nm + 'la carte retirée ne revient pas', 'swsh11-050' not in L, list(L)); c.close()
    for tz in ('America/Cayenne', 'Indian/Reunion', 'Pacific/Noumea'):
        c = b.new_context(service_workers='block', timezone_id=tz); g = c.new_page(); g.goto(URL); g.wait_for_function('window.__vt', timeout=60000)
        v = g.evaluate("[__vt.parisT(2027,1,8,18,30),__vt.parisT(2027,7,8,0,5),__vt.parisT(2027,3,28,3,0),__vt.parisT(2027,10,31,12,0)].map(t=>new Date(t).toISOString().slice(0,16))")
        ok('heure de Paris depuis ' + tz, v == ['2027-01-08T17:30', '2027-07-07T22:05', '2027-03-28T01:00', '2027-10-31T11:00'], v); c.close()
    # sauvegarde en ligne de plus de 1 Mo : GitHub rend un contenu vide, il faut la lire à part
    SY = "localStorage.setItem('sync',JSON.stringify({repo:'x/y',token:'essai',on:true,last:0}));"
    for cas in ('grosse', 'illisible'):
        c = ctx(SY); PUT = []; LOIN = json.dumps({'inv': [C('swsh11-077', 'Carte de l’iPhone')], 'del': {}})
        def gh(r):
            q = r.request
            if q.method == 'PUT': PUT.append(json.loads(base64.b64decode(json.loads(q.post_data)['content']))); return r.fulfill(status=200, body='{}')
            if 'stock.json' not in q.url: return r.fulfill(status=404, body='{}')
            if 'raw' in (q.headers.get('accept') or ''): return r.fulfill(status=200, body=LOIN if cas == 'grosse' else LOIN[:80])
            return r.fulfill(status=200, body=json.dumps({'sha': 'a', 'size': 1500000, 'content': '', 'encoding': 'none'}))
        c.route('https://api.github.com/**', gh); g = page(c); g.wait_for_timeout(4500)
        if cas == 'grosse': ok('grosse sauvegarde : rien d’effacé en ligne', PUT and all(any(i['id'] == 'swsh11-077' for i in x['inv']) and len(x['inv']) == 5 for x in PUT), [len(x['inv']) for x in PUT]); ok('grosse sauvegarde : carte de l’autre appareil reçue', 'swsh11-077' in lit(g))
        else: ok('sauvegarde illisible : jamais remplacée', not PUT); ok('sauvegarde illisible : signalée', 'échec' in g.inner_text('#syncBadge'), g.inner_text('#syncBadge')); ok('stock de l’appareil intact', len(lit(g)) == 4)
        c.close()
    # mémoire de l'appareil pleine
    c = ctx(); g = page(c)
    g.evaluate("()=>{localStorage.setItem('phC','x'.repeat(2e6));let n=3e6;while(n>50){try{localStorage.setItem('zz'+n,'x'.repeat(n))}catch(e){n=Math.floor(n/2)}if(localStorage.getItem('zz'+n))n=Math.floor(n/2)}}")
    paye(g, 'swsh11-015', '1234,56'); ok('mémoire pleine : place refaite, modification gardée', lit(g)['swsh11-015']['paid'] == 1234.56 and g.evaluate("localStorage.getItem('phC')===null"), lit(g)['swsh11-015']['paid'])
    g.evaluate("()=>{const o=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='inv')throw new Error('plein');o.call(this,k,v)}}"); paye(g, 'swsh11-016', '3')
    ok('mémoire vraiment pleine : c’est dit', 'pleine' in g.inner_text('#toast'), g.inner_text('#toast')); c.close(); b.close()
print('\n'.join(R)); print('AUCUNE ERREUR JS' if not E else 'ERREURS ' + str(E))
sys.exit(1 if E or any(r.startswith('KO') for r in R) else 0)
