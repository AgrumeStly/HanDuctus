"""Merge the individually reviewed signatures, preserving the previous alpha plane."""
from pathlib import Path
import sys,json,math
from collections import Counter
from PIL import Image
import numpy as np
d=Path(__file__).resolve().parent
root=d.parent
def read(p):return json.loads(p.read_text('utf-8-sig'))
def write(p,v):p.write_text(json.dumps(v,ensure_ascii=False,separators=(',',':'))+'\n','utf8')
doc=read(d/'baseline.json')
ink=np.array(Image.open(d/'baseline.png').getchannel('A'))
source=np.array(Image.open(root/doc['image']).convert('L'))
reviewed={}
trial='--partial' in sys.argv
for abc,lines in [('A',range(1,6)),('B',range(6,10)),('C',range(10,14))]:
    f=d/abc/'data.json'
    if trial and not f.exists():continue
    batch=read(f)
    expected={g['id'] for g in doc['glyphs'] if int(g['id'][1:3]) in lines and g['paths']}
    assert batch.keys()<=expected
    if not trial:assert batch.keys()==expected,(abc,expected-batch.keys())
    reviewed.update(batch)
if not trial:assert len(reviewed)==243
corrections=read(d/'corrections.json') if (d/'corrections.json').exists() else {}
records=['字位\t釋字\t序號\t筆畫\t起點X\t起點Y\t終點X\t終點Y\t貼墨率\t方向檢查']
changes=Counter()
for g in doc['glyphs']:
    key=g['id']
    g['names']=[]
    if key not in reviewed:continue
    item=reviewed[key]
    x,y,w,h=g['box']
    from editor import update,restore_dot
    restore_dot(g,item,ink,source)
    update(g,item,ink)
    before=g['paths']
    names,paths=item['names'],item['paths']
    assert len(names)==len(paths)>0 and item['note'].strip(),key
    for edit in corrections.get(key,[]):
        i=edit['n']-1
        if 'name' in edit:names[i]=edit['name']
        if 'reverse' in edit:paths[i].reverse()
        if 'path' in edit:paths[i]=edit['path']
        if 'note' in edit:item['note']+=edit['note']
    changes['pathEdits']+=paths!=before
    changes['countEdits']+=len(paths)!=len(before)
    g.update(paths=paths,names=names,strokeNote=item['note'])
    for j,(name,p) in enumerate(zip(names,paths),1):
        assert name.strip() and name not in ('筆畫','筆段','?','？'),(key,j,name)
        assert len(p)>=2 and any(a[:2]!=p[0][:2] for a in p),(key,j)
        assert all(x<=u<=x+w and y<=v<=y+h and 0<r<max(w,h) for u,v,r in p),(key,j)
        q=np.array(p)[:,:2]
        arc=np.r_[0,np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))]
        steps=np.linspace(0,arc[-1],max(4,math.ceil(arc[-1])+1))
        u,v=np.rint([np.interp(steps,arc,t) for t in q.T]).astype(int)
        rate=(ink[np.clip(v,y,y+h-1),np.clip(u,x,x+w-1)]>35).mean()
        X,Y=q[0];U,V=q[-1]
        dx,dy=U-X,V-Y
        label=name.lstrip('短長小平斜殘')
        flag=''
        if ((label=='橫' and (dx<=0 or abs(dy)>abs(dx))) or
            (label=='豎' and (dy<=0 or abs(dx)>abs(dy))) or
            (label=='撇' and (dx>1 or dy<0)) or
            (label=='捺' and (dx<0 or dy< -2)) or
            (label=='提' and (dx<=0 or dy>=0))):
            flag='查方向'
        if rate<.4:flag+='查離墨'
        records.append('\t'.join(map(str,[key,g['char'],j,name,X,Y,U,V,round(rate,3),flag])))
        changes['flags']+=bool(flag)
print(len(reviewed),'glyphs',len(records)-1,'strokes',changes)
if not trial:
    out=Image.new('RGBA',(doc['width'],doc['height']))
    out.putalpha(Image.fromarray(ink))
    out.save(root/'alpha.png')
    import cv2 as cv
    gallery=np.full((21*84,13*84),240,np.uint8)
    for g in doc['glyphs']:
        if not g['paths']:continue
        x,y,w,h=g['box']
        u,v=(13-int(g['id'][1:3]))*84,(int(g['id'][-2:])-1)*84
        gallery[v:v+84,u:u+84]=255
        sw,sh=round(w*80/max(w,h)),round(h*80/max(w,h))
        u+=(84-sw)//2
        v+=(84-sh)//2
        gallery[v:v+sh,u:u+sw]=255-cv.resize(ink[y:y+h,x:x+w],(sw,sh),interpolation=cv.INTER_AREA)
    Image.fromarray(gallery).save(root/'grid.png')
    write(root/'index.json',doc)
(d/'strokes.tsv').write_text('\n'.join(records)+'\n','utf8')
