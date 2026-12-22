"""python3 images.py src.json etapes.json sortie [formes…] : une étape = une image. Les lots que le livret couperait en plusieurs
images (pièce enfouie sous une autre du même lot, zones éloignées, trop de pièces) sont coupés ici, puis les pièces passent d'une
étape à l'autre tant que cela fait moins de petites images sans qu'aucune pose fasse levier. Mêmes règles que src/render/notice.ts."""
import repare
from repare import *
SPAN=12
def regles(o):
    B=o.box;P=o.s.P;hz=[P[i]['z'] for i in range(len(P))];h=[o.s.parts[p['part']]['h'] for p in P] if hasattr(o.s,'parts') else None
    lo={b for (a,b) in o.s.pairs};pend={i for i in range(len(P)) if hz[i]>0 and i not in lo}
    cel=[{(x,y) for x in range(b[0],b[2]) for y in range(b[1],b[3])} for b in B]
    def plat(l): return len({hz[p] for p in l if not any(hz[q]<hz[p] and B[q]==B[p] for q in l)})<=1
    def loin(p,q): a,b=B[p],B[q];return max(a[0]-b[2],b[0]-a[2],a[1]-b[3],b[1]-a[3],0)
    def niveaux(g):
        en=set()
        for p in g:
            c=set()
            for q in g:
                if hz[q]>hz[p] and B[q]!=B[p]: c|=cel[p]&cel[q]
            if 2*len(c)>=len(cel[p]): en.add(p)
        if not en: return [g]
        while True:
            n={q for p in en for q in g if q not in en and hz[q]<hz[p] and cel[p]&cel[q]}
            if not n: break
            en|=n
        if len(en)==len(g): return [g]
        return niveaux([p for p in g if p in en])+niveaux([p for p in g if p not in en])
    def zones(g):
        cap=lambda l:10 if plat(l) else 6
        r=1 if len(g)>cap(g) else 2;left=list(g);L=[]
        while left:
            l=[left.pop(0)];q=list(l)
            while q:
                p=q.pop()
                for x in [x for x in left if loin(p,x)<=r]: left.remove(x);l.append(x);q.append(x)
            L.append(l)
        far=lambda a,b:min(loin(p,q) for p in a for q in b)
        for u in [l for l in L if len(l)==1]:
            A=[l for l in L if l is not u]
            if not A: break
            n=min(A,key=lambda l:far(l,u))
            if far(n,u)>3: continue
            n.append(u[0]);L=A
        def moitie(l):
            s=[max(B[p][k+2] for p in l)-min(B[p][k] for p in l) for k in (0,1)];k=0 if s[0]>=s[1] else 1
            if len(l)<2 or (len(l)<=cap(l) and s[k]<=SPAN): return [l]
            t=sorted(l,key=lambda p:B[p][k]+B[p][k+2]);m=(len(l)+1)//2;c=cap(l);a,b=(max(1,len(l)-c),min(len(l)-1,c)) if len(l)>c else (1,len(l)-1)
            g_=lambda j:(B[t[j]][k]+B[t[j]][k+2])-(B[t[j-1]][k]+B[t[j-1]][k+2])
            j=min(range(a,b+1),key=lambda j:(-g_(j),abs(j-m))) if a<=b else m
            f=set(t[:j])
            while True:
                n={p for p in f if any(q not in f and hz[q]<hz[p] and cel[p]&cel[q] for q in l)}
                if not n: break
                f-=n
            x=[p for p in l if p in f];y=[p for p in l if p not in f];return moitie(x)+moitie(y) if x and y else [l]
        return [m for l in L for m in moitie(l)]
    M={}
    def coupes(e):
        k=tuple(sorted(e))
        if k not in M:
            r=[p for p in k if p not in pend];c=[p for p in k if p in pend]
            G=[r] if r else []
            if len(r)>6 and not plat(r):
                d={}
                for p in sorted(r,key=lambda p:hz[p]): d[p]=1+max([d[q] for q in r if q in d and hz[q]<hz[p] and cel[p]&cel[q]],default=0)
                G=[]
                for n in range(1,max(d.values())+1):
                    y=[p for p in r if d[p]==n];both=(G[-1] if G else [])+y
                    if G and len(both)<=(10 if plat(both) else 6): G[-1]=both
                    else: G.append(y)
            M[k]=[z for g in G for n in niveaux(g) for z in zones(n)]+([c] if c else [])
        return M[k]
    o.coupes=coupes;o.mo={}
