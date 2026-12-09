# Variables lues par w3-items.py (exécuté à la suite dans le même espace de noms).
OPUS, SELF = '{OPUS}', '{SELF}'

H11 = dict(id='h11-synthese', by=OPUS + ', à partir de h4', title='Synthèse A', tier='mid', tierLabel='Masque en triangle',
           intent="Appliquer la recette des juges à la tête classée première.",
           changes=["Masque en triangle : large au museau, il prend le coin intérieur des yeux, pointe brun-rouge sur le front.",
                    "Un rang brun-rouge tout autour ; menton et mâchoire du bas brun foncé.",
                    "Oreilles descendues d'un rang et écartées : une brique fauve et une pente sombre, pointe vers le dehors.",
                    "Plus de liseré clair au-dessus des yeux ; collerette fauve, caramel seulement sur les mèches basses."],
           works=["Le triangle sombre se lit bien de face, et le menton est le point le plus sombre, comme sur la photo.",
                  "Plus de lunettes claires."],
           issues=["Les oreilles sont devenues trop petites et posées à plat, presque cachées de trois quarts.",
                   "Le bas du visage est très chargé en brun : le museau paraît plus gros.",
                   "Le haut du crâne n'a pas été traité.", "Le sous-agent s'est arrêté au bout de 4 minutes sur les 14 accordées."],
           verdict="Le masque en triangle est la bonne idée à retenir. Le reste est en dessous de h10 et h8.",
           stats=DIM(698, 32, 76, '25,6 × 9,6 × 24,5'))
H12 = dict(id='h12-synthese-b', by=SELF + ', à partir de h4', title='Synthèse B', tier='mid', tierLabel='Meilleures oreilles',
           intent="La même recette, confiée à l'autre modèle.",
           changes=["Oreilles : deux pentes en escalier, la seconde décalée vers le dehors et verrouillée par une tuile. "
                    "Un triangle de 3 tenons de large pour 2 rangs, penché vers l'extérieur.",
                    "Masque en triangle à fleur du crâne : large au museau, il se resserre aux yeux puis finit en pointe.",
                    "Dessous de la mâchoire et commissures brun-rouge ; plus de taches claires sous les yeux ni sur les joues."],
           works=["Les oreilles se lisent enfin comme des triangles penchés : ce sont les meilleures de toutes les variantes.",
                  "Le masque n'a plus de crête, le menton est sombre, les joues sont fauves."],
           issues=["De face, le liseré fauve de l'oreille ne se voit pas.", "Le masque reste anguleux et large : le bas du visage est chargé.",
                   "La calotte claire et trois tenons nus restent sur le crâne.", "Le liseré de truffe n'a pas été essayé."],
           verdict="Ses oreilles sont à greffer sur la tête que tu choisiras. Le visage, lui, reste en dessous de h10.",
           stats=DIM(697, 32, 79, '25,6 × 9,6 × 25,5'))

CANDS = [
    dict(id='c1-h10-b4', by=SELF + ' (assemblage)', title='Candidat 1 : tête h10 + corps b4', tier='top', tierLabel='Premier des juges', first='front',
         intent="La tête la plus propre de face sur le corps le plus net.",
         changes=["Tête h10 : crâne fauve uni, masque en T, yeux aux coins du masque, mâchoire brune.",
                  "Corps b4 : dos en cercle, pattes avant en diagonale lisse, patte dressée dans le prolongement, ventre en bandes."],
         works=["De face, on lit d'abord un visage, puis un croissant : c'est l'ordre qu'on veut au mur.",
                "Aucun raccord visible entre la tête et le corps.", "Même encombrement que la v13, un demi-centimètre de plus en hauteur."],
         issues=["Une pente inversée nouvelle sous le menton, à droite, fait une facette un peu plus sombre.",
                 "La patte dressée de b4 est épaisse.", "Les oreilles restent un peu hautes et droites."],
         verdict="C'est celui que je promouvrais en v14 si tu ne tranchais pas. Dis-moi quoi lui greffer.",
         stats=DIM(685, 31, 79, '24,8 × 9,6 × 25,5')),
    dict(id='c2-h8-b4', by=OPUS + ' (assemblage)', title='Candidat 2 : tête h8 + corps b4', tier='top', tierLabel='Le plus touffu', first='front',
         intent="La tête large à crinière sur le même corps.",
         changes=["Tête h8 : crinière en ovale, petites oreilles écartées, masque en Y ombré de brun-rouge.",
                  "Corps b4, identique au candidat 1."],
         works=["La tête ronde et large répond au corps rond : l'ensemble fait plus peluche.",
                "Le masque brun-rouge est le plus proche des couleurs de la photo."],
         issues=["La frange claire du côté droit descend en colonne contre la patte avant : une couture verticale.",
                 "Les touffes latérales font encore un peu cache-oreilles.", "Un tenon nu là où la frange rencontre l'épaule."],
         verdict="Plus de caractère que le candidat 1, moins de netteté. Les juges le classent derrière, à cause de la tête. Si tu aimes la crinière, je nettoie la frange droite.",
         stats=DIM(679, 31, 79, '24,8 × 9,6 × 25,5')),
]

