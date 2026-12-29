# Robot d'exploration : clique sur chaque bouton visible de chaque onglet (créateur, public, vue client),
# sur iPhone et Mac, Chrome et Safari (WebKit), et relève toute erreur JavaScript ou écran cassé.
import json, os, re, sys, time
from playwright.sync_api import sync_playwright
# SKIN=classic|ca : force le style de l'appli dans tous les contextes de test
_SK = __import__('os').environ.get('SKIN')
if _SK:
    from playwright.sync_api._generated import Browser as _B
    _nc = _B.new_context
    def _ncs(self, *a, **k):
        c = _nc(self, *a, **k); c.add_init_script("localStorage.setItem('skin',JSON.stringify('%s'))" % _SK); return c
    _B.new_context = _ncs

URL = os.environ.get('APP_URL', 'https://velkair.github.io/PokeAlex/')
px = os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy')
ADMIN_H = '6e8c78ff3e5ac0809a4a3c987c13c54367c4fcbb88c9368328587df3f49f21a9'
SEED = open(os.environ.get('INV_SEED', os.path.join(os.path.dirname(__file__), 'inv_seed.js'))).read()
ENGINES = os.environ.get('ENGINES', 'chromium,webkit').split(',')
SKIP = re.compile(r'suppr|effac|réinit|reinit|vider|tout retirer|déconnect|oublier|supprimer|🗑|annuler la vente|restaurer|importer|réparer', re.I)
TABS = ['recherche', 'inv', 'ventes', 'marche', 'bilan', 'reglages']
problems = []; clicks = 0; dead = []
SIG_JS = "(()=>{const h=document.body.innerHTML;let x=0;for(let i=0;i<h.length;i+=7)x=(x*31+h.charCodeAt(i))|0;return [h.length,x,window.__op,location.hash,document.activeElement?.id||'',(document.querySelector('.toast,#toast')?.textContent||'')].join('|')})()"
SKIPEFF = re.compile(r'^$|^[0-9]$|^00$|^C$|^/$', re.I)

LIST_JS = r"""()=>{
 const vis=e=>{const r=e.getBoundingClientRect();if(r.width<4||r.height<4)return false;const s=getComputedStyle(e);if(s.visibility==='hidden'||s.pointerEvents==='none'||+s.opacity===0)return false;
   const x=Math.min(Math.max(r.left+r.width/2,1),innerWidth-1),y=Math.min(Math.max(r.top+r.height/2,1),innerHeight-1);if(r.bottom<0||r.top>innerHeight)return true;const h=document.elementFromPoint(x,y);return !!h&&(h===e||e.contains(h)||h.contains(e))};
 const out=[];let i=0;
 for(const e of document.querySelectorAll('button,a[href^="#"],[role=button],.chip,summary,label.sw,[data-k],[data-s],[data-hgo],[data-go]')){
   if(e.closest('#nav'))continue; if(!vis(e))continue; if(e.disabled)continue;
   const t=(e.innerText||e.getAttribute('aria-label')||e.title||'').trim().replace(/\s+/g,' ').slice(0,50);
   e.dataset.crawl=++i; out.push({i,t,tag:e.tagName,cls:(e.className||'').toString().slice(0,40)});
 }
 return out}"""

