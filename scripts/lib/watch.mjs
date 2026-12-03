// Surveillance quotidienne des prix de TOUTES les cartes Pokémon françaises.
// Repère les cartes qui montent (moyenne 7 j vs moyenne 30 j, et saut depuis la veille)
// et renvoie celles qui méritent une alerte. Travaille par étapes pour tenir dans 30 s.

const API = "https://api.tcgdex.net/v2/fr/";
const CYCLE_EVERY = 20 * 3600e3; // un tour complet par jour
const CONCURRENCY = 24;

// Seuils d'alerte (« prend de la valeur d'un coup »)
export const ALERT = { minPrice: 2, minRise: 0.3, minGain: 2, jumpRise: 0.5, jumpGain: 3, cooldownDays: 7 };

const getJSON = async (u) => {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(u);
      if (r.ok) return await r.json();
      if (r.status === 404) return null;
    } catch (e) {}
    await new Promise((s) => setTimeout(s, 400 * (i + 1)));
  }
  throw new Error("fetch " + u);
};
const isPocket = (id) => /^(A\d|P-A|B\d)/.test(id);
const r2 = (x) => Math.round(x * 100) / 100;

async function newCycle() {
  const list = (await getJSON(API + "cards")) || [];
  const keep = list.filter((c) => !isPocket(c.id));
  return { started: Date.now(), ids: keep.map((c) => c.id), brief: Object.fromEntries(keep.map((c) => [c.id, [c.localId, c.name, c.image ? 1 : 0]])), idx: 0, movers: [], snap: {}, sets: {}, index: [], pids: {}, failed: [], retried: false, nocm: [] };
}

async function setInfo(st, sid) {
  if (!sid) return { ab: "", rel: 0 };
  if (!st.sets[sid]) {
    const s = await getJSON(API + "sets/" + encodeURIComponent(sid)).catch(() => null);
    st.sets[sid] = {
      ab: s?.abbreviation?.official || "", rel: s?.releaseDate ? Date.parse(s.releaseDate) : 0,
      n: s?.name || "", of: s?.cardCount?.official || 0, tot: s?.cardCount?.total || 0, se: s?.serie?.id || "",
    };
  }
  return st.sets[sid];
}

async function analyse(id, st, prev) {
  let c;
  try { c = await getJSON(API + "cards/" + encodeURIComponent(id)); } catch (e) { st.failed.push(id); return; }
  if (!c) return;
  // Index de recherche : [id, numéro, nom, photo FR ?, PV, illustrateur]
  st.index.push([c.id, c.localId, c.name, c.image ? 1 : 0, c.hp || 0, c.illustrator || ""]);
  await setInfo(st, c.set?.id);
  // Fiches Cardmarket utilisées par la carte (toutes versions confondues)
  const pids = new Set([c.pricing?.cardmarket?.idProduct, ...(c.variants_detailed || []).map((v) => v.pricing?.cardmarket?.idProduct || v.thirdParty?.cardmarket)].filter(Boolean));
  for (const pid of pids) (st.pids[pid] = st.pids[pid] || []).push(c.id);
  const p = c.pricing?.cardmarket;
  // Prix gardés pour le mode hors ligne de l'app (brocantes sans réseau)
  if (p?.idProduct) {
    const z = (x) => (x > 0 ? r2(x) : 0);
    const a = [p.idProduct, z(p.trend), z(p.avg7), z(p.avg30), z(p.low), z(p.avg1), z(p["trend-holo"]), z(p["avg7-holo"]), z(p["avg30-holo"]), z(p["low-holo"]), (c.variants?.reverse ? 1 : 0) + (c.variants?.holo && !c.variants?.normal ? 2 : 0)];
    (st.off = st.off || {})[id] = a;
  }
  if (!p || ![p.trend, p.avg7, p.avg30, p.avg, p.low].some((x) => x > 0)) { st.nocm.push(c.id); return; }
  const t = p.trend > 0 ? p.trend : null, a7 = p.avg7 > 0 ? p.avg7 : null, a30 = p.avg30 > 0 ? p.avg30 : null;
  const vals = [t, a7, a30].filter(Boolean).sort((x, y) => x - y);
  if (!vals.length) return;
  const med = vals.length === 3 ? vals[1] : vals.reduce((x, y) => x + y) / vals.length;
  if (med >= 1) st.snap[id] = r2(med); // photo du jour, pour comparer demain

  if (!a7 || !a30 || a30 < 1) return;
  const rise = a7 / a30 - 1;
  const before = prev?.[id];
  const jump = before && t ? t / before - 1 : 0;
  if (rise < 0.1 && jump < 0.3) return;

  // Contrôle croisé TCGplayer : écarte les fiches Cardmarket rattachées à la mauvaise carte
  const tp = c.pricing?.tcgplayer || {};
  const us = Object.values(tp).filter((x) => x && typeof x === "object").map((x) => x.marketPrice || x.midPrice).filter((x) => x > 0);
  const eurUS = us.length ? Math.min(...us) * 0.9 : null;
  const mismatch = eurUS ? (a7 < eurUS / 3 && eurUS - a7 > 0.5) || (a7 > eurUS * 3 && a7 - eurUS > 0.5) : false;

  const si = await setInfo(st, c.set?.id);
  const recent = si.rel && Date.now() - si.rel < 45 * 864e5;
  const warn = mismatch ? "prix Cardmarket peut-être d'une autre version" : recent ? "série récente : prix encore instables" : "";

  st.movers.push({
    id, n: c.name, s: c.set?.name || "", sid: c.set?.id || "", ab: si.ab, no: c.localId, of: c.set?.cardCount?.official || 0,
    r: c.rarity || "", img: c.image || "", pid: p.idProduct || null,
    trend: t, avg7: r2(a7), avg30: r2(a30), low: p.low ?? null, a1: p.avg1 ?? null, us: eurUS ? r2(eurUS) : null, rise: r2(rise), before: before || null, jump: r2(jump),
    ...(warn ? { warn } : {}),
  });
}

