import cv2 as c,numpy as np,json
a=c.imread('../../alpha.png',-1)[:,:,3]
d=json.load(open('data.json',encoding='utf8'))
q=[]
for g in json.load(open('../../index.json',encoding='utf8'))['glyphs']:
 i=g['id']
 if i not in d:continue
 x,y,w,h=g['box']
 if i in ['L10G03','L10G10','L11G05','L11G18','L13G11','L13G19']:q.append(c.resize(a[y:y+h,x:x+w],(200,200)))
 for j,(n,p) in enumerate(zip(d[i]['names'],d[i]['paths'])):
  dx,dy=np.subtract(p[-1][:2],p[0][:2])
  if {'橫':dx<=abs(dy),'豎':dy<=abs(dx),'撇':dx>1 or dy<0,'捺':dx<0 or dy< -2,'提':dx<=0 or dy>=0}.get(n) or np.hypot(dx,dy)<3:print(i,j+1,n,round(dx),round(dy))
c.imwrite('details.png',np.vstack([np.hstack(q[:3]),np.hstack(q[3:])]))
import math
for i,e in d.items():
 for j,p in enumerate(e['paths']):
  q=np.array(p)[:,:2]
  arc=np.r_[0,np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))]
  steps=np.linspace(0,arc[-1],max(4,math.ceil(arc[-1])+1))
  u,v=np.rint([np.interp(steps,arc,t) for t in q.T]).astype(int)
  rate=(a[v,u]>35).mean()
  if rate<.4:print('off',i,j+1,rate)
