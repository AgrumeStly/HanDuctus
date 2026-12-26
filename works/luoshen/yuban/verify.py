"""Verify a local edition and generate the per-occurrence review ledger."""
from pathlib import Path
import json, hashlib, math,sys
from collections import Counter
import numpy as np
from PIL import Image
base=Path(__file__).resolve().parent
def read(p):return json.loads((base/p).read_text('utf-8-sig'))
def digest(p):return hashlib.sha256((base/p).read_bytes()).hexdigest()
d=read('index.json')
src=read('source.json')
assert digest(src['imageRef'])==src['imageSha256']
A=np.asarray(Image.open(base/d['alpha']).getchannel('A'))
assert A.shape==(d['height'],d['width'])
assert Image.open(base/d['image']).size==A.shape[::-1]
g=d['glyphs']
assert len(g)==250 and sum(i['char']=='□' for i in g)==7
assert [i['id'] for i in g]==[f'L{j:02}G{k+1:02}' for j,n in enumerate([19,21,21,20,19,19,19,19,19,17,19,19,19],1) for k in range(n)]
ledger=['字位\t索引\t提取\t筆路\t筆段數\t離墨取樣率\t需核內容']
duration=0
for a in g:
    x,y,w,h=a['box']
    points=[]
    t=0
    assert len(a['names'])==len(a['paths'])==len({str(p) for p in a['paths']}),a['id']
    for path in a['paths']:
        for (u,v,r),(s,b,q) in zip(path,path[1:]):
            dt=max(1,math.hypot(u-s,v-b))
            t+=dt
            points.extend(np.linspace([u,v],[s,b],math.ceil(dt),endpoint=False))
        t+=h*.12
    duration+=max(.7,t/h*.62)
    patch=A[y:y+h,x:x+w]
    assert bool(patch.any())==bool(points)==(a['char']!='□'),a['id']
    if points:
        u,v=np.array(points).T
        rate=(patch[np.clip(np.rint(v-y).astype(int),0,h-1),np.clip(np.rint(u-x).astype(int),0,w-1)]<45).mean()
        off=f'{rate:.1%}'
    else:off='—'
    ledger.append('\t'.join([a['id'],a['char'],a['status'],a['review'],str(len(a['paths'])),off,a.get('strokeNote') or a.get('note','')]))
(base/'review.tsv').write_text('\n'.join(ledger)+'\n','utf8')
files=['source.json',src['imageRef'],'index.json','plate.jpg','alpha.png','review.tsv','strokes/strokes.tsv']
entry=dict(workId='luoshen',versionId='yuban',title=src['title'],edition='東京大學總合圖書館 A006078 拓本',author=src['author'],directory='luoshen/yuban/',lines=13,positions=250,occurrences=243,gaps=7,segments=sum(len(a['paths']) for a in g),durationMs=round(duration*1000),status='校訂中',files=[dict(path=p,bytes=(base/p).stat().st_size,sha256=digest(p)) for p in files])
catalog=read('../../catalog.json')
# Preserve the unified reader settings and separately verified contour and timing files.
current=next(w for w in catalog['works'] if (w['workId'],w['versionId'])==('luoshen','yuban'))
entry['files'].extend(f for f in current['files'] if f['path'] not in files)
entry={**current,**entry}
if '--catalog' in sys.argv:
    current.update(entry)
    (base/'../../catalog.json').write_text(json.dumps(catalog,ensure_ascii=False,indent=2)+'\n','utf8',newline='\n')
assert entry in read('../../catalog.json')['works']
print(entry['segments'],entry['durationMs'],Counter(a['review'] for a in g))
