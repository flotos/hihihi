---
name: lego-notice
description: Produire, vérifier ou améliorer les étapes de montage (la notice) d'un modèle brickforge du dossier lego/ - découpage en étapes, pièces mal accrochées à la pose, ordre de montage, export LDraw avec étapes. À utiliser dès que l'utilisateur parle de notice, d'instructions, d'étapes ou d'ordre de montage d'un set ou d'un modèle LEGO, ou trouve qu'une étape est trop grosse, flotte ou ne tient pas.
---

# Notice de montage LEGO

Les étapes ne s'écrivent pas : `brick` les calcule à partir du modèle (`lego/src/steps.ts`). Le travail consiste à lire le bilan, puis à corriger **le modèle**.

## La règle

> Une étape n'est pas une couche : c'est un petit lot de pièces voisines, deux à cinq en général. Le montage reste **d'un seul bloc** : on part d'une pièce, et chaque pièce ajoutée tient par des tenons à ce qui est déjà monté. Deux morceaux qui ne se touchent pas ou ne se tiennent pas ne sont jamais posés dans la même étape. Si l'outil ne trouve pas d'ordre de montage, c'est le modèle qu'il faut corriger, par une pièce de liaison, un sous-modèle ou un retournement, et non la notice qu'il faut forcer.

## Commandes

```bash
cd lego
node bin/brick.mjs steps models/<nom>.model.ts          # bilan des étapes
node bin/brick.mjs steps models/<nom>.model.ts --list   # + une ligne par étape (pièces, niveaux z, références)
node bin/brick.mjs build models/<nom>.model.ts --steps  # model.ldr, viewer.html (curseur d'étapes), step-01.png…
node bin/brick.mjs notice models/<nom>.model.ts -o examples/<nom> [--secret]   # notice.pdf
```

`--json` donne le bilan brut. Les PNG demandent `brick setup`, Playwright et Chromium ; sans eux, `viewer.html` suffit pour rejouer le montage. En script : `buildSteps(model, { maxParts, maxKinds, maxGap, maxStack, maxStackParts })` et `stepReport(model)`.

## Règles appliquées

