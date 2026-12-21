import sys,time,numpy as np
from lib import *
from scipy.sparse import coo_matrix,csc_matrix
from scipy.sparse.linalg import splu
KH=4.0
def prep(m):
    m.cen=np.array([[p['x']+m.shape(p)['w']/2,p['y']+m.shape(p)['d']/2,(p['z']+m.parts[p['part']]['h']/2)*.4] for p in m.P])
    B=[];pos=[];dr=[]
    for (a,b),cs in m.pairs.items():
        for x,y,z in cs:
            for dx in(.1,.9):
                for dy in(.1,.9): B.append((a,b));pos.append((x+dx,y+dy,z*.4));dr.append(2)
            for k in(0,1):
                for t in(.2,.8): B.append((a,b));pos.append((x+t,y+t,z*.4));dr.append(k)
    for i,p in enumerate(m.P):
        if p['z']==0:
            for a,b in m.shape(p)['under']:
                for dx in(.1,.9):
                    for dy in(.1,.9): B.append((-1,i));pos.append((p['x']+a+dx,p['y']+b+dy,0));dr.append(2)
                for k in(0,1):
                    for t in(.2,.8): B.append((-1,i));pos.append((p['x']+a+t,p['y']+b+t,0));dr.append(k)
    m.B=np.array(B);m.pos=np.array(pos);m.dr=np.array(dr);m.k=np.where(m.dr==2,1.,KH/2)
def rowvec(m,side):
    "jacobien 6 dof de la direction dr au point pos pour la piece side"
    q=m.B[:,side];r=m.pos-m.cen[np.maximum(q,0)];n=np.eye(3)[m.dr]
    return np.hstack([n,np.cross(r,n)])
def state(m,keep):
    idx=-np.ones(len(m.P)+1,int);keep=np.asarray(keep);idx[keep]=np.arange(len(keep))
    a,b=m.B[:,0],m.B[:,1];ok=(idx[b]>=0)&((a<0)|(idx[a]>=0));ok=np.where(ok)[0]
    Jb=m.Jb[ok];Ja=-m.Ja[ok];ga=a[ok]<0
    n=len(ok);R=np.arange(n)
    cols=np.concatenate([(idx[b[ok]][:,None]*6+np.arange(6)).ravel(),(idx[a[ok]][~ga][:,None]*6+np.arange(6)).ravel()])
    rows=np.concatenate([np.repeat(R,6),np.repeat(R[~ga],6)]);vals=np.concatenate([Jb.ravel(),Ja[~ga].ravel()])
    J=csc_matrix((vals,(rows,cols)),shape=(n,6*len(keep)))
    k=m.k[ok];K=(J.T@J.multiply(k[:,None])).tocsc()
    K=K+1e-6*csc_matrix((np.ones(6*len(keep)),(range(6*len(keep)),)*2))
    return idx,J,k,ok,splu(K)
def caps(m,keep,loads):
    """pour chaque piece chargee : (capacite min, liaison qui cede, compliance)"""
    idx,J,k,ok,lu=state(m,keep);dirs=[0,1,2]
    F=np.zeros((6*len(keep),3*len(loads)))
    for j,i in enumerate(loads):
        for d in dirs: F[6*idx[i]+d,3*j+d]=1
    U=lu.solve(F);comp=np.einsum('ij,ij->j',F,U).reshape(-1,3)
    S=(J@U)*k[:,None]  # effort de chaque ressort
    vert=m.dr[ok]==2;S=np.abs(S[vert]) # charge reversible
    S4=S.reshape(-1,4,S.shape[1]).max(1)*4 # par tenon: arrachement au pire coin
    B=m.B[ok][vert][::4]
    w=S4.argmax(0);cap=(1/np.maximum(S4[w,np.arange(S4.shape[1])],1e-9)).reshape(-1,3)
    return cap,B[w].reshape(-1,3,2),comp
def ready(m): prep(m);m.Ja=rowvec(m,0);m.Jb=rowvec(m,1);return m
def report(m,every=1,verbose=True):
    n=max(p['st'] for p in m.P if p['z']>=0);allcap={}
    comps=[]
    for s in range(1,n+1,every):
        keep=[i for i,p in enumerate(m.P) if p['st']<=s and p['z']>=0];new=[i for i in keep if m.P[i]['st']>s-every]
        c,b,cm=caps(m,keep,new)
        for i,x,y in zip(new,c,cm): allcap[i]=(x.min(),x,y.sum())
    keep=[i for i,p in enumerate(m.P) if p['z']>=0]
    c,b,cm=caps(m,keep,keep)
    fin={i:(x.min(),bb[x.argmin()]) for i,x,bb in zip(keep,c,b)}
    q=[.02,.05,.1,.25,.5]
    print('pose  : tenue latérale quantiles',q,np.round(np.quantile([v[0] for v in allcap.values()],q),3),'compl. moy',round(np.mean([v[2] for v in allcap.values()]),2))
    print('final : tenue latérale quantiles',q,np.round(np.quantile([v[0] for v in fin.values()],q),3),'compl. moy',round(cm.sum(1).mean(),2),'max',round(cm.sum(1).max(),2))
    if verbose:
        br=Counter()
        for i,(v,bb) in fin.items():
            if v<.12: br[tuple(bb)]+=1
        for (a,b),c in br.most_common(14): print(c,'pièces lâchent à la liaison',desc(m,a) if a>=0 else 'sol','|',desc(m,b))
        for i in sorted(fin,key=lambda i:fin[i][0])[:12]: print(round(fin[i][0],3),desc(m,i))
    return allcap,fin
if __name__=='__main__':
    m=ready(M(sys.argv[1]));t=time.time();report(m);print(time.time()-t)
