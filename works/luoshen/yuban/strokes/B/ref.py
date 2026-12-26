from PIL import Image,ImageDraw
import json
from pathlib import Path
r=Path('../..')
doc=json.loads((r/'strokes/baseline.json').read_text('utf8'))
gs={int(g['id'][2])*100+int(g['id'][4:]):g for g in doc['glyphs'] if g['id'][2] in '6789'}
a=Image.open(r/'alpha.png').getchannel('A')
im=Image.open(r/'plate.jpg')
if __name__=='__main__':
 for n in range(6,10):
  sheet=Image.new('RGB',(1040,19*42),'white')
  proof=Image.open(r/f'proof/L0{n}.png')
  ref=Image.open(r/f'refine/line{n}.png')
  for j in range(19):
   g=gs[n*100+j+1];x,y,w,h=g['box']
   sheet.paste(im.crop((x,y,x+w,y+h)).resize((40,40)),(0,j*42))
   for l,p in enumerate(g['paths']):
    pic=proof.crop(((l+2)*112,j*130,(l+3)*112,j*130+112)).resize((40,40))
    draw=ImageDraw.Draw(pic)
    f=min(106/w,106/h)*40/112
    z=[(20+(u-x-w/2)*f,20+(v-y-h/2)*f) for u,v,_ in p]
    draw.line(z,'red',2)
    u,v=z[0];draw.ellipse((u-1,v-1,u+1,v+1),'blue')
    sheet.paste(pic,((l+1)*40,j*42))
  sheet.save(f'{n}.png')
  ref.thumbnail((450,500));ref.save(f'r{n}.png')

