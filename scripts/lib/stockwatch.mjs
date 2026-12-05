// Alertes de prix sur MON STOCK (dépôt privé Velkair/pokealex-stock).
// Lit stock.json avec la clé STOCK_TOKEN (secret GitHub), prend les prix du jour dans le guide
// public Cardmarket, écrit prices.json dans le dépôt privé et notifie (sujet ntfy privé) les cartes
// dont le prix a bougé d'au moins 15 % (et 0,30 €) depuis la dernière alerte.
const CM = "https://downloads.s3.cardmarket.com/productCatalog/priceGuide/price_guide_6.json";
const MIN_PCT = 0.15, MIN_EUR = 0.3;

const b64e = (s) => Buffer.from(s, "utf8").toString("base64");
const b64d = (s) => Buffer.from(s, "base64").toString("utf8");

function api(repo, token) {
  const h = { Accept: "application/vnd.github+json", Authorization: "Bearer " + token, "User-Agent": "pokealex-bot" };
  return {
    get: async (f) => {
      const r = await fetch(`https://api.github.com/repos/${repo}/contents/${f}`, { headers: h });
      if (r.status === 404) return { data: null, sha: null };
      if (!r.ok) throw new Error(`lecture ${f} : ${r.status}`);
      const j = await r.json();
      return { data: JSON.parse(b64d(j.content)), sha: j.sha };
    },
    put: async (f, data, sha, message) => {
      const body = { message, content: b64e(JSON.stringify(data)) };
      if (sha) body.sha = sha;
      const r = await fetch(`https://api.github.com/repos/${repo}/contents/${f}`, { method: "PUT", headers: { ...h, "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (!r.ok) throw new Error(`écriture ${f} : ${r.status}`);
    },
  };
}

const med = (g, s) => {
  const xs = ["trend", "avg7", "avg30"].map((k) => g?.[k + s]).filter((x) => x > 0).sort((a, b) => a - b);
  return xs.length ? Math.round(xs[Math.floor(xs.length / 2)] * 100) / 100 : null;
};
const eur = (v) => v.toFixed(2).replace(".", ",") + " €";

export async function stockWatch({ repo, token, log = console.log , fix = {} }) {
  const gh = api(repo, token);
  const { data: stock } = await gh.get("stock.json");
  if (!stock?.inv && !stock?.wish) return { skipped: "stock vide" };
  stock.inv = stock.inv || [];
  // fiche Cardmarket corrigée par le contrôle carte par carte (ou retirée si aucune fiche fiable)
  for (const i of stock.inv) { const f = fix[i.lang]?.[i.id]; if (f !== undefined) i.pid = f || null; }
  const items = stock.inv.filter((i) => i.st !== "vendu" && i.pid);
  const guide = await (await fetch(CM, { signal: AbortSignal.timeout(120000) })).json();
  const G = new Map(guide.priceGuides.map((g) => [g.idProduct, g]));
  const { data: old, sha } = await gh.get("prices.json");
  const prev = old?.p || {};
  const p = {}, moves = [];
  const now = Date.now();
  for (const i of items) {
    const g = G.get(+i.pid);
    if (!g) continue;
    const rev = /reverse/i.test(i.lab || "");
    let v = rev ? med(g, "-holo") || med(g, "") : med(g, "");
    if (v == null) continue;
    const ref = prev[i.k]?.ref ?? i.price ?? v;
    let nref = ref;
    if (ref > 0 && Math.abs(v - ref) >= MIN_EUR && Math.abs(v - ref) / ref >= MIN_PCT) {
      moves.push({ k: i.k, n: i.fr || i.n, pr: i.pr || i.no, lang: i.lang, from: ref, to: v, st: i.st, vp: i.vp });
      nref = v;
    }
    p[i.k] = { p: v, ref: nref, t: now };
  }
  // Liste de recherche : cartes voulues sous un prix cible
  const del = stock.del || {};
  const wish = (stock.wish || []).filter((w) => w.pid && !(del[w.k] && del[w.k] >= (w.u || w.t || 0)));
  const pw = old?.w || {}, w = {}, hits = [];
  for (const x of wish) {
    const g = G.get(+x.pid);
    if (!g) continue;
    const rev = /reverse/i.test(x.lab || "");
    const v = rev ? med(g, "-holo") || med(g, "") : med(g, "");
    const low = (rev ? g["low-holo"] : g.low) || null;
    if (v == null) continue;
    const under = x.target != null && v <= x.target;
    const was = pw[x.k]?.hit;
    // une seule alerte quand la cote passe sous le prix ; on réarme si elle remonte de 5 %
    const hit = under ? true : was && v <= x.target * 1.05 ? was : false;
    if (under && !was) hits.push({ ...x, v, low });
    w[x.k] = { p: v, low, t: now, hit };
  }
  // Valeur du stock jour par jour (pour le bilan de la semaine)
  const day = new Date(now).toISOString().slice(0, 10);
  const vh = { ...(old?.vh || {}) };
  vh[day] = Math.round(stock.inv.filter((i) => i.st !== "vendu").reduce((a, i) => a + (p[i.k]?.p ?? i.price ?? 0) * (i.q || 1), 0) * 100) / 100;
  for (const k of Object.keys(vh).sort().slice(0, -90)) delete vh[k];
  const week = weekly({ stock, vh, now, sentWk: old?.wk });
  await gh.put("prices.json", { updated: now, p, w, vh, wk: week ? week.wk : old?.wk || null }, sha, `Prix du jour : ${Object.keys(p).length} cartes, ${moves.length} alerte(s), ${hits.length} recherche(s)`);
  if (hits.length && stock.cfg?.ntfy) {
    const lines = hits.slice(0, 12).map((h) => `🎯 ${h.fr || h.n} ${h.pr || ""} (${(h.lang || "").toUpperCase()}) : cote ${eur(h.v)} ≤ ton prix ${eur(h.target)}${h.low ? " · dès " + eur(h.low) : ""}`);
    const r = await fetch("https://ntfy.sh/", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ topic: stock.cfg.ntfy, title: `Liste de recherche : ${hits.length} carte${hits.length > 1 ? "s" : ""} à ton prix`, message: lines.join("\n"), tags: ["dart"], click: "https://velkair.github.io/PokeAlex/#wish" }),
    });
    log("alerte recherche", r.status, hits.length);
  }
  const topic = stock.cfg?.ntfy;
  if (moves.length && topic) {
    moves.sort((a, b) => Math.abs(b.to - b.from) - Math.abs(a.to - a.from));
    const up = moves.filter((m) => m.to > m.from).length, down = moves.length - up;
    const lines = moves.slice(0, 12).map((m) => `${m.to > m.from ? "📈" : "📉"} ${m.n} ${m.pr} (${(m.lang || "").toUpperCase()}) : ${eur(m.from)} → ${eur(m.to)} (${m.to > m.from ? "+" : ""}${Math.round((m.to / m.from - 1) * 100)} %)${m.st === "vente" ? " · en vente" + (m.vp ? " à " + eur(m.vp) : "") : ""}`);
    if (moves.length > 12) lines.push(`… et ${moves.length - 12} autres`);
    const r = await fetch("https://ntfy.sh/", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ topic, title: `Mon stock : ${up ? up + " en hausse" : ""}${up && down ? ", " : ""}${down ? down + " en baisse" : ""}`, message: lines.join("\n"), tags: ["package"], click: "https://velkair.github.io/PokeAlex/#inv" }),
    });
    log("alerte stock", r.status, moves.length);
  }
  if (week && topic) {
    const r = await fetch("https://ntfy.sh/", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ topic, title: week.title, message: week.lines.join("\n"), tags: ["bar_chart"], click: "https://velkair.github.io/PokeAlex/#bilan" }),
    });
    log("bilan de la semaine", r.status);
  }
  return { weekly: !!week, cards: items.length, priced: Object.keys(p).length, moves: moves.length, notified: !!(moves.length && topic), wish: wish.length, hits: hits.length };
}

