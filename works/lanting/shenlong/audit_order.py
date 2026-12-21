"""Check rendered paths and optional pre-merge baseline, run in the plate directory."""
from pathlib import Path
import json, sys
import numpy as np
from directed import calibrated

def read(root, name):
    return json.loads((root/(name+'.json')).read_text(encoding='utf8'))

def entries(index):
    return {g['id']:g for line in index['lines'] for g in line['occurrences']}

def segments(index):
    return {s['id']:s for stroke in index['strokes'] for s in stroke['segments']}

root=Path('.')
index=read(root,'index')
ink=read(root,'ink')
glyphs=entries(index)
steps=segments(index)
assert len(index['lines'])==28 and len(glyphs)==325
assert [k for k,g in glyphs.items() if g['orderReview']!='source-anchored']==['L25G07']
if len(sys.argv)>1:
    old=Path(sys.argv[1])
    prior=read(old,'index')
    fixed={k for k,g in entries(prior).items() if g['orderReview']!='plate-guided'}
    assert len(fixed)==42
    def keep(items):
        return [v for v in items if v['id'][:6] in fixed]
    assert keep(segments(prior).values())==keep(steps.values())
    for a,b in zip(read(old,'ink')['lines'],ink['lines']):
        assert a['rgba']==b['rgba'] and keep(a['segments'])==keep(b['segments'])
    print('unchanged: 41 + cancellation, all RGBA')
rows=[]
for tile in ink['lines']:
    x,y,w,h=tile['box']
    own=np.zeros(w*h,int)
    last=np.zeros(w*h,int)
    for mask in tile['segments']:
        s=steps[mask['id']]
        pix,a,b,_=np.array(mask['samples']).reshape(-1,4).T
        assert np.all(last[pix]<=a)
        np.maximum.at(last,pix,b)
        if len(s['owners'])==1:
            own[pix]=int(s['owners'][0][-2:])
    for mask in tile['segments']:
        s=steps[mask['id']]
        key=s['owners'][0]
        if len(s['owners'])>1 or key=='L25G07':continue
        points=np.array(s['points'])
        assert (np.linalg.norm(np.diff(points[:,:2],axis=0),axis=1)>0).all(),s['id']
        pts=calibrated(np.column_stack([points[:,:2],np.ones(len(points))]),(x,y))[3]
        u,v=np.rint(pts).astype(int).T
        off=(own[v*w+u]!=int(key[-2:])).mean()
        rows.append([s['id'],glyphs[key]['text'],points[0,2],points[-1,2],round(off,5),len(mask['samples'])//4])
Path('order/paths.tsv').write_text('筆段\t字\t起\t止\t離墨率\t增量數\n'+''.join('\t'.join(map(str,row))+'\n' for row in rows),encoding='utf8')
print(len(rows), 'over 8%',sum(r[4]>.08 for r in rows))
for r in rows:
    if r[4]>.12:print(*r)
