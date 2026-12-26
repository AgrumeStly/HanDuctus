from ref import *
import numpy as np
ink=np.array(a)
d=json.load(open('data.json',encoding='utf8'))
for k,g in d.items():
 for i,(label,p) in enumerate(zip(g['names'],g['paths'])):
  X,Y,_=p[0];U,V,_=p[-1];dx,dy=U-X,V-Y
  q=np.array(p)[:,:2];arc=np.r_[0,np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))];steps=np.linspace(0,arc[-1],max(4,int(np.ceil(arc[-1]))+1));u,v=np.rint([np.interp(steps,arc,t) for t in q.T]).astype(int)
  rate=(ink[v,u]>35).mean()
  if ((label=='橫' and (dx<=0 or abs(dy)>abs(dx))) or (label=='豎' and (dy<=0 or abs(dx)>abs(dy))) or (label=='撇' and (dx>1 or dy<0)) or (label=='捺' and (dx<0 or dy< -2)) or (label=='提' and (dx<=0 or dy>=0)) or rate<.4 or max(np.ptp(u),np.ptp(v))<3):
   print(k,i+1,round(dx),round(dy),round(rate,2))


