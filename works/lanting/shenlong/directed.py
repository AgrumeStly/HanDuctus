"""Replace provisional time masks using plate-specific directed waypoints."""
import json
from pathlib import Path
import cv2 as cv
import numpy as np
from scipy.ndimage import percentile_filter
from scipy.spatial import cKDTree

def load(name):
    return json.loads(Path(name+'.json').read_text(encoding='utf8'))

def read_routes():
    result={}
    for raw in Path('routes.txt').read_text(encoding='utf8').splitlines():
        if not raw or raw.startswith('#'): continue
        left,_,note=raw.partition(':')
        code,letter,*words=left.split()
        key='L'+code[:2]+'G'+code[2:]
        assert key not in result and words,key
        if words==['@']:words=[]
        for w in words:assert len(w)%2==0 and len(w)>=4,(key,w)
        result[key]=(letter,words,note)
    return result

def trace(word, box, field, refine):
    x,y,w,h=box
    p=np.array([int(c,21) for c in word]).reshape(-1,2)
    p=np.rint(p*[(w-1)/20,(h-1)/20]).astype(int)
    # Snap small transcription offsets to nearby dark ridges only.
    for v in p:
        i,j=v
        yy,xx=np.mgrid[max(0,j-4):min(h,j+5),max(0,i-4):min(w,i+5)]
        score=field[yy,xx]-.19*((xx-i)**2+(yy-j)**2)
        k=score.argmax()
        v[:]=[xx.flat[k],yy.flat[k]]
    p=p[np.r_[True,np.any(np.diff(p,axis=0)!=0,axis=1)]]
    assert len(p)>1,(word,box)
    if refine:
        # Fit intermediate knots to the local ink while keeping the hand-entered
        # order. Use a soft tether to the guide and penalise sudden changes in
        # its displacement. Never turn a gap into visible ink.
        s=np.r_[0,np.linalg.norm(np.diff(p,axis=0),axis=1).cumsum()]
        grid=np.unique(np.r_[s,np.arange(0,s[-1],3)])
        seed=np.stack([np.interp(grid,s,v) for v in p.T],axis=1)
        delta=np.zeros_like(seed)
        dy,dx=np.mgrid[-16:17:2,-16:17:2]
        offsets=np.stack([dx.ravel(),dy.ravel()],1)
        trial=np.rint(seed[:,None]+offsets).astype(int)
        u,v=trial.transpose(2,0,1)
        reward=field[v.clip(0,h-1),u.clip(0,w-1)]
        score=np.minimum(reward,5)+8*(reward>0)-.037*(offsets**2).sum(1)
        score[(u<0)|(u>=w)|(v<0)|(v>=h)]=-1e4
        for _ in range(4):
            adjacent=(np.vstack([delta[0],delta[:-1]])+np.vstack([delta[1:],delta[-1]]))/2
            cost=score-.047*((offsets[None]-adjacent[:,None])**2).sum(2)
            delta=.6*offsets[cost.argmax(1)]+.4*adjacent
        corrected=cv.approxPolyDP(np.rint(seed+delta).astype(np.float32),1.0,False).reshape(-1,2).astype(int)
        if len(corrected)>1:
            p=corrected
        # Re-centre only locally, do not seek an unrelated far-away stroke.
        on_ink=np.argwhere(field>0)[:,::-1]
        dist,ids=cKDTree(on_ink).query(p)
        p[dist<8]=on_ink[ids[dist<8]]
        if len(np.unique(p,axis=0))>1:
            p=p[np.r_[True,np.any(np.diff(p,axis=0)!=0,axis=1)]]
        else:
            p=corrected if len(corrected)>1 else np.rint(seed[[0,-1]]).astype(int)
    d=np.r_[0,np.linalg.norm(np.diff(p,axis=0),axis=1).cumsum()]
    u=np.linspace(0,d[-1],int(d[-1])+2)
    dense=np.stack([np.interp(u,d,c) for c in p.T],axis=1)
    radius=field[tuple(np.rint(dense).astype(int).T[::-1])]
    radius=percentile_filter(radius,40,size=15,mode='nearest').clip(1.65,13)
    return p+[x,y], d,u,dense,radius

