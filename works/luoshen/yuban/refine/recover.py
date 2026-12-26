"""Reclaim actual rubbing pixels clipped by narrow guide bands. All local overrides
are percentages of the original unexpanded cell, independent of web resolution."""
import numpy as np
import cv2 as cv
from edge_restore import plate
# Explicit exclusions for attached scars and neighbouring strokes.
exclude={
107:[(76,0,100,26)],108:[(49,89,100,100)],111:[(0,87,50,100)],112:[(95,70,100,100)],113:[(62,0,75,10)],
115:[(54,0,100,17)],117:[(0,0,24,45)],118:[(0,0,30,39)],
206:[(0,91,62,100)],207:[(0,29,39,65),(73,27,100,70),(79,88,100,100)],211:[(76,0,100,48),(88,77,100,100)],
214:[(0,0,22,42)],216:[(0,92,100,100)],219:[(59,0,100,39)],221:[(0,79,100,100)]
}
# Some broken forms have an independently visible component outside the band.
include={
108:[(41,18,49,87)],112:[(67,65,100,88)],116:[(32,27,65,96)],117:[(62,24,98,54)],
211:[(39,48,85,75)],215:[(24,21,59,39)],220:[(31,40,55,81)]
}
def apply(g,a):
    x,y,w,h=g['box']; n=int(g['id'][1:3])*100+int(g['id'][4:])
    ref=np.clip((plate[y:y+h,x:x+w].astype(float)-110)*3.4,0,255).astype('uint8')
    def rect(p):
        l,t,r,b=p
        width=153 if n<200 else w
        return np.s_[round(t*h/100):round(b*h/100),round(l*width/100):round(r*width/100)]
    # Restore connected pen tips. Reject large outgrowths, which are typically
    # white chips joined to a character. Never paint on dark stone.
    N,labs,stats,_=cv.connectedComponentsWithStats((ref>22).astype('uint8'))
    count=np.bincount(labs[a>22],minlength=N)
    for j in range(1,N):
        size=stats[j,-1]
        if count[j]<8 or size==count[j]:continue
        if count[j]>=size*.60 or (size<240 and count[j]>=size*.28):
            a[labs==j]=ref[labs==j]
    for p in include.get(n,[]):
        box=rect(p)
        a[box]=ref[box]
    for p in exclude.get(n,[]):a[rect(p)]=0
    from precision import correct
    correct(a,g)
    from retouch import erase,retain
    for p in retain.get(n,[]):
        box=rect(p)
        a[box]=ref[box]
    for p in erase.get(n,[]):a[rect(p)]=0
    # Suppress isolated scanner specks without eroding the contours.
    N,labs,stats,_=cv.connectedComponentsWithStats((a>20).astype('uint8'))
    a[(stats[labs,-1]<15)|(a<=20)]=0



