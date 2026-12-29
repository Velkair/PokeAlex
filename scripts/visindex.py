# Index visuel des cartes (reconnaissance au scan) : empreinte de chaque image officielle, calculée par l'appli elle-même
# dans Chromium pour être identique à celle calculée sur le téléphone. Incrémental : seules les nouvelles cartes sont calculées.
# python3 scripts/visindex.py <url du site> <dossier état> <dossier site/data>
import base64, hashlib, json, os, sys, time
from playwright.sync_api import sync_playwright
URL, STATE, SITE = sys.argv[1], sys.argv[2], sys.argv[3]
N = 81; LIMIT = float(os.environ.get('VIS_MINUTES', '25')) * 60; t0 = time.time()
os.makedirs(STATE, exist_ok=True); os.makedirs(SITE, exist_ok=True)
man = {}
try: man = json.load(open(os.path.join(STATE, 'vis.json')))
except Exception: pass
with sync_playwright() as pw:
    px = os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy')
    b = pw.chromium.launch(proxy={'server': px, 'bypass': 'localhost,127.0.0.1'} if px else None)
    for lang in os.environ.get('VIS_LANGS', 'fr,en,ja').split(','):
        old = {}
        try:
            J = json.load(open(os.path.join(STATE, f'vis-{lang}.json'))); B = open(os.path.join(STATE, f'vis-{lang}.bin'), 'rb').read()
            if J.get('n') == N and len(B) == len(J['ids']) * N: old = {i: B[k * N:(k + 1) * N] for k, i in enumerate(J['ids'])}
        except Exception: pass
        def page():
            c = b.new_context(service_workers='block'); c.add_init_script(f"localStorage.setItem('lang',JSON.stringify('{lang}'))")
            p = c.new_page(); p.set_default_timeout(0)
            p.goto(URL, timeout=120000); p.wait_for_function('window.__scanDbg', timeout=60000)
            return c, p
        c, p = page()
        ids = p.evaluate('window.__scanDbg.allIds()')
        # photo corrigée à la main (IMGX) ou écartée (IMGBAD) depuis le dernier passage : son empreinte est refaite, ou retirée
        fx = dict(p.evaluate('l => window.__scanDbg.imgFix(l)', lang)); was = (man.get('fix') or {}).get(lang, {})
        for i, u in fx.items():
            if was.get(i) != u or not u: old.pop(i, None)
        bad = {i for i, u in fx.items() if not u}; ids = [i for i in ids if i not in bad]
        todo = [i for i in ids if i not in old]
        print(f'{lang} : {len(ids)} cartes, {len(old)} déjà calculées, {len(todo)} à calculer', flush=True)
        got = 0; k = 0; fails = 0
        while k < len(todo):
            if time.time() - t0 > LIMIT: print('  temps écoulé : la suite au prochain passage', flush=True); break
            try:
                for i, s64 in p.evaluate('ids => window.__scanDbg.visBuildBatch(ids)', todo[k:k + 64]): old[i] = base64.b64decode(s64); got += 1
                k += 64
                if k % 1536 == 0: print(f'  {k}/{len(todo)}', flush=True); c.close(); c, p = page()  # page neuve de temps en temps (mémoire)
            except Exception as e:
                fails += 1; print('  page relancée :', str(e)[:80], flush=True)
                try: c.close()
                except Exception: pass
                if fails > 20: break
                c, p = page()
        keep = [i for i in ids if i in old and len(old[i]) == N]
        blob = b''.join(old[i] for i in keep); v = hashlib.sha1(blob).hexdigest()[:10]
        for d in (STATE, SITE):
            json.dump({'n': N, 'v': v, 'ids': keep}, open(os.path.join(d, f'vis-{lang}.json'), 'w'), separators=(',', ':'))
            open(os.path.join(d, f'vis-{lang}.bin'), 'wb').write(blob)
        man[lang] = {'v': v, 'n': len(keep)}
        man.setdefault('fix', {})[lang] = {i: u for i, u in fx.items() if not u or i in old}
        print(f'  {lang} : {len(keep)}/{len(ids)} cartes dans l\'index (+{got})', flush=True)
        try: c.close()
        except Exception: pass
for d in (STATE, SITE): json.dump(man, open(os.path.join(d, 'vis.json'), 'w'))
