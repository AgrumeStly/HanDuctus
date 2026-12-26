from PIL import Image, ImageDraw
from pathlib import Path
import numpy as np, scipy.ndimage as nd, json, contourpy
from collections import Counter
HERE=Path(__file__).resolve().parent
SRC=HERE.parent/'pilot_src/repo/works/luoshen/yuban'
OUT=HERE/'package'
OUT.mkdir(exist_ok=True); (OUT/'glyphs').mkdir(exist_ok=True); (OUT/'raw').mkdir(exist_ok=True); (HERE/'review').mkdir(exist_ok=True)
doc=json.loads((SRC/'index.json').read_text()); a=np.array(Image.open(SRC/'alpha.png').getchannel('A')); plate=np.array(Image.open(SRC/'plate.jpg').convert('L'))
full=np.zeros_like(a); full2=np.zeros((a.shape[0]*2,a.shape[1]*2),np.uint8)
reviewops={}
for pf in (HERE/'review').glob('*.json'):
 if pf.stem not in ('AB','C','D','EF'):continue
 val=json.loads(pf.read_text());items=val if isinstance(val,list) else val['corrections']
 for op in items:reviewops.setdefault(op['id'],[]).append((pf.stem,op))
tailpatches={}
for pf in (HERE/'review').glob('*tails.json'):
 val=json.loads(pf.read_text())
 for p in val.get('patches',[]):
  tailpatches.setdefault(p['id'],[]).append(p)
applied=[]; recovered=[]; tailOwners={}; globalRecovered={}
stats=[]; atlas={'version':1,'width':doc['width'],'height':doc['height'],'glyphs':{}}
def outline(g,raw):
    x,y,w,h=g['box']; yy,xx=np.indices(raw.shape,dtype=float); xx+=x+.5; yy+=y+.5
    near=np.full(raw.shape,np.inf)
    for p in g['paths']:
        q=np.asarray(p,float)
        for u,v in zip(q[:-1],q[1:]):
            d=v[:2]-u[:2]; den=d@d
            if not den:continue
            t=np.clip(((xx-u[0])*d[0]+(yy-u[1])*d[1])/den,0,1)
            dist2=(xx-u[0]-d[0]*t)**2+(yy-u[1]-d[1]*t)**2
            r=u[2]+(v[2]-u[2])*t
            near=np.minimum(near,np.sqrt(dist2)-np.maximum(1,r))
    # Editorial mask already inspected against source; do not widen beyond it.
    # Reject only weak peripheral pixels; retain small/cut tips near reviewed paths.
    mask=(raw>=50)|((raw>=22)&(near<=.75))|((raw>=30)&(nd.uniform_filter((raw>=50).astype(float),3)>.50))
    lbl,n=nd.label(mask,np.ones((3,3))); areas=np.bincount(lbl.ravel()); support=np.bincount(lbl.ravel(),weights=(near<=.5).ravel())
    keep=(areas>=4)|(support>=1);keep[0]=False;mask=keep[lbl]
    # Tiny holes in the solid body are rubbing texture. Never fill a whole counter or broken stroke.
    holes=nd.binary_fill_holes(mask)&~mask; hl,n=nd.label(holes); hs=np.bincount(hl.ravel()); hs[0]=999999
    mask |= (hs[hl]<=2)
    for group,op in reviewops.get(g['id'],[]):
      lab,n=nd.label(mask,np.ones((3,3))); delmask=np.zeros_like(mask)
      seed=op.get('seed_global',op.get('seed'))
      if 'bbox_local' in op:
        a0,b0,a1,b1=op['bbox_local']; bounds=[a0-2,b0-2,a1+2,b1+2]
      elif 'componentBoundsInclusive' in op:
        aa,bb,cc,dd=op['componentBoundsInclusive'];bounds=[aa-x-1,bb-y-1,cc-x+2,dd-y+2]
      elif 'rect' in op:
        aa,bb,cc,dd=op['rect'];bounds=[aa-x,bb-y,cc-x+(1 if group=='D' else 0),dd-y+(1 if group=='D' else 0)]
      else: continue
      lx,ly,rx,ry=bounds
      if seed is not None:
        sx,sy=seed[0]-x,seed[1]-y
        labs=[lab[sy,sx]] if 0<=sx<w and 0<=sy<h and lab[sy,sx] else []
      else:
        labs=np.unique(lab[max(0,ly):min(ry,h),max(0,lx):min(rx,w)]).tolist()
      for k in labs:
        if not k:continue
        ys,xs=np.where(lab==k)
        # Never cut any connected true stroke extending beyond explicit reviewed bounds.
        if xs.min()<lx or xs.max()>=rx or ys.min()<ly or ys.max()>=ry:continue
        delmask|=lab==k
      mask[delmask]=False
      applied.append(dict(id=g['id'],group=group,deleted=int(delmask.sum()),reason=op['reason'],proposal=op))

    # Subpixel fairing only: interpolation / Gaussian sigma .29 source px.
    padded=np.pad(mask.astype(float),3)
    z=nd.zoom(padded,4,order=1,grid_mode=True,mode='grid-constant')
    z=nd.gaussian_filter(z,1.1)
    # Marching squares, no estimated strokes alter contour. SVG exact even-odd.
    test=(z[12:12+4*h,12:12+4*w]>=.5).astype(np.uint8)*255
    aa_test=np.asarray(Image.fromarray(test).resize((w,h),Image.Resampling.BOX))
    for jj,ii in np.argwhere(mask&(aa_test==0)):
       z[12+4*jj+1:12+4*jj+3,12+4*ii+1:12+4*ii+3]=1
    c=contourpy.contour_generator(z=z,line_type='Separate')
    contours=c.lines(.5); paths=[]
    for path in contours:
        p=(path+.5)/4-3+np.array([x,y])
        if len(p)<4:continue
        # Closed polyline: close carefully, keep original sampled curvature.
        if np.linalg.norm(p[0]-p[-1])>1e-6: continue
        paths.append('M'+' L'.join(f'{u:.3f},{v:.3f}' for u,v in p[:-1])+' Z')
    alpha4=(z[12:12+4*h,12:12+4*w]>=.5).astype(np.uint8)*255
    aa=np.asarray(Image.fromarray(alpha4).resize((w,h),Image.Resampling.BOX)); aa2=np.asarray(Image.fromarray(alpha4).resize((2*w,2*h),Image.Resampling.BOX))
    return mask,aa,aa2,' '.join(paths),near
