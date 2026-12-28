# Catégorie « Gradées » : ajout par numéro ou nom, note, annonce prête, correction sur place, série VINTED, passage d'une carte du stock.
import os, time
from playwright.sync_api import sync_playwright
URL = os.environ.get('APP_URL', 'https://velkair.github.io/PokeAlex/')
px = os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy')
ADMIN_H = '6e8c78ff3e5ac0809a4a3c987c13c54367c4fcbb88c9368328587df3f49f21a9'
SEED = open(os.path.join(os.path.dirname(__file__), 'inv_seed.js')).read(); SHOTS = os.environ.get('SHOTS')
R = []
import atexit; atexit.register(lambda: print('\n'.join(R)))
def ok(n, c, i=''): R.append(('OK ' if c else 'KO ') + n + (' — ' + str(i)[:300] if i and not c else ''))
CLIP = "window.__clip='';try{Object.defineProperty(navigator,'clipboard',{value:{writeText:t=>{window.__clip=String(t);return Promise.resolve()},readText:()=>Promise.resolve(window.__clip)},configurable:true})}catch(e){}"
with sync_playwright() as p:
    b = getattr(p, os.environ.get('ENGINE', 'chromium')).launch(proxy={'server': px, 'bypass': 'localhost,127.0.0.1'} if px else None)
    for vp, nm in [((390, 844), 'iphone'), ((1440, 900), 'mac')]:
        c = b.new_context(viewport={'width': vp[0], 'height': vp[1]}, service_workers='block')
        c.add_init_script("localStorage.setItem('fullApp','true');localStorage.setItem('admH',JSON.stringify('" + ADMIN_H + "'))"); c.add_init_script(SEED); c.add_init_script(CLIP)
        pg = c.new_page(); pg.set_default_timeout(20000); E = []; pg.on('pageerror', lambda e: 'access control' in str(e) or E.append(str(e)[:300]))
        pg.goto(URL + '?t=' + str(time.time()), timeout=60000)
        pg.wait_for_function("!document.querySelector('#splash')||document.querySelector('#splash').classList.contains('out')", timeout=25000)
        pg.evaluate("document.querySelector('#nav button[data-t=inv]').click()"); pg.wait_for_timeout(800)
        sh = lambda n: SHOTS and pg.screenshot(path=f'{SHOTS}/gr-{nm}-{n}.png')
        gin = lambda: pg.evaluate("document.querySelector('#gIn').innerText"); clip = lambda f: (pg.click(f'[data-vtc={f}]'), pg.wait_for_timeout(200), pg.evaluate('window.__clip'))[2]
        n0 = pg.evaluate("__vt.inv.length")
        pg.click('[data-im=grad]'); pg.wait_for_timeout(300)
        ok(nm + ' onglets lisibles', pg.evaluate("new Set([...document.querySelectorAll('#iMode>button')].map(b=>Math.round(b.getBoundingClientRect().top))).size<=(innerWidth<1000?1:2)&&[...document.querySelectorAll('#iMode>button')].every(b=>b.scrollWidth<=b.clientWidth+1)"))
        pg.click('[data-gradd]'); pg.fill('#grQ', '199/165'); pg.wait_for_selector('[data-grpick="sv03.5-199"]')
        pg.fill('#grQ', 'dracaufeu 151'); pg.wait_for_timeout(600); ok(nm + ' recherche par nom + série', pg.locator('[data-grpick="sv03.5-199"]').count() == 1, gin()); sh(1)
        pg.click('[data-grpick="sv03.5-199"]'); ok(nm + ' bouton bloqué sans note', pg.locator('#grSv').is_disabled())
        pg.click('[data-grco=PSA]'); pg.fill('#grP', '450'); pg.click('[data-grn="9"]'); pg.wait_for_timeout(150)
        ok(nm + ' saisie gardée en changeant de note', pg.input_value('#grP') == '450'); pg.fill('#grCt', '12345678'); sh(2)
        ok(nm + ' proposer la carte du stock', pg.locator('#grOw').count() == 1); pg.click('#grSv'); pg.wait_for_timeout(500); sh(3)
        ok(nm + ' titre', clip('t') == 'Dracaufeu-ex 151 199/165 - PSA 9', pg.evaluate('window.__clip'))
        d = clip('d'); ok(nm + ' description', all(x in d for x in ['Carte gradée : PSA 9 (Mint)', 'Certificat n° 12345678', 'Prix : 450,00', 'Langue : français', 'boîtier emballé']) and 'sleeve' not in d and 'État' not in d, d)
        ok(nm + ' prix', clip('p') == '450'); ok(nm + ' nouvelle ligne, stock intact', pg.evaluate("__vt.inv.length") == n0 + 1)
        pg.select_option('[data-gre=co]', 'CGC'); pg.wait_for_timeout(200); pg.fill('[data-gre=n]', '9,5'); pg.press('[data-gre=n]', 'Tab'); pg.wait_for_timeout(200); pg.fill('[data-gre=vp]', '399,9'); pg.press('[data-gre=vp]', 'Tab'); pg.wait_for_timeout(200)
        ok(nm + ' correction sur place', clip('t').endswith('- CGC 9,5') and clip('p') == '399,9' and 'CGC 9,5' in clip('d') and '399,90' in clip('d'), pg.evaluate('window.__clip'))
        pg.click('[data-grsales]'); pg.wait_for_timeout(400); ok(nm + ' ventes gradées', 'Prix des cartes gradées' in gin()); pg.evaluate("document.querySelector('#gIn [data-gclose]').click()"); pg.wait_for_timeout(300)
        # 2e : la carte du stock passe en gradée ; japonais puis retour en français
        q0 = pg.evaluate("__vt.inv.filter(i=>!i.gr&&i.id==='sv03.5-199').reduce((a,i)=>a+i.q,0)")
        pg.click('[data-gradd]'); pg.click('[data-grl=en]'); pg.fill('#grQ', 'charizard 199/165'); pg.wait_for_timeout(300); pg.wait_for_selector('[data-grpick="sv03.5-199"]'); ok(nm + ' recherche en anglais', pg.evaluate("__vt.LANG") == 'en')
        pg.evaluate("document.querySelector('#gIn .close').click()"); pg.wait_for_timeout(300); ok(nm + ' langue remise', pg.evaluate("__vt.LANG") == 'fr')
        pg.click('[data-gradd]'); pg.fill('#grQ', '199/165'); pg.click('[data-grpick="sv03.5-199"]'); pg.click('[data-grn="10"]'); pg.check('#grOw'); pg.click('#grSv'); pg.wait_for_timeout(400)
        ok(nm + ' carte du stock passée en gradée', pg.evaluate("__vt.inv.filter(i=>!i.gr&&i.id==='sv03.5-199').reduce((a,i)=>a+i.q,0)") == q0 - 1)
        ok(nm + ' prix manquant signalé', pg.locator('[data-gre=vp].miss').count() == 1 and 'Prix' not in clip('d'))
        pg.evaluate("document.querySelector('#gIn .close').click()"); pg.wait_for_timeout(300); sh(4)
        t = pg.locator('#iList').inner_text(); ok(nm + ' liste des gradées', 'CGC 9.5' in t and 'PSA 10' in t and 'prix à mettre' in t, t)
        n = pg.evaluate("__vt.vtTodo().filter(i=>i.gr).length"); pg.click('[data-grgo]'); pg.wait_for_timeout(300); ok(nm + ' VINTED : gradées seulement', pg.locator('.vtL input').count() == n)
        pg.click('#vtGo'); pg.wait_for_timeout(400)
        for _ in range(n): pg.click('[data-annpub]'); pg.wait_for_timeout(400)
        ok(nm + ' toutes en ligne', pg.evaluate("__vt.vtTodo().filter(i=>i.gr).length") == 0 and pg.locator('[data-grgo]').count() == 0)
        ok(nm + ' AUCUNE ERREUR JS', not E, E); c.close()
    b.close()
print(f"{sum(r.startswith('OK') for r in R)}/{len(R)} tests OK")
raise SystemExit(0 if R and all(r.startswith('OK') for r in R) else 1)
