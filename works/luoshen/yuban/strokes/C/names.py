import json,cv2 as cv,numpy as np,re,tarfile
from pathlib import Path
D=Path(__file__).resolve().parent
root=D.parents[1]
G=json.loads((root/'strokes/baseline.json').read_text('utf8'))['glyphs']
plate=cv.imread(str(root/'plate.jpg'),0)
alpha=cv.imread(str(root/'strokes/baseline.png'),-1)[:,:,3]
assert plate.shape==alpha.shape
out={}
codes=dict(zip('一丨丿丶乀提折鉤勾彎斜曲撇捺豎挑橫點彈','橫 豎 撇 點 捺 提 橫折 豎鉤 橫折鉤 豎彎鉤 斜鉤 豎折 橫撇 平捺 殘豎 豎提 殘橫 殘點 撇折'.split()))
codes.update({'連':'豎提','短':'短橫','彎':'豎彎鉤','殘':'殘撇','走':'橫折折撇','右':'橫折彎鉤','撇':'橫撇','女':'撇點','折':'橫折','轉':'豎折折鉤'})
tar=tarfile.open(root/'routes/hanzi-writer-data-2.0.1.tgz')
for l in range(10,14):
 f=D/f'{l}.txt'
 if not f.exists():continue
 for row in f.read_text('utf-8-sig').splitlines():
  k,s,n,*ops=row.split()
  i=f'L{l}G{int(k):02}'
  g=next(a for a in G if a['id']==i)
  x,y,w,h=g['box']
  p=g['paths'][:]
  for op in ops:
   if op.startswith('o'):
    indexes=list(map(int,op[1:].split(',')))
    p=[p[t-1] for t in indexes]
   elif op.startswith('r'):p[int(op[1:])-1].reverse()
   else:
    j,points=op.split(':');j=int(j)-1
    coords=[(x+int(a)*w/100,y+int(b)*h/100) for a,b in re.findall('(..)(..)',points)]
    yy,xx=np.where(alpha[y:y+h,x:x+w]>55);xx+=x;yy+=y
    fresh=[]
    for a,b in zip(coords,coords[1:]):
     for u,v in np.linspace(a,b,2+int(np.linalg.norm(np.subtract(a,b))/2)):
      z=np.argmin((xx-u)**2+(yy-v)**2)
      if not fresh or fresh[-1][:2]!=[xx[z],yy[z]]:fresh.append([int(xx[z]),int(yy[z]),3.6])
    assert len(fresh)>1,(i,j)
    if j==len(p):p.append(fresh)
    else:p[j]=fresh
  if len(s)!=len(p):print(i,len(s),len(p));continue
  try:b=len(json.load(tar.extractfile('package/'+g['char']+'.json'))['medians'])
  except KeyError:b=None
  out[i]=dict(names=[codes[a] for a in s],paths=p,note=n+('參考楷形計'+str(b)+'筆，拓片另分。' if b and b!=len(p) else ''))
  assert all(len(a)>1 and all(x<=u<x+w and y<=v<y+h and r>0 for u,v,r in a) for a in p),i
(D/'data.json').write_text(json.dumps(out,ensure_ascii=False),encoding='utf8')
print(len(out),sum(len(a['paths']) for a in out.values()))