def savealpha(path,a):
  rgba=Image.new('RGBA',(a.shape[1],a.shape[0])); rgba.putalpha(Image.fromarray(a));rgba.save(path)
for g in doc['glyphs']:
    k=g['id'];x,y,w,h=g['box'];raw=a[y:y+h,x:x+w].copy()
    if k in tailpatches:
        tails=tailpatches[k]
        ox,oy,ow,oh=g['box']
        for tail in tails: assert g['box']==tail['oldBox'],(k,tail)
        X=min([ox]+[t['newBox'][0] for t in tails]);Y=min([oy]+[t['newBox'][1] for t in tails])
        W=max([ox+ow]+[t['newBox'][0]+t['newBox'][2] for t in tails])-X;H=max([oy+oh]+[t['newBox'][1]+t['newBox'][3] for t in tails])-Y
        raw2=np.zeros((H,W),np.uint8);raw2[oy-Y:oy-Y+oh,ox-X:ox-X+ow]=raw
        for tail in tails:
          for xx,yy in tail['added_source_pixels']:
            assert a[yy,xx]==0 and plate[yy,xx]>=tail.get('threshold_original_gray',125)
            assert X<=xx<X+W and Y<=yy<Y+H
            if (xx,yy) in globalRecovered: assert globalRecovered[xx,yy]==k,(k,globalRecovered[xx,yy],xx,yy)
            globalRecovered[xx,yy]=k
            raw2[yy-Y,xx-X]=255
          n=tail.get('target_stroke_index_0based')
          if n is not None and not tail.get('route_edits'):
            for xx,yy in tail['added_source_pixels']:
              target=n
              for rep in tail.get('additional_boundary_repairs',[]):
                rr=rep['roi']
                if rr[0]<=xx<rr[2] and rr[1]<=yy<rr[3]:target=rep['target_stroke_number_1based']-1
              tailOwners.setdefault(k,[]).append([xx,yy,target])
          for piece in tail.get('pieces',[]):
            n2=piece.get('route_edit',{}).get('target_stroke_index_0based',piece.get('target_stroke_index_0based'))
            if n2 is not None:
              for xx,yy in piece.get('added_source_pixels',[]):tailOwners.setdefault(k,[]).append([xx,yy,n2])
          if tail.get('route_edits'):
            for ed in tail['route_edits']:
              ni=ed['target_stroke_index_0based']
              if ed['operation']=='append':g['paths'][ni].extend(ed['append_path_points'])
              elif ed['operation']=='prepend':g['paths'][ni]=ed['prepend_path_points']+g['paths'][ni]
              elif ed['operation']=='replace_tail':g['paths'][ni]=g['paths'][ni][:ed['replace_from_index']]+ed['replacement_path_points']
              else:assert ed['operation']=='ownership'
          if n is not None and tail.get('replace_path_points') and not tail.get('route_edits'):
            assert g['paths'][n][-1]==tail['old_route_end'],(k,n)
            g['paths'][n]=tail['replace_path_points']
          if n is not None and tail.get('append_path_points') and not tail.get('route_edits'):
            assert g['paths'][n][-1]==tail['old_route_end'],(k,n)
            g['paths'][n].extend(tail['append_path_points'])
          if n is not None and tail.get('prepend_path_points') and not tail.get('route_edits'):
            assert g['paths'][n][0]==tail['old_route_start'],(k,n)
            g['paths'][n]=tail['prepend_path_points']+g['paths'][n]
          recovered.append(dict(id=k,count=len(tail['added_source_pixels']),oldBox=tail['oldBox'],newBox=tail['newBox'],targetStroke=n))
        raw=raw2;x,y,w,h=X,Y,W,H; g['box']=[x,y,w,h]
    if not g['paths']:
        atlas['glyphs'][k]={'status':'missing','box':g['box'],'d':''}; continue
    m,aa,aa2,d,near=outline(g,raw)
    full[y:y+h,x:x+w]=np.maximum(full[y:y+h,x:x+w],aa)
    full2[y*2:(y+h)*2,x*2:(x+w)*2]=np.maximum(full2[y*2:(y+h)*2,x*2:(x+w)*2],aa2)
    savealpha(OUT/'glyphs'/f'{k}.png',aa)
    (OUT/'raw'/f'{k}.raw').write_bytes(aa.tobytes())
    atlas['glyphs'][k]={'box':g['box'],'d':d,'char':g['char']}
    ref=raw>=22; rr=aa>=128; inter=(ref&rr).sum(); union=(ref|rr).sum()
    stats.append(dict(id=k,char=g['char'],iou=round(inter/union,5),ref=int(ref.sum()),clean=int(rr.sum()),removed=int((ref&~rr).sum()),added=int((~ref&rr).sum()),strongLost=int(((raw>=120)&~rr).sum())))
