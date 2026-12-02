// Calcul par étapes de la liste des AR / Full Art (françaises, japonaises, anglaises) avec leur prix Cardmarket.
// Chaque appel avance d'un morceau (budget de temps) et sauvegarde sa progression,
// pour rester sous les limites de durée des fonctions Netlify.

const apiOf = (lang) => `https://api.tcgdex.net/v2/${lang}/`;

// Raretés « AR / FA » retenues (noms TCGdex en français) -> code court affiché
export const RARITIES_FR = {
  "Illustration rare": "AR",
  "Illustration spéciale rare": "SAR",
  "Ultra Rare": "FA",
  "Hyper rare": "Gold",
  "Méga Hyper Rare": "Gold",
  "Dresseur Full Art": "FA",
  "Chromatique ultra rare": "FA",
  "Shiny rare V": "FA",
  "Mega Attack Rare": "FA",
};
// Japonais / anglais : noms TCGdex en anglais -> codes imprimés sur les cartes japonaises
export const RARITIES_JA = {
  "Illustration rare": "AR",
  "Special illustration rare": "SAR",
  "Ultra Rare": "SR",
  "Secret Rare": "SR",
  "Hyper rare": "UR",
  "Mega Hyper Rare": "UR",
  "Shiny Ultra Rare": "SSR",
  "Character Rare": "CHR",
  "Character Super Rare": "CSR",
};
export const RARITIES_EN = {
  "Illustration rare": "AR",
  "Special illustration rare": "SAR",
  "Ultra Rare": "FA",
  "Hyper rare": "Gold",
  "Mega Hyper Rare": "Gold",
  "Shiny Ultra Rare": "FA",
};
const RAR = { fr: RARITIES_FR, ja: RARITIES_JA, en: RARITIES_EN };
export const RARITIES = RARITIES_FR;
export const STOCK_LANGS = ["fr", "ja", "en"];
const K = (lang, k) => (lang === "fr" ? k : k + "-" + lang);

const KEEP_MAX = 5; // on garde les cartes jusqu'à 5 € (le filtre 1 € se fait dans l'app)
const REFRESH_AFTER = 20 * 3600e3; // un cycle complet par nuit
const CONCURRENCY = 24;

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

async function newCycle(lang) {
  const ids = [];
  for (const r of Object.keys(RAR[lang])) {
    const list = (await getJSON(apiOf(lang) + "cards?rarity=" + encodeURIComponent(r))) || [];
    for (const c of list) if (!isPocket(c.id)) ids.push(c.id);
  }
  return { started: Date.now(), lang, ids: [...new Set(ids)], idx: 0, items: [], abbr: {} };
}

// Prix robuste : médiane de (tendance, moyenne 7 j, moyenne 30 j)
function priceOf(c) {
  const p = c.pricing?.cardmarket;
  if (!p) return null;
  const v = [p.trend, p.avg7, p.avg30].filter((x) => x > 0).sort((a, b) => a - b);
  if (!v.length) return null;
  const price = v.length === 3 ? v[1] : v.length === 2 ? (v[0] + v[1]) / 2 : v[0];
  const incoherent = v.length > 1 && v[v.length - 1] / v[0] > 4;
  // Contrôle croisé avec TCGplayer (correspondance indépendante, en USD)
  const tp = c.pricing?.tcgplayer || {};
  const us = Object.values(tp).filter((x) => x && typeof x === "object").map((x) => x.marketPrice || x.midPrice).filter((x) => x > 0);
  const usd = us.length ? Math.min(...us) : null;
  const eurUS = usd ? usd * 0.9 : null;
  const mismatch = eurUS ? (price < eurUS / 3 && eurUS - price > 0.5) || (price > eurUS * 3 && price - eurUS > 0.5) : false;
  return { pid: p.idProduct || null, trend: Math.round(price * 100) / 100, low: p.low ?? null, t: p.trend ?? null, avg7: p.avg7 ?? null, avg30: p.avg30 ?? null, us: usd, incoherent, mismatch };
}

