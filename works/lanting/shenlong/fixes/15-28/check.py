import sys,csv,json
from pathlib import Path
import cv2 as cv,numpy as np
out=Path(__file__).resolve().parent
root=out.parents[1];sys.path.insert(0,str(root))
from directed import calibrated,events
read=lambda k:json.loads((root/(k+'.json')).read_text(encoding='utf8'))
idx=read('index');ops=read('opening');timing=read('timing')
g={q['id']:q for l in idx['lines'] for q in l['occurrences']}
ss={s['id']:s for p in idx['strokes'] for s in p['segments']}
d={l[:4]:l[5:].split(' / ') for l in (root/'details.txt').read_text(encoding='utf8').splitlines() if l}
rows={r['筆段']:float(r['離墨率']) for r in csv.DictReader((root/'order/paths.tsv').open(encoding='utf8'),delimiter='\t') if 15<=int(r['筆段'][1:3])<=28}
bad={k:v for k,v in rows.items() if v>.08}
keys=list(dict.fromkeys(k[:6] for k in bad))
assert len(keys)==43 and len(bad)==70
photo=cv.imread(str(root/'LantingXu.jpg'));alpha=cv.imread(str(root/'alpha.png'),0)
def code(k):return k[1:3]+k[4:]
def nodes(k,s):
 x,y,w,h=g[k]['box']
 def convert(q):
  i,j,r=map(float,q.split(','))
  assert 0<=i<=50 and 0<=j<=50 and r>0
  return [x+round(i*(w-1)/50),y+round(j*(h-1)/50),r*min(w,h)/50]
 return [convert(z) for z in s.split()]
def norm(k,p):
 x,y,w,h=g[k]['box']
 return ' '.join(f'{round((a-x)*50/(w-1))},{round((b-y)*50/(h-1))},{r*50/min(w,h):.1f}' for a,b,r in p)
def old(k):return ops[k] if k in ops else [nodes(k,p) for p in d[code(k)]]
def stack(arr,cols=3):
 while len(arr)%cols:arr.append(np.zeros_like(arr[0]))
 return np.vstack([np.hstack(arr[i:i+cols]) for i in range(0,len(arr),cols)])
def show(n,series):
 panels=[]
 for k in series:
  x,y,w,h=g[k]['box'];a=cv.resize(photo[y:y+h,x:x+w],(181,181));b=cv.resize(255-alpha[y:y+h,x:x+w],(181,181));b=cv.cvtColor(b,cv.COLOR_GRAY2BGR)
  cv.putText(a,code(k),(1,14),0,.45,(0,255,255))
  for i in range(0,181,18):
   for j in range(0,181,18):cv.circle(b,(i,j),1,(160,110,50),-1)
  for j,p in enumerate(old(k)):
   sid=k+f'S{j+1:02}'
   if sid not in bad:continue
   assert [q[:2] for q in ss[sid]['points']]==[q[:2] for q in p],sid
   z=np.rint((np.array(p)[:,:2]-[x,y])*180/[w-1,h-1]).astype(int)
   color=[(0,70,250),(0,170,0),(210,60,180),(200,140,0)][j%4]
   cv.polylines(b,[z],False,color,1,cv.LINE_AA)
   cv.circle(b,z[0],3,color,-1)
   cv.putText(b,str(j+1),z[0]+[1,0],0,.39,color)
   print(code(k)+sid[-2:],g[k]['text'],bad[sid],norm(k,p) if k in ops else d[code(k)][j])
  panels.append(np.hstack([a,b]))
 cv.imwrite(str(out/f'plate{n}.png'),stack(panels))
if sys.argv[1]=='show':
 print('opening',set(keys)&set(ops))
 for i in range(3):show(i,keys[i*15:i*15+15])
 quit()
