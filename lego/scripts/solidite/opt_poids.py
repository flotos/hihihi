"""réagencement visé : poids x bras de levier derrière chaque lien, rang par rang, sous trois prises en main + appuis à la pose"""
import os;os.environ['OPENBLAS_NUM_THREADS']='1'
import warnings;warnings.filterwarnings('ignore')
import opt,sys,random,time,json
from opt import *
from secousse import poids,secousse,appui,lin
R='reddish_brown';RECOL.update({(5,-5,52):R,(9,-5,52):R})
def charge(f):
    P=json.load(open(f))['placements']
    return M({'parts':PARTS,'placements':[{k:p[k] for k in('part','color','x','y','z','rot') if k in p}|({'step':999} if p['z']<0 else {}) for p in P]})
def cellules(m):
    for x in(5,9): REQ.pop((x,-5,17),None);OPT.discard((x,-5,17))
    for p in m.P:
        if BOX.match(p['part']) and p['z']>=0 and p['z']%3==0 and not fixed(p):
            for x,y in boxcells(p,m.shape(p)):
                q=(x,y,p['z']//3)
                if q not in REQ:
                    v=any((x,y,p['z']+k) in VIS for k in range(3));REQ[q]=p['color'] if v else None
                    if not v: OPT.add(q)
    for (x,y,z),i in m.occ.items():
        if z>=0 and (fixed(m.P[i]) or not BOX.match(m.P[i]['part'])): REQ.pop((x,y,z//3),None);OPT.discard((x,y,z//3))
def mesure(m):
    ready(m);W=poids(m);P=m.P;keep0=[i for i,p in enumerate(P) if p['z']>=0];S=[];A=[]
    for l in range(1,20):
        k=[i for i in keep0 if P[i]['z']<3*l+3];n=[i for i in k if P[i]['z']>=3*l]
        T,_=secousse(m,k,W);S.append(np.sort(T)[::-1][:12]);A+=[a[0] for a in appui(m,k,n,W)]
    S=np.array(S);A=np.array(A);w=S[:,:1];nb=Counter();bl=Counter()
    for (a,b),c in m.pairs.items(): nb[b]+=len(c);bl[b]+=1
    ar=lambda p:m.shape(p)['w']*m.shape(p)['d'];un=sum(1 for i in keep0 if P[i]['z']>0 and ar(P[i])>1 and nb[i]==1);solo=sum(1 for i in keep0 if P[i]['z']>0 and ar(P[i])>1 and bl[i]==1)
    c,_,_=caps(m,keep0,keep0);cf=c.min(1)
    J=2*np.log(w).mean()+2*np.log(S.mean(1)).mean()+np.log(np.sort(A)[::-1][:20]).mean()+.02*(A>1).sum()+.06*(A>2).sum()+.12*un+.004*solo+2*float(np.maximum(0,np.log(.45/cf)).mean())
    return J,dict(bloc=round(w.mean(),1),blocmax=round(w.max(),1),moy12=round(S.mean(),1),appmax=round(A.max(),1),app2=int((A>2).sum()),app1=int((A>1).sum()),un=un,solo=solo,paires=len(m.pairs),bas=w[:6,0].round(0).tolist())
_old=opt.relflex
def relflex2(m,keep,pairs):
    "souplesse sous le poids : écart entre les deux pièces (au point milieu) quand on tient le modèle d'un côté"
    base=_old(m,keep,pairs)
    if not pairs or not ALPHA: return base
    W=poids(m);k0=[i for i,p in enumerate(m.P) if p['z']>=0];best=np.zeros(len(pairs))
    u=np.array([p[0] for p in pairs]);v=np.array([p[1] for p in pairs]);c=(m.cen[u]+m.cen[v])/2
    for mode in('base','gauche','droite'):
        key=(id(m),mode)
        if key not in CH:
            idx,J,k,ok,lu=lin(m,k0,mode,W);F=np.zeros((6*len(k0),3));q=6*idx[np.asarray(k0)];F[q,0]=F[q+1,1]=F[q+2,2]=W[k0]
            if len(CH)>6: CH.clear()
            CH[key]=(idx,lu.solve(F))
        idx,U=CH[key]
        for d in range(3):
            X=U[:,d].reshape(-1,6);f=lambda i:X[idx[i],:3]+np.cross(X[idx[i],3:],c-m.cen[i])
            # rotation relative + écart : ce qu'une pièce à cheval empêcherait
            e=np.linalg.norm(f(u)-f(v),axis=1)+2*np.linalg.norm(X[idx[u],3:]-X[idx[v],3:],axis=1);best=np.maximum(best,e)
    REF.append(float(np.quantile(best,.9)));ref=np.median(REF[-30:])
    return {p:base[p]*(1-ALPHA)+ALPHA*20*(b/ref)**2 for p,b in zip(pairs,best)}
CH={};REF=[];ALPHA=float(os.environ.get('ALPHA','0.8'))
opt.relflex=relflex2;improve.__globals__['relflex']=relflex2
if __name__=='__main__':
    src,dst,seed,secs=sys.argv[1],sys.argv[2],int(sys.argv[3]),float(sys.argv[4]);random.seed(seed);m=charge(src);cellules(m)
    ready(m)
    bad=lambda m:sorted({q[2]//3 for q,k in COIN.items() if q[2]%3==0 and (q not in m.occ or m.P[m.occ[q]]['color']!=k)})
    for (x,y,z),k in COIN.items():
        if z%3==0 and (x,y,z//3) in REQ: REQ[x,y,z//3]=k;OPT.discard((x,y,z//3))
    print('liserés rangs',bad(m),sum(q[2]%3==0 and (q not in m.occ or m.P[m.occ[q]]['color']!=k) for q,k in COIN.items()))
    if bad(m):
        L=bad(m)
        for ex in ([],[1],[14],[2,16],[5,9,17]):
            new,info=improve(m,sorted(set(L)|set(ex)),tlim=25,workers=1,noise=.2);print(L,ex,info,flush=True)
            if new is not None: m=new;break
    check(m)
    t=time.time();J,i=mesure(m);print('départ',round(J,3),i,'%.1fs'%(time.time()-t),flush=True);t0=time.time();n=0
    while time.time()-t0<secs:
        r=random.random();L={random.choice([2,3,4,5,6,7,8,9]) if r<.65 else random.choice([11,12,13]) if r<.72 else random.randrange(0,20)}
        if random.random()<.55:
            c=random.randrange(0,20)
            if all(abs(c-l)>1 for l in L): L.add(c)
        if random.random()<.3:
            c=random.randrange(2,14)
            if all(abs(c-l)>1 for l in L): L.add(c)
        try: new,info=improve(m,sorted(L),tlim=6,workers=1,noise=random.choice([.3,.8,1.6,3]),wsolo=random.choice([.6,1.2,2]))
        except Exception as e: print(L,'err',repr(e)[:80],flush=True);continue
        if new is None: continue
        try: check(new)
        except (AssertionError,KeyError) as e: continue
        Jn,i=mesure(new);n+=1
        if Jn<J-1e-6: m,J=new,Jn;json.dump({'parts':PARTS,'placements':m.P},open(dst,'w'));print(n,round(time.time()-t0),sorted(L),round(J,3),i,flush=True)
    print('fin',n,round(J,3))
