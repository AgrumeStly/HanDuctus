"""Read the saved batch exactly as directed.py would. Does not rebuild the roll."""
from check import *
from collections import Counter
records=(root/'details.txt').read_text().splitlines()
assert len(records)==len(keys)==len(set(keys))
assert not set(r[:4] for r in records)&set(r[:4] for r in Path("details.txt").read_text().splitlines())
focus={'0410':(1,2),'0512':(1,4),'0603':(2,6),'0709':(3,5),'0804':(3,4),'0905':(1,2),'1009':(1,2),'1106':(2,3)}
tiles=d.load('ink')['lines'][3:11]
steps={s['id']:s for p in d.load('index')['strokes'] for s in p['segments']}
totals=Counter()
panels=[]
for key,row in zip(keys,records):
 c,paths=row.split(' ',1)
 assert key=='L'+c[:2]+'G'+c[2:]
 x,y,w,h=G[key]['box']
 tile=tiles[int(c[:2])-4]
 X,Y,W,H=tile['box']
 pix=np.unique([v for s in tile['segments'] if s['id'].startswith(key+'S') and len(steps[s['id']]['owners'])==1 for v in s['samples'][::4]])
 xy=np.stack([pix%W+X-x,pix//W+Y-y],axis=1)
 alpha=A[box(key)][tuple(xy.T[::-1])].astype(int)
 layer=np.zeros((h,w),int)
 layer[tuple(xy.T[::-1])]=alpha
 curves=[]
 for path in paths.split(' / '):
  nodes=[]
  for point in path.split():
   a,b,r=map(float,point.split(','))
   assert 0<=a<=50 and 0<=b<=50 and 0<r<=50
   nodes.append([round(a*(w-1)/50),round(b*(h-1)/50),r*min(w,h)/50])
  assert len(nodes)>1
  curve=d.calibrated(nodes,[0,0,w,h])
  assert np.min(np.diff(curve[1]))>0
  curves.append(curve)
 samples=np.rint(np.vstack([s[3] for s in curves])).astype(int)
 off=np.mean(layer[tuple(samples.T[::-1])]==0)
 assert off<=.08
 parts=d.events(curves,xy,alpha)
 assert np.array_equal(sum(a for _,_,a in parts),alpha)
 assert all(sum(np.count_nonzero(a) for i,u,a in parts if i==j)>=30 for j in range(len(curves)))
 totals.update(paths=len(curves),knots=sum(len(g[0]) for g in curves),multi=int((sum(a>0 for _,_,a in parts)>1).sum()))
 if c not in focus:continue
 i1,i2=focus[c]
 visits=[]
 for j in [i1-1,i2-1]:
  visits.append(sum(a for i,u,a in parts if i==j))
 p=(np.minimum(*visits)).argmax()
 assert min(v[p] for v in visits)>0,c
 frame=[cv.resize(I[box(key)],(128,128))]
 for j in [i1-1,i2-1]:
  t=next(u[p] for i,u,a in parts if i==j and a[p])
  for s in (t-7,t,t+8):
   visible=sum(a*((i<j)|((i==j)&(u<=s))) for i,u,a in parts)
   b=np.full((h,w),255,np.uint8)
   b[tuple(xy.T[::-1])]=255-visible
   frame.append(cv.cvtColor(cv.resize(b,(128,128)),cv.COLOR_GRAY2BGR))
 print(c,i1,i2,xy[p]+[x,y],[int(v[p]) for v in visits])
 panels.append(np.hstack(frame))
write('cross.jpg',np.vstack(panels))
print(len(records),totals)
