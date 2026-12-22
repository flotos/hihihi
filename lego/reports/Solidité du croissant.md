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

## Méthode

1. Chaque cellule visible garde sa couleur ; les cellules cachées sont libres, et les vides se déplacent.
2. On retire toutes les pièces de quelques rangs non voisins et on les repose autrement (CP-SAT d'OR-Tools), à inventaire égal, en récompensant les pièces qui relient deux voisines, surtout celles qui bougent beaucoup l'une par rapport à l'autre.
3. On garde le résultat si la mesure globale s'améliore, et on recommence.
4. Les zones en plates (yeux, mâchoire, croix) ont été reprises à part, avec quelques positions imposées à la main.

Le résultat est figé dans `models/eurasier-lune.pieces.json` ; le modèle refuse de se construire si ce fichier n'utilise pas exactement le même inventaire. `EURASIER_MONTAGE=origine` redonne l'ancien découpage. Les scripts de `scripts/solidite` sont ceux de cette recherche (Python, `scipy`, `networkx`, `ortools`), pas une commande de l'outil : `dump.mts` exporte un modèle en JSON, `montage.py` et `voir.py` le mesurent, `opt.py` le réagence.

## Ce qui se voit

- La mâchoire du bas est noire et non plus brun foncé.
- Le pied de la patte levée est reculé d'un tenon : sa plate coiffe aussi la pente de derrière.
- La petite pente du genou de la patte dressée est passée derrière.

## Ordre de montage

Tout le corps monte rang par rang, tête comprise, puis chaque patte d'une traite. Les pattes sont ce qu'il y a de plus fragile : montées avant la tête, on les heurtait en appuyant.

Aucune de ces améliorations n'a encore été confrontée à un montage réel.
