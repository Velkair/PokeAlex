// Contrôle des fiches Cardmarket par les attaques (lib/cmfill.mjs) : cas réels qui donnaient un faux prix.
import { auditAttacks, atkMatch } from "../scripts/lib/cmfill.mjs";
let ko = 0;
const ok = (n, c) => { console.log((c ? "OK " : "KO ") + n); if (!c) ko++; };
const catalog = [
  { idProduct: 278420, idExpansion: 1562, name: "Vulpix Lv.20 [Find Wilfire | Brushfire | Inflame]" },
  { idProduct: 278523, idExpansion: 1562, name: "Vulpix Lv.12 [Reheat | Confuse Ray]" },
  { idProduct: 1, idExpansion: 9, name: "Kingdra [Water Cyclone | Rapids]" },
  { idProduct: 2, idExpansion: 9, name: "Kingdra [Crystal Type | Aquabomb | Dual Burn]" },
  { idProduct: 3, idExpansion: 9, name: "Espathra [Psy Flash]" },
  { idProduct: 4, idExpansion: 9, name: "Tinkaton [Knock Off | Wild Press]" },
  { idProduct: 5, idExpansion: 9, name: "Pikachu [Growl | Thundershock]" },
  { idProduct: 6, idExpansion: 9, name: "Pikachu [Recharge | Thunderbolt]" },
  { idProduct: 7, idExpansion: 9, name: "Pikachu [Scratch | Thunderbolt]" },
];
const cards = [["pl1-102", "102", "Goupix"], ["k-148", "148", "Hyporoi"], ["k-H14", "H14", "Hyporoi"], ["e-1", "1", "Ensorcelvette"], ["t-1", "1", "Forgelina"], ["p-1", "1", "Pikachu"], ["p-4", "4", "Pikachu"]];
const linked = new Map([["pl1-102", 278420], ["k-148", 1], ["k-H14", 2], ["e-1", 3], ["t-1", 4], ["p-1", 5], ["p-4", 5]]);
const atk = new Map([["pl1-102", ["Reheat", "Confuse Ray"]], ["k-148", ["Crystal Type", "Aquabomb", "Dual Burn"]], ["k-H14", ["Water Cyclone", "Rapids"]], ["e-1", ["Psychic Flash"]], ["t-1", ["Crushing Blow"]], ["p-1", ["Growl", "Thundershock"]], ["p-4", ["Recharge", "Thunderbolt"]]]);
const r = auditAttacks({ cards, linked, catalog, atk });
ok("Goupix 102/127 → fiche Lv.12 (0,26 €) et non Lv.20 (70 €)", linked.get("pl1-102") === 278523);
ok("deux fiches inversées dans une série → remises à leur place", linked.get("k-148") === 2 && linked.get("k-H14") === 1);
ok("écart de traduction (Psy Flash / Psychic Flash) → fiche gardée", linked.get("e-1") === 3);
ok("attaques sans rien en commun, pas d'autre fiche → pas de prix", !linked.has("t-1"));
ok("bonne fiche gardée", linked.get("p-1") === 5);
ok("plusieurs fiches au même nom → celle aux bonnes attaques", linked.get("p-4") === 6);
ok("fiche sans attaques dans son nom → on ne juge pas", atkMatch(["X"], "Pikachu") === null);
console.log(JSON.stringify(r.stats));
process.exit(ko ? 1 : 0);
