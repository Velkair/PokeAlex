# Validation de l'empreinte visuelle : galerie de N cartes officielles, requêtes = photos simulées de Q cartes
import json, os, sys, time
from playwright.sync_api import sync_playwright
URL = os.environ.get('APP_URL', 'http://localhost:8767/'); G = int(sys.argv[1]) if len(sys.argv) > 1 else 1500; Q = int(sys.argv[2]) if len(sys.argv) > 2 else 40
SYN = open(os.path.join(os.path.dirname(__file__), 'synth.js')).read()
px = os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy')
JS = r"""
async ([G, Q]) => {
  const S = window.__scanDbg; await S.loadDB(); const r = LAB.rng(11);
  const all = S.DB.cards.filter(c => !c[6]); const pick = new Set(); const ids = [];
  // galerie : cartes au hasard + séries entières (cartes voisines, mêmes cadres) pour être exigeant
  const sets = ['sv03', 'swsh12', 'sm7'];for (const c of all) if (sets.some(z => c[0].startsWith(z + '-')) && ids.length < G * .4) { ids.push(c[0]); pick.add(c[0]); }
  while (ids.length < G) { const c = all[Math.floor(r() * all.length)]; if (!pick.has(c[0])) { pick.add(c[0]); ids.push(c[0]); } }
  const gal = new Int8Array(ids.length * 81), imgs = {}; let ok = 0; const t0 = performance.now();
  const one = async (i) => { const o = S.byId.get(ids[i]); for (const u of S.photos({ ...S.imgObj(o), lang: 'fr' })) { try { const im = await LAB.load(u); gal.set(S.visDesc(im, 0, 0, im.naturalWidth, im.naturalHeight), i * 81); imgs[ids[i]] = im; ok++; return; } catch (e) {} } };
  for (let i = 0; i < ids.length; i += 24) await Promise.all(ids.slice(i, i + 24).map((_, k) => one(i + k)));
  const tg = performance.now() - t0;
  const qs = ids.filter(id => imgs[id] && /^(sv\d|swsh\d|sm\d)/.test(id)).sort(() => r() - .5).slice(0, Q), res = [];
  for (let k = 0; k < qs.length; k++) {
    const id = qs[k], sd = 300 + k, rs = LAB.rng(sd + 5000), ph = await LAB.photo(imgs[id], { seed: sd, cam: true, scale: .8 + rs() * .06, glare: rs() < .3 ? .6 : 0 });
    const fh = 660, fw = fh * 63 / 88, w = fw * 1.44, h = fh * 1.44, x0 = (1280 - w) / 2, y0 = (960 - h) / 2, c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(ph.cv, x0, y0, w, h, 0, 0, w, h);
    const R0 = S.rectify(c, true); if (R0.err) { res.push({ id, err: 1 }); continue; }
    const cv = document.createElement('canvas'); cv.width = 630; cv.height = 880; cv.getContext('2d').putImageData(R0.img, 0, 0);
    const t1 = performance.now(), q = S.visDesc(cv, 0, 0, 630, 880), sc = [];
    for (let i = 0; i < ids.length; i++) sc.push([S.visSim(q, 0, gal, i * 81), ids[i]]);
    sc.sort((a, b) => b[0] - a[0]); const rank = sc.findIndex(x => x[1] === id);
    res.push({ id, rank, s1: +sc[0][0].toFixed(3), s2: +sc[1][0].toFixed(3), st: +(sc[rank]?.[0] ?? 0).toFixed(3), top: sc[0][1], ms: Math.round(performance.now() - t1), conf: +R0.conf.toFixed(2) });
  }
  return { n: ok, tg: Math.round(tg), res };
}
"""
with sync_playwright() as pw:
    b = pw.chromium.launch(proxy={'server': px, 'bypass': 'localhost,127.0.0.1'} if px else None)
    p = b.new_page(viewport={'width': 1300, 'height': 900}); p.set_default_timeout(0)
    p.goto(URL, timeout=90000); p.wait_for_timeout(5000); p.add_script_tag(content=SYN)
    out = p.evaluate(JS, [G, Q]); R = out['res']; ok = [x for x in R if 'err' not in x]
    print(f"galerie {out['n']} cartes en {out['tg']} ms · requêtes {len(R)}")
    print(f"top1 {sum(1 for x in ok if x['rank']==0)}/{len(R)} · top5 {sum(1 for x in ok if 0<=x['rank']<5)}/{len(R)} · {sum(x['ms'] for x in ok)//max(1,len(ok))} ms")
    for x in ok:
        if x['rank'] != 0: print('  ✗', x)
    print('  écarts justes (s1-s2):', sorted(round(x['s1']-x['s2'],3) for x in ok if x['rank']==0))
