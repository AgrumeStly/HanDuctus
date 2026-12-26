"""Local sub-stroke registration, preserving the editor's order and travel direction."""
import cv2 as cv
import numpy as np
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter1d

def align(a,g):
    x,y,w,h=g['box']
    mask=(a>30).astype(np.uint8)
    dist=cv.distanceTransform(np.pad(mask,1),cv.DIST_L2,5)[1:-1,1:-1]
    ink=np.argwhere(mask)[:,::-1]
    tree=cKDTree(ink)
    result=[]
    lines=[]
    for p in g['paths']:
        xy=np.array(p,float)[:,:2]-[x,y]
        arc=np.r_[0,np.cumsum(np.linalg.norm(np.diff(xy,axis=0),axis=1))]
        ts=np.linspace(0,arc[-1],max(3,round(arc[-1]/1.7)+1))
        lines.append(np.stack([np.interp(ts,arc,v) for v in xy.T],1))
    ends=np.cumsum(list(map(len,lines)))[:-1]
    start=np.concatenate(lines)
    q=start.copy()
    for sigma in [3.4,2.4,1.7,1.2]:
        d,idx=tree.query(q,k=min(60,len(ink)))
        candidates=ink[idx]
        # A soft nearest ridge. Limit drift across neighbouring passes.
        radii=dist[candidates[:,:,1],candidates[:,:,0]]
        weights=np.exp(-(d*d-d[:,0:1]**2)/(2*sigma**2))*(.5+radii)**1.8
        target=(weights[:,:,None]*candidates).sum(1)/weights.sum(1)[:,None]
        shift=target-start
        shift=np.concatenate([gaussian_filter1d(s,.8,axis=0,mode='nearest') for s in np.split(shift,ends)])
        norm=np.linalg.norm(shift,axis=1,keepdims=True)
        q=start+shift*np.minimum(1,7/(norm+.0001))
    q=np.clip(q,0,[w-1,h-1])
    r=dist[tuple(q.round().astype(int).T[::-1])]
    for orig,points in zip(lines,np.split(np.c_[q+[x,y],np.clip(r,1,6)],ends)):
        # Direction must survive local registration, including tiny dot strokes.
        vector=orig[-1]-orig[0]
        if (points[-1,:2]-points[0,:2])@vector<=0 and np.linalg.norm(vector)>1:
            points[:,:2]=.5*points[:,:2]+.5*(orig+[x,y])
        result.append(points.round(2).tolist())
    return result

def adjust(d,alpha):
    for g in d['glyphs']:
        if 'uncertain' not in g:continue
        x,y,w,h=g['box']
        tile=alpha[y:y+h,x:x+w]
        from recover import apply
        apply(g,tile)
        if g['id']=='L08G14' and len(g['paths'])==9:
            g['paths']=g['paths'][:8]
            g['note']='首飛上橫鉤、中撇豎、下斜鉤各自分時，右側疑似刪記僅於原拓對照。'
        from precision import directed
        directed(g)
        g['paths']=align(tile,g)




