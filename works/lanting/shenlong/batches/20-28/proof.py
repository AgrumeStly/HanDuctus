from pathlib import Path
import sys,cv2 as cv,numpy as np,json
out=Path(__file__).resolve().parent
base=out.parents[1]
sys.path.insert(0,str(base))
from directed import calibrated,events
txt=lambda p:p.read_text(encoding='utf8')
source=cv.imread(str(base/'LantingXu.jpg'))
alpha=cv.imread(str(base/'alpha.png'),0)
rows=[r.split('\t') for r in txt(base/'order/records.tsv').splitlines()[1:] if 20<=int(r[1:3])<=28 and r[:6] not in ('L22G01','L24G05','L24G07','L25G07')]
boxes={g['id']:g['box'] for l in json.loads(txt(base/'index.json'))['lines'] for g in l['occurrences']}
codes=[r[0][1:3]+r[0][-2:] for r in rows]
raw=txt(out/'details.txt').splitlines()
assert codes==[r[:4] for r in raw] and len(set(codes))==96
thumbs=[];stats=[];pages=[];reports=[]
index=json.loads(txt(base/'index.json'))
owners={s['id']:len(s['owners']) for p in index['strokes'] for s in p['segments']}
times=json.loads(txt(base/'timing.json'))['times']
layers={}
for tile in json.loads(txt(base/'ink.json'))['lines'][19:28]:
 lx,ly,tw,th=tile['box']
 for m in tile['segments']:
  if owners[m['id']]!=1:continue
  key=m['id'].split('S')[0]
  if key not in boxes:continue
  x,y,w,h=boxes[key]
  ids=np.array(m['samples'][::4])
  layer=layers.setdefault(key,np.zeros((h,w),np.uint8))
  np.add.at(layer,(ly+ids//tw-y,lx+ids%tw-x),m['samples'][3::4])
for row,rec in zip(raw,rows):
 code=row[:4];box=boxes[rec[0]];x,y,w,h=box
 a=layers[rec[0]]
 assert (a<=alpha[y:y+h,x:x+w]).all()
 t=cv.resize(source[y:y+h,x:x+w],(135,135))
 if code=='2710':cv.imwrite(str(out/'2710.png'),np.hstack([cv.resize(source[y:y+h,x:x+w],(300,300)),cv.resize(cv.cvtColor(255-a,cv.COLOR_GRAY2BGR),(300,300))]))
 scale=np.array([w-1,h-1])/50
 paths=[];bad=[];n=0
 original=row[5:].split(' / ')
 for i,p in enumerate(original):
  vals=np.array([list(map(float,k.split(','))) for k in p.split()])
  assert vals.ndim==2 and vals.shape[1]==3 and len(vals)>1 and vals.min()>=0 and vals.max()<=50 and vals[:,2].min()>0
  pts=np.rint(vals[:,:2]*[w-1,h-1]/50).astype(int)
  assert (np.diff(pts,axis=0)!=0).any(1).all(),(code,i+1)
  path=calibrated(np.column_stack([pts+[x,y],vals[:,2]*min(w,h)/50]),box)
  paths.append(path)
  u,v=np.rint(path[3]).astype(int).T
  off=np.count_nonzero(a[v,u]==0);n+=len(u);bad.append(off)
  pts2=np.rint(pts/scale*2.68).astype(int)
  color=(20,20,255) if off>len(u)*.12 else [(0,232,255),(255,182,16),(32,255,102)][i%3]
  cv.polylines(t,[pts2],False,color,1,cv.LINE_AA)
  cv.circle(t,pts2[-1],2,color,-1)
 rate=sum(bad)/n
 stats.append((code,rate))
 if rate>.08:print(code,round(rate*100),[j+1 for j,b in enumerate(bad) if b>3])
 thumbs.append(cv.copyMakeBorder(t,0,2,0,2,0))
 if 'frames' in sys.argv:
  xy=np.argwhere(a>0)[:,::-1];amounts=events(paths,xy,a[a>0].astype(int))
  hits=sum((amt>0).astype(int) for k,t,amt in amounts)
  panels=[cv.resize(source[y:y+h,x:x+w],(42,42))]
  current=np.zeros_like(a,dtype=int);small=[]
  start,stop=map(int,rec[4:6])
  assert [start,stop]==times[rec[0]]
  gap=min(29,(stop-start)//(6*len(paths)))
  effort=np.array([d[-1]+12+2*len(d) for _,d,*_ in paths])
  bounds=np.rint(np.r_[0,effort.cumsum()]/effort.sum()*(stop-start-gap*(len(paths)-1))).astype(int)+start+np.arange(len(paths)+1)*gap
  for j in range(len(paths)):
   d=paths[j][1];e=d+np.arange(len(d))*2
   t0,t1=bounds[j],bounds[j+1]-gap
   ticks=t0+np.rint(e/e[-1]*(t1-t0)).astype(int)
   assert (np.diff(ticks)>0).all(),(code,j)
   batch=[]
   for k,u,amount in amounts:
    if k!=j:continue
    mask=amount>0
    batch.extend(zip(np.flatnonzero(mask),np.rint(np.interp(u[mask],d,ticks)).astype(int)))
   assert batch,(code,j)
   pix,arrival=np.array(sorted(batch)).T
   left=np.flatnonzero(np.diff(pix)==0);right=left+1
   lo=np.maximum(t0,arrival-7);hi=np.minimum(t1,arrival+8)
   mid=(arrival[left]+arrival[right])//2
   hi[left]=np.minimum(hi[left],mid);lo[right]=np.maximum(lo[right],mid)
   assert (hi>lo).all(),(code,j)
   plus=sum(amount for k,times,amount in amounts if k==j)
   if np.count_nonzero(plus)<30:small.append(str(j+1))
   current[a>0]+=plus
   view=cv.cvtColor((255-current).astype('uint8'),cv.COLOR_GRAY2BGR)
   view[tuple(xy[plus>0].T[::-1])]=(205,88,12)
   cv.circle(view,tuple(paths[j][0][-1]-box[:2]),2,(0,0,230),-1)
   panels.append(cv.resize(view,(42,42)))
  assert np.array_equal(current,a)
  panels.append(cv.resize(cv.cvtColor(255-a,cv.COLOR_GRAY2BGR),(42,42)))
  pages.append(np.hstack(panels))
  reports.append(f'{code}\t{rec[1]}\t{len(paths)}\t{rate:.4f}\t'+','.join(small)+'\t'+str(int((hits>1).sum())))
for i in range(0,96,24):
 cv.imwrite(str(out/f'v{i//24}.png'),np.vstack([np.hstack(thumbs[j:j+6]) for j in range(i,i+24,6)]))
if pages:
 for i in range(0,len(pages),24):
  group=pages[i:i+24];mx=max(p.shape[1] for p in group)
  cv.imwrite(str(out/f's{i//24}.png'),np.vstack([cv.copyMakeBorder(p,0,1,0,mx-p.shape[1],0,value=(235,235,235)) for p in group]))
 (out/'check.tsv').write_text('字碼\t字\t路徑數\t離墨率\t不足30像素路徑\t多次落墨像素\n'+'\n'.join(reports)+'\n',encoding='utf8')
print('warnings',sum(r>.08 for c,r in stats),'paths',sum(r.count('/')+1 for r in raw))
