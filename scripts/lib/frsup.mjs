// Complément de la base française : TCGdex n'a pas toujours la version française d'une carte
// (ex. Arceus : 9 cartes sur 111) ni certaines séries sorties en France. On reprend la fiche
// anglaise (même produit Cardmarket, même prix) avec le nom du Pokémon traduit en français.
import fs from "fs";
import { PROMO_SETS } from "./namefix.mjs";

// Séries sorties en français mais absentes de TCGdex FR (nom français affiché)
const FR_SETS = {
  lc: "Collection Légendaire", gym1: "Gym Heroes", gym2: "Gym Challenge", base4: "Set de Base 2",
  ex7: "Team Rocket Returns", bw11: "Trésors Légendaires", pop5: "POP Série 5", pop6: "POP Série 6",
  pop8: "POP Série 8", ru1: "Pokémon Rumble", mfb: "Mon premier combat",
};
let EN2FR = null, ENK = [];
function frName(en) {
  if (!EN2FR) {
    EN2FR = {};
    try {
      const rd = (f) => JSON.parse(fs.readFileSync(new URL("../../app/" + f, import.meta.url), "utf8"));
      const jf = rd("jpnames.json"), je = rd("jpnames-en.json");
      for (const [jp, e] of Object.entries(je)) if (jf[jp]) EN2FR[e] = jf[jp];
    } catch {}
    ENK = Object.keys(EN2FR).sort((a, b) => b.length - a.length);
  }
  let s = String(en);
  const own = s.match(/^(.+?)'s (.+)$/);
  if (own) {
    const O = { Blaine: "Auguste", Brock: "Pierre", Erika: "Érika", "Lt. Surge": "Major Bob", Misty: "Ondine", Sabrina: "Morgane", Koga: "Koga", Giovanni: "Giovanni", Rocket: "Rocket" }[own[1]] || own[1];
    const p = frName(own[2]);
    if (p !== own[2]) return p + (/^[AEIOUÉÈ]/i.test(O) ? " d'" : " de ") + O;
  }
  for (const [a, b] of [["Dark ", " obscur"], ["Light ", " lumineux"], ["Shining ", " brillant"]])
    if (s.startsWith(a)) { const r = frName(s.slice(a.length)); if (r !== s.slice(a.length)) return r.replace(/^(\S+)/, "$1" + b); }
  for (const k of ENK) if (s === k || s.startsWith(k + " ") || s.startsWith(k + "-")) return EN2FR[k] + s.slice(k.length).replace(/^-/, "-").replace(/ LV\.X/, " NIV.X");
  return s;
}

export function buildFrSupplement(fr, en) {
  const have = new Set(fr.cards.map((c) => c[0]));
  const frCount = new Map();
  for (const c of fr.cards) { const s = c[0].slice(0, c[0].length - String(c[1]).length - 1); frCount.set(s, (frCount.get(s) || 0) + 1); }
  const cards = [], sets = {};
  for (const c of en.cards) {
    const sid = c[0].slice(0, c[0].length - String(c[1]).length - 1);
    const inFr = !!fr.sets[sid];
    if (!inFr && !FR_SETS[sid]) continue;
    if (inFr && PROMO_SETS.has(sid)) continue; // promo absente en FR = promo non sortie en France
    if (have.has(c[0])) continue;
    have.add(c[0]);
    cards.push([c[0], c[1], frName(c[2]), c[3] ? 1 : 0, 0, "", 2]);
    if (!inFr && !sets[sid] && en.sets[sid]) sets[sid] = { ...en.sets[sid], n: FR_SETS[sid], en: en.sets[sid].n, sup: 1 };
  }
  // Séries françaises sans nom / date chez TCGdex : on reprend la fiche anglaise
  for (const [k, v] of Object.entries(fr.sets)) if ((!v.n || !v.rel || !v.tot) && en.sets[k]) sets[k] = { ...en.sets[k], ...Object.fromEntries(Object.entries(v).filter(([, x]) => x)) };
  return { cards, sets, stats: { cards: cards.length, sets: Object.keys(sets).length } };
}
