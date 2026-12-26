from panel import *
d=json.loads(Path('data.json').read_text('utf8'))
m=np.array(Image.open('mask.png'))
assert m.shape==(2565,1980)
r=m.copy()
for l in range(1,6):
 for g in row(l):
    if g['char']=='□':continue
    x,y,w,h=g['box'];r[y:y+h,x:x+w]=0
    for j,p in enumerate(d[g['id']]['paths']):
        assert all(x<=u<x+w and y<=v<y+h for u,v,z in p)
        t=sum(m[round(v),round(u)]>20 for u,v,z in p)
        if not t and l>=4:print(g['id'],j+1)
assert not r.any()
print('valid',len(d))
Image.open('summary.png').crop((0,840,1540,1400)).save('last.png')
