// Mode hors ligne de l'app : prix Cardmarket de chaque carte gardés sur le téléphone.
// FR : relevés par la surveillance de nuit. JA / EN : on retient une fois pour toutes le n° de fiche
// Cardmarket de chaque carte (TCGdex), puis chaque nuit on lit les prix dans le guide Cardmarket public.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const r2 = (x) => (x > 0 ? Math.round(x * 100) / 100 : 0);

async function getJSON(u, tries = 2) {
  for (let i = 0; i < tries; i++) {
    try { const r = await fetch(u, { signal: AbortSignal.timeout(20000) }); if (r.ok) return await r.json(); if (r.status === 404) return null; } catch {}
    await sleep(800);
  }
  throw new Error("injoignable");
}

// Numéros de fiche Cardmarket des cartes (gardés ; les cartes sans fiche sont revérifiées tous les 14 jours)
export async function pidCrawl(store, lang, ids, known, maxMs = 8 * 60e3) {
  const t0 = Date.now(), key = "w-pids-" + lang;
  const st = (await store.get(key)) || {};
  const todo = ids.filter((id) => !known.has(id) && (!st[id] || (!st[id][0] && Date.now() - (st[id][2] || 0) > 14 * 864e5)));
  let i = 0, n = 0, fail = 0;
  const worker = async () => {
    while (i < todo.length && Date.now() - t0 < maxMs) {
      const id = todo[i++];
      try {
        const c = await getJSON(`https://api.tcgdex.net/v2/${lang}/cards/${encodeURIComponent(id)}`);
        const p = c?.pricing?.cardmarket;
        st[id] = [p?.idProduct || 0, (c?.variants?.reverse ? 1 : 0) + (c?.variants?.holo && !c?.variants?.normal ? 2 : 0), Date.now()];
        n++;
      } catch { fail++; }
    }
  };
  await Promise.all(Array.from({ length: 16 }, worker));
  await store.set(key, st);
  return { lang, fetched: n, failed: fail, left: Math.max(0, todo.length - i), known: Object.values(st).filter((x) => x[0]).length };
}

export async function loadGuide() {
  const g = await getJSON("https://downloads.s3.cardmarket.com/productCatalog/priceGuide/price_guide_6.json", 3);
  return new Map((g?.priceGuides || []).map((x) => [x.idProduct, x]));
}

export function buildOffline(pids, guide) { // pids : id → [pid, variantes, (1 = relié par PokéAlex)]
  const p = {};
  for (const [id, [pid, v, , m]] of Object.entries(pids)) {
    const g = pid && guide.get(pid);
    if (!g) continue;
    p[id] = [pid, r2(g.trend), r2(g.avg7), r2(g.avg30), r2(g.low), r2(g.avg1), r2(g["trend-holo"]), r2(g["avg7-holo"]), r2(g["avg30-holo"]), r2(g["low-holo"]), v || 0];
    if (m) p[id].push(m);
  }
  return { updated: Date.now(), p };
}

// Cartes japonaises / anglaises qui s'envolent : même règle que pour les françaises (lib/watch.mjs),
// à partir des prix du guide Cardmarket du jour et de la photo de la veille.
export function moversFor(lang, off, ix, prevSnap, skipPids) {
  const snap = {}, movers = [];
  const byId = new Map(ix.cards.map((c) => [c[0], c]));
  for (const [id, a] of Object.entries(off.p)) {
    const [pid, t0, a70, a300, low, a1] = a;
    if (skipPids && skipPids.has(pid)) continue;
    const t = t0 || null, a7 = a70 || null, a30 = a300 || null;
    const vals = [t, a7, a30].filter(Boolean).sort((x, y) => x - y);
    if (!vals.length) continue;
    const med = vals.length === 3 ? vals[1] : vals.reduce((x, y) => x + y) / vals.length;
    if (med >= 1) snap[id] = r2(med);
    if (!a7 || !a30 || a30 < 1) continue;
    const rise = a7 / a30 - 1, before = prevSnap?.[id], jump = before && t ? t / before - 1 : 0;
    if (rise < 0.1 && jump < 0.3) continue;
    const c = byId.get(id), sid = c ? id.slice(0, id.length - String(c[1]).length - 1) : id.slice(0, id.lastIndexOf("-"));
    const si = ix.sets?.[sid] || {};
    const recent = si.rel && Date.now() - si.rel < 45 * 864e5;
    movers.push({ id, lang, n: c?.[2] || id, s: si.n || sid, sid, ab: si.ab || "", no: c?.[1] || "", of: si.of || 0, pid,
      trend: t, avg7: r2(a7), avg30: r2(a30), low: low || null, a1: a1 || null, rise: r2(rise), before: before || null, jump: r2(jump),
      ...(recent ? { warn: "série récente : prix encore instables" } : {}) });
  }
  return { snap, movers };
}

export async function loadCatalog() {
  const d = await getJSON("https://downloads.s3.cardmarket.com/productCatalog/productList/products_singles_6.json", 3);
  return d?.products || [];
}

// Attaques et talents (anglais) de chaque carte TCGdex : servent au contrôle des fiches Cardmarket (lib/cmfill.mjs)
export async function loadAttacks(store) {
  const old = await store.get("w-atk");
  if (old?.t && Date.now() - old.t < 7 * 864e5) return new Map(Object.entries(old.a));
  const a = {};
  for (let page = 1; page < 200; page++) {
    const query = `{ cards(filters:{category:"Pokemon"}, pagination:{page:${page},itemsPerPage:500}) { id attacks { name } abilities { name } } }`;
    let cs = null;
    for (let t = 0; t < 3 && !cs; t++) {
      try {
        const r = await fetch("https://api.tcgdex.net/v2/graphql", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ query }), signal: AbortSignal.timeout(30000) });
        cs = (await r.json())?.data?.cards || null;
      } catch {}
      if (!cs) await sleep(1500);
    }
    if (!cs) throw new Error("attaques TCGdex injoignables (page " + page + ")");
    if (!cs.length) break;
    for (const c of cs) if (c?.id) a[c.id] = [...(c.attacks || []), ...(c.abilities || [])].map((x) => x?.name).filter(Boolean);
  }
  if (Object.keys(a).length < 5000) throw new Error("attaques TCGdex incomplètes");
  await store.set("w-atk", { t: Date.now(), a });
  return new Map(Object.entries(a));
}
