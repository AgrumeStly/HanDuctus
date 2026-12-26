import json,cv2 as c
from pathlib import Path
gs=json.load(open('../../index.json',encoding='utf8'))['glyphs']
for line in range(10,14):
 for n,f in [('p','proof/L'),('l','refine/line')]:
  a=c.imread('../../'+f+str(line)+'.png')
  c.imwrite(n+str(line)+'.png',c.resize(a,(min(a.shape[1],980),720),interpolation=c.INTER_AREA))
 for g in gs:
  if int(g['id'][1:3])!=line or not g['paths']:continue
  x,y,w,h=g['box']
  def pt(p):return f'{round((p[0]-x)*99/w):02}{round((p[1]-y)*99/h):02}'
  print(g['id'][1:],g['char'],len(g['paths']),' '.join(pt(p[0])+pt(p[-1]) for p in g['paths']))
