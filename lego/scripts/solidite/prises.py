"""python3 prises.py src.json entree sortie formes… : ordre de montage où rien n'est jamais posé libre.
À la fin de chaque image (= étape), tout tient en un seul morceau. Une pièce sans rien dessous (posée à même la table, ou en
surplomb) arrive clipsée sous celle qui la relie au reste : un petit bloc monté en main, puis posé d'un geste."""
import repare
from images import *
def prepare(o):
    regles(o);n=len(o.s.P);o.low=defaultdict(set);o.sup=defaultdict(set)
    for a,b in o.s.pairs: o.low[b].add(a);o.sup[a].add(b)
    o.sous={i:{j for j in range(n) if i in o.D[j]} for i in range(n)}   # ce qui doit être posé avant (ou avec) i
    o.nu={i for i in range(n) if not o.low[i]}                          # rien dessous
    l0=o.lisible;c0=o.coupes;kinds=lambda e:len({o.kind(i) for i in e})
    o.eff=lambda e:len({o.box[i] for i in e})                            # une pile de même emprise compte pour une pièce
    def valide(E):
        if o.eff(E[0])>5 or not nx.is_connected(o.s.graph(sorted(E[0]))): return False
        fait=set(E[0])
        for e in E[1:]:
            for i in e:
                if i in o.nu and o.sup[i]&fait: return False            # se clipserait par-dessous
            fait|=set(e)
        fait=set()
        for e in E:
            if o.eff(e)>9 or kinds(e)>6 or o.eclate(e): return False
            fait|=set(e)
            if o.eff(e)>6 and o.pile(e,fait): return False
            for i in e:
                if o.D[i]&(fait-set(e)): return False
            k=frozenset(fait)
            if k not in o.un: o.un[k]=nx.is_connected(o.s.graph(sorted(fait)))
            if not o.un[k]: return False
        return True
    o.valide=valide
    def lots(e,fait=None):
        "les petits blocs du lot : ce qui n'a rien dessous, ce qui ne repose que dessus, et la pièce qui relie"
        S=set(e);B=[];pris=set()
        for i in sorted(S&o.nu):
            if i in pris: continue
            b={i}
            while True:
                h={j for x in b for j in o.sup[x]&S if o.low[j]<=b|(S&o.nu)}-b
                bas={x for j in b for x in o.low[j]&S&o.nu}-b
                if not h and not bas: break
                b|=h|bas
            c=[j for x in b for j in o.sup[x]&S if j not in b]
            if c: b.add(max(c,key=lambda j:sum(len(o.s.pairs.get((x,j),())) for x in b)))
            pris|=b;B.append(b)
        k=0
        while k<len(B):
            m=next((l for l in range(k+1,len(B)) if B[k]&B[l]),None)
            if m is None: k+=1
            else: B[k]|=B.pop(m)
        return B
    o.lots=lots
    # une image ne se coupe que hors des petits blocs : le livret les montre à part, dans un encadré
    def coupes(e):
        B=lots(e);dans=set().union(*B) if B else set();ext=[i for i in e if i not in o.nu]
        return c0(ext) if ext else [list(e)]
    o.coupes=coupes
    def lisible(e):
        B=lots(e);n=[next(iter(g)) for g in ({j for j in e if o.box[j]==b} for b in {o.box[i] for i in e})];return l0(n)+3*max(0,len(B)-1)+sum(1.3*max(0,o.eff(b)-3)**2+1*max(0,len(b)-7)+sum(2 for i in b&o.nu if o.area[i]>1 and sum(len(o.s.pairs.get((i,x),())) for x in b)<2) for b in B)+.6*max(0,len(e)-9)+(.5*max(0,len(e)-max(map(len,B))-2) if B else 0)
    o.lisible=lisible
def construit(o,E):
    "suite de départ : l'ordre donné, repris pièce par pièce sous les règles"
    rang={i:k for k,e in enumerate(E) for i in e};fait=set();F=[]
    def unite(i):
        "i et tout ce qui manque dessous"
        u={i};q=[i]
        while q:
            for j in o.sous[q.pop()]-fait-u: u.add(j);q.append(j)
        return u
    def tient_(u): return not fait or nx.is_connected(o.s.graph(sorted(fait|u)))
    while len(fait)<len(rang):
        C=[]
        for i in set(rang)-fait:
            u=unite(i)
            if not fait and len(u)<2: continue
            if o.eff(u)>9 or not tient_(u): 
                continue
            if fait and any(x in o.nu and o.sup[x]&fait for x in u): continue
            # tout ce qui n'a rien dessous et que cette pièce coiffe vient avec
            C.append((max(rang[x] for x in u)+.4*len(u)+.3*sum(o.s.P[x]['z'] for x in u)/len(u)+(.15*min(o.gap(a,b) for a in u for b in F[-1]) if F else 0),len(u),i,u))
        if not C: print('bloqué',[desc(o.m,o.s.P[i]['src']) for i in set(rang)-fait][:9]);return None
        u=min(C,key=lambda c:c[:3])[3]
        F.append(sorted(u));fait|=u
    return F
