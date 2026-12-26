# Tests du bouton VINTED du stock : liste des cartes à mettre en ligne, série sans appareil photo
# quand les photos existent déjà, copie titre / description / prix, « Publiée » → carte suivante.
import os, json, time
from playwright.sync_api import sync_playwright
URL = os.environ.get('APP_URL', 'https://velkair.github.io/PokeAlex/')
px = os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy')
ADMIN_H = '6e8c78ff3e5ac0809a4a3c987c13c54367c4fcbb88c9368328587df3f49f21a9'
SEED = open(os.path.join(os.path.dirname(__file__), 'inv_seed.js')).read()
R = []
import atexit; atexit.register(lambda: print('\n'.join(R)))
def ok(n, c, i=''): R.append(('OK ' if c else 'KO ') + n + (' — ' + str(i)[:300] if i and not c else ''))
SHOTS = os.environ.get('SHOTS')

with sync_playwright() as p:
    b = getattr(p, os.environ.get('ENGINE', 'chromium')).launch(proxy={'server': px, 'bypass': 'localhost,127.0.0.1'} if px else None)
    for vp, nm in [((430, 932), 'iphone'), ((1440, 900), 'mac')]:
        c = b.new_context(viewport={'width': vp[0], 'height': vp[1]}, service_workers='block', permissions=['clipboard-read', 'clipboard-write'] if os.environ.get('ENGINE', 'chromium') == 'chromium' else [])
        c.add_init_script("localStorage.setItem('admH',JSON.stringify('" + ADMIN_H + "'))"); c.add_init_script(SEED)
        # presse-papiers simulé : les autres séries de tests tournent en même temps et copient aussi
        c.add_init_script("window.__clip='';try{Object.defineProperty(navigator,'clipboard',{value:{writeText:t=>{window.__clip=String(t);return Promise.resolve()},readText:()=>Promise.resolve(window.__clip)},configurable:true})}catch(e){}")
        c.route(lambda u: 'vinted.' in u, lambda r: r.fulfill(status=200, body='<html>vinted</html>'))
        pg = c.new_page(); E = []; pg.on('pageerror', lambda e: 'access control' in str(e) or E.append(str(e)[:300]))
        pg.goto(URL + '?t=' + str(time.time()), timeout=60000)
        pg.wait_for_function("!document.querySelector('#splash')||document.querySelector('#splash').classList.contains('out')", timeout=25000)
        pg.evaluate("document.querySelector('#nav button[data-t=inv]').click()"); pg.wait_for_timeout(1000)
        btn = pg.locator('#iVinted')
        ok(nm + ' bouton VINTED visible dans le stock', btn.is_visible())
        todo = pg.evaluate("__vt.vtTodo().map(i=>i.k)")
        ok(nm + ' compteur des cartes à mettre en ligne', str(len(todo)) in btn.inner_text(), btn.inner_text())
        # deux cartes avec photos déjà prises (recto + verso)
        k1, k2 = todo[0], todo[1]
        pg.evaluate("""async ks=>{for(const k of ks){const c=document.createElement('canvas');c.width=630;c.height=880;const x=c.getContext('2d');x.fillStyle='#e33';x.fillRect(0,0,630,880);x.fillStyle='#fff';x.fillRect(40,40,550,800);
            const v=document.createElement('canvas');v.width=630;v.height=880;const y=v.getContext('2d');y.fillStyle='#2b4fa8';y.fillRect(0,0,630,880);
            await __vt.phSave(k,{c,W:630,H:880,m:30,hs:880},{c:v,W:630,H:880,m:30,hs:880},null)}}""", [k1, k2])
        pg.evaluate("__vt.invList()"); pg.wait_for_timeout(300)
        btn.click(); pg.wait_for_timeout(400)
        t = pg.evaluate("document.querySelector('#gIn').innerText")
        ok(nm + ' liste « Mettre en ligne sur Vinted »', 'Mettre en ligne sur Vinted' in t and pg.locator('.vtL input').count() == len(todo), t[:300])
        ok(nm + ' photos prêtes signalées', t.count('photos prêtes') == 2, t[:500])
        pg.uncheck('#vtAll'); pg.wait_for_timeout(100)
        ok(nm + ' tout décocher', pg.locator('.vtL input:checked').count() == 0 and 'Coche' in pg.locator('#vtGo').inner_text())
        pg.check(f'.vtL input[value="{k1}"]'); pg.check(f'.vtL input[value="{k2}"]'); pg.wait_for_timeout(100)
        ok(nm + ' bouton Commencer (2 cartes)', '2 cartes' in pg.locator('#vtGo').inner_text(), pg.locator('#vtGo').inner_text())
        pg.click('#vtGo'); pg.wait_for_timeout(2500)
        t = pg.evaluate("document.querySelector('#gIn').innerText")
        ok(nm + ' photos déjà prises : pas d\'appareil photo', 'Photos de l\'annonce' in t and pg.evaluate("!document.querySelector('#cam')||document.querySelector('#cam').hidden!==false"), t[:300])
        ok(nm + ' panneau Vinted (1 sur 2)', 'Carte 1 sur 2' in t and 'Ouvrir Vinted' in t, t[:400])
        ok(nm + ' 4 photos prêtes (recto, verso, coins)', pg.locator('.annG .annT').count() == 4)
        if SHOTS: pg.screenshot(path=f'{SHOTS}/vinted-{nm}.png', full_page=False)
        if True:
            AD = lambda: pg.evaluate(f"__vt.adText(__vt.inv.find(i=>i.k==={json.dumps(k1)}),'vinted')")  # les prix peuvent se mettre à jour pendant le test
            CB = lambda: pg.evaluate("window.__clip")
            pg.click('[data-vtc=t]'); pg.wait_for_timeout(400); ok(nm + ' titre copié', CB() == AD()['title'])
            pg.click('[data-vtc=d]'); pg.wait_for_timeout(400); ok(nm + ' description copiée', CB().strip() == AD()['body'].strip())
            pg.click('[data-vtc=p]'); pg.wait_for_timeout(400); a = AD(); cb = CB(); ok(nm + ' prix copié', cb == str(a['p']).replace('.', ','), repr(cb) + ' VS ' + repr(a['p']))
            ok(nm + ' champ copié mis en évidence', pg.locator('[data-vtc=p].on').count() == 1)
            ok(nm + ' lien Ouvrir Vinted', pg.locator('.vtOpen').get_attribute('href') == 'https://www.vinted.fr/items/new')
        pg.click('[data-annpub]'); pg.wait_for_timeout(2500)
        ok(nm + ' carte 1 marquée en ligne', pg.evaluate(f"!!__vt.inv.find(i=>i.k==={json.dumps(k1)}).pub?.v"))
        t = pg.evaluate("document.querySelector('#gIn').innerText")
        ok(nm + ' passe à la carte 2', 'Carte 2 sur 2' in t, t[:300])
        pg.click('[data-annpub]'); pg.wait_for_timeout(800)
        ok(nm + ' fin de série : retour au stock', pg.evaluate("document.querySelector('#gSheet').hidden") and pg.evaluate(f"!!__vt.inv.find(i=>i.k==={json.dumps(k2)}).pub?.v"))
        ok(nm + ' compteur mis à jour', str(len(todo) - 2) in btn.inner_text() and 'déjà en ligne' in btn.inner_text(), btn.inner_text())
        # carte sans photos : l'appareil photo s'ouvre (photos obligatoires)
        btn.click(); pg.wait_for_timeout(300); pg.uncheck('#vtAll'); k3 = todo[2]; pg.check(f'.vtL input[value="{k3}"]'); pg.click('#vtGo'); pg.wait_for_timeout(800)
        ok(nm + ' sans photos : appareil photo ouvert', pg.evaluate("__vt.ANNQ&&__vt.ANNQ.vt===1") and pg.evaluate("document.querySelector('#gSheet').hidden"))
        ok(nm + ' AUCUNE ERREUR JS', not E, E)
        c.close()
    b.close()
print(f"{sum(r.startswith('OK') for r in R)}/{len(R)} tests OK")
raise SystemExit(0 if R and all(r.startswith('OK') for r in R) else 1)
