# 💎 « Vaut le coup d'être gradée ? » : calcul à la photo du recto, seuils, alerte, liste, réglages, vraies ventes.
import os, json, time, base64, glob
from playwright.sync_api import sync_playwright
URL = os.environ.get('APP_URL', 'https://velkair.github.io/PokeAlex/')
px = os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy')
H = '6e8c78ff3e5ac0809a4a3c987c13c54367c4fcbb88c9368328587df3f49f21a9'; SH = os.environ.get('SHOTS'); R = []; E = []
def ok(n, c, i=''): R.append(('OK ' if c else 'KO ') + n + (' — ' + str(i)[:400] if not c else ''))
B = {'t': 1, 'u': 1, 'q': 1, 'img': None, 'pt': 4e12, 'et': 'NM', 'lab': '', 'st': 'vente', 'lang': 'fr', 'sn': 'Origine Perdue', 'ph': {'t': 1}}
I = lambda n, name, price, **x: {**B, 'k': f'fr|swsh11-0{n}|', 'id': f'swsh11-0{n}', 'sid': 'swsh11', 'n': name, 'no': f'0{n}', 'pr': f'0{n}/196', 'price': price, **x}
D = {'t': 1, 'g': 9.5, 'c': .85, 'm': 1, 'b': 0, 'w': []}
INV = [I(10, 'Six', 6, gd=D), I(11, 'Bas', 5, gd={**D}), I(12, 'Dix', 12, gd=D), I(13, 'Belle', 60, gd=D), I(14, 'Abimee', 60, gd={**D, 'g': 7}), I(15, 'EtatEX', 60, et='EX', gd=D), I(16, 'Vendue', 60, st='vendu', gd=D), I(17, 'Gradee', 60, gr={'co': 'PSA', 'n': '10', 'v': 90}, gd=D), I(18, 'SansPhoto', 60, ph=None), I(19, 'SansCote', None, gd=D)]
# recto dessiné : bordure jaune unie centrée ou non, coins nets ou blanchis
DRAW = """async([k,l,white])=>{const c=document.createElement('canvas');c.width=1290;c.height=1802;const x=c.getContext('2d'),m=45,W=1200,H=1676;x.fillStyle='#111';x.fillRect(0,0,c.width,c.height);
 x.fillStyle='#e8c61c';x.fillRect(m,m,W,H);x.fillStyle='#2a4f9c';x.fillRect(m+l,m+52,W-104,H-104);
 if(white){x.fillStyle='#fff';for(const [a,b] of [[m,m],[m+W-52,m],[m,m+H-52],[m+W-52,m+H-52]])x.fillRect(a,b,52,52)}
 await __vt.phSave(k,{c,W,H,m,hs:1500},null,null,null);const i=__vt.inv.find(z=>z.k===k);return {gd:i.gd,e:__vt.gdEval(i)}}"""
