"""Integrate three reviewed batches by stable occurrence ID. Run from any directory."""
from pathlib import Path
import argparse,json,math
import cv2 as cv
import numpy as np
from PIL import Image
from edge_restore import restore
root=Path(__file__).resolve().parent
base=root.parent
def load(p):return json.loads(p.read_text('utf-8-sig'))
def dump(p,obj):p.write_text(json.dumps(obj,ensure_ascii=False,separators=(',',':'))+'\n','utf8')
def prepare(partial=False,write=False):
    d=load(root/'base/index.json')
    alpha=np.array(Image.open(root/'base/alpha.png').getchannel('A'))
    before=alpha.copy()
    metadata={}
    for name,lines in [('A',range(1,6)),('B',range(6,10)),('C',range(10,14))]:
        folder=root/name
        if partial and not all((folder/p).exists() for p in ['data.json','mask.png']):continue
        edits=load(folder/'data.json')
        layer=np.asarray(Image.open(folder/'mask.png'))
        assert layer.shape==alpha.shape,(name,layer.shape)
        subset=[g for g in d['glyphs'] if int(g['id'][1:3]) in lines]
        need={g['id'] for g in subset if g['char']!='□'}
        if not partial:assert need==set(edits),(name,need-set(edits),set(edits)-need)
        for g in subset:
            key=g['id']
            if key not in edits:continue
            v=edits[key]
            assert v['note'].strip() and type(v['uncertain'])==bool,key
            x,y,w,h=g['box']
            cut=np.s_[y:y+h,x:x+w]
            assert layer[cut].any(),key
            alpha[cut]=layer[cut]
            metadata[key]=dict(revised=g['paths']!=v['paths'],batch=name)
            g.update(paths=v['paths'],note=v['note'].strip(),uncertain=v['uncertain'])
            g['review']='逐字覆核，局部存疑' if g['uncertain'] else '逐字覆核，筆序推定'
            restore(g,alpha)
    if not partial:assert len(metadata)==243
    if (root/'final_pass.py').exists():
        from final_pass import adjust
        adjust(d,alpha)
    cover=np.zeros_like(alpha)
    gallery=np.full((21*84,13*84),240,np.uint8)
    for g in d['glyphs']:
        key=g['id']
        x,y,w,h=g['box']
        assert 0<=x<x+w<=d['width'] and 0<=y<y+h<=d['height'],key
        box=np.s_[y:y+h,x:x+w]
        cover[box]+=1
        tile=alpha[box]
        if g['char']=='□':
            assert not tile.any() and not g['paths']
            g['review']='拓片缺位，未補畫'
        else:
            assert tile.any() and g['paths'],key
            for n,p in enumerate(g['paths']):
                assert len(p)>=2 and any(a[:2]!=p[0][:2] for a in p), (key,n)
                for u,v,r in p:
                    assert x-1<=u<=x+w+1 and y-1<=v<=y+h+1 and 0<r<=max(w,h),(key,n,u,v,r,g['box'])
        i,j=int(key[1:3]),int(key[-2:])
        u,v=(13-i)*84,(j-1)*84
        gallery[v:v+84,u:u+84]=255
        scale=80/max(w,h)
        sw,sh=round(w*scale),round(h*scale)
        u+=(84-sw)//2;v+=(84-sh)//2
        gallery[v:v+sh,u:u+sw]=255-cv.resize(tile,(sw,sh),interpolation=cv.INTER_AREA)
    assert not np.any((alpha>0)&(cover!=1))
    print('Reviewed',len(metadata),'revised (batch)',sum(a['revised'] for a in metadata.values()),'uncertain',sum(g.get('uncertain',False) for g in d['glyphs']))
    print('alpha support removed/restored',np.count_nonzero((before>20)&(alpha<=20)),np.count_nonzero((before<=20)&(alpha>20)))
    out=base if write else root
    im=Image.new('RGBA',(d['width'],d['height']))
    im.putalpha(Image.fromarray(alpha));im.save(out/'alpha.png')
    Image.fromarray(gallery).save(out/'grid.png')
    dump(out/'index.json',d)
if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--partial',action='store_true')
    parser.add_argument('--write',action='store_true')
    args=parser.parse_args()
    assert not (args.partial and args.write)
    prepare(args.partial,args.write)

