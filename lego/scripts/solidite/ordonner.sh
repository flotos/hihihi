#!/bin/bash
# ordonner.sh src.json nom : fichier du modèle, étapes de départ, réordonnancement par forme (4 à la fois), fichier final nom.pieces.json
cd "$(dirname "$0")"; export OPENBLAS_NUM_THREADS=1
cp $1 $2.src.json; set -- $2.src.json $2; python3 formes_json.py $1 $2.0.json >/dev/null && EURASIER_PIECES=$PWD/$2.0.json node etapes.mts $PWD/$2.e.json >/dev/null
for f in 1 3 4 "2 5 6 7 8"; do SECS=${SECS:-60} python3 repare.py $1 $2.e.json $2.r $f > $2.${f%% *}.log 2>&1 & done; wait
cat $2.[1-4].log
python3 - $2 <<'P'
import json,sys,glob
n=sys.argv[1];O={}
for f in glob.glob(n+'.r.*'):
    for k,e in enumerate(json.load(open(f))['steps']):
        for q in e: O[q]=k+1
R=json.load(open(n+'.0.json'))
for r in R:
    o=O.get(f'{r[2]},{r[3]},{r[4]}')
    if o: r.append(o)
open(n+'.pieces.json','w').write('[\n'+',\n'.join(' '+json.dumps(r) for r in R)+'\n]\n');print(len(R),sum(len(r)>7 for r in R),'pièces ordonnées')
P