def run(pw, engine, vp, nm, role):
    def sig():
        try: return pg.evaluate(SIG_JS)
        except Exception: pg.wait_for_timeout(2500); return 'nav0'
    global clicks
    b = getattr(pw, engine).launch(proxy={'server': px, 'bypass': 'localhost,127.0.0.1'} if px else None)
    ctx = b.new_context(viewport={'width': vp[0], 'height': vp[1]}, has_touch=vp[0] < 600, accept_downloads=True, service_workers='block')
    if role != 'public': ctx.add_init_script("localStorage.setItem('fullApp','" + ('false' if os.environ.get('SIMPLE') else 'true') + "');localStorage.setItem('admH',JSON.stringify('" + ADMIN_H + "'))")
    if role == 'client': ctx.add_init_script("sessionStorage.setItem('client','1')")
    ctx.add_init_script(SEED)
    ctx.add_init_script("window.__op=0;window.open=()=>{window.__op++;return null};navigator.share=undefined;window.print=()=>{window.__op++};")
    ctx.add_init_script("""(()=>{const t=Date.now()-3*864e5;if(!localStorage.getItem('xseed')){localStorage.setItem('xseed','1');
      const inv=JSON.parse(localStorage.getItem('inv')||'[]');inv.unshift({k:'v|1|x',id:'sv03.5-199',lang:'fr',n:'Dracaufeu-ex',sid:'sv03.5',sn:'151',no:'199',pr:'199/165',price:280,paid:150,q:1,st:'vendu',sp:300,fee:15,plat:'Vinted',d:t,t,u:t,sh:'pack',sht:{pack:t},buyer:'Léo'});
      localStorage.setItem('inv',JSON.stringify(inv));const w=JSON.parse(localStorage.getItem('wish')||'[]');w.push({k:'c|1',id:'sv03.5-199',lang:'fr',n:'Dracaufeu-ex',pr:'199/165',t,u:t,cli:{name:'Léo',ct:'0612345678'}});localStorage.setItem('wish',JSON.stringify(w));
      localStorage.setItem('lot',JSON.stringify([{k:'fr|sv03.5-199|',id:'sv03.5-199',lang:'fr',n:'Dracaufeu-ex',sid:'sv03.5',sn:'151',no:'199',pr:'199/165',price:280,q:1,et:'NM',offer:200}]))}})()""")
    ctx.route(re.compile(r'ntfy\.sh|wa\.me|mailto:|vinted\.|ebay\.|cardmarket\.'), lambda r: r.abort())
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.on('dialog', lambda d: d.dismiss())
    pg.on('popup', lambda p: p.close())
    tag = f'{engine}/{nm}/{role}'
    pg.goto(URL + '?crawl=' + str(time.time()), timeout=60000)
    pg.wait_for_function("!document.querySelector('#splash')||document.querySelector('#splash').classList.contains('out')", timeout=25000)
    pg.wait_for_timeout(1500)
    if errs: problems.append(f'{tag} démarrage: {errs[:2]}'); errs.clear()
    # on charge une carte pour avoir la fiche
    def reset(tab):
        pg.evaluate("()=>{document.querySelectorAll('[data-gclose]').forEach(b=>{if(b.offsetParent)b.click()});document.querySelectorAll('dialog[open]').forEach(d=>d.close())}")
        pg.keyboard.press('Escape')
        if pg.url.split('#')[0].split('?')[0] != URL.split('?')[0]:
            pg.goto(URL, timeout=60000); pg.wait_for_timeout(1500)
        b2 = pg.locator(f'#nav button[data-t={tab}]')
        if b2.count() and b2.first.is_visible():
            try: b2.first.click(timeout=2500)
            except Exception:
                top = pg.evaluate("()=>{const b=document.querySelector('#nav button[data-t=%s]').getBoundingClientRect();const h=document.elementFromPoint(b.left+b.width/2,b.top+b.height/2);return h?(h.id||'')+' '+h.className+' '+(h.closest('[id]')||{}).id:'?'}" % tab)
                problems.append(f'{tag} [{tab}] nav bloquée par: {top} (dernier clic: {last[0]})')
                pg.goto(URL, timeout=60000); pg.wait_for_timeout(1500); b2.first.click(timeout=5000)
            pg.wait_for_timeout(250)
        return b2.count() and b2.first.is_visible()
    last=['']
    for tab in TABS:
        if not reset(tab): continue
        if tab == 'recherche':
            pg.keyboard.press('Escape')
            for ch in '199/165': pg.keyboard.press(ch)
            pg.keyboard.press('Enter'); pg.wait_for_timeout(2500)
        seen = set(); rounds = 0
        while rounds < 3:
            rounds += 1
            items = pg.evaluate(LIST_JS)
            todo = [it for it in items if (it['t'], it['cls']) not in seen]
            if not todo: break
            for it in todo[:90]:
                key = (it['t'], it['cls']); seen.add(key)
                if SKIP.search(it['t']): continue
                reset(tab)
                if tab == 'recherche' and not pg.locator('#res .card').count():
                    pg.keyboard.press('Escape')
                    for ch in '199/165': pg.keyboard.press(ch)
                    pg.keyboard.press('Enter'); pg.wait_for_timeout(2000)
                items2 = pg.evaluate(LIST_JS)
                m = [x for x in items2 if (x['t'], x['cls']) == key]
                if not m: continue
                try:
                    before = sig(); last[0]=tab+':'+it['t']; pg.locator(f'[data-crawl="{m[0]["i"]}"]').click(timeout=1500, force=True); clicks += 1
                except Exception as e:
                    continue
                pg.wait_for_timeout(350)
                try: after = pg.evaluate(SIG_JS)
                except Exception:
                    after = 'nav'; pg.wait_for_timeout(2500)
                if after == before and not SKIPEFF.search(it['t']): dead.append(f"{tag} [{tab}] « {it['t']} »")
                # deuxième niveau : boutons apparus dans une feuille ouverte
                sub = pg.evaluate(LIST_JS)
                newb = [x for x in sub if (x['t'], x['cls']) not in seen and not SKIP.search(x['t'])][:40]
                for x in newb:
                    try:
                        last[0]=tab+':'+it['t']+'>'+x['t']; pg.locator(f'[data-crawl="{x["i"]}"]').click(timeout=800, force=True); clicks += 1; pg.wait_for_timeout(200)
                    except Exception: pass
                    if errs: problems.append(f'{tag} [{tab}] « {it["t"]} » → « {x["t"]} » : {errs[0]}'); errs.clear()
                errs[:]=[e for e in errs if 'access control checks' not in e]
                if errs: problems.append(f'{tag} [{tab}] « {it["t"]} » : {errs[0]}'); errs.clear()
                if 'chrome-error' in pg.url or pg.locator('body').inner_text().strip() == '':
                    problems.append(f'{tag} [{tab}] « {it["t"]} » : page blanche/erreur')
    b.close()

with sync_playwright() as pw:
    combos = []
    for eng in ENGINES:
        combos += [(eng, (430, 932), 'iphone', 'admin'), (eng, (1300, 900), 'mac', 'admin'), (eng, (430, 932), 'iphone', 'public'), (eng, (430, 932), 'iphone', 'client')]
    only = os.environ.get('ONLY')
    for c in combos:
        if only and only not in '/'.join([c[0], c[2], c[3]]): continue
        t0 = time.time()
        try: run(pw, *c)
        except Exception as e: problems.append(f'{c[0]}/{c[2]}/{c[3]} plantage du robot : {str(e)[:200]}')
        print(f'{c[0]}/{c[2]}/{c[3]} fini en {time.time()-t0:.0f}s, clics cumulés {clicks}', flush=True)
print('\n'.join(problems) or 'AUCUN PROBLÈME'); print('BOUTONS SANS EFFET VISIBLE (' + str(len(dead)) + ') :'); print('\n'.join(sorted(set(dead))))
print('clics', clicks)
