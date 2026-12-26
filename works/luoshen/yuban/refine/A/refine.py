from panel import *
from exclusions import cuts
import re
out=np.zeros_like(plate)
records={}
for l in range(1,6):
    src=Path(str(l)+'.txt')
    if not src.exists():continue
    lines=src.read_text('utf-8-sig').strip().splitlines()
    assert len(lines)==len(row(l)),(len(lines),len(row(l)))
    for g,line in zip(row(l),lines):
        id=g['id']
        if g['char']=='□':assert line=='□';continue
        raw,note=line.split(' ',1)
        x,y,w,h=g['box']
        a=plate[y:y+h,x:x+w]
        def dots(s):
            assert len(s)%4==0 and len(s)>=8,(id,s)
            return [(round(int(s[i:i+2])*w/100),round(int(s[i+2:i+4])*h/100)) for i in range(0,len(s),4)]
        ps=[dots(s) for s in raw.split('/')]
        roi=np.zeros_like(a)
        for p in ps:cv.polylines(roi,[np.int32(p)],False,255,28,cv.LINE_8)
        m=np.clip((a.astype(float)-110)*3.4,0,255).astype('uint8')
        m[roi==0]=0
        for cut in globals().get('cuts',{}).get(id,[]):cv.fillPoly(m,[np.int32(dots(cut))],0)
        n,labels,stats,_=cv.connectedComponentsWithStats((m>22).astype('uint8'))
        for j,(_,_,_,_,area) in enumerate(stats[1:],1):
            if area<15:m[labels==j]=0
        m[m<=22]=0
        out[y:y+h,x:x+w]=m
        dist=cv.distanceTransform((m>30).astype('uint8'),cv.DIST_L2,5)
        paths=[]
        for p in ps:
            path=[]
            for (u,v),(b,c) in zip(p,p[1:]):
                N=int(np.hypot(b-u,c-v)//3)+1
                for q in range(N):
                    U,V=round(u+(b-u)*q/N,2),round(v+(c-v)*q/N,2)
                    path.append([x+U,y+V,round(float(np.clip(dist[round(V),round(U)],1.6,5)),2)])
            path.append([x+b,y+c,2])
            # Search only near the manually placed polyline. Smooth offsets,
            # retaining stroke order, direction and the original breaks.
            uv=np.asarray(path)[:,:2]-[x,y]
            offsets=[]
            for u,v in uv:
                col,row0=round(u),round(v)
                xa,ya=max(col-9,0),max(row0-9,0)
                r=dist[ya:row0+10,xa:col+10]
                yy,xx=np.indices(r.shape)
                score=r-.045*((xx+xa-u)**2+(yy+ya-v)**2)
                i,j=np.unravel_index(score.argmax(),score.shape)
                offsets.append([j+xa-u,i+ya-v] if r[i,j] else [0,0])
            uv+=cv.GaussianBlur(np.float32(offsets),(1,5),0)
            uv=np.clip(uv,[0,0],[w-1,h-1])
            path=[[round(float(x+u),2),round(float(y+v),2),round(float(np.clip(dist[round(v),round(u)],1.5,6)),2)] for u,v in uv]
            paths.append(path)
        records[id]=dict(paths=paths,note=note,uncertain=True)
    panel(l,out,records,'check')
Image.fromarray(out).save('mask.png')
Path('data.json').write_text(json.dumps(records,ensure_ascii=False,separators=(',',':')),'utf8')
print(len(records),sum(len(g['paths']) for g in records.values()))


