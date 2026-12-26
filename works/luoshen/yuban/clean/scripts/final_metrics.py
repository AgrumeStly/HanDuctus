from pathlib import Path
import json,numpy as np
from PIL import Image
P=Path(__file__).resolve().parent;S=P.parent/'pilot_src/repo/works/luoshen/yuban'
Q=P/'package'
base=np.array(Image.open(S/'alpha.png').getchannel('A'))>=22
new=np.array(Image.open(Q/'alpha.png').getchannel('A'))>=128
inter=(base&new).sum(); union=(base|new).sum()
original=json.loads((S/'index.json').read_text()); after=json.loads((Q/'index.json').read_text())
rows=[]
for old,g in zip(original['glyphs'],after['glyphs']):
 assert old['id']==g['id'] and old['char']==g['char'] and len(old['paths'])==len(g['paths'])
 if not g['paths']:continue
 X,Y,W,H=g['box'];x,y,w,h=old['box']
 ref=np.zeros((H,W),bool);ref[y-Y:y-Y+h,x-X:x-X+w]=base[y:y+h,x:x+w]
 clean=np.array(Image.open(Q/'glyphs'/f'{g["id"]}.png').getchannel('A'))>=128
 v=(ref&clean).sum()/(ref|clean).sum()
 rows.append(dict(id=g['id'],char=g['char'],iou=float(v),olderPixels=int(ref.sum()),newPixels=int(clean.sum())))
review=json.loads((Q/'applied-review.json').read_text()); tails=json.loads((Q/'tail-recovery.json').read_text())
d={'positions':250,'visible':243,'missing':7,'globalIoUToPriorEditorialMask':float(inter/union),'medianGlyphIoUToPriorEditorialMask':float(np.median([r['iou'] for r in rows])),'removedReviewedComponents':sum(x['deleted']>0 for x in review),'reviewedComponentPixelsRemoved':sum(x['deleted'] for x in review),'recoveredSourcePixels':sum(t['count'] for t in tails),'recoveredGlyphs':len({t['id'] for t in tails}),'sourceRecoveryPatches':len(tails),'thresholdBase':22,'thresholdNew':128,'notes':'IoU to previously manually edited mask, not ground truth. Intentional source-supported tail recovery and speck removal can reduce it. Original geometry, not brush-generated.', 'byGlyph':rows}
(Q/'final-metrics.json').write_text(json.dumps(d,ensure_ascii=False,indent=1))
print({k:v for k,v in d.items() if k!='byGlyph'})