| Règle | Seuil | Appliquée par l'outil | Origine |
|---|---|---|---|
| Fondation | 1re étape : une à trois pièces au sol, flanc contre flanc (les pièces du sol que la première pièce à cheval amènerait) ; l'étape 2 les relie et n'est pas regroupée avec la suite. Une brique seule en étape 1 suivie d'un gros lot se lit mal | oui | BrickLink Designer Program (1 à 3 pièces) ; demande d'utilisateur |
| Plafond | 10 pièces et 5 références (forme + couleur) par étape | oui (`maxParts`, `maxKinds`) | BrickLink Designer Program |
| Un seul bloc | chaque pièce tient par un tenon à une pièce déjà posée ; jamais deux morceaux séparés dans une étape | oui | demande d'utilisateur, après un premier montage sur notice |
| Une hauteur par étape | les pièces d'une étape se posent au même niveau, à une ou deux pièces près (une pièce posée dessus, une cale dessous). Seul un petit lot monte davantage : 3 couches et 6 pièces au plus (`maxStack`, `maxStackParts` ; `maxStack: 1` l'interdit), pour une colonne étroite ou une patte. Exception : des piles de plates de même emprise (des 1×1 l'une sur l'autre, pour des rayures) forment une seule étape jusqu'à `maxParts`, sur 3 couches au plus. Deux étapes voisines de la même partie sont réunies quand le lot respecte ces règles. Exception, la pièce à cheval, qui amène les pièces qu'elle couvre et qui ne tenaient à rien | oui | essai de montage à l'aveugle : deux hauteurs dans une image, c'est la première cause d'erreur |
| Partie par partie | `b.chapters((p) => n)` range les pièces en parties (base, patte, tête…) : une partie est finie avant d'entamer la suivante, et une étape ne mêle pas deux parties. Une pièce sans partie suit celles qui la portent ; une pièce qui doit en porter une d'une partie plus tardive y passe aussi | oui, si le modèle déclare ses parties | demande d'utilisateur (« si on entame une patte on la finit ») |
| Par formes | `b.forms([...], (p) => id)` : chaque bloc se monte seul, à plat (à l'envers avec `flip`), puis se clipse sur les autres. À préférer dès qu'un modèle surplombe la table ou tombe pendant le montage : **jamais de cale** dans une notice, l'utilisateur les refuse | oui, coupe à déclarer | choix de l'utilisateur |
| Insertion libre | tout ce qui est plus bas dans la colonne est déjà posé | oui | sources (trajet d'insertion) ; test par colonne = choix de l'outil |
| Voisinage | 3 tenons d'écart au plus avec le reste de l'étape | oui (`maxGap`) | choix de l'outil (les sources disent « proches ») |
| Enchaînement | l'étape démarre près de la précédente, au plus bas (2 tenons d'écart = 1 rang de hauteur) | oui | choix de l'outil |
| Par-dessous | pièce pendue : dans l'étape de la pièce qui la tient, ou juste après | oui | choix de l'outil, d'après le rapport |
| Étape imposée | `step` : après toutes les autres pièces, par valeur croissante | oui | choix de l'outil |
| Accroche ferme | 2 tenons engagés, ou 1 seul pour une 1×1 | avertissement `single-stud` | proposition du rapport, non validée par un montage |
| Taille visée | 2 à 5 pièces ; jusqu'à 8 si une ou deux références | non : à relire | comptages de notices, forum Rebrickable |
| Symétrie, priorités | jumelles en miroir ensemble ; structure d'abord, détails fragiles à la fin | non : à relire | sources |

Les seuls seuils chiffrés qui viennent d'une source sont ceux du BrickLink Designer Program (10 pièces, 5 références, première étape de 1 à 3 pièces), et ils n'ont été lus que par extraits de recherche : à relire sur la page avant de les citer mot pour mot. Tout le reste est un choix de l'outil, réglable.

## Le livret PDF

`brick notice` écrit `notice.pdf` (A4, trois images par page) : couverture, « avant de commencer », les images d'étape avec chaque pièce neuve entourée de rouge et l'encadré des pièces à prendre (vignette, nombre, nom, taille, couleur), l'accessoire amovible monté à part puis clipsé, la page du résultat, l'inventaire. Il demande `brick setup`, Playwright et Chromium, et refuse un modèle invalide.

- `--secret` : pour un cadeau ou une surprise. La couverture ne montre ni ne nomme le modèle, le titre du PDF non plus ; le résultat et l'inventaire ne viennent qu'après la dernière étape. Le montage reste progressif : passé la moitié, la forme se devine forcément.
- Une étape, une image, chaque pièce neuve dans sa vraie couleur avec son liseré fermé ; tout ce qui est déjà monté est estompé, moins pour les pièces qui touchent les neuves (les repères pour compter les tenons). L'étape se découpe en images a, b, c… dans trois cas : une pièce neuve que d'autres pièces neuves cachent et que le montage couvre déjà pour moitié ou plus, donc invisible aussi de dessus (elle passe avant, avec ce qui la porte ; cachée seulement sur la vue de trois quarts, elle reste avec les autres, la vue de dessus la montre), une pièce cachée par le montage sous la vue retenue (l'autre flanc, le dos : elle a son image sous un autre angle), une grosse étape empilée. Les pièces clipsées par-dessous ont toujours leur image, en dernier. Une image dont les pièces ne tiennent pas encore porte la note « Pas encore fixé », la suivante les coiffe.
- Une image ne montre qu'une zone de travail, un niveau et six pièces au plus (`MAX_SHOWN` ; quatre plaisait mieux aux monteurs d'essai, mais hachait la notice en images d'une ou deux pièces), dix pour un lot simple (`MAX_FLAT` : tout au même niveau, ou des piles de même emprise, décrites par une note de bas en haut) : une pièce recouverte pour moitié ou plus par une autre pièce de l'image passe dans une image d'avant (sauf une pile de même emprise, qui reste ensemble avec une note d'ordre), deux paquets séparés de plus de deux tenons (un seul au-delà du plafond) ont chacun leur image, et un lot au-dessus du plafond, ou étalé sur plus de douze tenons, est coupé en deux au plus grand vide entre deux pièces, supports d'abord. Un bloc dont l'encadré et les notes débordent passe en mise en page serrée ; s'il déborde encore, la commande le signale. Une image qui laisse ses pièces libres est suivie de celle qui les relie au montage, avant toute autre image de l'étape ; sinon la commande le signale aussi.
- À droite de chaque image, une petite « vue de dessus » presque à plat, cadrée à trois tenons autour des pièces neuves, avec « devant » ou « dos du modèle » dessous, une flèche du haut vers le bas de chaque pente (du côté qui déborde pour une pente inversée), à 40 % d'opacité pour laisser voir les tenons : c'est elle que les monteurs d'essai utilisent pour compter les tenons. Elle est omise quand une pièce neuve y est cachée à plus de la moitié.
- Le joint entre deux pièces neuves est rouge bordé de blanc (rouge seul, il disparaît sur l'orange) ; les pièces sombres ont des arêtes claires.
- La vue préfère le côté où les pentes montrent leur pan incliné et où se trouve la zone ; elle est rappelée sur chaque image, en rouge quand elle change.
- Une pièce qui tient par moins de la moitié de ses tenons a sa note, avec le côté où elle dépasse ; une image qui se pose entièrement sur la précédente porte « un niveau plus haut ».
- Les images sont rendues en 1500×1125, liseré rouge de 5 px : un livret d'une centaine d'étapes pèse une douzaine de Mo et demande environ deux minutes sur quatre cœurs (un navigateur par forme). Les images sont gardées dans `lego/.cache/notice` : relancer sans rien changer prend une demi-minute, et seules les images dont le montage ou le code de dessin a changé sont refaites (`BRICK_NOTICE_CACHE=0` pour s'en passer).
- L'image est un gros plan sur les pièces neuves ; une vignette à côté du numéro montre tout le montage, la zone de travail en rouge. Tant que le montage est petit, il est montré en entier, sans vignette.
- La vue est celle qui cache le moins de pièces neuves ; à égalité elle ne tourne que si elles se voient nettement mieux d'ailleurs, et le livret le signale. La commande liste les étapes où une pièce neuve reste cachée.
- En script, `buildNotice(model, dossier, { onlySteps: [4, 5, 47] , frameDir })` ne rend que quelques étapes : pour relire un réglage sans attendre le livret entier.
- Ces choix viennent de six essais de montage à l'aveugle (`lego/reports/Essai de lisibilité de la notice.md`, banc dans `lego/explorations/outils/essai-notice/`) : à refaire après tout changement des images.
- Toujours relire quelques pages (`pdftoppm -r 60 -png notice.pdf p` puis Read) : étapes où les pièces neuves sont cachées, vignettes, page de l'accessoire.

## La notice ne parle pas

`brick notice` ne contient aucune phrase : personne ne lit un texte entre deux images, et aucune notice LEGO ne dit où appuyer. Ce qui n'est pas visible sur l'image n'existe pas pour le monteur. Si une étape demande une précaution (tenir, caler, presser à tel endroit), c'est l'ordre ou l'agencement des pièces qu'il faut changer (`Placement.order`, `lego/scripts/solidite/repare.py`), pas une consigne qu'il faut ajouter. Pour vérifier qu'une notice se lit, la faire monter à l'aveugle : `lego/explorations/outils/essai-notice/LISEZMOI.md`.

**Aucune pièce seule.** À la fin de chaque image, tout ce qui est posé doit tenir d'un seul morceau : une brique debout sur la table à côté du reste tombe, surtout à l'envers sur son tenon. Dans un modèle à ordre imposé (`Placement.order`), une pièce sans rien dessous arrive dans la même étape que celle qui la coiffe ; la notice en fait un petit bloc à clipser en main, dans un encadré rouge (`blocksOf`). L'encadré montre les pièces écartées, un point rouge par tenon pris (sans flèche vers le bas : elle cachait les points), puis le bloc clipsé, une pièce surtout cachée en pointillé (`noticeBlock`) : sans le résultat, on ne comprend pas où la pièce atterrit. `scripts/solidite/prises.py` calcule un tel ordre.

**Ce qui dépasse attend.** Une pièce posée en porte-à-faux fait basculer la forme ou décroche ce qui la porte : la poser après la pièce qui bloque son support par-dessus, ou quand la forme est assez lourde. Un bloc relié par un seul tenon pivote si aucune voisine ne le cale des deux côtés : poser la pièce qui le relie dans la même image. Une image à cinq pièces ou plus ne montre jamais deux petits blocs : chacun a la sienne. Un petit bloc a aussi son image quand il touche, à une autre hauteur, une pièce neuve de même couleur : vues de dessus, elles se confondent.

**Finir un endroit avant d'aller ailleurs.** À solidité égale, l'étape suivante se pose à côté de la précédente. Revenir plus tard à un bout déjà quitté se lit comme un oubli ; on n'y revient que si une pièce posée entre-temps doit porter la suite.

Pas de numéros en ronds sur la vue de dessus : ils cachaient les tenons, et la personne qui monte le modèle les a refusés. L'ordre se lit sur l'image, l'encadré rouge ou la pile. Signes dessinés : bord caché en pointillé et petite vue d'un autre angle pour une pièce masquée ; petite flèche sans contour sur le bout incliné, tige pleine = pan qui descend, tige en pointillé = pan qui déborde dessous; bout de table bleuté = pièce posée, pas encore clipsée ; à l'assemblage, points rouges = tenons à prendre.

## Lire le bilan

- `ÉTAPES — N pièces en E étapes : moyenne, maximum, première`. Une moyenne de 5 à 8 est courante ; une suite d'étapes d'une ou deux pièces signale une colonne étroite qui monte seule, ou des pièces coincées entre deux parties.
- `NOTE … posées libres` : pièces du premier niveau posées seules, sans tenon engagé, après la première étape (celles de la fondation le sont toujours). Elle signale un îlot que rien ne peut relier dans une seule étape (plus de dix pièces à amener d'un coup) : à corriger par une pièce de liaison.
- `ATTENTION [single-stud]` : pièce de plus d'un tenon tenue par un seul à la pose, elle pivote sous le doigt.
- `ATTENTION [hanging]` : pièces accrochées par-dessous, avec leur étape dans `--list`.
- `ATTENTION [loose]` (pièce libre au-dessus du premier niveau) et `ERREUR [no-order]` : aucun ordre propre, le modèle est en cause. La commande sort alors en code 1.

Avec `--list`, vérifier aussi : la première étape est une vraie fondation, les éléments hauts, étroits ou décoratifs arrivent tard, deux moitiés symétriques ne sont pas séparées de dix étapes.

## Corriger le modèle

| Constat | Correction |
|---|---|
| Plus d'une pièce libre au premier niveau | un îlot ne rejoint le reste que par un gros lot : ajouter une pièce de liaison basse, ou une plaque de base d'un seul tenant |
| Le modèle bascule, une pièce fait levier à la pose | couper entre deux rangs de briques (gratuit : le modèle fini est le même) et déclarer des formes ; une base étroite qui s'évase se monte à l'envers |
| `single-stud` | décaler la pièce d'un tenon ; la remplacer par une plus longue à cheval sur deux appuis ; ou ajouter une pièce de liaison dessous. Avec `sculpt`, garder une peau de deux tenons dans la même couleur |
| Colonne étroite, étapes d'une pièce | la relier plus tôt aux voisines par une pièce qui croise le joint |
| Pièce pendue non voulue | lui donner un appui, ou `prune: true` dans `sculpt`. Voulue (langue, griffe) : la laisser, elle entre dans l'étape de la pièce qui la couvre |
| Accessoire amovible sous le modèle | le poser en `z < 0` avec une étape imposée : `b.place(part, color, [x, y, -3], rot, 999)` ; il sort en dernier, d'un bloc |
| `no-order`, `loose` | lancer `brick check` : pièce `floating` ou `detached` à rattacher |

Après chaque correction : `brick check`, `brick steps`, puis regarder `viewer.html` ou les `step-NN.png`. Ne jamais retoucher `model.ldr` à la main.

## Export LDraw : ce qu'il faut savoir

- `0 STEP` **ferme** une étape : il se place après les lignes de pièces qu'il clôt, et il n'y en a pas après la dernière. Dans une étape, les pièces sont rangées du bas vers le haut.
- LPub3D n'invente aucune étape : il pagine les `0 STEP` du fichier, et Studio comme LeoCAD ne proposent que de les retoucher à la main. La qualité de la notice se joue donc ici.
- **Limites actuelles, à dire à l'utilisateur** : ni sous-modèles (`0 FILE`, MPD) ni retournement (`0 ROTSTEP`) ne sont émis. Dans `model.ldr`, un accessoire à étape imposée sort comme des étapes finales ordinaires, et une pièce pendue se clipse par-dessous sans que la vue se retourne. Le PDF de `brick notice` a les encadrés et les « ×N », mais pas de flèches de pose ni de retournement du modèle (une pièce pendue y est seulement signalée).
- La conservation des `0 STEP` à l'import dans Studio n'a pas été essayée.
- Les seuils d'accroche n'ont été confrontés à aucun montage réel : le test final reste un montage par quelqu'un qui n'a pas conçu le modèle.

Sources, comptages et pistes (sous-modèles, `ROTSTEP`, démontage glouton du brevet LEGO) : `lego/reports/Étapes de notice LEGO.md`.
