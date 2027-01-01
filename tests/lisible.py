# Lisibilité : aucun texte presque invisible, dans les 2 styles × clair / sombre, sur iPhone et Mac.
import os, json
from playwright.sync_api import sync_playwright
URL = os.environ.get('APP_URL', 'https://velkair.github.io/PokeAlex/')
px = os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy')
H = '6e8c78ff3e5ac0809a4a3c987c13c54367c4fcbb88c9368328587df3f49f21a9'
B = {'t': 1, 'u': 1, 'q': 1, 'lang': 'fr', 'img': None, 'price': 1, 'pt': 4e12, 'et': 'NM', 'lab': ''}
I = lambda id, n, **x: {**B, 'k': f"fr|{id}|{x.get('st', '')}", 'id': id, 'sid': id.rsplit('-', 1)[0], 'n': n, 'no': id.rsplit('-', 1)[1], 'pr': id.rsplit('-', 1)[1] + '/196', 'sn': 'Origine Perdue', **x}
D = 1798552682000
INV = [I('swsh11-049', 'Kyurem VMAX', paid=2, pub={'v': 1}, st='vente'), I('swsh11-050', 'Autre', paid=1, pe=1), I('swsh11-051', 'Trois'), I('swsh11-052', 'Quatre', st='vendu', sp=3, sh='pack', d=D, lotv='L1', buyer='lea', pos=18, plat='Vinted'), I('swsh11-053', 'Cinq', st='vendu', sp=3, sh='pack', d=D, lotv='L1', buyer='lea', plat='Vinted'), I('swsh11-054', 'Six', st='vendu', sp=3, paid=1, sh='sent', d=D, plat='Vinted')]
JS = r"""()=>{const P=s=>{const c=document.createElement('canvas');c.width=c.height=1;const x=c.getContext('2d',{willReadFrequently:true});x.fillStyle=s;x.fillRect(0,0,1,1);const d=x.getImageData(0,0,1,1).data;return [d[0],d[1],d[2],d[3]/255]};
const lum=c=>{const f=c.slice(0,3).map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*f[0]+.7152*f[1]+.0722*f[2]},mix=(a,b)=>[0,1,2].map(i=>a[i]*a[3]+b[i]*(1-a[3])).concat(1);
const out=[];for(const e of document.querySelectorAll('body *')){const t=[...e.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent.trim()).join('');if(!t||!/[A-Za-zÀ-ÿ0-9]/.test(t))continue;const r=e.getBoundingClientRect();if(r.width<4||r.height<4||r.bottom<0||r.top>innerHeight||r.right<0||r.left>innerWidth)continue;const at=document.elementFromPoint(Math.min(innerWidth-1,Math.max(0,r.left+r.width/2)),Math.min(innerHeight-1,Math.max(0,r.top+r.height/2)));if(!at||!(e.contains(at)||at.contains(e)))continue;
 let op=1,bg=[],skip=false;for(let p=e;p;p=p.parentElement){const s=getComputedStyle(p);if(s.visibility==='hidden'||s.display==='none')skip=true;op*=+s.opacity;const im=s.backgroundImage;if(im!=='none'&&p!==document.body&&p!==document.documentElement){const m=im.match(/rgba?\([^)]*\)/);if(m)bg.push(P(m[0]));else skip=true}const c=P(s.backgroundColor);if(c[3]>0)bg.push(c);if(bg.length&&bg[bg.length-1][3]>.98)break}if(skip||op<.35)continue;
 if(e.disabled||e.closest(':disabled'))continue;let b=document.documentElement.dataset.theme==='light'?[243,244,248,1]:[11,16,34,1];for(const c of bg.reverse())b=mix(c,b);const s=getComputedStyle(e),f=P(s.webkitTextFillColor||s.color);f[3]*=op;const c=mix(f,b),a=lum(c),z=lum(b),k=(Math.max(a,z)+.05)/(Math.min(a,z)+.05);if(k<2)out.push([+k.toFixed(2),t.slice(0,28),e.tagName+'.'+String(e.className).slice(0,20)+' < '+(e.parentElement.id||e.parentElement.className)])}return out}"""
KO = 0; E = []; SH = os.environ.get('SHOTS')
with sync_playwright() as p:
    b = p.chromium.launch(proxy={'server': px, 'bypass': 'localhost,127.0.0.1'} if px else None)
    for nm, vp in (('iphone', (390, 844)), ('mac', (1280, 800))):
        for skin in ('ca', 'classic'):
            for th in ('light', 'dark'):
                c = b.new_context(service_workers='block', viewport={'width': vp[0], 'height': vp[1]}); c.add_init_script(f"if(!localStorage.getItem('z')){{localStorage.setItem('z','1');localStorage.setItem('admH',JSON.stringify('{H}'));localStorage.setItem('skin','\"{skin}\"');localStorage.setItem('theme','\"{th}\"');localStorage.setItem('inv',{json.dumps(json.dumps(INV))})}}")
                g = c.new_page(); g.on('pageerror', lambda e: 'access control' in str(e) or E.append(str(e)[:200])); g.goto(URL); g.wait_for_function("window.__vt&&!document.querySelector('#splash')", timeout=60000)
                def vu(n):
                    global KO
                    g.wait_for_timeout(150)
                    # on mesure l'écran posé, jamais un fondu en cours (les animations sans fin ne comptent pas)
                    g.wait_for_function("document.getAnimations().every(a=>a.playState!=='running'||a.effect?.getComputedTiming().endTime===Infinity)", timeout=20000); L = g.evaluate(JS)
                    if SH and n == 'à faire': g.screenshot(path=f'{SH}/lis-{nm}-{skin}-{th}.png')
                    if L: KO += len(L); print('KO', nm, skin, th, n, L[:6])
                vu('recherche'); T = lambda t: g.click(f'#nav button[data-t={t}]')
                T('inv'); vu('stock')
                for s, n in (('[data-cmo]', 'cardmarket'), ('[data-pdv]', 'prix achat'), ('[data-esslot=buy]', 'lot achat')): g.click(s); vu(n); g.click('#gIn [data-gclose]')
                T('ventes')
                for v, n in (('todo', 'à faire'), ('on', 'en cours'), ('done', 'vendues')): g.click(f'[data-essm="vm:{v}"]'); vu(n)
                g.click('[data-essm="vm:on"]')
                for s, n in (('[data-vsales]', 'ventes vinted'), ('[data-lots]', 'idées de lots'), ('[data-reps]', 'réponses')): g.click(s); vu(n); g.click('#gIn [data-gclose]')
                T('bilan'); vu('bilan'); T('reglages'); vu('réglages'); c.close()
    b.close()
print('Lisibilité :', 'OK' if not KO else f'{KO} textes trop pâles', '·', 'AUCUNE ERREUR JS' if not E else E)
raise SystemExit(bool(KO or E))
