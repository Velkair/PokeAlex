// Boîte aux lettres du rachat à distance (toutes les 20 min, .github/workflows/rachat.yml)
// 1. archive les demandes des clients (chiffrées) du sujet ntfy dans le dépôt PRIVÉ → requests.json
//    (ntfy ne garde les messages que 12 h : rien ne se perd si l'appli n'est pas ouverte)
// 2. publie les réponses du créateur (chiffrées, une par vente) dans mailbox/rq.json → branche « mailbox » du dépôt public
import { writeFileSync, mkdirSync } from "node:fs";
import { api, proOf } from "./lib/stockwatch.mjs";
import { notify } from "./lib/notify.mjs";
const { STOCK_TOKEN, STOCK_REPO = "Velkair/pokealex-stock", OUT = "mailbox" } = process.env;
if (!STOCK_TOKEN) { console.log("Pas de STOCK_TOKEN : rien à faire"); process.exit(0); }
const A = api(STOCK_REPO, STOCK_TOKEN);
const { data: stock } = await A.get("stock.json");
const topic = stock?.cfg?.rq?.topic;
mkdirSync(OUT, { recursive: true });
if (topic) {
  const r = await fetch(`https://ntfy.sh/${topic}/json?poll=1&since=13h`);
  const got = r.ok ? (await r.text()).split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } })
    .filter((m) => m && m.event === "message" && /#rq=/.test(m.click || "")).map((m) => ({ id: m.id, time: m.time, click: m.click, title: m.title, message: m.message })) : [];
  const { data: old, sha } = await A.get("requests.json");
  const box = old || { v: 1, msgs: [] }, known = new Set(box.msgs.map((m) => m.id)), limit = Date.now() / 1000 - 400 * 86400;
  const add = got.filter((m) => !known.has(m.id));
  if (add.length) {
    // notification PokéAlex pour chaque nouveau message d'un client (1er morceau seulement ; le contenu reste chiffré)
    for (const m of add.filter((m) => /#rq=[^.]+\.0\./.test(m.click || "")))
      await notify({ title: m.title || "📥 Rachat à distance", body: m.message || "Nouveau message d'un client", url: "#rq=", tag: "rachat-" + m.id, urgency: "high" }, { stock }).catch((e) => console.log("notification : " + e.message));
    box.msgs = box.msgs.concat(add.map(({ title, message, ...k }) => k)).filter((m) => m.time > limit).sort((a, b) => a.time - b.time);
    await A.put("requests.json", box, sha, `Rachat : ${add.length} message(s) archivé(s)`);
  }
  console.log(`ntfy : ${got.length} message(s), ${add.length} nouveau(x) archivé(s)`);
} else console.log("Rachat à distance pas encore activé (pas de clé dans stock.json)");
const lim = Date.now() - 200 * 86400, out = {};
for (const [k, v] of Object.entries(stock?.rqOut || {})) if (/^[0-9a-f]{24}$/.test(k) && typeof v?.b === "string" && v.u > lim) out[k] = { b: v.b, u: v.u };
// 3. réglages publics du rachat (prix, contact, sujet + clé publique) : l'appli publique les a en 20 min au lieu d'attendre la nuit
const pro = proOf(stock?.cfg?.pro);
const raw = async (f) => { try { const r = await fetch(`https://raw.githubusercontent.com/${process.env.GITHUB_REPOSITORY || "Velkair/PokeAlex"}/mailbox/${f}?t=${Date.now()}`); return r.ok ? await r.json() : null; } catch { return null; } };
const [oldRq, oldPro] = await Promise.all([raw("rq.json"), raw("pro.json")]);
const strip = (p) => p && JSON.stringify({ ...p, at: undefined });
const changed = JSON.stringify(oldRq?.out || null) !== JSON.stringify(out) || strip(oldPro) !== strip(pro);
writeFileSync(`${OUT}/rq.json`, JSON.stringify({ at: new Date().toISOString(), out }));
if (pro) writeFileSync(`${OUT}/pro.json`, JSON.stringify(pro));
else if (oldPro) writeFileSync(`${OUT}/pro.json`, JSON.stringify(oldPro));
if (changed) writeFileSync(`${OUT}/.changed`, "1");
console.log(`Réponses publiées : ${Object.keys(out).length} · réglages publics : ${pro ? (pro.rq ? "avec réception" : "sans réception") : "aucun"} · ${changed ? "changement" : "rien de nouveau"}`);
