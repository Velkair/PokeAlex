// Lecture des mails Vinted par le script Google : mêmes structures que les vrais mails, noms inventés.
import fs from 'fs'; import vm from 'vm'; import assert from 'assert';
const c = {}; vm.createContext(c); vm.runInContext(fs.readFileSync(new URL('../scripts/vinted-mails/Code.gs', import.meta.url), 'utf8'), c);
const lire = (s, h) => JSON.parse(JSON.stringify(c.lire('id', 1, s, '<html><head><style>a 5,00 €</style></head><body>' + h + '</body></html>')));
const vente = (n, t, p) => `<p><strong>Bonjour moi,</strong></p><p><strong>acheteur_1</strong> a acheté</p><table><tr><td><div><img alt="${t}"/>${n ? `<div>${n}</div>` : ''}</div></td><td><div>${t}</div><div>${p} €</div></td></tr></table><p>Le paiement de l&#39;acheteur…</p>`;
const V = "Ton article s'est vendu !", ok = (a, b) => assert.deepStrictEqual(a, b);
ok(lire(V, vente('', 'Roussil S11a 069/068 JAP - Collect Aura 9', '10,00')), { id: 'id', k: 'vente', d: 1, by: 'acheteur_1', t: 'Roussil S11a 069/068 JAP - Collect Aura 9', p: 10 });
ok(lire(V, vente('7', 'Lot 7 articles', '14,50')).t, 'Lot 7 articles');
ok(lire(V, vente('', 'Dracaufeu &amp; Cie - PSA 9', '1 210,00')).p, 1210); ok(lire(V, vente('', 'X - PSA 9', '100,00')).p, 100);
const b = lire("Bordereau d'envoi Vinted - à utiliser avant le 05/01/2027 13 h 41 pour A, B", '<table><tr><td><strong>Article :</strong></td><td>A 1/2 - NM<br/>B 2/2 - EX</td></tr><tr><td><strong>Format du colis :</strong></td><td>500.0 g</td></tr><tr><td><strong>À envoyer avant le :</strong></td><td>05/01/2027 13 h 41</td></tr></table>');
ok([b.a, b.lim], ['A 1/2 - NM B 2/2 - EX', [2027, 1, 5, 13, 41]]);
ok(lire('Commande mise à jour pour Onix 56/102 - GD', "<p>Ton colis est en cours d&#39;acheminement vers l&#39;acheteur !</p>").s, 'sent');
ok(lire('Commande mise à jour pour Onix', '<p>lea a reçu sa commande.</p>').s, 'recv');
ok(lire('La transaction est finalisée', "<p>La vente de <b>Exodia l&#39;Interdit</b> a été réalisée avec succès.</p>"), { id: 'id', k: 'etat', d: 1, t: "Exodia l'Interdit", s: 'paid' });
ok(lire('Commande mise à jour pour Album', "<p>Ta commande a été annulée. Tu vas recevoir un remboursement de Album.</p>"), null);
ok(lire('Autre chose', '<p>rien</p>'), null);
console.log('Mails Vinted : 11 contrôles OK');
