import json,sys
from pathlib import Path
from PIL import Image,ImageDraw
import numpy as np
root=Path(__file__).resolve().parent
gs={int(g['id'][1:3]+g['id'][4:]):g for g in json.loads((root.parent/'index.json').read_text('utf8'))['glyphs']}
src=Image.open(root.parent/'plate.jpg')
a=Image.open(root.parent/'alpha.png').getchannel('A')
keys=list(map(int,sys.argv[1:]))
sheet=Image.new('RGB',(1000,222*((len(keys)+4)//5)),'white')
for i,n in enumerate(keys):
    g=gs[n]
    x,y,w,h=g['box']
    box=(x,y,x+w,y+h)
    img=src.crop(box).resize((198,198)).convert('RGB')
    d=ImageDraw.Draw(img,'RGBA')
    for j in range(0,200,20):
        d.line((j,0,j,199),fill=(253,102,80,93));d.line((0,j,199,j),fill=(253,102,80,93))
    u,v=i%5*200,i//5*222
    sheet.paste(img,(u,v));ImageDraw.Draw(sheet).text((u+4,v+200),str(n),fill='black')
sheet.save(root/'detail.png')


