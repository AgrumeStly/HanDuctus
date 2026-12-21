from check import *
for i,key in enumerate(warn,1):
 k=key[:6];code,ns,m=read(k);j=int(key[-2:])-1
 n=ns[j];f,off=measure(n,m)
 def fmt(p):return ' '.join('%d,%d'%tuple(v[:2]) for v in p)
 print(i,fmt(n),'/',' '.join('%.1f'%r for r in n[:,2]),'!',fmt(off[::max(1,len(off)//3)]))
 if i in [3,5,8,9,10,11,14,18,20,23,24,27,28,31,33,37,41,44,47,49,50,51,52,53,54,57,59]:print('<',fmt(ns[j-1]),'>',fmt(ns[(j+1)%len(ns)]))
