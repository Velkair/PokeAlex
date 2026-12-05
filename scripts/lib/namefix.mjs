// Noms de cartes corrigés après vérification carte par carte (noms tronqués, traductions automatiques fausses, fautes)
// Fichiers : scripts/data/namefix-<langue>.json  { idCarte: nomCorrect }
import fs from "node:fs";
const cache = {};
export function nameFix(lang) {
  if (cache[lang]) return cache[lang];
  try { cache[lang] = JSON.parse(fs.readFileSync(new URL(`../data/namefix-${lang}.json`, import.meta.url), "utf8")); } catch { cache[lang] = {}; }
  return cache[lang];
}
export function applyNames(lang, idx) {
  if (!idx?.cards) return idx;
  const F = nameFix(lang); let n = 0;
  for (const c of idx.cards) { const v = F[c[0]]; if (v && c[2] !== v) { c[2] = v; n++; } }
  return idx;
}
