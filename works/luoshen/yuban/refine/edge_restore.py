"""Retain only documented right-hand continuations in the margin of column 1."""
from pathlib import Path
import numpy as np
from PIL import Image
import cv2 as cv
plate=np.array(Image.open(Path(__file__).resolve().parents[1]/'plate.jpg').convert('L'))
# Local polygons, pixel coordinates on edge-grid.png. The former right boundary
# was 153 px. Each line lists a terminal, the visible tip and the cutout.
edges={
 4:[((150,106),(157,109),[(153,100),(159,102),(159,112),(153,112)])],
 5:[((149,108),(157,106),[(153,94),(159,96),(161,112),(153,114)])],
 10:[((149,116),(158,119),[(153,111),(161,116),(161,123),(153,123)])],
 12:[((149,106),(160,104),[(153,100),(164,98),(164,105),(153,111)])],
 13:[((149,71),(163,72),[(153,67),(167,68),(167,75),(153,76)])],
 15:[((149,54),(171,53),[(153,48),(175,48),(175,57),(153,60)]),
     ((149,39),(157,38),[(153,31),(160,32),(160,42),(153,43)])],
 17:[((148,63),(156,62),[(153,56),(158,56),(158,68),(153,69)]),
     ((148,100),(180,109),[(153,93),(183,104),(183,112),(153,111)])],
 18:[((149,77),(156,77),[(153,70),(158,71),(158,82),(153,86)])],
 19:[((149,25),(157,32),[(153,19),(163,22),(163,33),(153,41)]),
     ((150,49),(159,52),[(153,46),(166,46),(166,91),(153,96)]),
     ((149,99),(169,107),[(153,94),(171,102),(172,112),(153,109)])]
}
def restore(g,alpha):
    if g['id'][:3]!='L01':return
    group=edges.get(int(g['id'][-2:]))
    if not group:return
    x,y,w,h=g['box']
    mask=alpha[y:y+h,x:x+192]
    old=mask.copy()
    patch=np.clip((plate[y:y+h,x:x+192].astype(float)-110)*3.4,0,255).astype('uint8')
    for (u,v),(s,t),poly in group:
        gate=np.zeros_like(mask)
        cv.fillPoly(gate,[np.array(poly)],1)
        gate[:,:w]=0
        if not (patch*gate).any():continue
        np.maximum(mask,patch*gate,out=mask)
        if g['id']=='L01G19' and v==49:continue
        endpoints=[((p[q][0]-x-u)**2+(p[q][1]-y-v)**2,p,q) for p in g['paths'] for q in (0,-1)]
        dist,p,q=min(endpoints,key=lambda a:a[0])
        if dist<16**2:
            tip=[x+s,y+t,2]
            if q==0:p.insert(0,tip)
            else:p.append(tip)
    if np.any(mask!=old):
        g['box'][2]=192
        g['note']+='；右界依拓片擴取，僅留可辨筆端。'

