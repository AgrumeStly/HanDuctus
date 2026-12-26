"""Create ordered, directional evidence sheets from edition coordinates."""
import json, pathlib, math
from PIL import Image,ImageDraw
root=pathlib.Path(__file__).resolve().parent
D=json.loads((root/'index.json').read_text('utf8'))
source=Image.open(root/D['image']).convert('RGB')
alpha=Image.open(root/D['alpha']).getchannel('A')
out=root/'proof'
out.mkdir(exist_ok=True)
for line in sorted({g['id'][:3] for g in D['glyphs']}):
    row=[g for g in D['glyphs'] if g['id'].startswith(line)]
    size=112
    page=Image.new('RGB',(size*(2+max(len(g['paths']) for g in row)),len(row)*(size+18)),'#efece4')
    for k,g in enumerate(row):
        x,y,w,h=g['box']
        box=(x,y,x+w,y+h)
        s=min((size-6)/w,(size-6)/h)
        dims=round(w*s),round(h*s)
        ref=source.crop(box).resize(dims)
        a=alpha.crop(box).resize(dims)
        under=Image.new('RGB',dims,'white')
        under.paste('#171514',(0,0,*dims),a)
        for i in range(-2,len(g['paths'])):
            im=ref if i==-2 else under.copy()
            if i>=0:
                im=Image.blend(im,Image.new('RGB',dims,'white'),0.7)
                draw=ImageDraw.Draw(im)
                for j,p in enumerate(g['paths'][:i+1]):
                    q=[((X-x)*s,(Y-y)*s) for X,Y,r in p]
                    draw.line(q,fill='#a22f21' if i==j else '#44403e',width=3)
                    if j==i:
                        for (u,v),color in [(q[0],'#168571'),(q[-1],'#de3d1b')]:
                            draw.ellipse((u-3,v-3,u+3,v+3),color)
            left=(i+2)*size
            top=k*(size+18)
            page.paste(im,(left+(size-dims[0])//2,top+(size-dims[1])//2))
            ImageDraw.Draw(page).text((left+3,top+size),g['id'] if i==-2 else ('mask' if i==-1 else str(i+1)),fill='black')
    page.save(out/(line+'.png'))

