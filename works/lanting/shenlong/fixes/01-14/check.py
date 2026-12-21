import sys,json,cv2 as cv,numpy as np
from pathlib import Path
root=Path(__file__).resolve().parent
sys.path.insert(0,str(root.parents[1]))
import directed as d
G={g['id']:g for l in d.load('index')['lines'] for g in l['occurrences']}
S={s['id']:s for p in d.load('index')['strokes'] for s in p['segments']}
warn={a:float(f) for a,b,c,e,f,g in [s.split() for s in Path('order/paths.tsv').read_text(encoding='utf8').splitlines()[1:]] if int(a[1:3])<=14 and float(f)>.08}
assert len(warn)==60 and len(set(k[:6] for k in warn))==46
op=d.load('opening')
raw={l[:4]:l[5:].split(' / ') for l in Path('details.txt').read_text().splitlines() if l}
I=cv.imread('LantingXu.jpg')
A=cv.imread('alpha.png',0)
tiles=d.load('ink')['lines'][:14]
def read(k):
 x,y,w,h=G[k]['box']
 code=k[1:3]+k[4:]
 nodes=op[k] if k in op else [[[x+round(a*(w-1)/50),y+round(b*(h-1)/50),r*min(w,h)/50] for a,b,r in [map(float,s.split(',')) for s in p.split()]] for p in raw[code]]
 tile=tiles[int(k[1:3])-1]
 X,Y,W,H=tile['box']
 pix=np.unique([v for s in tile['segments'] if S[s['id']]['owners']==[k] for v in s['samples'][::4]])
 mask=np.zeros((h,w),np.uint8)
 mask[pix//W+Y-y,pix%W+X-x]=1
 return code,[np.array(n,float)-[x,y,0] for n in nodes],mask
def measure(n,m):
 c=np.rint(d.calibrated(n,(0,0))[3]).astype(int)
 off=m[tuple(c.T[::-1])]==0
 return round(float(off.mean()),5),c[off]
def show(i,key,n,mask):
 k=key[:6]
 x,y,w,h=G[k]['box']
 a=I[y:y+h,x:x+w]
 b=cv.cvtColor(255-A[y:y+h,x:x+w]*mask,cv.COLOR_GRAY2BGR)
 p=n[:,:2].astype(np.int32)
 r,t=p.min(0);u,v=p.max(0)
 z=max(u-r,v-t,18)+14
 r=max(0,(r+u-z)//2);t=max(0,(t+v-z)//2)
 def zoom(im):return cv.resize(cv.copyMakeBorder(im,0,z,0,z,cv.BORDER_CONSTANT,value=(255,255,255))[t:t+z,r:r+z],(152,152))
 a1=zoom(a);b1=zoom(b)
 def coord(q):return np.rint((q-[r,t]+.5)*152/z).astype(np.int32)
 cv.polylines(b1,[coord(p)],False,(190,140,0),1)
 for j,q in enumerate(p):cv.circle(b1,coord(q),2,(0,200,0) if j==0 else (230,0,0),-1)
 rate,off=measure(n,mask)
 for q in off:cv.circle(b1,coord(q),2,(0,0,255),-1)
 b2=cv.resize(a,(116,116))
 cv.polylines(b2,[np.rint(p*[116/w,116/h]).astype(np.int32)],False,(0,0,255),1)
 b2=cv.copyMakeBorder(b2,36,0,0,0,cv.BORDER_CONSTANT,value=(255,255,255))
 cv.putText(b2,str(i)+' '+key,(2,23),0,.46,(0,0,0))
 return np.hstack([b2,a1,b1])
if __name__=='__main__':
 sheets=[]
 for i,key in enumerate(warn,1):
  k=key[:6];code,nodes,m=read(k)
  n=nodes[int(key[-2:])-1]
  f,off=measure(n,m)
  assert f==warn[key],key
  sheets.append(show(i,key,n,m))
  print(i,G[k]['text'],' '.join('%d,%d'%tuple(v) for v in n[:,:2]),'!',*off.mean(0).round().astype(int))
 for i in range(4):
  cv.imwrite(str(root/f's{i}.jpg'),np.vstack([np.hstack(sheets[j:j+3]) for j in range(i*15,i*15+15,3)]))
