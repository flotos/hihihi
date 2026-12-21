import json
from collections import defaultdict,Counter
import networkx as nx
class M:
    def __init__(s,f):
        d=json.load(open(f)) if isinstance(f,str) else f
        s.parts=d['parts'];s.P=d['placements'];s.index()
    def shape(s,p): return s.parts[p['part']]['rots'][p['rot']//90]
    def index(s):
        P=s.P;s.stud={};s.occ={}
        for i,p in enumerate(P):
            r=s.shape(p);h=s.parts[p['part']]['h']
            for a,b in r['studs']: s.stud[p['x']+a,p['y']+b,p['z']+h]=i
            for a in range(r['w']):
                for b in range(r['d']):
                    for k in range(h):
                        q=(p['x']+a,p['y']+b,p['z']+k)
                        assert q not in s.occ,(q,p,P[s.occ[q]])
                        s.occ[q]=i
        s.pairs=defaultdict(list) # (low,up)->cells
        for i,p in enumerate(P):
            for a,b in s.shape(p)['under']:
                q=(p['x']+a,p['y']+b,p['z']);u=s.stud.get(q)
                if u is not None and u!=i: s.pairs[u,i].append(q)
    def graph(s,keep=None):
        G=nx.Graph();G.add_nodes_from(range(len(s.P)) if keep is None else keep)
        for (a,b),c in s.pairs.items():
            if a in G and b in G: G.add_edge(a,b,capacity=len(c))
        return G
def weak(m,keep=None,maxcut=3,skipfin=True):
    """blocs (>=2 pieces ou 1 piece) separes du reste par une coupe <=maxcut tenons"""
    keep=[i for i in (keep if keep is not None else range(len(m.P))) if not(skipfin and m.P[i]['z']<0)]
    G=m.graph(keep);out=[]
    for comp in nx.connected_components(G):
        H=G.subgraph(comp).copy()
        if len(H)<2: out.append((0,sorted(comp)));continue
        T=nx.gomory_hu_tree(H)
        for a,b,w in list(T.edges(data='weight')):
            if w<=maxcut:
                T.remove_edge(a,b);A=nx.node_connected_component(T,a);B=nx.node_connected_component(T,b);T.add_edge(a,b,weight=w)
                out.append((w,sorted(min(A,B,key=len))))
    return out
def desc(m,i):
    p=m.P[i];return f"{p['part']} {p['color']} [{p['x']},{p['y']},{p['z']}] st{p.get('st')}"
