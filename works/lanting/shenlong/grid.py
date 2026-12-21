import json,sys
import cv2 as cv
import numpy as np
ls=json.load(open('index.json',encoding='utf8'))['lines']
im=cv.imread('LantingXu.jpg')
panels=[]
for n in map(int,sys.argv[1:]):
 line=ls[n-1]
 for g in line['occurrences']:
  x,y,w,h=g['box']
  t=cv.resize(im[y:y+h,x:x+w],(201,201))
  for i in range(0,201,20):
   t[i,:]=.65*t[i,:]+[90,72,5]
   t[:,i]=.65*t[:,i]+[90,72,5]
   for xx,yy in [(i,12),(0,max(i,10))]:
    cv.putText(t,'0123456789abcdefghijk'[i//10],(xx,yy),0,.37,(0,255,240),1)
  panels.append(cv.copyMakeBorder(t,0,2,0,2,0))
while len(panels)%6:panels.append(np.zeros_like(panels[0]))
cv.imwrite('grid.png',np.vstack([np.hstack(panels[i:i+6]) for i in range(0,len(panels),6)]))