INTRO = ("Pendant ton heure d'absence, des sous-agents ont construit et rendu en parallèle des variantes de la tête, d'après ta photo, "
         "et du corps. Toutes sont des modèles valides, dans le dépôt. Rien n'a été appliqué au modèle principal : c'est toi qui choisis. "
         "Sur chaque fiche, les vignettes changent de vue et un clic sur l'image l'agrandit. Coche ton retour au fil de la lecture : "
         "le bouton du bas rassemble tout en un texte à coller dans la conversation.")

RECO = [
    "<b>Deux aboutissements, à toi de choisir la direction.</b> <a href=\"#c6-v14-sage\">Le candidat sage</a> reste à 25 cm : c'est la tête "
    "préférée des juges, sur le corps le plus net, avec le ventre et les oreilles corrigés. <a href=\"#c7-grande-tete-2\">Le candidat pari</a> "
    "agrandit la tête de 30 % : je pensais que le visage se lirait mieux de loin. Les deux derniers juges disent non : en l'état, elle agrandit surtout le bruit.",
    "<b>Si tu ne tranchais pas,</b> je promouvrais le candidat sage en v14, avec trois réglages que les juges du <a href=\"#juges\">troisième tour</a> réclament : des oreilles plus hautes et plus larges, un vrai panache de queue recourbé, des yeux décollés du masque. De la grande tête, je ne garderais que les oreilles et la collerette.",
    "<b>La tête :</b> <a href=\"#h10-libre-b2\">h10</a> fait l'unanimité de face chez les juges. <a href=\"#h9-sculpte-2\">h9</a> a le plus beau profil "
    "mais perd de face. <a href=\"#h8-criniere-masque\">h8</a> a la silhouette la plus large : je l'aime, les juges non (« un lion »).",
    "<b>Les oreilles restent le point faible.</b> Trop hautes sur c1, en cornes sur c3 et c4, trop discrètes sur le candidat sage. "
    "Les plus justes sont celles de <a href=\"#h14-grande-tete-b\">la grande tête</a>, parce qu'elle a la place. Dis-moi lesquelles tu préfères.",
    "<b>Le corps :</b> <a href=\"#b4-corps-complet\">b4</a> pour la netteté du croissant, ou <a href=\"#b1-pattes-arriere\">b1</a> si tu préfères "
    "garder le corps actuel et ne changer que les pattes arrière. La patte dressée, fine (b1) ou épaisse (b4, b5), est à trancher par toi.",
    "<b>Ce qui reste faible partout :</b> la patte arrière proche sans cuisse lisible, le dessous du dos en escalier, "
    "et un front qui paraît pâle sur les rendus (l'éclairage des pentes, pas la couleur des pièces).",
    "<b>Les juges :</b> sept avis à l'aveugle en trois tours. Leurs tableaux sont <a href=\"#juges\">en bas</a>. Ton goût passe avant le leur et avant le mien.",
    "<b>Opus contre le modèle de la session :</b> au premier tour, les juges ont mis en tête une variante d'un sous-agent Opus, en têtes comme en corps. "
    "Au second, c'est une tête du modèle de la session reprise en deuxième passe qui gagne, pour les deux juges. "
    "Les sous-agents Opus ont pris plus de risques sur les formes (crinière, profil) et ont rendu la main plus vite, parfois trop tôt ; "
    "ceux du modèle de la session ont donné des résultats plus nets. Vingt-six variantes ne suffisent pas pour conclure.",
    "<b>En parallèle :</b> le découpage en étapes de notice a été refait (97 étapes au lieu de 111, première étape de 3 pièces), "
    "avec une commande <code>brick steps</code> et un skill dédié. C'est dans le dépôt, tests au vert.",
]

