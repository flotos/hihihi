# Essai de lisibilité d'une notice

Un monteur (un sous-agent sans contexte) refait le modèle en ne voyant que les images du livret, une à la fois.

```bash
cd lego
node explorations/outils/essai-notice/preparer.mts coulisses models/<nom>.model.ts <coulisses>   # livret, images, solution
node explorations/outils/essai-notice/preparer.mts poste <coulisses> <poste> <1re étape> <dernière>  # un poste = ./atelier
node explorations/outils/essai-notice/bilan.mts <coulisses>                                       # résultats et avis
```

Le monteur n'utilise que `./atelier` dans son poste (`./atelier regles`). Pour chaque image : il la lit, pose ses
pièces par coordonnées, peut comparer à l'œil son montage à l'image (8 essais au plus), puis valide une seule fois
avec une note de clarté et un avis. L'atelier ne lui dit rien de la solution avant la validation ; ensuite il donne
le verdict et remet le montage d'aplomb, pour qu'une erreur ne fausse pas les étapes suivantes. Chaque étape est
donc jugée seule, ce qui permet de répartir les étapes entre plusieurs postes.

Limite : l'essai mesure aussi la vue du monteur et sa maîtrise des coordonnées, pas seulement la notice. Lire les
avis autant que les verdicts.
