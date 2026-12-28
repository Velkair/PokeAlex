# Audit d'exactitude : la bonne carte pour chaque numéro tapé, et un prix cohérent avec la source (Cardmarket).
# Un écart ici peut faire acheter une carte trop cher : tout résultat « CRITIQUE » bloque la mise en ligne.
import os, sys, time, json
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
N = int(os.environ.get('AUDIT_N', '400')); NP = int(os.environ.get('AUDIT_NP', '40'))
ADMIN_H = '6e8c78ff3e5ac0809a4a3c987c13c54367c4fcbb88c9368328587df3f49f21a9'
JS = r"""async ([lang,N,NP])=>{const A=window.__audit;A.setLang(lang,true);await A.loadDB();const DB=A.DB,out={lang,n:0,miss:[],wrong1:[],amb:0,ambMax:0,ambEx:[],price:[],pchk:0};
 let s=12345;const rnd=()=>(s=(s*1103515245+12345)%2147483648)/2147483648;
 const ids=DB.cards.map(c=>c[0]),pick=[];if(N>=ids.length){pick.push(...ids);for(let i=pick.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[pick[i],pick[j]]=[pick[j],pick[i]]}}else for(let i=0;i<N;i++)pick.push(ids[Math.floor(rnd()*ids.length)]);
 const strip=x=>String(x).replace(/<[^>]+>/g,'').trim();
 for(const id of pick){const o=A.byId.get(id);if(!o)continue;const q=strip(A.printed(o.no,o.sid)).split(/\s/)[0];const qp=A.parse(q);out.n++;
   if(!qp){out.skip=(out.skip||0)+1;continue} // carte sans numéro tapable (Zarbi « C », vieilles japonaises « sans numéro ») : recherche par nom
   const hits=A.find(qp);if(!hits.some(h=>h.id===id)){out.miss.push([id,q,hits.slice(0,3).map(h=>h.id).join(',')]);continue}
   if(hits.length>1){out.amb++;out.ambMax=Math.max(out.ambMax,hits.length);if(out.ambEx.length<6)out.ambEx.push([q,hits.map(h=>h.id).slice(0,5).join(',')])}}
 // prix : cohérence avec les valeurs Cardmarket brutes de la même version
 for(const id of pick.slice(0,NP)){const o=A.byId.get(id);let v;try{v=await A.fetchCard(id,lang)}catch(e){continue}if(!v?.d)continue;const st=A.makeState(v.d),va=st.vs[st.sel],d=A.decide(va,st);if(!d||!(d.price>0))continue;out.pchk++;
   const cm=v.d.pricing?.cardmarket||{},sf=va?.sfx||'',xs=['avg','low','trend','avg1','avg7','avg30'].map(k=>cm[k+sf]).filter(x=>x>0);
   const nameOk=!o.n||!v.d.name||v.d.name===o.n||v.d.tname;
   const pct=A.buyPctV('NM',d.price),mx=A.bidAt(d.price,pct),T=(A.grid.tiers||[]).filter(t=>d.price<t.max).sort((a,b)=>a.max-b.max)[0],ep=T?Math.round(T.pct*A.grid.buy.NM/A.grid.buy.NM):A.grid.buy.NM;
   const revDef=va?.type==='reverse'&&st.vs.some(x=>x.type!=='reverse'&&(x.cm||x.est!=null));const lo=xs.length?Math.min(...xs):null,hi=xs.length?Math.max(...xs):null,off=xs.length&&(d.price<lo*.6||d.price>hi*1.4);
   if(revDef||off||!nameOk||mx>d.price||Math.abs(pct-ep)>0.5)out.price.push({id,q:strip(A.printed(o.no,o.sid)),name:o.n,api:v.d.name,price:d.price,conf:d.conf,src:xs.map(x=>+x.toFixed(2)),sfx:sf,max:mx,pct,ep,why:(d.why||'').slice(0,90),flags:[revDef?'reverse par défaut':'',off?'prix hors source':'',nameOk?'':'nom différent',mx>d.price?'max > prix':'',Math.abs(pct-ep)>0.5?'% incohérent':''].filter(Boolean)})}
 return out}"""
