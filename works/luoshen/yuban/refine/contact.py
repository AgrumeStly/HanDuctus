"""Top of each pair is the rubbing, bottom the retained character."""
from pathlib import Path
from PIL import Image,ImageDraw
import json,sys
import numpy as np
root=Path(__file__).resolve().parent
src=Image.open(root.parent/'plate.jpg').convert('L')
base=root.parent if '--final' in sys.argv else root
a=Image.open(base/'alpha.png').getchannel('A')
d=json.loads((base/'index.json').read_text('utf8'))
for line in range(1,14):
    gs=[g for g in d['glyphs'] if g['id'].startswith(f'L{line:02}')]
    page=Image.new('RGB',(7*145,3*282),'#ece9e2')
    draw=ImageDraw.Draw(page)
    for j,g in enumerate(gs):
        x,y,w,h=g['box']
        box=(x,y,x+w,y+h)
        for k,pic in enumerate([src.crop(box),Image.fromarray(255-np.asarray(a.crop(box)))]):
            l=j%7*145;t=j//7*282
            width,height=round(128*w/max(w,h)),round(128*h/max(w,h))
            page.paste(pic.resize((width,height)),(l+(145-width)//2,t+130*k+(128-height)//2))
            draw.text((l+7,t+260),g['id']+' / '+str(len(g['paths'])),fill='black')
    page.save(root/f'line{line}.png')

