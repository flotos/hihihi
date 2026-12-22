// Eurasier en croissant de lune — sculpture murale en demi-ronde-bosse.
// La chienne est sur le dos, le dos arrondi comme un berceau : la tête, tournée
// vers le spectateur, forme la corne gauche du croissant ; une patte arrière
// dressée forme la corne droite ; l'autre se lève vers le spectateur, dans le
// sens du museau, et découvre le ventre ; le panache s'enroule sous la croupe.
//
// Contrairement à un relief posé à plat, elle se monte debout, comme une
// sculpture : x court le long du mur, z monte, y est l'épaisseur (le spectateur
// est du côté -y, le mur du côté +y). On voit donc les flancs lisses des
// briques, et chaque volume (collerette, museau, pattes) avance plus ou moins
// vers le spectateur. Le dos de la sculpture est plan, contre le mur.
import fs from 'node:fs'
import { Builder, findPart, hollow, lattice, mergeParts, retile, visible, type Placement } from '../src/index.ts'

type P = [number, number, number] // x, y (épaisseur), u (hauteur), en tenons
const PLATES_PER_UNIT = 2.5
const S = 1 // échelle du dessin
const YM = -1 // plan médian de la chienne ; le mur coupe un peu en arrière
const YB = 1 // dernière rangée, contre le mur
const DROP = 1.3 // le dessous du berceau est arasé d'un demi-tenon : une assise plane

// ---------------------------------------------------------------- anatomie
type Region =
  | 'muzzle' | 'head' | 'ruff' | 'trunk' | 'tail' | 'plume'
  | 'front' | 'paw' | 'frontFar' | 'pawFar' | 'hind' | 'pawHind' | 'hindFar' | 'pawHindFar'
interface Shape { region: Region; inside: (p: P) => boolean }
const shapes: Shape[] = []

/** Ellipsoïde de révolution : centre [x, u], rayon r dans le plan du mur, centre yc et rayon ry en épaisseur. */
const ball = (region: Region, [cx, cu]: [number, number], r: number, yc = YM, ry = r) =>
  shapes.push({ region, inside: ([x, y, u]) => ((x - cx) ** 2 + (u - cu) ** 2) / r ** 2 + ((y - yc) / ry) ** 2 <= 1 })

/**
 * Membre : chaîne de cônes arrondis le long de points [x, u, rayon, rayon en épaisseur] ; à défaut du
 * dernier, `flat` écrase l'épaisseur.
 * `pow` > 2 donne une section plus carrée : les bords gardent le même aplomb sur plusieurs rangées
 * de profondeur, ce qui laisse la place aux pentes inversées 2×2.
 */
const limb = (region: Region, pts: ([number, number, number] | [number, number, number, number])[], yc = YM, flat = 1, pow = 2) => {
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, au, ra, ya = ra * flat] = pts[i]
    const [bx, bu, rb, yb = rb * flat] = pts[i + 1]
    const [dx, du] = [bx - ax, bu - au]
    shapes.push({ region, inside: ([x, y, u]) => {
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (u - au) * du) / (dx * dx + du * du || 1)))
      const r = ra + t * (rb - ra)
      return (Math.hypot(x - ax - t * dx, u - au - t * du) / r) ** pow + (Math.abs(y - yc) / (ya + t * (yb - ya))) ** pow <= 1
    } })
  }
}

/** Membre qui sort du mur : chaîne de cônes arrondis le long de points [x, y, u, rayon]. */
const reach = (region: Region, pts: [number, number, number, number][]) => {
  for (let i = 0; i + 1 < pts.length; i++) {
    const [a, b] = [pts[i], pts[i + 1]]
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
    shapes.push({ region, inside: ([x, y, u]) => {
      const t = Math.max(0, Math.min(1, ((x - a[0]) * d[0] + (y - a[1]) * d[1] + (u - a[2]) * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2)))
      return Math.hypot(x - a[0] - t * d[0], y - a[1] - t * d[1], u - a[2] - t * d[2]) <= a[3] + t * (b[3] - a[3])
    } })
  }
}

// Le croissant : l'échine suit un arc de cercle, de l'épaule (à gauche) à la croupe (à droite).
const ARC_C: [number, number] = [16.5, 16.5]
const ARC_R = 11.2
const R_OUT = ARC_R + 3.8 // le dos : un cercle régulier, de la nuque à la croupe
/** Point de l'arc à l'angle `deg` (0° à droite, 270° en bas), au rayon r. */
const arc = (deg: number, r = ARC_R): [number, number] => [
  ARC_C[0] + r * Math.cos((deg * Math.PI) / 180),
  ARC_C[1] + r * Math.sin((deg * Math.PI) / 180),
]
const polar = (x: number, u: number) => ({
  r: Math.hypot(x - ARC_C[0], u - ARC_C[1]),
  deg: ((Math.atan2(u - ARC_C[1], x - ARC_C[0]) * 180) / Math.PI + 360) % 360,
})

// L'ordre compte : la première forme qui contient un point lui donne sa région.
// Tête, corne gauche : sur le dos, elle tourne la tête vers le spectateur. On
// la voit donc de face, droite, le museau en avant du mur.
const HEAD: P = [7, -1.8, 21.4]
shapes.push({ region: 'head', inside: ([x, y, u]) => ((x - HEAD[0]) / 5.6) ** 2 + ((y - HEAD[1]) / 4.0) ** 2 + ((u - HEAD[2]) / 3.7) ** 2 <= 1 })
// Joues : le poil des bajoues élargit la face dès les yeux et la fond dans la collerette. L'ellipsoïde
// est assez haut et assez profond pour s'évaser sur quatre rangs : plus court, il ne dépassait que d'un
// tenon sur deux rangs et faisait deux « boulons » de chaque côté du museau.
shapes.push({ region: 'head', inside: ([x, y, u]) => ((x - HEAD[0]) / 6.9) ** 2 + ((y + 1.6) / 4.4) ** 2 + ((u - (HEAD[2] - 4.0)) / 5.0) ** 2 <= 1 })
// Les pattes avant et la patte arrière du premier plan sont posées à la main plus bas.
// L'autre patte arrière, dressée : c'est la corne droite du croissant. La cuisse ici ; le jarret et
// le pied sont posés à la main plus bas.
// (la patte dressée est posée à la main plus bas, sur le cercle du dos)
// Corps : collerette fournie, tronc en berceau, queue repliée et panache couché le long du dos.
ball('ruff', [7.4, 17.0], 4.3, YM, 4.2)
// Crinière : un large col de poil sous les joues, plus large que le crâne, qui noie le cou.
shapes.push({ region: 'ruff', inside: ([x, y, u]) => ((x - 7.2) / 6.4) ** 2 + ((y + 1.2) / 4.4) ** 2 + ((u - 14.6) / 4.4) ** 2 <= 1 })
// Arrière-train « v13 » : la cuisse, le jarret et le pied de la patte dressée sont posés à la main plus bas.
// La queue et le panache sont posés à la main plus bas (PLUME_ROWS).
/** L'échine : la ligne médiane du tronc, de l'épaule à la croupe, [x, u, rayon]. Le milieu est le plus épais. */
// [angle, épaisseur vers le creux, épaisseur vers le dehors, rayon en profondeur] : la poitrine est
// profonde et avance vers le spectateur, la taille se creuse vers l'aine.
// Croissant : le dehors reste sur le cercle R_OUT, le creux se resserre vers les deux cornes ; le poitrail
// bombe (230-250°), la taille se creuse (290°), puis la cuisse remonte. Sous le panache, le dos rentre.
const SPINE_T = [[182, 2.6, 3.5, 3.4], [196, 2.8, 3.7, 3.6], [212, 3.6, 3.8, 4.2], [230, 5.0, 3.8, 5.0], [248, 5.3, 3.8, 5.2], [268, 4.6, 3.8, 4.6], [288, 3.4, 3.8, 4.2], [306, 3.3, 3.8, 4.2], [324, 3.6, 3.8, 4.0], [340, 3.2, 3.6, 3.6]]
/** Section du tronc à l'angle `deg` : [épaisseur vers le creux, vers le dehors, en profondeur], interpolées. */
const section = (deg: number) => {
  const i = Math.max(1, SPINE_T.findIndex((s) => s[0] >= deg) === -1 ? SPINE_T.length - 1 : SPINE_T.findIndex((s) => s[0] >= deg))
  const [a, b] = [SPINE_T[i - 1], SPINE_T[i]]
  const t = Math.max(0, Math.min(1, (deg - a[0]) / (b[0] - a[0])))
  return [1, 2, 3].map((k) => a[k] + t * (b[k] - a[k]))
}
const SPINE = SPINE_T
  .map(([deg, inn, out, ry]) => [...arc(deg, ARC_R + (out - inn) / 2), (inn + out) / 2, ry] as [number, number, number, number])
