# Mesure la précision du scan (reconnaissance d'une carte en photo) sur des « photos » simulées.
# Usage : APP_URL=http://localhost:8093/ python3 tests/scan.py [nombre] [normal|dur]
# Il faut du réseau (images officielles des cartes). Ce n'est pas un test bloquant : il affiche des chiffres.
import json, os, sys
from playwright.sync_api import sync_playwright
URL = os.environ.get('APP_URL', 'http://localhost:8093/')
N = int(sys.argv[1]) if len(sys.argv) > 1 else 60
MODE = sys.argv[2] if len(sys.argv) > 2 else 'normal'
OPT = {} if MODE == 'normal' else {'glare': 1, 'blmin': .8, 'blmax': 2.2, 'smin': .48, 'smax': .6, 'rot': 9, 'kp': .2, 'bmin': .6, 'bmax': 1.3, 'noise': 10}
JS = open(os.path.join(os.path.dirname(__file__), 'scanbench.js')).read()
with sync_playwright() as pw:
    b = pw.chromium.launch(); c = b.new_context(service_workers='block'); p = c.new_page(); p.set_default_timeout(0)
    p.goto(URL); p.wait_for_function('window.__scanDbg', timeout=60000); p.evaluate(JS)
    r = p.evaluate('o => window.__scanBench(o)', {'n': N, 'opt': OPT})
    print(f"{MODE} : {r['n']} cartes · bonne carte en 1er {r['ok']} · même carte autre série {r['twin']} · ratée {r['ko']}")
    print(f"  « sûre » {r['sure']} (dont fausses {r['sureWrong']}) · bonne carte parmi les choix proposés {r['inChoices']}/{r['n']}")
    print(f"  temps moyen {r['msAvg']} ms · max {r['msMax']} ms")
    for x in r['bad']: print('  ·', x)
    if os.environ.get('BINDER', '1') == '1':
        r = p.evaluate('o => window.__binBench(o)', {'pages': int(os.environ.get('PAGES', '3'))})
        print(f"classeur : {r['cells']} cases · « sûres » {r['sure']} (dont fausses {r['sureWrong']}) · bonne carte en 1er {r['ok1']} · bonne carte parmi les choix {r['inAlts']} · non lues {r['ko']} · {r['sPerPage']} s par page")
        for x in r['bad']: print('  ·', x)
    b.close()
