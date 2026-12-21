from pathlib import Path
import json,cv2 as cv,numpy as np,sys,re
out=Path(__file__).resolve().parent
base=out.parents[1]
read=lambda f:(base/f).read_text(encoding='utf8')
rows=[r.split('\t') for r in read('order/records.tsv').splitlines()[1:] if 20<=int(r[1:3])<=28 and 'plate-guided' in r]
boxes={g['id']:g['box'] for l in json.loads(read('index.json'))['lines'] for g in l['occurrences']}
im=cv.imread(str(base/'LantingXu.jpg'))
alpha=cv.imread(str(base/'alpha.png'),0)
ref=json.loads(read('reference.json'))
routes={r[:4]:r for r in read('routes.txt').splitlines()}
def tile(a,x,y,w,h):return cv.resize(a[y:y+h,x:x+w],(151,151))
print(len(rows))
for l in range(20,29):
 panels=[]
 order=cv.imread(str(base/f'order/L{l}.png'))
 for r in rows:
  key,ch=r[:2];code=key[1:3]+key[-2:]
  if int(code[:2])!=l:continue
  t=tile(im,*boxes[key])
  for k in range(0,151,15):
   color=np.array([180,145,20]) if k%30==0 else np.array([85,90,25])
   t[k,:]=.63*t[k,:]+color
   t[:,k]=.63*t[:,k]+color
  panels.append(cv.copyMakeBorder(t,0,2,0,2,0))
  if str(l) in sys.argv:print(routes[code],ref.get(ch))
 while len(panels)%6:panels.append(np.zeros_like(panels[0]))
 cv.imwrite(str(out/f'{l}.png'),np.vstack([np.hstack(panels[i:i+6]) for i in range(0,len(panels),6)]))
 cv.imwrite(str(out/f'o{l}.png'),cv.resize(order,(540,round(order.shape[0]*540/order.shape[1]))))