limb('trunk', SPINE, YM, 1, 2.1)

const region = (p: P): Region | null => (p[1] > YB + 0.5 ? null : shapes.find((s) => s.inside(p))?.region ?? null)

// ------------------------------------------------------------ voxelisation
const X0 = -1, X1 = Math.ceil(35 * S), Y0 = -Math.ceil(9 * S) - 1, COURSES = Math.ceil((29 * S * PLATES_PER_UNIT) / 3)
const W = X1 - X0 + 1
const D = YB - Y0 + 1
const idx = (x: number, y: number, c: number) => (c * D + (y - Y0)) * W + (x - X0)
const inBox = (x: number, y: number, c: number) => x >= X0 && x <= X1 && y >= Y0 && y <= YB && c >= 0 && c < COURSES
/** Centre d'une cellule, ramené aux unités du dessin. */
const center = (x: number, y: number, c: number): P => [x / S, y / S, (c * 3 + 1.5) / PLATES_PER_UNIT / S + DROP]
const grid: (Region | null)[] = new Array(W * D * COURSES).fill(null)
for (let c = 0; c < COURSES; c++)
  for (let y = Y0; y <= YB; y++) for (let x = X0; x <= X1; x++) grid[idx(x, y, c)] = region(center(x, y, c))
const get = (x: number, y: number, c: number) => (inBox(x, y, c) ? grid[idx(x, y, c)] : null)

const courseAt = (u: number) => Math.floor(((u - DROP) * S * PLATES_PER_UNIT) / 3)
const put = (r: Region | null, x: number, y: number, c: number) => { grid[idx(x, y, c)] = r }

// Pattes avant, posées à la main : tendues en biais vers l'intérieur du croissant, sans poignet cassé.
// Elles sortent de l'épaule, large de quatre tenons et profonde de trois, qui descend jusqu'au corps,
// puis montent d'un tenon par rang (encorbellement à 45°) jusqu'au bout de patte, griffes en avant.
// Celle du fond part trois tenons plus loin et un rang plus haut : ses doigts dépassent derrière l'autre.
const flat = new Set<string>() // cellules "x,y,c" qui portent une pièce posée à la main : briques pleines, pas de pente
const claws: { at: [number, number, number]; rot: 0 | 90 | 180 | 270 }[] = []
const LEGS = [
  // y0 : rangée de face de l'avant-bras ; ys : celle de l'épaule ; rows : [rang, x min, x max], de l'épaule au bout de patte
  // Chaque rang a au moins quatre tenons : une pente 45° coiffe le bord du dessus, une pente inversée
  // porte le bord du dessous, et la patte devient une barre en biais aux deux bords lisses, plus forte à l'épaule.
  { leg: 'front', paw: 'paw', y0: -5, ys: -5, rows: [[9, 12, 16], [10, 13, 17], [11, 14, 17], [12, 15, 18], [13, 16, 19]] },
  { leg: 'frontFar', paw: 'pawFar', y0: 0, ys: -1, rows: [[10, 16, 20], [11, 17, 21], [12, 18, 21], [13, 19, 22], [14, 20, 23]] },
] as const
for (const { leg, paw, y0, ys, rows } of LEGS) {
  rows.forEach(([c, xa, xb], i) => {
    const tip = i === rows.length - 1
    const ya = i < 2 ? ys : y0, yb = i < 2 ? ys + 2 : y0 + 1
    for (let y = ya; y <= yb; y++)
      for (let x = xa; x <= xb; x++) {
        put(tip && x > xa + 1 ? paw : leg, x, y, c)
        if (tip && x > xa + 1) flat.add(`${x},${y},${c}`)
        if (i === 0 && (leg === 'front' || x <= xa + 2)) for (let cc = c - 1; cc >= 0 && !get(x, y, cc); cc--) put(leg, x, y, cc)
      }
  })
  const [c, , xb] = rows[rows.length - 1]
  claws.push({ at: [xb, y0, c * 3 - 1], rot: 90 }) // sous le bout des doigts, pointes en avant
}

// Patte arrière du premier plan, posée à la main : la chienne est sur le dos, la patte part de la
// hanche, basse, et file à l'horizontale vers le spectateur. La cuisse (4 de large) sort du flanc sur deux
// rangs et enveloppe la racine du canon ; le canon (2 de large) et le pied, dans son axe, sont posés pièce à
// pièce après la sculpture (voir plus bas, après les griffes) : la grille ne porte ici que la cuisse.
const HIND_C = 6 // rang de la hanche ; le canon est au rang suivant
const HIND_X = 23 // le canon occupe HIND_X et HIND_X + 1
const HIND: [number, number, number, number, number][] = [
  // La cuisse, épaisse et touffue comme celle de l'autre patte : un dôme de poil qui sort du flanc autour de
  // la racine du canon. Six tenons de large contre le flanc, quatre rangs de haut, et un tenon de retrait à
  // chaque pas vers le bord, pour que des pentes l'arrondissent de tous les côtés.
  [0, HIND_X, HIND_X + 1, -7, -3], [0, 22, 22, -6, -3], [0, 25, 25, -6, -3], // le dessous, qui porte le canon
  [1, 22, 22, -6, -3], [1, 25, 25, -6, -4], [1, 21, 21, -5, -4], [1, 26, 26, -5, -5],
  [2, 22, 22, -6, -3], [2, 25, 25, -6, -4], [2, 21, 21, -5, -4], [2, 26, 26, -5, -5], // pleins jusqu'au flanc : rien ne pend au rang du dessus
  [3, HIND_X, HIND_X + 1, -3, -3], [3, 22, 22, -5, -3], [3, 25, 25, -5, -3], // le dessus ; au milieu, une pente posée à la main retombe sur la jambe
  [1, HIND_X, HIND_X + 1, -4, -4], [2, HIND_X, HIND_X + 1, -4, -4], // le raccord du canon au flanc
] // [rang, x min, x max, y de face, y du fond]
for (const [k, xa, xb, ya, yb] of HIND)
  for (let x = xa; x <= xb; x++) for (let y = ya; y <= yb; y++) {
    put('hind', x, y, HIND_C + k)
    if (k <= 2 && (x === HIND_X || x === HIND_X + 1)) flat.add(`${x},${y},${HIND_C + k}`) // sous le canon : des tenons, pas de pente
  }

// Croupe et cuisse de la patte dressée : un ovale touffu qui monte de la croupe et s'effile jusqu'au genou,
// sans marche de plus d'un tenon par rang ; bombé vers le spectateur au milieu (un tenon de moins à deux
// tenons du bord, deux de moins au bord), penché d'un tenon vers la tête en montant, plein jusqu'au mur (il porte l'accroche). [rang, x min, x max, y de face au milieu]
const THIGH: [number, number, number, number][] = [[9, 23, 30, -4], [10, 23, 30, -4], [11, 23, 29, -4], [12, 24, 28, -3]]
for (let c = 9; c < COURSES; c++)
  for (let y = Y0; y <= YB; y++) for (let x = 23; x <= X1; x++) if (get(x, y, c) === 'trunk') put(null, x, y, c)
for (const [c, xa, xb, yf] of THIGH)
  for (let x = xa; x <= xb; x++) {
    const e = Math.min(x - xa, xb - x) // distance au bord
    const y0 = yf + Math.max(0, 2 - e)
    for (let y = y0; y <= YB; y++) {
      put('hindFar', x, y, c)
      if (y === YB) flat.add(`${x},${y},${c}`) // contre le mur, des briques pleines : pas de pente qui creuse une encoche
    }
  }
