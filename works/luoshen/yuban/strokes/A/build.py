import json
from pathlib import Path
from PIL import Image
from math import hypot
root=Path(__file__).resolve().parents[2]
src=json.loads((root/'strokes/baseline.json').read_text('utf8'))
alpha=Image.open(root/'strokes/baseline.png').getchannel('A')
out={}
for line in range(1,6):
 f=Path(str(line)+'.txt')
 if not f.exists():break
 gs=[g for g in src['glyphs'] if g['id'].startswith(f'L{line:02}') and g['char']!='□']
 rows=f.read_text('utf-8-sig').strip().splitlines()
 assert len(rows)==len(gs)
 for g,row in zip(gs,rows):
    key=g['id'];x,y,w,h=g['box']
    names,reason,*corrections=row.split(' ')
    paths=g['paths'][:]
    for action in corrections:
        n,s=action.split(':');n=int(n)-1
        if s=='-':del paths[n];continue
        if s=='R':paths[n]=paths[n][::-1];continue
        if s.startswith('='):paths=[paths[int(k)-1] for k in s[1:].split(',')];continue
        assert len(s)%4==0
        p=[]
        for j in range(0,len(s),4):
            u=x+w*int(s[j:j+2])/100;v=y+h*int(s[j+2:j+4])/100
            if p:
                a,b,_=p[-1];N=max(1,round(hypot(a-u,b-v)/2))
                p.extend([[round(a+(u-a)*i/N,2),round(b+(v-b)*i/N,2),3] for i in range(1,N)])
            p.append([round(u,2),round(v,2),3])
        # Centre only the newly hand-marked waypoints on nearby visible ink.
        import numpy as np,cv2
        mask=np.array(alpha.crop((x,y,x+w,y+h)))
        dist=cv2.distanceTransform((mask>40).astype('uint8'),cv2.DIST_L2,5)
        q=np.asarray(p)[:,:2]-[x,y]
        offsets=[]
        for u,v in q:
            xa,ya=max(0,round(u)-7),max(0,round(v)-7)
            r=dist[ya:round(v)+8,xa:round(u)+8]
            yy,xx=np.indices(r.shape)
            score=r-.07*((xx+xa-u)**2+(yy+ya-v)**2)
            i,j=np.unravel_index(score.argmax(),score.shape)
            offsets.append([j+xa-u,i+ya-v] if r[i,j] else [0,0])
        q=np.clip(q+cv2.GaussianBlur(np.float32(offsets),(1,3),0),[0,0],[w-1,h-1])
        paths[n]=[[round(x+u,2),round(y+v,2),round(float(np.clip(dist[round(v),round(u)],1.2,6)),2)] for u,v in q]
    ns=names.split('、')
    if len(ns)!=len(paths): print('COUNT',key,len(ns),len(paths));continue
    for j,p in enumerate(paths):
        if not any(alpha.getpixel((round(a),round(b)))>20 for a,b,r in p):print('EMPTY',key,j+1)
    out[key]=dict(names=ns,paths=paths,note=reason+'。'+g['note'])
if len(out)==sum(1 for g in src['glyphs'] if g['char']!='□' and int(g['id'][1:3])<=int(f.stem)-(not f.exists())):
 Path('data.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':')),'utf8')
print(len(out))
