#!/usr/bin/env python3
"""Écrit manifest.json pour build.py. Les fiches de la vague 2 et les avis des juges sont dans w2.py (optionnel)."""
import json, os, importlib.util

S = '/tmp/claude-0/s/505972600353/scratchpad/page'
OPUS = 'sous-agent Opus'
SELF = 'sous-agent du modèle de la session'
DIM = lambda n, x, z, cm: f'{n} pièces · {x}×12 tenons × {z} plates · {cm} cm · modèle valide'

heads1 = [
    dict(id='h1-masque', by=OPUS, title='Masque fidèle', tier='top', tierLabel='Meilleur visage',
         intent="La forme de la tête ne bouge pas : seules les couleurs changent, pour coller au masque de la photo.",
         changes=["Masque en Y : chanfrein brun foncé, une seule colonne sombre entre les yeux, encadrée de brun-rouge.",
                  "Un filet brun-rouge d'un tenon monte jusqu'au sommet du crâne.",
                  "Joues ombrées en brun-rouge de chaque côté du museau, sur trois rangs.",
                  "Lèvre du bas claire sous la truffe ; creux des oreilles sombre, bord fauve."],
         works=["Le visage se lit tout de suite comme celui de la photo : les yeux sont posés au bord du masque.",
                "Aucune pièce de forme nouvelle : c'est la variante la moins risquée à adopter."],
         issues=["La lèvre claire est trop crème et trop grande à côté du gris de la photo.",
                 "Le fondu des joues reste en cases carrées.", "La silhouette de la tête, elle, n'a pas progressé."],
         verdict="C'est la carte de couleurs à garder, quelle que soit la forme choisie. La version 2 plus bas corrige la lèvre.",
         stats=DIM(672, 31, 78, '24,8 × 9,6 × 25,1')),
    dict(id='h2-criniere', by=OPUS, title='Crinière large', tier='top', tierLabel='Meilleure silhouette',
         intent="Travailler le contour : une tête plus large que haute, noyée dans le poil, avec de petites oreilles écartées.",
         changes=["Nouvelle crinière : un grand ovale de 14 tenons de large derrière la face.",
                  "Frange en dégradé : fauve près de la face, puis caramel clair, puis sable sur le bord.",
                  "Crâne plus petit et bombé, qui ressort entre les oreilles.",
                  "Oreilles réduites à une seule pente, plantées dans la crinière, bien écartées.",
                  "Collerette plus grosse et plus basse : le cou disparaît."],
         works=["La silhouette est enfin plus large que la face, comme sur la photo.",
                "Les oreilles ont la bonne taille et le bon écartement.", "Le dôme du crâne est arrondi."],
         issues=["Les flancs de la crinière tombent en colonnes verticales, façon cache-oreilles.",
                 "Le bord sable est trop blanc et pas symétrique (les pattes avant coupent le côté droit).",
                 "Le masque est resté celui de la base.", "La sculpture gagne un tenon de large à gauche."],
         verdict="La bonne direction pour le contour. Il lui manque le masque de h1 : c'est l'objet de la version 2.",
         stats=DIM(701, 32, 75, '25,6 × 9,6 × 24,2')),
    dict(id='h3-sculpte', by=OPUS, title='Volumes resculptés', tier='mid', tierLabel='Meilleur profil', first='head-iso',
         intent="Refaire le relief du visage : front fuyant, stop marqué, museau qui s'effile, arcades au-dessus des yeux.",
         changes=["La tête est décrite rang par rang par une table de profil au lieu de deux ovales.",
                  "Front en pentes à 45°, stop net, chanfrein incliné, mâchoire du bas plus courte d'un tenon.",
                  "Museau de 5 tenons à la base et 3 au bout.", "Yeux au fond d'une niche, sous des arcades en pente.",
                  "Oreilles plus hautes et plus écartées."],
         works=["De trois quarts et de profil, c'est la seule variante où on lit un vrai crâne de chien.",
                "Le museau qui s'affine est plus juste que le bloc droit."],
         issues=["De face, le front devient un escalier de tuiles claires et les yeux disparaissent sous les arcades.",
                 "Les côtés de la tête sont des murs plats.", "Les oreilles hautes font deux poteaux ; +3 plates de hauteur."],
         verdict="Superbe de côté, ratée de face. Or la sculpture se regarde surtout de face. À reprendre : voir la version 2.",
         stats=DIM(680, 31, 81, '24,8 × 9,6 × 26,1')),
    dict(id='h4-libre-a', by=OPUS, title='Carte blanche A', tier='mid', tierLabel='Idées à piocher',
         intent="Aucune consigne autre que la photo : le sous-agent choisit ses priorités.",
         changes=["Crâne plus étroit, joues plus larges et plus basses, collerette en ovale aplati.",
                  "Flèche brun foncé qui monte entre les yeux sur trois rangs.",
                  "Taches caramel clair sous les yeux et sur les joues, sourcils clairs.",
                  "Oreilles de trois rangs, déplacées vers l'extérieur."],
         works=["La flèche sombre et les taches claires sous les yeux rapprochent du regard de la photo.",
                "Les joues larges donnent une tête en poire, plus Eurasier."],
         issues=["Les oreilles font deux antennes rectangulaires.", "La flèche fait une arête en vue de trois quarts.",
                 "Les joues descendent en gros blocs carrés."],
         verdict="Bonnes idées de couleur, exécution trop anguleuse. Sa suite directe est h6.",
         stats=DIM(688, 32, 81, '25,6 × 9,6 × 26,1')),
    dict(id='h6-libre-a2', by=OPUS + ', 2ᵉ passe sur h4', title='Carte blanche A, suite', tier='mid', tierLabel='Pas mieux que h4',
         intent="Corriger h4 : oreilles plus petites, flèche sans arête, liseré clair autour de la truffe, contour de crinière plus doux.",
         changes=["Oreilles de deux rangs : base fauve, pente sombre tournée vers l'extérieur.",
                  "La flèche s'arrête un rang plus bas : plus d'arête de trois quarts.",
                  "Coins des lèvres en caramel clair.", "Liseré clair sur la colonne la plus extérieure de la crinière."],
         works=["Le front est propre de trois quarts.", "Le liseré détache la face du reste."],
         issues=["Les oreilles font maintenant « oreilles d'ours », posées sur le crâne.",
                 "Les lèvres claires donnent un museau de boxer.", "Les joues restent en marches."],
         verdict="Une passe de plus n'a pas suffi : je la montre pour que tu voies ce que donnent les lèvres claires et le liseré.",
         stats=DIM(685, 32, 78, '25,6 × 9,6 × 25,1')),
    dict(id='h5-libre-b', by=SELF, title='Carte blanche B', tier='mid', tierLabel='Masque en T',
         intent="Même carte blanche que A, confiée à l'autre modèle pour comparer.",
         changes=["Tête élargie à 13 tenons, joues sur quatre rangs, épaules du crâne en pente.",
                  "Masque en T : liste sombre sur le front, coin sombre entre les yeux, chanfrein et babines bruns.",
                  "Tache crème sous chaque œil, croissant clair autour du masque, plastron sous le menton.",
                  "Oreilles de 3 tenons de large, intérieur sombre, bord fauve."],
         works=["Le T sombre et les yeux à ses coins se lisent de face comme de trois quarts.",
                "La tête plus large que haute est juste."],
         issues=["La grande zone sable sous le museau fait une barbe blanche.", "Le plastron est un rectangle.",
                 "La mâchoire du bas reste un gros bloc noir.", "+1 tenon de large à gauche."],
         verdict="Plus lisible que A, mais trop de clair. La version 2 réduit la barbe.",
         stats=DIM(707, 32, 78, '25,6 × 9,6 × 25,1')),
]

