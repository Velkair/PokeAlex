# Photos difficiles (fond clair, pochette, table encombrée) : carte et coins trouvés sans rien placer à la main ; sinon photo seule, jamais bloqué.
import os, json, time, base64, tempfile
from playwright.sync_api import sync_playwright
URL = os.environ.get('APP_URL', 'https://velkair.github.io/PokeAlex/')
px = os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy')
ADMIN_H = '6e8c78ff3e5ac0809a4a3c987c13c54367c4fcbb88c9368328587df3f49f21a9'
SYN = open(os.path.join(os.path.dirname(__file__), 'scanlab', 'synth.js')).read()
SHOTS = os.environ.get('SHOTS'); R = []
import atexit; atexit.register(lambda: print('\n'.join(R)))
def ok(n, c, i=''): R.append(('OK ' if c else 'KO ') + n + (' — ' + str(i)[:1500] if i and not c else ''))
SHOOT = r"""async ([id,sd])=>{const S=window.__scanDbg,o=S.byId.get(id);for(const u of S.photos({...S.imgObj(o),lang:'fr'})){try{const im=await LAB.load(u);
  const ph=await LAB.photo(im,{seed:sd,W:1500,H:2000,scale:.5+(sd%5)*.08,q:.88,glare:sd%4===0?.5:0});return {j:ph.cv.toDataURL('image/jpeg',.9),c:ph.corners,bg:ph.bg}}catch(e){}}return null}"""
READY = "!document.querySelector('#splash')||document.querySelector('#splash').classList.contains('out')"
HARD = r"""async ([id,sd])=>{const S=window.__scanDbg,o=S.byId.get(id);for(const u of S.photos({...S.imgObj(o),lang:'fr'})){try{const im0=await LAB.load(u);let im=im0;
 const kind=sd%4; // 0 fond clair, 1 pochette, 2 encombré, 3 normal
 const ph=await LAB.photo(im,{seed:sd,W:1500,H:2000,scale:.5+(sd%5)*.08,q:.88,bg:kind===0?4:undefined,light:kind===0?.2:undefined,glare:sd%5===0?.5:0});const c=ph.cv,x=c.getContext('2d'),P=ph.corners,r=LAB.rng(sd+9);
 if(kind===1||kind===2){ // pochette : bords plastiques blancs autour, reflets
   const cx=P.reduce((a,p)=>a+p[0],0)/4,cy=P.reduce((a,p)=>a+p[1],0)/4,q=P.map(p=>[cx+(p[0]-cx)*1.09,cy+(p[1]-cy)*1.07]);x.fillStyle='rgba(255,255,255,.16)';x.strokeStyle='rgba(255,255,255,.6)';x.lineWidth=5;x.beginPath();q.forEach((p,i)=>i?x.lineTo(...p):x.moveTo(...p));x.closePath();x.fill();x.stroke()}
 if(kind===2){for(let n=0;n<14;n++){const s=n%4,a=P[s],b=P[(s+1)%4],t=r(),px=a[0]+(b[0]-a[0])*t,py=a[1]+(b[1]-a[1])*t,cx=750,cy=1000,dx=px-cx,dy=py-cy,l=Math.hypot(dx,dy);x.fillStyle=`hsl(${r()*360},45%,${30+r()*45}%)`;const w=120+r()*260;x.save();x.translate(px+dx/l*w*.52,py+dy/l*w*.52);x.rotate(r()*3);x.fillRect(-w/2,-w/3,w,w*.66);x.restore()}
 }
 return {j:c.toDataURL('image/jpeg',.9),c:P,kind}}catch(e){console.warn(e)}}return null}"""
