from PIL import Image, ImageDraw
import json
from pathlib import Path
b=Path(__file__).resolve().parent
im=Image.open(b.parent/'plate.jpg').convert('RGB')
d=json.loads((b/'base/index.json').read_text(encoding='utf8'))
out=Image.new('RGB',(1000,800),'white')
for k,g in enumerate(d['glyphs'][:19]):
    x,y,w,h=g['box']
    crop=im.crop((x,y,1980,y+h))
    draw=ImageDraw.Draw(crop)
    draw.line((w,0,w,h),fill='orange')
    for j in range(0,h,10):draw.line((w-2,j,w+2,j),fill='red')
    l,t=k%5*200,k//5*200
    out.paste(crop,(l,t))
    ImageDraw.Draw(out).text((l,t+157),str((k+1,y,h)),fill='black')
out.save(b/'edge-grid.png')