TIMELINE = [
    ('Départ', "Recadrage de ta photo, brief commun pour les sous-agents, outil qui construit une variante et rend cinq vues."),
    ('+ 5 min', "Neuf sous-agents lancés d'un coup : cinq têtes (masque, crinière, volumes, deux cartes blanches), trois corps "
                "(pattes arrière, robe, silhouette), et un pour les étapes de notice."),
    ('+ 10 min', "Première tête rendue (h4). Je la renvoie aussitôt en deuxième passe (h6)."),
    ('+ 13 min', "Les huit variantes de la première vague sont rendues et valides. Je regarde chaque rendu à côté de la photo."),
    ('+ 15 min', "Deuxième vague : chaque sous-agent reprend sa variante avec mes remarques (h7 à h10) ; un autre réunit les trois corps (b4). "
                 "Trois juges à l'aveugle notent la première vague."),
    ('+ 18 min', "Les juges rendent leurs tableaux. Deux têtes de synthèse partent de leur recette (h11, h12). "
                 "Le travail sur les étapes de notice est vérifié, testé et poussé."),
    ('+ 20 min', "Deux candidats complets assemblés (c1, c2). Reprise des pattes arrière d'après le juge (b5). "
                 "Deux essais de tête agrandie d'un quart (h13, h14)."),
    ('+ 24 min', "Première version de cette page publiée. Second tour de juges sur les têtes affinées et les candidats."),
    ('+ 26 min', "Les juges confirment le candidat 1. Deux versions affinées (c3, c4) partent de leurs remarques."),
    ('+ 28 min', "Les deux grandes têtes sont rendues. La seconde (h14) est assemblée sur le corps b4."),
    ('+ 31 min', "Deuxième version de la page publiée, avec la vue 3D. Dernière passe sur les deux lignées : candidat sage (c6) et candidat pari (c7)."),
    ('+ 37 min', "Les deux aboutissements sont rendus et valides. Mise à jour finale de la page."),
]

QUESTIONS = [
    "Candidat sage ou candidat pari : quelle direction pour la v14 ?",
    "Quelle tête sert de point de départ pour la suite ? Une seule.",
    "Tu regardes la sculpture surtout de face, ou aussi de côté ? (h10 et h8 gagnent de face, h9 de trois quarts.)",
    "Crinière : toute fauve, ou avec des touffes claires sur les côtés comme sur h8 ?",
    "Le liseré gris clair sous la truffe (h7) : oui ou non ?",
    "Quelles oreilles préfères-tu, toutes variantes confondues ?",
    "Patte dressée : fine et courbe (b1), épaisse (b4, b5), ou celle d'avant ?",
    "Ventre : en bandes nettes (b2, b4) ou large et crème comme avant ?",
    "La tête peut-elle élargir la sculpture d'un tenon ou deux (jusqu'à 26,4 cm) ? Et une tête franchement plus grosse que le corps ?",
    "Y a-t-il une variante qui te plaît sans que tu saches dire pourquoi ? Dis laquelle, je chercherai.",
]

BIG = [
    dict(id='h14-grande-tete-b', by=SELF + ', à partir de h8', title='Grande tête B', tier='top', tierLabel='Le pari', first='head',
         intent="Et si la tête était trop petite pour un visage d'Eurasier ? Tête agrandie de 30 %, corps inchangé, effet peluche assumé.",
         changes=["Crinière de 17 tenons de large, crâne de 11, museau avancé d'un tenon.",
                  "Masque en triangle : 5 tenons au museau, 3 sur le chanfrein, un trait sur le front, bordé de brun-rouge.",
                  "Yeux d'une brique noire entière aux coins du masque, paupière caramel.",
                  "Oreilles en triangle de 4 tenons sur 2 rangs : base sombre devant, pointe fauve.",
                  "Liseré gris clair sous la truffe ; plus de sable dans la crinière."],
         works=["Avec plus de tenons, le masque, les yeux et les oreilles se lisent enfin tous les trois.",
                "Les oreilles triangulaires à pointe fauve sont très proches de la photo.",
                "L'ensemble fait peluche à grosse tête et reste dans le croissant ; les pattes avant ne sont pas avalées."],
         issues=["La tête tire vers le lion ou l'ourson.", "Le rang au-dessus des yeux fait une corniche plate.",
                 "Crinière asymétrique : le côté droit est taillé pour laisser passer les pattes.",
                 "175 pièces et 3 cm de large en plus : 28 cm au lieu de 24,8."],
         verdict="C'est la variante qui change le plus le caractère de la sculpture, et celle qui me surprend le plus en bien. "
                 "Elle sort du cadre « 25 cm » : c'est donc ta décision. Si elle te plaît, c'est d'elle que viendra le bond.",
         stats=DIM(835, 35, 81, '28 × 9,6 × 26,1')),
    dict(id='h13-grande-tete', by=OPUS + ', à partir de h10', title='Grande tête A', tier='mid', tierLabel='Trop carrée', first='head',
         intent="Le même pari, parti de la tête h10.",
         changes=["Tête agrandie de 28 % : face de 16 tenons, truffe avancée d'un tenon.",
                  "Masque en triangle avec une rangée brun-rouge ; menton et mâchoire sombres.",
                  "Yeux de 2 tenons de large, avec une bande orange vif dessous.",
                  "Oreilles en triangle de 3 tenons, très écartées ; liseré gris sous la truffe."],
         works=["Le masque en triangle se lit bien.", "La tête reste dans le croissant."],
         issues=["La face est un bloc carré, le haut du crâne est plat et en marches.",
                 "Les yeux larges soulignés d'orange vif font un regard de tigre.",
                 "Les oreilles, petites et décentrées, ressemblent à deux plots.", "214 pièces de plus que la v13."],
         verdict="Le pari est le bon, l'exécution non : h14 fait mieux avec moins de pièces.",
         stats=DIM(874, 35, 84, '28 × 9,6 × 27,1')),
]

