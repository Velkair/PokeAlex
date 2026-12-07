# Calibrage de la note : recto (image officielle) + verso synthétique, usure et décentrage connus
import json, os, sys
from playwright.sync_api import sync_playwright
URL = os.environ.get('APP_URL', 'http://localhost:8767/')
SYN = open(os.path.join(os.path.dirname(__file__), 'synth.js')).read()
px = os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy')
JS = r"""
async () => {
  const S = window.__scanDbg; await S.loadDB(); const r = LAB.rng(5); const ids = ['sv03-103', 'swsh12-066', 'sm7-35', 'sv06-075', 'swsh9-095', 'sv02-098'];
  const out = [];
  for (let k = 0; k < 24; k++) {
    const id = ids[k % ids.length], o = S.byId.get(id); let img; for (const u of S.photos({ ...S.imgObj(o), lang: 'fr' }, true)) { try { img = await LAB.load(u); break; } catch (e) {} }
    const wear = [0, .15, .4, 1][k % 4], off = k < 12 ? { lr: (r() - .5) * .2, tb: (r() - .5) * .2 } : { lr: (r() < .5 ? -1 : 1) * (.5 + r() * .4), tb: (r() - .5) * .3 };
    const B = LAB.back(off), sd = 700 + k;
    const shot = async (src, w, seed) => { const ph = await LAB.photo(src, { seed, cam: true, scale: .82, wear: w, glare: 0, bg: 2 }); const fh = 660, fw = fh * 63 / 88, W = fw * 1.44, H = fh * 1.44, x0 = (1280 - W) / 2, y0 = (960 - H) / 2, c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(ph.cv, x0, y0, W, H, 0, 0, W, H); return S.rectify(c, true); };
    const F = await shot(img, wear, sd), Bk = await shot(B.c, wear, sd + 50);
    if (F.err || Bk.err) { out.push({ id, wear, err: 1 }); continue; }
    const Sx = { wear: { f: S.wearOf(F.img), b: S.wearOf(Bk.img, true) }, ans: {}, conf: Math.min(F.conf, Bk.conf) }, G = S.gradeReport(Sx);
    out.push({ id, wear, front: Sx.wear.f.center, fw: [Sx.wear.f.meas, Sx.wear.f.edges.map(v=>+v.toFixed(3))], bw: Sx.wear.b.edges.map(v=>+v.toFixed(3)), back: [B.lr, B.tb], mes: Sx.wear.b.center ? [Sx.wear.b.center.lr, Sx.wear.b.center.tb] : null, g: G.g, et: G.et, cen: G.cen, cor: G.cor, edg: G.edg, conf: +G.conf.toFixed(2) });
  }
  return out;
}
"""
with sync_playwright() as pw:
    b = pw.chromium.launch(proxy={'server': px, 'bypass': 'localhost,127.0.0.1'} if px else None)
    p = b.new_page(viewport={'width': 1300, 'height': 900}); p.set_default_timeout(0)
    p.goto(URL, timeout=90000); p.wait_for_timeout(5000); p.add_script_tag(content=SYN)
    for x in p.evaluate(JS): print(x)
