from panel import *
import glob
for f in glob.glob('*.rows'):
 lines=[]
 for g,t in zip(row(int(f[0])),Path(f).read_text('utf8').splitlines()):
    key,entry=t.split(' ',1)
    assert key==g['id'][2]+g['id'][-2:]
    if entry=='@':
        d={}
        for a in (root/'review').glob('*.json'):d.update(json.loads(a.read_text('utf-8-sig')))
        r=d[g['id']];x,y,w,h=g['box']
        entry='/'.join(''.join(f'{min(99,round((u-x)*100/w)):02}{min(99,round((v-y)*100/h)):02}' for u,v,r in p) for p in r['paths'])+' '+r['note']+'剔除框外與邊角石花。'
    lines.append(entry)
 Path(f[0]+'.txt').write_text('\n'.join(lines),'utf8')
