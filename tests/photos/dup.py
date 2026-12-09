import json,numpy as np,unicodedata,re,sys
def nn(s):s=unicodedata.normalize('NFKD',s or '');return re.sub(r'[^0-9a-z぀-ヿ一-鿿]','',''.join(c for c in s if not unicodedata.combining(c)).lower())
for l in ['fr','en','ja']:
    meta=json.load(open(f'vis-{l}.json'));ids=meta['ids'];V=np.frombuffer(open(f'vis-{l}.bin','rb').read(),dtype=np.int8).reshape(-1,81).astype(np.float32)
    assert len(ids)==len(V)
    info={x[0]:x for x in json.load(open(f'urls-{l}.json'))}
    G=V[:,:63];C=V[:,63:];names=[nn(info.get(i,[0,''])[1]) for i in ids]
    sus=[]
    for s in range(0,len(ids),2000):
        S=(.8*(G[s:s+2000]@G.T)+.2*(C[s:s+2000]@C.T))/16129
        r,c=np.where(S>=0.97)
        for a,b in zip(r+s,c):
            if a<b and names[a]!=names[b] and names[a] and names[b]: sus.append((float(S[a-s,b]),ids[a],info[ids[a]][1],ids[b],info[ids[b]][1]))
    sus.sort(reverse=True);json.dump(sus,open(f'dup-{l}.json','w'),ensure_ascii=False)
    print(l,len(ids),'paires suspectes',len(sus))
    for x in sus[:15]:print('  ',round(x[0],3),x[1:])
