from check import *
keys=[3,5,9,10,11,14,18,20,31,44,47,49,50,52,53,57,59,60]
rows=[]
for i in keys:
 sid=list(warn)[i-1]; k=sid[:6];x,y,w,h=G[k]['box']
 code,ns,mask=read(k)
 p=ns[int(sid[-2:])-1][:,:2].astype(int)
 u,v=np.rint(p.mean(0)).astype(int)
 x0=max(0,u-27);y0=max(0,v-27)
 a=I[y:y+h,x:x+w];b=cv.cvtColor(255-A[y:y+h,x:x+w]*mask,cv.COLOR_GRAY2BGR)
 def crop(im):
  img=cv.copyMakeBorder(im,0,54,0,54,cv.BORDER_CONSTANT,value=(255,255,255))
  return cv.resize(img[y0:y0+54,x0:x0+54],(216,216))
 a,b=crop(a),crop(b)
 for xx in range(0,54):
  for yy in range(0,54):
   if (x0+xx)%5==0 and (y0+yy)%5==0:cv.circle(b,(4*xx+2,4*yy+2),1,(0,160,255),-1)
 cv.polylines(b,[(p-[x0,y0]).astype(np.int32)*4+2],False,(255,100,0),1)
 cv.putText(a,f'{i} {x0},{y0}',(0,210),0,.55,(0,220,255))
 rows.append(np.hstack([a,b]))
cv.imwrite(str(root/'focus.jpg'),np.vstack([np.hstack(rows[i:i+3]) for i in range(0,18,3)]))
