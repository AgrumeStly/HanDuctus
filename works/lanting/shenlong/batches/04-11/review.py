from check import *
D=d.load('index')
S={s['id']:s for p in D['strokes'] for s in p['segments']}
tiles=d.load('ink')['lines'][3:11]
out=[]
stats=[]
for n,tile in enumerate(tiles,4):
 X,Y,W,H=tile['box']
 page=np.full((14*55,55*23,3),255,np.uint8)
 for j,line in enumerate((root/f'hand{n}.txt').read_text().splitlines()):
  c,*paths=line.split()
  key='L'+c[:2]+'G'+c[2:]
  assert keys[len(out)]==key
  g=G[key]
  x,y,w,h=g['box']
  ids=np.unique([v for m in tile['segments'] if m['id'].startswith(key+'S') and len(S[m['id']]['owners'])==1 for v in m['samples'][::4]])
  xy=np.stack([ids%W+X-x,ids//W+Y-y],axis=1)
  layer=np.zeros((h,w),np.uint8)
  alpha=A[box(key)][tuple(xy.T[::-1])].astype(int)
  layer[tuple(xy.T[::-1])]=alpha
  if c=='0403':write('shan.jpg',cv.resize(255-layer,(301,301)))
  field=cv.distanceTransform(np.pad((layer>90).astype('uint8'),1),cv.DIST_L2,5)[1:-1,1:-1]
  geom=[]; rows=[]
  scale=np.array([w-1,h-1])/50
  for q,p in enumerate(paths):
   assert len(p)%4==0 and len(p)>=8
   guides=np.array([int(p[t:t+2]) for t in range(0,len(p),2)]).reshape(-1,2)
   knots=[]; words=[]
   for a,b in guides:
    i,jj=np.rint([a,b]*scale).astype(int)
    yy,xx=np.mgrid[max(jj-5,0):min(jj+6,h),max(0,i-5):min(w,i+6)]
    cost=(xx-i)**2+(yy-jj)**2
    z=np.argmax(field[yy,xx].clip(0,5)+4*(layer[yy,xx]>0)-.29*cost)
    u,v=int(xx.flat[z]),int(yy.flat[z])
    if knots and knots[-1][:2]==[u,v]:continue
    r=round(max(1.65,min(9,field[v,u]*1.08))*50/min(w,h),2)
    knots.append([u,v,r*min(w,h)/50])
    words.append(f'{u/scale[0]:.2f},{v/scale[1]:.2f},{r:.2f}')
   assert len(knots)>=2,(c,q+1,p)
   rows.append(' '.join(words))
   decoded=[list(map(float,s.split(','))) for s in words]
   real=[[round(i*(w-1)/50),round(l*(h-1)/50),r*min(w,h)/50] for i,l,r in decoded]
   assert np.allclose(real,knots)
   geo=d.calibrated(real,[0,0,w,h])
   geom.append(geo)
  out.append(c+' '+' / '.join(rows))
  chunks=d.events(geom,xy,alpha)
  ss=[s for k,s in S.items() if k.startswith(key+'S') and len(s['owners'])==1]
  duration=ss[-1]['points'][-1][2]-ss[0]['points'][0][2]
  gap=min(29,duration//(6*len(geom)))
  effort=np.array([t[1][-1]+12+2*len(t[1]) for t in geom])
  bounds=np.rint(np.r_[0,effort.cumsum()]/effort.sum()*(duration-gap*(len(geom)-1))).astype(int)
  pic=np.full((h,w,3),250,np.uint8)
  def put(idx,b):
   page[j*55:j*55+54,idx*55:idx*55+54]=cv.resize(b,(54,54),interpolation=cv.INTER_AREA)
  put(0,I[box(key)])
  off=[]
  for q,geo in enumerate(geom):
   inds=np.rint(geo[3]).astype(int)
   dist=geo[1]
   assert np.all(np.diff(dist)>0)
   offsets=dist+2*np.arange(len(dist))
   ticks=np.rint(offsets/offsets[-1]*(bounds[q+1]-bounds[q]))
   assert np.all(np.diff(ticks)>0),(c,q)
   absent=layer[tuple(inds.T[::-1])]==0
   off.extend(absent)
   for group in np.split(np.where(absent)[0],np.where(np.diff(np.where(absent)[0])>1)[0]+1):
    if len(group)>6:print('blank',c,q+1,len(group),np.rint(inds[group[[0,-1]]]/scale).astype(int).tolist())
   passes=[]
   for l,u,a in chunks:
    if l!=q:continue
    mask=a>0
    times=np.rint(np.interp(u[mask],dist,ticks)).astype(int)
    passes.extend(zip(np.flatnonzero(mask),times))
   assert passes
   pairs=sorted(passes)
   for (p,s),(p2,t) in zip(pairs,pairs[1:]):
    if p==p2:assert t>s,(c,q,p,t,s)
   sel=sum(a for l,u,a in chunks if l==q)>0
   if sel.sum()<30:print('small',c,q+1,sel.sum())
   pic[tuple(xy[sel].T[::-1])]=(190,92,0)
   f=pic.copy()
   cv.circle(f,geo[0][-1],3,(0,0,255),-1)
   put(q+1,f)
   pic[tuple(xy[sel].T[::-1])]=(60,60,60)
  stats.append((c,len(rows),np.mean(off),int((sum(a>0 for _,_,a in chunks)>1).sum())))
 write(f'b{n}.jpg',page[:(j+1)*55])
assert len(out)==len(keys)
assert len(set(keys))==len(keys)
(root/'stats.tsv').write_text('code\tpaths\toffInk\tmulti\n'+''.join(f'{c}\t{q}\t{r:.4f}\t{m}\n' for c,q,r,m in stats))
for n in range(4,12):
 sub=[t for t in stats if int(t[0][:2])==n]
 print(n,len(sub),sum(t[1] for t in sub),max(sub,key=lambda t:t[2])[:3])
(root/'details.txt').write_text('\n'.join(out)+'\n',encoding='utf8')
print(len(out),sum(len(l.split(' / ')) for l in out))
