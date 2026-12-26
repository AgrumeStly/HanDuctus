"""Fit ordered reference medians to each impression. No order is verified here."""
import tarfile, json, hashlib
from pathlib import Path
import cv2
import numpy as np
from PIL import Image
from scipy.spatial import cKDTree
from scipy.spatial.distance import cdist

base = Path(__file__).resolve().parent
archive = base/'hanzi-writer-data-2.0.1.tgz'

def write(name, data):
    (base/name).write_text(json.dumps(data, ensure_ascii=False, indent=None, allow_nan=False),encoding='utf8')

def sample(line):
    length = np.r_[0,np.cumsum(np.linalg.norm(np.diff(line,axis=0),axis=1))]
    grid = np.linspace(0,length[-1],max(3,int(length[-1]/max(2, length[-1]/60))+1))
    return np.array([np.interp(grid,length,a) for a in line.T]).T

def fit(alpha, box, medians):
    x,y,w,h = box
    mask = (alpha[y:y+h,x:x+w]>55).astype('uint8')
    ink = np.argwhere(mask)[:,::-1]
    if len(ink)<5:
        return [],dict(error='empty mask')
    dist = cv2.distanceTransform(np.pad(mask,1),cv2.DIST_L2,5)[1:-1,1:-1]
    ridge = np.argwhere((dist>0)&(dist>=cv2.dilate(dist,np.ones((3,3),np.uint8))-.45))[:,::-1]
    target = cKDTree(ridge)
    ref = np.concatenate(medians)*[1,-1]
    low,high = np.percentile(ink,[1,99],axis=0)
    ref = (ref-ref.min(0))/np.maximum(np.ptp(ref,axis=0),1)*(high-low)+low
    lines = [sample(p) for p in np.split(ref,np.cumsum(list(map(len,medians)))[:-1])]
    orig = np.concatenate(lines)
    p = orig.copy()
    unit = max(1,np.linalg.norm(high-low)/110)
    for scale in [14,8,4,2]:
        weights = cdist(orig,orig,'sqeuclidean')
        weights /= -2*(unit*scale)**2
        np.exp(weights,out=weights)
        weights /= weights.sum(1,keepdims=True)
        for _ in range(4):
            d,i = target.query(p)
            delta = (ridge[i]-p)*np.minimum(1,6*unit/(d+.001))[:,None]
            # Pull unrepresented ridges toward their closest directed path.
            d,j = cKDTree(p).query(ridge)
            keep = d<12*unit
            rev = np.zeros_like(p)
            np.add.at(rev,j[keep],ridge[keep]-p[j[keep]])
            rev /= np.maximum(1,np.bincount(j[keep],minlength=len(p)))[:,None]
            p += weights @ (.43*delta+.36*rev+.04*(orig-p))
    p = np.clip(p,0,[w-1,h-1])
    q = np.clip(p.round().astype(int),0,[w-1,h-1])
    radius = dist[q[:,1],q[:,0]]
    points = np.column_stack((p+[x,y],np.maximum(.85,radius)))
    paths = [a.round(2).tolist() for a in np.split(points,np.cumsum(list(map(len,lines)))[:-1])]
    return paths,dict(offInk=round(float((radius==0).mean()),4),farInk=round(float((cKDTree(p).query(ink)[0]>5*unit).mean()),4))

# First donor, prefix length, second donor, left proportion.
parts = {
    '儔': ('他',2,'壽',.25), '遝': ('罪',5,'泉近',0),
    '晧': ('明',4,'告',.35), '捥': ('打',3,'宛',.32),
    '珶': ('珠',4,'弟',.35), '偟': ('他',2,'皇',.29),
    '鸐': ('翟',14,'鳥',.50), '㚿': ('好',3,'包',.39),
    '袿': ('袖',5,'圭',.37), '迺': ('西',6,'近',0),
}

def reference(t,c):
    def read(k):
        return json.load(t.extractfile(f'package/{k}.json'))['medians']
    def place(lines,origin,span):
        p = np.concatenate(lines)
        scaled = (p-p.min(0))/np.maximum(np.ptp(p,axis=0),1)*span+origin
        return np.split(scaled,np.cumsum(list(map(len,lines)))[:-1])
    if c not in parts:
        return read(c)
    a,n,b,f = parts[c]
    if c=='遝':
        return place(read(a)[:5],[375,600],[510,190])+place(read('泉')[-4:],[345,230],[570,340])+read('近')[-3:]
    if c=='迺':
        return place(read(a),[390,265],[515,515])+read(b)[-3:]
    offset = 95 if c=='晧' else 35
    return (place(read(a)[:n],[0,offset],[900*f-20,800-2*offset])+
            place(read(b),[900*f+20,0],[900*(1-f)-20,800]))

def main():
    doc = json.loads((base.parent/'boxes.json').read_text('utf-8-sig'))
    alpha = np.asarray(Image.open(base.parent/doc['alpha']).getchannel('A'))
    assert alpha.shape == (doc['height'],doc['width'])
    result = {}
    audit = {}
    with tarfile.open(archive) as t:
        (base/'ARPHICPL.TXT').write_bytes(t.extractfile('package/ARPHICPL.TXT').read())
        for g in doc['glyphs']:
            key,c = g['id'],g['char']
            if key=='L05G09':
                x,y,w,h=g['box']
                result[key]=[[[x+a,y+b,r] for a,b,r in line] for line in
                             [[(55,23,2),(65,24,5),(75,31,6)],[(53,44,2),(64,51,5),(70,57,4)]]]
                audit[key]=dict(char=c,count=2,mark='重文號')
                continue
            if c=='□':
                audit[key]=dict(char=c,count=0,mark='殘缺')
                continue
            try:
                medians = reference(t,c)
            except KeyError:
                audit[key] = dict(char=c,error='missing reference')
                continue
            result[key],stats = fit(alpha,g['box'],medians)
            audit[key] = dict(char=c,donors=parts.get(c),count=len(medians),**stats)
    write('candidates.json',result)
    write('audit.json',dict(sha256=hashlib.sha256(archive.read_bytes()).hexdigest(),glyphs=audit))
    print(len(result),len(audit),[k for k,a in audit.items() if 'error' in a])

if __name__ == '__main__':
    main()



