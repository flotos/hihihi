"""opt.py, où chaque pièce est comptée tenue dans le sens où sa forme se monte (la coque à l'envers)"""
import sys,time,random,re,copy
from cells import ext,vis
from elas import *
from ortools.sat.python import cp_model
NOUG={('plate_2x3',-11,33),('curved_2x1',-11,34),('plate_1x2',-9,34),('tile_1x2',-9,35)}
def amend(m):
    "pied de la patte levée reculé d'un tenon : la plate 2x3 coiffe aussi la pente de derrière"
    for p in m.P:
        if p['color']=='medium_nougat' and p['x'] in(23,24) and (p['part'],p['y'],p['z']) in NOUG: p['y']+=1
    for p in m.P: # patte dressée : le pied de la jambe en profondeur, sur six tenons ; la petite pente du genou passe derrière
        if (p['part'],p['x'],p['y'],p['z'],p['rot'])==('brick_2x3',26,-2,39,0): p['rot']=90
        if p['part']=='cheese_1x2' and p['color']=='dark_orange' and (p['x'],p['z'])==(28,42): p.update(x=26,y=0,rot=180)
        if p['part']=='cheese_1x1' and (p['x'],p['z'])==(28,42): p.update(x=28+p['y'],y=0,rot=180)
    m.index();return m
RECOL={(5,-5,52):'dark_orange',(9,-5,52):'dark_orange',**{(x,y,z):'black' for x in(6,7,8) for y in(-7,-6) for z in(36,37,38)}}
F0=amend(M('plein.json'));VIS=vis(F0,ext(F0));PARTS=F0.parts
BOX=re.compile(r'^brick_\d+x\d+$');SL=re.compile(r'^slope_45_2x(\d)(_inv)?$')
def fixed(p): return (p['x'],p['y'],p['z'])==(26,-2,39) or p['z']<0 or p['z']%3 or p.get('step') is not None or not(BOX.match(p['part']) or SL.match(p['part'])) or (p['color']=='reddish_brown' and p['part']!='brick_2x4') or p['color']=='dark_brown' or (p['color']=='black' and p['z']==36) or p.get('fix')
def boxcells(p,r): return [(p['x']+a,p['y']+b) for a in range(r['w']) for b in range(r['d'])]
import os
ORIG=M('base.json')
BASE=amend(M(os.environ.get('SOCLE','y1.json')))
def want(q): return RECOL.get(q) or BASE.P[BASE.occ[q]]['color']
def coins(m):
    "cellules dont une face se voit à côté du pan incliné d'une pente"
    out=set()
    for p in m.P:
        t=p['part']
        if p['z']<0 or PARTS[t]['fam']!='slope' and not t.startswith(('slope','cheese','curved')): continue
        r=m.shape(p);cs=[(a,b) for a in range(r['w']) for b in range(r['d'])]
        full={tuple(q) for q in r['studs']} if '_inv' not in t else {tuple(q) for q in r['under']}
        ax=0 if p['rot']%180==0 else 1 # l'arête court selon x à rot 0
        for a,b in cs:
            if (a,b) in full: continue
            for s_ in(-1,1):
                q=(p['x']+a+(s_ if ax==0 else 0),p['y']+b+(s_ if ax==1 else 0))
                for k in range(PARTS[t]['h']): out.add((*q,p['z']+k))
    return out
