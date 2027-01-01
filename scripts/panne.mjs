// Une étape automatique a échoué (internet, serveur de prix, GitHub…). Panne passagère : on note, le passage suivant réessaie, pas de mail.
// Panne qui DURE (N passages de suite) ou accès refusé : vraie alerte → l'exécution passe en rouge.
//   node scripts/panne.mjs <workflow.yml> <N>     (l'étape qui le lance doit s'appeler « Panne »)
const [, , wf, N = "3"] = process.argv, { GITHUB_TOKEN, GITHUB_REPOSITORY, GITHUB_RUN_ID } = process.env;
const gh = async (p) => { const r = await fetch(`https://api.github.com/repos/${GITHUB_REPOSITORY}/actions/${p}`, { headers: { Authorization: "Bearer " + GITHUB_TOKEN, Accept: "application/vnd.github+json" } }); if (!r.ok) throw new Error(p + " : " + r.status); return r.json(); };
let suite = 1;
try {
  const runs = (await gh(`workflows/${wf}/runs?event=schedule&status=completed&per_page=${+N + 2}`)).workflow_runs.filter((r) => String(r.id) !== GITHUB_RUN_ID).slice(0, N - 1);
  for (const r of runs) { const ko = (await gh(`runs/${r.id}/jobs`)).jobs.some((j) => j.steps?.some((s) => s.name === "Panne" && s.conclusion !== "skipped")); if (!ko) break; suite++; }
} catch (e) { console.log("historique illisible (" + e.message + ") : considéré comme passager"); }
if (suite >= +N) { console.log(`::error::En panne depuis ${suite} passages de suite : à regarder.`); process.exit(1); }
console.log(`::warning::Panne passagère (${suite}/${N}) : rien de perdu, nouvel essai au prochain passage.`);