def debut(o,E):
    "même suite ; ce qui serait libre attend la pièce qui le relie, la première image reçoit de quoi tenir d'un bloc"
    R=[]
    for r in range(1,min(6,len(E[1])+1)):
        for g in itertools.combinations(E[1],r):
            H=[E[0]+list(g),[i for i in E[1] if i not in g]]+E[2:];H=[x for x in H if x]
            if o.valide(H): R.append((total(o,H),H))
        if R: return min(R)[1]
    H=[list(e) for e in E];k=0
    while k<len(H):
        fait=[i for e in H[:k+1] for i in e];C=sorted(nx.connected_components(o.s.graph(sorted(fait))),key=len)
        if len(C)>1 and k+1<len(H):
            hors={i for c in C[:-1] for i in c}
            H[k+1]=[i for e in H[:k+1] for i in e if i in hors]+H[k+1];H[:k+1]=[[i for i in e if i not in hors] for e in H[:k+1]]
        k+=1
    H=[e for e in H if e];return H if o.valide(H) else None
def grappes(o,E,s):
    for b in o.lots(E[s]): yield sorted(b)
def bouge(o,E,secs,cout):
    "déplacer une pièce, un petit bloc ou une étape entière tant que le total baisse"
    t0=time.time();J=cout(E);T=0;rate=0
    while time.time()-t0<secs:
        n=len(E);s=random.randrange(n);r=random.random();e=E[s]
        if r<.25 and n>1:
            t=s+1 if s+1<n else s-1;a,b=min(s,t),max(s,t);H=E[:a]+[E[a]+E[b]]+E[b+1:]
        elif r<.35:
            t=max(0,min(n-1,s+random.choice([-3,-2,-1,1,2,3])));H=[x for k,x in enumerate(E) if k!=s];H.insert(t,e)
        else:
            i=random.choice(e);g=[i]
            if r<.75:
                L=[b for b in o.lots(e) if i in b]
                if L: g=sorted(L[0])
                elif random.random()<.4: g=[j for j in e if o.gap(i,j)<=1]
            elif r<.83: g=[j for j in o.suite(i) if j in e]
            elif r<.95: g=[i]+[j for j in o.sous[i] if j in e]
            G=[[j for j in x if j not in g] if k==s else list(x) for k,x in enumerate(E)];t=max(0,min(n-1,s+random.choice([-6,-4,-3,-2,-1,-1,1,1,2,3,4,6])))
            if random.random()<.35: t=random.choice([s,s+1,t]);G.insert(t,g)
            elif t!=s: G[t]=G[t]+g
            else: continue
            H=[x for x in G if x]
        T+=1
        if any(o.eff(x)>9 for x in H) or not o.valide(H): continue
        K=cout(H);d=K-J
        temp=1.2*(1-(time.time()-t0)/secs)
        if d<-1e-9 or (temp>.02 and random.random()<math.exp(-d/temp)):
            E,J=H,K
            if J<best[0]-1e-6: best[:]=[J,[list(x) for x in E]]
        # retour au meilleur de temps en temps
        if J>best[0]+12: J,E=best[0],[list(x) for x in best[1]]
    return T
import math
def total(o,E): return sum(lis(o,e) for e in E)+sum(.8*min(n,6) for n in o.attente(E).values())+enchaine(o,E)+ch(o,E)
if __name__=='__main__':
    m=opt5.charge(sys.argv[1]);at={f"{p['x']},{p['y']},{p['z']}":i for i,p in enumerate(m.P)}
    for f in sys.argv[4:]:
        st=json.load(open(f'{sys.argv[2]}.{f}'));ids=[at[k] for e in st['steps'] for k in e];s=sous(m,ids,st['flip']);ix={p['src']:i for i,p in enumerate(s.P)};o=O(s);o.m=m;prepare(o);E=[[ix[at[k]] for k in e] for e in st['steps']]
        F=E if o.valide(E) else (debut(o,E) or construit(o,E))
        if not F: continue
        print('forme',f,'départ',len(E),'->',len(F),'valide',o.valide(F),round(total(o,F),1) if o.valide(F) else '',flush=True)
        if not o.valide(F): continue
        SE=float(os.environ.get('SECS','60'));leger=lambda E:sum(lis(o,e) for e in E)+sum(.8*min(n,6) for n in o.attente(E).values())+enchaine(o,E)
        if ch(o,F)<60: leger=lambda E:total(o,E);
        best=[leger(F),F];T=bouge(o,F,SE*.4,leger);print('  sans levier',round(best[0],1),len(best[1]),'levier',round(ch(o,best[1]),1),T,flush=True)
        F=best[1];best=[total(o,F),F];T=bouge(o,F,SE*.6,lambda E:total(o,E));J,F=best
        keep=set();A=[]
        for n,e in enumerate(F): keep|=set(e);A+=[(round(v,2),n+1,desc(m,s.P[i]['src'])[:-7]) for i,v in o.charge(keep,e).items() if v>1]
        print('forme',f,round(J,1),len(F),'étapes',sum(len(o.coupes(e)) for e in F),'images, tailles',sorted(Counter(len(e) for e in F).items()),'| >1 :',sorted(A,reverse=True),'attente',sorted(o.attente(F).values()),'blocs',sorted(len(b) for e in F[1:] for b in o.lots(e)),'essais',T,flush=True)
        json.dump({**st,'steps':[[f"{m.P[s.P[i]['src']]['x']},{m.P[s.P[i]['src']]['y']},{m.P[s.P[i]['src']]['z']}" for i in e] for e in F]},open(f"{sys.argv[3]}.{f}",'w'))
