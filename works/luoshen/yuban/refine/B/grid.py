from common import *
for i in range(6,10):
 page=Image.new('RGB',(1000,800),'gray')
 for j in range(19):
  a=Image.fromarray(tile(im,*gs[i*100+j+1]['box'])).resize((200,200)).convert('RGB')
  d=ImageDraw.Draw(a,'RGBA')
  for z in range(0,200,20):
   for l in ((z,0,z,199),(0,z,199,z)):d.line(l,(255,90,90,85))
   d.text((z,0),str(z//2),fill=(255,255,0,200))
   d.text((0,z),str(z//2),fill=(255,255,0,200))
  page.paste(a,(j%5*200,j//5*200))
 page.save(f'g{i}.png')
