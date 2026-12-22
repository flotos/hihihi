"""secousse à cœur tenu + appuis : mesures par état partiel"""
import os
os.environ.setdefault('OPENBLAS_NUM_THREADS','1')
from elas import *
G=.30
def poids(m): return np.array([m.shape(p)['w']*m.shape(p)['d']*m.parts[p['part']]['h']/3*G for p in m.P])
def lin(m,keep,mode,W):
    "mode sol : premier rang tenu ; mode coeur : pièces proches du centre de gravité tenues, sol libre"
    idx=-np.ones(len(m.P)+1,int);keep=np.asarray(keep);idx[keep]=np.arange(len(keep));a,b=m.B[:,0],m.B[:,1]
    ok=np.where((idx[b]>=0)&(((a<0)&(mode=='sol'))|((a>=0)&(idx[a]>=0))))[0]
    ga=a[ok]<0;n=len(ok);R=np.arange(n)
    J=csc_matrix((np.concatenate([m.Jb[ok].ravel(),-m.Ja[ok][~ga].ravel()]),(np.concatenate([np.repeat(R,6),np.repeat(R[~ga],6)]),np.concatenate([(idx[b[ok]][:,None]*6+np.arange(6)).ravel(),(idx[a[ok]][~ga][:,None]*6+np.arange(6)).ravel()]))),shape=(n,6*len(keep)))
    k=m.k[ok];D=np.full(6*len(keep),1e-6)
    if mode!='sol':
        c=m.cen[keep];w=W[keep]
        if mode=='base': g=np.array([19,-1.5,1.2]);
        else:
            q=c[:,0]<16 if mode=='gauche' else c[:,0]>21
            g=(c[q]*w[q][:,None]).sum(0)/w[q].sum()
        d=np.sqrt((((c-g)*[1,1,1])**2).sum(1));t=max(4.5,np.sort(d)[min(7,len(d)-1)])
        for j in np.where(d<=t)[0]: D[6*j:6*j+3]=w[j]/G*.25 # main : prise répartie selon la taille
        for j in np.where(d<=t)[0]: D[6*j+3:6*j+6]=w[j]/G*.1
    K=(J.T@J.multiply(k[:,None])).tocsc()+csc_matrix((D,(range(len(D)),)*2),shape=(len(D),)*2)
    return idx,J,k,ok,splu(K.tocsc())
def tens(m,J,k,ok,U):
    v=m.dr[ok]==2;return ((J@U)*k[:,None])[v].reshape(-1,4,U.shape[1]),m.B[ok][v][::4]
def secousse(m,keep,W):
    R=[secousse1(m,keep,W,k) for k in('base','gauche','droite')];return np.max([r[0] for r in R],0),R[0][1]
def secousse1(m,keep,W,mode):
    idx,J,k,ok,lu=lin(m,keep,mode,W);F=np.zeros((6*len(keep),3));q=6*idx[np.asarray(keep)]
    F[q,0]=F[q+1,1]=F[q+2,2]=W[keep]
    T,B=tens(m,J,k,ok,lu.solve(F));return np.abs(T).max(1).max(1)*4,B
def appui(m,keep,new,W):
    idx,J,k,ok,lu=lin(m,keep,'sol',W);F=np.zeros((6*len(keep),len(new)));ks=set(keep);n=defaultdict(int)
    for (a,b),c in m.pairs.items():
        if a in ks: n[b]+=len(c)
    for j,i in enumerate(new): F[6*idx[i]+2,j]=-min(4,max(1,n[i]))
    T,B=tens(m,J,k,ok,lu.solve(F));T=T.max(1)*4;out=[]
    for j,i in enumerate(new):
        t=np.where((B==i).any(1)|(B[:,0]<0),0,T[:,j]);w=t.argmax();out.append((max(t[w],0),i,tuple(B[w])))
    return out
def etapes(nom,m,detail=6):
    W=poids(m);n=max(p['st'] for p in m.P);S=[];P=[]
    for s in range(2,n+1):
        keep=[i for i,p in enumerate(m.P) if p['st']<=s];T,B=secousse(m,keep,W);o=np.sort(T)[::-1];S.append((o[0],(T>20).sum(),(T>10).sum(),s,tuple(B[T.argmax()])))
        P+=appui(m,keep,[i for i in keep if m.P[i]['st']==s],W)
    v=np.array([x[:3] for x in S]);p=np.array([x[0] for x in P]);q=len(v)//4
    print(f"{nom}: BLOCS g/tenon pire: moy {v[:,0].mean():.1f} max {v[:,0].max():.1f} quarts {[round(v[a:a+q+1,0].mean(),1) for a in range(0,len(v),q+1)]} | tenons>20 g/étape {v[:,1].mean():.2f} >10 {v[:,2].mean():.1f} | APPUIS max {p.max():.1f} >2 {(p>2).sum()} >1 {(p>1).sum()}")
    last=None
    for x in S:
        if x[4]!=last and detail: print('    étape %d : %.1f g'%(x[3],x[0]),desc(m,x[4][0]),'|',desc(m,x[4][1]));last=x[4]
if __name__=='__main__': # python3 secousse.py export.json (fait par dump.mts, avec les étapes)
    m=M(sys.argv[1]);etapes(sys.argv[1],ready(m))