// La jambe, fine, est posée à la main sur le genou (voir plus bas) : le genou garde ses tenons.
const KNEE_X = 26, LEG_Y = -2
const cut = THIGH[THIGH.length - 1][0] + 1 // premier rang au-dessus du genou
for (const x of [KNEE_X, KNEE_X + 1]) for (const y of [LEG_Y, LEG_Y + 1]) flat.add(`${x},${y},${cut - 1}`)

// Queue d'Eurasier, posée à la main : elle sort de la croupe, à droite, et se recourbe sous le dos, vers la
// tête. La racine est étroite ; le panache est un gros éventail touffu, bien plus gros qu'une patte, rond et
// large à droite, qui s'effile en une pointe claire recourbée vers la quille. Il avance d'un à deux tenons
// de plus que le flanc. Deux tons francs : le dessus (côté racine) est fauve, dans le prolongement de la
// croupe ; le dessous et la pointe sont crème.
// [rang, x min, x max, région]
const PLUME_ROWS: [number, number, number, Region][] = [
  [8, 29, 31, 'tail'], [7, 28, 31, 'tail'], // la racine
  [6, 28, 31, 'plume'], [5, 26, 32, 'plume'], [4, 25, 32, 'plume'], [3, 24, 31, 'plume'], // l'éventail
  // La pointe : elle descend jusqu'au rang 0, au niveau de la quille, car chaque rang doit reposer sur le précédent.
  [2, 23, 30, 'plume'], [1, 22, 27, 'plume'], [0, 22, 23, 'plume'],
]
const PLUME_FAWN: [number, number, number][] = [[6, 28, 31]] // le dessus fauve : [rang, x min, x max]
const inPlume = (x: number, c: number) => PLUME_ROWS.some(([cc, xa, xb]) => cc === c && x >= xa && x <= xb)
for (const [c, xa, xb, r] of PLUME_ROWS)
  for (let x = xa; x <= xb; x++) {
    // Bombé : le milieu de la boule avance d'un tenon de plus que son bord, pour que des pentes et des
    // pentes inversées arrondissent le tour.
    const edge = !inPlume(x - 1, c) || !inPlume(x + 1, c) || !inPlume(x, c - 1) || !inPlume(x, c + 1)
    const yf = r === 'tail' ? -4 : c >= 6 || edge ? -5 : -6
    for (let y = Y0; y <= YB; y++) put(y >= yf ? r : null, x, y, c)
  }
// Un creux d'ombre autour du panache : le flanc qui le borde ne dépasse pas la rangée -4.
for (let c = 0; c <= 9; c++)
  for (let x = 20; x <= X1; x++)
    if (!inPlume(x, c) && (inPlume(x - 1, c) || inPlume(x + 1, c) || inPlume(x, c - 1) || inPlume(x, c + 1)))
      for (let y = Y0; y < -4; y++) if (get(x, y, c) === 'trunk') put(null, x, y, c)

// Pas de créneaux sur le corps : une cellule seule sur son rang (ni voisine à gauche ni à droite) et
// sans rien dessus ferait une dent d'un tenon sur la ligne du ventre ou du dos.
for (let pass = 0; pass < 2; pass++)
  for (let c = COURSES - 1; c >= 1; c--)
    for (let y = Y0; y <= YB; y++)
      for (let x = X0; x <= X1; x++) {
        const r = get(x, y, c)
        if ((r === 'trunk' || r === 'ruff' || r === 'tail' || r === 'plume') && !get(x - 1, y, c) && !get(x + 1, y, c) && !get(x, y, c + 1)) put(null, x, y, c)
      }

// Ventre entre les pattes avant et la cuisse : la sculpture y alternait pentes et briques, ce qui faisait des dents
// et deux trous. Le dessus de cette poche est plein et plat ; son bord de face est un seul pan en pente, posé à
// la main plus bas (BELLY).
const BELLY = { c: 6, x0: 17, x1: 21, y: -3 }
flat.add(`${BELLY.x0 - 1},${BELLY.y + 1},${BELLY.c}`) // la cellule voisine, contre l'épaule : pleine elle aussi
for (let x = BELLY.x0; x <= BELLY.x1; x++) {
  for (const y of [BELLY.y, BELLY.y + 1]) put(null, x, y, BELLY.c)
  for (let y = BELLY.y + 2; y <= YB; y++) if (!get(x, y, BELLY.c + 1)) { put('trunk', x, y, BELLY.c); flat.add(`${x},${y},${BELLY.c}`) }
}

// Contour bas-gauche du dos : pour qu'une pente inversée puisse porter chaque marche, le rang du dessous
// ne doit être en retrait que d'un tenon. Là où il l'est de deux, on le prolonge d'une cellule : la
// silhouette de face ne change pas, la coque devient seulement un peu plus pleine vers le spectateur.
for (let c = COURSES - 1; c >= 1; c--)
  for (let y = Y0; y <= YB; y++) {
    let x = X0
    while (x <= 11 && !get(x, y, c)) x++
    if (x > 11 || get(x, y, c) !== 'trunk' || polar(x, center(x, y, c)[2]).deg > 250) continue
    if (!get(x, y, c - 1) && !get(x + 1, y, c - 1) && get(x + 2, y, c - 1) === 'trunk' && get(x + 1, y, c)) put('trunk', x + 1, y, c - 1)
  }

// La quille : au point le plus bas du dos, six tenons sur deux, exactement l'emprise de l'aileron.
for (let x = 14; x <= 19; x++) for (const y of [YM - 1, YM]) if (!get(x, y, 0) && get(x, y, 1)) put('trunk', x, y, 0)

// Museau, posé à la main : mâchoire du haut sur deux rangs (le chanfrein descend en pente vers la
// truffe), mâchoire du bas un rang dessous, plus courte de deux tenons. Trois tenons de large, pris
// dans la tête jusqu'au plan médian.
const HEAD_C = courseAt(HEAD[2]) // rang du centre de la tête
const EYE_C = HEAD_C
const NOSE_C = HEAD_C - 3 // rang de la truffe, le bas de la mâchoire du haut
const NOSE_Y = -8 // bout de la truffe, trois tenons en avant de la face
for (const x of [HEAD[0] - 1, HEAD[0], HEAD[0] + 1]) {
  for (let y = NOSE_Y; y <= -3; y++) grid[idx(x, y, NOSE_C)] = 'muzzle'
  // Le chanfrein remonte en deux pentes, d'un tenon par rang, jusqu'entre les yeux.
  for (let y = NOSE_Y + 1; y <= -3; y++) grid[idx(x, y, NOSE_C + 1)] = 'muzzle'
  for (let y = NOSE_Y + 2; y <= -3; y++) grid[idx(x, y, NOSE_C + 2)] = 'muzzle'
  // La mâchoire du bas, gueule fermée : un rang sous celle du haut, plus courte d'un tenon.
  for (let y = NOSE_Y + 1; y <= -3; y++) grid[idx(x, y, NOSE_C - 1)] = 'muzzle'
}
// Touffe du menton : elle porte le bout brun de la mâchoire du bas.
for (const x of [HEAD[0] - 1, HEAD[0], HEAD[0] + 1]) for (const y of [NOSE_Y + 2, NOSE_Y + 3, NOSE_Y + 4]) grid[idx(x, y, NOSE_C - 2)] ??= 'ruff'
// Le stop : entre les yeux, le front avance d'un tenon et prolonge la pente du chanfrein.
if (NOSE_Y + 3 < -5) for (const x of [HEAD[0] - 1, HEAD[0], HEAD[0] + 1]) put('head', x, NOSE_Y + 3, EYE_C)
// Babines : un tenon en avant de la face de chaque côté de la truffe, le museau s'évase vers sa base.
for (const x of [HEAD[0] - 2, HEAD[0] + 2]) put('head', x, -6, NOSE_C)
// La face est plane autour du museau et des yeux : rien n'y est en porte-à-faux.
const FACE_Y = -5
for (let c = NOSE_C - 1; c <= EYE_C + 1; c++)
  for (let x = HEAD[0] - 2; x <= HEAD[0] + 2; x++)
    for (let y = FACE_Y; y <= -3; y++) grid[idx(x, y, c)] ??= 'head'

