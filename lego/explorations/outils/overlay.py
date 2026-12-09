#!/usr/bin/env python3
"""Superpose en transparence un rendu de tête (vue de face) et la photo de la chienne.
usage : overlay.py rendu.png xg,yg,xd,yd ysommet ymenton sortie.png
  xg,yg,xd,yd : centres des deux yeux dans le rendu (pixels) ; ysommet : pointe des oreilles ; ymenton : bas du menton.
Sortie : 4 panneaux — photo redressée, superposition calée sur les yeux, superposition calée sur la hauteur
oreilles→menton, rendu seul ; avec les lignes repères (pointe des oreilles, base des oreilles, yeux, truffe, menton) de la photo."""
import sys, math
from PIL import Image, ImageDraw, ImageFont
PH = '/root/.claude/uploads/b1e68e01-1097-5d84-b324-2dd9f377c6cc/321ef964-image.jpg'
# repères mesurés sur la photo (pixels de l'original)
EL, ER = (870, 1170), (974, 1156)          # yeux (gauche et droite à l'image)
S = 2.0
W, H = 1100, 1100                          # taille d'un panneau
C = (W // 2, 620)

def photo():
    im = Image.open(PH).convert('RGB')
    mx, my = (EL[0] + ER[0]) / 2, (EL[1] + ER[1]) / 2
    ang = math.degrees(math.atan2(ER[1] - EL[1], ER[0] - EL[0]))
    im = im.rotate(ang, center=(mx, my), resample=Image.BICUBIC)
    box = (mx - C[0] / S, my - C[1] / S, mx + (W - C[0]) / S, my + (H - C[1]) / S)
    return im.crop(tuple(int(round(v)) for v in box)).resize((W, H), Image.LANCZOS)

# repères de la photo redressée, dans le panneau (mesurés une fois)
D_EYES = math.hypot(ER[0] - EL[0], ER[1] - EL[1]) * S

def place(model, eyes, scale, anchor_model, anchor_panel):
    m = model.resize((int(model.width * scale), int(model.height * scale)), Image.LANCZOS)
    out = Image.new('RGBA', (W, H), (255, 255, 255, 0))
    out.paste(m, (int(anchor_panel[0] - anchor_model[0] * scale), int(anchor_panel[1] - anchor_model[1] * scale)), m)
    return out

def main():
    path, eyes, ytop, ychin, outp = sys.argv[1], [float(v) for v in sys.argv[2].split(',')], float(sys.argv[3]), float(sys.argv[4]), sys.argv[5]
    ph = photo()
    md = Image.open(path).convert('RGBA')
    px = md.load()
    for y in range(md.height):                      # fond blanc → transparent
        for x in range(md.width):
            r, g, b, a = px[x, y]
            if r > 247 and g > 247 and b > 247: px[x, y] = (255, 255, 255, 0)
    em = ((eyes[0] + eyes[2]) / 2, (eyes[1] + eyes[3]) / 2)
    de = math.hypot(eyes[2] - eyes[0], eyes[3] - eyes[1])
    L = LINES
    s1 = D_EYES / de
    a = place(md, eyes, s1, em, C)
    s2 = (L['menton'] - L['pointe des oreilles']) / (ychin - ytop)
    b = place(md, eyes, s2, (em[0], ytop), (C[0], L['pointe des oreilles']))
    def blend(layer, alpha=0.55):
        l = layer.copy(); l.putalpha(l.getchannel('A').point(lambda v: int(v * alpha)))
        return Image.alpha_composite(ph.convert('RGBA'), l).convert('RGB')
    solo = Image.alpha_composite(Image.new('RGBA', (W, H), (255, 255, 255, 255)), b).convert('RGB')
    panels = [('Photo redressée', ph), ('Superposition calée sur les yeux', blend(a)),
              ('Superposition calée sur la hauteur oreilles → menton', blend(b)), ('Rendu, même calage', solo)]
    try: f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 30); f2 = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 22)
    except Exception: f = f2 = ImageFont.load_default()
    sheet = Image.new('RGB', (W * 2 + 30, (H + 60) * 2), 'white')
    for i, (t, im) in enumerate(panels):
        d = ImageDraw.Draw(im)
        for name, y in L.items():
            d.line([(0, y), (W, y)], fill=(0, 200, 255), width=2)
            d.text((8, y - 26), name, fill=(0, 200, 255), font=f2)
        ox, oy = (i % 2) * (W + 30), (i // 2) * (H + 60)
        sheet.paste(im, (ox, oy + 50))
        ImageDraw.Draw(sheet).text((ox + 8, oy + 8), t, fill='black', font=f)
    sheet.save(outp)
    print('écart yeux rendu', round(de), 'px ; échelle yeux', round(s1, 2), '; échelle hauteur', round(s2, 2))

# lignes repères de la photo redressée (y dans le panneau), mesurées à l'œil sur photo-droite.png
LINES = {'pointe des oreilles': 215, 'base des oreilles': 470, 'yeux': C[1], 'truffe': 835, 'menton': 950}
if __name__ == '__main__':
    if len(sys.argv) == 4 and sys.argv[1] == 'grid':
        im = Image.open(sys.argv[2]).convert('RGB'); d = ImageDraw.Draw(im)
        for y in range(0, im.height, 50): d.line([(0, y), (im.width, y)], fill=(0, 160, 255)); d.text((2, y + 1), str(y), fill=(0, 0, 255))
        for x in range(0, im.width, 50): d.line([(x, 0), (x, im.height)], fill=(0, 160, 255)); d.text((x + 2, 2), str(x), fill=(0, 0, 255))
        im.save(sys.argv[3])
    elif len(sys.argv) == 2 and sys.argv[1] == 'photo':
        p = photo(); d = ImageDraw.Draw(p)
        for y in range(0, H, 100): d.line([(0, y), (W, y)], fill=(0, 255, 255)); d.text((4, y + 2), str(y), fill=(0, 255, 255))
        for x in range(0, W, 100): d.line([(x, 0), (x, H)], fill=(0, 255, 255)); d.text((x + 2, 4), str(x), fill=(0, 255, 255))
        p.save('photo-droite.png')
    else:
        main()
