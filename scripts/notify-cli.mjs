// Notification ponctuelle depuis GitHub Actions : node scripts/notify-cli.mjs "Titre" "Texte" [#ancre]
import { notify } from "./lib/notify.mjs";
const [title, body, url = ""] = process.argv.slice(2);
if (!title) { console.log("usage : notify-cli.mjs titre texte [#ancre]"); process.exit(1); }
await notify({ title, body: body || "", url, tag: "ci" }, { ntfy: process.env.NTFY_TOPIC || "", tags: ["warning"], priority: 4 });
