from pathlib import Path
import sys,json,cv2 as cv,numpy as np
root=Path(__file__).resolve().parent
sys.path.insert(0,str(root.parents[1]))
import directed as d
A=cv.imread("alpha.png",0)
I=cv.imread("LantingXu.jpg")
R=d.read_routes()
F=d.load("reference")
G={g["id"]:g for l in d.load("index")["lines"] for g in l["occurrences"]}
keys=[s.split()[0] for s in Path("order/records.tsv").read_text(encoding="utf8").splitlines()[1:] if 4<=int(s[1:3])<=11 and "source-anchored" not in s]
def write(n,a):
 cv.imwrite(str(root/n),a)
def box(k):
 x,y,w,h=G[k]['box']
 return np.s_[y:y+h,x:x+w]
def atlas(i):
 keys1=[k for k in keys if int(k[1:3])==i]
 page=np.full((((len(keys1)+4)//5)*228,1100,3),255,np.uint8)
 for j,k in enumerate(keys1):
  a=cv.resize(I[box(k)],(201,201))
  for t in range(0,201,8):
   for u in range(0,201,8):
    if u%40==0 or t%40==0:a[t,u]=(255,150,0)
  y=j//5*228;x=j%5*220
  page[y+20:y+221,x:x+201]=a
  cv.putText(page,k,(x,y+16),0,.47,(0,0,0))
 write(f"a{i}.jpg",page)
 b=cv.imread(f"order/L{i:02}.png")
 write(f"o{i}.jpg",cv.resize(b,(680,round(b.shape[0]*680/b.shape[1])),interpolation=cv.INTER_AREA))
if "atlas" in sys.argv:
 for i in range(4,12):atlas(i)
