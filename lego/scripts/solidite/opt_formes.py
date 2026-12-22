"""réagencement pour un montage par formes (sans cale) : chaque forme se monte à plat, à l'envers pour la coque ; on garde ce qui baisse `mesure`
python3 opt_formes.py source.json resultat.json graine secondes (HAUT : premier rang des formes du haut ; ALPHA : part du poids)"""
import os;os.environ['OPENBLAS_NUM_THREADS']='1'
import warnings;warnings.filterwarnings('ignore')
import opt_sens as opt,sys,random,time,json
from opt_sens import *
from secousse import poids,secousse,appui,lin
R='reddish_brown';RECOL.update({(5,-5,52):R,(9,-5,52):R})
FINP=[{k:p[k] for k in ('part','color','x','y','z','rot')} for p in ORIG.P if p['z']<0]
def charge(f):
    d=json.load(open(f));P=d['placements'] if isinstance(d,dict) else [dict(part=r[0],color=r[1],x=r[2],y=r[3],z=r[4],rot=r[5]) for r in d]+FINP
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
import formes as FO
Z=3*opt.HAUT;ZT=int(os.environ.get('ZT','36'))
def decoupe(m):
    "coque, avant, tête, arrière, chaque patte, puis les petits groupes posés à la fin"
    P=m.P;GR=m.graph();hors=set();F=[('coque',[i for i,p in enumerate(P) if 0<=p['z']<Z],True)]
    comp=lambda ids:[sorted(c) for c in nx.connected_components(GR.subgraph([i for i in ids if i not in hors]))]
    tout=[i for i,p in enumerate(P) if p['z']>=Z]
    for nom,z,ok in PATTES:
        for C in comp([i for i in tout if P[i]['z']>=z]):
            if len(C)<45 and ok([P[i] for i in C]): F.append((nom,C,False));hors|=set(C)
    for C in comp([i for i in tout if P[i]['z']>=ZT]):
        if len(C)>60: F.append(('tête',C,False));hors|=set(C)
    for C in comp(tout):
        x=np.mean([P[i]['x'] for i in C]);nom='avant' if len(C)>50 and x<16 else 'arrière' if len(C)>40 else 'petit'
        if nom=='petit' and not any(P[v]['z']<Z and P[v]['z']>=0 for u in C for v in GR[u]):
            # aucun tenon sur la coque : il part avec la forme à laquelle il tient
            V={v for u in C for v in GR[u]}-set(C);k=max(range(len(F)),key=lambda k:len(V&set(F[k][1])))
            F[k]=(F[k][0],sorted(F[k][1]+C),F[k][2]);continue
        F.append((nom,C,False))
    return F