async function card(id, st) {
  const lang = st.lang || "fr", API = apiOf(lang);
  const c = await getJSON(API + "cards/" + encodeURIComponent(id));
  if (!c) return null;
  const pr = priceOf(c);
  if (!pr || pr.trend > KEEP_MAX) return null;
  const sid = c.set?.id || "";
  if (sid && st.abbr[sid] === undefined) {
    const s = await getJSON(API + "sets/" + encodeURIComponent(sid)).catch(() => null);
    st.abbr[sid] = s?.abbreviation?.official || "";
    st.rel = st.rel || {};
    st.rel[sid] = s?.releaseDate || "";
  }
  const rel = st.rel?.[sid] ? Date.parse(st.rel[sid]) : 0;
  const recent = rel && Date.now() - rel < 45 * 864e5;
  const r = RAR[lang][c.rarity] || c.rarity;
  // Cartes japonaises : TCGplayer ne les cote pas, l'absence de 2e source n'est donc pas un signal d'alerte
  const why = pr.mismatch ? `prix Cardmarket sûrement celui d'une autre version (TCGplayer : ${pr.us.toFixed(2)} $)` : recent ? "série sortie il y a moins de 45 jours" : pr.incoherent ? "prix incohérents entre tendance et moyennes" : r !== "FA" && r !== "SR" && pr.trend < 0.1 ? "prix anormalement bas pour cette rareté" : !pr.us && lang !== "ja" ? "impossible à vérifier avec une 2ᵉ source" : "";
  delete pr.incoherent;
  delete pr.mismatch;
  return {
    id: c.id,
    n: c.name,
    s: c.set?.name || "",
    sid,
    no: c.localId,
    of: c.set?.cardCount?.official || 0,
    r,
    img: c.image || "",
    ...pr,
    ...(why ? { warn: why } : {}),
  };
}

// store : { get(key) -> objet|null, set(key, objet) }
export async function step(store, budgetMs = 20000, lang = "fr") {
  const t0 = Date.now();
  let st = await store.get(K(lang, "state3"));
  const result = await store.get(K(lang, "result3"));

  if (!st) {
    if (result && Date.now() - result.updated < REFRESH_AFTER) {
      return { done: true, updated: result.updated, count: result.items.length };
    }
    st = await newCycle(lang);
  }

  while (st.idx < st.ids.length && Date.now() - t0 < budgetMs) {
    const batch = st.ids.slice(st.idx, st.idx + CONCURRENCY);
    const got = await Promise.all(batch.map((id) => card(id, st).catch(() => null)));
    for (const g of got) if (g) st.items.push(g);
    st.idx += batch.length;
  }

  if (st.idx >= st.ids.length) {
    const idx = lang === "fr" ? await store.get("w-index") : null;
    const dupes = idx?.dupes || {};
    const items = st.items.map((i) => ({ ...i, ab: st.abbr[i.sid] || "", ...(dupes[i.id] && !i.warn ? { warn: "plusieurs cartes partagent la même fiche Cardmarket" } : {}) }));
    items.sort((a, b) => a.trend - b.trend);
    await store.set(K(lang, "result3"), { updated: Date.now(), lang, total: st.ids.length, items });
    await store.set(K(lang, "state3"), null);
    return { done: true, updated: Date.now(), count: items.length };
  }
  await store.set(K(lang, "state3"), st);
  return { done: false, progress: st.idx, total: st.ids.length };
}

// Avance toutes les langues dans le budget (le français en premier)
export async function stepAll(store, budgetMs = 22000) {
  const t0 = Date.now(), out = {};
  for (const lang of STOCK_LANGS) {
    const left = budgetMs - (Date.now() - t0);
    if (left < 3000) break;
    out[lang] = await step(store, left, lang);
  }
  return out;
}
export const resultKey = (lang) => K(lang, "result3");
