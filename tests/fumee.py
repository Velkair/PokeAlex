# Contrôle rapide du site avec les VRAIES données du jour, avant chaque mise en ligne. Aucun appel extérieur : le résultat ne dépend que du site.
import os
from playwright.sync_api import sync_playwright
URL = os.environ['APP_URL']; E = []; KO = []
def ok(n, c, i=''): print('OK' if c else 'KO', n, '' if c else str(i)[:200]); c or KO.append(n)
with sync_playwright() as p:
    b = p.chromium.launch()
    for nm, vp in (('iphone', (390, 844)), ('mac', (1280, 800))):
        c = b.new_context(viewport={'width': vp[0], 'height': vp[1]}, service_workers='block', locale='fr-FR', timezone_id='Europe/Paris')
        c.route(lambda u: 'localhost' not in u, lambda r: r.abort()); g = c.new_page(); g.set_default_timeout(60000); g.on('pageerror', lambda e: E.append(str(e)[:200])); g.goto(URL)
        g.wait_for_function("window.__audit&&!document.querySelector('#splash')")
        for l, mini in (('fr', 18000), ('ja', 20000), ('en', 15000)):
            r = g.evaluate("""async([l,prix])=>{const A=__audit;A.setLang(l,true);await A.loadDB();const C=A.DB.cards,S=prix?C.filter((c,i)=>i%Math.floor(C.length/60)===0):[];
              const P=await Promise.all(S.map(async c=>{try{const v=await A.fetchCard(c[0],l);if(!v?.d)return 0;const s=A.makeState(v.d);return A.decide(s.vs[s.sel],s)?.price>0?1:0}catch(e){return 0}}));return {c:C.length,pr:P.reduce((a,x)=>a+x,0),n:S.length}}""", [l, nm == 'mac'])
            ok(f'{nm} {l} : {r["c"]} cartes', r['c'] >= mini, r)
            if r['n']: ok(f'{nm} {l} : prix affichables ({r["pr"]}/{r["n"]})', r['pr'] >= 12, r)
        ok(nm + ' rien ne dépasse', g.evaluate("document.documentElement.scrollWidth<=innerWidth+1")); c.close()
    b.close()
ok('AUCUNE ERREUR JS', not E, E)
raise SystemExit(bool(KO))
