"""python3 formes_json.py src.json dst : lignes [pièce, couleur, x, y, z, rot, forme] ; forme 0 = finitions"""
import os,sys,json;os.environ.setdefault('HAUT','7')
import opt_formes as opt5
ID={'coque':1,'avant':2,'arrière':3,'tête':4,'patte avant mur':5,'patte avant':6,'patte levée':7,'patte dressée':8}
m=opt5.charge(sys.argv[1]);F={i:ID.get(n,0) for n,ids,_ in opt5.decoupe(m) for i in ids}
R=sorted(([p['part'],p['color'],p['x'],p['y'],p['z'],p['rot'],F[i]] for i,p in enumerate(m.P) if p['z']>=0),key=lambda r:(r[4],r[3],r[2]))
open(sys.argv[2],'w').write('[\n'+',\n'.join(' '+json.dumps(r) for r in R)+'\n]\n');print(len(R),opt5.Counter(r[6] for r in R))
