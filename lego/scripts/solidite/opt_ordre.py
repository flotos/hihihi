"""python3 opt_ordre.py source.json resultat.json graine secondes : réagencement jugé sur le meilleur ordre de pose (tard.py), appui au milieu de chaque pièce"""
import os;os.environ['OPENBLAS_NUM_THREADS']='1';os.environ.setdefault('HAUT','7')
import sys,random,time,json;import numpy as np
from formes import *;import opt_formes as opt5;from opt_formes import *;from tard import tard
C2={}
def forme(m,n,ids,fl):
    cle=(n,tuple(sorted((p['part'],p['x'],p['y'],p['z'],p['rot']) for p in (m.P[i] for i in ids))))
    if cle in C2: return C2[cle]
    s=sous(m,ids,fl);W=poids(s);lo=Counter()
    for (a,b),c in s.pairs.items(): lo[b]+=len(c)
    up=Counter()
    for (a,b),c in s.pairs.items(): up[a]+=len(c)
    un=[i for i,p in enumerate(s.P) if AREA(s,p)>1 and (lo[i] if p['z'] else up[i])==1]
    pend=[i for i,p in enumerate(s.P) if p['z'] and not lo[i]]
    mor=nx.number_connected_components(s.graph())
    A=[(float(a[0]),n,desc(m,s.P[a[1]]['src'])[:-7]) for a in tard(s,W)] if n!='petit' else []
    if len(C2)>600: C2.clear()
    C2[cle]=(A,[desc(m,s.P[i]['src'])[:-7] for i in un],[desc(m,s.P[i]['src'])[:-7] for i in pend],mor);return C2[cle]
def juge(m,detail=False):
    F=decoupe(m)
    if sorted(f[0] for f in F if f[0]!='petit')!=sorted(NOMS): return 1e9,{}
    A=[];un=[];pend=[];mor=0
    for n,ids,fl in F:
        a,u,p,k=forme(m,n,ids,fl);A+=a
        if n!='petit': un+=u;pend+=p;mor+=k-1
    ready(m);W=poids(m);S=secousse(m,[i for i,p in enumerate(m.P) if p['z']>=0],W)[0];S=np.sort(S)[::-1];a=np.array([x[0] for x in A])
    J=float((np.maximum(0,a-.6)**2).sum()*2+.5*(a>1).sum()+.4*len(un)+3*len(pend)+5*mor+3*np.log(S[0])+3*np.log(S[:12].mean())+40*max(0,S[0]/128-1)+60*max(0,S[:12].mean()/114-1))
    i=dict(app1=int((a>1).sum()),pire=round(float(a.max()),2),un=len(un),pend=len(pend),mor=mor,fini=(round(float(S[0]),1),round(float(S[:12].mean()),1)))
    if detail: i.update(pires=sorted([(round(x[0],1),)+x[1:] for x in A if x[0]>1],reverse=True),uns=un,pends=pend)
    return J,i
RG=lambda A,f:[int(f(x)) for x in A]
if __name__=='__main__':
    src,dst,seed,secs=sys.argv[1],sys.argv[2],int(sys.argv[3]),float(sys.argv[4]);random.seed(seed);m=charge(src);cellules(m);ready(m)
    for (x,y,z),k in COIN.items():
        if z%3==0 and (x,y,z//3) in REQ: REQ[x,y,z//3]=k;OPT.discard((x,y,z//3))
    check(m);J,i=juge(m,True);print('départ',round(J,2),i,flush=True);t0=time.time();n=0
    def cibles(i): 
        z=[int(re.search(r',(\d+)\]',s).group(1))//3 for s in [x[2] for x in i['pires']]+i['uns']+i['pends']];return [min(19,max(0,q)) for q in z] or [3]
    CB=cibles(i)
    while time.time()-t0<secs:
        c=random.choice(CB) if random.random()<.8 else random.randrange(0,20);L={max(0,min(19,c+random.choice([0,0,-1,1])))}
        for _ in range(random.choice([0,1,1,2])):
            c=random.choice(CB)+random.choice([-2,-1,0,1,2]) if random.random()<.7 else random.randrange(0,20)
            if 0<=c<20 and all(abs(c-l)>1 for l in L): L.add(c)
        try: new,info=improve(m,sorted(L),tlim=5,workers=1,noise=random.choice([.8,2,4,8]),wsolo=random.choice([.6,1.2,2]))
        except Exception as e: continue
        if new is None: continue
        try: check(new);assert nx.is_connected(new.graph())
        except (AssertionError,KeyError): continue
        Jn,i=juge(new,True);n+=1
        if Jn<J-1e-6:
            m,J=new,Jn;CB=cibles(i);json.dump({'parts':PARTS,'placements':m.P},open(dst,'w'));print(n,round(time.time()-t0),sorted(L),round(J,2),{k:v for k,v in i.items() if k not in('pires','uns','pends')},flush=True)
    print('fin',n,round(J,2),juge(m,True)[1])
