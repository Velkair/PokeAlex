// Calcul de nuit (GitHub Actions) : remplace les tâches planifiées Netlify.
// Lit / écrit l'état dans STATE_DIR (branche « data ») et publie les fichiers lus par l'app dans OUT_DIR.
import fs from "fs";
import path from "path";
import { fileStore } from "./lib/filestore.mjs";
import { watchStep } from "./lib/watch.mjs";
import { extraStep } from "./lib/extra.mjs";
import { step, resultKey, STOCK_LANGS } from "./lib/stock.mjs";
import { buildIndex } from "./lib/langidx.mjs";
import { applyNames } from "./lib/namefix.mjs";
import { messageFor } from "./lib/message.mjs";
import { limStep, buildJaSupplement } from "./lib/jplim.mjs";
import { stockWatch } from "./lib/stockwatch.mjs";
import { pcjList, pcjDetails, buildPcjSupplement } from "./lib/pcj.mjs";
import { buildFrSupplement } from "./lib/frsup.mjs";
import { pidCrawl, loadGuide, buildOffline, moversFor, loadCatalog, loadAttacks } from "./lib/offline.mjs";
import { fillByName, fillByRank, enFromJp, auditLinks, auditAttacks } from "./lib/cmfill.mjs";
import { isAlert, ALERT } from "./lib/watch.mjs";
import { notify } from "./lib/notify.mjs";

const STATE = process.env.STATE_DIR || "state";
const OUT = process.env.OUT_DIR || "out/data";
const TOPIC = process.env.NTFY_TOPIC || "";
const ONLY = process.env.ONLY || ""; // pour les tests : "stock", "watch"…
const store = fileStore(STATE);
// Plusieurs horaires de secours (GitHub saute parfois un horaire) : un seul calcul complet par jour
if (process.env.ONCE_PER_DAY) {
  const today = new Date().toLocaleDateString("fr-CA", { timeZone: "Europe/Paris" });
  const last = await store.get("w-lastrun");
  // un calcul incomplet (étape en échec) est refait par l'horaire de secours suivant
  if (last?.day === today && !last.partial) { console.log("Déjà calculé aujourd'hui (" + today + ") : rien à faire."); process.exit(0); }
  if (last?.day === today) console.log("Calcul incomplet ce matin (" + (last.failed || []).join(", ") + ") : nouvel essai.");
}
const TODAY = new Date().toLocaleDateString("fr-CA", { timeZone: "Europe/Paris" });
fs.mkdirSync(OUT, { recursive: true });
const out = (name, v) => {
  const m = name.match(/^index(?:-(ja|en))?\.json$/); if (m && v) v = applyNames(m[1] || "fr", v);
  if (v) fs.writeFileSync(path.join(OUT, name), JSON.stringify(v));
};
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

async function loop(fn, label, maxMs) {
  const t0 = Date.now();
  let r;
  do { r = await fn(); log(label, JSON.stringify(r).slice(0, 140)); } while (!r.done && !r.idle && Date.now() - t0 < maxMs);
  return r;
}

let alerts = [], cycled = false, stockRes = null;
// 1) Surveillance des prix FR (index, tendances, alertes)
const errors = [];
const safe = async (label, fn) => { try { await fn(); } catch (e) { errors.push(label); log(label, "ÉCHEC :", e.message); } };
if (!ONLY || ONLY === "watch") {
  await safe("watch", async () => {
    const r = await loop(() => watchStep(store, 120000), "watch", 25 * 60e3);
    if (r.done && !r.idle) { alerts = r.alerts || []; cycled = true; }
  });
  await safe("extra", () => loop(() => extraStep(store, 120000), "extra", 10 * 60e3));
}
// 1b) Historique des prix (une valeur par jour et par carte, 180 jours) pour les courbes de l'app
if (!ONLY || ONLY === "watch") {
  await safe("hist", async () => {
    const res = await store.get("w-result"), snap = await store.get("w-snap");
    if (!res || !snap) return;
    const day = new Date(res.updated).toISOString().slice(0, 10);
    const h = (await store.get("w-hist")) || { days: [], p: {} };
    if (h.days[h.days.length - 1] === day) return log("hist", "déjà à jour", day);
    h.days.push(day);
    const n = h.days.length;
    for (const [id, v] of Object.entries(snap)) { const a = h.p[id] || (h.p[id] = []); while (a.length < n - 1) a.push(0); a.push(v); }
    for (const a of Object.values(h.p)) while (a.length < n) a.push(0);
    if (n > 180) { const cut = n - 180; h.days = h.days.slice(cut); for (const k of Object.keys(h.p)) { h.p[k] = h.p[k].slice(cut); if (!h.p[k].some((x) => x)) delete h.p[k]; } }
    await store.set("w-hist", h);
    log("hist", day, h.days.length, "jours", Object.keys(h.p).length, "cartes");
  });
}
// 2) Index japonais / anglais
if (!ONLY || ONLY === "index") {
  for (const l of ["ja", "en"]) {
    try { const idx = applyNames(l, await buildIndex(l)); if (idx.cards.length > 1000) await store.set("w-index-" + l, idx); log("index", l, idx.cards.length); }
    catch (e) { log("index", l, "échec", e.message); }
  }
}
// 3) Listes Stock FR / JAP / EN
if (!ONLY || ONLY === "stock") {
  for (const l of STOCK_LANGS) await safe("stock " + l, () => loop(() => step(store, 120000, l), "stock " + l, 15 * 60e3));
}

