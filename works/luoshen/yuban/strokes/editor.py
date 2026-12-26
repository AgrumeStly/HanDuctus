"""Detailed readings on the 0–100 grids of the plate; retain source pixel coordinates."""
import numpy as np
from scipy.spatial import cKDTree
import cv2 as cv

# Keys are one-based; a list replaces a complete interpretation.
revisions={
    119: '點34263831 點32413749 提33713857 橫43255524 豎39354344 橫折413259325544 橫42435642 豎480848714668 撇49503666 點52525757 撇73066628 撇80177725 豎69366657 橫折693582328267 橫69417941 橫68497749 橫68577657 撇71636370 點79638972',
    401: {10: '橫56648063'},
    406: '撇40262255 豎35384382 豎47294884 撇61115229 橫60218218 撇70255350 橫57418733 豎60485982 橫折鉤6050814884867479 橫61597658 橫60717670',
    409: {3: '提23584148'},
    410: '點27333336 橫撇124737422265 豎30472982 點34543960 豎44345154 橫折443780346651 豎52225954 豎64156653 橫52436743 橫52536751 橫45557550 豎50605368 橫折535970577066 橫51677065 點54695875 撇69666475 橫42778274',
    413: {6: '橫折266844654275', 8: '橫52457835'},
    414: {3: '提15783757', 5: '橫56287724'},
    415: '橫21273927 橫25394138 豎34293061 提16674453 撇62094821 橫撇562266164726 撇77206534 橫鉤463183218127 豎55405757 橫折564276397658 橫58497647 橫57537853 橫58577856 豎45594873 橫折486385608468 橫53688066 撇77705988 捺596983839891',
    416: '橫30284726 橫27525048 豎41303967 提23744961 點62226726 撇88207329 橫折553282237639 橫60367735 豎折折鉤63425950874792498662 豎75257988 撇75505683',
    420: {3: '橫44479037'},
    502: '點10221728 豎14391353 提108317733248 橫29214719 撇34292749 提25404132 點40334440 橫52206920 撇59305247 橫49356933 點61357039 橫24547650 豎34603788 橫折376067616785 橫37725972 橫41826683',
    508: {7: '撇59304740'},
    511: {7: '撇24692482'},
    512: {7: '豎57344746'},
    516: '橫43126908 點39233437 橫鉤423093147927 豎62126136 點46295129 點44395037 點71317732 點77368039 豎41434754 橫折424253395253 橫46545251 豎57426052 橫折594270386853 橫60527050 豎73397450 橫折743687338548 橫76498448 橫42668455 豎62516379 撇52654473 點51695773 撇75596669 點73638170 橫34849173',
    605: {13: '右點55776684'},
    710: {5: '點29313433', 6: '點31423840'},
    711: {4: '斜豎40484559'},
}

def restore_dot(g,item,ink,source):
    # At lower right of 棄 a small falling mark is visible in the rubbing.
    if g['id']=='L01G19':
        # Isolated stone fleck below the last visible strokes of 瀨.
        x,y,w,h=g['box']
        ink[y+round(.84*h):y+h,x:x+w]=0
        return
    if g['id']!='L06G05':return
    x,y,w,h=g['box']
    mask=np.zeros((h,w),np.uint8)
    cv.fillPoly(mask,[np.int32(np.array([[52,72],[63,73],[71,80],[71,88],[64,88],[52,79]])*[w/100,h/100])],1)
    a=np.clip((source[y:y+h,x:x+w].astype(float)-110)*3.4,0,255).astype('uint8')
    patch=ink[y:y+h,x:x+w]
    patch[mask>0]=np.maximum(patch[mask>0],a[mask>0])
    item['note']='上點橫後分讀中框，豎鉤出底，左點後接原拓右下短點。'
    if len(item['paths'])==12:
        item['paths'].append([])
        item['names'].append('右點')
def update(g,item,ink):
    k=int(g['id'][1:3]+g['id'][4:])
    if k not in revisions:return
    block=revisions[k]
    if isinstance(block,str):
        block=dict(enumerate(block.split(),1))
        item['paths']=[None]*len(block)
        item['names']=[None]*len(block)
    x,y,w,h=g['box']
    patch=ink[y:y+h,x:x+w]
    radius=cv.distanceTransform(np.pad((patch>25).astype('uint8'),1),cv.DIST_L2,5)[1:-1,1:-1]
    pts=np.argwhere(radius>0)[:,::-1]
    tree=cKDTree(pts)
    for j,text in block.items():
        i=next(i for i,c in enumerate(text) if c.isdigit())
        name,s=text[:i],text[i:]
        assert len(s)%4==0,(k,j,s)
        p=np.array([[int(s[i:i+2]),int(s[i+2:i+4])] for i in range(0,len(s),4)])*[w/100,h/100]
        t=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]
        series=np.linspace(0,t[-1],max(4,round(t[-1]/1.6)))
        q=np.stack([np.interp(series,t,v) for v in p.T],1)
        d,ix=tree.query(q,k=20)
        neighbors=pts[ix]
        wt=np.exp(-(d*d-d[:,0:1]**2)/10)*radius[neighbors[:,:,1],neighbors[:,:,0]]
        fitted=(neighbors*wt[:,:,None]).sum(1)/wt.sum(1)[:,None]
        z=q+np.clip(fitted-q,-6,6)
        z=np.clip(z,0,[w-1,h-1])
        r=radius[tuple(z.round().astype(int).T[::-1])]
        item['paths'][j-1]=np.c_[z+[x,y],np.maximum(1,r)].round(2).tolist()
        item['names'][j-1]=name