bodies1 = [
    dict(id='b1-pattes-arriere', by=OPUS, title='Pattes arrière refaites', tier='top', tierLabel='À garder', first='front',
         intent="La patte dressée faisait une cheminée : en faire une vraie patte, et nettoyer la hanche.",
         changes=["Patte dressée construite à la main : cuisse large et bombée, jarret, canon fin qui repart vers la tête, pied compact.",
                  "Patte du premier plan : cuisse plus épaisse qui sort de la hanche, pied arrondi sur le dessus.",
                  "Aine et croupe nettoyées : plus de petites briques claires entre les cuisses."],
         works=["La corne droite du croissant est maintenant courbe : on lit cuisse, jarret, pied.",
                "La zone de la hanche est beaucoup plus propre."],
         issues=["Le canon reste en escalier sur son bord gauche.", "Le bord droit de la croupe est encore presque vertical.",
                 "De trois quarts, la patte du premier plan fait encore un peu poutre."],
         verdict="Répond à la question que je t'avais posée sur la « cheminée ». Je la prendrais telle quelle.",
         stats=DIM(678, 31, 78, '24,8 × 9,6 × 25,1')),
    dict(id='b3-silhouette', by=SELF, title='Croissant redessiné', tier='top', tierLabel='À garder', first='front',
         intent="Reprendre le contour du corps : un dos en arc régulier, des pattes avant nettes, un panache qui suit le dos.",
         changes=["Le dos suit un vrai cercle ; le tronc s'amincit vers les deux cornes, poitrail bombé, taille creusée.",
                  "Panache refait en bande qui longe le dos et s'effile.",
                  "Pattes avant sur 4 à 5 tenons de large, bord supérieur en diagonale nette.",
                  "Quille renforcée sous le point le plus bas, là où pend l'aileron."],
         works=["Le dos file sans encoche de la joue à la croupe.", "Les pattes avant sont plus fortes à l'épaule et plus propres.",
                "Le panache se lit comme une bande claire, plus comme un bloc."],
         issues=["Le dessous gauche du dos reste en escalier.", "La patte dressée n'a pas été touchée : elle reste verticale.",
                 "Le corps plus fin fait paraître la tête plus grosse.", "57 pièces de moins que la base."],
         verdict="Le meilleur contour. À marier avec les pattes de b1 : c'est le corps combiné b4.",
         stats=DIM(617, 30, 78, '24 × 9,6 × 25,1')),
    dict(id='b2-robe', by=OPUS, title='Robe et ventre', tier='mid', tierLabel='À mélanger', first='iso',
         intent="Ne toucher à aucune forme : remettre de l'ordre dans les couleurs du ventre, du flanc et de la queue.",
         changes=["Ventre en trois bandes nettes : fauve au poitrail, caramel clair, sable vers l'aine.",
                  "Passe de nettoyage : plus aucune brique isolée d'une autre couleur.",
                  "Un seul trait clair continu sur le flanc.", "Panache bicolore : fauve dessus, caramel dessous, pointe sable.",
                  "Bande brun-rouge le long de l'échine."],
         works=["Le ventre n'est plus moucheté.", "Le trait du flanc est continu.", "La queue n'est plus un bloc blanc."],
         issues=["La bande brun-rouge sous le dos se lit comme une ombre ou un bandeau.",
                 "Le pied clair de la patte avant touche le trait du flanc et dessine un L."],
         verdict="Je garde le ventre, le nettoyage et la queue ; je laisse la bande brun-rouge.",
         stats=DIM(660, 31, 78, '24,8 × 9,6 × 25,1')),
]

