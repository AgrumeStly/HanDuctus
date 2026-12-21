"""Read actual engine crops from verify.mjs. No change to release data."""
import sys,json
import cv2 as cv
import numpy as np
from directed import calibrated,events
# Synthetic three visits with one pen-down and a one-unit pale sample.
p=calibrated([[0,0,3],[30,0,3],[0,0,3],[30,0,3]],(0,0))
visits=events([p],np.array([[12,0],[12,1]]),np.array([240,1]))
assert len(visits)==3 and all(v[2][0]>0 for v in visits)
assert np.all(np.diff([v[1][0] for v in visits])>20)
assert sum(v[2][1] for v in visits)==1
im=cv.imread('LantingXu.jpg')
for name,rows in json.load(sys.stdin).items():
    panels=[]
    for row in rows:
        x,y,w,h=row['box']
        cells=[]
        for title,p in [('source',im[y:y+h,x:x+w])]+[(str(t)+' ms',np.frombuffer(bytes.fromhex(data),np.uint8).reshape(h,w,4)) for t,data in row['frames']]:
            if p.shape[2]==4:
                a=p[:,:,3:]/255
                p=np.rint(p[:,:,2::-1]*a+248*(1-a)).astype(np.uint8)
            scale=170/max(w,h)
            p=cv.resize(p,None,fx=scale,fy=scale,interpolation=cv.INTER_CUBIC)
            cell=np.full((197,174,3),248,np.uint8)
            l=(174-p.shape[1])//2
            cell[22:22+len(p),l:l+p.shape[1]]=p
            cv.putText(cell,title,(7,16),0,.49,(80,60,20))
            cells.append(cell)
        panels.append(np.hstack(cells))
    maxw=max(p.shape[1] for p in panels)
    cv.imwrite('order/'+name+'.png',np.vstack([cv.copyMakeBorder(p,0,1,0,maxw-p.shape[1],0,value=(233,233,233)) for p in panels]))

