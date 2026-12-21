from check import *
records=[s.split('\t') for s in (root/'review.tsv').read_text(encoding='utf8').splitlines()[1:]]
assert list(warn)==[r[0] for r in records]
newop=json.loads((root/'opening.json').read_text(encoding='utf8'))
lines=(root/'details.txt').read_text().splitlines()
newdt={s[:4]:s[5:].split(' / ') for s in lines}
assert len(newdt)==len(lines)
changed={r[0] for r in records if r[2]=='修正'}
assert set(s[:6] for s in changed)==set(newop)|{'L'+s[:2]+'G'+s[2:] for s in newdt}
assert set(newop)<=op.keys()
frames=[]
for k in sorted({r[0][:6] for r in records}):
 code,old,m=read(k)
 x,y,w,h=G[k]['box']
 if k in newop:op[k]=newop[k]
 if code in newdt:raw[code]=newdt[code]
 _,ns,_=read(k)
 assert len(old)==len(ns)
 for i,(a,b) in enumerate(zip(old,ns),1):
  sid=k+f'S{i:02}'
  assert np.array_equal(a,b)==(sid not in changed),sid
  assert np.array_equal(a[:,:2]+[x,y],np.array(S[sid]['points'])[:,:2]),sid
  assert (np.linalg.norm(np.diff(b[:,:2],axis=0),axis=1)>0).all()
  if sid in warn:
   idx=list(warn).index(sid)+1
   rate,off=measure(b,m)
   assert rate==float(records[idx-1][5])
   if idx in [4,11,23,29,37,43,47,48,52,55]:
    frames.append(show(idx,sid,b,m))
    print(idx,rate,off.tolist())
cv.imwrite(str(root/'final_check.jpg'),np.vstack([np.hstack(frames[j:j+2]) for j in range(0,len(frames),2)]))
print('OK',len(records),len(changed),len(newdt),len(newop))
