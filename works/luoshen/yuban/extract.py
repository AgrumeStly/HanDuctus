"""Rectify the sloping rubbing; coordinate units in editorial tables refer to preview.jpg."""
from clean import clean
import cv2 as cv,numpy as np,json,sys
from PIL import Image
from pathlib import Path
base=Path(__file__).resolve().parent
def load(f):return json.loads((base/f).read_text('utf-8-sig'))
src=cv.imread(str(base/'source/A006078.jpg'),0)
unit=3
# x at top (preview y=120), left-to-right drift of text down the page
slope=.023
T=np.array([[6060/1165/unit,6060/1165*slope/unit,6060/1165*294],[0,5618/1080/unit,5618/1080*120]])
W,H=660*unit,855*unit
im=cv.warpAffine(src,T,(W,H),flags=cv.INTER_LINEAR|cv.WARP_INVERSE_MAP)
cv.imwrite(str(base/'plate.jpg'),im,[cv.IMWRITE_JPEG_QUALITY,96])
lines=load('first.json')
if '--trial' not in sys.argv: lines+=load('routes/middle.json')+load('source/last.json')
edges=[941,890,843,797,747,698,649,602,554,502,454,405,356,298]
alpha=np.zeros_like(im)
D=dict(width=W,height=H,image='plate.jpg',alpha='alpha.png',glyphs=[],source='source.json',toOriginal=T.tolist(),edition='東京大學總合圖書館 A006078')
tiles=[]
for j,(chars,ys) in enumerate(lines):
    assert len(ys)==len(chars)+1,(j,chars,len(ys))
    strip=[]
    for k,(c,t,b) in enumerate(zip(chars,ys,ys[1:])):
        x=(edges[j+1]-294)*unit; t=max(120,t); b=min(975,b); y=(t-120)*unit
        w=(edges[j]-edges[j+1])*unit; h=(b-t)*unit
        ID=f'L{j+1:02}G{k+1:02}'
        a=im[y:y+h,x:x+w]
        mask=np.clip((a.astype(float)-110)*3.4,0,255).astype('uint8')
        n,labels,stats,_=cv.connectedComponentsWithStats((mask>20).astype('uint8'))
        for l,(u,v,p,q,area) in enumerate(stats[1:],1):
            if area<38 or (area<145 and (u==0 or v==0 or u+p==w or v+q==h)) or area/(w*h)>.34 or (area>150 and cv.distanceTransform(np.pad((labels[v:v+q,u:u+p]==l).astype("uint8"),1),cv.DIST_L2,3).max()>14 and area>420 and (u==0 or v==0 or u+p==w or v+q==h)):
                mask[labels==l]=0
        clean(mask,j+1,k+1)
        if ID=="L02G16": mask[round(.81*h):,:]=0
        if ID=="L02G14": mask[:round(.44*h),:round(.24*w)]=0
        if ID=="L02G12": mask[:round(.24*h),:]=0
        if ID=="L02G09": mask[:round(.4*h),:round(.23*w)]=0
        if ID=="L02G02": mask[:round(.18*h),:round(.39*w)]=0
        if ID=="L01G08": mask[:round(.29*h),:round(.41*w)]=0
        if ID=="L01G06": mask[:round(.18*h),:]=0
        if ID=="L01G07": mask[:,:round(.23*w)]=0
        if ID=="L01G05": mask[:,:round(.6*w)]=0
        if ID=='L07G03':
            roi=np.zeros_like(a)
            cv.fillPoly(roi,[np.array([(977-x,331-y),(1058-x,332-y),(1058-x,371-y),(1031-x,428-y),(985-x,422-y),(976-x,404-y)])],255)
            mask=cv.bitwise_and(np.clip((a.astype(float)-110)*3.4,0,255).astype('uint8'),roi)
        if ID=='L08G17':
            mask[:39,:42]=0
            mask[:12,86:]=0
            mask[83:,0:26]=0
            mask[:92,:25]=0
            mask[112:,113:]=0
        if ID=='L02G01':
            mask[:13,:]=0
            mask[:26,:32]=0
            mask[74:,:]=0
        if ID=='L05G09':
            mask[:20,:]=0
            mask[:, :40]=0

        if c=='□': mask[:]=0
        alpha[y:y+h,x:x+w]=mask
        D['glyphs'].append(dict(id=ID,char=c,box=[x,y,w,h],status='近似提取' if c!='□' else '僅可連段展示'))
        strip.append(cv.resize(255-mask,(68,68),interpolation=cv.INTER_AREA))
    tiles.append(np.vstack(strip+[np.full((68,68),210,np.uint8)]*(23-len(strip))))
cv.imwrite(str(base/'grid.png'),np.hstack(tiles[::-1]))
out=Image.new('RGBA',(W,H));out.putalpha(Image.fromarray(alpha));out.save(base/'alpha.png')
(base/'boxes.json').write_text(json.dumps(D,ensure_ascii=False),'utf8')
print(len(D['glyphs']))






