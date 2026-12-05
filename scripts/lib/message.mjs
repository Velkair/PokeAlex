// Texte de la notification du matin
const eur = (v) => (v == null ? "?" : v.toFixed(2).replace(".", ",") + " €");
const pct = (v) => "+" + Math.round(v * 100) + " %";

export function messageFor(alerts) {
  const line = (a) => {
    const from = a.before && a.jump >= a.rise ? a.before : a.avg30;
    const to = a.jump >= a.rise ? a.trend : a.avg7;
    return `${a.lang === "ja" ? "🇯🇵 " : a.lang === "en" ? "🇬🇧 " : ""}${a.n} (${a.s} ${a.no}) : ${eur(from)} → ${eur(to)} (${pct(Math.max(a.rise, a.jump))})`;
  };
  if (alerts.length === 1) return { title: "📈 Une carte s'envole", body: line(alerts[0]) };
  return {
    title: `📈 ${alerts.length} cartes s'envolent`,
    body: alerts.slice(0, 4).map(line).join("\n") + (alerts.length > 4 ? `\n… et ${alerts.length - 4} autres` : ""),
  };
}
