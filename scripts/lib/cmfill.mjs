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
  for (const [a, b] of [["メガ", "M "], ["かがやく", "Radiant "], ["ヒスイ", "Hisuian "], ["アローラ", "Alolan "], ["ガラル", "Galarian "], ["パルデア", "Paldean "], ["ダーク", "Dark "], ["ロケット団の", "Team Rocket's "]])
    if (s.startsWith(a) && JPK.some((k) => s.slice(a.length).startsWith(k))) { pre += b; s = s.slice(a.length); }
  for (const k of JPK) if (s.startsWith(k)) return (pre + JPEN[k] + " " + s.slice(k.length).replace(/&/g, " & ").trim()).trim();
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
