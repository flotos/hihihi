"""chaque appui au mieux de l'ordre : la pièce posée quand tout ce qu'elle ne bloque pas est déjà là"""
import os,sys,json;os.environ.setdefault('HAUT','7')
from formes import *;import opt_formes as opt5
def bloque(s):
    "pour chaque pièce : tout ce qui ne peut être posé qu'après elle (au-dessus dans une colonne, de proche en proche)"
    n=len(s.P);col=defaultdict(list)
    for i,p in enumerate(s.P):
        r=s.shape(p)
        for a in range(r['w']):
            for b in range(r['d']): col[p['x']+a,p['y']+b].append((p['z'],i))
    up=defaultdict(set)
    for l in col.values():
        l.sort()
        for (_,u),(_,v) in zip(l,l[1:]): up[u].add(v)
    D={}
    for i in sorted(range(n),key=lambda i:-s.P[i]['z']):
        D[i]=set().union(*[{j}|D[j] for j in up[i]]) if up[i] else set()
    return D
def relie(s,keep):
    G=s.graph(sorted(keep));t={i for i in keep if s.P[i]['z']==0};return set().union(*[c for c in nx.connected_components(G) if c&t])
def tard(s,W=None):
    W=poids(s) if W is None else W;D=bloque(s);out=[]
    for i,p in enumerate(s.P):
        if p['z']==0: continue
        k=relie(s,set(range(len(s.P)))-D[i])
        if i not in k: continue
        out.append(table(s,sorted(k),[i],W)[0])
    return out
if __name__=='__main__':
    m=opt5.charge(sys.argv[1]);tot=[]
    for n,ids,fl in opt5.decoupe(m):
        if n=='petit': continue
        s=sous(m,ids,fl);A=sorted(tard(s),reverse=True);tot+=A
        print(n,len(ids),'>1:',sum(a[0]>1 for a in A),[(round(float(a[0]),1),desc(m,s.P[a[1]]['src'])[:-7],'t%d'%(s.P[a[1]]['z']//3)) for a in A if a[0]>1],flush=True)
    print('TOTAL',sum(a[0]>1 for a in tot),'pire',max(a[0] for a in tot))
