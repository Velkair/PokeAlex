import json,urllib.request,os,ssl,io,sys,concurrent.futures as cf
from PIL import Image,ImageDraw,ImageFont
ctx=ssl.create_default_context(cafile=os.path.expanduser('~/.ccr/ca-bundle.crt'))
op=urllib.request.build_opener(urllib.request.ProxyHandler({'https':os.environ['HTTPS_PROXY']}),urllib.request.HTTPSHandler(context=ctx))
LIM='https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/'
def murl(code):
    if code[0]=='=':code=code[1:]
    if code[0]=='@':return f'https://assets.tcgdex.net/fr/{code[1:]}/low.webp'
    if code[0]=='!':return None
    if code[0]=='~':return f'https://images.scrydex.com/pokemon/{code[1:]}/small'
    return f'https://images.pokemontcg.io/{code}.png'
mis=json.load(open('mis.json'))
N={}
for l in ['fr','en','ja']:
    for x in json.load(open(f'urls-{l}.json')):N.setdefault(x[0],{})[l]=x[1]
def get(u):
    try:return Image.open(io.BytesIO(op.open(urllib.request.Request(u,headers={'User-Agent':'Mozilla/5.0'}),timeout=20).read())).convert('RGB').resize((150,210))
    except Exception as e:return Image.new('RGB',(150,210),'red')
items=[(k,v,murl(v)) for k,v in mis if murl(v)]
with cf.ThreadPoolExecutor(16) as ex: ims=list(ex.map(lambda t:get(t[2]),items))
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',11) if os.path.exists('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf') else None
P=48
for s in range(0,len(items),P):
    W=Image.new('RGB',(8*160,6*250),'white');d=ImageDraw.Draw(W)
    for j,(it,im) in enumerate(zip(items[s:s+P],ims[s:s+P])):
        k=it[0];idn=k.replace('ja:','');nm=N.get(idn,{})
        x,y=(j%8)*160,(j//8)*250;W.paste(im,(x,y+36))
        d.text((x,y),idn[:24],fill='black',font=font);d.text((x,y+12),(nm.get('fr') or nm.get('ja') or '')[:22],fill='blue',font=font);d.text((x,y+24),(nm.get('en') or '')[:22],fill='green',font=font)
    W.save(f'mis{s//P}.png')
print(len(items),'sur',(len(items)+P-1)//P,'planches')
