from pathlib import Path
import gzip,json,numpy as np, hashlib,sys
from PIL import Image
P=Path(__file__).resolve().parent/'package'
try:
  if (Path(__file__).resolve().parent/'alpha.png').is_file(): P=Path(__file__).resolve().parent
except:pass
index=json.loads((P/'index.json').read_text())
vis=json.load(gzip.open(P/'stroke-visits.json.gz','rt'))
atlas=json.loads((P/'glyphs.json').read_text())
alpha=np.array(Image.open(P/'alpha.png')); h,w=alpha.shape[:2]
assert not alpha[:,:,:3].any()
assert (w,h)==(index['width'],index['height'])
full=np.zeros((h,w),np.uint8)
layerdir=P/'strokes';layerdir.mkdir(exist_ok=True)
total=overlap=multi=visits=strokes=empty=0
rows=[]
for g in index['glyphs']:
  k=g['id'];x,y,w,h=g['box']; v=vis['glyphs'][k]; assert v['box']==g['box']
  layer=np.zeros(w*h,np.uint8); count=np.zeros(w*h,np.uint16)
  expected=np.array(Image.open(P/'glyphs'/f'{k}.png'))[:,:,3].ravel() if g['paths'] else layer.copy()
  assert len(g['paths'])==len(v['strokes'])
  for n,s in enumerate(v['strokes']):
    arr=np.asarray(s['events'],dtype=np.int64).reshape(-1,3)
    assert len(arr)>0,(k,n)
    assert np.all((arr[:,0]>=0)&(arr[:,0]<w*h)&(arr[:,1]>=0)&(arr[:,1]<=65535)&(arr[:,2]>0)&(arr[:,2]<=255))
    assert np.array_equal(arr[:,2],expected[arr[:,0]])
    unique=np.unique(arr[:,0])
    sub=np.zeros(w*h,np.uint8);np.maximum.at(sub,arr[:,0],arr[:,2]);np.maximum(layer,sub,out=layer);count[unique]+=1
    out=Image.new('RGBA',(w,h));out.putalpha(Image.fromarray(sub.reshape(h,w)));d=layerdir/k;d.mkdir(exist_ok=True);out.save(d/f'{n+1:02d}.png')
    visits+=len(arr);strokes+=1
  assert np.array_equal(layer,expected),k
  if not g['paths']:empty+=1;assert not expected.any()
  else:assert atlas['glyphs'][k]['d'] and np.any(expected)
  overlap+=int((count>=2).sum());multi+=int((count>=3).sum());total+=int((expected>0).sum())
  full[y:y+h,x:x+w]=np.maximum(full[y:y+h,x:x+w],layer.reshape(h,w))
  rows.append((k,g['char'],len(v['strokes']),int((count>=2).sum()),int((count>=3).sum())))
assert np.array_equal(full,alpha[:,:,3]),'full union mismatch'
assert (empty,len(rows))==(7,250)
result={'glyphs':len(rows),'visible':len(rows)-empty,'missing':empty,'strokes':strokes,'overlapPixels':overlap,'threeOrMorePixels':multi,'totalVisits':visits,'inkPixels':total,'fullUnionExact':True,'allRGBBlack':True}
(P/'validation.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
(P/'visits.tsv').write_text('id\tchar\tstrokeCount\toverlapPixels\tthreeOrMorePixels\n'+'\n'.join('\t'.join(map(str,r)) for r in rows)+'\n')
print(result)
