from ref import *
import numpy as np
d=json.load(open('data.json',encoding='utf8'))
im=Image.new('RGB',(800,800),'white')
for j,k in enumerate([605,608,615,710,711,712,714,719,713,805,809,818,812,813,814,815]):
 g=gs[k];x,y,w,h=g['box']
 pic=a.crop((x,y,x+w,y+h)).resize((200,200)).convert('RGB')
 p=ImageDraw.Draw(pic,'RGBA')
 for i in range(0,200,20):
  p.line((i,0,i,199),(255,100,100,90));p.line((0,i,199,i),(255,100,100,90))
  p.text((0,i),str(i//2),fill='yellow');p.text((i,0),str(i//2),fill='yellow')
 im.paste(pic,(j%4*200,j//4*200))
im.save('check.png')
