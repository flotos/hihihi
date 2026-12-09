#!/usr/bin/env python3
"""Écrit w3.json : synthèses, candidats complets, juges, introduction, recommandations, chronologie, questions."""
import json, os

S = '/tmp/claude-0/s/505972600353/scratchpad'
DIM = lambda n, x, z, cm: f'{n} pièces · {x}×12 tenons × {z} plates · {cm} cm · modèle valide'
have = lambda i: os.path.exists(f'{S}/variants/{i}/front.png')


def table(caption, cols, rows, best=None):
    head = ''.join(f'<th scope="col">{c}</th>' for c in cols)
    body = ''.join(
        f'<tr{" class=\"best\"" if r[0] == best else ""}><th scope="row">{r[0]}</th>' + ''.join(f'<td>{c}</td>' for c in r[1:]) + '</tr>'
        for r in rows)
    return f'<div class="tablewrap"><table><caption>{caption}</caption><thead><tr>{head}</tr></thead><tbody>{body}</tbody></table></div>'


HC = ['Tête', 'Rang', 'Masque', 'Silhouette', 'Oreilles', 'Yeux', 'Propreté', 'Volume', 'Total /60']
j1 = [('h4 carte blanche A', '1', 7, 6, 7, 7, 6, 8, 41), ('h1 masque fidèle', '2', 8, 4, 5, 7, 6, 6, 36),
      ('h6 carte blanche A, suite', '3', 6, 7, 3, 6, 5, 6, 33), ('h5 carte blanche B', '4', 5, 5, 5, 4, 7, 6, 32),
      ('h2 crinière large', '5', 3, 6, 3, 5, 5, 5, 27), ('h3 volumes resculptés', '6', 4, 3, 4, 5, 3, 5, 24),
      ('base (v13)', '7', 3, 4, 5, 6, 7, 6, 31)]
j2 = [('h4 carte blanche A', '1', 7, 7, 5, 6, 7, 7, 39), ('h5 carte blanche B', '2', 6, 6, 6, 5, 6, 7, 36),
      ('h1 masque fidèle', '3', 5, 4, 5, 6, 6, 6, 32), ('h6 carte blanche A, suite', '4', 5, 6, 2, 6, 4, 4, 27),
      ('base (v13)', '5', 3, 4, 5, 5, 7, 6, 30), ('h3 volumes resculptés', '6', 3, 3, 4, 2, 5, 4, 21),
      ('h2 crinière large', '7', 2, 4, 3, 5, 3, 4, 18)]
BC = ['Corps', 'Rang', 'Croissant', 'Pattes arrière', 'Pattes avant', 'Ventre et robe', 'Queue', 'Propreté', 'Total /60']
j3 = [('b1 pattes arrière', '1', 8, 6, 6, 7, 5, 5, 37), ('base (v13)', '2', 5, 3, 6, 7, 5, 6, 32),
      ('b3 croissant redessiné', '3', 5, 3, 7, 6, 6, 5, 32), ('b2 robe et ventre', '4', 5, 3, 6, 4, 4, 6, 28)]

k1 = [('h10 carte blanche B, suite', '1', 7, 7, 6, 6, 6, 7, 39), ('h4 carte blanche A', '2', 7, 5, 4, 6, 6, 6, 34),
      ('h7 masque fidèle, suite', '3', 6, 6, 3, 6, 5, 6, 32), ('base (v13)', '4', 4, 6, 6, 5, 8, 6, 35),
      ('h8 crinière + masque', '5', 5, 5, 3, 5, 4, 4, 26), ('h11 synthèse A', '6', 3, 5, 3, 4, 4, 4, 23),
      ('h9 volumes resculptés, suite', '7', 3, 4, 5, 3, 3, 4, 22)]
k2 = [('h10 carte blanche B, suite', '1', 7, 8, 6, 5, 7, 7, 40), ('h4 carte blanche A', '2', 7, 5, 3, 6, 6, 6, 33),
      ('base (v13)', '3', 4, 5, 6, 6, 8, 6, 35), ('h9 volumes resculptés, suite', '4', 5, 6, 6, 7, 5, 5, 34),
      ('h7 masque fidèle, suite', '5', 5, 4, 3, 5, 5, 6, 28), ('h8 crinière + masque', '6', 4, 3, 2, 5, 4, 4, 22),
      ('h11 synthèse A', '7', 2, 4, 3, 2, 4, 4, 19)]

