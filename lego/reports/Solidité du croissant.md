# Solidité du croissant : mêmes pièces, autre appareillage

Le premier montage réel de l'Eurasier croissant de lune s'est mal passé : des pièces tenaient par un seul tenon et des blocs entiers se détachaient. Le modèle a été réagencé avec **exactement les mêmes 612 pièces** (les fichiers d'achat n'ont pas changé d'un octet).

## Ce qui clochait

- **Des colonnes côte à côte.** Le découpage rang par rang laissait 221 pièces de plus d'un tenon posées sur une seule pièce : la coque était faite de piles que rien ne reliait entre elles.
- **Des blocs pendus à presque rien.** La patte dressée (12 pièces) tenait par trois tenons, un vide caché se trouvant sous le quatrième ; tout le museau, une vingtaine de pièces, tenait par trois ; sous chaque œil et sur la croix, six plates 1×1 empilées ne tenaient que par un tenon.
- **Une base étroite.** Tout ce qui est à gauche du tenon 14 est au-dessus du vide : appuyer sur la tête fait basculer le modèle.

## Mesures

`scripts/solidite` traite les pièces comme des solides rigides liés par des ressorts aux tenons, pousse chaque pièce dans trois directions et cherche la liaison qui cède la première. L'unité est relative (1 = la retenue d'un tenon) : ces chiffres comparent deux versions, ils ne prédisent pas une force réelle.

| | avant | après |
|---|---|---|
| Pièces de plus d'un tenon tenues par un seul à la pose | 21 | 13 |
| Pièces de plus d'un tenon posées sur une seule pièce | 221 | 147 |
| Paires de pièces liées | 1 074 | 1 254 |
| Pièces sous le seuil de 0,25, en moyenne par étape | 1,7 | 0,7 |
| Tenue de la pire pièce, en moyenne par étape | 0,34 | 0,45 |

