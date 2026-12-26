from common import *
page=Image.new('RGB',(810,1080),'grey')
for j in range(19):
 a=Image.fromarray(tile(im,*gs[901+j]['box'])).resize((150,150)).convert('RGB')
 d=ImageDraw.Draw(a,'RGBA')
 for z in range(0,150,15):
  for l in ((z,0,z,149),(0,z,149,z)):d.line(l,(200,200,100,90))
  d.text((z,0),str(z*2//3),fill='yellow')
  d.text((0,z),str(z*2//3),fill='yellow')
 page.paste(a,(j%4*200,j//4*200))
page.save('detail.png')
