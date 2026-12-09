#!/usr/bin/env python3
"""sheet.py <sortie.png> <vue> <id1,id2,...> [étiquettes séparées par des virgules] : planche côte à côte."""
import sys
from PIL import Image, ImageDraw, ImageFont
S = '/tmp/claude-0/s/505972600353/scratchpad'
out, view, ids = sys.argv[1], sys.argv[2], sys.argv[3].split(',')
labels = sys.argv[4].split(',') if len(sys.argv) > 4 else ids
H = 520
ims = []
for i in ids:
    p = f'{S}/ref/{i[4:]}.png' if i.startswith('ref:') else f'{S}/variants/{i}/{view}.png'
    im = Image.open(p).convert('RGB')
    ims.append(im.resize((int(im.width * H / im.height), H), Image.LANCZOS))
W = sum(i.width for i in ims) + 24 * (len(ims) + 1)
sheet = Image.new('RGB', (W, H + 70), 'white')
d = ImageDraw.Draw(sheet)
try: f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 30)
except Exception: f = ImageFont.load_default()
x = 24
for im, l in zip(ims, labels):
    sheet.paste(im, (x, 58)); d.text((x, 14), l, fill=(20, 20, 20), font=f); x += im.width + 24
sheet.save(out); print(out, sheet.size)
