# Brief commun — variantes de l'« Eurasier croissant de lune »

Tu produis UNE variante d'un modèle LEGO existant, dans ton propre fichier, puis tu rends compte.
Le propriétaire relira toutes les variantes côte à côte : une variante nettement différente et
assumée vaut mieux qu'une retouche timide. Tu as **20 minutes au plus** : 3 à 6 itérations
construire → regarder → corriger, puis tu rends la main avec le dernier état VALIDE.

## Le sujet

Sculpture murale d'environ 25 cm : la chienne Eurasier du propriétaire, couchée sur le dos, le corps
courbé en croissant de lune. La tête, à gauche, est droite et tournée vers le spectateur ; le ventre
regarde vers le haut ; les pattes avant sont tendues en biais ; une patte arrière avance vers le
spectateur, l'autre est dressée (corne droite du croissant) ; le panache de la queue s'enroule à
droite. Un aileron de requin gris amovible pend sous le dos (blague voulue).

Photos de la vraie chienne (à lire avec l'outil Read) :
- `/tmp/claude-0/s/505972600353/scratchpad/ref/tete-face.png` — **la référence pour la tête**, de face
- `/tmp/claude-0/s/505972600353/scratchpad/ref/tete-corps.png` — même photo, plus large (collerette, robe, queue)
- `/tmp/claude-0/s/505972600353/scratchpad/ref/795acbb3-small.png` — couchée sur le dos (pose, pattes, ventre)
- `/tmp/claude-0/s/505972600353/scratchpad/ref/abb26c2d-small.png` — couchée sur le flanc

État actuel du modèle (rendus à lire) : `/tmp/claude-0/s/505972600353/scratchpad/variants/base/`
→ `front.png`, `iso.png`, `left.png`, `top.png`, `back.png`, `head.png`, `head-iso.png`.

## Ton fichier, tes commandes

```bash
cd /home/user/hihihi/lego
cp variants/base.model.ts variants/<nom>.model.ts        # ton point de départ, une seule fois
bash /tmp/claude-0/s/505972600353/scratchpad/vrender.sh <nom>            # construit + rend front, iso, left
bash /tmp/claude-0/s/505972600353/scratchpad/vrender.sh <nom> front,iso,left,top,back   # toutes les vues
```

Les rendus arrivent dans `/tmp/claude-0/s/505972600353/scratchpad/variants/<nom>/` : `front.png`,
`iso.png`, `left.png`, `head.png` (gros plan de face), `head-iso.png` (gros plan de trois quarts).
**Regarde-les à chaque itération** (outil Read) et compare à la photo : c'est le rendu qui juge, pas le code.

- N'édite QUE `variants/<nom>.model.ts`. Ne touche ni à `models/`, ni à `src/`, ni aux autres variantes.
- Aucune commande git. Aucune installation. Pas de requête web.
- `node bin/brick.mjs guide` : format des modèles. `node bin/brick.mjs parts <id>` : couleurs réellement
  produites d'une pièce (`node bin/brick.mjs parts` : liste des pièces ; `node bin/brick.mjs colors`).
- La première ligne de sortie doit commencer par `VALIDE`. Avertissements admis : `suspended` (les 9 pièces
  de l'aileron) et `hanging` (les 2 plaques de griffes). Évite tout nouveau `weak-link`, `rare`, `retired`.
- Si une idée casse la validation et que tu ne la répares pas en deux essais, abandonne-la.

## Comment le modèle est fait (lis le fichier avant de modifier)

- Repère : x le long du mur (tête à gauche, x ≈ 2..12), z vers le haut en plates (1 brique = 3 plates,
  un « rang » c = 3 plates), y = épaisseur : le spectateur est en −y, le mur en y = 1. `u` = hauteur en tenons.
- Les volumes sont des formes analytiques (`shapes.push`, `ball`, `limb`) voxelisées par rang, puis
  retouchées à la main avec `put(région, x, y, c)`. La couleur de chaque cellule vient de `coat(région, point)`
  puis de surcharges `colors.set('x,y,c', couleur)` et, plate par plate, `plateColors.set('x,y,z', couleur)`.
- `b.sculpt({...})` transforme les cellules en briques, pose des pentes 45° (`smooth`) et des pentes inversées
  (`smoothUnder`) selon des prédicats, et élague ce qui ne tiendrait pas (`prune`). Après le sculpt, des pièces
  sont posées à la main avec `b.place(pièce, couleur, [x, y, z], rot)` (oreilles, truffe, griffes), puis
  `b.tileStuds()` couvre de tuiles les tenons restés nus.
- Tête : `HEAD` (centre), ellipsoïde du crâne, ellipsoïde des joues, `ball('ruff', …)` (collerette),
  museau posé à la main (`NOSE_C`, `NOSE_Y`, région `muzzle`), yeux (`plateColors`, deux plates noires sous
  une paupière), masque (`MASK`, `maskCells`), oreilles (briques + pentes posées après le sculpt).
- Couleurs : `COAT = dark_orange`, `LIGHT = medium_nougat`, `CREAM = tan`, `MASK = dark_brown`, noir.
  Toute autre couleur courante est permise si la pièce existe dans cette couleur (vérifie avec `parts <id>`).
- Pièges connus : le brun foncé (`dark_brown`) n'existe couramment qu'en petites pièces (briques 1×1, 1×2,
  2×2 ; pentes 2×1 ; plates et tuiles 1×1 à 1×3) : un porte-à-faux brun doit être porté par des briques
  noires longues ou reposer sur quelque chose. Une pente 45° exige deux cellules voisines de même couleur.
  Une cellule en surplomb sans rien dessous doit faire partie d'une brique qui repose ailleurs.
- Pièces autorisées : briques, plates, tuiles, pentes 45° et 33°, pentes inversées, rondes 1×1, plaque
  à dents 1×2 (griffes). Tout est sur la grille, tenons vers le haut : pas de SNOT, pas de charnières.

## Décisions du propriétaire — à ne PAS remettre en cause

- L'aileron de requin reste. Pas de coussinets sous les pattes. Pas de mèches de « poils rebelles ».
- Les yeux ne sont pas des tuiles rondes noires posées sur de l'orange.
- Griffes aux deux pattes avant seulement, dans l'axe de la patte, réellement accrochées.
- Pattes avant droites (pas de poignet replié), épaisses ; bouts de pattes pas blancs (à peine plus clairs).
- Museau fermé, qui avance d'environ trois tenons, symétrique, avec une mâchoire du bas visible et une
  langue bleu-violacé FINE (une plate) qui dépasse au milieu ; pas de bloc rose.
- Tête droite, tournée vers le spectateur ; cou court ; joues/collerette larges.
- La patte arrière du premier plan pointe vers le spectateur ; l'autre, dressée, ne doit pas ressembler à un pied humain.
- Pas de harnais jaune ; un trait plus clair sur le flanc est voulu.
- Profondeur totale raisonnable (aujourd'hui 12 tenons) et largeur 31 tenons : ne grossis pas le modèle de plus de 2 tenons.

## Ce que tu rends (ton message final, en français, 250 mots au plus)

1. Nom de la variante et fichier.
2. Ce que tu as changé (3 à 6 puces concrètes) et l'intention.
3. Ce qui marche / ce qui ne marche pas encore, honnêtement, vu sur les rendus.
4. Dernière ligne de validation (pièces, dimensions, avertissements).
5. Deux idées que tu n'as pas eu le temps d'essayer.
