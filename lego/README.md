# brickforge — créer des sets LEGO par code

Un outil en ligne de commande et un serveur MCP pour qu'un agent (Claude) conçoive un set LEGO sur demande, le **valide**, le **montre**, et sorte les **fichiers d'achat** des pièces, livrables en France.

```
modèle (script ou JSON)  →  validation  →  LDraw  →  rendus 3D + étapes  →  liste de pièces  →  BrickLink / Pick a Brick / Rebrickable
```

![Petite maison](examples/petite-maison/render.png)

Le modèle ci-dessus (`models/petite-maison.model.ts`, 103 pièces) et sa sortie complète sont dans [`examples/petite-maison/`](examples/petite-maison/) — voir [`ACHETER.md`](examples/petite-maison/ACHETER.md) pour commander les pièces.

## Démarrer

Prérequis : Node.js ≥ 22.18 (le TypeScript s'exécute directement, sans compilation).

```bash
cd lego
npm install
npm run setup                                         # bibliothèque LDraw (~140 Mo) pour la vue 3D
node bin/brick.mjs build models/petite-maison.model.ts
```

Les rendus PNG demandent Playwright et Chromium (`npm i -D playwright && npx playwright install chromium`) ; sans eux, `viewer.html` reste produit.

## Commandes

| Commande | Rôle |
|---|---|
| `brick parts [filtre]` | Catalogue ; avec un id exact, les couleurs réellement produites, années et numéro d'élément |
| `brick colors` | Couleurs et leurs identifiants dans chaque système |
| `brick check <modèle> [--layers]` | Validation, et vue texte niveau par niveau |
| `brick steps <modèle> [--list]` | Bilan des étapes de montage : taille des étapes, pièces libres ou tenues par un seul tenon |
| `brick build <modèle> [-o dossier] [--steps]` | Validation puis export complet |
| `brick notice <modèle> [-o dossier] [--secret]` | Notice de montage en PDF, tout en images et pictogrammes, sans phrase : une image par étape en gros plan, pièces neuves entourées et en vraie couleur sur le montage estompé, vignette de repérage, vue de dessus pour compter les tenons, inventaire ; `--secret` ne montre le résultat qu'à la fin |
| `brick guide` | Format des modèles ([`docs/guide-modelisation.md`](docs/guide-modelisation.md)) |
| `brick setup` | Télécharge la bibliothèque de pièces LDraw |

`brick` = `node bin/brick.mjs`. Tests : `npm test`. Typage : `npm run typecheck`.

### Ce que produit `build`

| Fichier | Usage |
|---|---|
| `model.ldr` | Modèle LDraw avec étapes, à ouvrir dans BrickLink Studio, LeoCAD, LPub3D |
| `viewer.html` | Vue 3D autonome (un seul fichier) avec curseur d'étapes de montage et liste de pièces |
| `render.png`, `render-back.png`, `render-top.png` | Rendus ; `--steps` ajoute une image par étape |
| `bricklink-wanted-list.xml` | À coller dans l'import de Wanted List BrickLink ; aussi accepté par BrickOwl |
| `pick-a-brick.csv` | `elementId,quantity` pour « Envoyer la liste » sur LEGO Pick a Brick (200 lignes par fichier) |
| `rebrickable.csv` | Import d'une Part List Rebrickable (comparaison des boutiques) |
| `bom.md`, `bom.json` | Liste de pièces avec tous les identifiants |
| `ACHETER.md` | Marche à suivre pour commander, canal par canal |

## Utilisation par Claude

- **Claude Code** : le skill [`.claude/skills/lego-set`](../.claude/skills/lego-set/SKILL.md) décrit la boucle de travail (écrire le modèle, valider, regarder le rendu, corriger, livrer). Il suffit de demander « crée-moi un set … ».
- **MCP** : [`.mcp.json`](../.mcp.json) à la racine déclare le serveur `brickforge` (`node lego/bin/brick-mcp.mjs`, stdio). Outils : `lego_guide`, `lego_parts`, `lego_colors`, `lego_check`, `lego_build` (renvoie le rapport, les fichiers et l'image du rendu). Pour Claude Desktop, reprendre la même commande avec un chemin absolu.

## Comment c'est fait

| Fichier | Rôle |
|---|---|
| `scripts/catalog-spec.ts` | Liste des pièces supportées (une ligne par pièce) |
| `scripts/build-data.ts` | Dérive `data/catalog.json` de la bibliothèque LDraw (dimensions, tenons, origine) et `data/availability.json` des exports CSV de Rebrickable (identifiants BrickLink / LEGO / BrickOwl, éléments, années) ; échoue au moindre écart |
| `src/builder.ts` | `place`, `fill` (remplissage à joints croisés), `roof`, `sculpt` (volume libre → briques, plates et pentes) ; refuse les poses invalides |
| `src/validate.ts` | Collisions, pièces flottantes, assemblage d'un seul tenant, liaisons fragiles, équilibre, couleurs inexistantes ou retirées |
| `src/ldraw/` | Conversion grille → LDraw, lecture de la bibliothèque, empaquetage pour le rendu |
| `src/bom.ts` | Nomenclature et exports d'achat |
| `src/render/` | Visionneuse three.js autonome et captures PNG |
| `src/cli.ts`, `src/mcp.ts` | Les deux interfaces, au-dessus de la même chaîne (`src/pipeline.ts`) |

Trois choix structurent l'outil :

1. **Grille entière, pièces réelles.** `x`, `y` en tenons, `z` en plates, rotations par quarts de tour. L'agent ne manipule ni matrices ni unités LDraw ; c'est la conversion qui s'en charge, et elle est testée.
2. **La validité vient de l'outil.** Une pose en collision est refusée sur-le-champ avec ses coordonnées ; l'export est bloqué tant qu'une pièce flotte ou n'existe pas dans la couleur demandée.
3. **Achetable dès la conception.** `fill`, `roof` et `sculpt` ne piochent que des pièces encore produites dans la couleur voulue, et écartent les pièces rares quand les courantes suffisent ; la validation signale les couleurs retirées ou rares avant qu'elles n'arrivent dans le panier.

## Alléger un modèle

Trois passes retravaillent les pièces d'un modèle écrit avec le `Builder`, sans changer ce qu'on en voit. Elles s'appellent dans `b.rework((pieces) => …)`, qui repose ensuite chaque pièce avec les garde-fous de `place`.

- `mergeParts`, `retile` (`src/merge.ts`) : réunissent deux pièces voisines de même forme et de même couleur, puis redécoupent les 1×1 et 1×2 avec leurs voisines en pièces plus grandes. Volume et couleurs identiques ; un redécoupage qui déferait une liaison est refusé.
- `hollow` (`src/hollow.ts`) : retire des pièces cachées (`wall: '+y'` pour une sculpture murale, dont le dos ne se voit pas) tant que chaque pièce garde son appui, ses liaisons, et chaque plan horizontal 60 % de ses tenons. `coreOnly` ne retire que le cœur.
- `lattice` : refait l'intérieur caché en motif régulier d'une couleur à part, `piliers` (briques 2×4 empilées à pas fixe) ou `croisé` (nervures et poutres alternées), avec des cales sous les pièces visibles qui perdraient leur appui.

Ces règles sont calculées, aucune n'a été confrontée à un montage réel. Sur un relief mince, l'intérieur est une petite poche : l'évider laisse vite une paroi de deux tenons. `models/eurasier-lune.model.ts` est évidé par défaut, intérieur en gris, sans tuiles sur les tenons (594 pièces au lieu de 718 ; 612 avec les quatre références indisponibles chez Pick a Brick remplacées par des plates empilées, ce qui est le défaut, `EURASIER_STOCK=catalogue` garde les pièces d'origine) ; `EURASIER_VARIANTE=plein|piliers|croise` et `EURASIER_TUILES=1` construisent les autres versions.

## Monter partie par partie

`b.chapters((piece) => numéro)`, appelé en dernier, range les pièces en parties du modèle (base, pattes, tête…). La notice finit une partie avant d'entamer la suivante, dans l'ordre des numéros ; une pièce sans numéro suit celles qui la portent, et une pièce qui doit en porter une autre d'une partie plus tardive passe avec elle. `models/eurasier-lune.model.ts` déclare cinq parties : tout le corps, tête comprise, puis chaque patte ; ce qui dépasse et se heurte facilement vient en dernier. Son appareillage a été recalculé à inventaire égal pour mieux tenir pendant le montage : voir `reports/Solidité du croissant.md`.

`b.forms([{ id: 1, name: 'Forme A', flip: true }, { id: 2, name: 'Forme B' }], (piece) => id)`, appelé en dernier, fait monter le modèle **par formes** : chacune seule et à plat sur la table, puis clipsée d'un bloc sur les précédentes, dans l'ordre de la liste. `flip` monte la forme à l'envers (une coque qui s'évase devient une pyramide, sans porte-à-faux). `onto: true` désigne des pièces posées une à une sur ce qui est déjà assemblé ; une pièce sans forme se pose à la fin. Couper entre deux rangs de briques ne coûte rien : le modèle fini est le même. Si toutes les pièces d'une forme portent un `order` (rang de leur étape), la notice suit cet ordre au lieu de le chercher ; un ordre impossible est refusé. Notice, visionneuse et bilan des étapes suivent.

