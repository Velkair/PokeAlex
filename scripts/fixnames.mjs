// Applique les noms vérifiés (scripts/data/namefix-*.json) aux index publiés, à chaque mise en ligne
import fs from "node:fs";
import path from "node:path";
import { applyNames } from "./lib/namefix.mjs";
const dir = process.argv[2] || "_site/data";
for (const [f, l] of [["index.json", "fr"], ["index-en.json", "en"], ["index-ja.json", "ja"]]) {
  const p = path.join(dir, f);
  if (!fs.existsSync(p)) continue;
  const v = JSON.parse(fs.readFileSync(p, "utf8"));
  applyNames(l, v);
  fs.writeFileSync(p, JSON.stringify(v));
  console.log("noms vérifiés appliqués :", f);
}
