from lib import *
from collections import deque
m=M('base.json');f=M('plein.json')
def ext(m):
    xs=[q[0] for q in m.occ];ys=[q[1] for q in m.occ];zs=[q[2] for q in m.occ]
    lo=(min(xs)-1,min(ys)-1,min(zs)-1);hi=(max(xs)+1,1,max(zs)+1)
    seen={lo};dq=deque([lo])
    while dq:
        q=dq.popleft()
        for d in((1,0,0),(-1,0,0),(0,1,0),(0,-1,0),(0,0,1),(0,0,-1)):
            n=tuple(a+b for a,b in zip(q,d))
            if n in seen or n in m.occ or any(n[k]<lo[k] or n[k]>hi[k] for k in range(3)): continue
            seen.add(n);dq.append(n)
    return seen
def vis(m,E): return {q for q in m.occ if any(tuple(a+b for a,b in zip(q,d)) in E for d in((1,0,0),(-1,0,0),(0,-1,0),(0,0,1),(0,0,-1)))}
if __name__=='__main__':
    E=ext(f);V=vis(f,E);print('plein: cellules',len(f.occ),'visibles',len(V),' modele',len(m.occ))
    print('dans modele hors plein',len(set(m.occ)-set(f.occ)))
    miss=[q for q in V if q not in m.occ];print('visibles absentes du modele',len(miss),miss[:9])
    dif=Counter((f.P[f.occ[q]]['color'],m.P[m.occ[q]]['color']) for q in V if q in m.occ);print({k:v for k,v in dif.items() if k[0]!=k[1]})
    E2=ext(m);print('exterieur du modele evide touchant interieur (hors mur):',len([q for q in E2 if q in f.occ]))
    # mobilité
    box=[i for i,p in enumerate(m.P) if p['part'].startswith('brick_') and p['z']>=0];print('briques',len(box),'z%3',Counter(m.P[i]['z']%3 for i in box))