## Ajouter une pièce

Ajouter une ligne dans `scripts/catalog-spec.ts` (id lisible, numéro LDraw, famille), puis `npm run build:data`. La géométrie et les identifiants des autres systèmes sont déduits automatiquement ; le script signale ce qui ne tombe pas sur la grille. Seules les pièces à empreinte rectangulaire sont gérées.

## État de l'art et écarts avec le rapport

Le rapport de recherche est dans [`reports/Création sets LEGO par agent IA.md`](reports/Cr%C3%A9ation%20sets%20LEGO%20par%20agent%20IA.md) (notes détaillées dans `research_notes/`). Le POC suit son architecture (CLI + bibliothèque de construction + validateur, MCP en enveloppe, chaîne d'achat multi-canaux) mais s'en écarte sur deux points :

- **TypeScript plutôt que Python.** Le dépôt est déjà en Node/TypeScript, le SDK MCP officiel et three.js (rendu) vivent dans la même pile, et rien n'est à installer côté système (ni LDView ni LeoCAD). Le rapport recommandait Python pour réutiliser pyldraw3 et la bibliothèque de BrickWright.
- **Bibliothèque de grille maison plutôt que BrickWright.** Vérification faite, le paquet `bricklayer` de PyPI est un outil sans rapport ; la bibliothèque de BrickWright est à récupérer sur son dépôt GitHub et reste à évaluer, surtout pour la construction hors grille.

## Limites connues

- **Aucune commande réelle n'a été passée.** Les formats d'import suivent la documentation relevée dans le rapport ; l'import effectif sur BrickLink, BrickOwl et lego.com reste à essayer avec un compte.
- **Pas de prix.** Aucune source de prix n'est branchée (l'API BrickLink est réservée aux vendeurs ; celle de BrickOwl demande une clé).
- **Périmètre de pièces** : 59 pièces sur la grille (briques, plates, tuiles, pentes droites et inversées, rondes 1×1, une plate à griffes, une brique à trou 1×2 pour suspendre), 35 couleurs. Pas de portes, fenêtres, minifigs, mécanismes Technic ni construction latérale.
- **Stabilité** : vérifiée par le graphe de connexions et le centre de gravité, pas par un calcul de forces. Une pente compte comme un bloc plein pour les collisions.
- **Notice** : étapes dans `viewer.html`, images `--steps` et livret PDF (`brick notice`) ; sous-ensembles et retournement par `b.forms` (à déclarer, l'outil ne choisit pas la découpe).
- **Données** : `data/availability.json` est extrait des exports publics de Rebrickable (daté dans le fichier). Leurs conditions d'utilisation n'ont pas pu être relues pendant la recherche : à vérifier avant toute redistribution publique. La bibliothèque LDraw (CC BY 4.0) n'est pas versionnée, elle est téléchargée par `setup`.

## Suite proposée

1. Commander pour de bon la petite maison (ou un modèle plus petit) et monter le set : c'est le seul test qui valide la chaîne d'achat et la solidité.
2. Brancher BrickOwl (clé d'API) : estimation de prix et panier créé par API pour la France.
3. Élargir le catalogue : portes, fenêtres, plaques à tenon décalé, arches ; puis une couche à connecteurs pour la construction latérale.
4. Notice : formes proposées automatiquement, exportées en sous-modèles LDraw (MPD, `ROTSTEP`).
5. Conversion volume ou image → briques en s'appuyant sur `fill`.