with sync_playwright() as p:
    b = getattr(p, os.environ.get('ENGINE', 'chromium')).launch(proxy={'server': px, 'bypass': 'localhost,127.0.0.1'} if px else None)
    c = b.new_context(viewport={'width': 390, 'height': 844}, service_workers='block'); c.add_init_script("localStorage.setItem('grc',JSON.stringify({min:99999}));localStorage.setItem('admH',JSON.stringify('" + ADMIN_H + "'))")
    pg = c.new_page(); pg.set_default_timeout(60000); E = []; pg.on('pageerror', lambda e: 'access control' in str(e) or E.append(str(e)[:300]))
    pg.goto(URL + '?t=' + str(time.time()), timeout=90000); pg.wait_for_function(READY, timeout=30000); pg.add_script_tag(content=SYN)
    IDS = ['swsh11-161', 'swsh11-194', 'sm12-99', 'sv03.5-006', 'sv03.5-151']
    stock = pg.evaluate("""async ids=>{const S=window.__scanDbg;await S.loadDB();return ids.map((id,n)=>{const o=S.byId.get(id);return {k:id+'|fr|',id,lang:'fr',n:o.n,sid:o.sid,sn:o.sid,no:o.no,pr:String(o.no),lab:'',img:S.imgObj(o).image,price:5+n,pt:4e12,t:1000+n,q:1,et:'EX'}})}""", IDS)
    d = tempfile.mkdtemp(); files = []; cor = []
    for n, i in enumerate(IDS[:4]):
        s = pg.evaluate(HARD, [i, [902, 901, 900, 906][n]]); f = f'{d}/h{n}.jpg'; open(f, 'wb').write(base64.b64decode(s['j'].split(',')[1])); files.append(f); cor.append(s['c'])
    v = pg.evaluate("()=>{const c=document.createElement('canvas');c.width=900;c.height=1200;const x=c.getContext('2d');for(let i=0;i<400;i++){x.fillStyle=`hsl(${i*47%360},30%,${20+i*13%60}%)`;x.fillRect(i*131%900,i*197%1200,60+i%90,40+i%70)}return c.toDataURL('image/jpeg',.9)}")
    f = f'{d}/vide.jpg'; open(f, 'wb').write(base64.b64decode(v.split(',')[1])); files.append(f)
    pg.evaluate("i=>localStorage.setItem('inv',JSON.stringify(i))", stock); pg.goto(URL + '?t=' + str(time.time()), timeout=90000); pg.wait_for_function(READY, timeout=30000)
    try:
        pg.click('#nav button[data-t=ventes]'); pg.wait_for_timeout(300)
        with pg.expect_file_chooser() as fc: pg.click('.essPhG')
        fc.value.set_files(files); pg.wait_for_function("window.__vt.PHI&&__vt.PHI.busy===false", timeout=200000)
        Q = pg.evaluate("__vt.PHI.q.map(q=>({key:q.key||'',sure:!!q.sure,k:q.k||null,f1:q.f1}))")
        ok('4 photos difficiles : cartes reconnues', all(q['key'].startswith(i) and q['sure'] for q, i in zip(Q, IDS[:4])), Q)
        er = [max(((a[0] - z[0]) ** 2 + (a[1] - z[1]) ** 2) ** .5 for a, z in zip(q['k'], c_)) / ((c_[1][0] - c_[0][0]) ** 2 + (c_[1][1] - c_[0][1]) ** 2) ** .5 if q['k'] else 9 for q, c_ in zip(Q, cor)]
        ok('coins calés tout seuls', all(e < .04 for e in er), er); t = pg.inner_text('#gIn'); ok('jamais « place les 4 coins »', '4 coins' not in t and 'Contour incertain' not in t, t); ok('photo sans carte : pas annoncée sûre', not Q[4]['sure'], Q[4])
        if SHOTS: pg.screenshot(path=f'{SHOTS}/dur.png')
        pg.select_option('[data-phsel="4"]', IDS[4] + '|fr|'); pg.click('#phSave'); pg.wait_for_function("document.querySelector('#gSheet').hidden", timeout=120000)
        ok('5 photos enregistrées', pg.evaluate("__vt.inv.filter(i=>i.ph).length") == 5); pg.click('[data-essvt]'); pg.wait_for_timeout(300); pg.uncheck('#vtAll'); pg.check(f'.vtL input[value="{IDS[4]}|fr|"]'); pg.click('#vtGo'); pg.wait_for_selector('#vtPh .annT')
        L = pg.locator('#vtPh .annT span').all_inner_texts(); ok('sans coins sûrs : la photo seule', L == ['Photo'], L)
        pg.click('#gIn .close'); pg.wait_for_timeout(200)
        # mêmes photos une 2e fois : reprises tout de suite, même pile
        with pg.expect_file_chooser() as fc: pg.click('.essPhG')
        t0 = time.time(); fc.value.set_files(files[:4]); pg.wait_for_function("window.__vt.PHI&&__vt.PHI.busy===false", timeout=60000); ok('reprise sans tout recalculer', time.time() - t0 < 6 and pg.evaluate("__vt.PHI.pile") == 'new' and pg.evaluate("__vt.PHI.q.every(q=>q.sure&&q.k)"), (time.time() - t0, pg.evaluate("__vt.PHI.pile")))
        pg.click('#gIn .close'); pg.wait_for_timeout(200)
        # glisser les photos sur la page (Mac)
        pg.evaluate("async u=>{const b=await (await fetch(u)).blob(),d=new DataTransfer();d.items.add(new File([b],'glisse.jpg',{type:'image/jpeg'}));document.body.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:d}))}", 'data:image/jpeg;base64,' + base64.b64encode(open(files[2], 'rb').read()).decode())
        pg.wait_for_function("window.__vt.PHI&&__vt.PHI.q.length===1&&__vt.PHI.busy===false", timeout=60000); ok('glisser-déposer', pg.evaluate("__vt.PHI.q[0].key").startswith(IDS[2]))
    except Exception as e: ok('test terminé', False, repr(e))
    ok('AUCUNE ERREUR JS', not E, E); b.close()
print(f"{sum(r.startswith('OK') for r in R)}/{len(R)} tests OK")
raise SystemExit(0 if R and all(r.startswith('OK') for r in R) else 1)