// 4) Complément japonais (Limitless + catalogue / prix publics Cardmarket) : cartes absentes de TCGdex
const readOut = (name) => { try { return JSON.parse(fs.readFileSync(path.join(OUT, name), "utf8")); } catch { return null; } };
if (!ONLY || ONLY === "jasup") {
  await safe("limitless", async () => log("limitless", JSON.stringify(await limStep(store, 12 * 60e3))));
  await safe("jasup", async () => {
    const lim = await store.get("w-lim");
    let tcg = (await store.get("w-index-ja")) || readOut("index-ja.json");
    if (!lim || !tcg) throw new Error("données manquantes");
    tcg = { ...tcg, cards: tcg.cards.filter((c) => c[6] !== 1), sets: Object.fromEntries(Object.entries(tcg.sets).filter(([, s]) => !s.lim)) };
    const items = async (l) => ((await store.get(resultKey(l))) || readOut(`stock-${l}.json`) || {}).items || [];
    const anchors = { ja: (await items("ja")).filter((x) => x.pid).map((x) => [x.sid, x.pid]), fr: (await items("fr")).map((x) => x.pid).filter(Boolean) };
    const sup = await buildJaSupplement(lim, tcg, anchors);
    log("jasup", JSON.stringify(sup.stats));
    await store.set("w-index-ja", tcg);
    const { cm, ...keep } = sup;
    await store.set("w-jasup", { ...keep, updated: Date.now() });
    // Base officielle pokemon-card.com : cartes encore absentes (promos, packs spéciaux, rééditions)
    await safe("pcj", async () => {
      const merged = { cards: tcg.cards.concat(sup.cards), sets: { ...tcg.sets, ...sup.sets } };
      log("pcj liste", JSON.stringify(await pcjList(store, 12 * 60e3)));
      log("pcj fiches", JSON.stringify(await pcjDetails(store, merged, 18 * 60e3)));
      const ps = buildPcjSupplement(await store.get("w-pcj"), merged, cm);
      log("pcj", JSON.stringify(ps.stats));
      await store.set("w-pcjsup", { ...ps, updated: Date.now() });
    });
  });
}
// 4c) Prix de chaque carte, contrôlés carte par carte (guide et catalogue Cardmarket publics)
//  - fiches données par TCGdex : contrôle du nom et des doublons (deux numéros → une même fiche) ;
//  - cartes sans fiche (ou détachées) : recherche par le nom, puis par la place dans la série ;
//  - fix : cartes dont la fiche TCGdex était fausse → bonne fiche (ou 0 = pas de fiche fiable).
if (!ONLY || ONLY === "offline") {
  await safe("offline", async () => {
    const guide = await loadGuide(), catalog = await loadCatalog();
    let atk = new Map();
    try { atk = await loadAttacks(store); log("attaques", atk.size, "cartes"); } catch (e) { log("attaques indisponibles :", e.message); }
    const frOff = (await store.get("w-offline"))?.p || {};
    const P = new Map(catalog.map((p) => [p.idProduct, p.idExpansion])), westExp = new Set();
    const enIx = await store.get("w-index-en"), enById = new Map((enIx?.cards || []).map((c) => [c[0], c[2]]));
    for (const a of Object.values(frOff)) westExp.add(P.get(a[0]));
    for (const a of Object.values((await store.get("w-pids-en")) || {})) if (a[0]) westExp.add(P.get(a[0]));
    const verify = (lang, cards, start, enN, skipExp) => {
      const linked = new Map(start), src = new Map([...start.keys()].map((k) => [k, 0]));
      const a1 = auditLinks({ cards, linked, enName: enN, catalog });
      const r1 = fillByName({ cards, linked, enName: enN, catalog, skipExp });
      for (const [id, x] of r1.found) { linked.set(id, x.pid); src.set(id, 1); }
      const r2 = fillByRank({ cards, linked, catalog, enName: enN });
      for (const [id, x] of r2.found) { linked.set(id, x.pid); src.set(id, 2); }
      const a2 = auditLinks({ cards, linked, enName: enN, catalog });
      // contrôle par les attaques (cartes françaises et anglaises : mêmes numéros que TCGdex anglais)
      const a3 = lang === "ja" ? null : auditAttacks({ cards, linked, catalog, atk });
      if (a3) { for (const [id, [, np]] of a3.changed) src.set(id, np ? 3 : 0); log("contrôle des attaques", lang, JSON.stringify(a3.stats)); }
      const fix = {};
      for (const [id, pid] of start) if (linked.get(id) !== pid) fix[id] = linked.get(id) || 0;
      log("contrôle carte par carte", lang, JSON.stringify({ tcgdex: start.size, faussesDetachees: a1.stats, parNom: r1.stats.found, parNumero: r2.stats.found, recontrole: a2.stats.removed, corrigees: Object.values(fix).filter(Boolean).length, sansFicheFiable: Object.values(fix).filter((x) => !x).length, total: linked.size, cartes: cards.length }));
      return { linked, src, fix };
    };
    // Françaises
    {
      const fr = await store.get("w-index");
      if (fr) {
        const start = new Map(Object.entries(frOff).map(([id, a]) => [id, a[0]]));
        const v = verify("fr", fr.cards, start, (c) => enById.get(c[0]) || "", null);
        const pids = {};
        for (const [id, pid] of v.linked) pids[id] = [pid, frOff[id]?.[10] || 0, 0, v.src.get(id) || (v.fix[id] ? 3 : 0)];
        const off = buildOffline(pids, guide); off.fix = v.fix;
        await store.set("w-offline-fr", off);
      }
    }
    for (const l of ["ja", "en"]) {
      let ix = await store.get("w-index-" + l);
      if (!ix) continue;
      const crawlIds = ix.cards.map((c) => c[0]);
      if (l === "ja") { const a1 = await store.get("w-jasup"), a2 = await store.get("w-pcjsup"); ix = { ...ix, cards: ix.cards.concat(a1?.cards || [], a2?.cards || []), sets: { ...ix.sets, ...(a1?.sets || {}), ...(a2?.sets || {}) } }; }
      const known = l === "en" ? new Set(Object.keys(frOff)) : new Set();
      log("pids", JSON.stringify(await pidCrawl(store, l, crawlIds, known, 7 * 60e3)));
      const raw = { ...(await store.get("w-pids-" + l)) };
      if (l === "en") for (const id of known) raw[id] = [frOff[id][0], frOff[id][10] || 0];
      if (l === "ja") for (const k of ["w-jasup", "w-pcjsup"]) { const sp = (await store.get(k))?.prices || {}; for (const [id, x] of Object.entries(sp)) if (x?.pid && !raw[id]?.[0]) raw[id] = [x.pid, 0]; }
      const start = new Map(); for (const [id, a] of Object.entries(raw)) if (a?.[0]) start.set(id, a[0]);
      // noms anglais des cartes japonaises : traduction Limitless (par numéro, sinon par nom), sinon nom du Pokémon
      let enJa = (c) => enFromJp(c[2]);
      if (l === "ja") {
        const lim = (await store.get("w-lim"))?.sets || {}, nk = (x) => String(x || "").normalize("NFKC").replace(/\s/g, "");
        const cnt = new Map(), byNo = new Map();
        for (const [code, S] of Object.entries(lim)) for (const [no, jp, en] of S.cards || []) { if (!en || !jp) continue; const m = cnt.get(nk(jp)) || new Map(); m.set(en, (m.get(en) || 0) + 1); cnt.set(nk(jp), m); byNo.set(code.toUpperCase() + "|" + String(+no || no), en); }
        const dict = new Map([...cnt].map(([k, m]) => [k, [...m].sort((a, b) => b[1] - a[1])[0][0]]));
        const sidOf = (c) => c[0].slice(0, c[0].length - String(c[1]).length - 1);
        enJa = (c) => byNo.get(sidOf(c).toUpperCase() + "|" + String(+c[1] || c[1])) || dict.get(nk(c[2])) || enFromJp(c[2]);
      }
      const v = verify(l, ix.cards, start, (c) => (l === "ja" ? enJa(c) : c[2]), l === "ja" ? westExp : null);
      const pids = {};
      for (const [id, pid] of v.linked) pids[id] = [pid, raw[id]?.[1] || 0, 0, v.src.get(id) || (v.fix[id] ? 3 : 0)];
      const off = buildOffline(pids, guide); off.fix = v.fix;
      await store.set("w-offline-" + l, off);
      log("hors ligne", l, Object.keys(off.p).length, "cartes");
      // Hausses du jour (une fois par jour) : les cartes anglaises qui ont la même fiche Cardmarket qu'une française sont déjà suivies
      const day = new Date().toISOString().slice(0, 10), old = await store.get("w-result-" + l);
      if (old?.day !== day) {
        const skip = l === "en" ? new Set(Object.values(frOff).map((a) => a[0])) : null;
        const { snap, movers } = moversFor(l, off, ix, await store.get("w-snap-" + l), skip);
        const mv = movers.map((m) => ({ ...m, alert: isAlert(m) })).sort((a, b) => Math.max(b.rise, b.jump) - Math.max(a.rise, a.jump));
        await store.set("w-snap-" + l, snap);
        await store.set("w-result-" + l, { day, updated: Date.now(), checked: Object.keys(off.p).length, movers: [...mv.slice(0, 400), ...mv.slice(400).filter((m) => m.alert)] });
        const notified = (await store.get("w-notified-" + l)) || {}, cool = ALERT.cooldownDays * 864e5;
        const al = mv.filter((m) => m.alert && !(notified[m.id] && Date.now() - notified[m.id] < cool));
        for (const a of al) notified[a.id] = Date.now();
        for (const k of Object.keys(notified)) if (Date.now() - notified[k] > 30 * 864e5) delete notified[k];
        await store.set("w-notified-" + l, notified);
        alerts = alerts.concat(al);
        log("hausses", l, mv.length, "dont alertes", al.length);
      }
    }
    // Hausses françaises : une carte dont la fiche TCGdex est fausse ne déclenche pas d'alerte
    const fx = (await store.get("w-offline-fr"))?.fix || {};
    alerts = alerts.filter((a) => !(a.id in fx) || a.lang);
    const res = await store.get("w-result");
    if (res) { let n = 0; for (const m of res.movers) if (m.id in fx && !m.warn) { m.warn = "fiche Cardmarket corrigée par PokéAlex"; m.alert = false; n++; } if (n) await store.set("w-result", res); }
  });
}
// 4b) Complément français (fiches anglaises des cartes / séries absentes en français chez TCGdex)
if (!ONLY || ONLY === "jasup" || ONLY === "frsup") {
  await safe("frsup", async () => {
    const fr = await store.get("w-index"), en = await store.get("w-index-en");
    if (!fr || !en) throw new Error("données manquantes");
    const r = buildFrSupplement(fr, en);
    log("frsup", JSON.stringify(r.stats));
    await store.set("w-frsup", { ...r, updated: Date.now() });
  });
}

