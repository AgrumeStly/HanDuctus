import cv2 as c,numpy as np,json
a=c.imread('../../alpha.png',-1)[:,:,3]
d=json.load(open('data.json',encoding='utf8'))
q=[]
for g in json.load(open('../../index.json',encoding='utf8'))['glyphs']:
 i=g['id']
 if i not in d:continue
 x,y,w,h=g['box']
 if i in ['L12G02','L12G08','L12G12','L13G02','L13G03','L13G06']:q.append(c.resize(a[y:y+h,x:x+w],(200,200)))
 for j,(n,p) in enumerate(zip(d[i]['names'],d[i]['paths'])):
  dx,dy=np.subtract(p[-1][:2],p[0][:2])
  if {'橫':dx<=abs(dy),'豎':dy<=abs(dx),'撇':dx>1 or dy<0,'捺':dx<0 or dy< -2,'提':dx<=0 or dy>=0}.get(n) or np.hypot(dx,dy)<3:print(i,j+1,n,round(dx),round(dy))
c.imwrite('details.png',np.vstack([np.hstack(q[:3]),np.hstack(q[3:])]))

