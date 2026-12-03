// Complément de la base japonaise : TCGdex n'a pas toutes les cartes japonaises
// (séries entières absentes, numéros manquants, séries récentes). On complète avec
// la liste publique de Limitless TCG (cartes japonaises) et les prix avec le
// catalogue + guide des prix publics de Cardmarket (fichiers ouverts, mis à jour chaque jour).
const LIM = "https://limitlesstcg.com/cards/jp";
const CM = "https://downloads.s3.cardmarket.com/productCatalog/";
const UA = { "user-agent": "PokeAlex/1.0 (outil perso de cotation; github.com/Velkair/PokeAlex)" };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const unesc = (s) => s.replace(/&#0?39;/g, "'").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">");
const txt = (s) => unesc(s.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());

async function get(url, tries = 3) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(30000) });
      if (r.ok) return await r.text();
      if (r.status === 404) return null;
    } catch {}
    await sleep(2000 * (i + 1));
  }
  throw new Error("injoignable : " + url);
}

// Liste des séries japonaises
export async function limSetCodes() {
  const s = await get(LIM);
  return [...new Set([...s.matchAll(/href="\/cards\/jp\/([A-Za-z0-9+\-]+)"/g)].map((m) => m[1]))];
}

function parseList(s) {
  const head = s.match(/<div class="infobox-heading[^"]*">([\s\S]*?)<\/div>/)?.[1] || "";
  const name = txt(head).replace(/\s*\([^)]*\)\s*$/, "");
  const line = txt(s.match(/<div class="infobox-line">([\s\S]*?)<\/div>/)?.[1] || "");
  const d = Date.parse(line.split("•")[0].replace(/(\d+)(st|nd|rd|th)/, "$1"));
  const rows = [];
  let nja = "";
  for (const m of s.matchAll(/<tr data-hover="[^"]*">([\s\S]*?)<\/tr>/g)) {
    const td = [...m[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((x) => x[1]);
    if (td.length < 5) continue;
    nja = nja || unesc(td[0].match(/data-tooltip="([^"]*)"/)?.[1] || "");
    rows.push([txt(td[1]), txt(td[2]), txt(td[4])]);
  }
  return { name, rel: isNaN(d) ? 0 : d, nja, rows };
}

export async function limSet(code) {
  const q = "?display=list&show=all";
  const ja = await get(`${LIM}/${encodeURIComponent(code)}${q}`);
  if (!ja) return null;
  await sleep(700);
  const en = await get(`${LIM}/${encodeURIComponent(code)}${q}&translate=en`);
  const A = parseList(ja), B = en ? parseList(en) : { rows: [] };
  const enBy = new Map(B.rows.map((r) => [r[0], r[1]]));
  return { f: Date.now(), n: B.name || A.name, nja: A.nja, rel: A.rel, cards: A.rows.map(([no, nm, rar]) => [no, nm, enBy.get(no) || "", rar]) };
}

// Mise à jour du cache Limitless (quelques séries par nuit, les récentes plus souvent)
export async function limStep(store, maxMs = 12 * 60e3) {
  const t0 = Date.now();
  const cache = (await store.get("w-lim")) || { sets: {} };
  const codes = await limSetCodes();
  const now = Date.now(), DAY = 864e5;
  const due = codes.filter((c) => {
    const s = cache.sets[c];
    if (!s) return true;
    const age = now - s.f, recent = now - (s.rel || 0) < 120 * DAY;
    return recent ? age > 2 * DAY : age > 30 * DAY;
  });
  due.sort((a, b) => (cache.sets[a]?.f || 0) - (cache.sets[b]?.f || 0));
  let n = 0;
  for (const c of due) {
    if (Date.now() - t0 > maxMs) break;
    try { const s = await limSet(c); if (s && s.cards.length) { cache.sets[c] = s; n++; } } catch {}
    await sleep(700);
  }
  cache.codes = codes;
  cache.updated = Date.now();
  await store.set("w-lim", cache);
  return { done: true, refreshed: n, due: due.length, sets: Object.keys(cache.sets).length };
}

// ---- Cardmarket ----
const norm = (s) => unesc(String(s)).split(" [")[0].replace(/\([^)]*\)/g, " ").toLowerCase()
  .replace(/[éè]/g, "e").replace(/-/g, " ").replace(/[^a-z0-9' &]/g, "").replace(/\s+/g, " ").trim();
const SECRET = /Art Rare|Super Rare|Ultra Rare|Hyper Rare|Secret|Shiny|Character|Black White|Mega Attack|Rainbow|Gold|Crown/i;

function officialCount(cards) {
  let of = 0;
  for (const [no, , , rar] of cards) if (/^\d+$/.test(no) && !SECRET.test(rar)) of = Math.max(of, +no);
  return of || cards.length;
}

// Construit les cartes complémentaires + leurs prix Cardmarket
export async function buildJaSupplement(lim, tcg, anchors) {
  const [cat, guide] = await Promise.all([
    fetch(CM + "productList/products_singles_6.json", { signal: AbortSignal.timeout(120000) }).then((r) => r.json()),
    fetch(CM + "priceGuide/price_guide_6.json", { signal: AbortSignal.timeout(120000) }).then((r) => r.json()),
  ]);
  const price = new Map(guide.priceGuides.map((g) => [g.idProduct, g]));
  const byExp = new Map(), expOf = new Map();
  for (const p of cat.products) {
    if (!byExp.has(p.idExpansion)) byExp.set(p.idExpansion, []);
    byExp.get(p.idExpansion).push(p);
    expOf.set(p.idProduct, p.idExpansion);
  }
  // Ancrages connus : séries JP déjà reliées par TCGdex, séries EN/FR à exclure
  const jpAnchor = new Map(), enExp = new Set();
  for (const [sid, pid] of anchors.ja) { const e = expOf.get(pid); if (e) jpAnchor.set(sid, e); }
  for (const pid of anchors.fr) { const e = expOf.get(pid); if (e) enExp.add(e); }
  const expNames = new Map();
  for (const [e, ps] of byExp) { const m = new Map(); for (const p of ps) { const k = norm(p.name); m.set(k, (m.get(k) || 0) + 1); } expNames.set(e, m); }
  const nameIdx = new Map();
  for (const [e, m] of expNames) for (const k of m.keys()) { if (!nameIdx.has(k)) nameIdx.set(k, new Set()); nameIdx.get(k).add(e); }

  // 1) Série Limitless → extension Cardmarket (ancrage, sinon meilleure ressemblance des noms)
  const pairs = [];
  const used = new Set(jpAnchor.values());
  for (const [code, s] of Object.entries(lim.sets)) {
    if (jpAnchor.has(code)) continue;
    const m = new Map(); for (const c of s.cards) { const k = norm(c[2]); if (k) m.set(k, (m.get(k) || 0) + 1); }
    const cand = new Set(); for (const k of m.keys()) for (const e of nameIdx.get(k) || []) cand.add(e);
    for (const e of cand) {
      if (enExp.has(e) || used.has(e)) continue;
      const em = expNames.get(e); let inter = 0, tot = 0;
      for (const [k, v] of m) inter += Math.min(v, em.get(k) || 0);
      for (const v of m.values()) tot += v; for (const v of em.values()) tot += v;
      const j = inter / (tot - inter);
      if (j >= 0.45 && inter >= 4) pairs.push([j, code, e]);
    }
  }
  pairs.sort((a, b) => b[0] - a[0]);
  const map = new Map(jpAnchor);
  for (const [, code, e] of pairs) if (!map.has(code) && !used.has(e)) { map.set(code, e); used.add(e); }

  // 2) Cartes absentes de TCGdex
  const have = new Set(tcg.cards.map((c) => c[0].toUpperCase()));
  const haveNo = new Map();
  for (const c of tcg.cards) { const sid = c[0].slice(0, c[0].length - c[1].length - 1); if (!haveNo.has(sid)) haveNo.set(sid, new Set()); haveNo.get(sid).add(String(c[1]).replace(/^0+(?=\d)/, "")); }
  const cards = [], sets = {}, prices = {};
  let priced = 0;
  for (const [code, s] of Object.entries(lim.sets)) {
    const tset = tcg.sets[code];
    const pad = tset ? (tcg.cards.find((c) => c[0].startsWith(code + "-"))?.[1].length || 3) : 3;
    const nos = haveNo.get(code) || new Set();
    const missing = s.cards.filter(([no]) => !nos.has(String(no).replace(/^0+(?=\d)/, "")));
    if (!missing.length) continue;
    if (!tset) sets[code] = { n: s.nja || s.n, en: s.n, of: officialCount(s.cards), tot: s.cards.length, ab: "", se: "", rel: s.rel || 0, lim: 1 };
    // Prix : produits de l'extension Cardmarket, regroupés par nom (dans l'ordre des numéros)
    const e = map.get(code), grp = new Map();
    if (e) for (const p of [...byExp.get(e)].sort((a, b) => a.idProduct - b.idProduct)) { const k = norm(p.name); if (!grp.has(k)) grp.set(k, []); grp.get(k).push(p.idProduct); }
    const sameName = new Map();
    for (const c of s.cards) { const k = norm(c[2]); if (!sameName.has(k)) sameName.set(k, []); sameName.get(k).push(c[0]); }
    for (const [no, nm, en, rar] of missing) {
      const id = code + "-" + (/^\d+$/.test(no) ? no.padStart(pad, "0") : no);
      if (have.has(id.toUpperCase())) continue;
      have.add(id.toUpperCase());
      cards.push([id, /^\d+$/.test(no) ? no.padStart(pad, "0") : no, nm, 0, 0, "", 1]);
      const k = norm(en), list = grp.get(k);
      if (!list) continue;
      const sib = sameName.get(k) || [no];
      const i = sib.indexOf(no);
      const pid = list[Math.min(i, list.length - 1)];
      const g = price.get(pid);
      prices[id] = { pid, en, r: rar, amb: list.length !== sib.length || list.length > 1 ? 1 : 0, p: g ? pick(g) : null };
      if (g) priced++;
    }
  }
  return { cards, sets, prices, stats: { cards: cards.length, priced, sets: Object.keys(sets).length, mapped: map.size }, cm: { byExp, enExp, price, pick } };
}
const pick = (g) => { const o = {}; for (const k of ["trend", "avg1", "avg7", "avg30", "low", "avg", "trend-holo", "avg7-holo", "avg30-holo", "low-holo", "avg-holo"]) if (g[k] != null) o[k] = g[k]; return o; };