// 5) Alertes de prix sur mon stock (dépôt privé, clé dans le secret STOCK_TOKEN)
if ((!ONLY || ONLY === "stockwatch") && process.env.STOCK_TOKEN) {
  await safe("stockwatch", async () => log("stockwatch", JSON.stringify(stockRes = await stockWatch({ repo: process.env.STOCK_REPO || "Velkair/pokealex-stock", token: process.env.STOCK_TOKEN, log, fix: { fr: (await store.get("w-offline-fr"))?.fix || {}, en: (await store.get("w-offline-en"))?.fix || {}, ja: (await store.get("w-offline-ja"))?.fix || {} } }))));
}

// Publication des fichiers lus par l'app
if (stockRes?.pro) out("pro.json", stockRes.pro); // prix de rachat + contact pour l'appli publique
const idx = await store.get("w-index");
const frs = await store.get("w-frsup");
if (idx) out("index.json", { ...idx, cards: frs ? idx.cards.concat(frs.cards) : idx.cards, sets: frs ? { ...idx.sets, ...frs.sets } : idx.sets, extra: (await store.get("w-extra")) || {}, sup: frs?.updated });
for (const l of ["ja", "en"]) {
  const ix = await store.get("w-index-" + l), sup = l === "ja" ? await store.get("w-jasup") : null, pcs = l === "ja" ? await store.get("w-pcjsup") : null;
  if (ix && sup) out("index-ja.json", { ...ix, cards: ix.cards.concat(sup.cards, pcs?.cards || []), sets: { ...ix.sets, ...sup.sets, ...(pcs?.sets || {}) }, sup: sup.updated });
  else out(`index-${l}.json`, ix);
}
{ const sup = await store.get("w-jasup"), pcs = await store.get("w-pcjsup"); if (sup) out("ja-prices.json", { updated: sup.updated, prices: { ...sup.prices, ...(pcs?.prices || {}) } }); }
for (const l of STOCK_LANGS) out(`stock-${l}.json`, await store.get(resultKey(l)));
out("trends.json", await store.get("w-result"));
for (const l of ["ja", "en"]) out(`trends-${l}.json`, await store.get("w-result-" + l));
out("offline-fr.json", (await store.get("w-offline-fr")) || (await store.get("w-offline")));
for (const l of ["ja", "en"]) out(`offline-${l}.json`, await store.get("w-offline-" + l));
{ // historique publié par série (petits fichiers chargés à la demande)
  const h = await store.get("w-hist"), ix = await store.get("w-index");
  if (h && ix) {
    const sidOf = new Map(ix.cards.map((c) => [c[0], c[0].slice(0, c[0].length - String(c[1]).length - 1)]));
    const by = {};
    for (const [id, a] of Object.entries(h.p)) { const sid = sidOf.get(id) || id.slice(0, id.lastIndexOf("-")); (by[sid] = by[sid] || {})[id] = a; }
    for (const f of fs.readdirSync(OUT)) if (f.startsWith("h-")) fs.unlinkSync(path.join(OUT, f));
    for (const [sid, p] of Object.entries(by)) out("h-" + sid.replace(/[^a-zA-Z0-9._-]/g, "_") + ".json", { days: h.days, p });
    log("historique publié", Object.keys(by).length, "séries");
  }
}
out("meta.json", { updated: Date.now() });
log("publié dans", OUT, fs.readdirSync(OUT).join(", "));

