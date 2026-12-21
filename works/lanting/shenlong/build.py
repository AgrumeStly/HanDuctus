"""Build full-plate index and renderer payload, locally, without network I/O."""
from collections import Counter
from pathlib import Path
import json

import cv2 as cv
import numpy as np

from extract import extract, proof
from directed import update, load
from hashlib import sha256
from local_ink import apply as correct_overlaps

# Contact neighbourhoods in plate pixels. A shared mask does not establish
# historical pen continuity. Only 山峻 offers a derived temporal cut.
contacts = {
    "L04G03": (3539,284,10,True),
    "L17G09": (1602,1233,9,False),
    "L22G10": (915,1267,9,False),
}
variants = {"羣":"群","脩":"修","暎":"映","領":"嶺","悟":"晤","俛":"俯","閒":"間",
            "迹":"跡","攬":"覽","趣":"取","由":"猶"}


def dump(name,data):
    Path(name).write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf8')


def build():
    source,plate,lines,glyphs,owners,alpha = extract()
    timing=load('timing')
    notes=timing['notes']
    index = dict(source=source,lines=lines,strokes=[],derivatives=timing['cuts'])
    ink = dict(source=source,lines=[])
    ids = {g["id"]:k for k,g in glyphs.items()}
    count = Counter()
    time = 0
    pending = {}
    shared = {}

    for i,line in enumerate(lines):
        lid = line["id"]
        line["reviewNote"] = notes[i]
        left,top,w,h = line["box"]
        tile = np.zeros((h,w,4),np.uint8)
        segments = []
        start=timing["times"][line["occurrences"][0]["id"]][0]
        for g in line["occurrences"]:
            key,letter = g["id"],g["text"]
            k = ids[key]
            g["status"] = pending.get(key,"independent")
            count[letter] += 1
            g["repeatIndex"] = count[letter]
            if letter in variants and (letter!="由" or i==24):
                g["readingAlternative"] = variants[letter]
            if key=="L18G06":
                g["readingAlternative"] = "已"
            if key in ("L13G02","L17G09","L21G02","L25G09","L28G08"):
                g["mark"] = "重墨或改筆候選，層序待核"
            if letter=="□":
                g.update(mark="塗墨區，底字未釋，僅顯現表層",role="cancellation")
            x,y,bw,bh = g["box"]
            crop = np.s_[y:y+bh,x:x+bw]
            local = owners[crop]==k
            xy = np.argwhere(local)[:,::-1]+[x,y]
            if key in contacts:
                cx,cy,r,cut = contacts[key]
                nxt = glyphs[k+1]
                # Mask only ink already measured for this pair.
                patch = np.s_[cy-r:cy+r+1,cx-r:cx+r+1]
                take = np.argwhere(np.isin(owners[patch],[k,k+1]))[:,::-1]+[cx-r,cy-r]
                assert len(np.unique(owners[take[:,1],take[:,0]]))==2,key
                shared[key] = take
                g["status"] = pending[nxt["id"]] = "approximate" if cut else "connected-only"
                for entry in (g,nxt):
                    entry["contact"] = [cx,cy,r]
            if "contact" in g:
                cx,cy,r = g["contact"]
                xy = xy[np.abs(xy-[cx,cy]).max(axis=1)>r]
                local[:] = False
                local[xy[:,1]-y,xy[:,0]-x] = True
            # Prepare full glyph pixel sets. Only the shared contacts and the
            # unreadable cancellation keep their previous time masks.
            if key in timing['times']:
                begin,end=timing['times'][key]
                sid=key+'S00'
                seg=dict(id=sid,owners=[key],interval=[begin,end])
                parts=[(seg,xy,None)]
            else:
                assert key=='L25G07'
                from paths import partition
                regions=list(partition(local & (alpha[crop]>=113),xy,np.array([x,y])))
                parts=[(seg,pixels,d) for seg,(_,pixels,d) in
                       zip([s for s in timing['other'] if s['owners']==[key]],regions,strict=True)]
            if key in shared:
                coords=shared[key]
                along=(coords[:,1]-cy) if not cut else (cx-coords[:,0])
                seg=next(s for s in timing["other"] if s['owners'][0]==key)
                parts.append((seg,coords,along-along.min()))
            for seg,pixels,d in parts:
                sid=seg['id']
                index['strokes'].append(dict(id="P"+sid,segments=[seg]))
                px,py=pixels.T
                u,v=px-left,py-top
                a=alpha[py,px]
                red=plate[py,px,2].astype(float)
                tone=np.clip(32+(red-32)*np.square(a/255),12,83).astype(np.uint8)
                tile[v,u]=np.column_stack([tone,tone-3,tone-6,a])
                if d is None:
                    segments.append(dict(id=sid,pixels=v*w+u))
                    continue
                path=np.array(seg["points"])
                begin,end=int(path[0,2]),int(path[-1,2])
                length=np.r_[0,np.linalg.norm(np.diff(path[:,:2],axis=0),axis=1).cumsum()]
                if seg['method']=='contact':
                    d=d*length[-1]/max(1,d.max())
                center=np.rint(np.interp(d,length,path[:,2])).astype(int)
                samples=np.column_stack([v*w+u,np.maximum(begin,center-11),np.minimum(end,center+12),a])
                segments.append(dict(id=sid,samples=samples.ravel().tolist()))
        ink['lines'].append(dict(id=lid,box=line["box"],startMs=start,endMs=end,
                                 rgba=tile.ravel().tolist(),segments=segments))
    correct_overlaps(ink,plate,owners,alpha,glyphs)
    assert sha256(b''.join(bytes(l["rgba"]) for l in ink["lines"])).hexdigest()==timing["rgba"]
    update(index,ink)
    dump("ink.json",ink)
    dump("index.json",index)


if __name__=="__main__":
    build()
