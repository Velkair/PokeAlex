// Base officielle japonaise (pokemon-card.com) : complète les cartes japonaises absentes
// de TCGdex et de Limitless (promos, packs spéciaux, rééditions comme le Promo Card Pack 25th…).
// 1) liste complète des cartes (≈ 600 pages, rafraîchie chaque semaine)
// 2) fiche détaillée (numéro + produit) uniquement pour les cartes qui manquent chez nous,
//    gardée pour toujours (une fiche ne change pas) ; quelques milliers par nuit au maximum.
import fs from "fs";

const BASE = "https://www.pokemon-card.com";
const UA = { "user-agent": "PokeAlex/1.0 (outil perso de cotation; github.com/Velkair/PokeAlex)" };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const unesc = (s) => s.replace(/&nbsp;/g, " ").replace(/&#0?39;/g, "'").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">");
export const nk = (s) => String(s || "").normalize("NFKC").replace(/<[^>]+>/g, "").replace(/[\s・･]/g, "").toLowerCase();

async function get(url, tries = 3) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(30000) });
      if (r.ok) return await r.text();
      if (r.status === 404) return null;
    } catch {}
    await sleep(2500 * (i + 1));
  }
  throw new Error("injoignable : " + url);
}

// Étape « liste » : reprend où elle s'était arrêtée, budget de temps
export async function pcjList(store, maxMs = 10 * 60e3) {
  const t0 = Date.now();
  const st = (await store.get("w-pcj")) || { list: {}, det: {} };
  const WEEK = 7 * 864e5;
  if (st.listDone && Date.now() - st.listDone < WEEK) return { done: true, idle: true, cards: Object.keys(st.list).length };
  if (!st.run) st.run = { page: 1, max: 0, seen: 0, start: Date.now() };
  while (Date.now() - t0 < maxMs) {
    const t = await get(`${BASE}/card-search/resultAPI.php?regulation_sidebar_form=all&page=${st.run.page}`);
    const j = JSON.parse(t);
    st.run.max = j.maxPage || st.run.max;
    for (const c of j.cardList || []) {
      const f = (c.cardThumbFile || "").replace("/assets/images/card_images/large/", "");
      st.list[c.cardID] = [f, unesc(c.cardNameAltText || "")];
      st.run.seen++;
    }
    st.run.page++;
    if (st.run.page > st.run.max) { st.listDone = Date.now(); st.listN = st.run.seen; delete st.run; break; }
    await sleep(350);
  }
  await store.set("w-pcj", st);
  return { done: !st.run, page: st.run?.page, max: st.run?.max, cards: Object.keys(st.list).length };
}

