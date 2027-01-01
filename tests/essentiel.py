# Appli essentielle (celle d'Alex) : 5 onglets, prix d'achat demandé, lots achetés et vendus, bilan juste.
import os, time, json
from playwright.sync_api import sync_playwright
URL = os.environ.get('APP_URL', 'https://velkair.github.io/PokeAlex/')
px = os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy')
ADMIN_H = '6e8c78ff3e5ac0809a4a3c987c13c54367c4fcbb88c9368328587df3f49f21a9'
def it(id, n, no, pr, price, **k): return {'k': 'fr|' + id + '|', 'id': id, 'lang': 'fr', 'n': n, 'sid': 'sv03.5', 'sn': '151', 'no': no, 'pr': pr, 'lab': '', 'img': None, 'price': price, 'pt': 4e12, 't': 1, 'q': 1, 'et': 'NM', **k}
INV = [it('sv03.5-006', 'Dracaufeu-ex', '006', '006/165', 8, q=2), it('sv03.5-003', 'Florizarre-ex', '003', '003/165', 40, paid=30), it('sv03.5-151', 'Mew-ex', '151', '151/165', 12)]
R = []
import atexit; atexit.register(lambda: print('\n'.join(R)))
def ok(n, c, i=''): R.append(('OK ' if c else 'KO ') + n + (' — ' + str(i)[:300] if i and not c else ''))
with sync_playwright() as p:
    b = getattr(p, os.environ.get('ENGINE', 'chromium')).launch(proxy={'server': px, 'bypass': 'localhost,127.0.0.1'} if px else None)
    for vp, nm in [((375, 812), 'iphone'), ((1440, 900), 'mac')]:
        c = b.new_context(viewport={'width': vp[0], 'height': vp[1]}, service_workers='block')
        c.add_init_script("if(!localStorage.getItem('admH')){localStorage.setItem('grc',JSON.stringify({min:99999}));localStorage.setItem('admH',JSON.stringify('%s'));localStorage.setItem('inv',%s)}" % (ADMIN_H, json.dumps(json.dumps(INV))))
        pg = c.new_page(); pg.set_default_timeout(20000); E = []; pg.on('pageerror', lambda e: 'access control' in str(e) or E.append(str(e)[:300]))
        pg.goto(URL + '?t=' + str(time.time()), timeout=60000); pg.wait_for_function("!document.querySelector('#splash')||document.querySelector('#splash').classList.contains('out')", timeout=25000); pg.wait_for_timeout(500)
        inv = lambda: pg.evaluate("JSON.parse(localStorage.getItem('inv'))")
        def go(t): pg.click(f'#nav button[data-t={t}]'); pg.wait_for_timeout(300)
        ok(nm + ' 5 onglets', pg.locator('#nav>button:visible').count() == 5); ok(nm + ' accueil', pg.locator('.essHome').is_visible())
        # --- Lot acheté : 30 € pour les 3 cartes sans prix (2 × 8 € + 12 €)
        go('inv'); ok(nm + ' cartes sans prix signalées', '2 cartes' in pg.inner_text('.essBar[data-esslot]'), pg.inner_text('.essBar[data-esslot]')); pg.click('[data-esslot=buy]')
        for k in ('sv03.5-006', 'sv03.5-151'): pg.click(f'[data-elk="fr|{k}|"]')
        cote = lambda: {i['id']: i['price'] for i in inv()}; C0 = cote() # la cote peut se mettre à jour juste avant ou juste après : on compare à la vraie, pas à un ordre supposé
        pg.fill('#elP', '30'); pg.click('#elOk'); pg.wait_for_timeout(300); C1 = cote()
        P = {i['id']: i['paid'] for i in inv()}; ok(nm + ' achat réparti selon la cote', abs(P['sv03.5-006'] * 2 + P['sv03.5-151'] - 30) < .005 and any(abs(P['sv03.5-151'] / P['sv03.5-006'] - C['sv03.5-151'] / C['sv03.5-006']) < .01 for C in (C0, C1)) and P['sv03.5-003'] == 30, P)
        # --- Lot vendu 55,55 € : Florizarre + Mew
        go('ventes'); pg.click('[data-essm="vm:on"]'); pg.click('[data-esslot=sell]')
        for k in ('sv03.5-003', 'sv03.5-151'): pg.click(f'[data-elk="fr|{k}|"]')
        pg.fill('#elP', '55,55'); pg.click('#elOk'); pg.wait_for_timeout(300)
        L = [i for i in inv() if i.get('lotv')]; ok(nm + ' lot vendu au prix réel', len(L) == 2 and abs(sum(i['sp'] * i['q'] for i in L) - 55.55) < .005, L); ok(nm + ' un seul colis', 'Lot de 2 cartes' in pg.inner_text('#iList'))
        pg.click('[data-essship]'); pg.wait_for_timeout(200); ok(nm + ' expédié ensemble', all(i['sh'] == 'sent' for i in inv() if i.get('lotv')))
        go('bilan'); pg.wait_for_timeout(1200); ben = sum((i['sp'] - i['paid']) * i['q'] for i in L); ok(nm + ' bénéfice du bilan', f'{ben:.2f}'.replace('.', ',') in pg.inner_text('#bTot'), (ben, pg.inner_text('#bTot')))
        go('ventes'); pg.click('[data-essm="vm:done"]'); pg.click('[data-essv]'); pg.click('#esU'); pg.click('#esU'); pg.wait_for_timeout(300)
        ok(nm + ' annulation du lot', len(inv()) == 3 and all(i.get('st') != 'vendu' for i in inv()), inv())
        # --- Photos : ajout en série depuis Ventes, puis annonces dans l'ordre d'ajout des photos
        pg.click('[data-essm="vm:todo"]'); pg.wait_for_timeout(200); ok(nm + ' bouton « Ajouter mes photos »', '4 cartes sans photo' in pg.inner_text('.essPhG'), pg.inner_text('#iList')[:200])
        with pg.expect_file_chooser() as fc: pg.click('.essPhG')
        ok(nm + ' plusieurs photos à la fois', fc.value.is_multiple())
        W = ['fr|sv03.5-151|', 'fr|sv03.5-006|']
        pg.evaluate('''async W=>{const c=document.createElement('canvas');c.width=630;c.height=880;c.getContext('2d').fillRect(0,0,630,880);for(const k of W){await __vt.phSave(k,{c,W:630,H:880,m:30,hs:880},null,null);await new Promise(r=>setTimeout(r,5))}__vt.invList()}''', W)
        pg.wait_for_timeout(300); ok(nm + ' compteur mis à jour', '2 cartes sans photo' in pg.inner_text('.essPhG')); pg.click('[data-essvt]'); pg.wait_for_timeout(300)
        o = pg.evaluate("[...document.querySelectorAll('.vtL input')].map(x=>x.value)"); ok(nm + ' annonces dans l\'ordre des photos', o == W + ['fr|sv03.5-003|'], o); pg.click('#gIn .close'); pg.wait_for_timeout(200)
        # --- Toutes les fonctions : le réglage les fait revenir
        pg.evaluate("localStorage.setItem('fullApp','true')"); pg.reload(); pg.wait_for_function("!document.querySelector('#splash')||document.querySelector('#splash').classList.contains('out')", timeout=25000)
        ok(nm + ' appli complète', pg.locator('#nav button[data-t=marche]').is_visible() and not pg.locator('#nav button[data-t=ventes]').is_visible())
        ok(nm + ' rien ne dépasse', pg.evaluate("document.documentElement.scrollWidth<=innerWidth+1")); ok(nm + ' AUCUNE ERREUR JS', not E, E); c.close()
    b.close()
print(f"{sum(r.startswith('OK') for r in R)}/{len(R)} tests OK")
raise SystemExit(0 if R and all(r.startswith('OK') for r in R) else 1)
