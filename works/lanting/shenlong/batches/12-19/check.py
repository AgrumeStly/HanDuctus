import csv,sys,json
from pathlib import Path
import cv2 as cv,numpy as np
root=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(root))
from directed import calibrated,events
out=Path(__file__).resolve().parent
read=lambda name:json.loads((root/(name+'.json')).read_text(encoding='utf8'))
def code(key):return key[1:3]+key[4:]
rs={code(r['字次']):r for r in csv.DictReader((root/'order/records.tsv').open(encoding='utf8'),delimiter='\t') if 12<=int(r['字次'][1:3])<=19 and r['方式']=='plate-guided'}
gs={code(g['id']):g for row in read('index')['lines'] for g in row['occurrences'] if code(g['id']) in rs}
ref=read('reference')
routes={s[:4]:s.split(':')[-1] for s in (root/'routes.txt').read_text(encoding='utf8').splitlines()}
photo=cv.imread(str(root/'LantingXu.jpg'))
alpha=cv.imread(str(root/'alpha.png'),0)
def save(name,a):assert cv.imwrite(str(out/(name+'.png')),a)
def pile(rows):
 w=max(p.shape[1] for p in rows)
 return np.vstack([cv.copyMakeBorder(p,0,1,0,w-p.shape[1],0,value=(228,228,228)) for p in rows])
