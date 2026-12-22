"""assemblage des formes entre les mains : pour chaque pièce du joint, un doigt dessus, l'autre en face dessous (même colonne).
Bloc libre dans l'espace ; pire traction d'un tenon, en forces de clipsage d'un tenon (1 = un tenon ordinaire commence à lâcher)."""
import os,sys;os.environ.setdefault('HAUT','7')
from formes import *;import opt_formes as opt5
ORDRE=['coque','petit','avant','arrière','tête','patte avant mur','patte avant','patte levée','patte dressée']
def pressions(m,keep,loads):
    "loads : [(i haut, r haut, i bas, r bas, force)] -> pire traction par cas"
    keep=np.asarray(sorted(keep));idx=-np.ones(len(m.P)+1,int);idx[keep]=np.arange(len(keep));a,b=m.B[:,0],m.B[:,1]
    ok=np.where((a>=0)&(idx[b]>=0)&(idx[a]>=0))[0];n=len(ok)
    if not n or not (m.dr[ok]==2).any() or not loads: return [(0,None)]*len(loads)
    R=np.repeat(np.arange(n),6);col=lambda q:(idx[q][:,None]*6+np.arange(6)).ravel()
    J=csc_matrix((np.concatenate([m.Jb[ok].ravel(),-m.Ja[ok].ravel()]),(np.concatenate([R,R]),np.concatenate([col(b[ok]),col(a[ok])]))),shape=(n,6*len(keep)))
    k=m.k[ok];K=(J.T@J.multiply(k[:,None])).tocsc()+csc_matrix((np.full(6*len(keep),1e-4),(range(6*len(keep)),)*2))
    F=np.zeros((6*len(keep),len(loads)))
    for j,(h,rh,l,rl,f) in enumerate(loads):
        for i,r,s in ((h,rh,-1),(l,rl,1)):
            v=np.array([0,0,s*f]);F[6*idx[i]:6*idx[i]+3,j]+=v;F[6*idx[i]+3:6*idx[i]+6,j]+=np.cross(r-m.cen[i],v)
    S=(J@splu(K.tocsc()).solve(F))*k[:,None];v=m.dr[ok]==2;T=np.maximum(S[v].reshape(-1,4,len(loads)).max(1)*4,0);B=m.B[ok][v][::4]
    return [(float(T[:,j].max()),tuple(B[T[:,j].argmax()])) for j in range(len(loads))]
def cellules(m,p):
    s=m.shape(p);return [(p['x']+i,p['y']+j) for i in range(s['w']) for j in range(s['d'])]
def joints(m):
    F=opt5.decoupe(m);F.sort(key=lambda f:ORDRE.index(f[0]));fait=set(F[0][1]);out=[]
    P=m.P;h=lambda i:P[i]['z']+m.parts[P[i]['part']]['h']
    for nom,ids,_ in F[1:]:
        N=set(ids);col=lambda E:{}
        haut=defaultdict(list);bas=defaultdict(list)
        for i in N:
            for c in cellules(m,P[i]): haut[c].append(i)
        for i in fait:
            for c in cellules(m,P[i]): bas[c].append(i)
        cas=defaultdict(list)
        for (a,b),cs in m.pairs.items():
            if (a in fait and b in N): lo,up=a,b
            elif (b in fait and a in N): lo,up=b,a
            else: continue
            cc=set(cellules(m,P[lo]))&set(cellules(m,P[up]))
            for c in cc:
                z=h(lo)*.4;r=lambda i,zz:np.array([c[0]+.5,c[1]+.5,zz])
                H=max(haut[c],key=h);L=min(bas[c],key=lambda i:P[i]['z'])
                cas[up].append((c,(H,r(H,h(H)*.4),up,r(up,z)),(lo,r(lo,z),L,r(L,P[L]['z']*.4))))
        nb=Counter();
        for (a,b),cs in m.pairs.items():
            if a in fait and b in N: nb[b]+=len(cs)
            elif b in fait and a in N: nb[a]+=len(cs)
        plat=[(u,c,x,y) for u,l in cas.items() for c,x,y in l];f=[min(4,max(1,nb[u])) for u,*_ in plat]
        A=pressions(m,N,[x+(g,) for (u,c,x,y),g in zip(plat,f)]);B=pressions(m,fait,[y+(g,) for (u,c,x,y),g in zip(plat,f)])
        best={}
        for (u,c,*_),p,q in zip(plat,A,B):
            v=max(p,q,key=lambda t:t[0])
            if u not in best or v[0]<best[u][0]: best[u]=(v[0],c,v[1],'bloc du dessus' if p[0]>q[0] else 'dessous')
        if not best: out.append((nom,len(ids),0,0,[]));fait|=N;continue
        t=sorted(best.items(),key=lambda k:-k[1][0]);out.append((nom,len(ids),sum(nb.values()),len(t),t));fait|=N
    return out
if __name__=='__main__':
    for f in sys.argv[1:]:
        m=ready(opt5.charge(f));print('==',f)
        for nom,n,st,k,t in joints(m):
            if not t: print(nom,n,"SANS TENON");continue
            print(f"{nom:16} {n:3} pièces {st:3} tenons {k:2} appuis | pire {t[0][1][0]:.1f} | >1 : {sum(v[0]>1 for _,v in t)}",[(round(v[0],1),desc(m,u)[:-7],v[3],desc(m,v[2][0])[:-7]) for u,v in t[:3] if v[0]>1])