// Sommet du crâne : une houppe de trois tenons entre les oreilles ; les oreilles, larges de trois
// tenons, sortent des épaules du crâne, un rang plus bas, et dépassent la houppe d'un rang.
const CROWN_C = HEAD_C + 3
const EAR_Y = -4 // rangée de face des oreilles : à fleur du haut du crâne, un tenon derrière le front
for (let y = Y0; y <= YB; y++)
  for (let x = X0; x <= X1; x++) {
    for (let c = CROWN_C; c < COURSES; c++) if (get(x, y, c) === 'head') put(null, x, y, c)
    if (Math.abs(x - HEAD[0]) <= 1 && y >= -3 && y <= 0) put('head', x, y, CROWN_C)
    if (y <= -5 && get(x, y, CROWN_C - 1) === 'head') put(null, x, y, CROWN_C - 1)
  }
const EAR_DX = [4, 3, 2] // du bord extérieur vers l'intérieur
// Épaule du crâne : un tenon de plus de chaque côté, un rang sous l'oreille (une pente y tombe vers la joue).
for (const side of [-1, 1]) for (const y of [-3, -2, -1]) for (const c of [CROWN_C - 2]) put('head', HEAD[0] + side * 5, y, c)
// Houppe : des briques pleines, pas de pente (une pente n'y tomberait que d'un côté).
for (const d of [-1, 0, 1]) for (let y = -3; y <= 0; y++) flat.add(`${HEAD[0] + d},${y},${CROWN_C}`)
for (const side of [-1, 1]) for (const d of EAR_DX) for (const y of [EAR_Y, EAR_Y + 1])
  for (let c = CROWN_C - 1; c >= 0 && !get(HEAD[0] + side * d, y, c); c--) put('head', HEAD[0] + side * d, y, c)

/** Visible : un des 26 voisins est vide. Le mur (y > YB) compte comme plein. */
const isSurface = (x: number, y: number, c: number) => {
  for (let dc = -1; dc <= 1; dc++)
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) if (y + dy <= YB && !get(x + dx, y + dy, c + dc)) return true
  return false
}
/** Cachée : ni en surface ni voisine d'une cellule de surface (peau de deux tenons). */
const isHidden = (x: number, y: number, c: number) => {
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) if (y + dy <= YB && isSurface(x + dx, y + dy, c)) return false
  return true
}

// ---------------------------------------------------------------- couleurs
// EURASIER_ROBE=<couleur> essaie une autre robe (l'orange foncé est peu courant, donc cher à l'achat).
const COAT = (typeof process !== 'undefined' ? process.env.EURASIER_ROBE : undefined) ?? 'dark_orange' // robe fauve-roux
const LIGHT = 'medium_nougat' // ventre, plastron, culottes, bas des pattes, trait du flanc
const CREAM = 'tan' // panache
const MASK = 'dark_brown' // masque autour du museau, pointe des oreilles
const HIDDEN = 'tan' // briques intérieures : couleur courante

/**
 * Ventre : la face du corps tournée vers le creux du croissant, des pattes avant à l'aine. La valeur
 * va de 0 sur l'échine à 1 sur la ligne du ventre. Elle ne dépend pas de la profondeur : sur un même
 * rang, la cellule du bord et sa voisine ont la même couleur, et une pente peut les couvrir toutes deux.
 */
const bellyDepth = (x: number, u: number) => {
  const { r, deg } = polar(x, u)
  return deg < 222 ? -1 : (ARC_R - r) / section(deg)[0]
}
/**
 * Trait plus clair du flanc (la marque « de harnais » des spitz), en arrière des pattes avant : large
 * de trois tenons sous le ventre, il s'effile en biais vers le dos et s'arrête avant la quille.
 */
const STRIPE_DEG = 251, STRIPE_W = 1.0, STRIPE_OUT = 3.0
const stripe = (x: number, u: number) => {
  const { r, deg } = polar(x, u)
  return Math.abs(r * Math.sin(((deg - STRIPE_DEG) * Math.PI) / 180)) < STRIPE_W && Math.abs(deg - STRIPE_DEG) < 30 && r < ARC_R + STRIPE_OUT
}

function coat(r: Region, [x, y, u]: P): string {
  switch (r) {
    case 'muzzle': return 'black'
    case 'head': case 'ruff': {
      // Un croissant plus clair épouse le masque : sous les yeux, le long des babines, puis sous le menton.
      const dx = Math.abs(x - HEAD[0]), c = courseAt(u)
      if ((c === NOSE_C || c === NOSE_C + 1) && dx === 3) return LIGHT
      if ((c === EYE_C - 1 || c === NOSE_C - 1) && dx === 2) return LIGHT
      return COAT
    }
    case 'trunk': {
      const bd = bellyDepth(x, u)
      const { deg } = polar(x, u)
      // L'aine, entre les deux cuisses, reste fauve : la croupe et les cuisses font un seul volume.
      if (deg >= 302 && courseAt(u) >= 8) return COAT
      // Ventre : orange au poitrail, fauve au milieu, sable clair vers l'aine, en bandes continues.
      if (bd > 0.5 && deg > 244) return CREAM
      if (bd > 0.22 && deg > 236) return LIGHT
      if (stripe(x, u)) return LIGHT
      return COAT
    }
    case 'tail': return COAT
    // Panache : deux tons francs, le dessus fauve (côté racine), le dessous et la pointe crème.
    case 'plume': return PLUME_FAWN.some(([c, xa, xb]) => c === courseAt(u) && x >= xa && x <= xb) ? COAT : CREAM
    // Sous l'épaule, le pied de la patte fait partie du flanc : il en prend les couleurs (ventre, trait).
    case 'front': return courseAt(u) < 9 ? coat('trunk', [x, y, u]) : COAT
    case 'frontFar': return COAT
    case 'hind': return COAT
    case 'hindFar': return COAT
    case 'paw': case 'pawFar': case 'pawHind': case 'pawHindFar': return LIGHT // les doigts, à peine plus clairs que le pelage
  }
}

const colors = new Map<string, string>() // "x,y,c" -> couleur
for (let c = 0; c < COURSES; c++)
  for (let y = Y0; y <= YB; y++)
    for (let x = X0; x <= X1; x++) {
      const r = get(x, y, c)
      // Le museau et la patte levée gardent leur couleur à cœur : de longues briques les prennent dans la masse.
      if (r) colors.set(`${x},${y},${c}`, r !== 'muzzle' && r !== 'hind' && r !== 'pawHind' && isHidden(x, y, c) ? HIDDEN : coat(r, center(x, y, c)))
    }

// Pas de cellule isolée d'une autre couleur sur le corps : une cellule visible du tronc ou du panache
// dont aucune voisine visible (même rang ou rang voisin) n'a sa couleur prend la couleur majoritaire.
for (let pass = 0; pass < 2; pass++)
  for (let c = 0; c < COURSES; c++)
    for (let y = Y0; y <= YB; y++)
      for (let x = X0; x <= X1; x++) {
        const r = get(x, y, c)
        if (r !== 'trunk' && r !== 'plume' && r !== 'tail') continue
        const key = `${x},${y},${c}`, k = colors.get(key)
        if (!k || k === HIDDEN && isHidden(x, y, c)) continue
        const count = new Map<string, number>()
        let same = false
        for (const [dx, dy, dc] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
          const rn = get(x + dx, y + dy, c + dc)
          if (rn !== 'trunk' && rn !== 'plume' && rn !== 'tail') continue
          if (isHidden(x + dx, y + dy, c + dc)) continue
          const kn = colors.get(`${x + dx},${y + dy},${c + dc}`)
          if (!kn) continue
          if (kn === k) { same = true; break }
          count.set(kn, (count.get(kn) ?? 0) + 1)
        }
        if (!same && count.size) colors.set(key, [...count].sort((a, b) => b[1] - a[1])[0][0])
      }

// Pas de brique seule de sa couleur sous la quille : elle ne tiendrait que par un tenon.
for (let y = Y0; y <= YB; y++)
  for (let x = X0; x <= X1; x++) {
    const k = colors.get(`${x},${y},0`)
    if (k && ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => colors.get(`${x + dx},${y + dy},0`) === k)) { colors.delete(`${x},${y},0`); put(null, x, y, 0) }
  }