savealpha(OUT/'alpha.png',full);savealpha(OUT/'ink@2x.png',full2)
Image.fromarray(255-full2).save(HERE/'clean_full_2x.png')
(OUT/'glyphs.json').write_text(json.dumps(atlas,ensure_ascii=False,separators=(',',':'))+'\n')
(OUT/'index.json').write_text(json.dumps(doc,ensure_ascii=False,separators=(',',':'))+'\n')
(OUT/'tail-owners.json').write_text(json.dumps(tailOwners,separators=(',',':')))
(OUT/'tail-recovery.json').write_text(json.dumps(recovered,ensure_ascii=False,indent=1))
(OUT/'applied-review.json').write_text(json.dumps(applied,ensure_ascii=False,indent=1))
(OUT/'metrics.json').write_text(json.dumps(stats,ensure_ascii=False,indent=1))
# Every position visible in contact sheet (each line independently, inverted original, alpha and cleaned)
for line in range(1,14):
  glyphs=[g for g in doc['glyphs'] if int(g['id'][1:3])==line]
  cols=4; tilew=300;tileh=112
  img=Image.new('RGB',(cols*tilew,((len(glyphs)+cols-1)//cols)*tileh),'white');draw=ImageDraw.Draw(img)
  for i,g in enumerate(glyphs):
    x,y,w,h=g['box']; X=(i%cols)*tilew;Y=(i//cols)*tileh; draw.text((X+3,Y+1),g['id'],fill='black')
    for n,b in enumerate((255-plate[y:y+h,x:x+w],255-a[y:y+h,x:x+w],255-full[y:y+h,x:x+w])):
      im=Image.fromarray(b);im.thumbnail((94,92));img.paste(im,(X+n*99+(99-im.width)//2,Y+18+(92-im.height)//2))
  img.save(HERE/'review'/f'L{line:02d}.png')
print('glyphs',len(stats),'min/median iou',min(q['iou'] for q in stats),np.median([q['iou'] for q in stats]),'strongLost',sum(q['strongLost'] for q in stats),'top changes',sorted(stats,key=lambda q:q['iou'])[:6])
