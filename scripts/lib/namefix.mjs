// Noms de cartes corrigés après vérification carte par carte (noms tronqués, traductions automatiques fausses, fautes)
// Fichiers : scripts/data/namefix-<langue>.json  { idCarte: nomCorrect }
import fs from "node:fs";
const cache = {};
export function nameFix(lang) {
  if (cache[lang]) return cache[lang];
  try { cache[lang] = JSON.parse(fs.readFileSync(new URL(`../data/namefix-${lang}.json`, import.meta.url), "utf8")); } catch { cache[lang] = {}; }
  return cache[lang];
}
// Séries de cartes promo : chaque pays a les siennes. Une promo absente de la base française
// n'est pas sortie en France (ex. Pikachu au chapeau de Van Gogh) : elle ne doit pas apparaître en FR.
export const PROMO_SETS = new Set(["basep", "np", "dpp", "hgssp", "bwp", "xyp", "smp", "swshp", "svp", "mep"]);
const SET_FR = { svp: "Promos Écarlate et Violet", mep: "Promos Méga-Évolution", basep: "Promos Wizards" };
const setOf = (c) => c[0].slice(0, c[0].length - String(c[1]).length - 1);
export function applyNames(lang, idx) {
  if (!idx?.cards) return idx;
  const F = nameFix(lang); let n = 0;
  if (lang === "fr") {
    const out = new Set(idx.cards.filter((c) => c[6] === 2 && PROMO_SETS.has(setOf(c))).map((c) => c[0]));
    if (out.size) {
      idx.cards = idx.cards.filter((c) => !out.has(c[0]));
      if (idx.dupes) for (const [k, v] of Object.entries(idx.dupes)) { if (out.has(k)) { delete idx.dupes[k]; continue; } const w = v.filter((x) => !out.has(x)); if (w.length) idx.dupes[k] = w; else delete idx.dupes[k]; }
    }
    for (const [k, v] of Object.entries(SET_FR)) if (idx.sets?.[k] && /Black Star|^[A-Z]+ /.test(idx.sets[k].n || "")) idx.sets[k].n = v;
  }
  for (const c of idx.cards) { const v = F[c[0]]; if (v && c[2] !== v) { c[2] = v; n++; } }
  return idx;
}
