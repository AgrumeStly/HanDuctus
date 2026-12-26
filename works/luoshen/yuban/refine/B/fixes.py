from pathlib import Path
p=Path('line6.txt')
d={a[:3]:a.split() for a in p.read_text('utf-8-sig').splitlines() if a}
for l in open('edits.txt'):
 k,a,b=l.split()
 d[k][2]=b if a=='*' else d[k][2].replace(a,b)
p.write_text('\n'.join(' '.join(a) for a in d.values()),encoding='utf8')
