# Banc d'essai du scan : python3 tests/scanlab/run.py [N] [ident]  (APP_URL, sinon http://localhost:8767/)
import json, os, sys, time
from playwright.sync_api import sync_playwright
URL = os.environ.get('APP_URL', 'http://localhost:8767/')
N = int(sys.argv[1]) if len(sys.argv) > 1 else 24
IDENT = 'ident' in sys.argv
SYN = open(os.path.join(os.path.dirname(__file__), 'synth.js')).read()
H = '6e8c78ff3e5ac0809a4a3c987c13c54367c4fcbb88c9368328587df3f49f21a9'
px = os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy')
JS = r"""
async ([N, IDENT]) => {
  const S = window.__scanDbg; await S.loadDB(); const LAB = window.LAB, r = LAB.rng(7);
  const all = S.DB.cards.filter(c => !c[6] && /^(sv\d|swsh\d|sm\d|me\d)/.test(c[0])); const pick = []; while (pick.length < N) { const c = all[Math.floor(r() * all.length)]; const o = S.byId.get(c[0]); if (o && !pick.includes(o)) pick.push(o); }
  const res = [];
  for (let i = 0; i < pick.length; i++) {
    const o = pick[i]; let img = null;
    for (const u of S.photos({ ...S.imgObj(o), lang: 'fr' }, true)) { try { img = await LAB.load(u); break; } catch (e) {} }
    if (!img) { res.push({ id: o.id, skip: 1 }); continue; }
    for (const sc of ['cam', 'photo']) {
      const cam = sc === 'cam', sd = 100 + i * 7 + (cam ? 1 : 0), rs = LAB.rng(sd + 5000), ph = await LAB.photo(img, { seed: sd, cam, scale: cam ? .8 + rs() * .06 : undefined, glare: rs() < .25 ? .6 : 0 });
      let cv = ph.cv, gt = ph.corners;
      if (cam) { // le viseur : on ne garde que le cadre + 12 % de marge (comme camRegion)
        const fh = 660, fw = fh * 63 / 88, m = .12, w = fw * 1.44, h = fh * 1.44;
        const ww = Math.min(1280, w), hh = Math.min(960, h), x0 = (1280 - ww) / 2, y0 = (960 - hh) / 2, c = document.createElement('canvas'); c.width = ww; c.height = hh; c.getContext('2d').drawImage(cv, x0, y0, ww, hh, 0, 0, ww, hh); cv = c; gt = gt.map(([a, b]) => [a - x0, b - y0]);
      }
      const t0 = performance.now(); let R0; try { R0 = S.rectify(cv, cam); } catch (e) { R0 = { err: 'exc:' + e.message }; }
      const t1 = performance.now(), row = { id: o.id, sc, bg: ph.bg, ms: Math.round(t1 - t0) };
      if (R0.err) { row.err = R0.err; res.push(row); continue; }
      const hgt = Math.hypot(gt[3][0] - gt[0][0], gt[3][1] - gt[0][1]);
      row.cerr = +(Math.max(...R0.corners.map((p, k) => Math.hypot(p[0] - gt[k][0], p[1] - gt[k][1]))) / hgt * 100).toFixed(2);
      row.coarse = +(Math.max(...R0.coarse.map((p, k) => Math.hypot(p[0] - gt[k][0], p[1] - gt[k][1]))) / hgt * 100).toFixed(2);
      row.ar = +R0.ar.toFixed(3); row.conf = +R0.conf.toFixed(3); row.sharp = Math.round(R0.qual.sharp); row.glare = +R0.qual.glare.toFixed(3);
      if (IDENT && sc === 'cam') { const c2 = document.createElement('canvas'); c2.width = 630; c2.height = 880; c2.getContext('2d').putImageData(R0.img, 0, 0);
        const t2 = performance.now(); try { const id = await S.identifyCard(await createImageBitmap(c2)); row.ident = id.o?.id === o.id ? (id.sure ? 'ok' : 'pick') : (id.o ? 'wrong:' + id.o.id : 'none'); } catch (e) { row.ident = 'exc'; } row.ims = Math.round(performance.now() - t2); }
      if (window.DUMP && (row.cerr >= 1.5)) { const x = cv.getContext('2d'); const poly = (Q, col) => { x.strokeStyle = col; x.lineWidth = 3; x.beginPath(); Q.forEach((p, k) => k ? x.lineTo(...p) : x.moveTo(...p)); x.closePath(); x.stroke(); };
        poly(gt, '#0f0'); poly(R0.coarse, '#0ff'); poly(R0.corners, '#f0f'); (window.DUMPS ??= []).push([o.id + '_' + sc, cv.toDataURL('image/jpeg', .6)]); }
      res.push(row);
    }
  }
  // verso : centrage + usure connus
  const backs = [];
  for (let i = 0; i < Math.min(N, 16); i++) {
    const off = { lr: (r() - .5) * .9, tb: (r() - .5) * .9 }, B = LAB.back(off), wv = i % 4 === 0 ? 0 : i % 4 === 1 ? .2 : i % 4 === 2 ? .5 : 1;
    const ph = await LAB.photo(B.c, { seed: 900 + i, cam: false, wear: wv, glare: 0 }), R0 = S.rectify(ph.cv, false);
    if (R0.err) { backs.push({ i, err: R0.err }); continue; }
    const w = S.wearOf(R0.img, true); backs.push({ i, gt: [B.lr, B.tb], ce: w.center ? [w.center.lr, w.center.tb] : null, wear: wv, meas: w.meas, maxC: +Math.max(...w.corners).toFixed(3), maxE: +Math.max(...w.edges).toFixed(3) });
  }
  return { res, backs, dumps: window.DUMPS || [] };
}
"""
with sync_playwright() as pw:
    b = pw.chromium.launch(proxy={'server': px, 'bypass': 'localhost,127.0.0.1'} if px else None)
    c = b.new_context(viewport={'width': 1300, 'height': 900}); c.add_init_script("localStorage.setItem('admH',JSON.stringify('" + H + "'))")
    p = c.new_page(); p.set_default_timeout(0); errs = []; p.on('pageerror', lambda e: errs.append(str(e)))
    p.goto(URL, timeout=90000); p.wait_for_timeout(6000); p.add_script_tag(content=SYN)
    if 'dump' in sys.argv: p.evaluate('window.DUMP=1')
    t = time.time(); out = p.evaluate(JS, [N, IDENT])
    import base64
    for k, (nm, u) in enumerate(out.get('dumps', [])[:12]): open(f'/tmp/d_{k}.jpg', 'wb').write(base64.b64decode(u.split(',')[1]))
    res, backs = out['res'], out['backs']
    for sc in ['cam', 'photo']:
        R = [x for x in res if x.get('sc') == sc]; ok = [x for x in R if 'err' not in x]
        good = [x for x in ok if x['cerr'] < 1.5]
        print(f"[{sc}] détectées {len(ok)}/{len(R)} · précises (<1,5 %) {len(good)}/{len(R)} · erreur coins médiane {sorted(x['cerr'] for x in ok)[len(ok)//2] if ok else '-'} % · {sum(x['ms'] for x in R)//max(1,len(R))} ms")
        bad = [x for x in R if 'err' in x or x['cerr'] >= 1.5]
        for x in bad[:8]: print('   ✗', x)
        if IDENT and sc == 'cam':
            I = [x.get('ident') for x in R if 'ident' in x]
            print(f"   reconnaissance : sûre {I.count('ok')}/{len(I)} · à choisir {I.count('pick')} · fausse {sum(1 for v in I if v and v.startswith('wrong'))} · rien {I.count('none')} · {sum(x.get('ims',0) for x in R)//max(1,len(I))} ms")
            for x in R:
                if x.get('ident') not in ('ok', None): print('   ?', x['id'], x['ident'])
        for bgi, nm in enumerate(['bois', 'gris clair', 'sombre', 'rouge', 'beige']):
            Rb = [x for x in R if x.get('bg') == bgi]; print(f"   fond {nm}: {sum(1 for x in Rb if 'err' not in x and x['cerr'] < 1.5)}/{len(Rb)}")
        print('   confiance justes', sorted(x['conf'] for x in ok if x['cerr'] < 1), '\n   confiance fausses', sorted(x['conf'] for x in ok if x['cerr'] >= 1.5))
    print('[verso]')
    for x in backs: print('  ', x)
    print('erreurs JS', errs[:3], f'{time.time()-t:.0f}s')
    json.dump(out, open('/tmp/scanlab.json', 'w'))
