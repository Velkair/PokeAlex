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
    await store.set("w-jasup", { ...sup, updated: Date.now() });
  });
}

// 5) Alertes de prix sur mon stock (dépôt privé, clé dans le secret STOCK_TOKEN)
if ((!ONLY || ONLY === "stockwatch") && process.env.STOCK_TOKEN) {
  await safe("stockwatch", async () => log("stockwatch", JSON.stringify(await stockWatch({ repo: process.env.STOCK_REPO || "Velkair/pokealex-stock", token: process.env.STOCK_TOKEN, log }))));
}

// Publication des fichiers lus par l'app
const idx = await store.get("w-index");
if (idx) out("index.json", { ...idx, extra: (await store.get("w-extra")) || {} });
for (const l of ["ja", "en"]) {
  const ix = await store.get("w-index-" + l), sup = l === "ja" ? await store.get("w-jasup") : null;
  if (ix && sup) out("index-ja.json", { ...ix, cards: ix.cards.concat(sup.cards), sets: { ...ix.sets, ...sup.sets }, sup: sup.updated });
  else out(`index-${l}.json`, ix);
}
{ const sup = await store.get("w-jasup"); if (sup) out("ja-prices.json", { updated: sup.updated, prices: sup.prices }); }
for (const l of STOCK_LANGS) out(`stock-${l}.json`, await store.get(resultKey(l)));
out("trends.json", await store.get("w-result"));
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
