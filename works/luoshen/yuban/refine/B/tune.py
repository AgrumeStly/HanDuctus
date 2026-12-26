from pathlib import Path
p=Path('line9.txt')
d={a[:3]:a.split() for a in p.read_text('utf-8-sig').splitlines() if a}
for l in open('tune.txt'):
 k,b=l.split()
 d[k][2]=b
p.write_text('\n'.join(' '.join(a) for a in d.values()),encoding='utf8')
