---
name: lego-set
description: Concevoir un set LEGO sur mesure (MOC) avec l'outil brickforge du dossier lego/ et livrer le modèle, les rendus et les fichiers d'achat (BrickLink, LEGO Pick a Brick, Rebrickable). À utiliser dès que l'utilisateur demande de créer, dessiner, modifier ou chiffrer un set, un modèle ou une construction LEGO.
---

# Créer un set LEGO

Tout se fait avec le CLI `brick` du dossier `lego/` (aucune clé d'API). Ne jamais écrire de LDraw à la main : décrire des pièces réelles sur la grille, laisser l'outil valider.

## Préparation (une fois par session)

```bash
cd lego
node bin/brick.mjs guide     # format des modèles : à lire avant d'écrire (installe les dépendances au 1er appel)
node bin/brick.mjs setup     # bibliothèque LDraw (~140 Mo) : nécessaire pour la vue 3D et les PNG
```

## Boucle de conception

1. **Cadrer** : sujet, taille visée (tenons ou cm), budget de pièces, couleurs. Sans précision, viser 100 à 300 pièces et le dire.
2. **Choisir pièces et couleurs qui existent** : `node bin/brick.mjs parts`, puis `node bin/brick.mjs parts <id>` pour les couleurs réellement produites. Préférer les couleurs encore en production (dernière année récente).
3. **Écrire** `lego/models/<nom>.model.ts` avec le `Builder` (`fill` et `roof` pour les volumes, `place` pour les détails). Mettre une plaque de base pour tenir l'ensemble. Pour une forme organique (animal, personnage), décrire le volume avec `sculpt` : voir `lego/models/eurasier.model.ts`, et contrôler aussi les vues `front` et `left` de la visionneuse.
4. **Valider** : `node bin/brick.mjs check models/<nom>.model.ts --layers`. Corriger toutes les erreurs ; traiter les avertissements `weak-link`, `retired`, `rare` ou les justifier.
5. **Construire** : `node bin/brick.mjs build models/<nom>.model.ts` puis **regarder** `out/<nom>/render.png`, `render-back.png` et `render-top.png` avec l'outil Read. Corriger ce qui ne ressemble pas à l'intention, relancer. Deux ou trois itérations sont normales.
6. **Livrer** `out/<nom>/` : envoyer à l'utilisateur `render.png`, `viewer.html` (3D + étapes), `ACHETER.md`, `bricklink-wanted-list.xml`, `pick-a-brick.csv`, et résumer nombre de pièces, dimensions, avertissements restants.

## Règles

- L'export est bloqué tant que la validation échoue : ne pas contourner avec `--force` pour une livraison.
- Ne pas annoncer de prix : l'outil n'a pas de données de prix. Renvoyer aux paniers BrickLink / Pick a Brick.
- La commande reste manuelle (import du fichier puis paiement par l'utilisateur) : le dire clairement.
- Périmètre actuel : briques, plates, tuiles, pentes (droites et inversées), rondes 1×1, sur la grille. Si la demande exige autre chose (portes, fenêtres, minifigs, Technic, construction latérale), le signaler et proposer soit une approximation, soit d'ajouter la pièce dans `lego/scripts/catalog-spec.ts` puis `npm run build:data`.
- Pour garder un modèle dans le dépôt, exporter avec `-o examples/<nom>` (le dossier `out/` est ignoré par git).
