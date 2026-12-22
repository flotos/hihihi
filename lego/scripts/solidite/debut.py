"""première étape de chaque forme : trois pièces au plus, reliées ou au sol flanc contre flanc"""
import os,sys,json,itertools;os.environ.setdefault('HAUT','7')
from images import *
m=opt5.charge(sys.argv[1]);at={f"{p['x']},{p['y']},{p['z']}":i for i,p in enumerate(m.P)}
for f in sys.argv[3:]:
    st=json.load(open(f'{sys.argv[2]}.{f}'));ids=[at[k] for e in st['steps'] for k in e];s=sous(m,ids,st['flip']);ix={p['src']:i for i,p in enumerate(s.P)};o=O(s);regles(o);o.tol=str(f if 'f' in globals() else st['form'])=='3';E=[[ix[at[k]] for k in e] for e in st['steps']]
    P=o.s.P;print(f,[len(e) for e in E[:4]],[(desc(m,P[i]['src'])[:-7],P[i]['z']) for i in E[0]])
    if 1<len(E[0])<=3: continue
    if len(E[0])==1:
        if len(E[1])<=2 and o.valide([E[0]+E[1]]+E[2:]): st['steps']=[st['steps'][0]+st['steps'][1]]+st['steps'][2:];json.dump(st,open(f'{sys.argv[2]}.{f}','w'));print('réunies');continue
        E=[E[0]+E[1]]+E[2:]
    B=[]
    for r in (3,2):
        for a in itertools.combinations(E[0],r):
            dx=lambda i,j:max(o.box[i][0]-o.box[j][2],o.box[j][0]-o.box[i][2]);dy=lambda i,j:max(o.box[i][1]-o.box[j][3],o.box[j][1]-o.box[i][3])
            if any(P[i]['z'] for i in a) or any(not any(j!=i and sorted((dx(i,j)==0,dy(i,j)==0))==[False,True] and min(dx(i,j),dy(i,j))<0 for j in a) for i in a): continue
            H=[list(a),[i for i in E[0] if i not in a]]+E[1:]
            for H in (H,[H[0],H[1]+H[2]]+H[3:]):
                if o.valide(H): B.append((ch(o,H,0,3)+sum(lis(o,e) for e in H[:3])+(0 if len(H)>len(E) else lis(o,H[3])-lis(o,H[2])+0)*0+tient(o,H)-(4 if len(H)==len(E) else 0),H))
    if not B: print('rien');continue
    J,H=min(B,key=lambda b:b[0]);print('->',[len(e) for e in H[:4]],J,[desc(m,P[i]['src'])[:-7] for i in H[0]],ch(o,H,0,3))
    st['steps']=[[f"{m.P[P[i]['src']]['x']},{m.P[P[i]['src']]['y']},{m.P[P[i]['src']]['z']}" for i in e] for e in H];json.dump(st,open(f'{sys.argv[2]}.{f}','w'))
