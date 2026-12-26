from PIL import Image,ImageDraw
import json
d=json.load(open('../baseline.json',encoding='utf8'))
batch=json.load(open('data.json',encoding='utf8'))
m=Image.open('../../alpha.png').getchannel('A')
c=Image.new('RGB',(1200,1200))
for i,id in enumerate([110,117,118,119,213,214,221,301,304,305,307,308,309,310,316,315]):
 g=next(g for g in d['glyphs'] if g['id']=='L%02dG%02d'%divmod(id,100))
 x,y,w,h=g['box']
 a=m.crop((x,y,x+w,y+h)).resize((300,300)).convert('RGB')
 p=ImageDraw.Draw(a)
 for j in range(30,300,30):
    for k in range(30,300,30):p.ellipse((j-1,k-1,j+1,k+1),'#733')
 p.text((0,0),str(id),'orange')
 for j,path in enumerate(batch[g['id']]['paths']):
    pts=[(int((u-x)*300/w),int((v-y)*300/h)) for u,v,_ in path]
    p.line(pts,fill=['red','cyan','orange'][j%3])
    p.text(pts[0],str(j+1),'#9f6')
 c.paste(a,(i%4*300,i//4*300))
c.save('new.png')
