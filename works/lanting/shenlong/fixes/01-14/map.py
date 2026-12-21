from check import *
for i in [4,11,23,29,33,37,43,47,48,54,55]:
 sid=list(warn)[i-1];k=sid[:6];x,y,w,h=G[k]['box']
 code,ns,m=read(k)
 n=ns[int(sid[-2:])-1];f,off=measure(n,m)
 r,t=np.maximum(off.min(0)-[5,5],0);u,v=off.max(0)+[6,6]
 print(i,r,''.join(str(j%10) for j in range(r,u)))
 for j,row in enumerate((A[y:y+h,x:x+w]*m)[t:v,r:u],t):
  print(j,''.join('#' if a>100 else '+' if a else '.' for a in row))
