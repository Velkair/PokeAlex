// Deuxième source de prix Cardmarket (pokemontcg.io) pour les cartes que TCGdex ne cote pas.
// Lente : interrogée en arrière-plan, par petites étapes, et gardée dans « w-extra ».
const PTCG = "https://api.pokemontcg.io/v2/cards/";

// Identifiants TCGdex → pokemontcg.io (sv03.5-12 → sv3pt5-12, sv01-5 → sv1-5, swsh4.5-SV1 → swsh45sv-SV1…)
export function ptcgId(id) {
  const i = id.lastIndexOf("-");
  let set = id.slice(0, i), no = id.slice(i + 1);
  set = set.replace(/^sv0(\d)/, "sv$1").replace(/^swsh0(\d)/, "swsh$1");
  set = set.startsWith("swsh4.5") ? set.replace("swsh4.5", "swsh45") : set.replace(/\.5/, "pt5");
  if (/^\d+$/.test(no)) no = String(+no);
  return set + "-" + no;
}

async function fetchCM(id) {
  const r = await fetch(PTCG + encodeURIComponent(ptcgId(id)) + "?select=id,cardmarket", { signal: AbortSignal.timeout(15000) });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(r.status);
  const p = (await r.json())?.data?.cardmarket?.prices;
  if (!p) return null;
  const o = { trend: p.trendPrice || null, avg7: p.avg7 || null, avg30: p.avg30 || null, low: p.lowPrice || null, avg1: p.avg1 || null,
    "trend-holo": p.reverseHoloTrend || null, "avg7-holo": p.reverseHoloAvg7 || null, "avg30-holo": p.reverseHoloAvg30 || null, "low-holo": p.reverseHoloLow || null };
  return Object.values(o).some((x) => x > 0) ? o : null;
}

export async function extraStep(store, budgetMs = 18000) {
  const t0 = Date.now();
  let st = await store.get("x-state");
  if (!st) {
    const queue = await store.get("w-nocm");
    const last = await store.get("x-done");
    if (!queue?.length || (last && Date.now() - last < 3 * 864e5)) return { idle: true };
    st = { queue, idx: 0, found: (await store.get("w-extra")) || {} };
  }
  while (st.idx < st.queue.length && Date.now() - t0 < budgetMs) {
    const batch = st.queue.slice(st.idx, st.idx + 8);
    await Promise.all(batch.map(async (id) => {
      try { const p = await fetchCM(id); if (p) st.found[id] = p; } catch (e) {}
    }));
    st.idx += batch.length;
  }
  await store.set("w-extra", st.found);
  if (st.idx >= st.queue.length) {
    await store.set("x-state", null);
    await store.set("x-done", Date.now());
    return { done: true, found: Object.keys(st.found).length };
  }
  await store.set("x-state", st);
  return { done: false, progress: st.idx, total: st.queue.length };
}