C4 = dict(id='c4-affine-b', by=OPUS + ', à partir de c1', title='Candidat 1 affiné, version B', tier='mid', tierLabel='Oreilles à revoir', first='front',
          intent="Appliquer au candidat 1 les remarques des juges du second tour.",
          changes=["Oreilles refaites sur le modèle de h12 : deux pentes en escalier, la seconde décalée vers le dehors.",
                   "Plus de pente inversée sous le menton : les facettes rougeâtres ont disparu.",
                   "Une ligne d'ombre brun-rouge entre les deux pattes avant.",
                   "Ventre resserré : cœur sable, bord caramel."],
          works=["Le dessous du menton est propre.", "On commence à distinguer deux pattes avant."],
          issues=["Les oreilles, plus larges que le crâne, partent en cornes : on lit une chauve-souris.",
                  "Le ventre reste morcelé.", "Les cases claires autour du masque n'ont pas bougé.",
                  "Une seule itération : le sous-agent a rendu la main au bout d'une minute et demie."],
          verdict="Je garde le menton et l'idée de l'ombre entre les pattes. Les oreilles de h12 ne se transposent pas telles quelles sur ce crâne.",
          stats=DIM(682, 31, 79, '24,8 × 9,6 × 25,5'))
C3 = dict(id='c3-affine', by=SELF + ', à partir de c1', title='Candidat 1 affiné, version A', tier='top', tierLabel='Ventre et menton réglés', first='front',
          intent="Appliquer au candidat 1 les remarques des juges du second tour, sans changer son caractère.",
          changes=["Arcade claire unie d'un tenon contre le masque, en caramel, sans pentes qui la fassent paraître crème.",
                   "Plus de pente inversée sous le menton : la facette rougeâtre a disparu.",
                   "Liseré gris clair d'une plate de chaque côté de la langue.",
                   "Patte avant du fond décalée d'un tenon, trait d'ombre brun-rouge le long de la patte proche, jour sous le coude.",
                   "Ventre : une seule zone crème continue bordée de caramel, un seul trait de flanc.",
                   "Oreilles refaites sur le modèle de h12, penchées vers l'extérieur."],
          works=["De face, on distingue enfin deux pattes avant.", "Le ventre se lit comme une plage claire, plus comme un patchwork.",
                 "Le visage est plus propre : arcade nette, menton fauve."],
          issues=["Les oreilles penchées partent trop loin : deux cornes plutôt que deux triangles enfouis. Celles de c1 étaient plus sages.",
                  "De trois quarts, le trait d'ombre entre les pattes fait quelques carreaux bruns épars.",
                  "Le panache n'a pas été touché : il reste bigarré."],
          verdict="Le corps et le visage progressent, les oreilles régressent. Le candidat sage, en haut, reprend celui-ci et corrige les oreilles.",
          stats=DIM(679, 31, 79, '24,8 × 9,6 × 25,5'))