// Notification du matin (app ntfy), seulement si une carte s'envole — une seule fois par jour, même si le calcul est refait
const sentToday = (await store.get("w-msgday"))?.day === TODAY;
if (sentToday) log("notification du matin déjà envoyée aujourd'hui");
else if (alerts.length) {
  const m = messageFor(alerts);
  await notify({ title: m.title, body: m.body, url: "#tendances", tag: "matin" }, { ntfy: TOPIC, tags: ["chart_with_upwards_trend"], log });
  log("alertes", alerts.length, "cartes");
} else if (cycled) {
  // Pas de nouvelle carte qui s'envole : petit bilan du matin pour savoir que tout a bien tourné
  const res = await store.get("w-result");
  const still = (res?.movers || []).filter((m) => m.alert).slice(0, 3);
  const lines = [`✅ ${res?.checked?.toLocaleString("fr-FR") || "?"} cartes vérifiées cette nuit, aucune nouvelle carte ne s'envole.`];
  if (still.length) lines.push("Toujours en hausse : " + still.map((m) => `${m.n} ${Math.round(Math.max(m.rise, m.jump) * 100)} %`).join(", ") + ".");
  if (stockRes && !stockRes.skipped) lines.push(stockRes.moves ? "" : `📦 Ton stock (${stockRes.cards} cartes) : pas de variation de prix importante.`);
  await notify({ title: "☀️ Bilan du matin", body: lines.filter(Boolean).join("\n"), url: "#tendances", tag: "matin", urgency: "low" }, { ntfy: TOPIC, tags: ["sunny"], priority: 2, log });
} else log("pas d'alerte aujourd'hui");
if (!sentToday && (alerts.length || cycled)) await store.set("w-msgday", { day: TODAY });

// Calcul du jour terminé : complet, ou incomplet (l'horaire de secours suivant le refera)
if (process.env.ONCE_PER_DAY) await store.set("w-lastrun", { day: TODAY, at: Date.now(), ...(errors.length ? { partial: true, failed: errors } : {}) });
// Échec partiel (ex. TCGdex injoignable) : on garde les données de la veille et on le signale dans GitHub
if (errors.length) {
  console.log("::warning::Étapes en échec : " + errors.join(", "));
  if (process.env.GITHUB_EVENT_NAME !== "push") await notify({ title: "⚠ Calcul de nuit incomplet", body: `Étapes en échec : ${errors.join(", ")}. Les autres données sont à jour ; pour celles-ci, ce sont les prix de la veille.`, tag: "panne" }, { ntfy: TOPIC, tags: ["warning"], priority: 4, log }).catch(() => {});
}