// Bilan de la semaine : envoyé le lundi (une seule fois par semaine)
export function weekly({ stock, vh, now, sentWk, force = false }) {
  const d = new Date(now);
  const wk = (() => { const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); const n = (t.getUTCDay() + 6) % 7; t.setUTCDate(t.getUTCDate() - n + 3); const y = t.getUTCFullYear(); const f = new Date(Date.UTC(y, 0, 4)); return y + "-S" + String(1 + Math.round(((t - f) / 864e5 - 3 + ((f.getUTCDay() + 6) % 7)) / 7)).padStart(2, "0"); })();
  if (!force && (d.getUTCDay() !== 1 || sentWk === wk)) return null;
  const DAY = 864e5, inv = stock.inv || [];
  const days = Object.keys(vh).sort(), today = vh[days[days.length - 1]] ?? 0;
  const past = days.filter((k) => k <= new Date(now - 7 * DAY).toISOString().slice(0, 10)).pop();
  const lines = [];
  const val = `💼 Valeur du stock : ${eur(today)}`;
  lines.push(past != null ? `${val} (${today - vh[past] >= 0 ? "+" : ""}${eur(today - vh[past])} en 7 jours)` : val);
  const sold = inv.filter((i) => i.st === "vendu" && (i.d || i.t) >= now - 7 * DAY);
  const ca = sold.reduce((a, i) => a + (i.sp || 0) * (i.q || 1), 0);
  const prof = (i) => ((i.sp || 0) - (i.paid || 0)) * (i.q || 1) - (i.fee || 0);
  const ben = sold.filter((i) => i.paid != null).reduce((a, i) => a + prof(i), 0);
  if (sold.length) {
    lines.push(`🧾 Ventes : ${sold.reduce((a, i) => a + (i.q || 1), 0)} carte(s) · ${eur(ca)} · bénéfice ${eur(ben)}`);
    const best = sold.filter((i) => i.paid != null).sort((a, b) => prof(b) - prof(a))[0];
    if (best) lines.push(`🏆 Meilleure vente : ${best.fr || best.n} ${best.pr || ""} (+${eur(prof(best))})`);
  } else lines.push("🧾 Aucune vente cette semaine");
  const bought = inv.filter((i) => i.t >= now - 7 * DAY).reduce((a, i) => a + (i.q || 1), 0);
  if (bought) lines.push(`📥 Achats : ${bought} carte(s) ajoutée(s) au stock`);
  const sleep = inv.filter((i) => i.st !== "vendu" && i.st !== "garde" && now - (i.lw || i.t || now) >= 60 * DAY);
  if (sleep.length) lines.push(`😴 ${sleep.reduce((a, i) => a + (i.q || 1), 0)} carte(s) dorment depuis plus de 60 jours : pense à baisser leur prix`);
  return { wk, title: "📊 Ta semaine PokéAlex", lines };
}
