# Tests de bout en bout de PokéAlex (iPhone + Mac) : lancés avant chaque mise en ligne.
import json, os, time
from playwright.sync_api import sync_playwright
# SKIN=classic|ca : force le style de l'appli dans tous les contextes de test
_SK = __import__('os').environ.get('SKIN')
if _SK:
    from playwright.sync_api._generated import Browser as _B
    _nc = _B.new_context
    def _ncs(self, *a, **k):
        c = _nc(self, *a, **k); c.add_init_script("localStorage.setItem('skin',JSON.stringify('%s'))" % _SK); return c
    _B.new_context = _ncs
import sys
URL = os.environ.get('APP_URL', 'https://velkair.github.io/PokeAlex/')
px = os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy')
res = []
import atexit; atexit.register(lambda: print('\n'.join('PARTIEL ' + r for r in res if r.startswith('KO'))))
ADMIN_H = '6e8c78ff3e5ac0809a4a3c987c13c54367c4fcbb88c9368328587df3f49f21a9'  # empreinte publique du code créateur (le code lui-même n'est jamais dans le dépôt)
def ok(name, cond, info=''):
    res.append(('OK ' if cond else 'KO ') + name + (' — ' + str(info)[:160] if info else ''))

with sync_playwright() as pw:
    b = getattr(pw, os.environ.get('ENGINE', 'chromium')).launch(proxy={'server': px, 'bypass': 'localhost,127.0.0.1'} if px else None)
    for vp, nm in [((1300, 900), 'mac'), ((430, 932), 'iphone')]:
        ctx = b.new_context(viewport={'width': vp[0], 'height': vp[1]})
        ctx.add_init_script("localStorage.setItem('fullApp','true');localStorage.setItem('admH',JSON.stringify('"+ADMIN_H+"'))")  # appareil du créateur
        pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: 'access control checks' in str(e) or errs.append(str(e)))
        pg.goto(URL + '?chk=' + str(time.time()), timeout=60000)
        pg.wait_for_function("!document.querySelector('#splash')||document.querySelector('#splash').classList.contains('out')", timeout=20000)
        ok(nm + ' démarrage', True, pg.locator('#dbState, #navState').first.inner_text())

        def search(lang, q):
            pg.evaluate("(l)=>{const b=[...document.querySelectorAll('button[data-lang=\"'+l+'\"]')].find(x=>x.getClientRects().length);if(b)b.click();else{document.querySelector('#langBtn').click();document.querySelector('#langMenu [data-lang=\"'+l+'\"]').click()}}", lang)
            pg.wait_for_timeout(800)
            pg.keyboard.press('Escape')
            for ch in q: pg.keyboard.press(ch)
            pg.keyboard.press('Enter')
            try:
                pg.wait_for_function("(()=>{const c=document.querySelector('#res .card .dec');const m=document.querySelector('#res .msg');return (c&&!/Chargement/.test(c.textContent))||m})()", timeout=20000)
            except Exception:
                pass
            c = pg.locator('#res .card').first
            if not c.count(): return None, pg.locator('#res').inner_text()[:120]
            return c.locator('.nm').first.inner_text(), c.locator('.dec').first.inner_text().replace('\n', ' ')[:120]

        for lang, q, exp in [('fr', '199/165', 'Dracaufeu'), ('fr', 'TG05/TG30', 'Gardevoir'), ('fr', 'GG44/GG70', 'Mewtwo'), ('fr', '080', ''), ('ja', '201/165', 'リザードン'), ('ja', '036/096', 'ストリンダー'), ('ja', '139/190', 'ピジョット'), ('en', '4/102', 'Drapion')]:
            n, d = search(lang, q); ok(f'{nm} recherche {lang} {q}', n is not None and exp in (n or '') and '€' in (d or ''), f'{n} | {d}')
        pg.wait_for_timeout(1500)
        ok(nm + ' photo', pg.evaluate("(()=>{const i=document.querySelector('#res .card img.ph1');return !!(i&&i.naturalWidth>0)})()"))

        search('fr', '199/165')
        pg.locator('#res [data-grade]').first.click(); pg.wait_for_timeout(1500)
        ok(nm + ' prix gradés', pg.locator('.glinks a').count() == 5, pg.evaluate("[...document.querySelectorAll('.glinks a')].map(a=>a.href.slice(0,50)).join(' ')"))
        pg.click('[data-gclose]')

        pg.locator('#res .card [data-inv]').first.click(); pg.wait_for_timeout(300)
        pg.locator('[data-ranger]').first.click(); pg.wait_for_timeout(300)
        pg.click('[data-eet="GD"]'); pg.wait_for_timeout(200)
        t = pg.locator('#invEd').inner_text()
        ok(nm + ' stock état (sans rangement)', '75 %' in t and pg.locator('#edCl').count() == 0 and 'Rangement' not in t, t.replace('\n',' ')[:300])
        pg.fill('#edPaid', '100'); pg.dispatch_event('#edPaid', 'change'); pg.wait_for_timeout(200)
        ok(nm + ' net Vinted', 'Net Vinted' in pg.locator('#invEd').inner_text())
        pg.click('#edAd'); pg.wait_for_timeout(200); ok(nm + ' annonce', ' - ' in pg.input_value('#adT') and 'Prix : ' in pg.input_value('#adB'), pg.input_value('#adT')); pg.click('#adBack'); pg.wait_for_timeout(200)
        pg.click('#edSellBtn'); pg.wait_for_timeout(200); pg.fill('#sP', '150'); pg.dispatch_event('#sP', 'input'); pg.wait_for_timeout(100)
        ok(nm + ' calcul vente', 'bénéfice' in pg.locator('#sNet').inner_text(), pg.locator('#sNet').inner_text())
        pg.click('#sOk'); pg.wait_for_timeout(300)
        pg.evaluate("document.querySelector('#nav button[data-t=inv]').click()"); pg.wait_for_timeout(300)
        for m in ['sold', 'reg', 'stock']:
            pg.click(f'[data-im="{m}"]'); pg.wait_for_timeout(200)
            ok(f'{nm} stock onglet {m}', len(pg.locator('#iTot').inner_text()) > 5, pg.locator('#iTot').inner_text().replace('\n', ' ')[:100])
        pg.click('[data-im="sold"]'); pg.wait_for_timeout(200)
        u = pg.locator('#iList [data-undo]')
        if u.count(): u.first.click(); u.first.click(); pg.wait_for_timeout(200)
        pg.click('[data-im="stock"]'); pg.wait_for_timeout(200)
        ok(nm + ' annulation vente', 'Dracaufeu' in pg.locator('#iList').inner_text() and 'GD' in pg.locator('#iList').inner_text(), pg.locator('#iList').inner_text().replace('\n', ' ')[:100])

        pg.evaluate("document.querySelector('#nav button[data-t=bilan]').click()"); pg.wait_for_timeout(800)
        ok(nm + ' onglet bilan', 'Bénéfice' in pg.locator('#vBilan').inner_text())
        pg.evaluate("document.querySelector('#nav button[data-t=marche]').click()"); pg.wait_for_timeout(500)
        for tb in ['stock', 'tendances', 'wish']:
            pg.evaluate(f"document.querySelector('.view:not([hidden]) [data-mk={tb}]').click()"); pg.wait_for_timeout(2500)
            ok(f'{nm} onglet {tb}', len(pg.locator('.view:not([hidden])').inner_text()) > 100, pg.locator('.view:not([hidden])').inner_text().replace('\n', ' ')[:120])
        pg.evaluate("document.querySelector('#nav button[data-t=reglages]').click()"); pg.wait_for_timeout(400)
        for k in ['prix', 'vente', 'ent', 'sync', 'notif', 'app']:
            if nm == 'iphone' and pg.locator('#setBack').is_visible(): pg.click('#setBack')
            pg.click(f'[data-sec="{k}"]'); pg.wait_for_timeout(200)
            ok(f'{nm} réglages {k}', len(pg.locator(f'.sset[data-s="{k}"]').inner_text()) > 30)
        

        pg.evaluate("document.querySelector('#nav button[data-t=recherche]').click()"); pg.wait_for_timeout(300)
        search('fr', '199/165')
        inv0 = pg.evaluate("localStorage.getItem('inv')")
        def reboot():
            pg.wait_for_timeout(1200)
            try: pg.wait_for_load_state('load', timeout=20000); pg.wait_for_selector('#nav button[data-t]', state='attached', timeout=20000)
            except Exception: pass
            try: pg.wait_for_function("!document.querySelector('#splash')||document.querySelector('#splash').classList.contains('out')", timeout=20000)
            except Exception: pass
        cartes = lambda j: sorted((i['k'], i['q'], i.get('paid')) for i in json.loads(j or '[]')) # même stock ; la cote, elle, peut bouger pendant le test
        # Vue client = exactement l'appli publique (un seul code : le code créateur pour revenir)
        pg.locator('[data-client-toggle]').filter(visible=True).first.click(); reboot()
        ok(nm + ' vue client = appli publique', pg.evaluate("document.documentElement.hasAttribute('data-lite')") and pg.locator('#pinIn').count() == 0)
        search('fr', '199/165')
        txt = pg.locator('#res .card .dec').first.inner_text()
        ok(nm + ' vue client (pas de max)', 'TON MAX' not in txt and 'NOTRE OFFRE' in txt.upper(), txt.replace('\n', ' ')[:120])
        ok(nm + ' vue client onglets cachés', not pg.locator('#nav [data-t=inv]').is_visible() and pg.locator('#res [data-lot]').filter(visible=True).count() == 0)
        btn = pg.locator('[data-client-toggle]').filter(visible=True).first
        btn.click(); pg.wait_for_timeout(900)
        ok(nm + ' vue client : un simple appui ne suffit pas', pg.evaluate("document.documentElement.hasAttribute('data-viewcli')"))
        bx = btn.bounding_box(); pg.mouse.move(bx['x'] + bx['width'] / 2, bx['y'] + bx['height'] / 2); pg.mouse.down(); pg.wait_for_timeout(1300); pg.mouse.up()  # appui long 1 s
        reboot()
        ok(nm + ' sortie vue client', pg.locator('#nav [data-t=inv]').is_visible() and cartes(inv0) == cartes(pg.evaluate("localStorage.getItem('inv')")), pg.locator('#nav [data-t=inv]').is_visible())
        # Bon de rachat (en face du vendeur) depuis le lot
        pg.evaluate("localStorage.setItem('lotMode','true')"); pg.reload(); reboot()  # mode lot (achat en face du vendeur)
        pg.evaluate("document.querySelector('#nav button[data-t=recherche]').click()"); pg.wait_for_timeout(300)
        search('fr', '199/165')
        pg.locator('#res [data-lot]').first.click(); pg.wait_for_timeout(300); pg.locator('#lotBtn,[data-basket]').filter(visible=True).first.click(); pg.wait_for_timeout(300)
        ok(nm + ' panier', 'offre' in pg.locator('#gIn').inner_text().lower())
        pg.click('#lotBon'); pg.fill('#bNom', 'Test'); pg.fill('#bPre', 'Client'); pg.fill('#bIdN', 'X1'); pg.check('#bCert')
        bx = pg.locator('#sig').bounding_box(); pg.mouse.move(bx['x'] + 20, bx['y'] + 30); pg.mouse.down(); pg.mouse.move(bx['x'] + 120, bx['y'] + 80, steps=6); pg.mouse.up()
        pg.click('#bOk'); pg.wait_for_timeout(400)
        ok(nm + ' bon de rachat', 'BON DE RACHAT' in pg.locator('#printArea').inner_text())
        pg.evaluate("document.querySelector('#printArea').hidden=true")
        before = pg.evaluate("document.documentElement.dataset.theme"); pg.locator('[data-theme-toggle]').filter(visible=True).first.click(); after = pg.evaluate("document.documentElement.dataset.theme")
        ok(nm + ' thème clair/sombre', before != after, f'{before}->{after}')
        
        # Nouveautés : carte déjà en stock, conseil d'achat, filtres, prix auto, rentabilité
        pg.evaluate("document.querySelector('#nav button[data-t=recherche]').click()"); pg.wait_for_timeout(300)
        search('fr', '199/165')
        ok(nm + ' déjà en stock', pg.locator('#res .owned').count() > 0)
        pg.locator('#res .shopIn').first.fill('50'); pg.locator('#res .shopIn').first.dispatch_event('input'); pg.wait_for_timeout(300)
        ok(nm + ' conseil d\'achat', 'Bénéfice estimé' in pg.locator('#res .shopV').first.inner_text(), pg.locator('#res .shopV').first.inner_text()[:100])
        pg.evaluate("document.querySelector('#nav button[data-t=bilan]').click()"); pg.wait_for_timeout(600)
        ok(nm + ' rentabilité par lieu', 'Rentabilité' in pg.locator('#vBilan').inner_text())
        pg.evaluate("document.querySelector('#nav button[data-t=reglages]').click()"); pg.wait_for_timeout(300)
        if nm == 'iphone' and pg.locator('#setBack').is_visible(): pg.click('#setBack')
        pg.click('[data-sec="vente"]'); pg.wait_for_timeout(300)
        ok(nm + ' prix de vente auto', 'Marge minimum' in pg.locator('#saleBox').inner_text())
        ok(nm + ' AUCUNE ERREUR JS', not errs, errs)
        ctx.close()

    # ===== Appli publique simple (par défaut) : chercher une carte → cote + prix de reprise =====
    for vp, nm in [((1300, 900), 'mac'), ((430, 932), 'iphone')]:
        ctx = b.new_context(viewport={'width': vp[0], 'height': vp[1]})
        pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: 'access control checks' in str(e) or errs.append(str(e)))
        pg.goto(URL + '?chk=' + str(time.time()), timeout=60000)
        try: pg.wait_for_function("!document.querySelector('#splash')||document.querySelector('#splash').classList.contains('out')", timeout=20000)
        except Exception: pass
        u = nm + ' simple'
        vis = pg.evaluate("[...document.querySelectorAll('#nav>button')].filter(b=>b.offsetParent).map(b=>b.dataset.t)")
        ok(u + ' onglets Recherche + Réglages', vis == ['recherche', 'reglages'], vis)
        pg.keyboard.press('Escape')
        for ch in '199/165': pg.keyboard.press(ch)
        pg.keyboard.press('Enter')
        try: pg.wait_for_function("(()=>{const c=document.querySelector('#res .card .dec');return c&&!/Chargement/.test(c.textContent)})()", timeout=20000)
        except Exception: pass
        t = pg.locator('#res .card').first.inner_text()
        ok(u + ' fiche : cote + prix de reprise', 'offre' in t.lower() and '€' in t, t[:100])
        ok(u + ' rien d\'autre (collection, wishlist, vente)', pg.evaluate("[...document.querySelectorAll('#res .addInv[data-inv],#res [data-lot],#res [data-wish],#res .ctabs')].filter(b=>b.offsetParent).length") == 0)
        pg.evaluate("document.querySelector('#nav button[data-t=reglages]').click()"); pg.wait_for_timeout(400)
        st = pg.locator('#userSet').inner_text()
        ok(u + ' réglages simples + accès créateur', 'Accès créateur' in st and 'Ma collection' not in st and 'Mes ventes' not in st, st[:80])
        if nm == 'mac':
            fr = pg.evaluate("fetch('data/index.json').then(r=>r.json()).then(d=>({van:d.cards.some(c=>c[0]==='svp-085'),svp:d.sets.svp&&d.sets.svp.n}))")
            ok('base FR : pas de promo sortie seulement en anglais, séries en français', not fr['van'] and fr['svp'] == 'Promos Écarlate et Violet', fr)
        ok(u + ' AUCUNE ERREUR JS', not errs, errs)
        ctx.close()

    # ===== Appli publique (personne sans le code créateur) =====
    for vp, nm in [((1300, 900), 'mac'), ((430, 932), 'iphone')]:
        ctx = b.new_context(viewport={'width': vp[0], 'height': vp[1]})
        ctx.add_init_script("localStorage.setItem('pubFull','true')")  # appli complète (en veille par défaut)
        pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: 'access control checks' in str(e) or errs.append(str(e)))
        def booted():
            try: pg.wait_for_function("!document.querySelector('#splash')||document.querySelector('#splash').classList.contains('out')", timeout=20000)
            except Exception: pass
        pg.goto(URL + '?chk=' + str(time.time()), timeout=60000); booted()
        u = nm + ' public'
        ok(u + ' mode public par défaut', pg.evaluate("document.documentElement.hasAttribute('data-user')"))
        vis = pg.evaluate("[...document.querySelectorAll('#nav>button')].filter(b=>b.offsetParent).map(b=>b.dataset.t)")
        ok(u + ' onglets (pas de Bilan)', vis == ['recherche', 'inv', 'marche', 'reglages'], vis)
        pg.keyboard.press('Escape')
        for ch in '199/165': pg.keyboard.press(ch)
        pg.keyboard.press('Enter')
        try: pg.wait_for_function("(()=>{const c=document.querySelector('#res .card .dec');return c&&!/Chargement/.test(c.textContent)})()", timeout=20000)
        except Exception: pass
        card = pg.locator('#res .card').first
        ok(u + ' fiche : cote + offre de rachat', 'offre' in card.inner_text().lower(), card.inner_text()[:120])
        ok(u + ' pas de négociation', pg.locator('#res [data-nego]').filter(visible=True).count() == 0)
        btn = pg.locator('#res .addInv[data-inv]').first
        ok(u + ' bouton collection', btn.is_visible() and 'collection' in btn.inner_text(), btn.inner_text())
        btn.click(); pg.wait_for_timeout(300)
        ok(u + ' carte dans la collection', pg.evaluate("(JSON.parse(localStorage.getItem('col')||'[]')).length") == 1 and pg.evaluate("localStorage.getItem('inv')") is None)
        pg.evaluate("document.querySelector('#nav button[data-t=inv]').click()"); pg.wait_for_timeout(500)
        ok(u + ' page Ma collection', pg.locator('#iList .colC').count() == 1 and 'Valeur de ma collection' in pg.locator('#iTot').inner_text())
        pg.locator('#iList .colC').first.click(); pg.wait_for_timeout(300)
        pg.locator('[data-cet=EX]').click(); pg.wait_for_timeout(200)
        ok(u + ' modifier état', pg.evaluate("JSON.parse(localStorage.getItem('col'))[0].et") == 'EX')
        pg.locator('[data-cesell]').click(); pg.wait_for_timeout(400)
        ok(u + ' vendre à PokéAlex', pg.locator('#userSend').is_visible() and pg.locator('#lotBon').count() == 0 and pg.locator('.lotAdm').count() == 0)
        pg.evaluate("document.querySelectorAll('[data-gclose]').forEach(b=>b.offsetParent&&b.click())"); pg.wait_for_timeout(300)
        pg.evaluate("document.querySelector('#nav button[data-t=marche]').click()"); pg.wait_for_timeout(500)
        mk = ' '.join(pg.locator('.mseg').filter(visible=True).all_inner_texts())
        ok(u + ' Marché sans « Petits prix »', 'Petits prix' not in mk and 'Tendances' in mk, mk)
        pg.evaluate("document.querySelector('#nav button[data-t=reglages]').click()"); pg.wait_for_timeout(400)
        ok(u + ' réglages publics', pg.locator('#userSet').is_visible() and not pg.locator('#setWrap').is_visible())
        pg.locator('#userSet details.adm summary').click(); pg.fill('#admIn', 'mauvais'); pg.click('#admOk'); pg.wait_for_timeout(400)
        ok(u + ' mauvais code refusé', 'incorrect' in pg.locator('#admMsg').inner_text() and pg.evaluate("document.documentElement.hasAttribute('data-user')"))
        pg.evaluate("document.querySelector('#nav button[data-t=recherche]').click()"); pg.wait_for_timeout(300)
        pg.evaluate("(()=>{const r=document.querySelector('#res');r.insertAdjacentHTML('beforeend','<div style=\"height:4000px\"></div>');r.scrollTop=1500;r.dispatchEvent(new Event('scroll'))})()"); pg.wait_for_timeout(400)
        top = pg.locator('#toTop')
        ok(u + ' flèche « remonter » visible', top.is_visible() and pg.evaluate("getComputedStyle(document.querySelector('#toTop')).opacity") == '1')
        top.click(); pg.wait_for_timeout(900)
        ok(u + ' remonte tout en haut', pg.evaluate("document.querySelector('#res').scrollTop") < 5)
        code = os.environ.get('ADMIN_CODE')  # jamais écrit dans le dépôt public
        if code:
            pg.evaluate("document.querySelector('#nav button[data-t=reglages]').click()"); pg.wait_for_timeout(300)
            pg.locator('#userSet details.adm summary').click(); pg.fill('#admIn', code); pg.click('#admOk')
        else:  # sans le code : on simule un appareil déjà déverrouillé
            pg.evaluate("h=>{localStorage.setItem('fullApp','true');localStorage.setItem('admH',JSON.stringify(h));location.reload()}", ADMIN_H)
        pg.wait_for_timeout(1500); booted()
        ok(u + ' code créateur → mode créateur', not pg.evaluate("document.documentElement.hasAttribute('data-user')") and pg.locator('#nav [data-t=bilan]').is_visible())
        ok(u + ' collection gardée à part', pg.evaluate("localStorage.getItem('col')") is not None)
        pg.evaluate("document.querySelector('#nav button[data-t=reglages]').click()"); pg.wait_for_timeout(400)
        if not pg.locator('#admQuit').is_visible(): pg.click('[data-sec="app"]'); pg.wait_for_timeout(300)  # sur Mac, le bouton est dans Réglages > Application
        pg.locator('#admQuit').click(); pg.wait_for_timeout(1500); booted()
        ok(u + ' quitter le mode créateur', pg.evaluate("document.documentElement.hasAttribute('data-user')"))
        ok(u + ' AUCUNE ERREUR JS', not errs, errs)
        ctx.close()

    # ===== Rachat à distance : client → créateur → colis → vérification → paiement (ntfy simulé) =====
    posted = []
    def ntfy(route):
        rq = route.request
        if rq.method == 'POST':
            m = json.loads(rq.post_data); m.update(id='m%d' % len(posted), time=int(time.time()), event='message'); posted.append(m)
            return route.fulfill(status=200, body='{}', headers={'access-control-allow-origin': '*'})
        tops = rq.url.split('ntfy.sh/')[1].split('/json')[0].split(',')
        body = '\n'.join(json.dumps(m) for m in posted if m['topic'] in tops)
        return route.fulfill(status=200, body=body, headers={'access-control-allow-origin': '*'})
    def mk(admin):
        c = b.new_context(viewport={'width': 430, 'height': 932}, service_workers='block')  # sinon le service worker contourne les faux serveurs (Safari) → envoi réel
        if admin: c.add_init_script("localStorage.setItem('fullApp','true');localStorage.setItem('admH',JSON.stringify('" + ADMIN_H + "'))")
        else: c.add_init_script("localStorage.setItem('pubFull','true')")
        if admin: c.add_init_script("localStorage.setItem('pubFull','true')")
        c.route('https://ntfy.sh/**', ntfy)
        c.route('https://raw.githubusercontent.com/**', lambda r: r.fulfill(status=404, body=''))
        c.route('**/data/pro.json*', lambda r: r.fulfill(status=404, body=''))  # en ligne : pas les vrais réglages publiés, ceux du test
        p = c.new_page(); e = []; p.on('pageerror', lambda x: 'access control checks' in str(x) or e.append(str(x)))
        return c, p, e
    def boot(p):
        p.goto(URL + '?chk=' + str(time.time()), timeout=60000)
        try: p.wait_for_function("!document.querySelector('#splash')||document.querySelector('#splash').classList.contains('out')", timeout=20000)
        except Exception: pass
        p.wait_for_timeout(3500)  # première relève de la boîte
    ca, pa, ea = mk(True); cc, pc, ec = mk(False)
    pa.goto(URL, timeout=60000)
    K = pa.evaluate("""async()=>{const k=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveKey']);const raw=new Uint8Array(await crypto.subtle.exportKey('raw',k.publicKey));let s='';raw.forEach(x=>s+=String.fromCharCode(x));
      const K={topic:'pokealex-rachat-0123456789abcdef',pub:btoa(s).replace(/\\+/g,'-').replace(/\\//g,'_').replace(/=+$/,''),priv:await crypto.subtle.exportKey('jwk',k.privateKey)};
      localStorage.setItem('rqk',JSON.stringify(K));localStorage.setItem('rqcfg',JSON.stringify({mr:{num:'012345',nom:'Tabac des Cartes',adr:'1 rue des Cartes',cp:'75001',ville:'Paris',dest:'Alex Test',tel:'0612345678'},shipMax:6,days:7,u:1}));return K}""")
    pc.goto(URL, timeout=60000)
    pc.evaluate("k=>localStorage.setItem('pro',JSON.stringify({v:1,cfg:{ref:'med',pct:60,rnd:.1},grid:{v:2,buy:{NM:60,EX:50,GD:40,LP:30,PL:20,PO:10},tiers:[]},brand:{name:'PokéAlex',contact:''}}))", K)  # réception pas encore activée : la demande doit attendre, sans fichier
    boot(pc)
    for ch in '199/165': pc.keyboard.press(ch)
    pc.keyboard.press('Enter')
    try: pc.wait_for_function("(()=>{const c=document.querySelector('#res .card .dec');return c&&!/Chargement/.test(c.textContent)})()", timeout=20000)
    except Exception: pass
    pc.locator('#res .addInv[data-inv]').first.click(); pc.wait_for_timeout(300)
    pc.evaluate("document.querySelector('#nav button[data-t=inv]').click()"); pc.wait_for_timeout(400)
    pc.locator('#iList .colC').first.click(); pc.wait_for_timeout(300)
    pc.locator('[data-cesell]').click(); pc.wait_for_timeout(400)
    pc.locator('#userSend').click(); pc.wait_for_timeout(300)
    pc.fill('#sfName', 'Léo'); pc.fill('#sfCt', '06 12 34 56 78'); pc.locator('#sfGo').click(); pc.wait_for_timeout(2500)
    ok('rachat : sans réception activée → demande mise en attente (pas de fichier)', pc.evaluate("JSON.parse(localStorage.getItem('sales'))[0].out.length") == 1 and 'partira automatiquement' in pc.locator('#gIn').inner_text() and not posted)
    pc.evaluate("k=>{const p=JSON.parse(localStorage.getItem('pro'));p.rq={topic:k.topic,pub:k.pub};localStorage.setItem('pro',JSON.stringify(p));document.dispatchEvent(new Event('visibilitychange'))}", K); pc.wait_for_timeout(2500)
    req = [m for m in posted if m['topic'] == K['topic']]
    ok('rachat : envoi direct (sans fichier)', len(req) >= 1 and '#rq=' in req[0]['click'] and 'Léo' not in json.dumps(req), [m['message'] for m in req])
    ok('rachat : client voit « Envoyée »', 'Envoyée' in pc.locator('#gIn').inner_text())
    boot(pa)
    rqs = pa.evaluate("JSON.parse(localStorage.getItem('rqs')||'{}')")
    rid = next(iter(rqs), None)
    ok('rachat : demande déchiffrée chez le créateur', rid and rqs[rid]['name'] == 'Léo' and rqs[rid]['status'] == 'new', rqs)
    pa.evaluate("document.querySelector('[data-hgo=web]').click()"); pa.wait_for_timeout(500)
    pa.locator('.rqC').first.click(); pa.wait_for_timeout(300)
    pa.locator('[data-rqacc]').click(); pa.wait_for_timeout(2000)
    boot(pc)
    st = pc.evaluate("JSON.parse(localStorage.getItem('sales'))[0].st")
    ok('rachat : client reçoit l\'acceptation + adresse', st and st['status'] == 'accepted' and st['mr']['num'] == '012345', st)
    pc.evaluate("document.querySelector('[data-sales]').click()"); pc.wait_for_timeout(300)
    pc.locator('.rqC').first.click(); pc.wait_for_timeout(300)
    pc.fill('#shNum', '1234 5678'); pc.fill('#shCost', '4,50')
    pc.fill('#shNom', 'Martin'); pc.fill('#shPre', 'Léo'); pc.fill('#shAdr', '3 rue du Test 69000 Lyon'); pc.fill('#shPv', 'leo@example.com'); pc.evaluate("document.querySelector('#shCert').checked=true")
    pc.locator('[data-sship]').click(); pc.wait_for_timeout(2000)
    boot(pa)
    r = pa.evaluate("id=>JSON.parse(localStorage.getItem('rqs'))[id]", rid)
    ok('rachat : colis annoncé chez le créateur', r['status'] == 'shipped' and r['ship']['cost'] == 4.5 and r['ship']['num'] == '12345678' and r['ship']['cp'] == '75001' and r['seller']['nom'] == 'Martin', r.get('status'))
    pa.evaluate("document.querySelector('[data-hgo=web]').click()"); pa.wait_for_timeout(500)
    pa.locator('.rqC').first.click(); pa.wait_for_timeout(300)
    pa.locator('[data-rqrecv]').click(); pa.wait_for_timeout(300)
    pa.locator('[data-rqvok]').click(); pa.wait_for_timeout(1500)
    r = pa.evaluate("id=>JSON.parse(localStorage.getItem('rqs'))[id]", rid)
    ok('rachat : vérifié → offre + frais remboursés', r['status'] == 'received' and abs(r['fin']['total'] - (r['acc'] + 4.5)) < .01, r.get('fin'))
    pa.locator('[data-rqpaid]').click(); pa.wait_for_timeout(1500)
    pa.locator('[data-rqbon]').click(); pa.wait_for_timeout(400)
    ok('rachat : bon de rachat pré-rempli (sans signature)', pa.locator('#bNom').input_value() == 'Martin' and pa.locator('#bCert').is_checked())
    boot(pc)
    st = pc.evaluate("JSON.parse(localStorage.getItem('sales'))[0].st")
    ok('rachat : client voit « Payée »', st and st['status'] == 'paid', st and st.get('status'))
    ok('rachat : AUCUNE ERREUR JS', not ea and not ec, ea + ec)
    ca.close(); cc.close()

    # ===== Scan : photo du recto puis du verso → carte reconnue + note de gradation =====
    SYN = open(os.path.join(os.path.dirname(__file__), 'scanlab', 'synth.js')).read()
    GEN = """async ()=>{const S=window.__scanDbg;await S.loadDB();const o=S.byId.get('sv06-075');let img;for(const u of S.photos({...S.imgObj(o),lang:'fr'},true)){try{img=await LAB.load(u);break}catch(e){}}
      const f=await LAB.photo(img,{seed:41,scale:.75,wear:1,glare:0,bg:0}),b=await LAB.photo(LAB.back({lr:.25,tb:-.1}).c,{seed:42,scale:.75,wear:1,glare:0,bg:0});
      return [f.cv.toDataURL('image/jpeg',.92),b.cv.toDataURL('image/jpeg',.92)]}"""
    import base64, tempfile
    for vp, nm, adm in [((430, 932), 'iphone', True), ((1300, 900), 'mac', False)]:
        c = b.new_context(viewport={'width': vp[0], 'height': vp[1]})
        if adm: c.add_init_script("localStorage.setItem('fullApp','true');localStorage.setItem('admH',JSON.stringify('" + ADMIN_H + "'))")
        pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: 'access control checks' in str(e) or errs.append(str(e)))
        pg.goto(URL + '?chk=' + str(time.time()), timeout=60000)
        try: pg.wait_for_function("!document.querySelector('#splash')||document.querySelector('#splash').classList.contains('out')", timeout=20000)
        except Exception: pass
        pg.add_script_tag(content=SYN)
        f64, b64 = pg.evaluate(GEN); d = tempfile.mkdtemp()
        open(d + '/f.jpg', 'wb').write(base64.b64decode(f64.split(',')[1])); open(d + '/b.jpg', 'wb').write(base64.b64decode(b64.split(',')[1]))
        u = nm + (' créateur' if adm else ' public') + ' scan'
        ok(u + ' bouton visible', pg.locator('#scanBtn').filter(visible=True).count() >= 1)
        pg.evaluate("document.querySelector('#scanBtn').click()"); pg.wait_for_timeout(600)
        def crop(lbl):
            try: pg.wait_for_selector('#crop', timeout=15000)
            except Exception: ok(u + ' contour ' + lbl + ' affiché', False); return
            h = pg.locator('#crop .cr-h').inner_text()
            ok(u + ' contour ' + lbl + ' trouvé tout seul', 'Glisse un coin' in h, h)
            pg.click('#crop [data-cro]'); pg.wait_for_timeout(300)
        if nm == 'mac':  # recto + verso choisis d'un coup dans la galerie
            pg.set_input_files('#camIn', [d + '/f.jpg', d + '/b.jpg']); crop('recto'); pg.wait_for_timeout(1500); crop('verso')
        else:
            pg.set_input_files('#camIn', d + '/f.jpg'); crop('recto'); pg.wait_for_timeout(1500)
            ok(u + ' recto pris → verso', 'Verso' in pg.locator('#camSt').inner_text())
            pg.set_input_files('#camIn', d + '/b.jpg'); crop('verso')
        try: pg.wait_for_selector('.scanEt', timeout=45000)
        except Exception: pass
        rep = pg.locator('.scanEt').first
        ok(u + ' carte reconnue', 'Zapétrel' in pg.locator('#res .card').first.inner_text() if pg.locator('#res .card').count() else False)
        txt = rep.inner_text() if rep.count() else ''
        ok(u + ' note de gradation', 'NOTE DE GRADATION' in txt and '/10' in txt and 'Centrage' in txt and 'Coins' in txt, txt[:120])
        ok(u + ' usure forte → pas NM', 'État pour le rachat : NM' not in txt.replace('\n', ' '), txt[:200])
        ok(u + ' bouton photos d\'annonce ' + ('présent' if adm else 'absent (public)'), (pg.locator('[data-annscan]').count() > 0) == adm)
        if adm:  # photos d'annonce depuis la fiche du stock : recto + verso → 3 images prêtes pour Vinted
            try:
                pg.locator('[data-gclose]').filter(visible=True).first.click(timeout=1000)
            except Exception: pass
            pg.locator('#res .card [data-inv]').first.click(); pg.wait_for_timeout(300)
            pg.locator('[data-ranger]').first.click(); pg.wait_for_timeout(300)
            pg.click('#edAd'); pg.wait_for_timeout(200); pg.click('[data-adph]'); pg.wait_for_timeout(600)
            ok(u + ' annonce : viseur en mode annonce', '📸' in pg.locator('#camSt').inner_text() and 'Recto' in pg.locator('#camSt').inner_text())
            pg.set_input_files('#camIn', [d + '/f.jpg', d + '/b.jpg'])
            for _ in range(2):
                try: pg.wait_for_selector('#crop', timeout=15000); pg.click('#crop [data-cro]'); pg.wait_for_timeout(1200)
                except Exception: pass
            try: pg.wait_for_selector('.annG img', timeout=30000); pg.wait_for_timeout(400)
            except Exception: pass
            sz = pg.evaluate("Promise.all([...document.querySelectorAll('.annG img')].map(i=>i.decode().then(()=>i.naturalWidth+'x'+i.naturalHeight)))")
            ok(u + ' annonce : 4 photos 1080×1350 (recto, verso, coins recto, coins verso)', sz == ['1080x1350'] * 4, sz)
            pg.uncheck('#annCen'); pg.wait_for_timeout(800)
            ok(u + ' annonce : option centrage', pg.locator('.annG img').count() == 4 and not pg.is_checked('#annCen'))
            pg.click('#annAd'); pg.wait_for_timeout(300); ok(u + ' annonce : retour au texte', pg.locator('#adT').count() == 1)
            pg.evaluate("document.getElementById('invSheet').hidden=true")
        if nm == 'iphone':
            shot = pg.evaluate("""async ()=>{const S=window.__scanDbg,o=S.byId.get('sv06-075');let img;for(const u of S.photos({...S.imgObj(o),lang:'fr'},true)){try{img=await LAB.load(u);break}catch(e){}}
              const c=document.createElement('canvas');c.width=1170;c.height=2532;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,1170,2532);
              x.fillStyle='#09b1ba';x.fillRect(0,0,1170,180);x.fillStyle='#3b3f46';x.fillRect(0,260,1170,1300);x.drawImage(img,435,500,300,419);
              x.fillStyle='#222';x.font='bold 48px sans-serif';x.fillText('Carte Pokémon Zapétrel 12 €',60,1680);x.fillStyle='#09b1ba';x.fillRect(60,2300,1050,120);
              return [c.toDataURL('image/png'),[435,500,735,919]]}""")
            open(d + '/s.png', 'wb').write(base64.b64decode(shot[0].split(',')[1]))
            pg.evaluate("document.querySelector('#scanBtn').click()"); pg.wait_for_timeout(600)
            pg.set_input_files('#camIn', d + '/s.png')
            try:
                pg.wait_for_selector('#crop', timeout=15000)
                pts = pg.evaluate("[...document.querySelectorAll('#crop circle')].map(c=>[+c.getAttribute('cx'),+c.getAttribute('cy')])")
                box = pg.locator('#crop svg').bounding_box(); scale = box['width'] / 1170
                L, T, R2, B = [v * scale for v in shot[1]]
                err = max(abs(pts[0][0]-L), abs(pts[0][1]-T), abs(pts[2][0]-R2), abs(pts[2][1]-B)) / (B - T)
                ok(u + ' capture d\'écran : contour juste', err < .03, f'{err:.3f} {pts} attendu {[L,T,R2,B]}')
                # on déplace un coin au doigt puis « Rétablir »
                pg.mouse.move(box['x'] + pts[0][0], box['y'] + pts[0][1]); pg.mouse.down(); pg.mouse.move(box['x'] + pts[0][0] + 40, box['y'] + pts[0][1] + 30, steps=4)
                lv = pg.locator('#crop .cr-l').is_visible(); pg.mouse.up()
                p2 = pg.evaluate("[...document.querySelectorAll('#crop circle')].map(c=>[+c.getAttribute('cx'),+c.getAttribute('cy')])")
                ok(u + ' coin déplaçable + loupe', lv and abs(p2[0][0] - pts[0][0] - 40) < 3, p2[0])
                pg.click('#crop [data-crr]'); pg.click('#crop [data-cro]'); pg.wait_for_timeout(800)
                pg.click('[data-camskip]')
                pg.wait_for_function("[...document.querySelectorAll('.scanEt')].some(e=>/basse résolution/.test(e.innerText))", timeout=45000)
                ok(u + ' capture d\'écran : carte reconnue', 'Zapétrel' in pg.locator('#res .card').first.inner_text())
                t2 = pg.evaluate("[...document.querySelectorAll('.scanEt')].map(e=>e.innerText).find(t=>/basse résolution/.test(t))||''")
                ok(u + ' capture d\'écran : note + avertissement', 'NOTE DE GRADATION' in t2 and 'basse résolution' in t2, str(pg.locator('.scanEt').count()) + ' ' + t2[:300].replace(chr(10), ' '))
            except Exception as e:
                ok(u + ' capture d\'écran', False, str(e)[:150])
        ok(u + ' AUCUNE ERREUR JS', not errs, errs)
        c.close()
    b.close()
print('\n'.join(res))
ko = [r for r in res if r.startswith('KO')]
print(f'{len(res)-len(ko)}/{len(res)} tests OK')
sys.exit(1 if ko else 0)