def calibrated(nodes,box):
    vals=np.asarray(nodes,float)
    points=vals[:,:2].astype(int)
    d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(points,axis=0),axis=1))]
    u=np.linspace(0,d[-1],int(d[-1])+2)
    curve=np.stack([np.interp(u,d,v) for v in points.T],axis=1)-box[:2]
    return points,d,u,curve,np.interp(u,d,vals[:,2])


def events(paths,xy,alpha):
    # Local minima in travelled distance separate outbound and returning
    # passes even within one pen-down. Collapse adjacent samples of one pass.
    passes=[]
    pixels=cKDTree(xy)
    for j,(_,d,u,curve,width) in enumerate(paths):
        tree=cKDTree(curve)
        r,k=tree.query(xy)
        near=tree.sparse_distance_matrix(pixels,float(width.max()+.45),output_type='coo_matrix')
        i,q=near.row,near.col
        hit=near.data<width[i]+.45
        order=np.lexsort((i[hit],q[hit]))
        i,q,rad=i[hit][order],q[hit][order],near.data[hit][order]
        if not len(q):
            passes.append((j,u[k],r,width[k]))
            continue
        # Group consecutive contact intervals per pixel. Ignore one-sample
        # interruptions due to quantisation. Keep all distinct return visits.
        group=np.cumsum(np.r_[True,(np.diff(q)!=0)|(np.diff(i)>2)])
        rank=np.lexsort((rad,group))
        best=rank[np.r_[True,np.diff(group[rank])!=0]]
        i,q,rad=i[best],q[best],rad[best]
        seq=np.arange(len(q))
        visit=seq-np.maximum.accumulate(np.where(np.r_[True,np.diff(q)!=0],seq,0))
        for n in range(visit.max()+1):
            active=visit==n
            rr=r.copy() if n==0 else np.full_like(r,1e5)
            ii=k.copy()
            rr[q[active]]=rad[active]
            ii[q[active]]=i[active]
            passes.append((j,u[ii],rr,width[ii]))
    dist=np.stack([p[2] for p in passes])
    widths=np.stack([p[3] for p in passes])
    # A brush can narrow at an edge but cannot extend indefinitely along a branch.
    weight=np.maximum(0,1-(dist/(widths+.45))**2)**.65
    miss=weight.sum(0)==0
    weight[(dist-.18*widths).argmin(0)[miss],np.where(miss)[0]]=1
    # Earlier wet ink takes a larger share, modulated by individual support.
    starts=np.cumsum(weight>0,axis=0)==1
    # Give the first pass a coherent core, retaining later contrast.
    weight*=np.where(starts,2.45,1.)
    total=np.rint(weight.cumsum(0)/weight.sum(0)*alpha).astype(int)
    amounts=np.diff(total,axis=0,prepend=0)
    assert np.array_equal(amounts.sum(0),alpha)
    return [(p[0],p[1],a) for p,a in zip(passes,amounts)]

