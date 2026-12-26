from pathlib import Path
import numpy as np, cv2 as cv,json
from PIL import Image,ImageDraw
base=Path(__file__).resolve().parent
root=base.parent.parent
def read(p):return json.loads((root/p).read_text('utf8'))
gs={int(g['id'][2])*100+int(g['id'][4:]):g for g in read('index.json')['glyphs'] if g['id'][:3] in ['L06','L07','L08','L09']}
im=np.array(Image.open(root/'plate.jpg').convert('L'))
old=np.array(Image.open(root/'alpha.png').getchannel('A'))
def tile(a,x,y,w,h):return a[y:y+h,x:x+w]
def view(mask,data,pre=''):
 for n in range(6,10):
  page=Image.new('RGB',(1200,700),'#888')
  for j in range(19):
   g=gs[n*100+j+1]; x,y,w,h=g['box'];k=g['id']
   X=j%4*300;Y=j//4*140
   for q,a in enumerate([im,255-mask,255-mask]):
    pic=Image.fromarray(tile(a,x,y,w,h)).resize((100,100)).convert('RGB')
    d=ImageDraw.Draw(pic,'RGBA')
    if q==0:
     for z in range(10,100,10):d.line((z,0,z,99),(255,0,0,65));d.line((0,z,99,z),(255,0,0,65))
    if q==2:
     for l,p in enumerate(data.get(k,g)['paths']):
      path=[((u-x)*100/w,(v-y)*100/h) for u,v,r in p]
      d.line(path,['red','blue','green'][l%3],1)
      d.point(path[0],'orange')
    page.paste(pic,(X+q*100,Y))
   ImageDraw.Draw(page).text((X,Y+103),str(n*100+j+1)+' '+str(len(data.get(k,g)['paths'])),fill='white')
  page.save(base/f'{pre}{n}.png')
if __name__=='__main__':view(old,{})
