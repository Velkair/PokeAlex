// Index des cartes d'une autre langue (japonais, anglais) pour la recherche par numéro.
// Construit en une fois depuis TCGdex : liste des cartes + détail de chaque série (dénominateur, date, code).
export const LANGS = ["ja", "en"];
const isPocket = (id) => /^(A\d|P-A|B\d)/.test(id);
const MAX_AGE = 24 * 3600e3;

async function getJSON(u, ms = 15000) {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(u, { signal: AbortSignal.timeout(ms) });
      if (r.ok) return await r.json();
      if (r.status === 404) return null;
    } catch (e) {}
    await new Promise((s) => setTimeout(s, 400 * (i + 1)));
  }
  throw new Error("fetch " + u);
}

export async function buildIndex(lang) {
  const api = `https://api.tcgdex.net/v2/${lang}/`;
  const [cards, sets] = await Promise.all([getJSON(api + "cards", 25000), getJSON(api + "sets", 20000)]);
  const S = {};
  const list = sets.filter((s) => !isPocket(s.id));
  for (let i = 0; i < list.length; i += 24) {
    await Promise.all(list.slice(i, i + 24).map(async (s) => {
      let d = null;
      try { d = await getJSON(api + "sets/" + encodeURIComponent(s.id), 10000); } catch (e) {}
      S[s.id] = {
        n: s.name, of: s.cardCount?.official || 0, tot: s.cardCount?.total || 0,
        ab: d?.abbreviation?.official || "", se: d?.serie?.id || "",
        rel: d?.releaseDate ? Date.parse(d.releaseDate) || 0 : 0,
      };
    }));
  }
  return {
    updated: Date.now(), lang,
    cards: cards.filter((c) => !isPocket(c.id)).map((c) => [c.id, c.localId, c.name, c.image ? 1 : 0]),
    sets: S, dupes: {},
  };
}

// Reconstruit l'index d'une langue s'il a plus de 24 h. Renvoie true si un travail a été fait.
export async function refreshIndexes(store, budgetMs = 20000) {
  const t0 = Date.now();
  for (const lang of LANGS) {
    if (Date.now() - t0 > budgetMs / 2) break;
    const cur = await store.get("w-index-" + lang);
    if (cur && Date.now() - cur.updated < MAX_AGE) continue;
    const idx = await buildIndex(lang);
    if (idx.cards.length > 1000) await store.set("w-index-" + lang, idx);
    console.log("index", lang, idx.cards.length, Object.keys(idx.sets).length);
    return true;
  }
  return false;
}
