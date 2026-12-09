# Outils de l'exploration

Copie des scripts qui ont produit `../index.html` pendant la session d'exploration. Ils tournaient dans un dossier
temporaire : les chemins absolus qu'ils contiennent sont à adapter avant de les relancer.

- `BRIEF.md` : le brief commun donné à chaque sous-agent (contexte, commandes, pièges, décisions du propriétaire).
- `vrender.sh <nom>` (+ `vr.mts`) : construit `lego/variants/<nom>.model.ts` et rend cinq vues, dont deux gros plans de la tête.
- `combine.sh <sortie> <A> <B>` : fusion à trois voies de deux variantes sur `variants/base.model.ts`.
- `sheet.py` : planche de comparaison côte à côte.
- `mk.py`, `w2.py`, `w3.py`, `w3-head.py`, `w3-items.py` : le contenu des fiches, des tableaux des juges et des recommandations.
- `build.py` : génère la page et ses images à partir du manifeste.
