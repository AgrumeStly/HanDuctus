"""Merge only by stable id. Keep automatic and reviewed paths distinct."""
import json, math, hashlib
from pathlib import Path
from collections import Counter
from PIL import Image
import numpy as np
here=Path(__file__).resolve().parent
def read(f): return json.loads((here/f).read_text('utf-8-sig'))
def save(f,v): (here/f).write_text(json.dumps(v,ensure_ascii=False,separators=(',',':'))+'\n','utf8')
d=read('boxes.json')
paths=read('routes/candidates.json')
changes={}
for f in sorted((here/'review').glob('*.json')):
    batch=read(f)
    assert not changes.keys() & batch.keys()
    changes.update(batch)
counts=Counter()
alpha=np.asarray(Image.open(here/d['alpha']).getchannel('A'))
assert alpha.shape==(d['height'],d['width'])
ids=set()
used=np.zeros_like(alpha)
for g in d['glyphs']:
    i=g['id']
    assert i not in ids
    ids.add(i)
    counts[g['char']]+=1
    g['repeatIndex']=counts[g['char']]
    x,y,w,h=g['box']
    assert 0<=x<x+w<=d['width'] and 0<=y<y+h<=d['height']
    used[y:y+h,x:x+w]+=1
    g['paths']=paths.get(i,[])
    g['review']='自動推定，待逐筆核對'
    if i in changes: g.update(changes[i])
    if not g['paths']: g['review']='筆路待核'
    for p in g['paths']:
        assert len(p)>=2 and any(a[:2]!=p[0][:2] for a in p),i
        assert all(x-1<=u<=x+w+1 and y-1<=v<=y+h+1 and 0<r<=max(w,h) for u,v,r in p),i
assert changes.keys()<=ids and paths.keys()<=ids
assert not np.any((alpha>0)&(used!=1))
save('index.json',d)
print(len(ids),sum(len(g['paths']) for g in d['glyphs']),Counter(g['review'] for g in d['glyphs']))
print('unrouted',[(g['id'],g['char']) for g in d['glyphs'] if not g['paths']])

