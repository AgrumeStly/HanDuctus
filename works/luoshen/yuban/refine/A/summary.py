from panel import *
d=json.loads(Path('data.json').read_text('utf8'))
m=np.array(Image.open('mask.png'))
c=Image.new('L',(1540,5*2*140),230)
for l in range(1,6):
 for k,g in enumerate(row(l)):
    if g['id'] not in d:continue
    x,y,w,h=g['box']
    tile=Image.fromarray(255-m[y:y+h,x:x+w]).resize((124,124))
    c.paste(tile,((k%11)*140,(2*l-2+k//11)*140))
c.save('summary.png')

