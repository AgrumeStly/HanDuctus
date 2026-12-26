from ref import *
import numpy as np
from scipy.spatial import cKDTree
import cv2
alpha=np.array(a)
out={}
for n in range(6,10):
 f=Path(str(n)+'.txt')
 if not f.exists():continue
 for j,line in enumerate(f.read_text('utf-8-sig').strip().splitlines()):
  k=n*100+j+1;g=gs[k];x,y,w,h=g['box']
  names,note,*ed=line.split()
  p=g['paths'].copy()
  m=alpha[y:y+h,x:x+w]
  idx=np.argwhere(m>35)[:,::-1]
  tree=cKDTree(idx)
  dt=cv2.distanceTransform(np.pad((m>0).astype('uint8'),1),cv2.DIST_L2,5)[1:-1,1:-1]
  for e in ed:
   i,v=e.split(':');i=int(i)-1
   if v=='-':p.pop(i);continue
   if v=='r':p[i]=p[i][::-1];continue
   if v.startswith('s'):
    b=int(v[1:])-1;p[i],p[b]=p[b],p[i];continue
   assert len(v)%4==0,(k,e)
   z=np.array([[int(v[t:t+2]),int(v[t+2:t+4])] for t in range(0,len(v),4)])*[w/100,h/100]
   u=np.r_[0,np.cumsum(np.linalg.norm(np.diff(z,axis=0),axis=1))]
   q=np.stack([np.interp(np.linspace(0,u[-1],max(4,int(u[-1]/1.7))),u,b) for b in z.T],1)
   d,b=tree.query(q,k=12)
   weights=np.exp(-np.minimum(d,25)**2/10)*dt[idx[b,1],idx[b,0]]
   z=np.sum(idx[b]*weights[:,:,None],1)/weights.sum(1)[:,None]
   rad=dt[tuple(z.round().astype(int).T[::-1])]
   p[i:i+1]=[np.c_[z+[x,y],np.maximum(1,rad)].round(2).tolist()]
  names=names.split('、')
  if len(names)!=len(p):print('count',k,len(names),len(p));continue
  assert all(len(l)>1 and all(x<=u<x+w and y<=v<y+h and r>0 for u,v,r in l) for l in p)
  out[g['id']]=dict(names=names,paths=p,note=note)
 print(n,len(out))
 Path('data.json').write_text(json.dumps(out,ensure_ascii=False),encoding='utf8')
