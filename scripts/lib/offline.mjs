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

export function buildOffline(pids, guide) {
  const p = {};
  for (const [id, [pid, v]] of Object.entries(pids)) {
    const g = pid && guide.get(pid);
    if (!g) continue;
    p[id] = [pid, r2(g.trend), r2(g.avg7), r2(g.avg30), r2(g.low), r2(g.avg1), r2(g["trend-holo"]), r2(g["avg7-holo"]), r2(g["avg30-holo"]), r2(g["low-holo"]), v || 0];
  }
  return { updated: Date.now(), p };
}
