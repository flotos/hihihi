#!/bin/bash
# vrender.sh <nom> [vues] : construit lego/variants/<nom>.model.ts et rend les vues dans
# scratchpad/variants/<nom>/ : front.png, iso.png, left.png (+ top, back si demandés),
# head.png (gros plan de face) et head-iso.png (gros plan de trois quarts).
S=/tmp/claude-0/s/505972600353/scratchpad
N=$1; V=${2:-front,iso,left}
O=$S/variants/$N
mkdir -p $O
cd /home/user/hihihi/lego
node bin/brick.mjs build variants/$N.model.ts -o $O/build 2>&1 | grep -v "^  \|^Fichiers\|^$" | cut -c1-400
[ -f $O/build/viewer.html ] || { echo "ÉCHEC : pas de viewer.html (modèle invalide ?)"; exit 1; }
npx tsx $S/vr.mts $O/build $O/raw $V >/dev/null 2>&1
python3 - "$O" "$V" <<'PY'
import sys
from PIL import Image, ImageChops
O,views=sys.argv[1:3]
names={'front':'render-front.png','iso':'render.png','left':'render-left.png','back':'render-back.png','top':'render-top.png','side':'render-side.png'}
for v in views.split(','):
    im=Image.open(f'{O}/raw/'+names.get(v, f'render-{v}.png')).convert('RGB')
    b=ImageChops.difference(im, Image.new('RGB', im.size, (255,255,255))).getbbox()
    c=im.crop(b); w,h=c.size
    if v=='front': c.crop((0,0,int(w*0.42),int(h*0.5))).save(f'{O}/head.png')
    if v=='iso': c.crop((0,0,int(w*0.5),int(h*0.52))).save(f'{O}/head-iso.png')
    c.thumbnail((1100,1100)); c.save(f'{O}/{v}.png')
print('rendus dans', O)
PY