/** Cellule la plus proche du spectateur dans une colonne, à un rang donné. */
const front = (x: number, c: number) => {
  for (let y = Y0; y <= YB; y++) if (get(x, y, c)) return y
  return null
}

// Ombre entre les deux pattes avant : la patte du fond porte un trait brun d'un tenon le long de celle du premier plan.
for (const [c, , xb] of LEGS[0].rows) {
  const x = xb + 1, y = front(x, c)
  void x; void y // trait d'ombre supprimé : sur une patte en biais il ne peut pas être continu
}
// Masque : les babines brunes de chaque côté du museau noir et le chanfrein, sans toucher les yeux.
const maskCells: [number, number][] = [
  [HEAD[0] - 2, NOSE_C], [HEAD[0] + 2, NOSE_C], [HEAD[0] - 2, NOSE_C + 1], [HEAD[0] + 2, NOSE_C + 1],
]
// Le museau est brun sur ce qui dépasse de la face ; restent noirs la truffe, les lèvres du bas et le
// cœur du museau, pris dans la tête par de longues briques (le brun n'existe qu'en petites pièces).
const MUZZLE_IN = -5 // en arrière de ce plan, le museau est noyé dans la tête
for (const x of [HEAD[0] - 1, HEAD[0] + 1]) for (let y = NOSE_Y; y < MUZZLE_IN; y++) colors.set(`${x},${y},${NOSE_C}`, MASK)
for (const x of [HEAD[0] - 1, HEAD[0], HEAD[0] + 1]) {
  for (let y = NOSE_Y + 1; y < MUZZLE_IN; y++) colors.set(`${x},${y},${NOSE_C + 1}`, MASK)
  for (let y = NOSE_Y + 2; y <= MUZZLE_IN; y++) colors.set(`${x},${y},${NOSE_C + 2}`, MASK)
}
for (const x of [HEAD[0] - 1, HEAD[0], HEAD[0] + 1]) for (const y of [NOSE_Y + 1, NOSE_Y + 2]) colors.set(`${x},${y},${NOSE_C - 1}`, MASK)
for (const [x, c] of maskCells) {
  const y = front(x, c)
  if (y !== null) for (const yy of [y, y + 1]) if (get(x, yy, c) === 'head' || get(x, yy, c) === 'ruff') colors.set(`${x},${yy},${c}`, MASK)
}

// Le masque remonte entre les yeux puis en liste sur le front ; une tache crème sous chaque œil.
const paint = (x: number, c: number, k: string) => {
  const y = front(x, c)
  if (y !== null) for (const yy of [y, y + 1]) if (get(x, yy, c) === 'head') colors.set(`${x},${yy},${c}`, k)
}
paint(HEAD[0], EYE_C, MASK)
// Intérieur sombre des oreilles, dès leur base prise dans le crâne ; le bord extérieur reste fauve.
for (const side of [-1, 1]) for (const d of [EAR_DX[1], EAR_DX[2]]) colors.set(`${HEAD[0] + side * d},${EAR_Y},${CROWN_C - 1}`, MASK)
const arcade = new Set<string>()
for (const s of [-1, 1]) for (const [d, c] of [[3, NOSE_C], [3, NOSE_C + 1], [3, NOSE_C + 2], [2, NOSE_C + 2], [2, NOSE_C - 1]]) {
  const x = HEAD[0] + s * d, y = front(x, c)
  if (y === null) continue
  for (const yy of [y, y + 1]) if (get(x, yy, c) === 'head' || get(x, yy, c) === 'ruff') { colors.set(`${x},${yy},${c}`, LIGHT); arcade.add(`${x},${yy},${c}`) }
}
// Losange du front, à fleur : un motif de couleur sur la surface, en escalier symétrique. Trois tenons
// sur tout le rang au-dessus des yeux, un tenon sur le rang du dessus (la pointe, qui suit le recul du
// crâne), un tenon entre les yeux.
// Un ton plus clair que le masque du museau : le losange est du poil brun, pas le noir du museau.
const DIAMOND = 'reddish_brown'
for (const d of [-1, 0, 1]) paint(HEAD[0] + d, EYE_C + 1, DIAMOND)
paint(HEAD[0], EYE_C + 2, DIAMOND)

// Yeux mi-clos : deux plates noires sous une paupière fauve, à fleur de la tête.
const plateColors = new Map<string, string>() // "x,y,z" -> couleur, prioritaire
const eyeCourse = EYE_C
const eyes = [HEAD[0] - 2, HEAD[0] + 2].map((x) => ({ x, y: front(x, eyeCourse) }))
for (const e of eyes) if (e.y !== null) for (const k of [0, 1]) plateColors.set(`${e.x},${e.y},${eyeCourse * 3 + k}`, 'black')

// Pointes latérales du losange : une seule plate sombre de plus de chaque côté, au milieu du rang large
// (largeurs 1, 3, 5, 3, 1 : un losange en escalier). À false, il reste une croix de largeurs 1, 3, 1.
const DIAMOND_SIDE_POINTS = true
if (DIAMOND_SIDE_POINTS) for (const s of [-2, 2]) { const y = front(HEAD[0] + s, EYE_C + 1); if (y !== null) plateColors.set(`${HEAD[0] + s},${y},${(EYE_C + 1) * 3 + 1}`, DIAMOND) }
// Houppe du crâne : une plate de plus dans l'axe, entre les oreilles, deux plates sous leurs pointes.
for (let y = EAR_Y + 1; y <= 0; y++) plateColors.set(`${HEAD[0]},${y},${(CROWN_C + 1) * 3}`, COAT)

for (const x of [HEAD[0] - 1, HEAD[0] + 1]) for (const y of [NOSE_Y, NOSE_Y + 1]) plateColors.set(`${x},${y},${NOSE_C * 3}`, 'light_gray') // liseré de la lèvre
// Langue bleu-violacé : une plate fine pincée entre les deux mâchoires, qui dépasse d'un tenon devant
// la truffe. Rien de plus épais : la mâchoire du bas reste entière dessous.
for (let y = NOSE_Y - 1; y <= NOSE_Y + 2; y++) plateColors.set(`${HEAD[0]},${y},${NOSE_C * 3}`, 'medium_lavender')

// Suspension : deux briques à trou noyées dans le dos de la sculpture, derrière
// la tête et derrière la cuisse. Le trou est parallèle au mur ; une encoche d'un
// tenon de chaque côté laisse passer la cordelette. Les briques posées
// par-dessus sont poussées vers le haut par la cordelette : la charge passe en
// compression dans toute la masse au lieu de tirer sur deux tenons.
const HOOK = 'reddish_brown' // couleur à part : la brique à trou ne doit fusionner avec aucune voisine
const hooks = [{ x: HEAD[0], c: courseAt(HEAD[2] - 1.7) }, { x: Math.round(25 * S), c: courseAt(12.0) }]
for (const h of hooks) {
  for (const y of [YB - 1, YB]) {
    if (!get(h.x, y, h.c) || !get(h.x, y, h.c + 1) || !get(h.x, y, h.c - 1)) throw new Error(`accroche hors de la masse en ${h.x},${y},${h.c}`)
    colors.set(`${h.x},${y},${h.c}`, HOOK)
    for (const dx of [-1, 1]) colors.delete(`${h.x + dx},${y},${h.c}`)
    // Le rang du dessus, d'une seule couleur à part : une brique 2×4 coiffe l'accroche et répartit
    // l'effort de la cordelette sur huit tenons.
    for (let x = h.x - 1; x <= h.x + 2; x++) {
      if (!get(x, y, h.c + 1) || !get(x, y, h.c + 2)) throw new Error(`renfort d'accroche à découvert en ${x},${y},${h.c + 1}`)
      colors.set(`${x},${y},${h.c + 1}`, HOOK)
    }
  }
}

// Oreilles : deux cellules au sommet de la tête, de chaque côté.
const top = (x: number, y: number) => {
  for (let c = COURSES - 1; c >= 0; c--) if (get(x, y, c)) return (c + 1) * 3
  return 0
}
const ears = [-1, 1].map((side) => ({ side, xs: EAR_DX.map((d) => HEAD[0] + side * d), y: EAR_Y, z: CROWN_C * 3 }))
const underEar = (x: number, y: number, z: number) => ears.some((e) => (y === e.y || y === e.y + 1) && e.xs.includes(x) && z === e.z - 3)

