import fs from "fs";
import path from "path";
// Petit stockage JSON sur disque (remplace Netlify Blobs) : une clé = un fichier
export function fileStore(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const f = (k) => path.join(dir, k.replace(/[^a-z0-9._-]/gi, "_") + ".json");
  return {
    get: async (k) => { try { return JSON.parse(fs.readFileSync(f(k), "utf8")); } catch { return null; } },
    set: async (k, v) => { if (v === null || v === undefined) { try { fs.unlinkSync(f(k)); } catch {} } else fs.writeFileSync(f(k), JSON.stringify(v)); },
  };
}
