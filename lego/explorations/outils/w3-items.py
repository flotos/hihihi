# Exécuté par w3.py : complète X (sections, patch, intro, reco, timeline, questions).


bodies2 = [
    dict(id='b4-corps-complet', by=SELF + ', 2ᵉ passe sur b3', title='Corps combiné', tier='top', tierLabel='Le plus net', first='front',
         intent="Réunir les trois corps : le contour de b3, les pattes arrière de b1 recalées sur le nouveau cercle, la robe de b2 sans sa bande brun-rouge.",
         changes=["Patte dressée de b1 reposée rang par rang sur le cercle du dos : elle prolonge le croissant.",
                  "Patte du premier plan de b1, cuisse de six tenons, aine fauve.",
                  "Ventre en trois bandes, trait de flanc continu, nettoyage des cases isolées.",
                  "Panache bicolore le long du dos, pointe sable réduite."],
         works=["De face, le croissant se lit d'un trait, de la joue au bout de la patte dressée.",
                "Pattes avant lisses, ventre sans moucheture.", "44 pièces de moins que la base."],
         issues=["La patte dressée est redevenue épaisse : moins cheminée qu'avant, mais moins fine que celle de b1.",
                 "Le panache fauve et caramel se détache moins du corps.",
                 "La colonne claire du trait de flanc, sous la patte avant, est large.",
                 "Le dessous gauche du dos reste en escalier."],
         verdict="Le corps le plus cohérent. C'est celui des candidats complets plus bas.",
         stats=DIM(636, 30, 79, '24 × 9,6 × 25,5')),
    dict(id='b5-pattes-2', by=OPUS + ', 2ᵉ passe sur b1', title='Pattes arrière, suite', tier='mid', tierLabel='Cuisse et volute', first='iso',
         intent="Répondre au juge : une vraie cuisse à la patte dressée, une patte proche pliée, une croupe ronde, un panache en volume.",
         changes=["Patte dressée épaissie : cuisse de 6 à 7 tenons, jarret de 5, canon de 3 à 4, moins de marches.",
                  "Patte du premier plan en trois parties : cuisse, canon qui avance, pied clair qui pend un peu.",
                  "Croupe bombée d'un tenon à droite.", "Le panache remonte en volute à droite de la croupe."],
         works=["La patte dressée ne peut plus passer pour une queue.", "De profil, la patte proche se lit cuisse, jarret, pied.",
                "La volute crème donne enfin du volume à la queue."],
         issues=["La patte dressée redevient massive de face.", "La patte proche reste un peu cubique de face.",
                 "La sculpture passe à 33 tenons de large (26,4 cm)."],
         verdict="À comparer à b1 : fine et courbe (b1) ou épaisse et lisible (b5) ? C'est une question de goût, donc pour toi.",
         stats=DIM(695, 33, 78, '26,4 × 9,6 × 25,1')),
]
X['sections'].append(dict(pos=3, id='corps2', nav='Corps, suite', title='Corps, deuxième vague',
                          lead="Deux suites : la réunion des trois corps, et une reprise des pattes arrière d'après l'avis du juge.",
                          items=bodies2))

synth = []
if have('h11-synthese'):
    synth.append(H11)
if have('h12-synthese-b'):
    synth.append(H12)
if synth:
    X['sections'].append(dict(pos=2, id='synthese', nav='Synthèses', title='Têtes de synthèse',
                              lead="Deux sous-agents, un par modèle, sont repartis de la tête classée première par les juges (h4) "
                                   "avec la même recette : oreilles en triangle, masque en triangle, menton sombre, crâne roux.",
                              items=synth))

if any(have(b['id']) for b in BIG):
    X['sections'].append(dict(pos=3, id='grande', nav='Grande tête', title='Le pari : une tête plus grande',
                              lead="Toutes les têtes précédentes tiennent dans 9 à 13 tenons de large : peu de « pixels » pour un masque, deux yeux et deux oreilles. "
                                   "Deux sous-agents ont essayé une tête agrandie d'environ 30 %, corps inchangé.",
                              items=[b for b in BIG if have(b['id'])]))

CANDS[1:1] = [c for c in (C3,) if c]
CANDS += [c for c in (C5, C4) if c]
CANDS[0:0] = [C6, C7]
cands = [c for c in CANDS if have(c['id'])]
if cands:
    X['sections'].append(dict(pos=0, id='candidats', nav='Candidats', title='Candidats complets',
                              lead="Une tête et un corps réunis dans un seul modèle valide, que je peux promouvoir en v14 dès que tu choisis. "
                                   "Les deux premiers sont les aboutissements de l'heure, un sage et un pari ; les suivants sont les étapes qui y ont mené. "
                                   "Regarde d'abord la vue de face entière : c'est ce qu'on verra au mur.", items=cands))

X['intro'] = INTRO
X['reco'] = RECO
X['timeline'] = TIMELINE
X['questions'] = QUESTIONS
