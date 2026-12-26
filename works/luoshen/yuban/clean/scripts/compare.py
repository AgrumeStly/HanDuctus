import json
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import numpy as np
P=Path(__file__).resolve().parent
S=P.parent/'pilot_src/repo/works/luoshen/yuban'
old=np.array(Image.open(P.parent/'luoshen_black/package_delivery/alpha.png').getchannel('A'))
base=np.array(Image.open(S/'alpha.png').getchannel('A'))
src=np.array(Image.open(S/'plate.jpg').convert('L'))
clean=np.array(Image.open(P/'package/alpha.png').getchannel('A'))
doc=json.loads((P/'package/index.json').read_text()); olddoc=json.loads((S/'index.json').read_text()); oldby={g['id']:g for g in olddoc['glyphs']}
ids=['L02G01','L02G04','L02G06','L03G05','L03G21','L04G18','L08G17','L08G15','L12G11','L13G19']
try:
 f=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',19); title=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',25)
except:f=title=None
cw=250;ch=190
out=Image.new('RGB',(cw*4,(len(ids)+1)*ch),'white'); d=ImageDraw.Draw(out)
for i,t in enumerate(['Original rubbing (invert)','Old synthetic (rejected)','Source-grounded clean','Change vs v1.2 mask']):
 d.text((i*cw+8,28),t,font=f,fill='#153344')
for j,k in enumerate(ids):
 g=next(g for g in doc['glyphs'] if g['id']==k);x,y,w,h=g['box']; yy=ch*(j+1); d.text((12,yy-4),k,font=f,fill='#153344')
 s=np.s_[y:y+h,x:x+w]
 orig=oldby[k];xx,yy,ww,hh=orig['box']; ref=np.zeros((h,w),bool);ref[yy-y:yy-y+hh,xx-x:xx-x+ww]=base[yy:yy+hh,xx:xx+ww]>=22; own=np.array(Image.open(P/'package/glyphs'/f'{k}.png').getchannel('A')); new=own>=128; prior=np.zeros((h,w),np.uint8);prior[yy-y:yy-y+hh,xx-x:xx-x+ww]=old[yy:yy+hh,xx:xx+ww]
 diff=np.full((h,w,3),255,np.uint8);diff[ref&new]=[22,22,22];diff[ref&~new]=[220,77,76];diff[~ref&new]=[32,145,100]
 for i,img in enumerate([255-src[s],255-prior,255-own,diff]):
  im=Image.fromarray(img).convert('RGB'); im.thumbnail((cw-20,ch-35),Image.Resampling.LANCZOS); im=im.resize((int(im.width*min((cw-20)/im.width,(ch-35)/im.height)),int(im.height*min((cw-20)/im.width,(ch-35)/im.height))),Image.Resampling.NEAREST)
  out.paste(im,(i*cw+(cw-im.width)//2,yy+20+(ch-35-im.height)//2))
 d.line([(0,yy-11),(cw*4,yy-11)],fill='#d6dedf')
out=out.crop((0,0,cw*4,(len(ids)+1)*ch));out.save(P/'comparison.png')