def plate(n):
 cells=[];prev=cv.imread(str(root/f'order/L{n}.png'));old=[]
 for key,g in gs.items():
  if int(key[:2])!=n:continue
  x,y,w,h=g['box'];t=g['text']
  print(key,t,routes[key],ref[t])
  a=cv.resize(photo[y:y+h,x:x+w],(201,201))
  for i in range(0,201,20):
   for j in range(0,201,20):cv.circle(a,(i,j),1,(0,225,255),-1)
   cv.putText(a,str(i//4),(i,12),0,.34,(0,255,255))
   cv.putText(a,str(i//4),(0,max(13,i)),0,.34,(0,255,255))
  cv.putText(a,key,(154,195),0,.43,(255,255,255))
  cells.append(a)
  k=int(key[2:])-1
  old.append(cv.resize(prev[k*96:k*96+94],None,fx=.35,fy=.35,interpolation=cv.INTER_AREA))
 while len(cells)%4:cells.append(np.zeros_like(a))
 save('plate'+str(n),pile([np.hstack(cells[i:i+4]) for i in range(0,len(cells),4)]+old))
if sys.argv[1]=='plate':
 for n in range(12,20):plate(n)
 quit()
only=int(sys.argv[1])
details={}
for line in (out/'details.txt').read_text(encoding='utf8').splitlines():
 k,v=line.split(' ',1)
 assert k in gs and k not in details,k
 details[k]=v
assert len(rs)==91
assert set(rs)==set(gs)
if only:assert all(k in details for k in rs if int(k[:2])==only)
else:assert set(details)==set(rs)
ink=read('ink')
timing=read('timing');stats=[];cross=[];sampled=[]
for n in range(12,20):
 if only and n!=only:continue
 tile=ink['lines'][n-1];lx,ly,stride,_=tile['box']
 boards=[]
 for k,g in gs.items():
  if int(k[:2])!=n:continue
  x,y,w,h=g['box']
  def knot(z):
   i,j,r=map(float,z.split(','))
   assert 0<=i<=50 and 0<=j<=50 and 0<r<10
   return [x+round(i*(w-1)/50),y+round(j*(h-1)/50),r*min(w,h)/50]
  paths=[]
  for p in details[k].split(' / '):
   nodes=[knot(z) for z in p.split()]
   assert len(nodes)>=2 and all(a[:2]!=b[:2] for a,b in zip(nodes,nodes[1:])),(k,p)
   paths.append(calibrated(nodes,g['box']))
  ids=np.unique(np.concatenate([np.array(m['samples'][::4]) for m in tile['segments'] if m['id'].startswith(g['id']+'S') and m['id']!='L17G09S12']))
  xy=np.column_stack([ids%stride+lx-x,ids//stride+ly-y])
  vals=alpha[y+xy[:,1],x+xy[:,0]].astype(int)
  layer=np.zeros((h,w),np.uint8);layer[tuple(xy.T[::-1])]=vals
  assert len({tuple(map(tuple,p[0])) for p in paths})==len(paths),k
  assert np.array_equal(vals,np.asarray(tile['rgba'])[4*ids+3])
  chunks=events(paths,xy,vals)
  # Mirror the common interval allocation in memory; do not rebuild any tiles.
  a,b=timing['times'][g['id']]
  gap=min(29,(b-a)//(6*len(paths)))
  effort=np.array([d[-1]+12+2*len(d) for _,d,*_ in paths])
  bounds=np.rint(np.r_[0,effort.cumsum()]/effort.sum()*(b-a-gap*(len(paths)-1))).astype(int)+a+np.arange(len(paths)+1)*gap
  visitsByTime=[]
  pos=np.rint(np.vstack([p[3] for p in paths])).astype(int)
  off=round(float((layer[tuple(pos.T[::-1])]==0).mean()),3)
  cells=[cv.resize(photo[y:y+h,x:x+w],(56,56))]
  acc=np.zeros_like(vals);visits=np.zeros_like(vals);sizes=[];bad=[]
  for j,p in enumerate(paths):
   d=p[1]
   t0,t1=int(bounds[j]),int(bounds[j+1]-gap)
   cost=d+np.arange(len(d))*2
   times=t0+np.rint(cost/cost[-1]*(t1-t0)).astype(int)
   assert (np.diff(times)>0).all() and a<=t0<t1<=b,(k,j)
   sid=g['id']+f'S{j+1:02}'
   assert sid not in {s['id'] for s in timing['other']}
   hits=[]
   for owner,u,amount in chunks:
    if owner!=j:continue
    mask=amount>0
    at=np.rint(np.interp(u[mask],d,times)).astype(int)
    hits.append(np.column_stack((np.where(mask)[0],at,amount[mask])))
   pix,at,inc=np.vstack(hits).T
   order=np.lexsort((at,pix))
   same=np.diff(pix[order])==0
   left,right=order[:-1][same],order[1:][same]
   lo,hi=np.maximum(t0,at-7),np.minimum(t1,at+8)
   mid=(at[left]+at[right])//2
   hi[left]=np.minimum(hi[left],mid)
   lo[right]=np.maximum(lo[right],mid)
   assert len(pix)>0 and (hi>lo).all(),(k,j)
   visitsByTime.append(np.column_stack((pix,lo,hi,inc,pix*0+j+1)))
   samples=[a for owner,u,a in chunks if owner==j]
   extra=sum(samples);acc+=extra;visits+=sum(a>0 for a in samples)
   sz=sum(np.count_nonzero(a) for a in samples);sizes.append(sz)
   pts=np.rint(p[3]).astype(int);miss=layer[tuple(pts.T[::-1])]==0
   if miss.mean()>.18 or sz<30:bad.append((j+1,round(float(miss.mean()),2),int(sz)))
   f=np.full((h,w,3),248,np.uint8)
   f[tuple(xy.T[::-1])]=(248-acc[:,None]*.85).astype(np.uint8)
   f[tuple(xy[extra>0].T[::-1])]=[176,99,10]
   cv.circle(f,p[0][-1]-[x,y],2,(0,0,255),-1)
   im=cv.resize(f,(56,56));cv.putText(im,str(j+1),(0,10),0,.32,(0,0,180));cells.append(im)
  assert np.array_equal(acc,vals)
  v=np.vstack(visitsByTime)
  v=v[np.lexsort((v[:,1],v[:,0]))]
  assert (v[:-1,2][np.diff(v[:,0])==0]<=v[1:,1][np.diff(v[:,0])==0]).all()
  assert min(sizes)>=30 and off<=.08,(k,sizes,off)
  if k in ['1203','1303','1406','1508','1606','1709','1808','1906']:
   p1,p2=v[:-1],v[1:]
   ok=(p1[:,0]==p2[:,0])&(p1[:,4]!=p2[:,4])&(visits[p1[:,0]]==2)
   best=np.where(ok,np.minimum(p1[:,3],p2[:,3]),-1).argmax()
   assert ok[best]
   i,ta,tb,first,j1=p1[best]
   _,tc,td,second,j2=p2[best]
   xx,yy=xy[i]
   crops=[cv.resize(photo[y:y+h,x:x+w],(111,111))]
   def frame(t):
    pixels,begin,end,amount,_=v.T
    value=np.rint(amount*np.clip((t-begin)/(end-begin),0,1)).astype(int)
    return np.bincount(pixels,value,minlength=len(ids)).astype(int)
   assert frame(ta)[i]==0 and frame(tb)[i]==frame(tc)[i]==first
   assert frame(td)[i]==first+second and np.array_equal(frame(b),vals)
   for t in (ta,(ta+tb)//2,tb,tc,(tc+td)//2,td,b):
    f=np.full((h,w),255,np.uint8)
    f[tuple(xy.T[::-1])]=255-frame(t)
    pic=cv.cvtColor(cv.resize(f,(111,111)),cv.COLOR_GRAY2BGR)
    cv.circle(pic,(round(xx*111/w),round(yy*111/h)),7,(5,40,210),1)
    cv.putText(pic,str(t),(0,10),0,.32,(10,80,200))
    crops.append(pic)
   cross.append(np.hstack(crops))
   sampled.append([k,x+xx,y+yy,j1,j2,ta,tb,tc,td,first,second])
  boards.append(np.hstack(cells))
  stats.append([k,g['text'],len(paths),off,min(sizes),int((visits>1).sum()),str(bad)])
  if off>.065 or min(sizes)<30 or any(b[1]>.3 for b in bad):print(stats[-1])
 save('new'+str(n),pile(boards))
print(len(stats),'glyphs',sum(t[2] for t in stats),'paths',sum(t[5] for t in stats),'repeat',sum(t[3]>.08 for t in stats),'off')
if not only:
 save('cross',pile(cross))
 with (out/'sampled.tsv').open('w',encoding='utf8',newline='') as f:
  writer=csv.writer(f,delimiter='\t');writer.writerow('code x y strokeA strokeB startA endA startB endB deltaA deltaB'.split());writer.writerows(sampled)
 with (out/'checks.tsv').open('w',encoding='utf8',newline='') as f:
  writer=csv.writer(f,delimiter='\t');writer.writerow(['code','glyph','paths','off','minSize','repeat','watch']);writer.writerows(stats)

