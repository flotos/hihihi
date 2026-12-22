"""python3 repare.py src.json etapes.json sortie.json : retouche l'ordre des étapes pour qu'aucun appui au milieu d'une pièce ne fasse levier.
Une pièce qui fait levier attend que ses voisines la calent ; ce qui se pose sur elle la suit."""
import os,sys,json,time;os.environ['OPENBLAS_NUM_THREADS']='1';os.environ.setdefault('HAUT','7')
from formes import *;import opt_formes as opt5;from tard import bloque,tard
LIM=.9
class O:
    def __init__(o,s): o.s=s;o.un={};o.W=poids(s);o.C={};o.D=bloque(s);o.box=[(p['x'],p['y'],p['x']+s.shape(p)['w'],p['y']+s.shape(p)['d']) for p in s.P];o.up=defaultdict(set);o.lo=defaultdict(set);o.nb=Counter();o.area=[AREA(s,p) for p in s.P]
    def suite(o,i):
        "la pièce, tout ce qui se pose sur elle, et ce qui ne pend qu'à ces pièces-là"
        S={i}|o.D[i];G=o.s.graph(range(len(o.s.P)))
        for j,p in enumerate(o.s.P):
            if p['z'] and j not in S and set(G[j])<=S: S|={j}|o.D[j]
        return S
    def seuls(o):
        "pièces de plus d'un tenon qui n'en ont qu'un dessous, et ce qui les coiffe"
        if not hasattr(o,'_s'):
            lo=Counter();up=defaultdict(set)
            for (a,b),c in o.s.pairs.items(): lo[b]+=len(c);up[a].add(b)
            o._s={i:up[i] for i,p in enumerate(o.s.P) if p['z'] and o.area[i]>1 and lo[i]==1 and up[i]}
        return o._s
    def attente(o,E):
        "étapes pendant lesquelles une pièce à un seul tenon attend d'être coiffée"
        at={i:k for k,e in enumerate(E) for i in e};return {i:min(at[j] for j in u)-at[i] for i,u in o.seuls().items()}
    def charge(o,keep,new):
        k=(frozenset(keep),frozenset(new))
        if len(keep)==len(new): return {i:0. for i in new} # premier lot : assemblé dans la main
        if k not in o.C:
            if len(o.C)>60000: o.C.clear()
            t=table(o.s,sorted(keep),sorted(new),o.W);o.C[k]={i:float(v) for v,i,_ in t if o.s.P[i]['z']>0}
        return o.C[k]
    def kind(o,i): p=o.s.P[i];return p['part'],p['color']
    def gap(o,a,b): A,B=o.box[a],o.box[b];return max(A[0]-B[2],B[0]-A[2],A[1]-B[3],B[1]-A[3],0)
    def valide(o,E):
        "chaque pièce après celles qu'elle recouvre ; à la fin de chaque étape, tout tient ou repose sur la table"
        if any(o.eclate(e) for e in E): return False
        if any(len(e)>10 or len({o.kind(i) for i in e})>6 for e in E): return False
        fait=set()
        for e in E:
            fait|=set(e)
            if o.pile(e,fait): return False
            for i in e:
                if not o.D[i].isdisjoint(fait) and o.D[i]&(fait-set(e)): return False
        fait=set()
        for n,e in enumerate(E):
            fait|=set(e)
            if n and frozenset(fait) not in o.un: o.un[frozenset(fait)]=nx.is_connected(o.s.graph(sorted(fait)))
            if n and not o.un[frozenset(fait)]: return False
        return True
    def pile(o,e,fait):
        "trop de pièces empilées dans la même étape : une pièce sur une autre qui pouvait se poser seule avant"
        if len(e)<=6: return False
        if not hasattr(o,'bas'):
            o.bas=defaultdict(set);o.des=defaultdict(set)
            for (a,b) in o.s.pairs: o.bas[b].add(a)
            for a,A in enumerate(o.box):
                for b,B in enumerate(o.box):
                    if o.s.P[a]['z']<o.s.P[b]['z'] and A[0]<B[2] and B[0]<A[2] and A[1]<B[3] and B[1]<A[3]: o.des[b].add(a)
        z=Counter(o.s.P[i]['z'] for i in e)
        if len(e)-max(z.values())<=2: return False
        S=set(e);av=fait-S
        return any(o.bas[j]&av and not o.des[j]&S for i in e for j in o.des[i]&S)
    def eclate(o,e):
        "une pièce à plus de cinq tenons de toutes les autres"
        k=tuple(sorted(e))
        if not hasattr(o,'_e'): o._e={}
        if k not in o._e:
            r={e[0]};q=[e[0]]
            while q:
                a=q.pop()
                for b in e:
                    if b not in r and o.gap(a,b)<=4: r.add(b);q.append(b)
            o._e[k]=len(r)<len(k)
        return o._e[k]
    def lisible(o,e):
        "malus d'une étape : trop de pièces ou de sortes, pièces éloignées, plusieurs hauteurs"
        zs=Counter(o.s.P[i]['z'] for i in e);k=len({o.kind(i) for i in e})
        # éloignement : le plus grand saut de l'arbre qui relie les pièces
        l=[min((o.gap(i,j) for j in e if j!=i),default=0) for i in e];r=set();q=[e[0]];r.add(e[0])
        while q:
            a=q.pop()
            for b in e:
                if b not in r and o.gap(a,b)<=3: r.add(b);q.append(b)
        dans=sum(1 for i in e if o.D[i]&set(e))
        return 9*max(0,len(e)-9)+9*max(0,k-6)+(4 if len(r)<len(e) else 0)+.5*(len(zs)-1)+1.5*dans+(.6 if len(e)==1 else 0)
    def cout(o,E,d=0,f=None):
        keep=set();J=0;F=len(E) if f is None else f
        for n,e in enumerate(E):
            keep|=set(e)
            if d<=n<F: J+=sum(40*max(0,v-LIM)**2+(3 if v>1 else 0) for v in o.charge(keep,e).values())+o.lisible(e)+1
        return J+sum(.8*min(n,6) for n in o.attente(E).values())
