# Catégories : chaque série de chaque langue s'ouvre, avec toutes ses cartes, un nom lisible, et ses cartes s'ouvrent sur la bonne fiche.
import os, sys, time, json
from playwright.sync_api import sync_playwright
URL = os.environ.get('APP_URL', 'https://velkair.github.io/PokeAlex/')
px = os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy')
ADMIN_H = '6e8c78ff3e5ac0809a4a3c987c13c54367c4fcbb88c9368328587df3f49f21a9'
bad = []; tot = 0
with sync_playwright() as p:
    b = p.chromium.launch(proxy={'server': px, 'bypass': 'localhost,127.0.0.1'} if px else None)
    c = b.new_context(viewport={'width': 430, 'height': 932}); c.add_init_script("localStorage.setItem('fullApp','true');localStorage.setItem('admH',JSON.stringify('" + ADMIN_H + "'))")
    pg = c.new_page(); E = []; pg.on('pageerror', lambda e: 'access control' in str(e) or E.append(str(e)[:200]))
    pg.goto(URL + '?cat=' + str(time.time()), timeout=60000); pg.wait_for_timeout(5000)
    for lang in ['fr', 'en', 'ja']:
        pg.evaluate("l=>window.__audit.setLang(l,true)", lang); pg.wait_for_timeout(2500)
        exp = pg.evaluate("async()=>{const A=window.__audit;await A.loadDB();const n={};for(const o of A.byId.values())n[o.sid]=(n[o.sid]||0)+1;return Object.entries(n).map(([s,c])=>[s,c,A.setOf(s).n||''])}")
        pg.evaluate("document.querySelector('[data-cat=\"\"]')?.click()"); pg.wait_for_timeout(1200)
        listed = set(pg.evaluate("[...document.querySelectorAll('#gIn [data-cat]')].map(b=>b.dataset.cat).filter(Boolean)"))
        miss = [s for s, n, nm in exp if s not in listed]
        if miss: bad.append(f'{lang} : séries absentes de la liste : {miss[:10]}')
        noname = [s for s, n, nm in exp if not nm]
        if noname: bad.append(f'{lang} : séries sans nom : {noname[:10]}')
        k = 0
        for sid, n, nm in exp:
            if sid not in listed: continue
            tot += 1
            pg.evaluate("s=>document.querySelector('#gIn [data-cat=\"'+CSS.escape(s)+'\"]')?.click()", sid)
            try: pg.wait_for_function("s=>document.querySelector('#gIn .catCards')", arg=sid, timeout=8000)
            except Exception: pass
            got = pg.evaluate("document.querySelectorAll('#gIn .catCards [data-catc]').length")
            if got != n: bad.append(f'{lang} {sid} ({nm}) : {got} cartes affichées au lieu de {n}')
            if k % 25 == 0 and got:  # une carte sur la fiche : la bonne
                cid = pg.evaluate("(()=>{const b=document.querySelectorAll('#gIn .catCards [data-catc]');const x=b[Math.floor(b.length/2)];x.click();return x.dataset.catc})()")
                pg.wait_for_timeout(2500)
                shown = pg.evaluate("document.querySelector('#res .card')?.dataset.id")
                if shown != cid: bad.append(f'{lang} {sid} : carte {cid} ouvre {shown}')
                pg.evaluate("document.querySelector('[data-cat=\"\"]')?.click()"); pg.wait_for_timeout(900)
            else:
                pg.evaluate("document.querySelector('#gIn .catBack')?.click()"); pg.wait_for_timeout(250)
            k += 1
        print(lang, len(exp), 'séries vérifiées', flush=True)
    if E: bad.append('erreurs JS : ' + ' | '.join(E[:3]))
    b.close()
print('\n'.join(bad) or 'AUCUN PROBLÈME'); print('séries ouvertes :', tot)
sys.exit(1 if bad else 0)
