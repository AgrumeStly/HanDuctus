from check import *
rows=(root/'edits.txt').read_text(encoding='utf8').splitlines()
assert len(rows)==len(warn)
opening={};details={};updated={};report=[];proof=[]
for i,(sid,line) in enumerate(zip(warn,rows),1):
 k=sid[:6];x,y,w,h=G[k]['box']
 code,ns,m=read(k)
 ix=int(sid[-2:])-1
 old=ns[ix];assert measure(old,m)[0]==warn[sid]
 a,*items,note=line.split()
 assert int(a)==i
 new=old
 if items!=['-']:
  new=np.array([[float(t) for t in v.split(',')] for v in items])
  assert (new[:,0]>=0).all() and (new[:,1]>=0).all() and new[:,0].max()<w and new[:,1].max()<h and new[:,2].min()>0,(i,w,h)
  if k in op:
   opening.setdefault(k,json.loads(json.dumps(op[k])))[ix]=[[int(u+x),int(v+y),r] for u,v,r in new]
  else:
   txt=' '.join(f'{u*50/(w-1):.3f},{v*50/(h-1):.3f},{r*50/min(w,h):.3f}' for u,v,r in new)
   details.setdefault(code,raw[code].copy())[ix]=txt
   assert np.allclose(new,[[round(u*(w-1)/50),round(v*(h-1)/50),r*min(w,h)/50] for u,v,r in [map(float,p.split(',')) for p in txt.split()]],atol=.002)
  updated.setdefault(k,ns)[ix]=new
 f,_=measure(new,m)
 if f>.08 or f>=warn[sid]:print(i,sid,f)
 report.append([sid,G[k]['text'],'保留' if items==['-'] else '修正',note,warn[sid],f,'仍警示' if f>.08 else '通過'])
 proof.append(show(i,sid,new,m))
for k,ns in updated.items():
 code,orig,m=read(k)
 assert len(orig)==len(ns)
 paths=[d.calibrated(n,(0,0,w,h)) for n in ns]
 assert all(np.all(np.diff(p[1])>0) for p in paths)
 x,y,w,h=G[k]['box']
 xy=np.argwhere(m)[:,::-1]
 alpha=A[y:y+h,x:x+w][m>0].astype(int)
 chunks=d.events(paths,xy,alpha)
 assert all(sum(np.count_nonzero(a) for i,u,a in chunks if i==j)>0 for j in range(len(ns)))
 ss=[s for s in S.values() if s['owners']==[k]]
 assert len(ss)==len(ns)
 duration=ss[-1]['points'][-1][2]-ss[0]['points'][0][2]
 gap=min(29,duration//(6*len(paths)))
 e=np.array([t[1][-1]+12+2*len(t[1]) for t in paths])
 bounds=np.rint(np.r_[0,e.cumsum()]/e.sum()*(duration-gap*(len(paths)-1))).astype(int)
 for q,p in enumerate(paths):
  dist=p[1];u=dist+2*np.arange(len(dist))
  ticks=np.rint(u/u[-1]*(bounds[q+1]-bounds[q]))
  assert np.all(np.diff(ticks)>0),(k,q)
  times=[]
  for j,v,a in chunks:
   if j==q:
    sel=a>0
    times.extend(zip(np.flatnonzero(sel),np.rint(np.interp(v[sel],dist,ticks))))
  assert len(set(times))==len(times),(k,q)
for i in range(4):
 cv.imwrite(str(root/f'v{i}.jpg'),np.vstack([np.hstack(proof[j:j+3]) for j in range(i*15,i*15+15,3)]))
(root/'opening.json').write_text(json.dumps(opening,indent=1)+'\n',encoding='utf8')
(root/'details.txt').write_text(''.join(c+' '+' / '.join(ps)+'\n' for c,ps in details.items()),encoding='utf8')
(root/'review.tsv').write_text('原筆段ID\t字\t判讀\t依據與處理\t原離墨率\t局部離墨率\t單筆檢測\n'+''.join('\t'.join(map(str,r))+'\n' for r in report),encoding='utf8')
print('details',len(details),'opening',len(opening),'edited',sum(r[2]=='修正' for r in report),'over',sum(r[5]>.08 for r in report))