def update(index,ink):
    Path('order').mkdir(exist_ok=True)
    routes=read_routes()
    refs=load('reference')
    anchors=load('opening')
    for line in Path('details.txt').read_text(encoding='utf8').splitlines():
        if not line:continue
        code,parts=line.split(' ',1)
        key='L'+code[:2]+'G'+code[2:]
        assert key not in anchors
        x,y,w,h=next(g['box'] for row in index['lines'] for g in row['occurrences'] if g['id']==key)
        def decode(knot):
            i,j,r=map(float,knot.split(','))
            return [x+round(i*(w-1)/50),y+round(j*(h-1)/50),r*min(w,h)/50]
        anchors[key]=[[decode(k) for k in p.split()] for p in parts.split(' / ')]
    photo=cv.imread('LantingXu.jpg')
    steps={s['id']:s for p in index['strokes'] for s in p['segments']}
    strokes=[]
    rows=[]
    records=[]
    for line,tile in zip(index['lines'],ink['lines']):
        lx,ly,w,h=tile['box']
        rgba=np.array(tile['rgba'],np.uint8).reshape(h,w,4)
        masks=[]
        panels=[]
        for g in line['occurrences']:
            key=g['id']
            orig=[m for m in tile['segments'] if m['id'].startswith(key+'S')]
            regular=[m for m in orig if len(steps[m['id']]['owners'])==1]
            shared=[m for m in orig if len(steps[m['id']]['owners'])>1]
            def retain(m):
                s=steps[m['id']]
                strokes.append(dict(id='P'+s['id'],segments=[s]))
                masks.append(m)
            if key not in routes:
                assert g['text']=='□',key
                for m in orig: retain(m)
                g['orderReview']='unresolved'
                records.append([key,g['text'],len(orig),0,steps[orig[0]['id']]['points'][0][2],
                                steps[orig[-1]['id']]['points'][-1][2],'未釋塗墨，保留舊分段','','unresolved','未核'])
                continue
            letter,words,note=routes.pop(key)
            assert letter==g['text'],key
            g.update(orderReview='plate-guided',orderNote=note,reference=refs.get(letter))
            assert len(regular)==1 and 'pixels' in regular[0],key
            a,b=steps[regular[0]['id']]['interval']
            ids=regular[0]['pixels']
            alpha=rgba.reshape(-1,4)[ids,3].astype(int)
            x,y,bw,bh=g['box']
            xy=np.column_stack([ids%w+lx-x,ids//w+ly-y])
            layer=np.zeros((bh,bw),np.uint8)
            layer[tuple(xy.T[::-1])]=alpha
            field=cv.distanceTransform(np.pad((layer>90).astype('uint8'),1),cv.DIST_L2,5)[1:-1,1:-1]
            if key in anchors:
                assert not words,key
                paths=[calibrated(p,g['box']) for p in anchors[key]]
                g['orderReview']='source-anchored'
            else:
                assert words,key
                paths=[trace(word,g['box'],field,True) for word in words]
            chunks=events(paths,xy,alpha)
            yx=np.rint(np.vstack([t[3] for t in paths])).astype(int)[:,::-1]
            g['offInkFraction']=round(float((layer[tuple(yx.T)]==0).mean()),3)
            g['reviewFlags']=[] if g['offInkFraction']<=.08 else ['導線離墨待修']
            gap=min(29,(b-a)//(6*len(paths)))
            effort=np.array([d[-1]+12+2*len(d) for _,d,*_ in paths])
            bounds=np.rint(np.r_[0,effort.cumsum()]/effort.sum()*(b-a-gap*(len(paths)-1))).astype(int)+a+np.arange(len(paths)+1)*gap
            seen=np.zeros(len(ids),int)
            panel=[photo[y:y+bh,x:x+bw]]
            for j,(points,d,*_) in enumerate(paths):
                t0,t1=int(bounds[j]),int(bounds[j+1]-gap)
                effort=d+np.arange(len(d))*2
                ticks=t0+np.rint(effort/effort[-1]*(t1-t0)).astype(int)
                assert (np.diff(ticks)>0).all(),key
                sid=f'{key}S{j+1:02}'
                batches=[]
                for owner,u,amount in chunks:
                    if owner!=j:continue
                    mask=amount>0
                    t=np.rint(np.interp(u[mask],d,ticks)).astype(int)
                    batches.append(np.column_stack([ids[mask],t,amount[mask]]))
                    seen+=mask
                pix,arrival,inc=np.vstack(batches).T
                assert len(pix),(key,j)
                order=np.lexsort((arrival,pix))
                left=order[:-1][np.diff(pix[order])==0]
                right=order[1:][np.diff(pix[order])==0]
                lo,hi=np.maximum(t0,arrival-7),np.minimum(t1,arrival+8)
                mid=(arrival[left]+arrival[right])//2
                hi[left]=np.minimum(hi[left],mid)
                lo[right]=np.maximum(lo[right],mid)
                assert (hi>lo).all(),(key,j)
                samples=np.column_stack([pix,lo,hi,inc]).ravel().tolist()
                if len(samples)<120:
                    g['reviewFlags'].append('小墨段'+str(j+1))
                seg=dict(id=sid,owners=[key],method=g['orderReview'],points=np.column_stack([points,ticks]).tolist())
                strokes.append(dict(id='P'+sid,segments=[seg]))
                masks.append(dict(id=sid,samples=samples))
                # Cumulative storyboard. Blue is this pen-down, red marks release.
                frame=np.full((bh,bw,3),249,np.uint8)
                frame[tuple(xy[seen>0].T[::-1])]=[68,62,57]
                sel=np.isin(ids,samples[::4])
                frame[tuple(xy[sel].T[::-1])]=[175,100,0]
                cv.circle(frame,points[-1]-[x,y],2,(0,0,240),-1)
                panel.append(frame)
            for m in shared:retain(m)
            g['multiplePassPixels']=int((seen>1).sum())
            records.append([key,letter,len(paths),g['multiplePassPixels'],a,b,note,g['offInkFraction'],g['orderReview'],','.join(g['reviewFlags'])])
            cells=[]
            for i,img in enumerate(panel):
                cell=cv.resize(img,(94,94))
                cv.putText(cell,str(i) if i else key,(0,11),0,.34,(0,0,190))
                cells.append(cell)
            panels.append(np.hstack(cells))
        tile['segments']=masks
        summed=np.zeros(w*h,int)
        for m in masks:
            q=np.asarray(m['samples']).reshape(-1,4)
            np.add.at(summed,q[:,0],q[:,3])
        assert np.array_equal(summed,rgba[:,:,3].ravel())
        count=len(line['occurrences'])-sum(g['text']=='□' for g in line['occurrences'])
        anchored=sum(g['id'] in anchors for g in line['occurrences'])
        flagged=sum(bool(g.get('reviewFlags')) for g in line['occurrences'])
        rows.append(f"|{line['id']}|{count}|{anchored}|{count-anchored}|{flagged}|{len(line['occurrences'])-count}|{len(masks)}|{tile['startMs']}–{tile['endMs']}|{line['reviewNote']}|")
        if panels:
            width=max(t.shape[1] for t in panels)
            cv.imwrite('order/'+line['id']+'.png',np.vstack([cv.copyMakeBorder(t,0,2,0,width-t.shape[1],0,value=(232,232,232)) for t in panels]))
    assert not routes,routes
    for start in range(1,29,4):
        sheets=[cv.resize(cv.imread('order/L%02d.png'%n),None,fx=.48,fy=.48,interpolation=cv.INTER_AREA)
                for n in range(start,start+4)]
        full=max(p.shape[1] for p in sheets)
        cv.imwrite('order/sheet%02d.png'%start,np.vstack([cv.copyMakeBorder(p,0,0,0,full-p.shape[1],0,value=(245,245,245)) for p in sheets]))
    index['strokes']=strokes
    Path('coverage.md').write_text('# 逐字筆路校訂\n\n原圖定點含人工估寬，導線擬合為對圖粗標後自動推定，兩者均未核定。警示為其子集，詳見 [逐字清單](order/records.tsv)。塗抹未釋，另計。\n\n|行|字|原圖定點|導線擬合|警示|塗墨待核|段|毫秒|疑點|\n|---|---:|---:|---:|---:|---:|---:|---|---|\n'+'\n'.join(rows)+'\n',encoding='utf8')
    Path('order/records.tsv').write_text('字次\t字\t導線\t多次像素\t起\t止\t判讀\t離墨率\t方式\t待核\n'+''.join('\t'.join(map(str,r))+'\n' for r in records),encoding='utf8')
    print('guided',sum(r[-2]!='unresolved' for r in records),'segments',len(strokes),'multi',sum(r[3] for r in records))


