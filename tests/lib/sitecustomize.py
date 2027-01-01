# Environnement FIGÉ pour les tests (chargé tout seul par Python grâce à PYTHONPATH=tests/lib).
# - Internet : les réponses des serveurs (prix, images…) sont enregistrées dans TEST_NET ; les tests les relisent, toujours identiques.
#   Une réponse absente est demandée au vrai serveur (3 essais) puis enregistrée ; TEST_STRICT=1 : rien ne sort, c'est une erreur signalée.
# - Horloge : TEST_NOW (ms) = date et heure vues par l'appli ET par les tests ; l'heure avance normalement.
# - Lenteur : TEST_SLOW=3 : tous les délais d'attente × 3 (machine chargée).
# Sans ces variables, les tests tournent comme avant, sur le vrai site.
import os, sys, time, json, hashlib, re
NET, NOW, STRICT = os.environ.get('TEST_NET'), os.environ.get('TEST_NOW'), os.environ.get('TEST_STRICT')
SLOW = float(os.environ.get('TEST_SLOW', '1') or 1)
os.environ['TZ'] = 'Europe/Paris'; time.tzset() # même fuseau pour les tests et l'appli, où que tourne la machine
_t0 = time.time; OFF = int(NOW) / 1000 - _t0() if NOW else 0
if NOW:
    time.time = lambda: _t0() + OFF
    for n in ('localtime', 'gmtime', 'ctime'):
        setattr(time, n, (lambda f: lambda s=None: f(time.time() if s is None else s))(getattr(time, n)))
    _sf = time.strftime; time.strftime = lambda f, t=None: _sf(f, time.localtime() if t is None else t)
CLOCK = """(()=>{if(Date.__fige)return;const D=Date,o=%d;function F(...a){if(!new.target)return new D(D.now()+o).toString();return Reflect.construct(D,a.length?a:[D.now()+o],new.target===F?D:new.target)}
F.prototype=D.prototype;F.now=()=>D.now()+o;F.parse=D.parse;F.UTC=D.UTC;F.__fige=1;Object.defineProperty(D.prototype,'constructor',{value:F,configurable:true,writable:true});globalThis.Date=F})()"""
HOSTS = re.compile(r'^https?://(?!localhost|127\.0\.0\.1)')
def key(u):
    u = re.sub(r'([?&])(t|_|cb|ts|chk)=[\d.]+', r'\1', u); h = hashlib.sha1(u.encode()).hexdigest(); return os.path.join(NET, h[:2], h)
def put(f, meta, body):
    os.makedirs(os.path.dirname(f), exist_ok=True); tmp = f'{f}.{os.getpid()}'
    with open(tmp, 'wb') as o: o.write(json.dumps(meta).encode() + b'\n' + body)
    os.replace(tmp, f) # écriture d'un bloc : plusieurs tests en même temps ne se gênent pas
def serve(route):
    r = route.request
    try:
        if r.method == 'OPTIONS': return route.fulfill(status=204, headers={'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'})
        if r.method not in ('GET', 'HEAD'): return route.abort() # un test n'écrit jamais sur un vrai serveur
        if '//ntfy.sh/' in r.url: return route.fulfill(status=200, body='', headers={'access-control-allow-origin': '*'}) # boîte aux lettres tirée au hasard : toujours vide
        f = key(r.url)
        if not os.path.exists(f):
            if STRICT: print('RÉSEAU NON ENREGISTRÉ', r.url[:160], file=sys.stderr); return route.abort()
            for n in range(3):
                try:
                    x = route.fetch(timeout=20000)
                    if x.status < 500 and x.status != 429: put(f, {'u': r.url, 's': x.status, 'c': x.headers.get('content-type', '')}, x.body()); break
                except Exception:
                    if n == 2: return route.abort()
                time.sleep(1 + n)
            else: return route.abort()
        d = open(f, 'rb').read(); i = d.index(b'\n'); m = json.loads(d[:i])
        route.fulfill(status=m['s'], body=d[i + 1:], headers={'content-type': m['c'] or 'application/octet-stream', 'access-control-allow-origin': '*', 'cache-control': 'max-age=3600'})
    except Exception as e:
        if 'closed' not in str(e) and 'already handled' not in str(e): print('réseau figé :', str(e)[:160], file=sys.stderr)
if NET or NOW or SLOW != 1:
    try: from playwright.sync_api import Browser, BrowserContext, Page
    except ImportError: Browser = None
    if Browser:
        _nc, _sd = Browser.new_context, Page.set_default_timeout
        def new_context(self, **k):
            k.setdefault('service_workers', 'block'); k.setdefault('locale', 'fr-FR'); k.setdefault('timezone_id', os.environ.get('TEST_TZ', 'Europe/Paris'))
            c = _nc(self, **k)
            if SLOW != 1: c.set_default_timeout(30000 * SLOW)
            if NOW: c.add_init_script(CLOCK % round(OFF * 1000))
            if NET: c.route(HOSTS, serve) # posé en premier : les faux serveurs propres à un test restent prioritaires
            return c
        Browser.new_context = new_context
        Page.set_default_timeout = lambda self, t: _sd(self, t * SLOW)
        # Un test remplace le stock d'essai puis recharge la page : l'ancienne page ne doit pas réécrire le sien entre les deux (ses prix se mettent à jour en fond).
        # Ses propres écritures sont donc coupées AVANT de poser le nouveau stock, jusqu'au rechargement.
        _ev = Page.evaluate; SEED = "localStorage.setItem('inv',"
        def evaluate(self, e, *a, **k):
            if SEED in e:
                _ev(self, "()=>{if(window.__semer)return;const o=Storage.prototype.setItem;window.__semer=(k,v)=>o.call(localStorage,k,v);Storage.prototype.setItem=function(k,v){if(k!=='inv')o.call(this,k,v)}}")
                e = e.replace(SEED, "window.__semer('inv',")
            return _ev(self, e, *a, **k)
        Page.evaluate = evaluate
        def lent(cl, n):
            f = getattr(cl, n)
            def g(self, *a, **k):
                if k.get('timeout'): k['timeout'] *= SLOW
                try: return f(self, *a, **k)
                except Exception: # le journal montre ce qui était à l'écran au moment du raté
                    try: print('À L’ÉCRAN :', _ev(self, "()=>JSON.stringify({inv:localStorage.inv?.slice(0,700),vsT:document.querySelector('#vsT')?.value.length,fen:document.querySelector('#gIn')?.innerText.slice(0,900),page:document.body.innerText.slice(0,500)})"), file=sys.stderr)
                    except Exception: pass
                    raise
            setattr(cl, n, g)
        if True:
            for n in ('wait_for_function', 'wait_for_selector', 'goto', 'click', 'reload'): lent(Page, n)
