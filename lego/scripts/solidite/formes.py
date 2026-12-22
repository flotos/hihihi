"""montage par formes : chacune se monte sur la table (à l'endroit ou à l'envers), sans cale ; mesures rang par rang"""
import secousse as sec,copy
from secousse import *
SW={}
def swapparts(parts):
    if id(parts) in SW: return SW[id(parts)]
    out=dict(parts)
    for k,v in list(parts.items()):
        if k.endswith('~'): continue
        w=dict(v);w['rots']=[dict(r,studs=r['under'],under=r['studs']) for r in v['rots']];out[k+'~']=w
    SW[id(parts)]=out;SW[id(out)]=out;return out
def sous(m,ids,flip):
    "modèle d'une forme seule, posée sur la table ; flip : montée à l'envers"
    parts=swapparts(m.parts);P=[]
    for i in ids:
        p=m.P[i];h=parts[p['part']]['h'];q=dict(p,src=i)
        if flip: q.update(part=p['part']+'~',z=-(p['z']+h))
        P.append(q)
    z0=min(p['z'] for p in P)
    for p in P: p['z']-=z0
    return ready(M({'parts':parts,'placements':P}))
AREA=lambda m,p:m.shape(p)['w']*m.shape(p)['d']
def table(m,keep,new,W):
    "appui vertical sur chaque pièce neuve ; la table porte mais ne retient pas (ressorts en traction retirés)"
    idx=-np.ones(len(m.P)+1,int);keep=np.asarray(keep);idx[keep]=np.arange(len(keep));a,b=m.B[:,0],m.B[:,1]
    ok=np.where((idx[b]>=0)&((a<0)|(idx[a]>=0)))[0];ga=a[ok]<0;n=len(ok);R=np.arange(n)
    J=csc_matrix((np.concatenate([m.Jb[ok].ravel(),-m.Ja[ok][~ga].ravel()]),(np.concatenate([np.repeat(R,6),np.repeat(R[~ga],6)]),np.concatenate([(idx[b[ok]][:,None]*6+np.arange(6)).ravel(),(idx[a[ok]][~ga][:,None]*6+np.arange(6)).ravel()]))),shape=(n,6*len(keep)))
    k=m.k[ok].copy();v=m.dr[ok]==2;gv=ga&v;K0=(J.T@J.multiply(k[:,None])).tocsc()+csc_matrix((np.full(6*len(keep),1e-5),(range(6*len(keep)),)*2));lu=splu(K0.tocsc())
    ks=set(keep.tolist());nb=defaultdict(int)
    for (u,w),c in m.pairs.items():
        if u in ks: nb[w]+=len(c)
    F=np.zeros((6*len(keep),len(new)));F[2::6]=-(W[keep]/500)[:,None]
    for j,i in enumerate(new): F[6*idx[i]+2,j]-=min(4,max(1,nb[i]))
    for j,i in enumerate(new): # appui au-dessus des tenons engagés, pas au milieu de la pièce
        c=[q for (u,w),cc in m.pairs.items() if w==i and u in ks for q in cc]
        if c: r=np.array(c,float)[:,:2].mean(0)+.5-m.cen[i][:2];f=min(4,max(1,nb[i]));F[6*idx[i]+3,j]-=r[1]*f;F[6*idx[i]+4,j]+=r[0]*f
    U=lu.solve(F);out=[];S=(J@U)*k[:,None];B=m.B[ok][v][::4];Jg=J[np.where(gv)[0]]
    G=None
    for j,i in enumerate(new):
        s=S[:,j]
        if (s[gv]>1e-6).any(): # soulèvement : Woodbury par retrait itératif
            if G is None: X=lu.solve(Jg.T.toarray());G=Jg@X
            off=np.zeros(gv.sum(),bool);u=U[:,j];g0=Jg@u
            for _ in range(12):
                g=Jg@(u if off.any() else U[:,j]);new_off=g>1e-9
                if (new_off==off).all(): break
                off=new_off;o=np.where(off)[0]
                # K1=K0-Jo'Jo -> u=U+X(I-G)^-1 Jo U ; repos si tout se soulève
                A=np.eye(len(o))-G[np.ix_(o,o)]
                y=np.linalg.solve(A+1e-9*np.eye(len(o)),g0[o]);u=U[:,j]+X[:,o]@y
            s=(J@u)*k;s[np.where(gv)[0][off]]=0
        t=np.maximum(s[v].reshape(-1,4).max(1)*4,0);t=np.where((B==i).any(1)|(B[:,0]<0),0,t);w=t.argmax();out.append((float(min(t[w],99)),i,tuple(B[w])))
    return out
