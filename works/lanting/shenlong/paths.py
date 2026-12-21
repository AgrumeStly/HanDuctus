"""Infer paths from medial lines of a measured glyph. No font references."""
import cv2 as cv
import numpy as np
from scipy.spatial import cKDTree

# Zhang-Suen neighbourhood, clockwise from north.
bits = np.array([[128,1,2],[64,0,4],[32,16,8]],np.float32)
ring = np.unpackbits(np.arange(256,dtype=np.uint8)[:,None],axis=1,bitorder='little')
valid = (ring.sum(1)>=2) & (ring.sum(1)<=6) & ((ring!=np.roll(ring,1,1)).sum(1)==2)
n,e,s,w = ring[:,::2].T
tables = [valid & ~(n*e*s | e*s*w).astype(bool), valid & ~(n*e*w | n*s*w).astype(bool)]


def skeleton(mask):
    a = np.pad(mask.astype('uint8'),1)
    while True:
        old = a.sum()
        for t in tables:
            a[t[cv.filter2D(a,-1,bits)]] = 0
        if a.sum() == old:
            return a[1:-1,1:-1]


def chains(mask):
    # Suppress redundant diagonal edges around an orthogonal corner.
    nodes = set(zip(*np.where(skeleton(mask).T)))
    adj = {p:set() for p in nodes}
    for x,y in nodes:
        for i,j in [(0,1),(1,0),(1,1),(1,-1)]:
            q = x+i,y+j
            if q in nodes and not (i*j and ((x+i,y) in nodes or (x,y+j) in nodes)):
                adj[x,y].add(q)
                adj[q].add((x,y))
    degree = {p:len(v) for p,v in adj.items()}
    paths = []
    for start in sorted(nodes,key=lambda p:(degree[p]==2,p)):
        while adj[start]:
            path = [start]
            while adj[path[-1]]:
                p = path[-1]
                q = min(adj[p])
                adj[p].remove(q)
                adj[q].remove(p)
                path.append(q)
                if degree[q]!=2:
                    break
            paths.append(np.array(path,dtype=float))
    # Follow the most nearly tangent continuation through a junction.
    while True:
        ends = []
        for i,path in enumerate(paths):
            if len(path)<4:
                continue
            for flip,p in [(False,path),(True,path[::-1])]:
                u = p[min(7,len(p)-1)]-p[0]
                ends.append((i,flip,p[0],u/max(1,np.linalg.norm(u))))
        best = -.54
        pair = None
        for k,(i,f,x,u) in enumerate(ends):
            for j,g,y,v in ends[:k]:
                if i==j or abs(x[0]-y[0])+abs(x[1]-y[1])>7:
                    continue
                cost = u@v+.05*np.linalg.norm(x-y)
                if cost<best:
                    best,pair = cost,(i,f,j,g)
        if pair is None:
            break
        i,f,j,g = pair
        paths[i] = np.vstack([paths[i] if f else paths[i][::-1],paths[j][::-1] if g else paths[j]])
        paths.pop(j)
    paths = [p for p in paths if len(p)>=6]
    # A short isolated dot sometimes thins to one point. Use its major axis.
    _,cc,stats,_ = cv.connectedComponentsWithStats(mask.astype('uint8'))
    used = {cc[int(y),int(x)] for p in paths for x,y in p}
    for j,(_,_,w,h,size) in enumerate(stats[1:],1):
        if j in used or size<18:
            continue
        pts = np.argwhere(cc==j)[:,::-1]
        axis = np.linalg.svd(pts-pts.mean(0),full_matrices=False)[2][0]
        d = pts@axis
        paths.append(pts[[d.argmin(),d.argmax()]])
    for p in paths:
        dx,dy = p[-1]-p[0]
        if (dx if abs(dx)>1.65*abs(dy) else dy)<0:
            p[:] = p[::-1]
    return sorted(paths,key=lambda p:p[0,1]+.49*p[0,0])


def partition(mask, xy, origin, guides=None):
    if guides:
        paths = [np.asarray(p)-origin for p in guides]
    else:
        paths = chains(mask)
    assert paths, origin
    samples, owners, distance = [],[],[]
    for j,p in enumerate(paths):
        p = cv.approxPolyDP(p.astype(np.float32),1.3,False).reshape(-1,2)
        if len(p)<2:
            continue
        d = np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]
        ticks = np.linspace(0,d[-1],int(d[-1]*2)+2)
        coords = np.stack([np.interp(ticks,d,col) for col in p.T],1)
        samples.append(coords)
        owners.extend([j]*len(coords))
        distance.extend(ticks)
        paths[j] = p
    _,idx = cKDTree(np.vstack(samples)).query(xy-origin)
    groups = np.array(owners)[idx]
    progress = np.array(distance)[idx]
    for j,p in enumerate(paths):
        take = groups==j
        if take.any():
            yield p+origin,xy[take],progress[take]