Les moyennes par étape sont relevées une étape sur cinq (avant) ou sur six (après). Les 13 pièces restantes tiennent à la forme (le dessous arrondi avance de plus d'un tenon par rang) ou à la finesse des plates du museau. La notice dit de les soutenir et donne l'étape qui les bloque.

Une première version supprimait les deux pointes latérales du losange du front pour coiffer la colonne de l'œil par une brique (0,1 pièce sous le seuil par étape, pire pièce à 0,48). Le losange compte plus : il est rétabli. Chaque pointe est faite de trois plates 1×1 empilées, tenues par un tenon ; ce sont elles qui remontent la moyenne. Elles ne portent rien et sont calées entre trois briques, ce que le calcul ignore.

## Poids derrière chaque lien

Les mesures ci-dessus poussent les pièces une à une ; elles ne voient pas un gros bloc pendu à un lien maigre. Deux recherches indépendantes, faites sans connaître celle-ci, puis une demande explicite ont conduit à une troisième mesure (`secousse`) : à chaque étape, le modèle est tenu tour à tour par la base, par le côté tête et par le côté arrière, tout son poids tire de côté et vers le bas, et on relève l'effort du tenon le plus chargé. C'est le poids du bloc multiplié par son bras de levier.

Elle a montré que le point critique est la taille du modèle (x 10 à 24, rangs 2 à 8), entre le bloc de tête et le bloc arrière, où des pièces ne partageaient qu'un tenon. Le modèle a été réagencé en partant de la proposition d'une des deux recherches (217 pièces changent de place, même inventaire, même extérieur).

| | losange, avant | maintenant |
|---|---|---|
| Charge du pire tenon, moyenne sur les étapes (g) | 99 | 71 |
| La même, dernier quart du montage | 182 | 118 |
| Pire étape | 200 | 133 |
| Appuis qui tirent ailleurs plus d'un tenon | 111 | 94 |
| Les mêmes, étapes 1 à 20 | 38 | 29 |
| Pièces de plus d'un tenon posées sur un seul | 13 | 14 |

Ces valeurs supposent une secousse d'une fois le poids ; elles servent à comparer, pas à prédire une rupture. Ce que l'agencement ne peut pas changer : tout le modèle repose sur les 32 tenons du premier rang, et la patte avant côté mur, le bout de la patte levée et la patte dressée tiennent par 4 à 6 tenons. C'est ce que règle le montage par formes, ci-dessous.

## Montage par formes, sans cale

Les briques sont toutes sur des rangs horizontaux : couper le modèle entre deux rangs ne change rien au modèle fini. Il se monte donc en huit formes, chacune à plat sur la table, puis clipsées. La coque (les sept premiers rangs) s'évase vers le haut : montée à l'envers, elle ne surplombe plus rien. `ordre.py` simule chaque appui dans l'ordre des étapes ; `joints.py` simule la réunion des formes, pressées entre deux mains face à face.

| | d'un seul tenant | par formes | par formes, ordre et agencement repris |
|---|---|---|---|
| Cales demandées | oui | aucune | aucune |
| Poses qui tirent ailleurs plus d'un tenon, appui au milieu de la pièce | 94 | 23 | 4 |
| Pire pose, même appui | 5,1 | 3,2 | 1,4 |
| Pire effort en clipsant une forme sur les autres | sans objet | 1,2 | 1,3 |
| Pire effort dans le modèle fini | 126 | 126 | 122 |

Personne ne lit de consigne dans une notice : le montage doit donc supporter un appui au milieu de chaque pièce, là où le doigt tombe. Trois changements y mènent.

1. **L'ordre** (`repare.py`, puis `images.py`) : une pièce qui ferait levier attend que ses voisines la calent, ou arrive avec celle qui la coiffe. L'ordre est écrit dans le fichier des pièces (huitième colonne) et la notice le suit. Une pièce tenue par un seul tenon est coiffée dans l'étape même ou la suivante, sauf trois qui attendent deux ou trois étapes.
2. **L'agencement** (`opt_ordre.py`) : mêmes pièces, déplacées là où l'ordre seul ne suffisait pas.
3. **La forme F** se montait à l'envers, comme la forme A ; elle est revenue à l'endroit (voir « Contre-vérification »).

En contrepartie, huit briques de la coque (une 2×6, trois 1×3, deux 1×2, deux 1×1) ne reposent sur rien une fois la forme retournée : elles pendent aux pièces du dessus, chacune par tous ses tenons sauf un pour la 2×6. Le poids d'une telle brique est très loin de ce que ses tenons retiennent. Les quatre petites formes tiennent au reste par 6 à 9 tenons et restent le point faible du modèle fini.

### Jamais une pièce seule

Retour sur la version précédente : à l'étape 4a, une 1×1 restait debout sur son tenon, à l'envers, à côté du reste. Une cinquantaine de pièces étaient ainsi posées libres en attendant d'être reliées. Le calcul les croyait tenues par la table ; en vrai, elles tombent.

`prises.py` refait donc l'ordre sous deux règles strictes, vérifiées par un test (`npm test`) :

- à la fin de chaque image, la première comprise, tout ce qui est posé tient d'un seul morceau ;
- une pièce qui n'a rien dessous arrive clipsée à celle qui la coiffe : on monte ce petit bloc en main, puis on le pose d'un geste. Plus rien ne se clipse par-dessous.

Le motif du flanc arrière (dix-huit petites plaques et une tuile) aurait fait un bloc de treize pièces pendu à un tenon sous la forme C. Il se monte maintenant sur la forme A, de bas en haut, avant que la forme C vienne le coiffer. Les autres petits blocs comptent rarement plus de six pièces (une pile de plates de même emprise compte pour une). La notice le montre dans un encadré rouge, pièces écartées, une flèche par emboîtement. L'agencement n'a pas changé, seulement l'ordre et la forme où se montent ces dix-neuf pièces.

### Contre-vérification

Un second calcul, écrit à part, a rejugé chaque pose et chaque état intermédiaire. Les pièces sont des solides rigides ; chaque tenon retient au plus 0,98 N (environ 100 g, une hypothèse : LEGO ne publie pas ce chiffre) et l'appui vaut 1 N par tenon, 4 N au plus, au milieu de la pièce. La forme est posée sur la table, qui ne retient rien : si elle bascule, on la tient à deux doigts, visés au milieu à 6 mm près. On cherche aussi l'effort quand on soulève la forme inachevée par son milieu et qu'on la tourne dans tous les sens. Une valeur au-dessus de 1 veut dire que quelque chose se décroche.

| | avant | maintenant |
|---|---|---|
| Pire pose, forme A (étape 19) | 0,97 | 0,97 |
| Pire pose, forme B (la 2×3 en porte-à-faux) | 5,9 | 0,14 |
| Pire pose, forme E | 2,9 | 0,31 |
| Pire pose, forme F | 5,2 | 0,01 |
| Pire pose, formes C, D, G et H | 0,31 | 0,31 |
| Soulever la forme A avant l'étape 17 | 2,4 | 0,74 |
| Soulever une autre forme inachevée | 0,86 | 0,86 |
| Blocs libres de pivoter sur un seul tenon | 2 | 0 |

La dernière ligne vient d'un lecteur d'essai, qui a vu une 2×6 tenue par un tenon. Les deux calculs traitaient un tenon seul comme un lien rigide, alors qu'il laisse la pièce tourner. On cherche donc, à la fin de chaque étape, les blocs reliés au reste par un seul tenon et qu'aucune pièce voisine ne cale dans les deux sens. Il y en avait deux dans la forme A : un bloc de 12 g aux étapes 5 et 6, un de 7 g à l'étape 11. Il reste des blocs à un seul tenon calés par leurs voisines (la forme B jusqu'à l'étape 46, la tête vers les étapes 80 à 87) : ils ne tournent pas, mais ils demandent d'appuyer sans tirer de côté.

Quelques changements d'ordre y suffisent, sans déplacer une pièce dans le modèle fini :

- forme A : une 2×3 grise arrive à l'étape 10 au lieu de 18 et relie les deux moitiés, et deux images sont échangées ;
- forme A, étapes 4 à 13 : les longues briques qui relient deux blocs arrivent avec eux, et non après ;
- forme B : la 2×3 du bord attend que la forme soit assez lourde pour ne plus basculer (étape 53 au lieu de 48) ;
- forme E : dans chaque rang, la pièce en surplomb arrive après la pente qui la bloque ;
- forme F : montée à l'endroit, plus rien à retourner.

La première simulation de prise ne serrait que la pièce la plus proche du centre ; elle condamnait à tort toute la forme E. La prise à deux doigts la juge moins sévèrement, mais l'ancien ordre dépassait encore 1 pour une des trois visées. L'ancien calcul (`ordre.py`), qui appuie la forme sur sa base sans la laisser basculer, donne encore jusqu'à 1,4 au bout de la patte E : c'est toujours l'endroit le plus délicat. Ces calculs de contrôle ont été faits à part, hors de `scripts/solidite`, et rien n'a été essayé avec de vraies briques.

## Méthode

1. Chaque cellule visible garde sa couleur ; les cellules cachées sont libres, et les vides se déplacent.
2. On retire toutes les pièces de quelques rangs non voisins et on les repose autrement (CP-SAT d'OR-Tools), à inventaire égal, en récompensant les pièces qui relient deux voisines, surtout celles qui bougent beaucoup l'une par rapport à l'autre.
3. On garde le résultat si la mesure globale s'améliore, et on recommence.
4. Les zones en plates (yeux, mâchoire, croix) ont été reprises à part, avec quelques positions imposées à la main.

Le résultat est figé dans `models/eurasier-lune.pieces.json` ; le modèle refuse de se construire si ce fichier n'utilise pas exactement le même inventaire. `EURASIER_MONTAGE=origine` redonne l'ancien découpage. Les scripts de `scripts/solidite` sont ceux de cette recherche (Python, `scipy`, `networkx`, `ortools`), pas une commande de l'outil : `dump.mts` exporte un modèle en JSON, `montage.py` et `voir.py` le mesurent, `opt.py` le réagence ; `secousse.py` et `opt_poids.py` font de même en tenant compte du poids ; `formes.py`, `ordre.py` et `joints.py` simulent le montage par formes, `opt_formes.py` réagence pour lui, `tard.py` et `opt_ordre.py` réagencent en jugeant chaque pièce posée le plus tard possible, `repare.py` fixe l'ordre (`ordonner.sh` enchaîne le tout), `images.py` fait tenir chaque étape dans une image autant que possible, `prises.py` reprend cet ordre pour que rien ne soit jamais posé libre, et `formes_json.py` écrit le fichier du modèle.

## Ce qui se voit

- La mâchoire du bas est noire et non plus brun foncé.
- Le pied de la patte levée est reculé d'un tenon : sa plate coiffe aussi la pente de derrière.
- La petite pente du genou de la patte dressée est passée derrière.

## Ordre de montage

Forme A (à l'envers), les petites pièces qui se posent dessus une fois retournée, puis B, C et D, et enfin les quatre petites formes E à H : ce sont les plus fragiles, plus rien ne vient s'appuyer à côté après elles. Le support gris reste un accessoire à part, en dernier.

Dans la forme A, les 38 étapes gardent les mêmes pièces mais se suivent de proche en proche : l'ancienne étape 14 revenait à la tête après six étapes passées à l'autre bout. La distance cumulée entre étapes voisines baisse d'environ 60 %, et les contrôles donnent les mêmes maxima qu'avant : 0,97 sur la table et 0,62 en main pour la pose la plus dure (étape 19), 0,74 pour soulever la forme, aucun bloc qui pivote. Les étapes 1 à 7, 16 à 20, 28 et 38 n'ont pas changé, et l'on a posé les mêmes pièces à la fin des étapes 15 et 20.

L'ordre actuel n'a pas encore été monté en vraies briques.

## Essai de lecture à l'aveugle

Des agents qui ne savent rien du modèle ont reposé les pièces, image par image, à partir des seules images de la notice. Le verdict compare leur pose à la solution, au tenon près.

| Tour | Images essayées | Erreurs de lecture | Ce qui en est sorti |
|---|---|---|---|
| 1 | 170 (tout le livret, 9 lecteurs) | 1 (étape 9 : une 1×8 posée un tenon trop loin, son bout était caché) | bords cachés en pointillé, seconde vue pour une pièce masquée, assemblages vus sans la forme avec les tenons à prendre en rouge, pièces de l'encadré dessinées dans le sens de la pose |
| 2 | 47 (étapes mal notées ou modifiées, 5 autres lecteurs) | 0, au premier coup | table dessinée sous les pièces posées sans être clipsées, « 1+2 » au lieu de « 1-2 » (lu comme une taille), forme soulevée cernée de rouge, seconde vue aussi pour 9, 19 et 29 |
| 3 | 43 (toutes les sortes d'images à petit bloc, 5 autres lecteurs) | 0, au premier coup ; clarté 2 pour 16 et 32, 3 pour une douzaine | encadrés de blocs plus grands et pièces plus écartées, vue de dessus sur toutes les images et cadrée sur le montage, seconde vue aussi pour une pièce cachée dans un bloc, images de six pièces ou plus mêlant un bloc et d'autres pièces coupées en deux |
| 4 | 18 (les images à petit bloc les moins claires, retouchées, 2 autres lecteurs) | 0, au premier coup ; clarté 3 pour 8a, 10, 11, 63 et 77 | rien : couper 63 ou 77 laisserait des pièces libres |
| 5 | 28 (étapes réordonnées et images les moins claires, 2 autres lecteurs) | 0, au premier coup ; clarté 3 pour 23a et 63 | une 2×6 tenue par un seul tenon, d'où la recherche des blocs qui pivotent ; ronds et flèches de la vue de dessus séparés, forme soulevée sans voisine foncée |
| 6 | 14 (images changées après le tour 5, 1 autre lecteur) | 0, au premier coup ; clarté 3 pour 63 | rien : les autres ordres essayés pour 63 chargent l'étape d'après |

Au premier tour, huit autres poses ont été comptées fausses par un défaut du banc d'essai (rotation équivalente ou hauteur de départ), pas par la notice. Au second, cinq images gardaient une clarté de 3 sur 5 : 9, 12b, 29, 31a et 61. Les retouches de la dernière colonne du tour 2 ont été vérifiées à l'œil, sans troisième tour.

Limites : les lecteurs comptent les tenons mieux qu'un monteur, l'outil leur donne le nom exact des pièces, et la place finale d'une forme se devinait à ses coordonnées pendant son montage, ce qui rend les réussites des assemblages moins probantes. Rien n'a été monté en vraies briques.
