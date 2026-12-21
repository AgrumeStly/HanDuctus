"""Apply three measured opacity corrections without changing stroke membership."""
from pathlib import Path
import hashlib
import json
import cv2 as cv
import numpy as np

from extract import proof

# Left, top, width, height for the enlarged proof, followed by the
# overlap window relative to the proof. x1 and y1 are excluded.
WINDOWS = {
    "L13G03": (2095,262,160,150,(27,19,71,115)),
    "L14G06": (1928,644,160,150,(71,22,133,113)),
    "L26G01": (329,45,160,150,(49,32,145,131)),
}
# Nearby stamp-only reference rectangles, in original coordinates.
CONTROLS = [(2098,385,63,35),(2039,672,46,40),(411,26,86,46),(447,90,39,37)]


def opacity_delta(p):
    b,g,r = cv.split(p.astype(np.int16))
    # Dark, moderately red areas supported by a dark neighbourhood.
    dark = (r<=88)&(g<=52)&(b<=56)
    support = cv.boxFilter(dark.astype("uint8"),-1,(3,3),normalize=False,borderType=cv.BORDER_CONSTANT)
    eligible = dark & (support>=5) & (r-g>=15) & (r-g<=38)
    # Gradual correction at the boundaries of the colour range.
    return np.minimum.reduce([(r-g-14)*4, (39-r+g)*7, (89-r)*4,
                              (53-g)*5, np.full_like(r,55)]).clip(0,55)*eligible


def apply(ink,plate,owners,base,glyphs):
    # Always compute from the unadjusted source alpha, never from a previous pass.
    for x,y,w,h in CONTROLS:
        assert not opacity_delta(plate[y:y+h,x:x+w]).any()
    keys = {g["id"]:k for k,g in glyphs.items()}
    after = base.copy()
    before_rgb = np.full_like(plate,245)
    after_rgb = before_rgb.copy()
    rows, counts = [],{}
    for line in ink["lines"]:
        x,y,w,h = line["box"]
        rgba = np.array(line["rgba"],np.uint8).reshape(h,w,4)
        a = rgba[:,:,3]
        for key,(sx,sy,sw,sh,(x0,y0,x1,y1)) in WINDOWS.items():
            if key[:3]!=line["id"]:
                continue
            region = np.s_[sy+y0:sy+y1,sx+x0:sx+x1]
            old = base[region]
            add = opacity_delta(plate[region])
            select = (owners[region]==keys[key]) & (old>=40)
            new = np.minimum(255,old.astype(int)+add*select)
            after[region] = np.where(select,new,after[region])
            changed = np.count_nonzero(new!=old)
            px,py=np.where((new!=old))
            for dx,dy in zip(px,py):
                tx,ty=sx+x0+dy-x,sy+y0+dx-y
                offset=4*(ty*w+tx)+3
                assert line["rgba"][offset]==old[dx,dy]
                line["rgba"][offset]=int(new[dx,dy])
            assert changed>0
            counts[key] = changed
        for view,alpha in [(before_rgb,a),(after_rgb,after[y:y+h,x:x+w]*(a>0))]:
            dest = view[y:y+h,x:x+w]
            weight = alpha[:,:,None]/255
            dest[:] = np.rint(rgba[:,:,2::-1]*weight+dest*(1-weight))
    assert np.count_nonzero(after!=base)==sum(counts.values())
    assert np.array_equal(after>0,base>0)
    for x,y,w,h,_ in WINDOWS.values():
        sl = np.s_[y:y+h,x:x+w]
        highlight = before_rgb[sl].copy()
        highlight[after[sl]!=base[sl]] = [170,147,0]
        rows.append(np.hstack([plate[sl],before_rgb[sl],after_rgb[sl],highlight]))
    cv.imwrite("local-check.png",cv.resize(np.vstack(rows),None,fx=3,fy=3,interpolation=cv.INTER_NEAREST))
    cv.imwrite("comparison.png",np.vstack([cv.resize(p[:,50:4080],(1500,550),interpolation=cv.INTER_AREA)
                                          for p in (plate,after_rgb)]))
    cv.imwrite("review.png",proof(plate,owners,after))
    cv.imwrite("alpha.png",after)
    print(counts)
    return after



if __name__=="__main__":
    # With multiple visits, never assign the full pixel alpha to each visit.
    from directed import load
    ink=load("ink")
    digest=hashlib.sha256(b''.join(bytes(l["rgba"]) for l in ink["lines"])).hexdigest()
    assert digest==load("timing")["rgba"]
    print("Verified frozen RGBA including stamp corrections")