def depart(o,E,lot):
    "même étapes, reprises de proche en proche à partir du lot donné, assemblé dans la main"
    R=[[i for i in e if i not in lot] for e in E];R=[e for e in R if e];F=[list(lot)];fait=set(lot)
    while R:
        def cle(e):
            # une étape dont une partie seulement peut venir : on prend cette partie
            q=[i for i in e];ok=[]
            for i in sorted(q,key=lambda i:o.s.P[i]['z']):
                bas=[j for j in range(len(o.s.P)) if i in o.D[j]]
                if all(j in fait or j in ok for j in bas): ok.append(i)
            G=o.s.graph(sorted(fait|set(ok)));c=nx.node_connected_component(G,lot[0]);return [i for i in ok if i in c]
        C=[(len(e)-len(k),min(o.gap(i,j) for i in k for j in F[-1]),n,k) for n,e in enumerate(R) if (k:=cle(e))]
        if not C:
            best=None
            for i in sum(R,[]):
                k=[i]+[j for j in range(len(o.s.P)) if i in o.D[j] and j not in fait]
                if nx.is_connected(o.s.graph(sorted(fait|set(k)))) and (best is None or len(k)<len(best)): best=k
            F.append(best);fait|=set(best);R=[[i for i in e if i not in best] for e in R];R=[e for e in R if e];continue
        z=lambda c:min(o.s.P[i]['z'] for i in c[3])
        c=min(C,key=lambda c:(z(c)//3*3+c[1]+2*(c[0]>0),c[2]));F.append(c[3]);fait|=set(c[3]);R[c[2]]=[i for i in R[c[2]] if i not in c[3]];R=[e for e in R if e]
    return F
def ameliore(o,E,secs):
    t0=time.time();E=[list(e) for e in E];n=0
    k=0;fait=set()
    while k<len(E):
        e=E[k]
        if o.pile(e,fait|set(e)):
            z=sorted({o.s.P[i]['z'] for i in e});C=[]
            for c in z[1:]:
                a=[i for i in e if o.s.P[i]['z']<c];b=[i for i in e if i not in a];H=E[:k]+[a,b]+E[k+1:]
                if o.valide(H) or all(not o.pile(x,fait|set(a)|set(x)) for x in (a,b)): C.append((o.cout(H),H))
            if C: E=min(C)[1];print('étape',k+1,'coupée en deux');continue
        fait|=set(e);k+=1
    if not o.valide(E): print('départ hors règles')
    for tour in range(6):
        bouge=False;keep=set();A=[]
        for k,e in enumerate(E):
            keep|=set(e);A+=[(v,i) for i,v in o.charge(keep,e).items()]
        A=[(v,i) for v,i in sorted(A,reverse=True) if v>LIM]+[(0,i) for i,n in o.attente(E).items() if n>1 and not o.D[i]&set() ]
        for v,i in A:
            if time.time()-t0>secs: return E
            s=next(k for k,e in enumerate(E) if i in e);J0=o.cout(E);best=None
            for t in range(s,min(len(E),s+26)):
                # tout ce qui dépend de i avant t le suit, dans son ordre
                suite=o.suite(i);grp=[[j for j in e if j in suite] for e in E[s:t+1]];grp=[g for g in grp if g]
                base=[[j for j in e if j not in suite] if s<=k<=t else e for k,e in enumerate(E)]
                for mode in range(3):
                    F=[list(e) for e in base[:t+1]]
                    G=[list(g) for g in grp]
                    if mode==0 and F[t]: F[t]=F[t]+G[0];G=G[1:]           # avec la dernière étape
                    elif mode==2: G=[sum(G[:2],[])]+G[2:] if len(G)>1 else G # la pièce et ce qui la coiffe, d'un coup
                    F+=G+[list(e) for e in base[t+1:]]
                    # avec l'étape d'après
                    for fus in (0,1):
                        H=[e for e in F if e]
                        if fus:
                            k=next((k for k,e in enumerate(H) if i in e),0)
                            if k+1>=len(H): continue
                            H=H[:k]+[H[k]+H[k+1]]+H[k+2:]
                        if not o.valide(H): continue
                        J=o.cout(H);n+=1
                        if J<J0-1e-6 and (best is None or J<best[0]): best=(J,H)
            if best: E=best[1];bouge=True
        # étapes voisines qui n'en font qu'une
        k=0
        while k+1<len(E):
            H=E[:k]+[E[k]+E[k+1]]+E[k+2:]
            if len(E[k]+E[k+1])<=9 and k and o.valide(H) and o.cout(H)<o.cout(E)-1e-6: E=H;bouge=True
            else: k+=1
        if not bouge: break
    return E
if __name__=='__main__':
    m=opt5.charge(sys.argv[1]);S=json.load(open(sys.argv[2]));at={f"{p['x']},{p['y']},{p['z']}":i for i,p in enumerate(m.P)};seul=sys.argv[4:];tot=[];sortie=[]
    for st in S:
        if st['kind']!='form': sortie.append(st);continue
        if seul and str(st['form']) not in seul: continue
        ids=[at[k] for e in st['steps'] for k in e];s=sous(m,ids,st['flip']);ix={p['src']:i for i,p in enumerate(s.P)};o=O(s);E=[[ix[at[k]] for k in e] for e in st['steps']]
        def res(E):
            keep=set();A=[]
            for n,e in enumerate(E): keep|=set(e);A+=[(round(v,2),n+1,desc(m,s.P[i]['src'])[:-7]) for i,v in o.charge(keep,e).items()]
            return sorted(A,reverse=True)
        a=res(E)
        if str(st['form'])=='1' and os.environ.get('LOT'):
            E=depart(o,E,[ix[at[k]] for k in os.environ['LOT'].split()]);print('départ',o.valide(E),len(E),[len(e) for e in E],res(E)[:4],flush=True)
        F=ameliore(o,E,float(os.environ.get('SECS','60')));b=res(F);tot+=b
        print('forme',st['form'],len(E),'->',len(F),'étapes | >1 :',sum(x[0]>1 for x in a),'->',sum(x[0]>1 for x in b),'pire',a[0][0],'->',b[0][0],[x for x in b if x[0]>1],'attente à un tenon',sorted(o.attente(E).values()),'->',sorted(o.attente(F).values()),flush=True)
        json.dump(dict(st,steps=[[next(k for k in [f"{m.P[s.P[i]['src']][c]}" for c in 'x'])+f",{m.P[s.P[i]['src']]['y']},{m.P[s.P[i]['src']]['z']}" for i in e] for e in F]),open(f"{sys.argv[3]}.{str(st['form'])}",'w'))
