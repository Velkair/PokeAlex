// Banc d'essai du scan : de vraies images de cartes transformées en « photos de téléphone »
// (fond, angle, perspective, lumière, flou, reflet, bruit, JPEG), passées dans le vrai moteur de l'appli.
// Utilisé par tests/scan.py. Résultats dans window.__SB.
(() => {
  const S = window.__scanDbg;
  let seed = 12345; const R = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }, U = (a, b) => a + (b - a) * R();
  const load = u => new Promise((ok, ko) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = ko; i.src = u; setTimeout(ko, 15000) });
  async function synth(img, o = {}) {
    const W = 900, H = 1200, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
    const bgs = ['#2b2118', '#1d1f24', '#23324a', '#3a3a38', '#4a2f22', '#151515']; x.fillStyle = bgs[Math.floor(R() * bgs.length)]; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 400; i++) { x.fillStyle = `rgba(${R() < .5 ? 255 : 0},${R() < .5 ? 255 : 0},${R() < .5 ? 255 : 0},${U(.01, .05)})`; x.fillRect(U(0, W), U(0, H), U(2, 60), U(1, 6)) }
    const cw = W * U(o.smin ?? .58, o.smax ?? .7), ch = cw * 88 / 63, cx = W / 2 + U(-.04, .04) * W, cy = H / 2 + U(-.04, .04) * H, rot = U(-1, 1) * (o.rot ?? 6) * Math.PI / 180, kp = U(-1, 1) * (o.kp ?? .12);
    x.save(); x.translate(cx, cy); x.rotate(rot); x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 18; x.shadowOffsetY = 6; x.fillStyle = '#000'; x.fillRect(-cw / 2, -ch / 2, cw, ch); x.shadowColor = 'transparent';
    x.filter = `brightness(${U(o.bmin ?? .75, o.bmax ?? 1.2)}) contrast(${U(.85, 1.15)}) saturate(${U(.8, 1.2)})`;
    const st = 3; for (let yy = 0; yy < ch; yy += st) { const k = 1 + kp * (yy / ch - .5), sy = yy / ch * img.naturalHeight; x.drawImage(img, 0, sy, img.naturalWidth, img.naturalHeight * st / ch + 1, -cw * k / 2, -ch / 2 + yy, cw * k, st + .6) }
    x.filter = 'none';
    if (R() < (o.glare ?? .4)) { const g = x.createRadialGradient(U(-cw / 3, cw / 3), U(-ch / 3, ch / 3), 2, 0, 0, cw * .5); g.addColorStop(0, `rgba(255,255,255,${U(.25, .6)})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.globalCompositeOperation = 'screen'; x.fillStyle = g; x.fillRect(-cw / 2, -ch / 2, cw, ch); x.globalCompositeOperation = 'source-over' }
    x.restore();
    const cast = [[255, 230, 200], [200, 220, 255], [255, 255, 255], [255, 240, 220]][Math.floor(R() * 4)]; x.globalCompositeOperation = 'multiply'; x.fillStyle = `rgb(${cast})`; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'source-over';
    const c2 = document.createElement('canvas'); c2.width = W; c2.height = H; const y = c2.getContext('2d', { willReadFrequently: true }); y.filter = `blur(${U(o.blmin ?? .3, o.blmax ?? 1.4)}px)`; y.drawImage(c, 0, 0); y.filter = 'none';
    const d = y.getImageData(0, 0, W, H), p = d.data, nz = o.noise ?? 7; for (let i = 0; i < p.length; i += 4) { const n = (R() - .5) * 2 * nz; p[i] += n; p[i + 1] += n; p[i + 2] += n } y.putImageData(d, 0, 0);
    const b = await new Promise(r => c2.toBlob(r, 'image/jpeg', .75)), bm = await createImageBitmap(b), c3 = document.createElement('canvas'); c3.width = W; c3.height = H; c3.getContext('2d').drawImage(bm, 0, 0); return c3
  }
  const rect = cv => { const r = S.rectify(cv, true); if (r.err) return null; const c2 = document.createElement('canvas'); c2.width = 630; c2.height = 880; c2.getContext('2d').putImageData(r.img, 0, 0); return c2 };
  window.__scanBench = async ({ n = 60, from = 0, opt = {}, s0 = 777 } = {}) => {
    await S.loadDB(); const X = await S.loadVis(); seed = 12345 + from;
    let s = s0; const r2 = () => { s = (s * 1103515245 + 12345) >>> 0; return s / 4294967296 };
    const ids = []; while (ids.length < from + n) { const k = Math.floor(r2() * X.ids.length); let z = 0; for (let j = 0; j < 81; j++) z += Math.abs(X.b[k * 81 + j]); if (z && !ids.includes(X.ids[k])) ids.push(X.ids[k]) }
    const out = [];
    for (const id of ids.slice(from)) {
      const o = S.byId.get(id); let img = null; for (const u of S.photos({ ...S.imgObj(o), lang: 'fr' }, true)) { try { img = await load(u); break } catch (e) { } }
      if (!img) continue;
      const c = rect(await synth(img, opt)); if (!c) { out.push({ id, st: 'norect' }); continue }
      const t = performance.now(); let x = null; try { x = await S.identifyCard(c, () => { }) } catch (e) { out.push({ id, st: 'err', e: String(e) }); continue }
      const top = x.o?.id, same = x.o && x.o.n === o.n, inC = (x.rk || []).some(a => a.o.id === id);
      out.push({ id, n: o.n, ms: Math.round(performance.now() - t), sure: !!x.sure, how: x.how || '', st: top === id ? 'ok' : same ? 'twin' : 'ko', inChoices: top === id || inC, got: top || '' })
    }
    const c = k => out.filter(r => r.st === k).length;
    window.__SB = { n: out.length, ok: c('ok'), twin: c('twin'), ko: c('ko'), norect: c('norect'), err: c('err'), sure: out.filter(r => r.sure).length, sureOk: out.filter(r => r.sure && r.st === 'ok').length, sureWrong: out.filter(r => r.sure && r.st !== 'ok').length, inChoices: out.filter(r => r.inChoices).length, msAvg: Math.round(out.reduce((a, r) => a + (r.ms || 0), 0) / Math.max(1, out.length)), msMax: Math.max(0, ...out.map(r => r.ms || 0)), bad: out.filter(r => r.st !== 'ok').map(r => [r.id, r.n, r.st, r.sure, r.how, r.inChoices, r.got].join(' | ')) };
    return window.__SB
  };
  // Page de classeur simulée : 9 cartes en pochettes, photo un peu de biais, reflet et flou
  window.__binBench = async ({ pages = 3, s0 = 4242 } = {}) => {
    await S.loadDB(); const X = await S.loadVis(); seed = s0;
    let s = s0; const r2 = () => { s = (s * 1103515245 + 12345) >>> 0; return s / 4294967296 };
    const res = []; let ms = 0;
    for (let pg = 0; pg < pages; pg++) {
      const ids = []; while (ids.length < 9) { const k = Math.floor(r2() * X.ids.length); let z = 0; for (let j = 0; j < 81; j++) z += Math.abs(X.b[k * 81 + j]); if (z && !ids.includes(X.ids[k])) ids.push(X.ids[k]) }
      const imgs = []; for (const id of ids) { const o = S.byId.get(id); let im = null; for (const u of S.photos({ ...S.imgObj(o), lang: 'fr' }, true)) { try { im = await load(u); break } catch (e) { } } imgs.push(im) }
      const W = 2250, H = 3000, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
      x.fillStyle = '#16171b'; x.fillRect(0, 0, W, H);
      x.save(); x.translate(W / 2, H / 2); x.rotate(U(-2.5, 2.5) * Math.PI / 180); x.scale(U(.9, .97), U(.9, .97));
      const pw = 700, ph = 960, gx = 30, gy = 30, ox = -(3 * pw + 2 * gx) / 2, oy = -(3 * ph + 2 * gy) / 2;
      for (let k = 0; k < 9; k++) { const cx = ox + (k % 3) * (pw + gx), cy = oy + Math.floor(k / 3) * (ph + gy);
        x.fillStyle = '#2a2c33'; x.fillRect(cx, cy, pw, ph);
        const cw = pw * .9, ch = cw * 88 / 63, ix = cx + (pw - cw) / 2 + U(-8, 8), iy = cy + (ph - ch) / 2 + U(-10, 10);
        x.filter = `brightness(${U(.8, 1.15)}) contrast(${U(.9, 1.1)})`; if (imgs[k]) x.drawImage(imgs[k], ix, iy, cw, ch); x.filter = 'none';
        x.fillStyle = 'rgba(255,255,255,.06)'; x.fillRect(cx, cy, pw, ph); }
      const g = x.createRadialGradient(U(-600, 600), U(-800, 800), 10, 0, 0, 1100); g.addColorStop(0, `rgba(255,255,255,${U(.15, .4)})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.globalCompositeOperation = 'screen'; x.fillStyle = g; x.fillRect(-W, -H, 2 * W, 2 * H); x.globalCompositeOperation = 'source-over';
      x.restore();
      const c2 = document.createElement('canvas'); c2.width = W; c2.height = H; const y = c2.getContext('2d'); y.filter = `blur(${U(.6, 1.6)}px)`; y.drawImage(c, 0, 0);
      const blob = await new Promise(r => c2.toBlob(r, 'image/jpeg', .8)), f = new File([blob], 'page.jpg', { type: 'image/jpeg' });
      const t = performance.now(), inp = document.querySelector('#binIn'), dt = new DataTransfer(); dt.items.add(f); inp.files = dt.files; inp.dispatchEvent(new Event('change', { bubbles: true }));
      await new Promise(r => setTimeout(r, 500)); while (window.__binDbg.B?.busy) await new Promise(r => setTimeout(r, 300)); ms += performance.now() - t;
      window.__binDbg.B.cells.forEach((cl, k) => { const o = S.byId.get(ids[k]); res.push({ id: ids[k], n: o.n, st: cl.st, got: cl.o?.id || '', ok: cl.o?.id === ids[k], same: cl.o?.n === o.n, inAlts: (cl.alts || []).some(a => a.o.id === ids[k]) }) });
      document.querySelector('[data-gclose]')?.click();
    }
    const R2 = { cells: res.length, sure: res.filter(r => r.st === 'ok').length, sureOk: res.filter(r => r.st === 'ok' && r.ok).length, sureWrong: res.filter(r => r.st === 'ok' && !r.ok).length, ok1: res.filter(r => r.ok).length, inAlts: res.filter(r => r.ok || r.inAlts).length, ko: res.filter(r => r.st === 'ko').length, sPerPage: Math.round(ms / pages / 1000), bad: res.filter(r => !r.ok).map(r => [r.id, r.n, r.st, r.got, r.same, r.inAlts].join(' | ')) };
    window.__BB = R2; return R2
  };
  // Centrage : mesure sur l'image officielle (référence) puis sur une « photo » de la même carte redressée par l'appli
  window.__cenBench = async ({ n = 80, s0 = 999, opt = {} } = {}) => {
    await S.loadDB(); const X = await S.loadVis(); seed = 4321;
    let s = s0; const r2 = () => { s = (s * 1103515245 + 12345) >>> 0; return s / 4294967296 };
    const out = []; let tries = 0;
    while (out.length < n && tries < n * 4) { tries++;
      const id = X.ids[Math.floor(r2() * X.ids.length)], o = S.byId.get(id); let img = null;
      for (const u of S.photos({ ...S.imgObj(o), lang: 'fr' }, true)) { try { img = await load(u); break } catch (e) { } } if (!img) continue;
      const c0 = document.createElement('canvas'); c0.width = 630; c0.height = 880; c0.getContext('2d').drawImage(img, 0, 0, 630, 880);
      const ref = S.wearOf(c0.getContext('2d').getImageData(0, 0, 630, 880), false).center; if (!ref || ref.lr == null) continue;
      const c = rect(await synth(img, opt)); const got = c ? S.wearOf(c.getContext('2d').getImageData(0, 0, 630, 880), false).center : null;
      out.push({ id, ref: ref.lr, got: got?.lr ?? null, d: got?.lr != null ? Math.abs(got.lr - ref.lr) : null });
    }
    const m = out.filter(r => r.d != null), ds = m.map(r => r.d).sort((a, b) => a - b);
    window.__CB = { n: out.length, mesurees: m.length, ecartMedian: ds[ds.length >> 1], ecart90: ds[Math.floor(ds.length * .9)], plusDe5: ds.filter(v => v > 5).length, pires: m.sort((a, b) => b.d - a.d).slice(0, 6).map(r => `${r.id} réf ${r.ref} photo ${r.got}`) };
    return window.__CB
  };
})();
