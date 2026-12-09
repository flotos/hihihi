# Complément au brief — retour du propriétaire sur le candidat c6 (9 déc.)

Lis d'abord `/tmp/claude-0/s/505972600353/scratchpad/variants/BRIEF.md` (repère, commandes, décisions à ne pas
remettre en cause, pièges). Ce complément le précise. Le propriétaire a relu c6 (`variants/c6-v14-sage.model.ts`) et dit :

1. « La forme des pattes arrière et de la queue ne va pas : certes ça fait plus croissant, mais on perd la queue
   spécifique des Eurasiers. »
2. « Le pelage fait une sorte de losange sur son front, qu'il serait bien de reprendre. »
3. « Le haut de la tête, c'est plutôt ses oreilles sur la photo. Superpose en transparence ton modèle et la photo
   pour constater. »

## Outil de superposition (obligatoire pour la tête)

```bash
OV=/tmp/claude-0/s/505972600353/scratchpad/ov
python3 $OV/overlay.py grid <head.png> <grille.png>      # head.png quadrillé tous les 50 px : pour LIRE des coordonnées
python3 $OV/overlay.py <head.png> xg,yg,xd,yd ysommet ymenton <sortie.png>
```
`xg,yg,xd,yd` = centres des deux yeux dans `head.png` ; `ysommet` = y de la pointe des oreilles ; `ymenton` = y du
bas du menton sombre. La sortie a 4 panneaux : photo redressée, superposition calée sur les yeux, superposition
calée sur la hauteur oreilles→menton, rendu seul ; les lignes bleues sont les repères DE LA PHOTO (pointe des
oreilles, base des oreilles, yeux, truffe, menton). Constat sur c6 : `$OV/c6-superposition.png`.
Cible à la résolution des pièces : `$OV/photo-grille.png` (à droite la photo redressée, une colonne = 1 tenon pour
une tête de 12 tenons de large, une ligne bleue toutes les 3 plates ; à gauche la moyenne par cellule tenon × plate).

## Ce que la superposition montre sur c6 (tête de 12 tenons de large, ~26 plates de la pointe des oreilles au menton)

| Repère | Photo (plates sous la pointe des oreilles) | c6 |
|---|---|---|
| Hauteur des oreilles | ≈ 8 à 9 plates (3 briques), 2,5 à 3 tenons de large chacune | ≈ 4 plates, 2 tenons |
| Crâne entre les oreilles | une houppe étroite (≈ 3 tenons) à 1–2 plates sous les pointes ; les oreilles occupent les deux coins du haut | un crâne plat de toute la largeur, les oreilles posées dessus |
| Écart extérieur des oreilles | ≈ 8,5 tenons sur 12 (elles sont à ~1,5 tenon du bord de la crinière) | |
| Yeux | à ≈ 14 plates sous les pointes (55 % de la hauteur), centres à ≈ 3 tenons l'un de l'autre | à ≈ 12,5 plates, centres à 4 tenons |
| Truffe | à ≈ 21–22 plates ; 2 tenons de large ; liseré clair juste au-dessus et autour | à ≈ 19,5 plates |
| Menton | ≈ 26 plates | ≈ 26 |
| Masque du front | un LOSANGE sombre : pointe haute à ≈ 7 plates, largeur maxi ≈ 2 à 2,5 tenons vers 10–12 plates, resserré entre les yeux, puis il s'élargit en museau sombre (≈ 4 tenons) | une barre verticale de 1 tenon |
| Intérieur des oreilles | brun très sombre, bord fauve | ok mais minuscule |

En clair : oreilles deux fois plus hautes et plus larges, qui FONT le haut de la tête ; yeux un peu plus bas et
plus rapprochés ; museau un peu plus long vers le bas ; losange sombre sur le front.
