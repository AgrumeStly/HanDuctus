from common import *
from scipy.spatial import cKDTree
mask=np.zeros_like(im);data={}
def points(s):
 return np.array([[int(s[i:i+2]),int(s[i+2:i+4])] for i in range(0,len(s),4)])
for f in sorted(base.glob('line*.txt')):
 for row in f.read_text('utf-8-sig').splitlines():
  if not row:continue
  key,note,s,*cuts=row.split()
  g=gs[int(key)];k=g['id'];x,y,w,h=g['box'];sc=np.array([w,h])/100
  lines=[(np.array(p)[:,:2]-[x,y])/sc for p in g['paths']] if s=='=' else [points(p) for p in s.split(',')]
  a=tile(im,x,y,w,h);m=np.clip((a.astype(float)-110)*3.4,0,255).astype('uint8')
  # Authorial corridors restrict salvage to white rubbings near traced strokes.
  band=np.zeros_like(m)
  for p in lines:cv.polylines(band,[(p*sc).round().astype('int32')],False,255,16)
  m[band==0]=0
  for c in cuts:cv.fillPoly(m,[(points(c)*sc).round().astype('int32')],0)
  _,labs,stats,_=cv.connectedComponentsWithStats((m>0).astype('uint8'))
  for j,stat in enumerate(stats[1:],1):
   if stat[-1]<18:m[labs==j]=0
  mask[y:y+h,x:x+w]=m
  dist=cv.distanceTransform(np.pad((m>15).astype('uint8'),1),cv.DIST_L2,5)[1:-1,1:-1]
  idx=np.argwhere(dist>0)[:,::-1];tree=cKDTree(idx)
  paths=[]
  for p in lines:
   p=p*sc
   u=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]
   samples=np.linspace(0,u[-1],max(3,int(u[-1]/2)))
   q=np.stack([np.interp(samples,u,b) for b in p.T],1)
   # local ridge adjustment only; stroke sequence & geometry authored above
   d,i=tree.query(q,k=32)
   r=dist[idx[i,1],idx[i,0]]
   weights=np.exp(-d*d/8)*r**1.7
   z=(idx[i]*weights[:,:,None]).sum(1)/weights.sum(1)[:,None]
   z=np.clip(z,q-3,q+3)
   z=np.clip(z,0,[w-1,h-1])
   rad=dist[tuple(z.round().astype(int).T[::-1])]
   paths.append(np.c_[z+[x,y],np.maximum(.9,rad)].round(2).tolist())
  data[k]=dict(paths=paths,note=note.strip('?'),uncertain=note.endswith('?'))
Image.fromarray(mask).save(base/'mask.png')
(base/'data.json').write_text(json.dumps(data,ensure_ascii=False),encoding='utf8')
view(mask,data,'post')
print(len(data))