M = dict(
    title='Explorations Eurasier croissant',
    search="Page de relecture de variantes d'une sculpture en briques : un chien Eurasier couché en croissant de lune. "
           "On compare des rendus de têtes et de corps, on choisit ce qu'on garde et on copie son retour.",
    intro='', reco=[], sections=[], timeline=[], questions=[],
)
M['sections'] = [
    dict(id='tetes', nav='Têtes', title='Têtes, première vague',
         lead="Six têtes faites en parallèle à partir de la photo, chacune avec un angle d'attaque différent. "
              "Le corps est celui de la v13 partout : ne regarde que la tête.", items=heads1),
    dict(id='corps', nav='Corps', title='Corps, première vague',
         lead="Trois variantes du corps, tête inchangée. Elles répondent aux remarques restées ouvertes : "
              "la patte dressée en cheminée, la hanche encombrée, le ventre moucheté.", items=bodies1),
]

w2 = f'{S}/w2.py'
if os.path.exists(w2):
    spec = importlib.util.spec_from_file_location('w2', w2)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    mod.apply(M, OPUS, SELF, DIM)

V3D = {'c6-v14-sage', 'c7-grande-tete-2', 'c3-affine', 'c5-h14-b4', 'c1-h10-b4', 'c2-h8-b4', 'c3-h10-b1', 'h10-libre-b2', 'h8-criniere-masque', 'h9-sculpte-2', 'h12-synthese-b', 'h13-grande-tete',
       'h14-grande-tete-b', 'b1-pattes-arriere', 'b4-corps-complet', 'b5-pattes-2'}
for s_ in M['sections']:
    for it in s_.get('items', []):
        if it['id'] in V3D:
            it['v3d'] = True
json.dump(M, open(f'{S}/manifest.json', 'w'), ensure_ascii=False, indent=1)
print('manifest :', sum(len(s.get('items', [])) for s in M['sections']), 'fiches')
