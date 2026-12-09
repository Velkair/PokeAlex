import json,sys,concurrent.futures as cf,urllib.request,ssl,os,time
lang=sys.argv[1];r=json.load(open(f'/tmp/full/urls-{lang}.json'))
ctx=ssl.create_default_context(cafile=os.path.expanduser('~/.ccr/ca-bundle.crt')) if os.path.exists(os.path.expanduser('~/.ccr/ca-bundle.crt')) else None
op=urllib.request.build_opener(urllib.request.ProxyHandler({'https':os.environ.get('HTTPS_PROXY'),'http':os.environ.get('HTTPS_PROXY')}),urllib.request.HTTPSHandler(context=ctx))
def ok(u):
    for m in ('HEAD','GET'):
        try:
            rq=urllib.request.Request(u,method=m,headers={'User-Agent':'Mozilla/5.0','Range':'bytes=0-64'})
            with op.open(rq,timeout=20) as f:
                ct=f.headers.get('content-type','');
                if f.status in (200,206) and ('image' in ct or u.endswith(('.png','.webp','.jpg'))):return True
                return False
        except urllib.error.HTTPError as e:
            if e.code in (405,403) and m=='HEAD':continue
            return False
        except Exception:
            if m=='GET':return None
    return False
def one(x):
    for i,u in enumerate(x[4]):
        v=ok(u)
        if v is None: v=ok(u)
        if v: return [x[0],i,u]
    return [x[0],-1,'']
out=[];t=time.time()
with cf.ThreadPoolExecutor(64) as ex:
    for k,res in enumerate(ex.map(one,r)):
        out.append(res)
        if k%2000==0:print(lang,k,round(time.time()-t),flush=True)
json.dump(out,open(f'/tmp/full/res-{lang}.json','w'))
print('fini',lang,len(out),'sans photo',sum(1 for o in out if o[1]<0))
