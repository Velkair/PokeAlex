# Sauvegarde réimportée : les gradées et les exemplaires séparés gardent leur ligne, les doublons déjà présents disparaissent.
import os, json, time
from playwright.sync_api import sync_playwright
URL = os.environ.get('APP_URL', 'https://velkair.github.io/PokeAlex/')
px = os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy')
H = '6e8c78ff3e5ac0809a4a3c987c13c54367c4fcbb88c9368328587df3f49f21a9'
R = []
def ok(n, c, i=''): R.append(('OK ' if c else 'KO ') + n + (' — ' + str(i)[:300] if not c else ''))
B = {'t': 1, 'u': 1, 'q': 1, 'lang': 'fr', 'sid': 'svp', 'sn': '', 'pr': '', 'img': None, 'price': 1, 'pt': 4e12, 'et': 'NM'}
G = lambda k, c, **x: {**B, 'k': k, 'id': 'svp-176', 'n': 'Noctali-ex', 'no': '176', 'lab': 'PSA 9', 'gr': {'co': 'PSA', 'n': '9', 'cert': c}, **x}
INV = [G('fr|svp-176|PSA 9#a', '111'), G('fr|svp-176|PSA 9', '111'), G('fr|svp-176|PSA 9#b', '222'), G('fr|svp-176|PSA 9#c', ''), G('fr|svp-176|PSA 9#d', ''),
       {**B, 'k': 'fr|svp-175|', 'id': 'svp-175', 'n': 'Mentali-ex', 'no': '175', 'lab': ''}, {**B, 'k': 'fr|svp-175|#p1', 'id': 'svp-175', 'n': 'Mentali-ex', 'no': '175', 'lab': ''}]