C5 = dict(id='c5-h14-b4', by=OPUS + ' (assemblage)', title='Candidat 3 : grande tête h14 + corps b4', tier='top', tierLabel='Le pari, en entier', first='front',
          intent="La tête agrandie sur le corps le plus net, pour voir le pari jusqu'au bout.",
          changes=["Tête h14 : crinière de 17 tenons, masque en triangle, oreilles triangulaires à pointe fauve, liseré gris.",
                   "Corps b4, identique aux candidats 1 et 2."],
          works=["Le corps plus fin de b4 met la grosse tête en valeur : une peluche couchée sur le dos.",
                 "La patte avant part bien à droite de la crinière : rien n'est avalé ni rogné.",
                 "Le visage reste lisible même en tout petit : regarde la vignette."],
          issues=["34 tenons de large : 27,2 cm au lieu de 24,8, et 151 pièces de plus que la v13.",
                  "La frange claire du bas de la crinière touche le poitrail fauve : la couture de couleur est franche.",
                  "La tête est plus lourde : la position des deux accroches murales est à revérifier.",
                  "Les proportions ne sont plus celles d'un vrai chien."],
          verdict="Première version entière du pari. Le candidat pari, en haut, la reprend avec un front en dôme et un ventre net.",
          stats=DIM(811, 34, 81, '27,2 × 9,6 × 26,1'))

C6 = dict(id='c6-v14-sage', by=SELF + ', à partir de c3', title='Candidat sage : c1 affiné deux fois', tier='top', tierLabel='Mon choix', first='front',
          intent="L'aboutissement de la lignée h10 + b4 : le candidat 1, les corrections demandées par les juges, puis des oreilles assagies.",
          changes=["Oreilles : petit triangle de 3 tenons de large, pente sombre devant, pente fauve derrière, liseré fauve au sommet. Elles restent dans le contour de la tête.",
                   "Ventre : une seule zone crème bordée de caramel. Panache en deux tons, caramel et pointe sable.",
                   "Arcade claire unie contre le masque, liseré gris sous la truffe, menton sans facette rougeâtre.",
                   "Patte avant du fond décalée d'un tenon ; le trait d'ombre, qui ne pouvait pas être continu, est retiré.",
                   "Pied de la patte arrière proche éclairci sur deux rangs."],
          works=["C'est la version la plus propre de toute l'exploration : visage net, ventre lisible, croissant d'un seul trait.",
                 "Même encombrement que la v13, 8 pièces de plus seulement."],
          issues=["Les oreilles sont maintenant très discrètes : elles dépassent à peine la houppe et finissent par un petit plat.",
                  "Le panache clair se confond un peu avec le ventre, en bas à droite.",
                  "La cuisse de la patte arrière proche reste une masse.", "Le dessous gauche du dos est toujours en escalier."],
          verdict="C'est celui que je promouvrais en v14. Au troisième tour, un juge le classe premier, l'autre deuxième à un point du candidat 1. Réglages à faire ensuite : des oreilles plus hautes et plus larges, un vrai panache de queue, des yeux décollés du masque.",
          stats=DIM(668, 31, 79, '24,8 × 9,6 × 25,5'))
C7 = dict(id='c7-grande-tete-2', by=OPUS + ', à partir de c5', title='Candidat pari : la grande tête, affinée', tier='top', tierLabel='Le pari', first='front',
          intent="L'aboutissement de la lignée grande tête : le candidat 3, avec un front en dôme, un crâne roux et le ventre net.",
          changes=["Front couvert de pentes : la corniche plate au-dessus des yeux a presque disparu.",
                   "Tout le dessus de la tête passe en fauve ; seul le trait du masque monte sur le front.",
                   "La frange claire de la crinière ne reste que du côté gauche : plus de couture contre le poitrail.",
                   "Ventre en une seule zone claire, repris du candidat affiné."],
          works=["Le visage est plus doux, et il se lit de loin : masque, yeux, oreilles à pointe fauve.",
                 "Le ventre clair répond à la tête : la sculpture a deux points forts au lieu d'un."],
          issues=["De face, le crâne paraît encore clair : ce sont les dessus des tuiles fauves qui prennent la lumière du rendu.",
                  "Les oreilles gardent 4 tenons et la tête évoque encore un peu l'ourson.",
                  "Le bas de la crinière reste une bande droite ; un bloc sable isolé sur l'épaule.",
                  "27,2 cm de large et 132 pièces de plus que la v13."],
          verdict="Les deux juges du troisième tour la classent troisième, devant la v13 seulement : la tête plus grande agrandit aussi le damier de tons clairs et tire le croissant vers le cœur. À garder : ses oreilles et sa collerette. Regarde-la en 3D, c'est ton avis qui compte.",
          stats=DIM(792, 34, 81, '27,2 × 9,6 × 26,1'))
