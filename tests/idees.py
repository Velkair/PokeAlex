# Échange, Analyse, Pokédex, Doublons (idées des autres applis) : calculs, stock mis à jour, annulation, affichage.
import os, time, json
from playwright.sync_api import sync_playwright
URL = os.environ.get('APP_URL', 'https://velkair.github.io/PokeAlex/')
px = os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy')
ADMIN_H = '6e8c78ff3e5ac0809a4a3c987c13c54367c4fcbb88c9368328587df3f49f21a9'; SHOTS = os.environ.get('SHOTS')
def it(id, n, sid, sn, no, pr, price, **k): return {'k': f'fr|{id}|{k.get("et","")}', 'id': id, 'lang': 'fr', 'n': n, 'sid': sid, 'sn': sn, 'no': no, 'pr': pr, 'lab': '', 'img': f'https://assets.tcgdex.net/fr/sv/{sid}/{no}', 'price': price, 'pt': 4e12, 't': 1, 'u': 1, 'q': 1, 'et': 'NM', **k}
INV = [it('sv03.5-006', 'Dracaufeu-ex', 'sv03.5', '151', '006', '006/165', 8, q=3, paid=5), it('sv03.5-003', 'Florizarre-ex', 'sv03.5', '151', '003', '003/165', 40, paid=30), it('sv03.5-151', 'Mew-ex', 'sv03.5', '151', '151', '151/165', 10, et='PL'), it('sv03.5-025', 'Pikachu', 'sv03.5', '151', '025', '025/165', .5, q=25)]
VH = {time.strftime('%Y-%m-%d', time.localtime(time.time() - 86400 * d)): 60 + (30 - d) for d in range(30, 0, -1)}
R = []
import atexit; atexit.register(lambda: print('\n'.join(R)))
def ok(n, c, i=''): R.append(('OK ' if c else 'KO ') + n + (' — ' + str(i)[:300] if i and not c else ''))
with sync_playwright() as p:
    b = getattr(p, os.environ.get('ENGINE', 'chromium')).launch(proxy={'server': px, 'bypass': 'localhost,127.0.0.1'} if px else None)
    for vp, nm in [((390, 844), 'iphone'), ((1440, 900), 'mac')]:
        c = b.new_context(viewport={'width': vp[0], 'height': vp[1]}, service_workers='block')
        c.add_init_script("if(!localStorage.getItem('admH')){localStorage.setItem('fullApp','true');localStorage.setItem('admH',JSON.stringify('%s'));localStorage.setItem('inv',%s);localStorage.setItem('valH',%s)}" % (ADMIN_H, json.dumps(json.dumps(INV)), json.dumps(json.dumps(VH))))
        pg = c.new_page(); pg.set_default_timeout(20000); E = []; pg.on('pageerror', lambda e: 'access control' in str(e) or E.append(str(e)[:300]))
        pg.goto(URL + '?t=' + str(time.time()), timeout=60000); pg.wait_for_function("!document.querySelector('#splash')||document.querySelector('#splash').classList.contains('out')", timeout=25000); pg.wait_for_timeout(500)
        sh = lambda n: SHOTS and pg.screenshot(path=f'{SHOTS}/id-{nm}-{n}.png')
        L = lambda: pg.evaluate("document.querySelector('#iList').innerText"); TOT = lambda: pg.evaluate("document.querySelector('#iTot').innerText")
        def go(m): pg.click('[data-imore]'); pg.click(f'[data-im={m}]'); pg.wait_for_timeout(300)
        q = lambda k: pg.evaluate("k=>{const i=__vt.inv.find(i=>i.id===k&&i.st!=='vendu');return i?i.q:0}", k)
        pg.click('[data-hgo=trade]'); pg.wait_for_timeout(300)
        # --- Échange : je donne Florizarre (40 €, payé 30) contre Dracaufeu-ex 199/165
        pg.click('[data-tradd=g]'); pg.fill('#trI', 'florizarre'); pg.wait_for_timeout(300); pg.locator('#trL [data-trk]').first.click()
        pg.click('[data-tradd=r]'); pg.fill('#trI', '199/165'); pg.click('[data-trk="sv03.5-199"]'); pg.wait_for_function("__vt.TR.r[0]&&!__vt.TR.r[0].load"); pg.wait_for_timeout(200)
        ok(nm + ' cote de la carte reçue', pg.evaluate("__vt.TR.r[0].p") and pg.evaluate("__vt.TR.r[0].p") > 40, pg.evaluate("__vt.TR.r[0]")); ok(nm + ' verdict positif', 'Bon pour toi' in L(), L()[:200])
        pg.click('[data-trp="r|0"]'); pg.fill('#trPv', '30'); pg.click('[data-trps]'); pg.wait_for_timeout(200); ok(nm + ' échange perdant + demande', 'Tu perds 10,00' in L() and 'Demande' in L(), L()[:200]); sh('trade')
        pg.fill('#trC', '10'); pg.press('#trC', 'Tab'); pg.wait_for_timeout(200); ok(nm + ' argent compté', 'équilibré' in L(), L()[:200])
        pg.select_option('#trPc', '80'); pg.wait_for_timeout(200); ok(nm + ' marge 80 %', abs(pg.evaluate("__vt.trSum().d") + 6) < .01, pg.evaluate("__vt.trSum()")); pg.select_option('#trPc', '100')
        pg.click('#trOk'); pg.wait_for_timeout(400); ok(nm + ' stock mis à jour', q('sv03.5-003') == 0 and q('sv03.5-199') == 1); ok(nm + ' coût reporté (30 − 10 = 20)', pg.evaluate("__vt.inv.find(i=>i.id==='sv03.5-199').paid") == 20, pg.evaluate("__vt.inv.find(i=>i.id==='sv03.5-199')"))
        ok(nm + ' pas compté comme une vente', pg.evaluate("__vt.inv.filter(i=>i.st==='vendu').length") == 0)
        pg.click('#trUndo'); pg.wait_for_timeout(300); ok(nm + ' annulation', q('sv03.5-003') == 1 and q('sv03.5-199') == 0 and pg.evaluate("__vt.inv.find(i=>i.id==='sv03.5-003').paid") == 30)
        # --- Analyse
        go('ana'); pg.wait_for_function("!document.querySelector('#anaM .spin')", timeout=20000); t = L(); sh('ana')
        ok(nm + ' analyse : courbe et répartition', pg.locator('.anaS').count() == 1 and all(x in t for x in ['À retenir', 'Par prix', 'Par état', '10 plus belles']), t[:500])
        M = pg.evaluate("(async()=>(await __vt.anaMoves()).map(x=>[x.i.id,x.e,x.r]))()"); ok(nm + ' hausses/baisses cohérentes', all((x[1] > 0) == (x[2] > 0) for x in M), M)
        for r_ in (90, 365): pg.click(f'[data-anar="{r_}"]'); pg.wait_for_timeout(150)
        # --- Doublons : 2 Dracaufeu et 24 Pikachu en trop
        go('dbl'); t = TOT(); sh('dbl'); ok(nm + ' doublons', '26' in t and pg.locator('.dbl').count() == 2, t); pg.click('[data-dblgo]'); pg.wait_for_timeout(300); ok(nm + ' doublons → VINTED', pg.locator('.vtP').count() == 1); pg.evaluate("document.querySelector('#gIn .close').click()"); pg.wait_for_timeout(200)
        # --- Pokédex
        go('dex'); pg.wait_for_selector('.dxC'); pg.wait_for_timeout(300); sh('dex'); ok(nm + ' pokédex', '4 / 1025' in TOT() and pg.locator('.dxC').count() == 151 and pg.locator('.dxC.own').count() == 4, TOT())
        ok(nm + ' noms', pg.evaluate("(async()=>{const D=await __vt.dxLoad();return JSON.stringify([D.of('Méga-Rayquaza\u2011ex','','fr'),D.of('Mewtwo','','fr'),D.of('Charizard ex','','en'),D.of('Nidoran ♂','','fr'),D.of('Pikachu et Zekrom-GX','','fr'),D.of('x','Dracaufeu ex','ja'),D.of('Mr. Mime','','en')])})()") == '[[384],[150],[6],[32],[25,644],[6],[122]]', pg.evaluate("(async()=>{const D=await __vt.dxLoad();return JSON.stringify([D.of('Méga-Rayquaza\u2011ex','','fr'),D.of('Nidoran ♂','','fr'),D.of('Mr. Mime','','en')])})()"))
        ok(nm + ' ligne Ajouter/Outils masquée', not pg.locator('#iAdd').is_visible()); pg.click('[data-dxp="6"]'); pg.wait_for_selector('.dxS .scd.own'); sh('dexs'); ok(nm + ' cartes du Pokémon', pg.locator('.dxS .scd').count() > 40 and 'Dracaufeu' in pg.locator('#gIn').inner_text()); pg.evaluate("document.querySelector('#gIn .close').click()"); pg.wait_for_timeout(200)
        pg.click('[data-dxf=miss]'); pg.wait_for_timeout(200); ok(nm + ' filtre manquants', pg.locator('.dxC').count() == 147); pg.fill('#iQ', 'lucario'); pg.wait_for_timeout(300); ok(nm + ' recherche Pokémon', pg.locator('.dxC').count() == 1); pg.fill('#iQ', '')
        pg.click('[data-im=stock]'); pg.wait_for_timeout(300); ok(nm + ' retour au stock intact', pg.locator('#iAdd').is_visible() and pg.locator('#iQ').is_visible())
        ok(nm + ' rien ne dépasse', pg.evaluate("document.documentElement.scrollWidth<=innerWidth+1")); ok(nm + ' AUCUNE ERREUR JS', not E, E); c.close()
    b.close()
print(f"{sum(r.startswith('OK') for r in R)}/{len(R)} tests OK")
raise SystemExit(0 if R and all(r.startswith('OK') for r in R) else 1)
