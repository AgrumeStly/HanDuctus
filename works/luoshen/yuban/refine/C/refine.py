import cv2 as cv,numpy as np,json
from pathlib import Path
root=Path(__file__).resolve().parents[2]
def read(f):return json.loads((root/f).read_text('utf-8-sig'))
raw=cv.imread(str(root/'plate.jpg'),0)
old=cv.imread(str(root/'alpha.png'),0)
prev=read('review/last.json')
out=np.zeros_like(raw)
data={}
for line in range(10,14):
 board=np.zeros((500,800),np.uint8)
 final=np.zeros_like(board)
 edits={}
 file=Path(str(line)+'.txt')
 if file.exists():
  for row in file.read_text('utf-8-sig').splitlines():
   if row.strip():
    num,note,paths,*cut=row.split()
    edits[int(num)]=(note,paths,cut)
 for g in read('index.json')['glyphs']:
  id=g['id']
  if int(id[1:3])!=line:continue
  num=int(id[-2:])
  x,y,w,h=g['box']; sl=np.s_[y:y+h,x:x+w]
  r,c=divmod(num-1,4);r*=100;c*=200
  for k,a in enumerate([raw[sl],old[sl]]):
   board[r:r+100,c+k*100:c+k*100+100]=cv.resize(a,(100,100))
  if g['char']=='□' or num not in edits:continue
  note,s,cuts=edits[num]
  def pt(t):return (round(int(t[:2])*w/100),round(int(t[2:])*h/100))
  if s=='-':strokes=[[(int(a-x),int(b-y)) for a,b,_ in p] for p in prev[id]['paths']]
  else:strokes=[[pt(p[i:i+4]) for i in range(0,len(p),4)] for p in s.split('/')]
  roi=np.zeros((h,w),np.uint8)
  for p in strokes:cv.polylines(roi,[np.array(p)],False,255,17)
  for q in cuts:
   if len(q)==8:cv.rectangle(roi,pt(q[:4]),pt(q[4:]),0,-1)
   else:cv.fillPoly(roi,[np.array([pt(q[i:i+4]) for i in range(0,len(q),4)])],0)
  a=np.clip((raw[sl].astype(float)-110)*3.4,0,255).astype('uint8')&roi
  n,l,b,_=cv.connectedComponentsWithStats((a>12).astype('uint8'))
  a[b[l,4]<15]=0
  out[sl]=a
  dist=cv.distanceTransform((a>60).astype('uint8'),cv.DIST_L2,5)
  yy,xx=np.where(a>48)
  paths=[]
  for stroke in strokes:
   path=[]
   for u,v in zip(stroke,stroke[1:]):
    for i,j in np.linspace(u,v,max(3,int(np.linalg.norm(np.subtract(u,v))/3)+1)):
     err=(xx-i)**2+(yy-j)**2
     idx=np.argmin(err-2*dist[yy,xx])
     if err[idx]>110:continue
     I,J=int(xx[idx]),int(yy[idx])
     if not path or path[-1][:2]!=[I+x,J+y]:path.append([I+x,J+y,round(max(1.3,float(dist[J,I])+.7),1)])
   if len(path)<2:print('short',id,stroke)
   else:paths.append(path)
  data[id]=dict(paths=paths,note=note.strip('?'),uncertain=note.startswith('?'))
  view=cv.cvtColor(a,cv.COLOR_GRAY2BGR)
  for p in paths:cv.polylines(view,[np.array([[i-x,j-y] for i,j,_ in p])],False,(0,0,200),1)
  final[r:r+100,c:c+100]=cv.resize(a,(100,100))
  final[r:r+100,c+100:c+200]=cv.resize(cv.cvtColor(view,cv.COLOR_BGR2GRAY),(100,100))
 cv.imwrite(f'{line}.png',board);cv.imwrite(f'{line}-new.png',final)
cv.imwrite('mask.png',out)
Path('data.json').write_text(json.dumps(data,ensure_ascii=False),encoding='utf8')
print(len(data))