def zone(x0,x1,y0,y1,n): return lambda Q:len(Q)>=n and all(x0<=p['x']<=x1 and y0<=p['y']<=y1 for p in Q)
PATTES=[('patte avant mur',27,zone(15,24,-1,1,8)),('patte avant',33,zone(13,20,-6,-4,5)),('patte levée',30,zone(22,25,-11,-7,5)),('patte dressée',36,zone(24,29,-4,1,10))]
NOMS={'coque','avant','tête','arrière','patte avant mur','patte avant','patte levée','patte dressée'}
GROS={'coque','avant','tête','arrière'}
CACHE={}
def mesure(m,detail=False):
    F=decoupe(m);noms=[f[0] for f in F]
    if sorted(n for n in noms if n!='petit')!=sorted(NOMS): return 1e9,{'noms':noms}
    A=[];T={};uf=up_=0;so=0
    for n,ids,fl in F:
        cle=(n,tuple(sorted((P_['part'],P_['x'],P_['y'],P_['z'],P_['rot']) for P_ in (m.P[i] for i in ids))))
        if cle in CACHE:
            a_,so_,uf_,u_,t_=CACHE[cle];A+=a_;so+=so_;uf+=uf_;up_+=u_
            if t_ is not None: T[n]=t_
            continue
        s=FO.sous(m,ids,fl);W=poids(s);E=FO.rangs(s);av=(len(A),so,uf,up_)
        if n!='petit' and nx.number_connected_components(s.graph())>1:
            so+=nx.number_connected_components(s.graph())-1
        for keep,new in E[1:]: A+=[(x[0],n,FO.desc(m,s.P[x[1]]['src'])) for x in FO.table(s,keep,new,W)]
        lo=Counter();up=Counter()
        for (a,b),c in s.pairs.items(): lo[b]+=len(c);up[a]+=len(c)
        if n!='petit':
            uf+=sum(1 for i,p in enumerate(s.P) if FO.AREA(s,p)>1 and lo[i]+up[i]<=1);up_+=sum(1 for i,p in enumerate(s.P) if FO.AREA(s,p)>1 and (lo[i] if p['z'] else up[i])<=1)
            C=sorted(max(nx.connected_components(s.graph()),key=len));t,_=FO.tenir(s,C,W)
            if n in GROS: T[n]=np.sort(t)[::-1]
        if len(CACHE)>400: CACHE.clear()
        CACHE[cle]=(A[av[0]:],so-av[1],uf-av[2],up_-av[3],T.get(n) if n!='petit' else None)
    ready(m);W=poids(m);k=[i for i,p in enumerate(m.P) if p['z']>=0];S,_=secousse(m,k,W);S=np.sort(S)[::-1]
    a=np.array([x[0] for x in A]);c,_,_=caps(m,k,k);cf=c.min(1)
    J=1.2*sum(np.log(t[0])+np.log(t[:12].mean()) for t in T.values())/4*2+np.log(np.sort(a)[::-1][:15]).mean()+.07*(a>1).sum()+.15*(a>2).sum()+.4*max(0.,float(a.max())-2)+.8*uf+.3*up_+.3*so+1.2*np.log(S[0])+1.2*np.log(S[:12].mean())+2*float(np.maximum(0,np.log(.45/cf)).mean())
    i=dict(tenir={n:round(float(t[0]),1) for n,t in T.items()},appmax=round(float(a.max()),1),app1=int((a>1).sum()),app2=int((a>2).sum()),unfin=uf,unpose=up_,detach=so,fini=(round(float(S[0])),round(float(S[:12].mean()))),paires=len(m.pairs),cap5=round(float(np.quantile(cf,.05)),2))
    if detail: i['pires']=[(round(float(x[0]),1),)+x[1:] for x in sorted(A,reverse=True)[:14] if x[0]>1]
    return float(J),i
_old=opt.relflex
def relflex2(m,keep,pairs):
    "souplesse sous le poids : écart entre les deux pièces (au point milieu) quand on tient le modèle d'un côté"
    base=_old(m,keep,pairs)
    if not pairs or not ALPHA: return base
    W=poids(m);bas=m.P[pairs[0][0]]['z']<Z;k0=[i for i,p in enumerate(m.P) if p['z']>=0 and (not bas or p['z']<Z)];best=np.zeros(len(pairs))
    u=np.array([p[0] for p in pairs]);v=np.array([p[1] for p in pairs]);c=(m.cen[u]+m.cen[v])/2
    for mode in('base','gauche','droite'):
        key=(id(m),mode,bas)
        if key not in CH:
            idx,J,k,ok,lu=lin(m,k0,mode,W);F=np.zeros((6*len(k0),3));q=6*idx[np.asarray(k0)];F[q,0]=F[q+1,1]=F[q+2,2]=W[k0]
            if len(CH)>6: CH.clear()
            CH[key]=(idx,lu.solve(F),m)
        idx,U,_=CH[key]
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
    t=time.time();J,i=mesure(m);print('départ',round(J,3),mesure(m,True)[1],'%.1fs'%(time.time()-t),flush=True);t0=time.time();n=0
    while time.time()-t0<secs:
        r=random.random();L={random.randrange(0,20)}
        if random.random()<.55:
            c=random.randrange(0,20)
            if all(abs(c-l)>1 for l in L): L.add(c)
        if random.random()<.3:
            c=random.randrange(2,14)
            if all(abs(c-l)>1 for l in L): L.add(c)
        try: new,info=improve(m,sorted(L),tlim=6,workers=1,noise=random.choice([.3,.8,1.6,3]),wsolo=random.choice([.6,1.2,2]))
        except Exception as e: print(L,'err',repr(e)[:80],flush=True);continue
        if new is None: continue
        try:
            check(new);assert nx.is_connected(new.graph()),'détaché'
        except (AssertionError,KeyError) as e: continue
        Jn,i=mesure(new);n+=1
        if Jn<J-1e-6:
            m,J=new,Jn;json.dump({'parts':PARTS,'placements':m.P},open(dst,'w'));print(n,round(time.time()-t0),sorted(L),round(J,3),i,flush=True)
    print('fin',n,round(J,3))