// Griffes : une plate 1×2 à trois dents sous le bout des deux pattes avant, les dents dans l'axe de
// la patte (vers la droite). Les pattes arrière restent nues.
const CLAW = 'black'
for (const k of claws) {
  const [x, y, z] = k.at
  const c = (z + 1) / 3 // rang du bout de patte, qui porte la griffe par-dessous
  for (const yy of [y, y + 1]) {
    if (!colors.has(`${x},${yy},${c}`) || colors.has(`${x},${yy},${c - 1}`)) throw new Error(`griffe mal posée en ${x},${yy},${z}`)
    if (colors.has(`${x + 1},${yy},${c - 1}`)) throw new Error(`griffe gênée en ${x + 1},${yy},${z}`)
  }
}

// Petite croix sous la queue (gag de dessin animé) : un motif brun, à fleur, sur le flanc droit du modèle (le
// derrière de la chienne), sur la racine de la queue, contre le panache. 'A' : un « + » (barre de 3 tenons sur
// 1 plate, 1 plate dessus et dessous) ; 'B' : un « × » en pixels d'1 tenon × 1 plate ; 'C' : un « × » en
// pixels d'1 tenon × 2 plates ; null : pas de croix.
const BUTT_CROSS = 'C' as 'A' | 'B' | 'C' | null
const BUTT = { x: 31, y: -1, z: 21 } // face droite, sur la racine de la queue, juste au-dessus du panache ; centre en y, plate du bas du motif
if (BUTT_CROSS) {
  const u = BUTT_CROSS === 'C' ? 2 : 1 // hauteur d'un pixel, en plates
  const pixels: [number, number][] = BUTT_CROSS === 'A' ? [[-1, 1], [0, 1], [1, 1], [0, 0], [0, 2]] : [[-1, 0], [1, 0], [0, 1], [-1, 2], [1, 2]] // [dy, ligne]
  for (const [dy, row] of pixels) for (let k = 0; k < u; k++) plateColors.set(`${BUTT.x},${BUTT.y + dy},${BUTT.z + row * u + k}`, MASK)
  // Le motif tient sur un petit pan vertical : aucune pente sur ces cellules, et la surface doit bien être là.
  for (let dy = -1; dy <= 1; dy++) for (let c = BUTT.z / 3; c < (BUTT.z + 3 * u) / 3; c++) {
    if (!get(BUTT.x, BUTT.y + dy, c) || get(BUTT.x + 1, BUTT.y + dy, c)) throw new Error(`croix hors de la surface en ${BUTT.y + dy},${c}`)
    flat.add(`${BUTT.x},${BUTT.y + dy},${c}`)
  }
}

/** Aileron dorsal « requin » amovible, suspendu sous le dos. Mettre à false pour le croissant seul. */
const AILERON = true

// -------------------------------------------------------------- construction
const b = new Builder({
  name: 'Eurasier croissant de lune',
  description:
    'Sculpture murale : une Eurasier fauve sur le dos, arrondie en croissant de lune, la tête tournée vers vous, une patte arrière levée vers l\'avant. ' +
    'Deux briques à trou cachées au dos (derrière la tête et la cuisse) reçoivent la cordelette : l\'enfiler au moment de poser ces briques. ' +
    'Bonus : un aileron de requin gris, amovible, se clipse sous le dos.',
})

// Les joues dépassent d'un tenon de chaque côté de la tête : leurs pentes tombent sur le côté, jamais vers le spectateur.
const cheek = (x: number, y: number, z: number, dy: number) => dy !== 0 && Math.abs(x - HEAD[0]) >= 5 && get(x, y, Math.floor(z / 3)) === 'head'

// Silhouette d'abord : sur les pattes avant, et sur le bord du corps vu de face (une cellule sans voisine
// d'un côté en x), la pente tombe le long du mur et non vers le spectateur : le contour devient une ligne.
const LEG_R = ['front', 'frontFar']
const BODY_R = ['trunk', 'plume', 'tail']
const outline = (x: number, y: number, z: number, dy: number) => {
  if (dy === 0) return true
  const c = Math.floor(z / 3), r = get(x, y, c) ?? ''
  if (LEG_R.includes(r)) return false
  if (r === 'plume' || r === 'tail') return true // le panache est bombé : ses pentes tombent vers le spectateur jusqu'aux coins
  return !(BODY_R.includes(r) && !get(x - 1, y, c) !== !get(x + 1, y, c))
}

b.sculpt({
  prune: true, // pas de brique pendue sous une autre
  from: [X0, Y0, 0],
  size: [W, D, COURSES * 3],
  voxel: (x, y, z) => plateColors.get(`${x},${y},${z}`) ?? colors.get(`${x},${y},${Math.floor(z / 3)}`) ?? null,
  // Pas de pente vers le mur (le dos reste plan), ni sous les oreilles, ni sur les bouts de pattes, ni autour des yeux.
  // Pas de pente en travers sur le museau : elle ne tomberait que d'un côté et le rendrait dissymétrique.
  smooth: (x, y, z, dx, dy) => !arcade.has(`${x},${y},${Math.floor(z / 3)}`) && outline(x, y, z, dy) && !cheek(x, y, z, dy) && (dy !== 1 || ['hind', 'pawHind'].includes(get(x, y, Math.floor(z / 3)) ?? '')) && (z === 0 || !!get(x, y, Math.floor(z / 3) - 1)) && !(['paw', 'pawFar'].includes(get(x, y, Math.floor(z / 3)) ?? '') && dx !== 1) && !((dx !== 0 || Math.floor(z / 3) <= NOSE_C) && get(x, y, Math.floor(z / 3)) === 'muzzle') && !underEar(x, y, z) && !flat.has(`${x},${y},${Math.floor(z / 3)}`) && !(dy === -1 && Math.floor(z / 3) <= EYE_C + 1 && Math.floor(z / 3) >= NOSE_C - 1 && Math.abs(x - HEAD[0]) === 2 && get(x, y, Math.floor(z / 3)) === 'head' && y < -5) && !(Math.floor(z / 3) >= EYE_C + 1 && get(x, y, Math.floor(z / 3)) === 'head' && dy === -1),
  // Dessous du croissant : des pentes inversées à la place des marches, sauf contre le mur et sur le museau et les bouts de pattes.
  smoothUnder: (x, y, z, dx, dy) => !(Math.abs(x - HEAD[0]) <= 3 && y <= -4 && Math.floor(z / 3) >= NOSE_C - 4 && Math.floor(z / 3) <= NOSE_C - 1 && ['head', 'ruff'].includes(get(x, y, Math.floor(z / 3)) ?? '')) && outline(x, y, z, dy) && dy !== 1 && !!get(x, y, Math.floor(z / 3) + 1) && !cheek(x, y, z, dy) && !['muzzle', 'paw', 'pawFar'].includes(get(x, y, Math.floor(z / 3)) ?? '') && !flat.has(`${x},${y},${Math.floor(z / 3)}`),
})

for (const h of hooks) b.retype([h.x, YB, h.c * 3], 'technic_brick_1x2')

// Oreilles dressées : une brique et une pente à pointe sombre, bord extérieur vertical.
// Oreilles en triangle : bord extérieur vertical, bord intérieur en deux pentes ; l'intérieur du
// pavillon (rangée de face) est sombre, le dos et le bord extérieur sont fauves.
// Petites oreilles en triangle, à moitié prises dans la fourrure : un rang et une plate de haut pour
// trois tenons de large. Devant, une pente sombre qui tombe vers l'extérieur ; derrière, une pente
// fauve qui tombe vers la houppe ; une tuile fauve coiffe le sommet et verrouille les deux.
// v14 : grandes oreilles dressées, trois rangs de haut (base prise dans le crâne, puis deux rangs
// posés ici) : bord extérieur fauve vertical, intérieur sombre en triangle, pointe au milieu.
for (const e of ears) {
  const [xo, xm, xi] = e.xs
  const out = e.side === 1 ? 90 : 270, inn = e.side === 1 ? 270 : 90 // sens de chute des pentes : vers l'extérieur, vers la houppe
  b.place('brick_1x3', COAT, [xo, e.y, e.z], 90) // bord extérieur fauve, de la face au dos de l'oreille (trois tenons d'épaisseur à la base)
  b.place('slope_45_2x1', MASK, [Math.min(xm, xi), e.y, e.z], inn)
  b.place('slope_45_2x1', COAT, [Math.min(xm, xi), e.y + 1, e.z], inn)
  b.place('slope_45_2x1', COAT, [Math.min(xo, xm), e.y, e.z + 3], out) // la pointe, fauve
  b.place('slope_45_2x1', COAT, [Math.min(xo, xm), e.y + 1, e.z + 3], out)
  b.place('tile_1x2', COAT, [xm, e.y, e.z + 6], 90)
}

