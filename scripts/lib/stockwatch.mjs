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
  await gh.put("prices.json", { updated: now, p, w }, sha, `Prix du jour : ${Object.keys(p).length} cartes, ${moves.length} alerte(s), ${hits.length} recherche(s)`);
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
  return { cards: items.length, priced: Object.keys(p).length, moves: moves.length, notified: !!(moves.length && topic), wish: wish.length, hits: hits.length };
}