def lis(o,e):
    n=len(o.coupes(e));return o.lisible(e)+6*(n-1)+1.5+(1.5 if len(e)==1 else .7 if len(e)==2 else .2 if len(e)==3 else 0)
def ch(o,E,a=0,b=None):
    keep=set(sum(E[:a],[]));J=0
    for e in E[a:b]: keep|=set(e);J+=sum(80*max(0,v-LIM)**2+(5 if v>1 else 0) for v in o.charge(keep,e).values())
    return J
def enchaine(o,E):
    "le regard saute d'une image à la suivante"
    return .12*sum(min(8,min(o.gap(i,j) for i in a for j in b)) for a,b in zip(E,E[1:]))
def iles(o,E):
    "images pendant lesquelles un morceau reste à part sur la table"
    f=set();n=0
    for e in E:
        f|=set(e);k=frozenset(f)
        if k not in o.mo: o.mo[k]=nx.number_connected_components(o.s.graph(sorted(f)))-1
        n+=o.mo[k]
    return n
def tient(o,E): return 2.5*iles(o,E)+sum(.8*min(n,6) for n in o.attente(E).values())+enchaine(o,E)
def images(o,E,secs):
    t0=time.time();E=[list(e) for e in E]
    # 1. couper
    k=0
    while k<len(E):
        c=o.coupes(E[k])
        if len(c)>1:
            fait=set(sum(E[:k],[]));
            H=E[:k]+[list(x) for x in c]+E[k+1:]
            if o.valide(H): E=H;k+=len(c);continue
            # un autre ordre des morceaux
            for perm in itertools.permutations(c):
                H=E[:k]+[list(x) for x in perm]+E[k+1:]
                if o.valide(H): E=H;break
        k+=1
    dep=len(E),sum(len(o.coupes(e)) for e in E);T=0
    L=[lis(o,e) for e in E]
    while time.time()-t0<secs:
        C=[];Q=tient(o,E)
        def cand(H,a,b):
            d=sum(lis(o,e) for e in H)-sum(L)
            if d<-.05: C.append((d,len(C),H,a,b))
        n=len(E)
        for s in range(n):
            for t in range(max(0,s-9),min(n,s+10)):
                if t==s: continue
                # étape entière
                H=[list(e) for e in E];H[t]=H[t]+H[s];H[s]=[];cand([e for e in H if e],min(s,t),max(s,t))
                for i in E[s]:
                    if len(E[s])<2: break
                    H=[list(e) for e in E];g=[i];H[s]=[j for j in E[s] if j!=i];H[t]=H[t]+g;cand(H,min(s,t),max(s,t)+1)
        # les poses en levier : la pièce attend, ou ses voisines viennent plus tôt, quitte à alourdir une image
        keep=set();lev=[]
        for k,e in enumerate(E): keep|=set(e);lev+=[(v,i,k) for i,v in o.charge(keep,e).items() if v>LIM]
        def cand2(H,a,b,v):
            H=[e for e in H if e];d=sum(lis(o,e) for e in H)-sum(L)
            if d<80*(v-LIM)**2+5*(v>1): C.append((d-20*(v-LIM)-3*(v>1),len(C),H,a,b))
        for v,i,s in lev:
            for t in range(s+1,min(n,s+12)):
                su=o.suite(i)
                for ins in (0,1):
                    H=[[j for j in e if j not in su] if s<=k<=t else list(e) for k,e in enumerate(E)]
                    g=[j for k in range(s,t+1) for j in E[k] if j in su]
                    if len(g)>6: continue
                    H=H[:t+1]+[g]+H[t+1:] if ins else H[:t]+[H[t]+g]+H[t+1:]
                    cand2(H,s,t+1,v)
            for t in range(s+1,min(n,s+12)):
                for j in E[t]:
                    if o.gap(i,j)>2: continue
                    for u in (s-1,s):
                        if u<0: continue
                        H=[list(e) for e in E];H[t].remove(j);H[u].append(j);cand2(H,u,t+1,v)
                    H=[list(e) for e in E];H[t].remove(j);H=H[:s]+[[j]]+H[s:];cand2(H,s,t+1,v)
                for u in (s,):
                    H=[list(e) for e in E];g=[j for j in H[t] if o.gap(i,j)<=1];H[t]=[j for j in H[t] if j not in g]
                    if len(g)>1: H=H[:u]+[g]+H[u:];cand2(H,u,t+1,v)
        BR=float(os.environ.get('BRUIT','0'));C=[(c[0]+BR*random.random(),)+c for c in C];C.sort(key=lambda c:c[:3]);C=[c[1:] for c in C];ok=False
        for d,_,H,a,b in C:
            if time.time()-t0>secs: break
            if not o.valide(H): continue
            q=tient(o,H)-Q
            d=sum(lis(o,e) for e in H)-sum(L)
            if d+q>90: continue
            T+=1;b2=b+2;avant=ch(o,E,a);apres=ch(o,H,a)
            if d+q+apres-avant<-.05: E=H;L=[lis(o,e) for e in E];ok=True;break
        if not ok: break
    return E,dep,T