WC = ['Sculpture', 'Rang', 'Visage', 'Pose en croissant', 'Propreté', 'Charme au mur', 'Total /40']
m1 = [('c6 candidat sage', '1', 7, 8, 7, 7, 29), ('c1 candidat 1', '2', 7, 8, 6, 7, 28),
      ('c7 candidat pari (grande tête)', '3', 4, 8, 4, 6, 22), ('base (v13)', '4', 3, 5, 6, 5, 19)]
m2 = [('c1 candidat 1', '1', 7, '7,5', 6, 7, '27,5'), ('c6 candidat sage', '2', 6, '7,5', '7,5', '6,5', '27,5'),
      ('c7 candidat pari (grande tête)', '3', '5,5', 6, 5, '6,5', 23), ('base (v13)', '4', '3,5', '4,5', '5,5', '4,5', 18)]

judges = f'''
<h3 class="sub">Premier tour : les têtes de la première vague</h3>
<div class="prose">
<p>Les rendus de la première vague ont été montrés à trois juges sans leur dire qui avait fait quoi ni laquelle était la
tête actuelle : des lettres à la place des noms, la photo comme seule cible. Deux juges pour les têtes (un par modèle), un pour les corps.</p>
</div>
{table('Têtes, juge Opus', HC, j1, 'h4 carte blanche A')}
{table('Têtes, juge du modèle de la session', HC, j2, 'h4 carte blanche A')}
<div class="prose">
<p><b>Ce sur quoi ils sont d'accord.</b></p>
<ul>
<li>h4 d'abord, pour la raie sombre du front, les joues larges et le volume de trois quarts. Ses oreilles en tours sont son gros défaut.</li>
<li>La tête actuelle est « générique » : masque limité au museau, pas de raie, pas de crinière.</li>
<li>Le menton doit rester sombre (c'est la zone la plus sombre de la photo) : pas de lèvre crème, pas de barbe, pas de plastron.</li>
<li>Pas de « lunettes » claires sous les yeux : de l'orange, au plus du caramel.</li>
<li>Le dessus du crâne est roux soutenu sur la photo ; la calotte claire est fausse partout.</li>
</ul>
<p><b>Ce qu'aucune tête ne faisait encore, d'après eux.</b> Un masque en triangle (large au museau, il englobe le coin interne
des yeux et finit en pointe sur le front), un fin halo clair autour de la truffe, des oreilles en triangle plus larges que hautes,
à demi enfouies. C'est le cahier des charges des deux têtes de synthèse.</p>
<p><b>Là où je ne les suis pas.</b> Ils classent h2 (crinière large) dans les dernières : le sable trop blanc et le masque
absent la plombaient. Sa suite h8, sans le blanc et avec le masque, me paraît au contraire l'une des deux meilleures. Les juges
n'ont vu que la première vague.</p>
</div>
<h3 class="sub">Second tour : les têtes affinées et les candidats complets</h3>
<div class="prose">
<p>Deux nouveaux juges, toujours à l'aveugle, ont vu les têtes de la deuxième vague, la gagnante du premier tour (h4) et la tête
actuelle, puis trois sculptures entières : la v13 et les deux candidats.</p>
</div>
{table('Têtes, second tour, juge Opus', HC, k1, 'h10 carte blanche B, suite')}
{table('Têtes, second tour, juge du modèle de la session', HC, k2, 'h10 carte blanche B, suite')}
<div class="prose">
<ul>
<li><b>h10 est première pour les deux juges</b>, devant h4. « La seule avec une crinière large, la liste sombre entre les yeux et des oreilles triangulaires. »</li>
<li><b>Sculptures entières : le candidat 1 est premier pour les deux.</b> Le candidat 2 et la v13 se partagent les places suivantes.</li>
<li><b>Ils n'aiment pas h8</b>, que je défendais : ses oreilles basses sur les côtés et ses touffes claires leur font lire « un lion ou un singe ». Je l'ai laissée dans mes favorites pour que tu tranches, mais je note que je suis seul de mon avis.</li>
<li><b>Ce qu'ils demandent pour h10 :</b> des oreilles plus larges et écartées avec un liseré orange, des joues caramel plutôt que sable, plus de facette rougeâtre sous le menton, et des yeux qui ne touchent pas le brun du masque.</li>
<li><b>Ce qu'ils reprochent au candidat 1 :</b> les deux pattes avant se lisent comme une seule rampe ; le ventre et le flanc font patchwork ; la patte arrière proche n'a ni cuisse ni pied lisibles ; la patte dressée finit en crochet carré. Les deux versions affinées (c3, c4) partent de cette liste.</li>
<li><b>Une réserve sur leurs remarques :</b> le dessus du museau et du front leur paraît gris ou pâle. Ces pièces sont bien brun foncé et fauves : c'est l'éclairage du rendu sur les pentes. En vrai, l'écart sera plus faible.</li>
</ul>
</div>
<h3 class="sub">Troisième tour : les deux aboutissements face à la v13</h3>
<div class="prose">
<p>Deux derniers juges, à l'aveugle, ont comparé quatre sculptures entières : la v13, le candidat 1, le candidat sage et le candidat pari.</p>
</div>
{table('Sculptures entières, juge Opus', WC, m1, 'c6 candidat sage')}
{table('Sculptures entières, juge du modèle de la session', WC, m2, 'c1 candidat 1')}
<div class="prose">
<ul>
<li><b>La v13 est dernière pour les deux</b>, avec 9 à 10 points d'écart sur 40 : l'heure a servi à quelque chose.</li>
<li><b>Le candidat sage et le candidat 1 sont à égalité.</b> Un juge met le sage devant, l'autre le candidat 1, à un point près. Ils ont la même tête ; le sage a le corps le plus propre et le ventre le plus franc, le candidat 1 a de meilleures oreilles.</li>
<li><b>La grande tête ne passe pas telle quelle, pour les deux.</b> « Elle agrandit le bruit » : la surface gagnée est remplie de tuiles claires en damier, un bandeau clair fait lunettes entre les yeux, et le croissant vire au cœur. Ils retiennent ses oreilles et sa collerette, à reporter sur la tête normale.</li>
<li><b>Les oreilles du candidat sage sont trop écrasées</b> : « trois créneaux sur le crâne, lecture ours ou chow ». Je l'avais noté sur sa fiche ; les juges confirment que c'est le premier réglage à faire.</li>
<li><b>Le panache de la queue s'est perdu</b> dans toute la lignée du nouveau corps : il n'en reste qu'une marche crème sous le ventre. Celui de la v13 était le plus lisible des quatre.</li>
<li><b>Les yeux</b> touchent le masque et se réduisent à une fente d'une plate : « regard endormi ». Les descendre ou les écarter d'un tenon.</li>
<li><b>Leur hybride :</b> la tête et les oreilles du candidat 1, élargies en triangle à intérieur sombre comme sur la grande tête, sur le corps et le ventre du candidat sage, avec un vrai panache recourbé en bas à droite.</li>
</ul>
</div>
<h3 class="sub">Corps, premier tour</h3>
{table('Corps, juge Opus', BC, j3, 'b1 pattes arrière')}
<div class="prose">
<ul>
<li>b1 est « la seule dont le croissant se lit vraiment » : la patte levée ferme la lune. Reproche : patte en escalier fin, sans vraie cuisse, qui peut passer pour une deuxième queue.</li>
<li>Le ventre de la base est jugé le plus naturel ; celui de b2 trop réduit, et sa bande brun-rouge « fait couture ».</li>
<li>b3 a les meilleures pattes avant, mais le juge les trouve massives.</li>
<li>Manque partout : une patte arrière vraiment pliée (cuisse, genou, jarret) et un panache qui s'enroule en volume.</li>
</ul>
</div>'''

X = dict(sections=[], patch={})
X['sections'].append(dict(pos=99, id='juges', nav='Juges', title='Sept avis à l’aveugle, en trois tours',
                          lead="Des avis extérieurs à chaque vague, pour ne pas me fier qu'à mon œil.", html=judges))

extra = f'{S}/page/w3-items.py'
exec(open(f'{S}/page/w3-head.py').read())
if os.path.exists(extra):
    exec(open(extra).read())

json.dump(X, open(f'{S}/page/w3.json', 'w'), ensure_ascii=False, indent=1)
print('w3.json écrit')