export function isAlert(m) {
  if (m.warn) return false;
  // La hausse doit se voir partout : moyenne 7 j, ventes d'hier ET offre la moins chère du moment
  // (si on trouve encore la carte à l'ancien prix, ce n'est pas une vraie hausse).
  const confirmed = m.a1 >= m.avg30 * 1.3 && m.low >= m.avg30 * 1.1;
  const steady = m.avg30 >= ALERT.minPrice && m.rise >= ALERT.minRise && m.avg7 - m.avg30 >= ALERT.minGain && m.trend >= m.avg30 * 1.25 && confirmed;
  const sudden = m.before >= ALERT.minPrice && m.jump >= ALERT.jumpRise && m.trend - m.before >= ALERT.jumpGain && m.low >= m.before * 1.1;
  return steady || sudden;
}

// store : { get(key), set(key, value|null) } — renvoie { done, alerts? }
export async function watchStep(store, budgetMs = 22000) {
  const t0 = Date.now();
  let st = await store.get("w-state");
  if (st && !st.index) st = null; // tour commencé avec l'ancienne version : on repart proprement
  if (!st) {
    const res = await store.get("w-result");
    if (res && Date.now() - res.updated < CYCLE_EVERY) return { done: true, idle: true };
    st = await newCycle();
  }
  const prev = await store.get("w-snap");

  while (st.idx < st.ids.length && Date.now() - t0 < budgetMs) {
    const batch = st.ids.slice(st.idx, st.idx + CONCURRENCY);
    await Promise.all(batch.map((id) => analyse(id, st, prev).catch(() => null)));
    st.idx += batch.length;
  }

  // Deuxième passage pour les cartes dont la fiche n'a pas répondu
  if (st.idx >= st.ids.length && st.failed.length && !st.retried) {
    st.ids = st.ids.concat(st.failed);
    st.failed = [];
    st.retried = true;
  }
  if (st.idx < st.ids.length) {
    await store.set("w-state", st);
    return { done: false, progress: st.idx, total: st.ids.length };
  }

  // Fin du tour : une même fiche Cardmarket utilisée par plusieurs cartes différentes = correspondance douteuse
  const dupes = {};
  for (const ids of Object.values(st.pids)) if (ids.length > 1) for (const id of ids) dupes[id] = ids.filter((x) => x !== id);
  for (const m of st.movers) if (dupes[m.id]) m.warn = m.warn || "plusieurs cartes partagent la même fiche Cardmarket";
  // Filet de sécurité : toute carte du catalogue figure dans l'index, même sans fiche détaillée
  const seen = new Set(st.index.map((x) => x[0]));
  for (const [id, b] of Object.entries(st.brief || {})) if (!seen.has(id)) st.index.push([id, b[0], b[1], b[2], 0, ""]);
  await store.set("w-index", { updated: Date.now(), cards: st.index, sets: st.sets, dupes });
  await store.set("w-nocm", st.nocm || []);

  // On publie la liste des tendances et on calcule les alertes
  const movers = st.movers.map((m) => ({ ...m, alert: isAlert(m) }));
  movers.sort((a, b) => Math.max(b.rise, b.jump) - Math.max(a.rise, a.jump));
  await store.set("w-result", { updated: Date.now(), checked: st.ids.length, movers: [...movers.slice(0, 400), ...movers.slice(400).filter((m) => m.alert)] });
  await store.set("w-snap", st.snap);
  if (st.off) await store.set("w-offline", { updated: Date.now(), p: st.off });
  await store.set("w-state", null);

  const notified = (await store.get("w-notified")) || {};
  const cool = ALERT.cooldownDays * 864e5;
  const alerts = movers.filter((m) => m.alert && !(notified[m.id] && Date.now() - notified[m.id] < cool));
  for (const a of alerts) notified[a.id] = Date.now();
  for (const k of Object.keys(notified)) if (Date.now() - notified[k] > 30 * 864e5) delete notified[k];
  await store.set("w-notified", notified);
  return { done: true, alerts };
}
