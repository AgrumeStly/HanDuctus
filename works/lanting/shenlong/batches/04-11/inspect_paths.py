from check import *
grid=[]
for pair in ['0406:6','0605:4','0705:6','0712:5','0801:5','0907:3','1108:3','1110:2']:
 c,q=pair.split(':')
 k='L'+c[:2]+'G'+c[2:]
 a=cv.resize(I[box(k)],(301,301))
 b=cv.cvtColor(255-cv.resize(A[box(k)],(301,301)),cv.COLOR_GRAY2BGR)
 for i in range(0,301,30):
  b[i,::3]=(0,150,0)
  b[::3,i]=(0,150,0)
 path=(root/f'hand{int(c[:2])}.txt').read_text().splitlines()[int(c[2:])-1].split()[int(q)]
 print(c,path)
 points=np.array([int(path[i:i+2]) for i in range(0,len(path),2)]).reshape(-1,2)*6
 cv.polylines(b,[points.astype(np.int32)],False,(0,0,255),1)
 grid.append(np.hstack((a,b)))
write('inspect.jpg',np.vstack([np.hstack(grid[i:i+2]) for i in range(0,8,2)]))