// Truffe lisse : une tuile noire en travers du bout du museau.
b.place('tile_1x3', 'black', [HEAD[0] - 1, NOSE_Y, (NOSE_C + 1) * 3])
// Rebord du front, au pied de la pointe du losange : une tuile sombre dans l'axe, une fauve de chaque côté.
b.place('tile_1x1', DIAMOND, [HEAD[0], FACE_Y, (EYE_C + 2) * 3])
for (const d of [-1, 1]) b.place('tile_1x1', COAT, [HEAD[0] + d, FACE_Y, (EYE_C + 2) * 3])

// Les griffes s'accrochent sous le bout de la patte, par leurs deux tenons.
for (const k of claws) b.place('plate_1x2_teeth', CLAW, k.at, k.rot)
// Jambe et pied de la patte arrière du premier plan : elle sort du milieu de la cuisse et monte en biais vers
// le spectateur, d'un tenon en avant par rang (environ 50°). Chaque rang est une pente inversée qui porte le
// suivant en porte-à-faux, et une pente, derrière, qui la lie au rang du dessous : le dessous et le dessus de
// la jambe sont lisses. Le pied, plus clair, est dans son axe, les deux doigts tombant vers l'avant.
{
  const X = HIND_X
  let z = (HIND_C + 1) * 3 // sur le dessous de la cuisse
  b.place('brick_2x3', COAT, [X, -7, z], 90) // la racine, noyée dans la cuisse
  z += 3
  b.place('slope_45_2x2_inv', COAT, [X, -8, z], 0)
  b.place('brick_2x2', COAT, [X, -6, z])
  z += 3
  b.place('slope_45_2x2_inv', COAT, [X, -9, z], 0)
  b.place('slope_45_2x2', COAT, [X, -7, z], 180)
  b.place('slope_45_2x2', COAT, [X, -5, z], 0) // le poil de la cuisse retombe vers la jambe
  z += 3
  b.place('slope_45_2x2_inv', COAT, [X, -10, z], 0)
  b.place('slope_45_2x2', COAT, [X, -8, z], 180)
  z += 3
  b.place('plate_2x3', LIGHT, [X, -11, z], 90) // le pied
  for (const dx of [0, 1]) b.place('curved_2x1', LIGHT, [X + dx, -11, z + 1], 0) // les deux doigts
  b.place('plate_1x2', LIGHT, [X, -9, z + 1])
  b.place('tile_1x2', LIGHT, [X, -9, z + 2]) // le dessus du pied
}

// Finition : des tuiles lisses sur les tenons restés nus (le ventre, le crâne, les bouts de pattes).
// Patte dressée : au-dessus du genou, une jambe de 2 × 2 en briques lisses. Elle est cambrée vers la tête : le
// genou déborde d'un tenon vers la croupe, le jarret bombe d'un tenon vers la tête, et le pied clair, plus
// large, déborde vers la croupe, les doigts vers l'extérieur du croissant.
{
  const y = LEG_Y
  let z = cut * 3
  b.place('brick_2x3', COAT, [KNEE_X, y, z]) // le haut de la jambe, sur le genou
  z += 3
  b.place('brick_2x2', COAT, [KNEE_X, y, z]) // la jambe
  for (const dy of [0, 1]) b.place('cheese_1x1', COAT, [KNEE_X + 2, y + dy, z], 90) // l'épaule du genou s'arrondit
  z += 3
  b.place('brick_2x3', COAT, [KNEE_X - 1, y, z]) // le jarret, bombé vers la tête
  z += 3
  b.place('brick_2x2', COAT, [KNEE_X, y, z]) // le canon
  for (const dy of [0, 1]) b.place('cheese_1x1', COAT, [KNEE_X - 1, y + dy, z], 270) // le jarret s'arrondit
  z += 3
  // Le pied, en haricot : deux plates de 2 × 3 coiffées d'une petite pente à chaque bout, bombé au milieu.
  for (const k of [0, 1]) b.place('plate_2x3', LIGHT, [KNEE_X, y, z + k])
  b.place('cheese_1x2', LIGHT, [KNEE_X, y, z + 2], 270) // le talon
  b.place('plate_1x2', LIGHT, [KNEE_X + 1, y, z + 2], 90)
  b.place('tile_1x2', LIGHT, [KNEE_X + 1, y, z + 3], 90)
  b.place('cheese_1x2', LIGHT, [KNEE_X + 2, y, z + 2], 90) // le bout des doigts
}
// Bord du ventre entre les pattes : un pan en pente continu, coiffé de tuiles à fleur du dessus.
b.place('slope_45_2x2', CREAM, [BELLY.x0, BELLY.y, BELLY.c * 3], 0)
b.place('slope_45_2x2', CREAM, [BELLY.x0 + 2, BELLY.y, BELLY.c * 3], 0)
b.place('slope_45_2x1', CREAM, [BELLY.x1, BELLY.y, BELLY.c * 3], 0)
// Le milieu du ventre est un peu plus épais : deux plates de plus sur toute la poche, dont le bord de face
// retombe en petite pente arrondie vers le spectateur.
{
  const z = BELLY.c * 3 + 3, y = BELLY.y + 1, x = BELLY.x0
  b.place('plate_1x3', CREAM, [x - 1, y, z]) // d'un tenon sous l'épaule, pour ne pas laisser de creux
  b.place('plate_2x4', CREAM, [x + 2, y, z], 90)
  b.place('plate_1x4', CREAM, [x + 4, y, z], 90)
  for (const dx of [-1, 1, 3]) b.place('cheese_1x2', CREAM, [x + dx, y, z + 1], 0)
  b.place('plate_2x3', CREAM, [x + 2, y + 1, z + 1])
  b.place('plate_1x3', CREAM, [x + 2, y + 3, z + 1])
}
// Au-dessus de la croix, une seule tuile fauve : posée avant les autres, sinon chaque tuile prendrait le brun du motif.
if (BUTT_CROSS && !get(BUTT.x, BUTT.y, (BUTT.z + 6) / 3)) b.place('tile_1x3', COAT, [BUTT.x, BUTT.y - 1, BUTT.z + (BUTT_CROSS === 'C' ? 6 : 3)], 90)
// Tuiles lisses sur les tenons à découvert : abandonnées (une quarantaine de pièces en moins), les tenons restent
// apparents sur les rebords et le dessus de la tête. EURASIER_TUILES=1 les remet.
const TUILES = (typeof process !== 'undefined' ? process.env.EURASIER_TUILES : undefined) === '1'
if (TUILES) b.tileStuds((x, y, z) => !(x === HEAD[0] && y === NOSE_Y - 1 && z === NOSE_C * 3 + 1)) // pas sur le bout de la langue, qui reste fine

// Bonus « requin » : un aileron dorsal gris sous le dos, pointe vers la queue. Il se clipse sous le
// ventre du croissant une fois le reste monté (étape imposée) et s'enlève d'un geste.
if (AILERON) {
  const FIN = 'dark_gray'
  const x0 = 14, y0 = YM - 1, STEP = 999
  const rear = ['brick_2x4', 'brick_2x3', 'brick_2x2', 'brick_1x2', null] as const
  rear.forEach((part, i) => {
    const z = -3 * (i + 1)
    b.place('slope_45_2x2_inv', FIN, [x0 + i, y0, z], 270, STEP) // bord d'attaque, côté tête
    if (part) b.place(part, FIN, [x0 + i + 2, y0, z], part === 'brick_1x2' ? 90 : 0, STEP)
  })
}