import itertools,random
random.seed(int(os.environ.get('GRAINE','0')))
if __name__=='__main__':
    m=opt5.charge(sys.argv[1]);S=json.load(open(sys.argv[2]));at={f"{p['x']},{p['y']},{p['z']}":i for i,p in enumerate(m.P)};seul=sys.argv[4:]
    for st in S:
        if st['kind']!='form' or (seul and str(st['form']) not in seul): continue
        ids=[at[k] for e in st['steps'] for k in e];s=sous(m,ids,st['flip']);ix={p['src']:i for i,p in enumerate(s.P)};o=O(s);regles(o);E=[[ix[at[k]] for k in e] for e in st['steps']]
        n0=sum(len(o.coupes(e)) for e in E);F=E;lis0=o.lisible;S_=float(os.environ.get('SECS','60'));t1=time.time();T=0;dep=None
        for tour in range(4):
            if tour:
                base=lis0
                def L_(e,base=base):
                    n=len(o.coupes(e));return base(e)+6*(n-1)+.5+(1.5 if len(e)==1 else .7 if len(e)==2 else .2 if len(e)==3 else 0)
                o.lisible=L_;G=ameliore(o,F,max(1,(S_-(time.time()-t1))/2));o.lisible=lis0
            else: G=F
            H,d,t=images(o,G,max(1,S_-(time.time()-t1)));T+=t;dep=dep or d
            if H==F and tour: break
            F=H
            if time.time()-t1>S_: break
        keep=set();A=[]
        for n,e in enumerate(F): keep|=set(e);A+=[(round(v,2),n+1,desc(m,s.P[i]['src'])[:-7]) for i,v in o.charge(keep,e).items() if v>1]
        print(round(sum(lis(o,e) for e in F)+tient(o,F)+ch(o,F),1),'forme',st['form'],len(E),'étapes',n0,'images ->',dep,'->',len(F),'étapes',sum(len(o.coupes(e)) for e in F),'images, tailles',sorted(Counter(len(e) for e in F).items()),'| >1 :',sorted(A,reverse=True),'attente',sorted(o.attente(F).values()),'essais',T,flush=True)
        json.dump({**st,'steps':[[f"{m.P[s.P[i]['src']]['x']},{m.P[s.P[i]['src']]['y']},{m.P[s.P[i]['src']]['z']}" for i in e] for e in F]},open(f"{sys.argv[3]}.{st['form']}",'w'))
