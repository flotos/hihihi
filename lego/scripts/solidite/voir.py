import sys;from opt import *
m=ready(M(sys.argv[1]));keep=[i for i,p in enumerate(m.P) if p['z']>=0]
b=defaultdict(int);n=Counter();up=Counter()
for (a,c),cs in m.pairs.items(): b[c]+=len(cs);n[c]+=1;up[a]+=1
ar=lambda i:m.shape(m.P[i])['w']*m.shape(m.P[i])['d']
print('UN TENON DESSOUS');
for i in keep:
    if ar(i)>1 and m.P[i]['z']>0 and b[i]<2: print(b[i],desc(m,i),m.P[i]['rot'],'fixe' if fixed(m.P[i]) else '','dessus',up[i])
r=defaultdict(lambda:[9,0])
for c in range(1,20):
    k=[i for i in keep if m.P[i]['z']<3*c+3];cc,bb,_=caps(m,k,k)
    for i,x,e in zip(k,cc,bb):
        for d in range(3):
            if i not in e[d] and x[d]<.3: t=r[tuple(e[d])];t[0]=min(t[0],x[d]);t[1]=max(t[1],1);t.append(i)
print('BLOCS FRAGILES (montage par rangs)')
for e,t in sorted(r.items(),key=lambda t:t[1][0])[:25]: print(round(t[0],2),len(set(t[2:])),'p.',desc(m,e[0]) if e[0]>=0 else 'sol','|',desc(m,e[1]))
