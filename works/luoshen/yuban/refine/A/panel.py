from pathlib import Path
import json,cv2 as cv,numpy as np
from PIL import Image,ImageDraw
root=Path(__file__).resolve().parents[2]
data=json.loads((root/'index.json').read_text('utf8'))
plate=cv.imread(str(root/'plate.jpg'),0)
old=np.array(Image.open(root/'alpha.png').getchannel('A'))
def row(l):return [g for g in data['glyphs'] if g['id'].startswith('L%02d'%l)]
def panel(l,mask,records,name):
    im=Image.new('RGB',(1200,((len(row(l))+4)//5)*246),'#eeeeea')
    draw=ImageDraw.Draw(im)
    for i,g in enumerate(row(l)):
        x,y,w,h=g['box']; u=i%5*240;v=i//5*246
        src=Image.fromarray(plate[y:y+h,x:x+w]).resize((200,200)).convert('RGB')
        im.paste(src,(u,v))
        draw.text((u,v+203),g['id']+' '+str(len(g['paths'])),fill='black')
        im.paste(Image.fromarray(255-mask[y:y+h,x:x+w]).resize((65,65)),(u+175,v+180))
        for j in range(20,200,20):
            draw.point((u+j,v+1),fill='cyan')
            for k in range(20,200,20):draw.point((u+j,v+k),fill='cyan')
        if g['id'] in records:
            for j,path in enumerate(records[g['id']]['paths']):
                pts=[(u+int((a-x)*200/w),v+int((b-y)*200/h)) for a,b,_ in path]
                draw.line(pts,fill=['#ff8655','#ffcf3a'][j%2],width=1)
                draw.ellipse((pts[0][0]-2,pts[0][1]-2,pts[0][0]+2,pts[0][1]+2),fill='aqua')
    im.save(name+str(l)+'.png')
if __name__=='__main__':
    for l in range(1,6):
        panel(l,old,{},'source')
        a=Image.open(root/('proof/L%02d.png'%l));a.thumbnail((1250,1350));a.save('order%d.png'%l)

