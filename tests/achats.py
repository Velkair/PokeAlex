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
    g.click('[data-cmo]'); g.fill('#cmT', ORD.replace('1399999999', '1388888888').replace('VendeurTest', 'Autre')); g.wait_for_selector('.cmI', timeout=60000); ok('double commande signalée', '1 en route' in g.locator('.cmI', has_text='Plumeline').inner_text() and '2 en route' in g.locator('.cmI', has_text='Raichu').inner_text(), g.inner_text('#cmR')); g.click('#gIn [data-gclose]')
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
    # (la vente collée plus haut garde sa trace : reconnue par son titre et son prix)
    # ventes automatiques : mails Vinted lus par le script Google
    D = int(time.time() * 1000) // 60000 * 60000 - 3600000; U = 'https://script.google.com/macros/s/AKfycbTESTTESTTESTTESTTEST/exec'
    lim = lambda t: (lambda x: [x.tm_year, x.tm_mon, x.tm_mday, x.tm_hour, x.tm_min])(time.localtime(t / 1000 + 7 * 86400))
    T = lambda n: ' '.join(n)
    EV = [[{'id': 'a1', 'k': 'vente', 'd': D, 'by': 'lea', 't': 'Kyurem VMAX Origine Perdue 049/196 - NM', 'p': 2.5}, {'id': 'a2', 'k': 'vente', 'd': D + 600000, 'by': 'tom', 't': 'Lot 3 articles', 'p': 6}, {'id': 'a3', 'k': 'vente', 'd': D + 1200000, 'by': 'max', 't': 'Lot 2 articles', 'p': 9}, {'id': 'a4', 'k': 'vente', 'd': D, 'by': 'zoe', 't': 'Treillis', 'p': 12}, {'id': 'a0', 'k': 'vente', 'd': D - 9 * 86400000, 'by': 'vieux', 't': 'Onix Set de Base 56/102 - GD', 'p': 1}]]
    c.route(U, lambda r: r.fulfill(json={'v': 1, 'ev': EV[0]}, headers={'access-control-allow-origin': '*'}))
    SI = [{**i, 'vp': v} for i, v in zip(INV, (3, 1, 2, 2, 2, 12))]
    g.evaluate("i=>localStorage.setItem('inv',JSON.stringify(i))", SI); go(); g.click('#nav button[data-t=ventes]'); g.click('[data-essm="vm:on"]'); g.click('[data-vsales]')
    g.fill('#vmU', 'https://exemple.fr/exec'); g.click('#vmOn'); ok('adresse étrangère refusée', not g.evaluate('__vt.VMS.u')); g.fill('#vmU', U); g.click('#vmOn'); g.wait_for_timeout(700)
    ok('relié', 'Relié à tes mails' in g.inner_text('#vmSt'), g.inner_text('#gIn')); SH and g.screenshot(path=SH + '/vm1.png'); g.click('#gIn [data-gclose]'); g.click('[data-essm="vm:todo"]'); g.wait_for_timeout(200)
    S = lambda: {i['id']: (i['sp'], i['buyer'], i['sh']) for i in g.evaluate('__vt.inv') if i['st'] == 'vendu'}
    ok('vente simple notée seule, vieille vente ignorée', S() == {'swsh11-049': (2.5, 'lea', 'pack')}, S()); X = g.inner_text('#iList')
    ok('lots en attente du bordereau, article hors stock signalé', 'Ventes à compléter 3' in X.replace('\n', ' ') and 'arriveront avec le bordereau' in X and 'Pas dans ton stock' in X, X); SH and g.screenshot(path=SH + '/vm2.png')
    EV[0] = EV[0] + [{'id': 'b2', 'k': 'bordereau', 'd': D + 700000, 'a': 'Autre Origine Perdue 050/196 - NM Trois Origine Perdue 051/196 - NM Quatre Origine Perdue 052/196 - NM', 'lim': lim(D + 600000)}, {'id': 'b3', 'k': 'bordereau', 'd': D + 1300000, 'a': 'Roussil S11a 069/068 JAP - Collect Aura 9 Classeur vide', 'lim': lim(D + 1200000)}, {'id': 'e1', 'k': 'etat', 'd': D + 2000000, 't': 'Kyurem VMAX Origine Perdue 049/196 - NM', 's': 'sent'}]
    g.evaluate('__vt.vmPull()'); g.wait_for_timeout(500); V = S()
    ok('lot noté avec ses 3 cartes, 6 € répartis', all(V.get('swsh11-05' + n) == (2, 'tom', 'pack') for n in '012'), V); ok('expédition suivie', V['swsh11-049'][2] == 'sent', V); X = g.inner_text('#iList')
    ok('lot avec un article hors stock : à vérifier', '1 sur 2 articles reconnus' in X and 'S11a-069' not in V, X)
    n = g.evaluate('__vt.inv.length'); go(); g.evaluate('__vt.vmPull()'); g.wait_for_timeout(400); ok('relu : rien en double', g.evaluate('__vt.inv.length') == n and S() == V, S())
    g.click('#nav button[data-t=ventes]'); g.click('[data-essm="vm:todo"]'); g.click('[data-vmc="a3"]'); g.wait_for_timeout(200); ok('choix prérempli', g.locator('#elL input:checked').count() == 1 and g.input_value('#elP') == '9,00' and g.input_value('#elB') == 'max'); g.fill('#elP', '8'); g.click('#elOk'); g.wait_for_timeout(300)
    g.click('[data-vmi="a4"]'); g.wait_for_timeout(200); g.evaluate('__vt.vmPull()'); g.wait_for_timeout(400); ok('complétée et ignorée : plus demandées', S().get('S11a-069') == (8, 'max', 'pack') and not g.evaluate('__vt.VMS.w.length'), [S(), g.evaluate('__vt.VMS.w')])
    EV[0] = EV[0] + [{'id': 'x1', 'k': 'etat', 'd': D + 3000000, 't': 'Autre Origine Perdue 050/196 - NM', 's': 'x'}]; g.evaluate('__vt.vmPull()'); g.wait_for_timeout(400); ok('annulation proposée, pas faite', 'Vente annulée' in g.inner_text('#iList') and 'swsh11-050' in S()); g.click('[data-vmx]'); g.wait_for_timeout(300); g.evaluate('__vt.vmPull()'); g.wait_for_timeout(400); ok('remises en stock, pas revendues', not any('swsh11-05' in k for k in S()), S())
    g.evaluate("i=>{localStorage.setItem('inv',JSON.stringify(i));localStorage.removeItem('vms')}", INV); go(); g.click('#nav button[data-t=ventes]'); g.click('[data-essm="vm:on"]'); g.click('[data-vsales]'); g.fill('#vsT', 'Kyurem VMAX Origine Perdue 049/196 - NM\n2,50 €\nLe paiement a été validé'); g.wait_for_timeout(300); g.click('#vsOk'); g.wait_for_timeout(200); g.fill('#vmU', U); g.click('#vmOn'); g.wait_for_timeout(700)
    K = [i for i in g.evaluate('__vt.inv') if i['id'] == 'swsh11-049']; ok('vente déjà collée : complétée, pas doublée', len(K) == 1 and K[0]['buyer'] == 'lea' and K[0]['d'] == D and K[0]['sp'] == 2.5, K)
    # colis : cartes à cocher, sans numéro de pile ; cote montée ; bilan par série
    PK = [{**i, 'k': i['k'] + 'v', 'st': 'vendu', 'sh': 'pack', 'sp': 2, 'd': D, 'lotv': 'L9', 'vt': 'lot5articles|6', 'pub': {'v': D - 2 * 86400000}, 'buyer': 'lea', 'plat': 'Vinted', 'pos': 18 + n} for n, i in enumerate(INV[:3])] + [{**INV[4], 'price': 9.2, 'vp': 5}] + [{**INV[3], 'k': 'z%d' % n, 'st': 'vendu', 'sh': 'paid', 'sp': 4, 'd': D, 'pub': {'v': D - 2 * 86400000}} for n in range(3)]
    g.evaluate("i=>{localStorage.setItem('inv',JSON.stringify(i));localStorage.removeItem('vms')}", PK); go(); g.click('#nav button[data-t=ventes]'); g.click('[data-essm="vm:todo"]'); g.wait_for_timeout(300); X = g.inner_text('#iList'); SH and g.screenshot(path=SH + '/pk.png')
    ok('colis : acheteur, 3 cartes, article en plus signalé', 'lea' in X and '0/3' in X and '049/196' in X and '+ 1 article hors stock' in X, X); ok('plus de numéro de pile', 'n° 18' not in X, X)
    g.locator('[data-pkt]').first.check(); go(); g.click('#nav button[data-t=ventes]'); g.click('[data-essm="vm:todo"]'); g.wait_for_timeout(300); ok('carte cochée gardée', '1/3' in g.inner_text('.pkH'), g.inner_text('.pkH'))
    g.evaluate("()=>{window.__c='';navigator.clipboard.writeText=async t=>{window.__c=t}}"); g.click('[data-pkm]'); g.wait_for_timeout(200); ok('message à l\'acheteur', 'Bonjour lea' in g.evaluate('window.__c')); ok('cote montée proposée', '9,50' in g.inner_text('[data-raise]'), X); g.click('[data-raise]'); g.wait_for_timeout(200); ok('nouveau prix gardé', g.locator('[data-raise]').count() == 0 and 9.5 in [i.get('vp') for i in g.evaluate('__vt.inv')])
    g.click('[data-essship]'); g.wait_for_timeout(300); ok('colis expédié', g.locator('.pkB').count() == 0); g.click('#nav button[data-t=bilan]'); g.wait_for_timeout(300); X = g.inner_text('#bList'); ok('bilan par série', 'Ce qui se vend le mieux' in X and 'Origine Perdue' in X and '2 jours' in X, X)
    # clavier AZERTY : les touches & é " ' ( § è ! ç à écrivent des chiffres dans toutes les cases de prix
    m = b.new_context(service_workers='block', viewport={'width': 1280, 'height': 800}); m.add_init_script("localStorage.setItem('admH',JSON.stringify('" + H + "'));Object.defineProperty(navigator,'platform',{get:()=>'MacIntel'})")
    k = m.new_page(); k.on('pageerror', lambda e: 'access control' in str(e) or E.append(str(e)[:200])); k.goto(URL); k.wait_for_function('window.__vt', timeout=60000); k.evaluate("i=>localStorage.setItem('inv',JSON.stringify(i))", INV); k.goto(URL + '?z=1'); k.wait_for_function('window.__vt'); k.wait_for_timeout(500)
    def frappe(sel, t):
        k.click(sel); k.keyboard.press('ControlOrMeta+a')
        for x in t: k.keyboard.insert_text(x) if x not in '&"\'(!;' else k.keyboard.type(x)
        return k.input_value(sel)
    k.click('#nav button[data-t=ventes]'); k.click('[data-essm="vm:on"]'); k.click('[data-esslot=sell]')
    ok('prix d\'un lot : chiffres sans Maj', frappe('#elP', '&é"\'(;§è') == '12345,67', k.input_value('#elP')); ok('les autres touches', frappe('#elP', '!çà') == '890', k.input_value('#elP')); ok('le texte reste du texte', frappe('#elB', 'é&') == 'é&', k.input_value('#elB')); k.click('#gIn [data-gclose]')
    k.click('#nav button[data-t=inv]'); k.wait_for_timeout(300); X = k.evaluate("()=>{const L=[...document.querySelectorAll('#iList input')].filter(i=>i.type!=='checkbox'&&i.offsetParent);L.forEach((i,n)=>i.dataset.z=n);return L.map(i=>i.inputMode)}"); ok('cases du tableau du stock', len(X) >= 6 and all(x == 'decimal' for x in X), X)
    A0 = k.evaluate('JSON.stringify(__vt.inv.map(i=>[i.paid,i.vp]))'); frappe('[data-z="0"]', 'è'); k.keyboard.press('Tab'); k.wait_for_timeout(300); A1 = k.evaluate('JSON.stringify(__vt.inv.map(i=>[i.paid,i.vp]))'); ok('prix du tableau enregistré', A0 != A1 and '7' in A1, A1); m.close()
    b.close()
print('\n'.join(R)); print('AUCUNE ERREUR JS' if not E else 'ERREURS ' + str(E))
raise SystemExit(any(r.startswith('KO') for r in R) or bool(E))
