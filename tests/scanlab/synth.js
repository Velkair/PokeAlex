// Générateur de photos de cartes réalistes pour mesurer le scan (banc d'essai, jamais chargé par l'appli)
window.LAB = (() => {
  const R = (a, b, r) => a + (b - a) * r();
  function rng(seed) { let a = (seed * 2654435761) >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function homog(dst, src) { const A = [], b = []; for (let i = 0; i < 4; i++) { const [x, y] = dst[i], [u, v] = src[i]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u); A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v); }
    for (let c = 0; c < 8; c++) { let p = c; for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r; [A[c], A[p]] = [A[p], A[c]]; [b[c], b[p]] = [b[p], b[c]];
      for (let r = 0; r < 8; r++) if (r !== c) { const f = A[r][c] / A[c][c]; for (let k = c; k < 8; k++) A[r][k] -= f * A[c][k]; b[r] -= f * b[c]; } }
    return [...b.map((v, i) => v / A[i][i]), 1]; }
  const ap = (H, x, y) => { const z = H[6] * x + H[7] * y + 1; return [(H[0] * x + H[1] * y + H[2]) / z, (H[3] * x + H[4] * y + H[5]) / z]; };
  const load = (u) => new Promise((ok, ko) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = ko; i.src = u; setTimeout(ko, 15000); });
  // verso synthétique (bordure bleue unie + centre plus sombre), avec décentrage connu
  function back(off) {
    const c = document.createElement('canvas'); c.width = 630; c.height = 880; const x = c.getContext('2d');
    x.fillStyle = '#2f62c8'; x.fillRect(0, 0, 630, 880);
    const bw = 34, l = bw * (1 + off.lr), t = bw * (1 + off.tb), w = 630 - 2 * bw, h = 880 - 2 * bw;
    const g = x.createRadialGradient(315, 440, 40, 315, 440, 500); g.addColorStop(0, '#3d7be0'); g.addColorStop(1, '#0d2a6b');
    x.fillStyle = g; x.fillRect(l, t, w, h);
    x.fillStyle = '#d33'; x.beginPath(); x.arc(l + w / 2, t + h / 2, 120, Math.PI, 0); x.fill(); x.fillStyle = '#eee'; x.beginPath(); x.arc(l + w / 2, t + h / 2, 120, 0, Math.PI); x.fill();
    x.fillStyle = '#111'; x.fillRect(l + w / 2 - 120, t + h / 2 - 8, 240, 16); x.beginPath(); x.arc(l + w / 2, t + h / 2, 34, 0, 7); x.fill(); x.fillStyle = '#eee'; x.beginPath(); x.arc(l + w / 2, t + h / 2, 22, 0, 7); x.fill();
    return { c, lr: Math.round(l / (l + (630 - l - w)) * 100), tb: Math.round(t / (t + (880 - t - h)) * 100) };
  }
  // usure : blanchiment des coins / bords (severity 0..1)
  function wear(c, sev, r) {
    if (!sev) return; const x = c.getContext('2d'), W = c.width, H = c.height; x.fillStyle = 'rgba(245,245,240,.95)';
    const n = Math.round(sev * 40);
    for (let k = 0; k < n; k++) { const corner = r() < .55; let px, py;
      if (corner) { const q = Math.floor(r() * 4); px = q % 3 ? W - R(2, 22, r) : R(2, 22, r); py = q >= 2 ? H - R(2, 22, r) : R(2, 22, r); }
      else { const s = Math.floor(r() * 4), t = R(.1, .9, r); px = s === 1 ? W - R(1, 6, r) : s === 3 ? R(1, 6, r) : t * W; py = s === 0 ? R(1, 6, r) : s === 2 ? H - R(1, 6, r) : t * H; }
      x.beginPath(); x.ellipse(px, py, R(1, 4, r) * (1 + sev), R(1, 3, r) * (1 + sev), r() * 3, 0, 7); x.fill(); }
  }
  function roundMask(c) { const x = c.getContext('2d'), W = c.width, H = c.height, rr = W * .045; x.globalCompositeOperation = 'destination-in'; x.beginPath(); x.roundRect(0, 0, W, H, rr); x.fill(); x.globalCompositeOperation = 'source-over'; }
  // photo : fond, position, angle, perspective, lumière, flou, bruit, reflet, compression
  async function photo(src, o) {
    const r = rng(o.seed || 1), W = o.W || 1280, H = o.H || 960;
    const card = document.createElement('canvas'); card.width = 630; card.height = 880; const cx = card.getContext('2d');
    cx.drawImage(src, 0, 0, 630, 880); wear(card, o.wear || 0, r); roundMask(card);
    const out = document.createElement('canvas'); out.width = W; out.height = H; const x = out.getContext('2d');
    // fond
    const bg = o.bg ?? Math.floor(r() * 5), base = [[60, 45, 30], [200, 200, 195], [35, 38, 45], [120, 25, 25], [230, 225, 215]][bg];
    x.fillStyle = `rgb(${base})`; x.fillRect(0, 0, W, H);
    const id = x.getImageData(0, 0, W, H), d = id.data, ph = r() * 6, fr = R(.01, .05, r);
    for (let y = 0; y < H; y++) for (let X = 0; X < W; X++) { const i = (y * W + X) * 4, wood = bg === 0 ? 18 * Math.sin(y * fr + Math.sin(X * .004 + ph) * 3) : 0, nz = (r() - .5) * (bg === 3 ? 30 : 14);
      for (let k = 0; k < 3; k++) d[i + k] = Math.max(0, Math.min(255, base[k] + wood + nz)); }
    x.putImageData(id, 0, 0);
    // position de la carte
    const ch = H * (o.scale ?? R(.55, .85, r)), cw = ch * 63 / 88, ang = (o.rot ?? (o.cam ? R(-4, 4, r) : R(-12, 12, r))) * Math.PI / 180;
    const ccx = W / 2 + (o.cam ? R(-.03, .03, r) : R(-.15, .15, r)) * W, ccy = H / 2 + (o.cam ? R(-.03, .03, r) : R(-.1, .1, r)) * H;
    const P = [[-cw / 2, -ch / 2], [cw / 2, -ch / 2], [cw / 2, ch / 2], [-cw / 2, ch / 2]].map(([a, b]) => [ccx + a * Math.cos(ang) - b * Math.sin(ang), ccy + a * Math.sin(ang) + b * Math.cos(ang)]);
    const k = o.persp ?? (o.cam ? R(-.03, .03, r) : R(-.06, .06, r)); // trapèze (téléphone incliné)
    P[0][0] += k * cw; P[1][0] -= k * cw; const k2 = R(-.03, .03, r); P[1][1] += k2 * ch; P[2][1] -= k2 * ch;
    { const xs = P.map(p => p[0]), ys = P.map(p => p[1]); let sx = 0, sy = 0; if (Math.min(...xs) < W * .02) sx = W * .02 - Math.min(...xs); if (Math.max(...xs) > W * .98) sx = W * .98 - Math.max(...xs); if (Math.min(...ys) < H * .02) sy = H * .02 - Math.min(...ys); if (Math.max(...ys) > H * .98) sy = H * .98 - Math.max(...ys); P.forEach(p => { p[0] += sx; p[1] += sy; }); }
    // ombre portée légère
    x.save(); x.filter = 'blur(6px)'; x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); P.forEach(([a, b], i) => i ? x.lineTo(a + 5, b + 7) : x.moveTo(a + 5, b + 7)); x.fill(); x.restore();
    // carte déformée (pixel par pixel)
    const Hm = homog(P, [[0, 0], [630, 0], [630, 880], [0, 880]]), cd = cx.getImageData(0, 0, 630, 880).data, od = x.getImageData(0, 0, W, H), o2 = od.data;
    const xs = P.map(p => p[0]), ys = P.map(p => p[1]);
    for (let y = Math.max(0, Math.floor(Math.min(...ys))); y < Math.min(H, Math.ceil(Math.max(...ys))); y++) for (let X = Math.max(0, Math.floor(Math.min(...xs))); X < Math.min(W, Math.ceil(Math.max(...xs))); X++) {
      const [u, v] = ap(Hm, X + .5, y + .5); if (u < 0 || v < 0 || u >= 629 || v >= 879) continue; const x0 = u | 0, y0 = v | 0, fx = u - x0, fy = v - y0, i = (y0 * 630 + x0) * 4, j = (y * W + X) * 4;
      const a = cd[i + 3] / 255; if (!a) continue;
      for (let c = 0; c < 3; c++) { const t = cd[i + c] * (1 - fx) * (1 - fy) + cd[i + 4 + c] * fx * (1 - fy) + cd[i + 2520 + c] * (1 - fx) * fy + cd[i + 2524 + c] * fx * fy; o2[j + c] = o2[j + c] * (1 - a) + t * a; } }
    x.putImageData(od, 0, 0);
    // lumière : dégradé + température + reflet
    const g = x.createLinearGradient(R(0, W, r), 0, R(0, W, r), H), lv = o.light ?? R(-.35, .25, r);
    g.addColorStop(0, `rgba(${lv > 0 ? '255,255,255' : '0,0,0'},${Math.abs(lv)})`); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    const tmp = R(-1, 1, r); x.fillStyle = tmp > 0 ? `rgba(255,170,60,${tmp * .12})` : `rgba(80,140,255,${-tmp * .1})`; x.fillRect(0, 0, W, H);
    if (o.glare) { const gx = R(.35, .65, r) * W, gy = R(.3, .7, r) * H, gr = x.createRadialGradient(gx, gy, 2, gx, gy, H * .12 * o.glare); gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, W, H); }
    // flou + bruit + JPEG
    const bl = o.blur ?? R(0, 1.2, r), out2 = document.createElement('canvas'); out2.width = W; out2.height = H; const x2 = out2.getContext('2d');
    x2.filter = `blur(${bl}px)`; x2.drawImage(out, 0, 0); x2.filter = 'none';
    const nd = x2.getImageData(0, 0, W, H), n = nd.data, nl = o.noise ?? R(2, 9, r); for (let i = 0; i < n.length; i += 4) { const e = (r() - .5) * 2 * nl; n[i] += e; n[i + 1] += e; n[i + 2] += e; } x2.putImageData(nd, 0, 0);
    const jp = await load(out2.toDataURL('image/jpeg', o.q ?? .78)); const fin = document.createElement('canvas'); fin.width = W; fin.height = H; fin.getContext('2d').drawImage(jp, 0, 0);
    return { cv: fin, corners: P, bg };
  }
  return { photo, back, load, rng };
})();
