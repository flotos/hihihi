# Guide de modélisation

Ce guide s'adresse à l'agent (ou à la personne) qui écrit un modèle. Le principe : décrire des **pièces réelles sur une grille entière**, laisser l'outil convertir en LDraw et **valider** ; ne jamais écrire de LDraw à la main.

## Repère

- `x`, `y` : en **tenons** (plan horizontal). `z` : en **plates** (vertical, `0` = sol).
- 1 brique = **3 plates** de haut. 1 tenon = 8 mm ; 1 plate = 3,2 mm.
- `at: [x, y, z]` est toujours le coin **x min, y min, z bas** de la pièce *après* rotation.
- `rot` : `0`, `90`, `180` ou `270`, sens antihoraire vu du dessus. À `rot 0` une pièce « 2×4 » fait 4 tenons en x et 2 en y ; à `rot 90`, 2 en x et 4 en y.
- La façade visible sur le rendu principal est le côté **y min** (et le côté x max).

## Deux façons d'écrire un modèle

**Script TypeScript** (recommandé avec un shell : boucles, variables) — `models/<nom>.model.ts` :

```ts
import { Builder } from '../src/index.ts'
const b = new Builder({ name: 'Mon set' })
b.place('plate_8x8', 'green', [0, 0, 0])
b.fill({ color: 'white', from: [1, 1, 1], size: [6, 6, 3], hollow: true })
export default b
```

**JSON déclaratif** (outils MCP, ou `models/<nom>.json`) :

```json
{ "name": "Mon set", "ops": [
  { "op": "place", "part": "plate_8x8", "color": "green", "at": [0, 0, 0] },
  { "op": "fill", "color": "white", "from": [1, 1, 1], "size": [6, 6, 3], "hollow": true }
] }
```

## Opérations

### `place` — une pièce

`{ op: 'place', part, color, at: [x, y, z], rot?: 0 }` · script : `b.place(part, color, [x, y, z], rot)`

Une pose invalide (pièce ou couleur inconnue, collision, z < 0) est **refusée immédiatement** avec les coordonnées en cause.

### `fill` — remplir un volume

`{ op: 'fill', color, from: [x, y, z], size: [w, d, rangs], family?, hollow?, cut?, only?, maxLength? }`

- `family` : `brick` (défaut, rang de 3 plates), `plate` ou `tile` (rang de 1 plate).
- `size` : largeur x, profondeur y, **nombre de rangs** (pas de plates).
- `hollow: true` : ne garde que le pourtour (murs d'un tenon d'épaisseur).
- `cut: [{ from, size: [w, d, hauteurEnPlates] }]` : volumes retirés (portes, fenêtres), en coordonnées absolues.
- `only` / `maxLength` : restreindre les pièces employées.

L'outil choisit les pièces les plus grandes possibles, **croise les joints** d'un rang sur l'autre (murs solidaires, angles imbriqués) et n'utilise que des pièces **encore produites dans la couleur demandée**.

### `roof` — toit à deux pans (pentes 45°)

`{ op: 'roof', color, from: [x, y, z], size: [w, d], ridge?: 'x' | 'y', ridgeColor?, gable?: { color, inset? } }`

- `z` = dessus des murs. La dimension perpendiculaire au faîte doit être **paire** (≥ 4).
- `ridgeColor` : couleur de la faîtière quand les pentes doubles n'existent pas dans la couleur du toit (la validation le signale).
- Pour un débord d'un tenon, partir d'un tenon avant les murs et mettre `gable.inset: 1`.

### `sculpt` — volume libre (script uniquement)

Pour une forme organique (animal, personnage, rocher), décrire le volume par une fonction plutôt que pièce à pièce :

```ts
b.sculpt({
  from: [x0, y0, z0], size: [w, d, hauteurEnPlates],
  voxel: (x, y, z) => couleur | null,   // z en plates, coordonnées absolues
  smooth: true,                          // ou (x, y, z, dx, dy) => boolean
  smoothUnder: true,                     // pentes inversées sous les surplombs d'un tenon (défaut : non)
  prune: true,                           // retire les cellules en surplomb qu'aucune brique ne peut accrocher
})
b.retype([x, y, z], 'technic_brick_1x2') // après coup : échange une pièce contre une autre de même encombrement
```

