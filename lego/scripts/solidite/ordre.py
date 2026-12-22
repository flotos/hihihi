"""python3 ordre.py src.json etapes.json : appui sur chaque pièce, dans l'ordre réel des étapes, forme par forme (la table porte, rien ne cale)
 + ce que pèse le plus gros bout qui pend à un lien d'un seul tenon à la fin de chaque étape"""
import os,sys,json;os.environ.setdefault('HAUT','7')
from formes import *;import opt_formes as opt5
m=opt5.charge(sys.argv[1]);E=json.load(open(sys.argv[2]));at={f"{p['x']},{p['y']},{p['z']}":i for i,p in enumerate(m.P)};n=0;tot=[]
for st in E:
    if st['kind']!='form': n+=len(st['steps']);continue
    ids=[at[k] for s in st['steps'] for k in s];s=sous(m,ids,st['flip']);ix={p['src']:i for i,p in enumerate(s.P)};W=poids(s);keep=[];A=[];H=[]
    for e in st['steps']:
        n+=1;new=[ix[at[k]] for k in e];keep+=new
        T=table(s,keep,new,W);A+=[(x[0],n,desc(m,s.P[x[1]]['src'])[:-7]) for x in T if s.P[x[1]]['z']>0]
        # ponts : liens d'un seul tenon qui portent seuls un bout sans autre appui (hors table)
        Gk=s.graph(keep);nb=lambda a,b:len(s.pairs.get((a,b),s.pairs.get((b,a),())))
        for a,b in nx.bridges(Gk):
            if nb(a,b)>1: continue
            Gk.remove_edge(a,b);c=min((nx.node_connected_component(Gk,a),nx.node_connected_component(Gk,b)),key=lambda c:sum(W[i] for i in c));Gk.add_edge(a,b)
            if len(c)<len(keep) and not any(s.P[i]['z']==0 for i in c): H.append((round(float(sum(W[i] for i in c)),1),n,len(c)))
    a=sorted(A,reverse=True);print('forme',st['form'],'jusqu\'à',n,'| pire',[(round(float(x[0]),1),)+x[1:] for x in a[:4] if x[0]>1],'>1 :',sum(x[0]>1 for x in a),'>2 :',sum(x[0]>2 for x in a),'| pendu à un tenon (g, étape, pièces)',sorted(H,reverse=True)[:3]);tot+=[x[0] for x in a]
print('TOTAL >1',sum(t>1 for t in tot),'>2',sum(t>2 for t in tot),'pire',round(max(tot),1))
