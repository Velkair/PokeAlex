// Vérification carte par carte des cartes sans prix : quand TCGdex ne relie pas une carte à sa fiche
// Cardmarket, on la cherche nous-mêmes dans le catalogue Cardmarket public :
//  1) l'extension Cardmarket de la série = celle des autres cartes de la série déjà reliées ;
//  2) dans cette extension, la fiche au même nom anglais (pas encore utilisée) ;
//  3) plusieurs cartes du même nom : attribuées dans l'ordre des numéros.
import fs from "fs";

export const normEn = (s) => String(s || "").split(" [")[0].replace(/\([^)]*\)/g, " ").toLowerCase()
  .normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[’']/g, "'").replace(/-/g, " ").replace(/♀/g, " f").replace(/♂/g, " m")
  .replace(/\b(delta species|δ)\b/g, " ").replace(/[^a-z0-9' &]/g, " ").replace(/\s+/g, " ").trim();

let JPEN = null, JPK = [];
export function enFromJp(jp) {
  if (!JPEN) { try { JPEN = JSON.parse(fs.readFileSync(new URL("../../app/jpnames-en.json", import.meta.url), "utf8")); } catch { JPEN = {}; } JPK = Object.keys(JPEN).sort((a, b) => b.length - a.length); }
  let s = String(jp).normalize("NFKC"), pre = "";
  if (/^[\x20-\x7E]+$/.test(s)) return s; // nom déjà en lettres latines
  const EN = { "草": "Grass", "炎": "Fire", "水": "Water", "雷": "Lightning", "超": "Psychic", "闘": "Fighting", "悪": "Darkness", "鋼": "Metal", "フェアリー": "Fairy", "ドラゴン": "Dragon", "無色": "Colorless" };
  const en = s.match(/^(?:基本)?(草|炎|水|雷|超|闘|悪|鋼|フェアリー)エネルギー$/); if (en) return EN[en[1]] + " Energy";
  if (/^闇のエネルギー$/.test(s)) return "Darkness Energy"; if (/^鋼のエネルギー$/.test(s)) return "Metal Energy";
  for (const [a, b] of [["メガ", "M "], ["かがやく", "Radiant "], ["ひかる", "Shining "], ["わるい", "Dark "], ["やさしい", "Light "], ["ヒスイ", "Hisuian "], ["アローラ", "Alolan "], ["ガラル", "Galarian "], ["パルデア", "Paldean "], ["ダーク", "Dark "], ["ロケット団の", "Team Rocket's "],
    ["タケシの", "Brock's "], ["カスミの", "Misty's "], ["マチスの", "Lt. Surge's "], ["エリカの", "Erika's "], ["キョウの", "Koga's "], ["ナツメの", "Sabrina's "], ["カツラの", "Blaine's "], ["サカキの", "Giovanni's "],
    ["ハヤトの", "Falkner's "], ["ツクシの", "Bugsy's "], ["アカネの", "Whitney's "], ["マツバの", "Morty's "], ["シジマの", "Chuck's "], ["ミカンの", "Jasmine's "], ["ヤナギの", "Pryce's "], ["イブキの", "Clair's "],
    ["アクア団の", "Team Aqua's "], ["マグマ団の", "Team Magma's "], ["ギンガ団の", "Team Galactic's "]])
    if (s.startsWith(a) && JPK.some((k) => s.slice(a.length).startsWith(k))) { pre += b; s = s.slice(a.length); }
  for (const k of JPK) if (s.startsWith(k)) {
    const rest = s.slice(k.length).replace(/&/g, " & ").trim();
    if (/[\u3040-\u30ff\u4e00-\u9fff]/.test(rest)) return ""; // suite non traduite (ex. objet « ラッキーメット ») : nom inconnu
    return (pre + JPEN[k] + " " + rest).trim();
  }
  return "";
}

const sidOf = (c) => c[0].slice(0, c[0].length - String(c[1]).length - 1);

// cards : [[id, numéro, nom…]] ; linked : Map id → pid ; enName : id → nom anglais ; catalog : produits Cardmarket
export function fillByName({ cards, linked, enName, catalog, skipExp }) {
  const prod = new Map(catalog.map((p) => [p.idProduct, p]));
  const byExp = new Map();
  for (const p of catalog) { if (!byExp.has(p.idExpansion)) byExp.set(p.idExpansion, []); byExp.get(p.idExpansion).push(p); }
  const used = new Set(linked.values());
  // extensions Cardmarket de chaque série, d'après les cartes déjà reliées
  const expVotes = new Map();
  for (const c of cards) {
    const pid = linked.get(c[0]); if (!pid) continue;
    const e = prod.get(pid)?.idExpansion; if (!e) continue;
    const s = sidOf(c); if (!expVotes.has(s)) expVotes.set(s, new Map());
    const m = expVotes.get(s); m.set(e, (m.get(e) || 0) + 1);
  }
  const bySet = new Map();
  for (const c of cards) { if (linked.get(c[0])) continue; const s = sidOf(c); if (!bySet.has(s)) bySet.set(s, []); bySet.get(s).push(c); }
  // Séries dont aucune carte n'est reliée : on cherche l'extension Cardmarket qui contient le plus de leurs noms
  const nameExp = new Map();
  for (const p of catalog) { if (skipExp?.has(p.idExpansion)) continue; const k = normEn(p.name); if (!nameExp.has(k)) nameExp.set(k, new Map()); const m = nameExp.get(k); m.set(p.idExpansion, (m.get(p.idExpansion) || 0) + 1); }
  const takenExp = new Set();
  for (const v of expVotes.values()) for (const e of v.keys()) takenExp.add(e);
  const guessExp = (list) => {
    const want = new Map(); for (const c of list) { const k = normEn(enName(c)); if (k) want.set(k, (want.get(k) || 0) + 1); }
    const n = [...want.values()].reduce((a, b) => a + b, 0); if (n < 3) return null;
    const score = new Map();
    for (const [k, c] of want) for (const [e, m] of nameExp.get(k) || []) score.set(e, (score.get(e) || 0) + Math.min(c, m));
    let best = null;
    for (const [e, sc] of score) { if (takenExp.has(e)) continue; const size = (byExp.get(e) || []).length, q = sc / n - Math.max(0, size - n) / (4 * Math.max(n, size));
      if (sc / n >= 0.6 && (!best || q > best.q)) best = { e, q, sc }; }
    return best ? [best.e] : null;
  };
  const out = new Map(); let noSet = 0, noName = 0, amb = 0, guessed = 0;
  for (const [s, list] of bySet) {
    const votes = expVotes.get(s);
    let exps;
    if (votes) { const tot = [...votes.values()].reduce((a, b) => a + b, 0); exps = [...votes].filter(([, n]) => n >= Math.max(1, tot * 0.15)).map(([e]) => e); }
    else { exps = guessExp(list); if (!exps) { noSet += list.length; continue; } takenExp.add(exps[0]); guessed++; }
    const pool = exps.flatMap((e) => byExp.get(e) || []).filter((p) => !used.has(p.idProduct)).sort((a, b) => a.idProduct - b.idProduct);
    const groups = new Map();
    for (const c of list.sort((a, b) => String(a[1]).localeCompare(String(b[1]), "en", { numeric: true }))) {
      const k = normEn(enName(c)); if (!k) { noName++; continue; }
      if (!groups.has(k)) groups.set(k, []); groups.get(k).push(c);
    }
    for (const [k, cs] of groups) {
      let cands = pool.filter((p) => normEn(p.name) === k && !used.has(p.idProduct));
      if (!cands.length) cands = pool.filter((p) => normEn(p.name).startsWith(k + " ") && !used.has(p.idProduct));
      if (!cands.length) { noName += cs.length; continue; }
      cs.forEach((c, i) => {
        const p = cands[Math.min(i, cands.length - 1)];
        if (i >= cands.length) { amb++; return; } // plus de cartes que de fiches : on ne devine pas
        used.add(p.idProduct);
        out.set(c[0], { pid: p.idProduct, amb: cands.length !== cs.length ? 1 : 0, cm: p.name.split(" [")[0] });
      });
    }
  }
  return { found: out, stats: { checked: [...bySet.values()].reduce((a, l) => a + l.length, 0), found: out.size, noSet, noName, amb, guessedSets: guessed } };
}

// Deuxième passage « par le numéro » : dans une extension Cardmarket, les fiches sont créées dans l'ordre de la série.
// On vérifie sur les cartes déjà reliées que la position de la fiche suit bien le numéro (même décalage pour
// au moins 80 % d'entre elles) ; si oui, on relie les cartes restantes à la fiche de la même position.
let SPECIES = null;
const isPokemonName = (pn) => {
  if (!SPECIES) { SPECIES = new Set(); try { for (const v of Object.values(JSON.parse(fs.readFileSync(new URL("../../app/jpnames-en.json", import.meta.url), "utf8")))) SPECIES.add(normEn(v)); } catch {} }
  const w = pn.replace(/^(dark|light|shining|radiant|alolan|galarian|hisuian|paldean|m|mega|team rocket's|[a-z]+'s) /, "");
  for (let n = 3; n >= 1; n--) if (SPECIES.has(w.split(" ").slice(0, n).join(" "))) return true;
  return false;
};
export function fillByRank({ cards, linked, catalog, enName }) {
  const prod = new Map(catalog.map((p) => [p.idProduct, p]));
  const byExp = new Map();
  for (const p of catalog) { if (!byExp.has(p.idExpansion)) byExp.set(p.idExpansion, []); byExp.get(p.idExpansion).push(p); }
  for (const l of byExp.values()) l.sort((a, b) => a.idProduct - b.idProduct);
  const used = new Set(linked.values());
  const sets = new Map();
  for (const c of cards) { const s = sidOf(c); if (!sets.has(s)) sets.set(s, []); sets.get(s).push(c); }
  const out = new Map(); let checked = 0, unsafe = 0;
  for (const [, list] of sets) {
    const miss = list.filter((c) => !linked.get(c[0]));
    if (!miss.length) continue;
    checked += miss.length;
    list.sort((a, b) => String(a[1]).localeCompare(String(b[1]), "en", { numeric: true }));
    // extension principale de la série
    const votes = new Map();
    for (const c of list) { const e = prod.get(linked.get(c[0]))?.idExpansion; if (e) votes.set(e, (votes.get(e) || 0) + 1); }
    const top = [...votes].sort((a, b) => b[1] - a[1])[0];
    if (!top || top[1] < 3) { unsafe += miss.length; continue; }
    const P = byExp.get(top[0]), rankP = new Map(P.map((p, i) => [p.idProduct, i]));
    const offs = new Map();
    list.forEach((c, i) => { const r = rankP.get(linked.get(c[0])); if (r != null) offs.set(r - i, (offs.get(r - i) || 0) + 1); });
    const best = [...offs].sort((a, b) => b[1] - a[1])[0];
    if (!best || best[1] < Math.max(3, top[1] * 0.8)) { unsafe += miss.length; continue; }
    const d = best[0];
    const offAt = list.map((c) => { const r = rankP.get(linked.get(c[0])); return r == null ? null : r; });
    list.forEach((c, i) => {
      if (linked.get(c[0])) return;
      const p = P[i + d];
      if (!p || used.has(p.idProduct)) return;
      // garde-fou 1 : les cartes reliées juste avant et juste après doivent avoir le même décalage
      let j = i - 1; while (j >= 0 && offAt[j] == null) j--;
      let k = i + 1; while (k < list.length && offAt[k] == null) k++;
      // (les deux côtés doivent être reliés, avec au plus 6 cartes d'écart, sauf en fin de série)
      const endOk = k >= list.length && j >= 0 && i - j <= 8;
      if (!endOk && (j < 0 || k >= list.length || k - j > 15)) { unsafe++; return; }
      if ((j >= 0 && offAt[j] - j !== d) || (k < list.length && offAt[k] - k !== d)) { unsafe++; return; }
      // garde-fou 2 : le nom doit coller (Pokémon → même Pokémon ; Dresseur / Énergie → pas une fiche de Pokémon)
      if (/_{3,}/.test(p.name)) { unsafe++; return; }
      const pn = normEn(p.name), en = normEn(enName ? enName(c) : "");
      if (en) { const a = en.split(" ")[0], b = pn.split(" ")[0]; if (!(pn === en || pn.startsWith(en + " ") || en.startsWith(pn + " ") || a === b)) { unsafe++; return; } }
      else if (isPokemonName(pn)) { unsafe++; return; }
      used.add(p.idProduct);
      out.set(c[0], { pid: p.idProduct, cm: p.name.split(" [")[0] });
    });
  }
  return { found: out, stats: { checked, found: out.size, unsafe } };
}

// ---------- Contrôle de chaque carte reliée (TCGdex ou PokéAlex) ----------
// 1) le nom de la fiche Cardmarket doit correspondre à la carte ;
// 2) deux cartes différentes d'une même série ne peuvent pas avoir la même fiche : on garde celle
//    dont la place dans la série correspond, les autres sont détachées puis recherchées à nouveau.
const nk2 = (s) => normEn(s).replace(/^basic /, "").replace(/^mega /, "m ").replace(/\bimposter\b/g, "impostor").replace(/ (lv|lv\.)\s?\d+$/, "").trim();
export function nameOk(en, pname) {
  const k = nk2(en), pn = nk2(pname);
  if (!k || !pn) return true; // nom inconnu : on ne juge pas
  if (pn === k || pn.startsWith(k + " ") || k.startsWith(pn + " ")) return true;
  const a = k.split(" "), b = pn.split(" ");
  if (a[0] === b[0]) return true;
  if (a[0] === "m" && b[0] === "m" && a[1] === b[1]) return true;
  // formes : « Ogerpon … ex » ↔ « Hearthflame Mask Ogerpon ex », « Necrozma … » ↔ « Dawn Wings Necrozma GX »
  if (a[0].length >= 4 && b.includes(a[0])) return true;
  return false;
}
export function auditLinks({ cards, linked, enName, catalog }) {
  const prod = new Map(catalog.map((p) => [p.idProduct, p]));
  const byExp = new Map();
  for (const p of catalog) { if (!byExp.has(p.idExpansion)) byExp.set(p.idExpansion, []); byExp.get(p.idExpansion).push(p); }
  for (const l of byExp.values()) l.sort((a, b) => a.idProduct - b.idProduct);
  const rankOf = new Map(); for (const l of byExp.values()) l.forEach((p, i) => rankOf.set(p.idProduct, i));
  const removed = new Map(); let badName = 0, dup = 0;
  // 1) noms
  for (const c of cards) {
    const pid = linked.get(c[0]); if (!pid) continue;
    const p = prod.get(pid);
    if (!p) { linked.delete(c[0]); removed.set(c[0], pid); continue; }
    if (!nameOk(enName(c), p.name)) { linked.delete(c[0]); removed.set(c[0], pid); badName++; }
  }
  // 2) doublons dans une même série
  const sets = new Map();
  for (const c of cards) { const s = sidOf(c); if (!sets.has(s)) sets.set(s, []); sets.get(s).push(c); }
  for (const [, list] of sets) {
    list.sort((a, b) => String(a[1]).localeCompare(String(b[1]), "en", { numeric: true }));
    const byPid = new Map();
    list.forEach((c, i) => { const pid = linked.get(c[0]); if (!pid) return; if (!byPid.has(pid)) byPid.set(pid, []); byPid.get(pid).push([c, i]); });
    const offs = new Map();
    list.forEach((c, i) => { const r = rankOf.get(linked.get(c[0])); if (r != null) offs.set(r - i, (offs.get(r - i) || 0) + 1); });
    const d = [...offs].sort((a, b) => b[1] - a[1])[0]?.[0];
    for (const [pid, g] of byPid) {
      if (g.length < 2) continue;
      if (g.every(([c]) => String(c[1]) === String(g[0][0][1]))) continue; // même numéro (cartes en double dans la base)
      const r = rankOf.get(pid);
      let keep = g.find(([, i]) => d != null && r - i === d) || null;
      for (const [c] of g) if (!keep || c !== keep[0]) { linked.delete(c[0]); removed.set(c[0], pid); dup++; }
    }
  }
  return { removed, stats: { badName, dup, removed: removed.size } };
}

// ---------- Contrôle par les attaques ----------
// Le nom ne suffit pas : « Goupix 102/127 » (Platine) était relié par TCGdex à la fiche d'un autre Goupix de la
// même série (Lv.20, 70 €) au lieu du sien (Lv.12, 0,26 €). Les fiches Cardmarket portent les attaques de la carte
// dans leur nom (« Vulpix Lv.12 [Reheat | Confuse Ray] ») : on les compare à celles de la carte (TCGdex, anglais).
//  - au moins une attaque commune → fiche gardée ;
//  - sinon, une fiche de la même extension, même Pokémon, aux bonnes attaques, libre → elle remplace la fausse ;
//  - plusieurs fiches possibles, ou aucune alors que les attaques n'ont rien en commun → carte détachée
//    (pas de prix plutôt qu'un faux prix) ; écart de traduction (« Psy Flash » / « Psychic Flash ») → gardée.
const nAtk = (s) => String(s || "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
function lev2(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 9;
  let d = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let p = d[0]; d[0] = i;
    for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] !== b[j - 1])); p = t; }
  }
  return d[b.length];
}
export function atkTokens(pname) {
  const m = /\[([^\]]*)\]\s*$/.exec(String(pname || ""));
  return m ? m[1].split("|").map(nAtk).filter(Boolean) : null;
}
// true = mêmes attaques, false = attaques différentes, null = on ne peut pas juger
export function atkScore(mine, pname) { // nombre d'attaques communes (null = on ne peut pas juger)
  const t = atkTokens(pname), a = (mine || []).map(nAtk).filter(Boolean);
  if (!t || !t.length || !a.length) return null;
  return a.filter((x) => t.some((y) => x === y || (x.length > 5 && lev2(x, y) <= 2))).length;
}
export function atkMatch(mine, pname) { const n = atkScore(mine, pname); return n === null ? null : n > 0; }
const STOPW = new Set(["the", "of", "a", "and", "to", "up", "in", "on"]);
const atkWordsShared = (mine, pname) => {
  const w = new Set((atkTokens(pname) || []).flatMap((s) => s.split(" ")).filter((x) => x.length > 2 && !STOPW.has(x)));
  return (mine || []).some((s) => nAtk(s).split(" ").some((x) => w.has(x)));
};
const poke = (pname) => nk2(pname).split(" ")[0];
export function auditAttacks({ cards, linked, catalog, atk }) {
  const prod = new Map(catalog.map((p) => [p.idProduct, p]));
  const byExp = new Map();
  for (const p of catalog) { if (!byExp.has(p.idExpansion)) byExp.set(p.idExpansion, []); byExp.get(p.idExpansion).push(p); }
  const used = new Set(linked.values());
  const bad = [], stats = { checked: 0, ok: 0, relinked: 0, detached: 0, kept: 0 };
  for (const c of cards) {
    const pid = linked.get(c[0]), mine = atk.get(c[0]), p = pid && prod.get(pid);
    if (!p || !mine) continue;
    const r = atkMatch(mine, p.name);
    if (r === null) continue;
    stats.checked++;
    if (r) { stats.ok++; continue; }
    bad.push([c, p]);
  }
  // fiches occupées par des cartes bien reliées : pas candidates
  const badPid = new Set(bad.map(([, p]) => p.idProduct));
  const taken = new Set([...used].filter((x) => !badPid.has(x)));
  const changed = new Map();
  for (const [c, p] of bad) {
    const mine = atk.get(c[0]);
    let cand = (byExp.get(p.idExpansion) || []).filter((q) => q.idProduct !== p.idProduct && poke(q.name) === poke(p.name) && atkMatch(mine, q.name));
    const best = Math.max(0, ...cand.map((q) => atkScore(mine, q.name)));
    cand = cand.filter((q) => atkScore(mine, q.name) === best); // les fiches qui ont le plus d'attaques en commun
    if (cand.length > 1) cand = cand.filter((q) => !taken.has(q.idProduct));
    if (cand.length === 1) { linked.set(c[0], cand[0].idProduct); taken.add(cand[0].idProduct); changed.set(c[0], [p.idProduct, cand[0].idProduct]); stats.relinked++; continue; }
    if (cand.length > 1 || !atkWordsShared(mine, p.name)) { linked.delete(c[0]); changed.set(c[0], [p.idProduct, 0]); stats.detached++; continue; }
    stats.kept++; // écart de traduction probable
  }
  return { changed, stats };
}