_A=amend(M('base.json'))
COIN={q:_A.P[_A.occ[q]]['color'] for q in coins(_A) if q in _A.occ and q not in VIS and not _A.P[_A.occ[q]]['part'].startswith(('slope','cheese','curved'))}
REQ={} # (x,y,c)-> couleur exigée ou None (libre) ; facultatif si vide permis
OPT=set()
for i,p in enumerate(BASE.P):
    if fixed(p) or not BOX.match(p['part']): continue
    for x,y in boxcells(p,BASE.shape(p)):
        v=any((x,y,p['z']+k) in VIS for k in range(3))
        REQ[x,y,p['z']//3]=p['color'] if v else None
        if not v: OPT.add((x,y,p['z']//3))
for (x,y,z),k in COIN.items():
    if (x,y,z//3) in REQ and z%3==0: REQ[x,y,z//3]=k;OPT.discard((x,y,z//3))
for (x,y,z),k in RECOL.items():
    if (x,y,z//3) in REQ: REQ[x,y,z//3]=k
for (x,y,z) in F0.occ:
    if z>=0 and z%3==0 and all((x,y,z+k) in F0.occ and (x,y,z+k) not in BASE.occ for k in range(3)): REQ[x,y,z//3]=None;OPT.add((x,y,z//3))
CAP={(25,0,9),(25,1,9),(7,0,16),(7,1,16)} # coiffe de l'accroche : une seule grande brique sur les deux tenons
MUSTFILL=CAP|{(25,0,7),(25,1,7),(7,0,14),(7,1,14)}|{(x,y,12) for x in(26,27) for y in(-2,-1,0) if (x,y,12) in REQ}
OPT-=MUSTFILL
SEUL={(5,-5,15),(9,-5,15),(12,-5,6)} # sous une petite pile : jamais une 1x1
def capok(cs,area): n=len(CAP&set(cs));return n==0 or (n==2 and area>=8)
def units(p,m):
    "décompose une pente en unités 2x1 le long de l'arête"
    n=int(SL.match(p['part'])[1]);inv=SL.match(p['part'])[2] or '';r=p['rot'];sh=m.shape(p)
    return [((p['x']+k,p['y']) if r%180==0 else (p['x'],p['y']+k),r,inv,p['color'],p['z']//3) for k in range(n)]
def neigh(m,skip):
    st={};un={}
    for i,p in enumerate(m.P):
        if i in skip: continue
        r=m.shape(p);h=PARTS[p['part']]['h']
        for a,b in r['studs']: st[p['x']+a,p['y']+b,p['z']+h]=i
        for a,b in r['under']: un[p['x']+a,p['y']+b,p['z']]=i
    return st,un
def relflex(m,keep,pairs):
    "souplesse relative (trace) entre paires de pièces, au point milieu"
    if not pairs: return {}
    idx,J,k,ok,lu=state(m,keep);F=np.zeros((6*len(keep),3*len(pairs)))
    for j,(u,v) in enumerate(pairs):
        c=(m.cen[u]+m.cen[v])/2
        for q,s in((u,1),(v,-1)):
            for d in range(3):
                f=np.eye(3)[d]*s;F[6*idx[q]:6*idx[q]+3,3*j+d]+=f;F[6*idx[q]+3:6*idx[q]+6,3*j+d]+=np.cross(c-m.cen[q],f)
    U=lu.solve(F);t=np.einsum('ij,ij->j',F,U).reshape(-1,3).sum(1)
    return dict(zip(pairs,t))
def metric(m):
    ready(m);P=m.P;keep=[i for i,p in enumerate(P) if p['z']>=0]
    c,b,cm=caps(m,keep,keep);fin=np.minimum(cm.sum(1),100);capf=c.min(1)
    pre=[];capp=[]
    for l in range(1,19):
        k=[i for i in keep if P[i]['z']<3*l+3];n=[i for i in k if P[i]['z']>=3*l]
        if n:
            c,b,cc=caps(m,k,n);pre+=list(np.minimum(cc.sum(1),100));capp+=list(c.min(1))
    below=defaultdict(int);nb=Counter()
    for (a,bb),cs in m.pairs.items(): below[bb]+=len(cs);nb[bb]+=1
    area=lambda i:m.shape(P[i])['w']*m.shape(P[i])['d']
    one=sum(1 for i in keep if P[i]['z']>0 and area(i)>1 and below[i]==1);solo=sum(1 for i in keep if P[i]['z']>0 and area(i)>1 and nb[i]==1)
    bad=float(np.mean(np.maximum(0,np.log(.35/np.asarray(capp)))))+float(np.mean(np.maximum(0,np.log(.45/capf))))
    lc=lambda a:float(np.mean(np.log(np.asarray(a))))
    J=lc(fin)+1.5*lc(pre)-1.0*lc(capp)-lc(capf)+0.08*one+0.005*solo+3*bad
    return J,dict(bad=round(bad,3),fin=round(float(np.mean(fin)),2),pre=round(float(np.mean(pre)),2),cap05=round(float(np.quantile(capp,.05)),3),capf05=round(float(np.quantile(capf,.05)),3),un=one,solo=solo,paires=len(m.pairs))
HAUT=int(os.environ.get('HAUT','7'))
def improve(m,levels,tlim=8,noise=.15,workers=4,wsolo=1.2):
    P=m.P;free={i for i,p in enumerate(P) if not fixed(p) and p['z']//3 in levels}
    st,un=neigh(m,free);md=cp_model.CpModel()
    inv=Counter((P[i]['part'],P[i]['color']) for i in free)
    cells_l=defaultdict(list)
    for (x,y,c) in REQ:
        if c in levels: cells_l[c].append((x,y))
    U={u:[] for i in free if SL.match(P[i]['part']) for u in units(P[i],m)}
    cov=defaultdict(list);bykind=defaultdict(list);cands=[];hints={(P[i]['part'],P[i]['color'],P[i]['x'],P[i]['y'],P[i]['z'],P[i]['rot'] if SL.match(P[i]['part']) else P[i]['rot']%180) for i in free}
    pairL=defaultdict(list);obj=[]
    def add(part,color,x,y,c,rot):
        r=PARTS[part]['rots'][rot//90];z=3*c
        nbB=Counter(st[k] for a,b in r['under'] if (k:=(x+a,y+b,z)) in st);nbA=Counter(un[k] for a,b in r['studs'] if (k:=(x+a,y+b,z+3)) in un)
        hint=(part,color,x,y,z,rot) in hints;sB=sum(nbB.values()) if c not in(0,HAUT) else 0;sA=sum(nbA.values()) if c!=HAUT-1 else 0
        # sens de pose : la coque se monte à l'envers (tenue par le dessus), le reste à l'endroit
        s=(sA if c<HAUT-1 else sB) if c!=HAUT else sA
        if sA+sB==0 and not hint: return None
        v=md.NewBoolVar('');md.AddHint(v,int(hint));cands.append((v,part,color,x,y,z,rot))
        bykind[part,color].append(v);pen=0.
        ar=r['w']*r['d']
        if ar>1:
            if sA+sB<=1: pen+=30
            if s<=1: pen+=14
            elif s==2 and ar>4: pen+=4
            pen+=2*(1-s/ar)
            if len(nbA if c<HAUT-1 or c==HAUT else nbB)==1: pen+=wsolo
        if ar==1 and not nbA: pen+=2
        pen+=random.random()*noise
        obj.append((v,-pen))
        B=sorted(nbB);A=sorted(nbA)
        for a in range(len(B)):
            for b in range(a): pairL['b',c,B[b],B[a]].append(v)
        for a in range(len(A)):
            for b in range(a): pairL['a',c,A[b],A[a]].append(v)
        return v
    for (part,color) in inv:
        rs=PARTS[part]['rots']
        if BOX.match(part):
            for rot in ((0,) if rs[0]['w']==rs[0]['d'] else (0,90)):
                w,d=rs[rot//90]['w'],rs[rot//90]['d']
                for c in levels:
                    for (x,y) in cells_l[c]:
                        cs=[(x+a,y+b,c) for a in range(w) for b in range(d)]
                        if all(q in REQ and REQ[q] in(None,color) for q in cs) and capok(cs,w*d) and not(w*d==1 and (x,y,c) in SEUL):
                            v=add(part,color,x,y,c,rot)
                            if v is not None:
                                for q in cs: cov[q].append(v)
        else:
            n=int(SL.match(part)[1]);iv=SL.match(part)[2] or ''
            for ((x,y),r,i2,col,c) in list(U):
                if i2!=iv or col!=color: continue
                us=[((x+k,y) if r%180==0 else (x,y+k),r,iv,col,c) for k in range(n)]
                if all(u in U for u in us):
                    v=add(part,color,x,y,c,r)
                    if v is not None:
                        for u in us: U[u].append(v)
    for q in REQ:
        if q[2] in levels:
            if q in OPT: md.AddAtMostOne(cov[q])
            else: md.AddExactlyOne(cov[q])
    for u,l in U.items(): md.AddExactlyOne(l)
    for k,n in inv.items(): md.Add(sum(bykind[k])==n)
    # appui des pièces fixes du dessus
    cur=defaultdict(int)
    for (a,b),cs in m.pairs.items(): cur[b]+=len(cs)
    for i,p in enumerate(P):
        if i in free or p['z']%3 or p['z']//3-1 not in levels: continue
        r=m.shape(p);z=p['z'];fx=0;vs=[]
        for a,b in r['under']:
            q=(p['x']+a,p['y']+b,z)
            if q in st: fx+=1
            elif (q[0],q[1],z//3-1) in REQ:
                if (q[0],q[1],z//3-1) in OPT: vs+=cov[q[0],q[1],z//3-1]
                else: fx+=1
            # pentes du lot : tenons inchangés
        fx+=sum(1 for (a,b),cs in m.pairs.items() if b==i and a in free and SL.match(P[a]['part']) for _ in cs)
        need=min(cur[i],max(2,len(r['under'])//2))
        if fx<need: md.Add(sum(vs)+fx>=need)
    # poids des ponts
    W={}
    for c in levels:
        bas=c<HAUT;R=lambda p:p['z']//3
        for t in 'ab':
            pr=[(u,v) for (tt,cc,u,v) in pairL if tt==t and cc==c]
            if not pr or (t=='b' and c==HAUT) or (t=='a' and c==HAUT-1): continue # d'une forme à l'autre : poids fixe
            tot=[i for i,p in enumerate(P) if p['z']>=0 and (R(p)<HAUT)==bas]
            ts=set(tot);pr=[q for q in pr if q[0] in ts and q[1] in ts]
            pose=(t=='a')==bas # le côté déjà monté quand on pose ce rang
            for k,x in relflex(m,tot,pr).items(): W[t,c,*k]=(.4 if pose else .6)*min(4.,.5+np.log1p(max(x,0)))
            if pose:
                deja=[i for i in tot if (R(P[i])>c if bas else R(P[i])<c) and i not in free];ks=set(deja)
                for k,x in relflex(m,deja,[q for q in pr if q[0] in ks and q[1] in ks]).items(): W[t,c,*k]+=.6*min(4.,.5+np.log1p(max(x,0)))
    for k,l in pairL.items():
        w=W.get(k,.5);y1=md.NewBoolVar('');y2=md.NewBoolVar('');md.Add(y1+y2<=sum(l));obj+=[(y1,w),(y2,.35*w)]
    md.Maximize(sum(int(round(100*w))*v for v,w in obj))
    s=cp_model.CpSolver();s.parameters.max_time_in_seconds=tlim;s.parameters.num_workers=workers;s.parameters.relative_gap_limit=.003
    r=s.Solve(md)
    if r not in(cp_model.OPTIMAL,cp_model.FEASIBLE): return None,s.StatusName(r)
    new=[P[i] for i in range(len(P)) if i not in free]+[dict(part=a,color=b,x=x,y=y,z=z,rot=rot) for v,a,b,x,y,z,rot in cands if s.Value(v)]
    info=f"{s.StatusName(r)} cands={len(cands)} paires={len(pairL)} obj={s.ObjectiveValue()/100:.1f}/{s.BestObjectiveBound()/100:.1f}"
    return M({'parts':PARTS,'placements':new}),info
def check(m):
    c=lambda q:Counter((p['part'],p['color']) for p in q.P)
    assert c(m)==c(ORIG),'inventaire'
    for q in ((25,0,27),(7,0,48)): i=m.occ[q];assert m.occ[q[0],1,q[2]]==i and m.shape(m.P[i])['w']*m.shape(m.P[i])['d']>=8,'accroche'
    for x,y,c in MUSTFILL: assert (x,y,3*c) in m.occ
    for q,k in COIN.items(): assert q[2]%3 or (q in m.occ and m.P[m.occ[q]]['color']==k),('coin',q)
    for q in VIS:
        assert q in m.occ,('trou',q);assert m.P[m.occ[q]]['color']==want(q),(q,m.P[m.occ[q]])
if __name__=='__main__':
    src,dst,secs,seed=sys.argv[1],sys.argv[2],float(sys.argv[3]),int(sys.argv[4]);wk=int(sys.argv[5]) if len(sys.argv)>5 else 1
    random.seed(seed);m=amend(M(src));J,inf=metric(m);print('départ',round(J,3),inf,flush=True);t0=time.time();it=0
    def unl(m):
        b=Counter()
        for (a,c),cs in m.pairs.items(): b[c]+=len(cs)
        return [min(19,max(0,p['z']//3+random.choice([0,0,-1]))) for i,p in enumerate(m.P) if p['z']>0 and b[i]<2 and m.shape(p)['w']*m.shape(p)['d']>1 and not fixed(p)]
    while time.time()-t0<secs:
        UNL=unl(m)
        n=random.choice([1,1,2,2,3]);L=set()
        while len(L)<n:
            c=random.choice(UNL) if UNL and random.random()<.35 else random.randrange(0,20)
            if all(abs(c-l)>1 for l in L): L.add(c)
            elif random.random()<.2: break
        if (26,-1,36) not in m.occ: L={12,random.choice([5,6,7,8,9,10,14,15])};J=99
        it+=1;new,info=improve(m,sorted(L),tlim=6,workers=wk,noise=random.choice([.05,.3,.8]),wsolo=random.choice([.6,1.2,2]))
        if new is None: print(L,info,flush=True);continue
        try: check(new)
        except (AssertionError,KeyError) as e: print('refusé',repr(e)[:150],flush=True);continue
        check(new);Jn,i2=metric(new);ok=Jn<J-1e-6
        print(it,round(time.time()-t0),sorted(L),info,round(Jn,3),'OK' if ok else '-',i2 if ok else '',flush=True)
        if ok: m,J=new,Jn;json.dump({'parts':PARTS,'placements':m.P},open(dst,'w'))