with sync_playwright() as p:
    b = p.chromium.launch(proxy={'server': px, 'bypass': 'localhost,127.0.0.1'} if px else None); c = b.new_context(service_workers='block', viewport={'width': 390, 'height': 844})
    c.add_init_script("localStorage.setItem('admH',JSON.stringify('" + H + "'))"); g = c.new_page(); g.on('pageerror', lambda e: 'access control' in str(e) or E.append(str(e)[:200]))
    c.route('**/api.tcgdex.net/**', lambda r: r.abort()); c.route('**/data/*', lambda r: r.fulfill(status=404, body=''))  # cotes figées : le test ne dépend pas du marché du jour
    go = lambda: (g.goto(URL + '?t=' + str(time.time())), g.wait_for_function('window.__vt', timeout=60000), g.wait_for_timeout(500))
    ev = lambda n: g.evaluate("n=>__vt.gdEval(__vt.inv.find(i=>i.n===n))", n)
    go(); g.evaluate("i=>{localStorage.setItem('inv',JSON.stringify(i));localStorage.setItem('grc',JSON.stringify({co:'Collect Aura',cost:15,x10:2.5,x9:1.2,x8:.8}))}", INV); go()
    s = ev('Six'); ok('6 € + 10 € : revente 20 € minimum', s['need'] == 20 and s['lv'] == 'non', s)
    ok('12 € : à vérifier (un 10 obligatoire)', ev('Dix')['lv'] == 'dix', ev('Dix')); ok('60 € en bel état : vaut le coup', ev('Belle')['lv'] == 'oui', ev('Belle'))
    ok('abîmée ou état EX : jamais conseillée', ev('Abimee')['lv'] == 'non' and ev('EtatEX')['lv'] == 'non', [ev('Abimee'), ev('EtatEX')])
    ok('vendue, déjà gradée, sans photo, sans cote : rien', not any(ev(n) for n in ('Vendue', 'Gradee', 'SansPhoto', 'SansCote')), [(n, ev(n)) for n in ('Vendue', 'Gradee', 'SansPhoto', 'SansCote')])
    # vraies ventes enregistrées : juste sous et juste au seuil
    cote = lambda n, v, co='Collect Aura', no='10': g.evaluate("([id,co,n,v])=>{const c=JSON.parse(localStorage.getItem('gcote')||'{}');c[[id,'fr',co,n].join('|')]={v,t:Date.now(),nb:4};localStorage.setItem('gcote',JSON.stringify(c))}", [f'swsh11-0{n}', co, no, v])
    cote(10, 19.99); go(); ok('19,99 € gradée : non', ev('Six')['lv'] == 'non', ev('Six')); cote(10, 20); go(); ok('20 € gradée avec un 10 : à vérifier', ev('Six')['lv'] == 'dix', ev('Six'))
    cote(10, 60); cote(10, 30, no='9'); go(); s = ev('Six'); ok('6 € brute, 60 € et 30 € gradée : vaut le coup', s['lv'] == 'oui' and s['src'] == 'cote', s)
    cote(11, 40, 'PSA'); go(); s = ev('Bas'); ok('vente PSA baissée de 40 %', abs(s['v10'] - 24) < .01 and s['src'] == 'psa', s)
    # alerte et liste
    g.click('#nav button[data-t=ventes]'); g.click('[data-essm="vm:todo"]'); g.wait_for_timeout(300); t = g.inner_text('[data-gd]'); ok('alerte dans « À faire »', '2 valent' in t and '2 à vérifier' in t, t); SH and g.screenshot(path=SH + '/gd0.png')
    g.click('[data-gd]'); g.wait_for_timeout(400); t = g.inner_text('#gIn'); ok('liste : bonnes cartes seulement', all(x in t for x in ('Belle', 'Six', 'Dix', 'Bas')) and not any(x in t for x in ('Abimee', 'EtatEX', 'Vendue', 'Gradee')), t); ok('rien ne déborde', g.evaluate("document.querySelector('#gIn').scrollWidth<=document.querySelector('#gIn').clientWidth+1"), g.evaluate("[...document.querySelectorAll('#gIn *')].filter(e=>e.getBoundingClientRect().right>391).map(e=>e.tagName+'.'+e.className).slice(0,6).join()")); SH and g.screenshot(path=SH + '/gd1.png')
    ok('ancien coût de 15 € remplacé par 10 €', g.input_value('.gdSet [data-grc=cost]') == '10')
    g.fill('.gdSet [data-grc=cost]', '100'); g.dispatch_event('.gdSet [data-grc=cost]', 'change'); g.wait_for_timeout(300); ok('coût changé : liste recalculée', 'Belle' not in g.inner_text('#gIn'), g.inner_text('#gIn')); g.fill('.gdSet [data-grc=cost]', '10'); g.dispatch_event('.gdSet [data-grc=cost]', 'change'); g.wait_for_timeout(300)
    g.click('[data-gdo="fr|swsh11-013|"]'); g.wait_for_timeout(300); t = g.inner_text('.gdB'); ok('détail : prix, minimum, estimation annoncée', '74' in t and 'estimés' in t and 'recto' in t, t); SH and g.screenshot(path=SH + '/gd2.png')
    g.click('[data-gdv]'); g.wait_for_timeout(500); ok('ventes gradées ouvertes sur Collect Aura 10', g.locator('[data-gco="Collect Aura"].on').count() == 1 and g.locator('[data-gn="10"].on').count() == 1); g.locator('#gIn .close').last.click()
    st = {'n': 0}; c.route('**/api.tcgdex.net/v2/en/cards/**', lambda r: (g.wait_for_timeout(700), r.fulfill(json={'name': 'Late', 'set': {'name': 'Late'}}, headers={'access-control-allow-origin': '*'})))
    g.click('[data-gd]'); g.click('[data-gdo="fr|swsh11-012|"]'); g.click('[data-gdv]'); g.locator('#gIn .close').last.click(); g.wait_for_timeout(1500); ok('réponse tardive : la fenêtre fermée ne se rouvre pas', g.locator('#gSheet').is_hidden())
    g.click('[data-gd]'); g.click('[data-gdo="fr|swsh11-013|"]'); g.click('[data-gdx]'); g.wait_for_timeout(200); g.click('#gIn [data-gd]'); g.wait_for_timeout(200); t = g.inner_text('#gIn'); ok('ignorée puis récupérable', 'Belle' not in t and '1 carte ignorée' in t, t); g.click('[data-gdback]'); g.wait_for_timeout(200); ok('remise dans la liste', 'Belle' in g.inner_text('#gIn'))
    # mesure sur la photo
    a = g.evaluate(DRAW, ['fr|swsh11-018|', 52, False]); ok('photo du recto : analysée tout de suite', a['gd'] and a['gd']['g'] >= 9 and a['e']['lv'] == 'oui', a)
    a = g.evaluate(DRAW, ['fr|swsh11-018|', 52, True]); ok('coins blanchis : pas conseillée', a['gd']['g'] < 8.5 and a['e']['lv'] == 'non', a)
    a = g.evaluate(DRAW, ['fr|swsh11-018|', 85, False]); ok('mal centrée : pas conseillée', a['e']['lv'] == 'non', a)
    # carte photographiée avant la fonction : rattrapée seule
    n = g.evaluate("async()=>{const i=__vt.inv.find(z=>z.n==='SansPhoto');delete i.gd;const n=await __vt.gdFill();return [n,!!i.gd]}"); ok('anciennes photos analysées', n == [1, True], n)
    # vraies ventes (clé présente) : bon numéro et bonne série seulement
    st = {'set': 'Lost Origin'}
    c.route('**/api.tcgdex.net/v2/en/cards/**', lambda r: r.fulfill(json={'name': 'Six', 'set': {'name': 'Lost Origin'}}, headers={'access-control-allow-origin': '*'}))
    c.route('**/www.pokemonpricetracker.com/**', lambda r: r.fulfill(status=200, headers={'access-control-allow-origin': '*', 'access-control-allow-headers': '*'}, json={'data': [{'name': 'Six', 'setName': st['set'], 'cardNumber': '018', 'ebay': {'salesByGrade': {'psa10': {'medianPrice': 300, 'count': 9}, 'psa9': {'medianPrice': 200, 'count': 2}}}}]}))
    LIVE = "async()=>{localStorage.setItem('pptKey','cle-de-test-0123456789');localStorage.removeItem('pptC');const i=__vt.inv.find(z=>z.n==='SansPhoto');i.gd={t:1,g:9.5,c:.85,m:1,b:0,w:[]};__vt.gdLive([i]);await new Promise(r=>setTimeout(r,1500));return i.gd.r||null}"
    r = g.evaluate(LIVE); ok('ventes PSA lues, moins de 3 ventes écartées', r and list(r) == ['10'] and r['10'] > 200, r); st['set'] = 'Autre Serie'; r = g.evaluate(LIVE); ok('autre série : prix refusé', r is None, r)
    b.close()
print('\n'.join(R)); print('AUCUNE ERREUR JS' if not E else 'ERREURS ' + str(E))
raise SystemExit(any(r.startswith('KO') for r in R) or bool(E))
