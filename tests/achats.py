# Commande Cardmarket collée (cote, frais, trop cher, en route, reçue), ventes Vinted collées, idées de lots.
import os, json, time
from playwright.sync_api import sync_playwright
URL = os.environ.get('APP_URL', 'https://velkair.github.io/PokeAlex/')
px = os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy')
H = '6e8c78ff3e5ac0809a4a3c987c13c54367c4fcbb88c9368328587df3f49f21a9'
R = []
def ok(n, c, i=''): R.append(('OK ' if c else 'KO ') + n + (' — ' + str(i)[:300] if not c else ''))
SH = os.environ.get('SHOTS')
row = lambda q, nm, code, en, no, et, p, com='': f"\t\n\t{q}x\t{nm} ({code})\n{en}\n\t\n#{no}\n{et}\n{com}\n\t{p} €\n\n"
ORD = ("ALEX\n( 0,01 € )\nPANIER\n( 0,00 € )\nMes Achats\nArrivée\nAchat #1399999999\nAchat #1399999999\nVendeurTest\nÀ payer: \n21.12.2026\n6 Articles\nValeur de l'article\n1 010,00 €\nFrais de port\n4,10 €\nTrustee Service\n0,16 €\nTotal\n1 014,26 €\n"
       "\t\t\tNom\tInfo.\tPrix\n\n" + row(1, 'Regirock EX', 'FCO 43', 'Regirock EX', '43', 'EX', '0,10', '\nun commentaire, avec (parenthèses)\n') + row(1, 'Plumeline', 'CRZ GG04', 'Oricorio', 'GG04', 'NM', '900,00')
       + row(2, 'Raichu GX', 'SLG 29', 'Raichu GX', '29', 'EX', '1,00') + row(1, 'Carte Inventée', 'ZZZ 999', 'Nope', '999', 'NM', '1,00'))
B = {'t': 1, 'u': 1, 'q': 1, 'lang': 'fr', 'img': None, 'price': 1, 'pt': 4e12, 'et': 'NM', 'lab': '', 'pub': {'v': 1}, 'st': 'vente'}
I = lambda id, n, no, pr, sn, **x: {**B, 'k': f"{x.get('lang', 'fr')}|{id}|", 'id': id, 'sid': id.rsplit('-', 1)[0], 'n': n, 'no': no, 'pr': pr, 'sn': sn, **x}
INV = [I('swsh11-049', 'Kyurem VMAX', '049', '049/196', 'Origine Perdue', paid=1), I('base1-56', 'Onix', '56', '56/102', 'Set de Base', et='GD', q=2), I('swsh11-050', 'Autre', '050', '050/196', 'Origine Perdue'),
       I('swsh11-051', 'Trois', '051', '051/196', 'Origine Perdue'), I('swsh11-052', 'Quatre', '052', '052/196', 'Origine Perdue', paid=.5),
       I('S11a-069', 'ラビフット', '069', '069/068', 'x', lang='ja', fr='Roussil', gr={'co': 'Collect Aura', 'n': '9', 'cert': ''}, k='ja|S11a-069|CA 9')]
SALE = "Mes commandes\nVentes\nAchats\nToutes\nEn cours\n" + '\n'.join(['Kyurem VMAX Origine Perdue 049/196 - NM', '3,00 €', "Commande expédiée et en cours d'acheminement !", 'Lot 3 articles', '27,00 €', 'Le paiement a été validé',
        'Onix Set de Base 56/102 - GD', '1,00 €', "Commande finalisée - l'acheteur a validé la commande", 'Roussil S11a 069/068 JAP - Collect Aura 9', '10,00 €', "Commande expédiée et en cours d'acheminement !", 'Treillis', '12,00 €', "Commande finalisée - l'acheteur a validé la commande",
        'Autre Origine Perdue 050/196 - NM', '5,00 €', 'Remboursement effectué'])