function parseDetail(h) {
  const sub = h.match(/class="subtext[^"]*"[^>]*>([\s\S]*?)<\/div>/)?.[1] || "";
  const reg = sub.match(/alt="([^"]*)"/)?.[1] || "";
  const t = unesc(sub.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
  const m = t.match(/([A-Za-z0-9\-]+)\s*\/\s*([A-Za-z0-9\-]+)/);
  const prod = unesc(h.match(/<li class="List_item"><a[^>]*>([\s\S]*?)<\/a>/)?.[1] || "").trim();
  const name = unesc(h.match(/<h1 class="Heading1[^"]*">([\s\S]*?)<\/h1>/)?.[1]?.replace(/<[^>]+>/g, "") || "").trim();
  return [m ? m[1] : "", m ? m[2] : "", prod, reg, name];
}

const multi = (arr) => { const m = new Map(); for (const k of arr) m.set(k, (m.get(k) || 0) + 1); return m; };

// Dossiers officiels → séries déjà connues (TCGdex + Limitless), par ressemblance des noms japonais
export function mapFolders(st, idx) {
  const fold = new Map();
  for (const [id, [f, n]] of Object.entries(st.list)) {
    const F = f.split("/")[0]; if (!F) continue;
    if (!fold.has(F)) fold.set(F, []);
    fold.get(F).push([id, nk(n)]);
  }
  const setNames = new Map(), nameIdx = new Map();
  for (const c of idx.cards) {
    const sid = c[0].slice(0, c[0].length - String(c[1]).length - 1);
    if (!setNames.has(sid)) setNames.set(sid, []);
    setNames.get(sid).push(nk(c[2]));
  }
  const setM = new Map([...setNames].map(([s, a]) => [s, multi(a)]));
  for (const [s, m] of setM) for (const k of m.keys()) { if (!nameIdx.has(k)) nameIdx.set(k, new Set()); nameIdx.get(k).add(s); }
  const res = new Map();
  for (const [F, cards] of fold) {
    const m = multi(cards.map((c) => c[1]));
    const cand = new Set(); for (const k of m.keys()) for (const s of nameIdx.get(k) || []) cand.add(s);
    let best = null;
    for (const s of cand) {
      const sm = setM.get(s); let inter = 0;
      for (const [k, v] of m) inter += Math.min(v, sm.get(k) || 0);
      const cover = inter / cards.length, j = inter / (cards.length + [...sm.values()].reduce((a, b) => a + b, 0) - inter);
      const sc = cover + j;
      if (cover >= 0.6 && (!best || sc > best.sc)) best = { s, sc, cover };
    }
    // Cartes du dossier absentes de la série reliée (ou tout le dossier s'il n'est relié à rien)
    let missing = cards;
    if (best) {
      const left = new Map(setM.get(best.s));
      missing = cards.filter(([, k]) => { const v = left.get(k) || 0; if (v > 0) { left.set(k, v - 1); return false; } return true; });
    }
    res.set(F, { set: best?.s || null, cover: best?.cover || 0, cards, missing });
  }
  return res;
}

// Étape « fiches » : numéro + produit des cartes manquantes
export async function pcjDetails(store, idx, maxMs = 15 * 60e3) {
  const t0 = Date.now();
  const st = (await store.get("w-pcj")) || { list: {}, det: {} };
  if (!Object.keys(st.list).length) return { done: true, idle: true };
  const map = mapFolders(st, idx);
  const todo = [];
  for (const [, v] of map) for (const [id] of v.missing) if (!st.det[id]) todo.push(id);
  todo.sort((a, b) => b - a); // les plus récentes d'abord
  let n = 0, i = 0;
  const worker = async () => {
    while (i < todo.length && Date.now() - t0 < maxMs) {
      const id = todo[i++];
      try { const h = await get(`${BASE}/card-search/details.php/card/${id}/regu/all`); if (h) { st.det[id] = parseDetail(h); n++; } } catch {}
      await sleep(250);
      if (n && n % 400 === 0) await store.set("w-pcj", st);
    }
  };
  await Promise.all([worker(), worker()]);
  await store.set("w-pcj", st);
  return { done: i >= todo.length, fetched: n, left: Math.max(0, todo.length - i), known: Object.keys(st.det).length };
}

// Noms anglais (Pokémon) pour relier aux fiches Cardmarket
let JPEN = null, JPK = [];
function enName(jp) {
  if (!JPEN) { try { JPEN = JSON.parse(fs.readFileSync(new URL("../../app/jpnames-en.json", import.meta.url), "utf8")); } catch { JPEN = {}; } JPK = Object.keys(JPEN).sort((a, b) => b.length - a.length); }
  let s = String(jp).normalize("NFKC"), pre = "";
  for (const [a, b] of [["メガ", "M "], ["かがやく", "Radiant "], ["ヒスイ", "Hisuian "], ["アローラ", "Alolan "], ["ガラル", "Galarian "], ["パルデア", "Paldean "], ["ダーク", "Dark "]])
    if (s.startsWith(a) && JPK.some((k) => s.slice(a.length).startsWith(k))) { pre += b; s = s.slice(a.length); }
  for (const k of JPK) if (s.startsWith(k)) return (pre + JPEN[k] + " " + s.slice(k.length).replace(/δ.*$/, "").trim()).trim();
  return "";
}
const normEn = (s) => String(s).split(" [")[0].replace(/\([^)]*\)/g, " ").toLowerCase().replace(/[éè]/g, "e").replace(/-/g, " ").replace(/[^a-z0-9' &]/g, "").replace(/\s+/g, " ").trim();

// Cartes ajoutées à l'index japonais + prix Cardmarket quand la fiche peut être reliée
export function buildPcjSupplement(st, idx, cm) {
  const map = mapFolders(st, idx);
  const have = new Set(idx.cards.map((c) => c[0].toUpperCase()));
  const haveNo = new Map();
  for (const c of idx.cards) { const sid = c[0].slice(0, c[0].length - String(c[1]).length - 1); if (!haveNo.has(sid)) haveNo.set(sid, new Set()); haveNo.get(sid).add(String(c[1]).replace(/^0+(?=\d)/, "").toUpperCase()); }
  // date de sortie estimée des dossiers inconnus : série connue dont les numéros de fiche officiels sont les plus proches
  const anchors = [];
  for (const [, v] of map) if (v.set && idx.sets[v.set]?.rel) { const ids = v.cards.map((c) => +c[0]).sort((a, b) => a - b); anchors.push([ids[ids.length >> 1], idx.sets[v.set].rel]); }
  anchors.sort((a, b) => a[0] - b[0]);
  const relOf = (cid) => { let b = null; for (const a of anchors) if (!b || Math.abs(a[0] - cid) < Math.abs(b[0] - cid)) b = a; return b ? b[1] : 0; };

  const cards = [], sets = {}, prices = {};
  for (const [F, v] of map) {
    const rows = v.missing.map(([id]) => [id, st.det[id]]).filter(([, d]) => d && /\d/.test(d[0]));
    if (!rows.length) continue;
    // Dossiers officiels dont la série existe (vide) chez TCGdex : on garde son nom
    const ALIAS = { "L1-Bhg": "L1a", "L1-Bss": "L1b", "L2-B": "L2", "L3-B": "L3" };
    const code = v.set || ALIAS[F] || F;
    const nos = haveNo.get(code) || new Set();
    if (!v.set && !idx.sets[code]?.n) {
      const dens = multi(rows.map(([, d]) => d[1]));
      const den = [...dens].sort((a, b) => b[1] - a[1])[0][0];
      const prods = multi(rows.map(([, d]) => d[2]).filter(Boolean));
      const top = [...prods].sort((a, b) => b[1] - a[1])[0];
      const promo = /(^|-)P$|P$/.test(F) && !/^\d+$/.test(den);
      const prod = promo ? "Cartes promo " + F : top && top[1] >= rows.length / 2 ? top[0] : F;
      const ids = rows.map(([id]) => +id).sort((a, b) => a - b);
      const era = [[/^SV|^sv/, 2023], [/^M\d|^MC|^MBG|^M-P/, 2025], [/^S\d|^S[A-Z]|^S-P/, 2020], [/^SM/, 2017], [/^XY|^CP/, 2014], [/^BW/, 2011], [/^L\d|^LL|^LP/, 2010], [/^DPt/, 2009], [/^DP/, 2007], [/^PCG|^ADV/, 2005]].find(([r]) => r.test(F));
      sets[code] = { n: prod, of: /^\d+$/.test(den) ? +den : 0, tot: rows.length, ab: F, se: "", rel: era ? Date.UTC(era[1], 0, 1) : relOf(ids[ids.length >> 1]), pc: 1 };
    }
    const pad = v.set ? (idx.cards.find((c) => c[0].startsWith(code + "-"))?.[1].length || 3) : 3;
    for (const [cid, d] of rows) {
      const raw = d[0], no = /^\d+$/.test(raw) ? raw.padStart(pad, "0") : raw;
      const key = String(no).replace(/^0+(?=\d)/, "").toUpperCase();
      const id = code + "-" + no;
      if (nos.has(key) || have.has(id.toUpperCase())) continue;
      have.add(id.toUpperCase()); nos.add(key);
      const nm = d[4] || st.list[cid][1];
      cards.push([id, no, nm, 0, 0, "", 1]);
      prices[id] = { img: st.list[cid][0], pc: +cid, en: enName(nm), r: "", src: "pc" };
    }
  }
  // Prix Cardmarket : produit dont le nom anglais correspond, dans l'extension la plus probable
  if (cm) {
    const { byExp, enExp } = cm;
    const bySet = new Map();
    for (const [id, p] of Object.entries(prices)) { const s = id.slice(0, id.lastIndexOf("-")); if (!bySet.has(s)) bySet.set(s, []); bySet.get(s).push([id, p]); }
    const used = new Set();
    for (const [s, list] of bySet) {
      const want = multi(list.map(([, p]) => normEn(p.en)).filter(Boolean));
      if (want.size < 1) continue;
      let best = null;
      for (const [e, ps] of byExp) {
        if (enExp.has(e) || used.has(e)) continue;
        let hit = 0; const names = ps.map((p) => normEn(p.name));
        for (const [k, c] of want) { const n = names.filter((x) => x === k || x.startsWith(k + " ")).length; hit += Math.min(c, n); }
        const sc = hit / (list.length + ps.length / 4);
        if (hit >= Math.min(3, list.length) && (!best || sc > best.sc)) best = { e, sc, hit };
      }
      if (!best || best.hit < Math.max(1, list.length * 0.5)) continue;
      if (list.length >= 5) used.add(best.e);
      const ps = byExp.get(best.e).slice().sort((a, b) => a.idProduct - b.idProduct);
      const seen = new Map();
      for (const [id, p] of list.sort((a, b) => a[0].localeCompare(b[0], "en", { numeric: true }))) {
        const k = normEn(p.en); if (!k) continue;
        const cands = ps.filter((x) => { const n = normEn(x.name); return n === k || n.startsWith(k + " "); });
        if (!cands.length) continue;
        const i = seen.get(k) || 0; seen.set(k, i + 1);
        const pr = cands[Math.min(i, cands.length - 1)];
        p.pid = pr.idProduct; p.amb = cands.length > 1 ? 1 : 0; p.en = pr.name.split(" [")[0];
        const g = cm.price.get(pr.idProduct);
        if (g) p.p = cm.pick(g);
      }
    }
  }
  return { cards, sets, prices, stats: { cards: cards.length, sets: Object.keys(sets).length, priced: Object.values(prices).filter((p) => p.p).length } };
}
