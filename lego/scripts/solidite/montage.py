import sys;from elas import *
from multiprocessing import Pool
m=ready(M(sys.argv[1]));n=max(p['st'] for p in m.P if p['z']>=0)
def one(s):
    keep=[i for i,p in enumerate(m.P) if p['st']<=s and p['z']>=0]
    c,b,cm=caps(m,keep,keep);q=c.min(1);new=[q[j] for j,i in enumerate(keep) if m.P[i]['st']==s]
    return s,q.min(),np.quantile(q,.05),min(new),float((q<.25).sum()),new
if __name__=='__main__':
    ev=int(sys.argv[2]) if len(sys.argv)>2 else 3
    with Pool(2) as po: R=po.map(one,range(1,n+1,ev),chunksize=1)
    new=[x for r in R for x in r[5]]
    print(sys.argv[1],n,'étapes | pire pièce moy',round(np.mean([r[1] for r in R]),3),'| 5% moy',round(np.mean([r[2] for r in R]),3),'| pièces <0.25 par étape',round(np.mean([r[4] for r in R]),1),'| pose: 5%/médiane',np.quantile(new,[.05,.5]).round(3),'<0.25:',sum(x<.25 for x in new))