with sync_playwright() as p:
    b = p.chromium.launch(proxy={'server': px, 'bypass': 'localhost,127.0.0.1'} if px else None); c = b.new_context(service_workers='block', viewport={'width': 390, 'height': 844})
    c.add_init_script("localStorage.setItem('admH',JSON.stringify('" + H + "'))")
    g = c.new_page(); E = []; g.on('pageerror', lambda e: 'access control' in str(e) or E.append(str(e)[:200]))
    go = lambda: (g.goto(URL + '?t=' + str(time.time())), g.wait_for_function("window.__vt", timeout=60000), g.wait_for_timeout(500))
    go()
    P = g.evaluate('t=>__vt.cmParse(t)', ORD)
    ok('commande lue', [(l['q'], l['ab'], l['no'], l['et'], l['p']) for l in P['ln']] == [(1, 'FCO', '43', 'EX', .1), (1, 'CRZ', 'GG04', 'NM', 900), (2, 'SLG', '29', 'EX', 1), (1, 'ZZZ', '999', 'NM', 1)], P)
    ok('frais, numéro et vendeur lus', P['fee'] == 4.26 and P['id'] == '1399999999' and P['who'] == 'VendeurTest', P)
    g.click('#nav button[data-t=inv]'); g.click('[data-cmo]'); g.fill('#cmT', ORD); g.wait_for_selector('.cmI', timeout=60000); T = g.inner_text('#cmR')
    ok('carte trop chère en tête', 'Plumeline' in g.locator('.cmI').first.inner_text() and 'Trop cher de' in g.locator('.cmI').first.inner_text(), T)
    ok('résumé : une seule trop chère', '1 carte trop chère' in T, T); ok('carte inconnue signalée', 'Carte non reconnue' in T and 'ne sera pas ajoutée' in T, T); ok('bonne affaire', 'Bonne affaire' in T, T)
    SH and g.screenshot(path=SH + '/cm.png')
    g.click('#cmKeep'); g.wait_for_timeout(300); ok('commande en route', '1 commande en route · 5 cartes' in g.inner_text('#iMv'), g.inner_text('#iMv')); ok('rien ajouté avant réception', g.evaluate('__vt.inv.length') == 0)
    go(); g.click('#nav button[data-t=inv]'); g.click('[data-cmo]'); SH and g.screenshot(path=SH + '/cm2.png'); g.click('[data-cmgot]'); g.wait_for_selector('.cmI', timeout=60000); g.click('#cmAdd'); g.wait_for_timeout(400)
    V = {i['id']: i for i in g.evaluate('__vt.inv')}; ok('3 cartes ajoutées', set(V) == {'xy10-43', 'swsh12.5gg-GG04', 'sm3.5-29'}, list(V))
    if len(V) == 3:
        ok('frais répartis dans le prix payé', abs(V['swsh12.5gg-GG04']['paid'] - 900 * (1 + 4.26 / 903.1)) < .01 and V['xy10-43']['paid'] < .11, [i['paid'] for i in V.values()]); ok('état et quantité', V['sm3.5-29']['q'] == 2 and V['xy10-43']['et'] == 'EX' and V['xy10-43']['src'] == 'Cardmarket · VendeurTest', V['sm3.5-29'])
    g.click('[data-cmo]'); g.fill('#cmT', ORD); g.wait_for_selector('.cmI', timeout=60000); ok('pas de double import', 'déjà ajoutée au stock' in g.inner_text('#cmR') and g.locator('#cmAdd').count() == 0); g.click('#gIn [data-gclose]')
    # ventes Vinted
    g.evaluate("i=>localStorage.setItem('inv',JSON.stringify(i))", INV); go()
    g.click('#nav button[data-t=ventes]'); g.click('[data-essm="vm:on"]'); g.click('[data-vsales]'); g.fill('#vsT', SALE); g.wait_for_timeout(300); T = g.inner_text('#vsR'); SH and g.screenshot(path=SH + '/vs.png')
    ok('3 ventes reconnues, 1 lot, 1 hors stock, remboursée ignorée', '3 ventes reconnues' in T and '1 lot à détailler' in T and '1 sans carte' in T and 'Autre' not in T, T)
    g.click('#vsOk'); g.wait_for_timeout(400); S = [i for i in g.evaluate('__vt.inv') if i['st'] == 'vendu']
    ok('ventes notées avec prix et suivi', sorted((i['id'], i['sp'], i['sh']) for i in S) == [('S11a-069', 10, 'sent'), ('base1-56', 1, 'paid'), ('swsh11-049', 3, 'sent')], S)
    ok('le 2e Onix reste en stock', [i['q'] for i in g.evaluate('__vt.inv') if i['id'] == 'base1-56' and i['st'] != 'vendu'] == [1]); ok('même texte recollé : rien en double', '3 déjà notées' in g.inner_text('#vsR') and g.locator('#vsOk').count() == 0, g.inner_text('#vsR'))
    g.click('[data-vslot]'); g.wait_for_timeout(200); ok('lot : prix déjà rempli', g.input_value('#elP').startswith('27'), g.input_value('#elP')); g.click('#gIn [data-gclose]')
    g.click('[data-vsales]'); g.fill('#vsT', 'Détails\nAutre Origine Perdue 050/196 - NM\nTrois Origine Perdue 051/196 - NM\nClasseur Pokémon vide\nStatut de la commande\nLivraison'); g.wait_for_timeout(300)
    ok('détail du lot : 2 cartes cochées', g.locator('#elL input:checked').count() == 2, g.locator('#elL input:checked').count()); g.click('#gIn [data-gclose]')
    # idées de lots : 4 petites cartes de la même série
    g.evaluate("i=>localStorage.setItem('inv',JSON.stringify(i))", INV); go(); L = g.evaluate("__vt.liBuild().map(g=>({n:g.L.length,p:g.p,sum:g.sum,t:g.title,b:g.body}))")
    ok('lot proposé', len(L) == 1 and L[0]['n'] == 4 and L[0]['t'] == 'Lot 4 cartes Pokémon Origine Perdue - NM' and L[0]['p'] <= L[0]['sum'] and L[0]['p'] >= 1.5, L)
    g.click('#nav button[data-t=ventes]'); g.click('[data-essm="vm:on"]'); g.click('[data-lots]'); g.wait_for_timeout(300); SH and g.screenshot(path=SH + '/lots.png'); g.click('[data-lisell="0"]'); g.wait_for_timeout(200); ok('lot vendu : cartes déjà cochées', g.locator('#elL input:checked').count() == 4)
    # prix d'achat tapés à la main : jamais écrasés par un total de lot ; le reste est signalé comme estimé
    N = [{**I('swsh11-049', 'Kyurem VMAX', '049', '049/196', 'Origine Perdue'), 'paid': 80}, I('swsh11-050', 'Autre', '050', '050/196', 'Origine Perdue'), I('swsh11-051', 'Trois', '051', '051/196', 'Origine Perdue')]
    g.evaluate("i=>localStorage.setItem('inv',JSON.stringify(i))", N); go(); PD = lambda: {i['id'][-3:]: i.get('paid') for i in g.evaluate('__vt.inv')}
    g.click('#nav button[data-t=inv]'); g.click('[data-esslot=buy]')
    for x in g.locator('#elL input[type=checkbox]').all(): x.check()
    g.fill('#elP', '70'); ok('total plus petit que le prix tapé : refusé', g.is_disabled('#elOk')); g.fill('#elP', '100'); ok('prix tapé annoncé', '80,00' in g.inner_text('#elS') and '20,00' in g.inner_text('#elS'), g.inner_text('#elS')); g.click('#elOk'); g.wait_for_timeout(300)
    ok('80 € gardés, 20 € répartis', PD() == {'049': 80, '050': 10, '051': 10}, PD())
    ok('2 prix estimés signalés', '2 prix d' in g.inner_text('[data-pdv]'), g.inner_text('#iMv')); g.click('[data-pdv]'); SH and g.screenshot(path=SH + '/pd.png'); g.locator('[data-pdk]').first.fill('3,50'); g.locator('[data-pdk]').first.press('Tab'); g.wait_for_timeout(200); go(); g.click('#nav button[data-t=inv]')
    ok('prix corrigé enregistré, plus signalé', 3.5 in PD().values() and '1 prix d' in g.inner_text('[data-pdv]'), PD())
    b.close()
print('\n'.join(R)); print('AUCUNE ERREUR JS' if not E else 'ERREURS ' + str(E))
raise SystemExit(any(r.startswith('KO') for r in R) or bool(E))