with sync_playwright() as p:
    b = p.chromium.launch(proxy={'server': px, 'bypass': 'localhost,127.0.0.1'} if px else None); c = b.new_context(service_workers='block')
    c.add_init_script("localStorage.setItem('grc',JSON.stringify({min:99999}));localStorage.setItem('admH',JSON.stringify('" + H + "'))")
    g = c.new_page(); E = []; g.on('pageerror', lambda e: 'access control' in str(e) or E.append(str(e)[:200]))
    go = lambda: (g.goto(URL + '?t=' + str(time.time())), g.wait_for_function("window.__vt", timeout=60000), g.wait_for_timeout(500))
    go(); g.evaluate("i=>localStorage.setItem('inv',JSON.stringify(i))", INV); go()
    K = lambda: sorted(g.evaluate("__vt.inv.map(i=>i.k)"))
    want = sorted(i['k'] for i in INV if i['k'] != 'fr|svp-176|PSA 9')
    ok('même certificat = une seule ligne, sans certificat = rien de supprimé', K() == want, K())
    g.evaluate("i=>__vt.invImport(new File([JSON.stringify({inv:i})],'s.json'))", [i for i in INV if i['k'] in want]); g.wait_for_timeout(300)
    ok('réimporter la sauvegarde ne crée aucun double', K() == want, K())
    # une carte déjà en ligne ne réclame plus de photo, nulle part
    g.evaluate("()=>{const L=JSON.parse(localStorage.getItem('inv'));L.find(i=>i.k==='fr|svp-175|').pub={v:Date.now()};localStorage.setItem('inv',JSON.stringify(L))}"); go()
    g.click('#nav button[data-t=ventes]'); g.click('[data-essm="vm:todo"]'); g.wait_for_timeout(300)
    ok('seules les cartes pas en ligne sont comptées', '1 carte sans photo' in g.inner_text('.essPhG'), g.inner_text('.essPhG'))
    g.click('[data-essm="vm:on"]'); g.wait_for_timeout(200); ok('la carte en ligne ne demande rien', g.locator('#iList .phMiss').count() == 0 and 'sans photo' not in g.inner_text('#iList'), g.inner_text('#iList'))
    g.click('[data-k="fr|svp-175|"] [data-edit]'); g.wait_for_timeout(400); ok('fiche en ligne sans demande de photo', g.locator('#invEd').is_visible() and g.locator('#invEd .edPh').count() == 0 and g.locator('#invEd .lnk[data-phgal]').count() == 1)
    # titres acceptés par Vinted : aucun caractère japonais, pas trop de majuscules
    T = lambda o: g.evaluate("o=>__vt.adText(o,'vinted')", {**B, 'k': 'x', **o})['title']
    for o, w in [({'lang': 'ja', 'sid': 'M2a', 'n': 'オーガポン みどりのめんex', 'fr': 'Ogerpon みどりのめんex', 'no': '017', 'pr': '017/193'}, 'Ogerpon ex M2a 017/193 Jap - NM'),
                 ({'lang': 'ja', 'sid': 'S11a', 'n': 'かがやくフーディン', 'fr': 'かがやく Alakazam', 'no': '031', 'pr': '031/068'}, 'Alakazam Radieux S11a 031/068 Jap - NM'),
                 ({'lang': 'ja', 'sid': 'S8b', 'n': 'こくばバドレックスV', 'fr': 'こくば Sylveroy V', 'no': '082', 'pr': '082/184'}, 'Sylveroy V S8b 082/184 Jap - NM'),
                 ({'lang': 'ja', 'sid': 'SV5K', 'n': '覚醒のドラム', 'no': '062', 'pr': '062/071'}, 'Tambour Éveil SV5K 062/071 Jap - NM'),
                 ({'lang': 'ja', 'sid': 'M2a', 'n': 'ハイパーボール', 'no': '216', 'pr': '216/193'}, 'Carte Dresseur M2a 216/193 Jap - NM'),
                 ({'lang': 'fr', 'sid': 'swshp', 'sn': 'Promo SWSH', 'n': 'Dimoret', 'no': 'SWSH246', 'pr': 'SWSH246'}, 'Dimoret Promo Swsh Swsh246 - NM'),
                 ({'lang': 'fr', 'sid': 'swsh11', 'sn': 'Origine Perdue', 'n': 'Kyurem VMAX', 'no': '049', 'pr': '049/196'}, 'Kyurem VMAX Origine Perdue 049/196 - NM')]:
        ok('titre Vinted : ' + w, T(o) == w, T(o))
    # tout marquer publié d'un coup, puis annuler
    g.evaluate("()=>{const L=JSON.parse(localStorage.getItem('inv'));for(const i of L)delete i.pub;localStorage.setItem('inv',JSON.stringify(L))}"); go()
    ON = lambda: g.evaluate("__vt.inv.filter(i=>i.pub?.v).length"); n = len(K())
    g.click('#nav button[data-t=ventes]'); g.click('[data-essvt]'); g.click('#vtDone'); g.wait_for_timeout(150); ok('publier tout : demande confirmation', ON() == 0)
    g.click('#vtDone'); g.wait_for_timeout(300); ok('publier tout : toutes en ligne', ON() == n, ON())
    g.click('#vtUndo'); g.wait_for_timeout(300); ok('publier tout : annulable', ON() == 0, ON())
    # réponses aux acheteurs : copie en un toucher, texte modifiable et gardé
    g.evaluate("()=>{window.__c='';navigator.clipboard.writeText=async t=>{window.__c=t}}")
    g.click('[data-essm="vm:on"]'); g.wait_for_timeout(200); g.click('[data-reps]'); g.click('[data-rep="0"]'); g.wait_for_timeout(200)
    ok('réponse copiée', 'affichées sur mon profil' in g.evaluate('window.__c'), g.evaluate('window.__c'))
    SH = os.environ.get('SHOTS'); SH and g.screenshot(path=SH + '/reponses.png')
    g.click('#repEd'); g.fill('[data-rt="0"]', 'Tout est sur mon profil'); g.fill('[data-rq="new"]', 'Test'); g.fill('[data-rt="new"]', 'Oui'); g.click('#repOk'); g.wait_for_timeout(200); g.click('[data-rep="0"]'); g.wait_for_timeout(200)
    ok('réponse modifiée et ajoutée', g.evaluate('window.__c') == 'Tout est sur mon profil' and g.locator('[data-rep]').count() == 7, g.evaluate('window.__c'))
    # photo refaite sur un autre appareil : l'ancienne gardée ici n'est plus utilisée
    import base64, io
    J = lambda c: g.evaluate("c=>{const x=document.createElement('canvas');x.width=60;x.height=84;const d=x.getContext('2d');d.fillStyle=c;d.fillRect(0,0,60,84);return x.toDataURL('image/jpeg',.9).split(',')[1]}", c)
    neuf = base64.b64decode(J('#00f')); SRV = {'img': neuf}
    c.route('https://api.github.com/**', lambda r: r.fulfill(status=200, body=SRV['img'], content_type='image/jpeg') if '/photos/' in r.request.url and r.request.method == 'GET' and 'raw' in (r.request.headers.get('accept') or '') else r.fulfill(status=404, body='{}'))
    PIX = "async k=>{const r=await __vt.phGet(k);if(!r)return null;const b=await createImageBitmap(r.f.blob),x=document.createElement('canvas');x.width=x.height=1;x.getContext('2d').drawImage(b,0,0,1,1);return [...x.getContext('2d').getImageData(0,0,1,1).data].slice(0,3).map(v=>v>128?1:0).join('')}"
    KK = 'fr|svp-175|'
    g.evaluate("async k=>{const x=document.createElement('canvas');x.width=60;x.height=84;const d=x.getContext('2d');d.fillStyle='#f00';d.fillRect(0,0,60,84);await __vt.phSave(k,{c:x,W:50,H:70,m:5},null,null,null)}", KK)
    ok('photo prise ici', g.evaluate(PIX, KK) == '100', g.evaluate(PIX, KK))
    g.evaluate("([k,n])=>{SYNCON;const i=__vt.inv.find(x=>x.k===k);i.ph={...i.ph,t:Date.now()+5e3,z:[n,0,0]}}".replace('SYNCON;', "window.__vt.syncT('x');"), [KK, len(neuf)])
    ok('photo refaite ailleurs : la nouvelle arrive', g.evaluate(PIX, KK) == '001', g.evaluate(PIX, KK))
    g.evaluate("k=>{const i=__vt.inv.find(x=>x.k===k);i.ph={...i.ph,t:Date.now()+9e3,z:[999999,0,0]}}", KK)
    ok('nouvelle photo pas encore arrivée : jamais l\'ancienne', g.evaluate(PIX, KK) is None, g.evaluate(PIX, KK))
    b.close()
print('\n'.join(R)); print('AUCUNE ERREUR JS' if not E else 'ERREURS ' + str(E))
raise SystemExit(any(r.startswith('KO') for r in R) or bool(E))
