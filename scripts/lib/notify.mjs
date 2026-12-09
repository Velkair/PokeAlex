// Envoi d'une notification à tous les appareils où l'appli PokéAlex a été autorisée (Réglages › Notifications).
// Les appareils inscrits sont rangés dans stock.json (dépôt privé), champ cfg.push : { idAppareil: { s: abonnement, d: nom, t } }.
// Repli : si aucun appareil n'est inscrit (ou pas de clé VAPID), l'ancien canal ntfy est utilisé s'il est donné.
import { api } from "./stockwatch.mjs";
import { sendPush } from "./webpush.mjs";

const APP = "https://velkair.github.io/PokeAlex/";
let stockCache = null;

async function stockOf(stock) {
  if (stock) return stock;
  if (stockCache) return stockCache;
  const { STOCK_TOKEN, STOCK_REPO = "Velkair/pokealex-stock" } = process.env;
  if (!STOCK_TOKEN) return null;
  try { stockCache = (await api(STOCK_REPO, STOCK_TOKEN).get("stock.json")).data; } catch { stockCache = null; }
  return stockCache;
}

export const pushSubs = (stock) => Object.entries(stock?.cfg?.push || {}).filter(([, v]) => v?.s?.endpoint && v.s.keys?.p256dh && v.s.keys?.auth).map(([id, v]) => ({ id, ...v }));

const vapid = () => { try { const j = JSON.parse(process.env.VAPID_PRIVATE || ""); return j.d && j.x && j.y ? j : null; } catch { return null; } };

// msg : { title, body, url (chemin ou #ancre de l'appli), tag (remplace la notification précédente du même tag), urgency }
export async function notify(msg, { stock, ntfy, tags = [], priority, log = console.log } = {}) {
  const url = !msg.url ? APP : /^https?:/.test(msg.url) ? msg.url : APP + msg.url;
  const jwk = vapid(), subs = jwk ? pushSubs(await stockOf(stock)) : [];
  if (subs.length) {
    const res = await Promise.all(subs.map(async (x) => {
      try { return [x.d || x.id, await sendPush(x.s, { title: msg.title, body: msg.body, url, tag: msg.tag || "" }, jwk, { urgency: msg.urgency || "normal" })]; }
      catch (e) { return [x.d || x.id, "erreur " + e.message]; }
    }));
    const ok = res.filter(([, s]) => s === 201 || s === 200).length;
    log("notification", JSON.stringify(msg.title), `${ok}/${subs.length} appareil(s)`, res.map(([d, s]) => `${d}:${s}`).join(" "));
    if (ok) return { push: ok };
  }
  if (ntfy) {
    const r = await fetch("https://ntfy.sh/", { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ topic: ntfy, title: msg.title, message: msg.body, tags, click: url, ...(priority ? { priority } : {}) }) }).catch(() => null);
    log("notification ntfy", JSON.stringify(msg.title), r?.status);
    return { ntfy: r?.status };
  }
  log("notification non envoyée (aucun appareil inscrit) :", msg.title);
  return {};
}