fix={}
for s in (out/'edits.txt').read_text(encoding='utf8').splitlines():
 c,v=s.split(' ',1);sid=f'L{c[:2]}G{c[2:4]}S{c[4:]}'
 assert sid not in fix
 assert sid not in fix
 fix[sid]=v.rsplit(' ',1)
assert set(fix)==set(bad),(set(fix)^set(bad))
assert not set(keys)&set(ops)
ink=read('ink');review=[];changed=[];panels=[];offset=[];num=0;zooms=[]
for k in keys:
 x,y,w,h=g[k]['box']
 tile=ink['lines'][int(k[1:3])-1];tx,ty,tw,_=tile['box']
 ids=np.unique(np.concatenate([np.array(m['samples'][::4]) for m in tile['segments'] if m['id'].startswith(k+'S') and ss[m['id']]['owners']==[k]]))
 xy=np.column_stack([ids%tw+tx-x,ids//tw+ty-y])
 vals=alpha[y+xy[:,1],x+xy[:,0]].astype(int)
 layer=np.zeros((h,w),np.uint8);layer[tuple(xy.T[::-1])]=vals
 def test(p):
  assert len(p)>=2
  path=calibrated(p,g[k]['box'])
  assert (np.diff(path[1])>0).all(),(k,p)
  grid=np.rint(calibrated(p,(tx,ty))[3]).astype(int)-[x-tx,y-ty]
  off=layer[tuple(grid.T[::-1])]==0
  return path,round(float(off.mean()),5),grid[off]
 parts=d[code(k)].copy();paths=[];targets=[]
 for j,p in enumerate(old(k)):
  sid=k+f'S{j+1:02}'
  prev,orig,_=test(p)
  assert orig==rows[sid],(sid,orig,rows[sid])
  if sid not in bad:paths.append(prev);continue
  text,reason=fix[sid]
  if text!='-':parts[j]=text
  q=nodes(k,parts[j]);new,off,missing=test(q)
  paths.append(new)
  ratio=new[1][-1]/prev[1][-1]
  assert ratio>=1,(sid,ratio)
  assert off<=orig,(sid,off,orig)
  if off>.08 or ratio<.999999 or off>=orig:
   print(code(k)+sid[-2:],g[k]['text'],off,round(ratio,2))
  if off>.08:
   oldj=j
   u,v=np.rint(new[3]).astype(int).T
   l,t=max(0,u.min()-7),max(0,v.min()-7)
   a2,b2=min(w,u.max()+8),min(h,v.max()+8)
   panel=cv.resize(cv.cvtColor(255-layer[t:b2,l:a2],cv.COLOR_GRAY2BGR),(200,154))
   def proj(i,j):return (round((i-l+.5)*200/(a2-l)),round((j-t+.5)*154/(b2-t)))
   for i in range(0,51,2):
    for j in range(0,51,2):
     pt=proj(i*(w-1)/50,j*(h-1)/50)
     cv.circle(panel,pt,1,(215,180,40),-1)
     if j%4==0:cv.putText(panel,str(j),(0,pt[1]),0,.31,(175,10,130))
     if i%4==0:cv.putText(panel,str(i),(pt[0],13),0,.31,(175,10,130))
   for i,j in zip(u,v):cv.circle(panel,proj(i,j),1,(0,160,0) if layer[j,i] else (0,0,255),-1)
   cv.putText(panel,code(k)+sid[-2:],(129,149),0,.45,(30,70,250))
   zooms.append(panel);j=oldj
  targets.append((j,sid,reason,orig,off,ratio,prev,new))
 if parts!=d[code(k)]:changed.append(code(k)+' '+' / '.join(parts))
 chunks=events(paths,xy,vals)
 a,b=timing['times'][k];gap=min(29,(b-a)//(6*len(paths)))
 effort=np.array([dist[-1]+12+2*len(dist) for _,dist,*_ in paths])
 bounds=np.rint(np.r_[0,effort.cumsum()]/effort.sum()*(b-a-gap*(len(paths)-1))).astype(int)+a+np.arange(len(paths)+1)*gap
 acc=np.zeros_like(vals);earlier=np.zeros_like(vals);visits=np.zeros_like(vals);shots=[];counts=[]
 for j,(points,dist,*_) in enumerate(paths):
  t0,t1=int(bounds[j]),int(bounds[j+1]-gap)
  e=dist+np.arange(len(dist))*2;ticks=t0+np.rint(e/e[-1]*(t1-t0)).astype(int)
  assert (np.diff(ticks)>0).all() and (j==0 or end<t0)
  end=t1
  sl=[]
  for owner,u,amount in chunks:
   if owner!=j:continue
   mask=amount>0;at=np.rint(np.interp(u[mask],dist,ticks)).astype(int)
   sl.append(np.column_stack((np.where(mask)[0],at,amount[mask])))
  pix,at,inc=np.vstack(sl).T
  order=np.lexsort((at,pix));same=np.diff(pix[order])==0
  left,right=order[:-1][same],order[1:][same]
  lo,hi=np.maximum(t0,at-7),np.minimum(t1,at+8)
  mid=(at[left]+at[right])//2
  hi[left]=np.minimum(hi[left],mid);lo[right]=np.maximum(lo[right],mid)
  assert len(pix)>=30 and (hi>lo).all() and (earlier[pix]<=lo).all(),(k,j)
  np.maximum.at(earlier,pix,hi)
  prev=acc.copy();np.add.at(acc,pix,inc);np.add.at(visits,pix,1)
  counts.append(len(pix));num+=1
  shots.append((prev,acc.copy()))
 assert np.array_equal(acc,vals) and end==b
 for j,sid,reason,orig,off,ratio,prev,new in targets:
  cells=[cv.resize(photo[y:y+h,x:x+w],(80,80))]
  for path in (prev,new):
   v=cv.cvtColor(cv.resize(255-layer,(80,80)),cv.COLOR_GRAY2BGR)
   pts=np.rint(path[3]*79/[w-1,h-1]).astype(int)
   for pt,pp in zip(pts,path[3]):
    v[pt[1],pt[0]]=(0,135,0) if layer[tuple(np.rint(pp).astype(int)[::-1])] else (0,0,255)
   cv.circle(v,pts[0],2,(170,70,0),-1)
   cells.append(v)
  for sample in shots[j]:
   im=np.full((h,w),255,np.uint8);im[tuple(xy.T[::-1])]=255-sample
   cells.append(cv.cvtColor(cv.resize(im,(80,80)),cv.COLOR_GRAY2BGR))
  cv.putText(cells[0],code(k)+sid[-2:],(0,11),0,.35,(0,255,255))
  panels.append(np.hstack(cells))
  review.append([sid,g[k]['text'],'保留' if fix[sid][0]=='-' else '修正',reason,orig,off,counts[j],int(((shots[j][0]!=shots[j][1])&(visits>1)).sum()),'局部待核' if off>.08 else '時序及墨量符合'])
if zooms:cv.imwrite(str(out/'zoom.png'),stack(zooms,5))
assert list(bad)==[r[0] for r in review]
for i in range(0,len(panels),24):cv.imwrite(str(out/f'check{i//24}.png'),stack(panels[i:i+24],2))
print(len(keys),len(changed),len(review),num,'pending',sum(r[5]>.08 for r in review),'min',min(r[6] for r in review))
if sys.argv[1]=='save':
 (out/'details.txt').write_text('\n'.join(changed)+'\n',encoding='utf8')
 (out/'opening.json').write_text('{}\n',encoding='utf8')
 with (out/'review.tsv').open('w',encoding='utf8',newline='') as f:
  t=csv.writer(f,delimiter='\t');t.writerow('原筆段ID 字 處理 判讀與理由 原離墨率 新離墨率 增量數 疊墨像素 局部檢測'.split());t.writerows(review)