// Allègement, sans rien changer de ce qu'on voit une fois la sculpture au mur. Les pièces cachées dont la
// structure peut se passer sont retirées (pas autour des deux accroches, qui portent tout) ; celles qui restent
// à l'intérieur passent en gris, pour s'y repérer pendant le montage ; puis les petites pièces voisines de même
// couleur sont réunies ou redécoupées en plus grandes.
// EURASIER_VARIANTE=plein garde le modèle plein ; =piliers ou =croise refont l'intérieur en motif régulier
// (briques 2×4 empilées à pas fixe, ou nervures et poutres croisées).
const INSIDE = 'light_gray'
const VARIANTE = (typeof process !== 'undefined' ? process.env.EURASIER_VARIANTE : undefined) ?? 'evide'
if (!['plein', 'evide', 'piliers', 'croise'].includes(VARIANTE)) throw new Error(`EURASIER_VARIANTE inconnue : ${VARIANTE} (plein, evide, piliers, croise)`)
if (VARIANTE !== 'plein') {
  b.rework((ps) => {
    const holes = ps.filter((p) => p.part.startsWith('technic'))
    const keep = (p: Placement) => holes.some((h) => Math.abs(p.x - h.x) <= 3 && Math.abs(p.y - h.y) <= 2 && p.z >= h.z - 3 && p.z <= h.z + 6)
    if (VARIANTE === 'evide') {
      const light = hollow(ps, { wall: '+y', keep }).placements
      const seen = visible(light, { wall: '+y' })
      const grey = light.map((p, i) => (seen[i] || p.step !== undefined || !/^(brick|plate|tile)_\d+x\d+$/.test(p.part) ? p : { ...p, color: INSIDE }))
      return mergeParts(retile(mergeParts(grey).placements).placements).placements
    }
    const inner = lattice(ps, { wall: '+y', keep, color: INSIDE, pattern: VARIANTE === 'piliers' ? 'piliers' : 'croisé' })
    const id = (p: Placement) => `${p.part}|${p.x},${p.y},${p.z}`
    const ribs = new Set(inner.ribs.map(id))
    const fixed = (p: Placement) => ribs.has(id(p))
    return mergeParts(retile(mergeParts(inner.placements, fixed).placements, fixed).placements, fixed).placements
  })
}

// Quatre références étaient indisponibles chez LEGO Pick a Brick (relevé de l'acheteur, décembre 2026). Elles sont
// remplacées par des pièces de même aspect (EURASIER_STOCK=catalogue garde les pièces d'origine) : les briques 1×2 brun foncé du masque et
// la 1×2 brun-rouge du front par trois plates 1×2 de la même couleur empilées, la plate 1×4 de la langue par
// la même en rose foncé (la teinte courante la plus proche ; deux plates 1×2 lavande laisseraient le bout de la
// langue tenu par un seul tenon), et les briques 2×6 grises de l'intérieur (cachées) par des beiges.
if ((typeof process !== 'undefined' ? process.env.EURASIER_STOCK : undefined) !== 'catalogue') {
  b.rework((ps) => ps.flatMap((p): Placement[] => {
    if (p.part === 'brick_2x6' && p.color === INSIDE) return [{ ...p, color: CREAM }]
    if (p.part === 'brick_1x2' && (p.color === MASK || p.color === 'reddish_brown')) return [0, 1, 2].map((k) => ({ ...p, part: 'plate_1x2', z: p.z + k }))
    if (p.part === 'plate_1x4' && p.color === 'medium_lavender') return [{ ...p, color: 'dark_pink' }]
    return [p]
  }))
}

/** Forme de chaque pièce (dernière colonne de eurasier-lune.pieces.json), par sa position ; 0 : posée à la fin. */
const FORME = new Map<string, number>()
/** Étape de chaque pièce dans sa forme (huitième colonne), quand le calcul l'a fixée. */
const ORDRE = new Map<string, number>()
// Appareillage solide (défaut) : exactement les mêmes pièces, disposées autrement pour que chaque pièce tienne mieux
// pendant le montage. Le découpage ci-dessus empile des colonnes côte à côte ; celui-ci, calculé par
// scripts/solidite (voir reports/Solidité du croissant.md), croise les joints d'un rang à l'autre et déplace le
// remplissage caché là où il lie la coque. EURASIER_MONTAGE=origine garde le premier découpage.
if (VARIANTE === 'evide' && (typeof process !== 'undefined' ? process.env.EURASIER_MONTAGE : undefined) !== 'origine' && (typeof process !== 'undefined' ? process.env.EURASIER_STOCK : undefined) !== 'catalogue' && COAT === 'dark_orange') {
  type Row = [string, string, number, number, number, Placement['rot'], number, number?]
  const rows: Row[] = JSON.parse(fs.readFileSync(process.env.EURASIER_PIECES ?? new URL('./eurasier-lune.pieces.json', import.meta.url), 'utf8'))
  for (const [, , x, y, z, , form, order] of rows) {
    FORME.set(`${x},${y},${z}`, form)
    if (order) ORDRE.set(`${x},${y},${z}`, order)
  }
  const count = (ps: { part: string; color: string }[]) => ps.map((p) => `${p.part}|${p.color}`).sort().join('\n')
  b.rework((ps) => {
    const next = [...rows.map(([part, color, x, y, z, rot]) => ({ part, color, x, y, z, rot })), ...ps.filter((p) => p.step !== undefined)]
    if (count(next) !== count(ps)) throw new Error("l'appareillage solide n'utilise pas exactement les mêmes pièces : recalculer eurasier-lune.pieces.json")
    return next
  })
}

// Parties de la notice : d'abord tout le corps (tronc, panache, cuisses, collerette, tête), rang par rang, pour que
// chaque rang verrouille le précédent sur toute la longueur ; puis chaque patte d'une traite, en dernier : elles
// dépassent, et on les heurterait en montant la tête. L'aileron, à étape imposée, vient de toute façon à la fin.
const PARTIE: Record<Region, number> = {
  trunk: 1, tail: 1, plume: 1, ruff: 1, head: 1, muzzle: 1, hind: 1, hindFar: 1, pawHind: 1, pawHindFar: 1,
  front: 2, paw: 2,
  frontFar: 3, pawFar: 3,
}
const JAMBE_LEVEE = 4, JAMBE_DRESSEE = 5
b.chapters((p) => {
  if (p.step !== undefined) return undefined
  if (p.x >= HIND_X && p.x <= HIND_X + 1 && p.y <= -7 && p.z >= (HIND_C + 2) * 3) return JAMBE_LEVEE
  if (p.x >= KNEE_X - 1 && p.y >= LEG_Y && p.z >= cut * 3) return JAMBE_DRESSEE
  const part = findPart(p.part)!
  const [w, d] = p.rot === 90 || p.rot === 270 ? [part.d, part.w] : [part.w, part.d]
  const votes = new Map<number, number>()
  for (let x = p.x; x < p.x + w; x++) for (let y = p.y; y < p.y + d; y++) {
    const r = get(x, y, Math.floor(p.z / 3))
    if (r) votes.set(PARTIE[r], (votes.get(PARTIE[r]) ?? 0) + 1)
  }
  return votes.size ? [...votes].sort((u, v) => v[1] - u[1] || u[0] - v[0])[0][0] : undefined
})

// Montage par formes : chacune à plat sur la table, puis clipsée d'un bloc. La coque (les sept premiers rangs) s'évase
// vers le haut : montée à l'envers c'est une pyramide, sans aucun porte-à-faux. Toutes les coupes passent entre deux
// rangs de briques : le modèle fini est exactement le même.
if (FORME.size) {
  const form = (id: number, letter: string) => ({ id, name: `Forme ${letter}` })
  b.forms([{ ...form(1, 'A'), flip: true }, { id: 9, name: 'Sur la forme A', onto: true }, form(2, 'B'), form(3, 'C'), form(4, 'D'),
    // Le plus fragile en dernier : rien ne vient plus s'appuyer à côté.
    form(5, 'E'), { ...form(6, 'F'), flip: true }, form(7, 'G'), form(8, 'H')],
    (p) => {
      if (p.z < 0) return undefined
      p.order = ORDRE.get(`${p.x},${p.y},${p.z}`)
      return FORME.get(`${p.x},${p.y},${p.z}`) || 9
    })
}

export default b
