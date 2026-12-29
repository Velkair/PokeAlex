/**
 * PokéAlex · ventes Vinted lues dans TES mails (Gmail), pour que l'appli les note toute seule.
 * Lecture seule : ce script ne peut ni envoyer, ni modifier, ni supprimer un mail.
 * Il ne lit que les mails de Vinted des 20 derniers jours (corbeille comprise) et ne renvoie que :
 * l'acheteur, le montant, les articles, la date limite et l'état de l'envoi. Aucune adresse, aucun lien, aucun bordereau.
 */
function doGet() {
  let out;
  try { out = { v: 1, at: Date.now(), ev: ventes_() }; } catch (e) { out = { v: 1, err: String(e && e.message || e) }; }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}
// À lancer une fois à la main : demande l'autorisation et montre le résultat dans le journal
function essai() { console.log(JSON.stringify(ventes_(), null, 1)); }

function ventes_() {
  const cache = CacheService.getScriptCache(), ev = [];
  const q = 'from:no-reply@vinted.fr newer_than:20d {subject:vendu subject:Bordereau subject:"Commande mise à jour" subject:finalisée}';
  let page, ids = [];
  do {
    const r = Gmail.Users.Messages.list('me', { q: q, includeSpamTrash: true, maxResults: 100, pageToken: page });
    ids = ids.concat((r.messages || []).map(m => m.id)); page = r.nextPageToken;
  } while (page && ids.length < 300);
  const vus = {};
  for (let n = 0; n < ids.length; n += 80) Object.assign(vus, cache.getAll(ids.slice(n, n + 80)));
  const neufs = {}, t0 = Date.now();
  for (const id of ids) {
    let x = vus[id];
    if (x === undefined) {
      if (Date.now() - t0 > 25000) break; // premier passage : la suite au prochain appel
      const m = Gmail.Users.Messages.get('me', id, { format: 'full' }), h = {};
      for (const y of m.payload.headers) h[y.name.toLowerCase()] = y.value;
      x = /@vinted\.fr>?$/.test((h.from || '').trim()) ? JSON.stringify(lire(id, +m.internalDate, h.subject || '', corps_(m.payload))) : 'null';
      neufs[id] = x;
    }
    if (x !== 'null') ev.push(JSON.parse(x));
  }
  const k = Object.keys(neufs);
  for (let n = 0; n < k.length; n += 80) cache.putAll(Object.fromEntries(k.slice(n, n + 80).map(i => [i, neufs[i]])), 21600);
  return ev;
}
function corps_(p) {
  if (p.mimeType === 'text/html' && p.body && p.body.data) return typeof p.body.data === 'string' ? Utilities.newBlob(Utilities.base64DecodeWebSafe(p.body.data)).getDataAsString('UTF-8') : Utilities.newBlob(p.body.data).getDataAsString('UTF-8');
  for (const s of p.parts || []) { const t = corps_(s); if (t) return t; }
  return '';
}

/* Un mail Vinted → un évènement, ou null. Fonction pure, testée avec tests/vintedmails.mjs. */
function lire(id, d, sujet, html) {
  const T = html.replace(/<(style|head|script)[\s\S]*?<\/\1>/gi, ' ').replace(/<\/?(?:b|i|em|strong|span|a)\b[^>]*>/gi, ' ').replace(/<[^>]+>/g, ' ¦ ')
    .replace(/&nbsp;|&#160;|&#xa0;/gi, ' ').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/[\s\u00a0\u202f]+/g, ' ').replace(/¦(?: ¦)+/g, '¦').trim(); // « ¦ » = changement de bloc dans le mail : sépare le titre du prix
  const X = T.replace(/ ¦/g, ''), eur = s => Math.round(parseFloat(s.replace(/[ .](?=\d{3})/g, '').replace(',', '.')) * 100) / 100;
  let m;
  if (/s.est vendu/i.test(sujet)) {
    m = T.match(/(\S+)(?: ¦)? a acheté\s*¦\s*(?:\d{1,3} ¦ )?([^¦]+?)\s*¦\s*(\d{1,3}(?:[ .]?\d{3})*,\d\d) ?€/);
    return m ? { id: id, k: 'vente', d: d, by: m[1], t: m[2].trim(), p: eur(m[3]) } : null;
  }
  if (/^Bordereau d.envoi/i.test(sujet)) {
    const a = X.match(/Article ?:\s*(.+?)\s*Format du colis/), l = X.match(/avant le ?:?\s*(\d\d)\/(\d\d)\/(\d{4}) (\d{1,2}) ?h ?(\d\d)/);
    return a ? { id: id, k: 'bordereau', d: d, a: a[1], lim: l ? [+l[3], +l[2], +l[1], +l[4], +l[5]] : null } : null;
  }
  if (/finalisée/i.test(sujet)) { m = X.match(/La vente de (.+?) a été réalisée avec succès/); return m ? { id: id, k: 'etat', d: d, t: m[1], s: 'paid' } : null; }
  m = sujet.match(/^Commande mise à jour pour (.+)$/);
  if (m) {
    const s = /acheminement vers l.acheteur/i.test(X) ? 'sent' : /a reçu sa commande/i.test(X) ? 'recv' : /(vente|commande) a été annulée/i.test(X) && !/Tu vas recevoir un remboursement/i.test(X) ? 'x' : null;
    return s ? { id: id, k: 'etat', d: d, t: m[1].trim(), s: s } : null;
  }
  return null;
}