- Une cellule de même couleur sur les 3 plates d'un rang devient une brique ; sinon des plates (détails fins : langue, liseré).
- `smooth` remplace les marches exposées vers le haut par des pentes 45° ; passer une fonction pour garder des arêtes nettes par endroits (pattes, yeux). Elle reçoit la cellule basse de la pente et le sens de la descente (`dx`, `dy`) : `dy !== 1` garde par exemple un dos plan pour une sculpture murale. Une pente n'est jamais posée contre une cellule en surplomb, qui a besoin d'une brique pleine pour s'accrocher.
- Les surplombs sont accrochés en premier, par une pièce qui déborde depuis un appui relié au sol. Cela suppose que la cellule voisine vers l'intérieur soit de la **même couleur** : garder une peau d'au moins deux tenons dans la couleur visible, et ne passer à une couleur de remplissage bon marché qu'en dessous.
- Une brique en surplomb doit partager une pièce, donc une couleur, avec une cellule appuyée : quand une limite de couleur l'en sépare (peau visible contre cœur de remplissage), les cellules du chemin prennent sa couleur. Les plus éloignées de l'appui sont accrochées d'abord, par la pièce la plus longue.
- `smoothUnder` chanfreine le dessous : une cellule en surplomb d'un tenon, sans rien dessous ni vers l'extérieur, forme avec sa voisine bien appuyée une pente inversée (2×2 ou 2×1 selon ce qui existe dans la couleur ; rien si aucune n'est courante). Même signature que `smooth` pour choisir au cas par cas.
- `b.tileStuds(keep?)`, à appeler en dernier, pose des tuiles sur les tenons restés libres des briques et des plates (pas sur les pentes ni les pièces spéciales), dans la couleur de la pièce qui les porte : la surface visible devient lisse. `keep(x, y, z)` permet d'en épargner (un tenon qui doit recevoir un accessoire, par exemple).
- Ce qui reste hors de portée pendrait sous la pièce du dessus. `prune: true` retire ces cellules du volume (`b.pruned` les liste) ; sans lui, la validation signale `hanging`. Une pièce voulue ainsi (une langue en plate sous un museau) n'est pas touchée : `prune` ne concerne que les briques.
- Les pièces rares dans la couleur demandée sont écartées quand les courantes suffisent.
- Pour suspendre une sculpture, noyer une brique à trou dans la masse plutôt qu'au sommet : donner aux deux cellules une couleur à part (elles deviennent une brique 1×2 isolée), laisser vide une cellule de chaque côté du trou, puis `retype`. Les briques posées dessus travaillent en compression. Voir `models/eurasier-lune.model.ts`.
- Accessoire amovible sous un modèle accroché (un aileron sous un ventre) : le poser en `z < 0` avec une étape imposée, `b.place(part, color, [x, y, -3], rot, 999)`. Sans étape, `z < 0` reste une erreur (`below-ground`). Ces pièces sortent en dernier dans les étapes de montage, et le sol reste `z = 0` pour l'équilibre.
- Un porte-à-faux d'un seul rang, ou des régions de couleurs différentes posées côte à côte sans rien dessus, restent à relier à la main (un socle, ou une pièce `place` à cheval). La validation le dit.

Exemple complet : `models/eurasier.model.ts` (formes simples échantillonnées rang par rang, socle en plates croisées).

## Pentes : orientation

À `rot 0`, le côté **haut** (celui qui porte les tenons) est vers **+y** et la pente descend vers −y. `rot 90` : haut vers −x ; `rot 180` : haut vers −y ; `rot 270` : haut vers +x. Les pentes doubles (`*_double`) ont leur faîte le long de x à `rot 0`.

Pentes courbes (`curved_2x1`, `curved_2x2`, `curved_3x1`, `curved_4x1`, `curved_1x1`) et petites pentes 31° (`cheese_1x1`, `cheese_1x2`) : même convention, le côté haut vers +y à `rot 0` ; aucun tenon dessus, rien ne s'y pose. Elles font 2 plates de haut (3 pour `curved_3x1` et `curved_4x1`) et servent à arrondir un membre, un pied, un bout de queue : deux `curved_2x1` côte à côte font un pied à deux doigts. Rondes : `round_brick_2x2`, `round_plate_2x2`, `round_tile_1x1`.

Pentes inversées (`slope_45_2x1_inv`, `slope_45_2x2_inv`) : tenons sur tout le dessus, mais le dessous ne s'accroche que sur la rangée pleine ; l'autre est en porte-à-faux. À `rot 0` le porte-à-faux est vers **−y** ; `rot 90` : vers +x ; `rot 180` : vers +y ; `rot 270` : vers −x. Un tenon placé sous le porte-à-faux est une `collision`.

## Ce que vérifie la validation

| Code | Gravité | Signification |
|---|---|---|
| `collision` | erreur | deux pièces occupent la même cellule |
| `floating` | erreur | pièces en l'air, emboîtées sur rien |
| `detached` | erreur | pièces au sol non reliées au reste (il manque une plaque de base ou un croisement de joints) |
| `no-such-element` | erreur | la pièce n'a jamais existé dans cette couleur : inachetable |
| `weak-link` | attention | pièce tenue par un seul tenon (elle pivote) |
| `hanging` | attention | pièce qui ne repose sur aucun tenon : elle s'accroche sous la pièce du dessus, et n'apparaît dans les étapes qu'avec elle |
| `suspended` | attention | pièces sous le sol (`z < 0`) : accessoire suspendu sous le modèle, tenu par le seul serrage des tenons |
| `unbalanced` | attention | centre de gravité hors de la base |
| `retired` / `rare` | attention | couleur plus produite ou très rare : chère, absente de Pick a Brick |

`brick build` **refuse d'exporter** tant qu'il reste une erreur.

## Étapes de montage

Les étapes sont calculées, jamais écrites à la main : l'export LDraw ferme chacune par `0 STEP`, la visionneuse et `brick build --steps` les rejouent. **Une étape n'est pas une couche** : c'est un petit lot de pièces voisines que l'on presse sur ce qui est déjà monté.

- Une pièce entre dans une étape si elle est au sol, ou si une pièce posée *avant* cette étape la porte par un tenon, et si tout ce qui se trouve plus bas dans sa colonne est déjà posé. Une étape n'empile donc jamais deux de ses pièces (chaque pièce nouvelle reste visible) et rien ne se glisse sous une pièce déjà posée.
- Une pièce accrochée par-dessous (`hanging`) arrive avec la pièce qui la tient, ou juste après. Les pièces à étape imposée (`step`) viennent après toutes les autres, par valeur croissante, comme un sous-ensemble que l'on clipse.
- Plafonds : 10 pièces et 5 références (pièce + couleur) par étape, 3 tenons d'écart au plus entre une pièce et le reste de son étape, 3 pièces pour la première étape (la fondation). En script : `buildSteps(model, { maxParts, maxKinds, maxGap })`.
- Chaque étape commence près de la précédente et au plus bas, puis grossit de proche en proche en préférant les pièces tenues par un tenon aux pièces simplement posées au sol.

`brick steps <modèle>` donne le bilan ; `--list` ajoute une ligne par étape (pièces, niveaux touchés, références).

| Ligne du bilan | Lecture | Que corriger dans le modèle |
|---|---|---|
| `ÉTAPES — …` | nombre d'étapes, pièces par étape (moyenne, maximum), taille de la première | une suite d'étapes d'une ou deux pièces trahit une colonne étroite qui monte seule : la relier plus tôt à ses voisines |
| `NOTE … posées libres` | pièces du premier niveau qu'aucun tenon ne tient à leur étape | normal sans socle ; seule une plaque de base d'un seul tenant les tiendrait dès la pose |
| `[loose]` | pièce libre ailleurs qu'au premier niveau | modèle invalide : voir `floating` dans `brick check` |
| `[single-stud]` | pièce de plus d'un tenon tenue par un seul au moment de la pose : elle pivote | la décaler d'un tenon, la remplacer par une pièce plus longue à cheval sur deux appuis, ou ajouter une pièce de liaison dessous |
| `[hanging]` | pièces accrochées par-dessous | voulu pour un détail (langue, griffe) ; sinon lui donner un appui, ou `prune` |
| `[no-order]` | aucun ordre de montage propre n'existe | corriger le modèle (pièce de liaison, pièce flottante à rattacher), pas la notice |

## Méthode de travail

1. `brick parts` et `brick parts <id>` pour choisir des pièces et des couleurs **qui existent**.
2. Écrire le modèle par volumes (`fill`, `roof`, ou `sculpt` pour une forme organique) puis les détails (`place`).
3. `brick check <modèle> --layers` : lire le rapport et la vue niveau par niveau ; corriger.
   Puis `brick steps <modèle>` : le montage doit rester bien accroché à chaque étape.
4. `brick build <modèle>` puis **regarder** `render.png`, `render-back.png`, `render-top.png` ; corriger ce qui ne ressemble pas à l'intention.
5. Livrer le dossier `out/<nom>/` : `ACHETER.md` explique comment commander.

## Limites actuelles

- Pièces sur la grille uniquement (briques, plates, tuiles, pentes, rondes 1×1). Pas de SNOT, charnières, Technic, minifigs, pièces décorées.
- Une pente est traitée comme un bloc plein pour les collisions.
- La stabilité est vérifiée par connexions (graphe de tenons), pas par un calcul de forces.
