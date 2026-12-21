from check import *
panels=[]
for i in (4,5,11,14,23,29,33,37,44,47,48,52,53,54,55):
 sid=list(warn)[i-1];k=sid[:6];x,y,w,h=G[k]['box']
 code,ns,m=read(k)
 a=cv.resize(I[y:y+h,x:x+w],(200,200))
 b=cv.resize(cv.cvtColor(255-A[y:y+h,x:x+w]*m,cv.COLOR_GRAY2BGR),(200,200))
 for q,n in enumerate(ns,1):
  p=np.rint((n[:,:2]+.5)*[200/w,200/h]).astype(np.int32)
  cv.polylines(b,[p],False,(0,0,255) if q==int(sid[-2:]) else (180,140,0),1)
 cv.putText(a,str(i),(1,16),0,.5,(255,190,0))
 panels.append(np.hstack([a,b]))
cv.imwrite(str(root/'context.jpg'),np.vstack([np.hstack(panels[j:j+3]) for j in range(0,len(panels),3)]))
