"""Vague 2, synthèses, candidats, avis des juges, chronologie, questions."""
import json, os

S = '/tmp/claude-0/s/505972600353/scratchpad/page'


def apply(M, OPUS, SELF, DIM):
    heads2 = [
        dict(id='h10-libre-b2', by=SELF + ', 2ᵉ passe sur h5', title='Carte blanche B, suite', tier='top', tierLabel='La plus propre de face',
             intent="Corriger h5 : enlever la barbe claire, raccourcir le museau à l'œil, unifier le crâne.",
             changes=["Barbe sable supprimée : il reste un halo caramel d'une case autour du masque.",
                      "Mâchoire du bas brun foncé ; seuls la truffe et le dessus du nez restent noirs.",
                      "Taches sous les yeux réduites à une case caramel.",
                      "Crâne d'une seule teinte : le front monte en gradins, sans pentes claires.",
                      "Col de crinière agrandi pour arrondir le bas des joues."],
             works=["De face, c'est la tête la plus lisible : crâne fauve uni, T du masque, yeux à ses coins.",
                    "Le museau paraît plus court et plus sombre, comme sur la photo.",
                    "Le contour joue-crinière est continu et presque rond."],
             issues=["De trois quarts, le front en gradins est plus anguleux qu'avec des pentes.",
                     "Les oreilles n'ont pas bougé : encore un peu hautes et droites.",
                     "Deux cases sable restent de chaque côté du museau."],
             verdict="Ma préférée de face, et première pour les deux juges du second tour. Elle perd un peu de trois quarts.",
             stats=DIM(704, 32, 78, '25,6 × 9,6 × 25,1')),
        dict(id='h8-criniere-masque', by=OPUS + ', 2ᵉ passe sur h2', title='Crinière + masque', tier='top', tierLabel='Silhouette et masque',
             intent="Marier la silhouette de h2 et la carte de couleurs de h1, puis arrondir les flancs de la crinière.",
             changes=["Masque de h1 porté sur la tête de h2 : colonne sombre entre les yeux, bords brun-rouge, joues ombrées.",
                      "Crinière en ovale plus carré : sa largeur change presque à chaque rang, les épaules du haut sont en pente.",
                      "Crinière coupée en miroir des deux côtés ; le sable a presque disparu.",
                      "La tache rougeâtre sous la mâchoire (une pente inversée dans l'ombre) est remplacée par une brique plane."],
             works=["Tête ronde et large, petites oreilles basses et écartées qui sortent du poil : la silhouette de la photo.",
                    "Le masque se lit, le menton est fauve, plus de blanc."],
             issues=["Il reste un court poteau vertical de trois rangs de chaque côté.",
                     "Les touffes caramel sur les côtés font encore un peu cache-oreilles.",
                     "Le bas gauche est un peu plus large que le droit."],
             verdict="Pour moi la meilleure réponse à « tête large, noyée dans le poil ». Les juges du second tour ne sont pas d'accord : oreilles trop basses, touffes qui font « lion ». À toi de trancher.",
             stats=DIM(703, 32, 75, '25,6 × 9,6 × 24,2')),
        dict(id='h7-masque-2', by=OPUS + ', 2ᵉ passe sur h1', title='Masque fidèle, suite', tier='mid', tierLabel='Lèvre réussie, oreilles non',
             intent="Corriger h1 : lèvre moins crème, taches claires sous les yeux, front simplifié, oreilles en triangle.",
             changes=["Mâchoire du bas de nouveau noire ; un liseré gris clair d'une plate de chaque côté de la langue.",
                      "Une tache caramel sous chaque œil ; l'ombre brun-rouge des joues descend d'un rang.",
                      "Plus de trait clair au-dessus des yeux.",
                      "Oreilles : pente double noire à l'avant, pente fauve à l'arrière."],
             works=["Le liseré gris fin sous la truffe se lit bien : c'est le halo de la photo.",
                    "Le dégradé brun-rouge autour du museau est le plus proche de la photo."],
             issues=["Les oreilles noires font deux petits toits pointus (le brun foncé n'existe pas dans cette pièce).",
                     "Le menton fait une bande sombre assez large.", "Le front reste en grille."],
             verdict="À prendre : le liseré gris et le dégradé. À laisser : les oreilles.",
             stats=DIM(683, 31, 78, '24,8 × 9,6 × 25,1')),
        dict(id='h9-sculpte-2', by=OPUS + ', 2ᵉ passe sur h3', title='Volumes resculptés, suite', tier='mid', tierLabel='Meilleur relief', first='head-iso',
             intent="Garder le profil de h3 et sauver la vue de face : yeux visibles, côtés arrondis, masque ombré.",
             changes=["Yeux de deux plates noires à fleur de face ; le front recule d'un tenon au-dessus.",
                      "Joues plus larges au niveau du museau, tête qui rétrécit vers le haut et vers le bas.",
                      "Pentes latérales et inversées à la place des murs plats.",
                      "Ombre brun-rouge de h1 autour du trait central et du museau.", "Oreilles ramenées à une brique et une pente."],
             works=["Les yeux ressortent enfin, de face comme de trois quarts.",
                    "Contour hexagonal, joues fournies.", "Le profil reste le plus beau de tous."],
             issues=["Le front paraît encore en escalier clair : ce sont les dessus des pentes qui prennent la lumière du rendu, "
                     "pas une autre couleur. En vrai, l'effet serait moindre.",
                     "Une petite tuile dépasse au-dessus de chaque paupière.", "Museau large et carré à la base."],
             verdict="Si tu regardes surtout la sculpture de côté ou de trois quarts, c'est celle-ci. De face, h10 et h8 passent devant.",
             stats=DIM(686, 32, 78, '25,6 × 9,6 × 25,1')),
    ]
    M['sections'].insert(1, dict(
        id='tetes2', nav='Têtes, suite', title='Têtes, deuxième vague',
        lead="Chaque sous-agent a repris sa tête avec mes remarques. C'est ici que se trouvent les meilleures.", items=heads2))
    extra = f'{S}/w3.json'
    if os.path.exists(extra):
        X = json.load(open(extra))
        for sec in X.get('sections', []):
            pos = sec.pop('pos', len(M['sections']))
            for it in sec.get('items', []):
                it['by'] = it['by'].replace('{OPUS}', OPUS).replace('{SELF}', SELF)
            M['sections'].insert(pos, sec)
        for k in ('intro', 'reco', 'timeline', 'questions'):
            if k in X:
                M[k] = X[k]
        for sec in M['sections']:
            for it in sec.get('items', []):
                if it['id'] in X.get('patch', {}):
                    it.update(X['patch'][it['id']])
