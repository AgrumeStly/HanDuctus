"""Independent quality report for the merged mask and hand-directed paths."""
from pathlib import Path
from PIL import Image, ImageDraw
import numpy as np, cv2 as cv, json, sys
from scipy.spatial import cKDTree
b=Path(__file__).resolve().parent
folder=b.parent if '--final' in sys.argv else b
def read(f):return json.loads(f.read_text('utf8'))
d=read(folder/'index.json')
old=read(b/'base/index.json')
plate=Image.open(b.parent/'plate.jpg').convert('L')
current=Image.open(folder/'alpha.png').getchannel('A')
before=Image.open(b/'base/alpha.png').getchannel('A')
lines=['字位\t釋字\t移除像素\t新增像素\t舊筆數\t新筆數\t離墨比例\t最弱筆墨上比例\t筆號\t距筆路逾七像素\t邊界著墨']
weak=[]
for i,(g,orig) in enumerate(zip(d['glyphs'],old['glyphs'])):
    if not g['paths']:continue
    key=g['id']
    x,y,w,h=g['box']
    area=(x,y,x+w,y+h)
    a=np.asarray(current.crop(area))>35
    o=np.asarray(before.crop(area))>35
    points=[];scores=[]
    for p in g['paths']:
        pts=np.array(p)[:,:2]-[x,y]
        lengths=np.linalg.norm(np.diff(pts,axis=0),axis=1)
        u=np.r_[0,np.cumsum(lengths)]
        grid=np.linspace(0,u[-1],max(3,round(u[-1])+1))
        pts=np.stack([np.interp(grid,u,v) for v in pts.T],axis=1)
        points.append(pts)
        c,r=np.clip(pts.round().astype(int),0,[w-1,h-1]).T
        scores.append(a[r,c].mean())
    pts=np.concatenate(points)
    c,r=np.clip(pts.round().astype(int),0,[w-1,h-1]).T
    far=(cKDTree(pts).query(np.argwhere(a)[:,::-1])[0]>7).sum()
    edge=a[[0,-1]].sum()+a[:,[0,-1]].sum()
    off=1-a[r,c].mean()
    n=np.argmin(scores)
    lines.append('\t'.join(map(str,[key,g['char'],(o&~a).sum(),(a&~o).sum(),len(orig['paths']),len(points),round(off,3),round(scores[n],3),n+1,far,edge])))
    weak.append((scores[n],key,area,points[n],n+1))
(b/'quality.tsv').write_text('\n'.join(lines)+'\n','utf8')
print(len(weak),'occurrences; weakest pass <40% on ink:',sum(s<.4 for s,*_ in weak))
for start in range(0,min(len(weak),90),30):
    page=Image.new('RGB',(1100,800),'#eee')
    for i,(score,key,box,points,n) in enumerate(sorted(weak)[start:start+30]):
        l=i%5*220;t=i//5*132
        for k,im in enumerate([plate.crop(box),Image.fromarray(255-np.asarray(current.crop(box)))]):
            im=im.resize((109,109)).convert('RGB')
            if k:
                q=points*[109/(box[2]-box[0]),109/(box[3]-box[1])]
                draw=ImageDraw.Draw(im);draw.line([tuple(v) for v in q],fill='#d74329',width=2)
                u,v=q[0];draw.ellipse((u-2,v-2,u+2,v+2),'#29925b')
            page.paste(im,(l+110*k,t))
        ImageDraw.Draw(page).text((l+5,t+110),f'{key}   #{n}  {score:.0%}',fill='black')
    page.save(b/f'weak-{start}.png')