def tenir(m,keep,W):
    "la forme prise en main par le milieu, par la gauche, par la droite (prises larges) : pire charge d'un tenon sous une fois le poids"
    keep=np.asarray(keep);idx=-np.ones(len(m.P)+1,int);idx[keep]=np.arange(len(keep));a,b=m.B[:,0],m.B[:,1]
    ok=np.where((a>=0)&(idx[b]>=0)&(idx[a]>=0))[0];n=len(ok);R=np.repeat(np.arange(n),6);col=lambda q:(idx[q][:,None]*6+np.arange(6)).ravel()
    J=csc_matrix((np.concatenate([m.Jb[ok].ravel(),-m.Ja[ok].ravel()]),(np.concatenate([R,R]),np.concatenate([col(b[ok]),col(a[ok])]))),shape=(n,6*len(keep)))
    k=m.k[ok];K=(J.T@J.multiply(k[:,None])).tocsc();c=m.cen[keep];w=W[keep];x=c[:,0];q=np.argsort(x);cw=np.cumsum(w[q])/w.sum();v=m.dr[ok]==2;B=m.B[ok][v][::4];best=None
    F=np.zeros((6*len(keep),3));F[0::6,0]=F[1::6,1]=F[2::6,2]=w
    for part in((0,1),(0,.35),(.65,1)):
        s=q[(cw>=part[0])&(cw<=part[1])];g=(c[s]*w[s][:,None]).sum(0)/w[s].sum();d=np.sqrt(((c-g)**2).sum(1));t=max(4.,np.sort(d)[min(5,len(d)-1)]);D=np.full(6*len(keep),1e-6)
        for j in np.where(d<=t)[0]: D[6*j:6*j+3]=w[j]/G*.25;D[6*j+3:6*j+6]=w[j]/G*.1
        U=splu((K+csc_matrix((D,(range(len(D)),)*2))).tocsc()).solve(F);T=np.abs(((J@U)*k[:,None])[v]).reshape(-1,4,3).max(1).max(1)*4
        best=T if best is None else np.maximum(best,T)
    return best,B
def rangs(m):
    "par rang : tout ce qui est plus bas est posé"
    zs=sorted({p['z']//3 for p in m.P});return [([i for i,p in enumerate(m.P) if p['z']//3<=z],[i for i,p in enumerate(m.P) if p['z']//3==z]) for z in zs]
def bilan(m,etapes=None):
    W=poids(m);E=etapes or rangs(m);A=[];S=[]
    for k,(keep,new) in enumerate(E):
        G=m.graph(keep)
        if k:
            A+=table(m,keep,new,W)
            c=max(nx.connected_components(G),key=len)
            if len(c)>8: T,_=tenir(m,sorted(c),W);S.append(T.max())
    lo=Counter();up=Counter()
    for (a,b),c in m.pairs.items(): lo[b]+=len(c);up[a]+=len(c)
    un=[i for i,p in enumerate(m.P) if AREA(m,p)>1 and (lo[i] if p['z'] else up[i])<=1]
    a=np.array([x[0] for x in A] or [0]);return dict(n=len(m.P),g=round(poids(m).sum()),app=round(a.max(),1),app1=int((a>1).sum()),app2=int((a>2).sum()),bloc=[round(float(s)) for s in S],un=len(un)),A,un
def lire(f,parts=None):
    return M({'parts':parts or M('plein.json').parts,'placements':[dict(part=r[0],color=r[1],x=r[2],y=r[3],z=r[4],rot=r[5]) for r in json.load(open(f))]})
if __name__=='__main__':
    m=lire(sys.argv[1]);GR=m.graph()
    for c in sys.argv[2:]: # zmin:zmax:e|d[:xmin:xmax]
        q=c.split(':');z0,z1=int(q[0]),int(q[1]);ids=[i for i,p in enumerate(m.P) if z0<=p['z']<z1]
        for C in sorted(nx.connected_components(GR.subgraph(ids)),key=len,reverse=True):
            C=sorted(C)
            if len(C)<3: print(c,'isolée',[desc(m,i) for i in C]);continue
            s=sous(m,C,q[2]=='e');b,A,un=bilan(s);xs=[p['x'] for p in s.P]
            f=lambda i:desc(m,s.P[i]['src'])[:-7]
            print(c,'x',min(xs),max(xs),b,'| pires',[(round(float(x[0]),1),f(x[1])) for x in sorted(A,reverse=True)[:6] if x[0]>1],'un',[f(i) for i in un],flush=True)
