// Contrôle des données calculées AVANT de les garder et de les publier : node scripts/checkdata.mjs <dossier neuf> <dossier de la veille>
// Un fichier illisible, vide, très amputé ou aux prix aberrants est remplacé par celui de la veille (l'appli ne reçoit jamais de mauvaises données).
import fs from "node:fs";
import path from "node:path";
const size = (v) => (Array.isArray(v) ? v.length : v && typeof v === "object" ? Object.keys(v).length : 0);
// prix d'une carte : liste [fiche, tendance, moyennes…] (offline) ou { p: { trend, avg… } } (japonais)
const num = (x) => { const v = Array.isArray(x) ? x.slice(1, 4) : x?.p && typeof x.p === "object" ? [x.p.trend, x.p.avg30, x.p.avg] : [x]; return v.find((y) => typeof y === "number" && y > 0) || null; };
export function verdict(name, buf, old) {
  if (!buf) return old ? "absent" : null;
  if (name.endsWith(".bin")) return old && buf.length < old.length * 0.8 ? `amputé (${buf.length} octets au lieu de ${old.length})` : null;
  let n, o;
  try { n = JSON.parse(buf); } catch { return "illisible"; }
  if (!n || typeof n !== "object") return "vide";
  try { o = old && JSON.parse(old); } catch { o = null; }
  if (!o) return null;
  for (const k of ["cards", "sets", "p", "prices"]) {
    const a = size(n[k]), b = size(o[k]);
    if (b >= 20 && a < b * 0.9) return `« ${k} » amputé (${a} au lieu de ${b})`;
  }
  for (const k of ["p", "prices"]) {
    if (size(o[k]) < 200) continue;
    const r = [];
    for (const [id, x] of Object.entries(n[k])) { const a = num(x), b = num(o[k][id]); if (a > 0 && b > 0) r.push(a / b); }
    r.sort((a, b) => a - b);
    const m = r[r.length >> 1];
    if (r.length > 100 && (m > 1.5 || m < 0.67)) return `prix aberrants (médiane × ${m.toFixed(2)} en un jour)`;
  }
  return null;
}
if (process.argv[1]?.endsWith("checkdata.mjs")) {
  const [, , neuf, vieux] = process.argv, rd = (d, f) => { try { return fs.readFileSync(path.join(d, f)); } catch { return null; } };
  const files = [...new Set([neuf, vieux].flatMap((d) => (fs.existsSync(d) ? fs.readdirSync(d) : [])))].filter((f) => /\.(json|bin)$/.test(f));
  let ko = 0;
  for (const f of files) {
    const old = rd(vieux, f), v = verdict(f, rd(neuf, f), old);
    if (!v) continue;
    ko++;
    if (old) fs.writeFileSync(path.join(neuf, f), old); else fs.rmSync(path.join(neuf, f), { force: true });
    console.log(`::warning::Données ${f} : ${v} → version de la veille gardée`);
  }
  console.log(`${files.length} fichiers de données contrôlés, ${ko} remplacé(s)`);
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `ko=${ko}\n`);
}