crit = 0
with sync_playwright() as p:
    b = p.chromium.launch(proxy={'server': px, 'bypass': 'localhost,127.0.0.1'} if px else None)
    c = b.new_context(viewport={'width': 1300, 'height': 900}); c.add_init_script("localStorage.setItem('fullApp','true');localStorage.setItem('admH',JSON.stringify('" + ADMIN_H + "'))")
    pg = c.new_page(); pg.goto(URL + '?audit=' + str(time.time()), timeout=60000); pg.wait_for_timeout(5000)
    for lang in ['fr', 'en', 'ja']:
        r = pg.evaluate(JS, [lang, N, NP])
        bad = [x for x in r['price'] if any(f in ('nom différent', 'max > prix', '% incohérent', 'reverse par défaut') for f in x['flags']) or (('prix hors source' in x['flags']) and x['conf'] not in ('faible',))]
        # AUDIT_SOFT_PRICE=1 (mise en ligne de nuit) : une anomalie de prix venant des données est signalée sans bloquer les nouveaux prix
        crit += len(r['miss']) + (0 if os.environ.get('AUDIT_SOFT_PRICE') else len(bad))
        print(f"== {lang} : {r['n']} numéros testés ({r.get('skip',0)} sans numéro tapable) · introuvables {len(r['miss'])} · ambigus {r['amb']} (max {r['ambMax']} cartes) · prix vérifiés {r['pchk']} · alertes prix {len(r['price'])} dont critiques {len(bad)}")
        for x in r['miss'][:15]: print('  CRITIQUE numéro → carte absente :', x)
        for x in r['ambEx']: print('  ambigu :', x)
        for x in r['price'][:20]: print('  ' + ('CRITIQUE ' if x in bad else 'à surveiller ') + json.dumps(x, ensure_ascii=False))
    # contrôle à l'écran (comme un vrai utilisateur) sur des numéros sans ambiguïté
    pg.evaluate("window.__audit.setLang('fr',true)"); pg.wait_for_timeout(1500)
    sample = pg.evaluate("""async()=>{const A=window.__audit;await A.loadDB();const out=[];let s=777;const r=()=>(s=(s*1103515245+12345)%2147483648)/2147483648;
      for(let i=0;i<400&&out.length<int_n;i++){const c=A.DB.cards[Math.floor(r()*A.DB.cards.length)],o=A.byId.get(c[0]);const q=String(A.printed(o.no,o.sid)).replace(/<[^>]+>/g,'');const qp=A.parse(q);if(qp&&A.find(qp).length===1)out.push([o.id,q,o.n])}return out}""".replace('int_n', os.environ.get('AUDIT_UI', '20')))
    for cid, q, nm in sample:
        pg.keyboard.press('Escape')
        for ch in q: pg.keyboard.press(ch)
        pg.keyboard.press('Enter')
        try: pg.wait_for_function("(()=>{const c=document.querySelector('#res .card .dec, #res .card .msg, #res .msg');return c&&!/Chargement/.test(c.textContent)})()", timeout=20000)
        except Exception: pass
        pg.wait_for_timeout(300)
        got = pg.evaluate("(()=>{const c=document.querySelector('#res .card');if(!c)return null;const t=c.querySelector('.dec')?.innerText||'';return {id:c.dataset.id,nm:c.querySelector('.nm')?.textContent||'',t}})()")
        exp = pg.evaluate("async id=>{const A=window.__audit,v=await A.fetchCard(id,'fr');if(!v?.d)return null;const st=A.makeState(v.d),d=A.decide(st.vs[st.sel],st);return d?{p:d.price.toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2}),mx:A.bidAt(d.price,A.buyPctV('NM',d.price)).toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2})}:null}", cid)
        if not got or got['id'] != cid:
            crit += 1; print('  CRITIQUE écran : ' + q + ' → ' + str(got and got['id']) + ' au lieu de ' + cid)
        elif exp and (exp['p'] not in got['t'] or exp['mx'] not in got['t']):
            crit += 1; print('  CRITIQUE écran : prix affiché ≠ prix calculé pour ' + q, exp, got['t'][:120].replace('\n', ' '))
    # numéros partagés : la bonne carte doit toujours être proposée à l'écran (carte principale ou liste « compare la photo »)
    amb = pg.evaluate("""async()=>{const A=window.__audit;const out=[];let s=4242;const r=()=>(s=(s*1103515245+12345)%2147483648)/2147483648;
      for(let i=0;i<3000&&out.length<int_n;i++){const c=A.DB.cards[Math.floor(r()*A.DB.cards.length)],o=A.byId.get(c[0]);const q=String(A.printed(o.no,o.sid)).replace(/<[^>]+>/g,'');const qp=A.parse(q);if(qp&&A.find(qp).length>1)out.push([o.id,q])}
      const big=A.DB.cards.map(c=>A.byId.get(c[0])).find(o=>{const q=String(A.printed(o.no,o.sid)).replace(/<[^>]+>/g,'');const qp=A.parse(q);return qp&&A.find(qp).length>12});
      if(big)out.push([big.id,String(A.printed(big.no,big.sid)).replace(/<[^>]+>/g,'')]);return out}""".replace('int_n', os.environ.get('AUDIT_UI', '20')))
    for cid, q in amb:
        pg.keyboard.press('Escape')
        for ch in q: pg.keyboard.press(ch)
        pg.keyboard.press('Enter'); pg.wait_for_timeout(1200)
        ids = pg.evaluate("[...document.querySelectorAll('#res .card[data-id],#res [data-pick]')].map(e=>e.dataset.id||e.dataset.pick)")
        if cid not in ids: crit += 1; print('  CRITIQUE écran : ' + q + ' → ' + cid + ' absente de la liste (' + str(len(ids)) + ' cartes)')
    print(f'== écran : {len(sample)} numéros tapés au clavier vérifiés + {len(amb)} numéros partagés par plusieurs cartes')
    b.close()
print('CRITIQUES :', crit); sys.exit(1 if crit else 0)
