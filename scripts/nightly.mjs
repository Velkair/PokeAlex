// Calcul de nuit (GitHub Actions) : remplace les tâches planifiées Netlify.
// Lit / écrit l'état dans STATE_DIR (branche « data ») et publie les fichiers lus par l'app dans OUT_DIR.
import fs from "fs";
import path from "path";
import { fileStore } from "./lib/filestore.mjs";
import { watchStep } from "./lib/watch.mjs";
import { extraStep } from "./lib/extra.mjs";
import { step, resultKey, STOCK_LANGS } from "./lib/stock.mjs";
import { buildIndex } from "./lib/langidx.mjs";
import { messageFor } from "./lib/message.mjs";
import { limStep, buildJaSupplement } from "./lib/jplim.mjs";
import { stockWatch } from "./lib/stockwatch.mjs";
import { pcjList, pcjDetails, buildPcjSupplement } from "./lib/pcj.mjs";
import { buildFrSupplement } from "./lib/frsup.mjs";

const STATE = process.env.STATE_DIR || "state";
const OUT = process.env.OUT_DIR || "out/data";
const TOPIC = process.env.NTFY_TOPIC || "";
const ONLY = process.env.ONLY || ""; // pour les tests : "stock", "watch"…
const store = fileStore(STATE);
// Plusieurs horaires de secours (GitHub saute parfois un horaire) : un seul calcul complet par jour
if (process.env.ONCE_PER_DAY) {
  const today = new Date().toLocaleDateString("fr-CA", { timeZone: "Europe/Paris" });
  const last = await store.get("w-lastrun");
  if (last?.day === today) { console.log("Déjà calculé aujourd'hui (" + today + ") : rien à faire."); process.exit(0); }
  await store.set("w-lastrun", { day: today, at: Date.now() });
}
fs.mkdirSync(OUT, { recursive: true });
const out = (name, v) => { if (v) fs.writeFileSync(path.join(OUT, name), JSON.stringify(v)); };
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

async function loop(fn, label, maxMs) {
  const t0 = Date.now();
  let r;
  do { r = await fn(); log(label, JSON.stringify(r).slice(0, 140)); } while (!r.done && !r.idle && Date.now() - t0 < maxMs);
  return r;
}

let alerts = [];
// 1) Surveillance des prix FR (index, tendances, alertes)
const errors = [];
const safe = async (label, fn) => { try { await fn(); } catch (e) { errors.push(label); log(label, "ÉCHEC :", e.message); } };
if (!ONLY || ONLY === "watch") {
  await safe("watch", async () => {
    const r = await loop(() => watchStep(store, 120000), "watch", 25 * 60e3);
    if (r.done && !r.idle) alerts = r.alerts || [];
  });
  await safe("extra", () => loop(() => extraStep(store, 120000), "extra", 10 * 60e3));
}
// 2) Index japonais / anglais
if (!ONLY || ONLY === "index") {
  for (const l of ["ja", "en"]) {
    try { const idx = await buildIndex(l); if (idx.cards.length > 1000) await store.set("w-index-" + l, idx); log("index", l, idx.cards.length); }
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
  await safe("stockwatch", async () => log("stockwatch", JSON.stringify(await stockWatch({ repo: process.env.STOCK_REPO || "Velkair/pokealex-stock", token: process.env.STOCK_TOKEN, log }))));
}

// Publication des fichiers lus par l'app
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
out("offline-fr.json", await store.get("w-offline"));
out("meta.json", { updated: Date.now() });
log("publié dans", OUT, fs.readdirSync(OUT).join(", "));

// Notification du matin (app ntfy), seulement si une carte s'envole
if (alerts.length && TOPIC) {
  const m = messageFor(alerts);
  const r = await fetch("https://ntfy.sh/", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ topic: TOPIC, title: m.title, message: m.body, tags: ["chart_with_upwards_trend"], click: "https://velkair.github.io/PokeAlex/#tendances" }),
  });
  log("notification", r.status, alerts.length, "cartes");
} else log("pas d'alerte aujourd'hui");

// Échec partiel (ex. TCGdex injoignable) : on garde les données de la veille et on le signale dans GitHub
if (errors.length) { console.log("::warning::Étapes en échec : " + errors.join(", ")); }
