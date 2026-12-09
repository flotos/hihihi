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
import { Builder } from '../src/index.ts'

type P = [number, number, number] // x, y (épaisseur), u (hauteur), en tenons
const PLATES_PER_UNIT = 2.5
const S = 1 // échelle du dessin
const YM = -1 // plan médian de la chienne ; le mur coupe un peu en arrière
const YB = 1 // dernière rangée, contre le mur
const DROP = 1.3 // le dessous du berceau est arasé d'un demi-tenon : une assise plane

// ---------------------------------------------------------------- anatomie
type Region =
  | 'muzzle' | 'head' | 'mane' | 'ruff' | 'trunk' | 'tail' | 'plume'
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
const HEAD: P = [6, -1.8, 22.4] // grande tête : ~30 % plus grosse que l'échelle du corps
shapes.push({ region: 'head', inside: ([x, y, u]) => ((x - HEAD[0]) / 5.2) ** 2 + ((y - HEAD[1]) / 4.9) ** 2 + ((u - HEAD[2]) / 4.3) ** 2 <= 1 })
// Joues : le poil des bajoues élargit la face dès les yeux et la fond dans la collerette. L'ellipsoïde
// est assez haut et assez profond pour s'évaser sur quatre rangs : plus court, il ne dépassait que d'un
// tenon sur deux rangs et faisait deux « boulons » de chaque côté du museau.
shapes.push({ region: 'head', inside: ([x, y, u]) => ((x - HEAD[0]) / 7.2) ** 2 + ((y + 1.6) / 5.2) ** 2 + ((u - (HEAD[2] - 4.0)) / 5.6) ** 2 <= 1 })
// Crinière : un grand coussin de poil, bien plus large que le crâne, où la face est enchâssée. Il
// s'arrête à x = 11 sous l'épaule pour ne pas toucher les pattes avant.
const MANE: [number, number, number, number, number, number] = [6, 19.6, 8.6, 8.0, -0.6, 4.4] // cx, cu, rx, ru, cy, ry
const MANE_TOP = 6.8 // le haut est plus court : le crâne s'arrondit au lieu de faire un toit plat
const MANE_P = 1.5 // superellipse un peu pointue : la largeur change à chaque rang, les flancs s'arrondissent en pentes
const maneD = (x: number, u: number) => { const p = u > MANE[1] || x < MANE[0] ? 2 : MANE_P; return (Math.abs((x - MANE[0]) / MANE[2]) ** p + Math.abs((u - MANE[1]) / (u > MANE[1] ? MANE_TOP : MANE[3])) ** p) ** (1 / p) } // dôme rond au-dessus, pointu dessous
/** Sous l'épaule, la crinière s'arrête un tenon avant les pattes avant ; le côté gauche est taillé en miroir. */
const maneClip = (x: number, u: number) => u < MANE[1] && x > MANE[0] && Math.abs(x - MANE[0]) > 5.0 + (u - 14) * 0.9
shapes.push({ region: 'mane', inside: ([x, y, u]) => !maneClip(x, u) && maneD(x, u) ** 2 + ((y - MANE[4]) / MANE[5]) ** 2 <= 1 })
// Les pattes avant et la patte arrière du premier plan sont posées à la main plus bas.
// L'autre patte arrière, dressée : c'est la corne droite du croissant. La cuisse ici ; le jarret et
// le pied sont posés à la main plus bas.
// (la patte dressée est posée à la main plus bas, sur le cercle du dos)
// Corps : collerette fournie, tronc en berceau, queue repliée et panache couché le long du dos.
ball('ruff', [7.6, 16.0], 5.0, YM, 4.4)
// Panache en goutte : racine étroite sur la croupe, ventre large, pointe effilée vers l'avant.
// Il épouse le cercle du dos : une bande concentrique, de la racine (sous le talon de la patte dressée)
// à la pointe, qui se détache d'un demi-tenon du dos. Le tronc s'amincit dessous pour lui laisser la place.
const PLUME = { tip: 291, root: 343, amp: 2.9, yc: -1.5 }
const plumeAt = (deg: number) => {
  const t = (deg - PLUME.tip) / (PLUME.root - PLUME.tip)
  if (t <= 0 || t >= 1) return null
  const h = PLUME.amp * t ** 0.75 * Math.sqrt(1 - t ** 5) // demi-épaisseur : pointe effilée, racine arrondie
  return { t, h, rc: R_OUT - 0.4 + 0.8 * (1 - t) ** 2 }
}
const inPlume = ([x, y, u]: P) => {
  const { r, deg } = polar(x, u)
  const s = plumeAt(deg)
  return !!s && ((r - s.rc) / s.h) ** 2 + ((y - PLUME.yc) / (0.7 + 1.25 * s.h)) ** 2 <= 1
}
shapes.push({ region: 'tail', inside: (p) => inPlume(p) && plumeAt(polar(p[0], p[2]).deg)!.t > 0.86 })
shapes.push({ region: 'plume', inside: inPlume })
/** L'échine : la ligne médiane du tronc, de l'épaule à la croupe, [x, u, rayon]. Le milieu est le plus épais. */
// [angle, épaisseur vers le creux, épaisseur vers le dehors, rayon en profondeur] : la poitrine est
// profonde et avance vers le spectateur, la taille se creuse vers l'aine.
// Croissant : le dehors reste sur le cercle R_OUT, le creux se resserre vers les deux cornes ; le poitrail
// bombe (230-250°), la taille se creuse (290°), puis la cuisse remonte. Sous le panache, le dos rentre.
const SPINE_T = [[182, 2.6, 3.5, 3.4], [196, 2.8, 3.7, 3.6], [212, 3.6, 3.8, 4.2], [230, 5.0, 3.8, 5.0], [248, 5.3, 3.8, 5.2], [268, 4.6, 3.8, 4.6], [288, 3.4, 3.8, 4.2], [306, 3.3, 3.0, 4.2], [324, 3.6, 2.4, 4.2], [340, 3.2, 2.2, 3.8]]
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
const X0 = -4, X1 = Math.ceil(35 * S), Y0 = -Math.ceil(9 * S) - 1, COURSES = Math.ceil((29 * S * PLATES_PER_UNIT) / 3)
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
  { leg: 'frontFar', paw: 'pawFar', y0: 0, ys: -1, rows: [[10, 15, 19], [11, 16, 20], [12, 17, 20], [13, 18, 21], [14, 19, 22]] },
] as const
for (const { leg, paw, y0, ys, rows } of LEGS) {
  rows.forEach(([c, xa, xb], i) => {
    const tip = i === rows.length - 1
    const ya = i < 2 ? ys : y0, yb = i < 2 ? ys + 2 : y0 + 1
    for (let y = ya; y <= yb; y++)
      for (let x = xa; x <= xb; x++) {
        put(tip && x > xa + 1 ? paw : leg, x, y, c)
        if (tip && x > xa + 1) flat.add(`${x},${y},${c}`)
        if (i === 0) for (let cc = c - 1; cc >= 0 && !get(x, y, cc); cc--) put(leg, x, y, cc)
      }
  })
  const [c, , xb] = rows[rows.length - 1]
  claws.push({ at: [xb, y0, c * 3 - 1], rot: 90 }) // sous le bout des doigts, pointes en avant
}

// Patte arrière du premier plan, posée à la main : la chienne est sur le dos, la patte part de la
// hanche droit vers le spectateur, comme le museau. Elle avance de deux tenons par rang (chaque rang
// recouvre le précédent de deux tenons) : la cuisse, large de quatre, le canon, de trois, puis le pied,
// long de quatre tenons et large de deux.
const HIND_C = 7 // rang de la hanche
const HIND: [number, number, number, number][] = [[0, 20, 26, -6], [1, 21, 26, -8], [2, 22, 25, -10], [3, 23, 25, -10]] // [rang, x min, x max, y de face]

// Patte arrière dressée, posée à la main : la corne droite du croissant. Son bord extérieur suit le
// cercle du dos (R_OUT) : cuisse large qui sort de la croupe, jarret, puis canon et pied qui s'effilent
// en penchant vers la tête, comme la pointe d'un croissant. [rang, x min, x max, y de face, y du fond, région]
const RAISED: [number, number, number, number, number, Region][] = [
  [9, 24, 30, -4, 0, 'hindFar'], [10, 24, 31, -4, 0, 'hindFar'], [11, 25, 31, -4, 0, 'hindFar'], // la cuisse
  [12, 26, 31, -4, 0, 'hindFar'], [13, 27, 31, -3, 0, 'hindFar'], [14, 27, 31, -3, 0, 'hindFar'],
  [15, 28, 30, -2, 0, 'hindFar'], // le jarret
  [16, 28, 30, -2, 0, 'hindFar'], [17, 27, 30, -2, 0, 'hindFar'], [18, 27, 29, -2, 0, 'hindFar'], // le canon
  [19, 26, 28, -2, 0, 'pawHindFar'], [20, 25, 27, -2, 0, 'pawHindFar'], // le pied
]
// La cuisse est bombée : un tenon de plus vers le spectateur au milieu, les bords en retrait.
for (const [c, xa, xb, ya, yb, r] of RAISED)
  for (let x = xa; x <= xb; x++)
    for (let y = ya - (c <= 12 && x > xa + 1 && x < xb ? 1 : 0); y <= (c <= 12 ? YB : yb); y++) put(r, x, y, c)

for (const [k, xa, xb, yf] of HIND)
  for (let x = xa; x <= xb; x++)
    for (let y = yf; y <= -3; y++) {
      const c = HIND_C + k
      if (get(x, y, c) === 'hindFar') continue
      if (k === 1 && (x === xa || x === xb) && y === yf) continue // la cuisse s'arrondit
      put(k === HIND.length - 1 && y <= yf + 1 ? 'pawHind' : 'hind', x, y, c)
    }

// Pas de créneaux sur le corps : une cellule seule sur son rang (ni voisine à gauche ni à droite) et
// sans rien dessus ferait une dent d'un tenon sur la ligne du ventre ou du dos.
for (let pass = 0; pass < 2; pass++)
  for (let c = COURSES - 1; c >= 1; c--)
    for (let y = Y0; y <= YB; y++)
      for (let x = X0; x <= X1; x++) {
        const r = get(x, y, c)
        if ((r === 'trunk' || r === 'ruff' || r === 'mane' || r === 'tail' || r === 'plume') && !get(x - 1, y, c) && !get(x + 1, y, c) && !get(x, y, c + 1)) put(null, x, y, c)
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
const NOSE_Y = -9 // bout de la truffe, trois tenons en avant de la face
for (const x of [HEAD[0] - 1, HEAD[0], HEAD[0] + 1]) {
  for (let y = NOSE_Y; y <= -3; y++) grid[idx(x, y, NOSE_C)] = 'muzzle'
  // Le chanfrein remonte en deux pentes, d'un tenon par rang, jusqu'entre les yeux.
  for (let y = NOSE_Y + 1; y <= -3; y++) grid[idx(x, y, NOSE_C + 1)] = 'muzzle'
  for (let y = NOSE_Y + 2; y <= -3; y++) grid[idx(x, y, NOSE_C + 2)] = 'muzzle'
  // La mâchoire du bas, gueule fermée : un rang sous celle du haut, plus courte d'un tenon.
  for (let y = NOSE_Y + 1; y <= -3; y++) grid[idx(x, y, NOSE_C - 1)] = 'muzzle'
}
// Le stop : entre les yeux, le front avance d'un tenon et prolonge la pente du chanfrein.
if (NOSE_Y + 3 < -6) for (const x of [HEAD[0] - 1, HEAD[0], HEAD[0] + 1]) put('head', x, NOSE_Y + 3, EYE_C)
// Babines : un tenon en avant de la face de chaque côté de la truffe, le museau s'évase vers sa base.
for (const x of [HEAD[0] - 2, HEAD[0] + 2]) put('head', x, -7, NOSE_C)
// La face est plane autour du museau et des yeux : rien n'y est en porte-à-faux.
const FACE_Y = -6
for (let c = NOSE_C - 1; c <= EYE_C + 1; c++)
  for (let x = HEAD[0] - 3; x <= HEAD[0] + 3; x++)
    for (let y = FACE_Y; y <= -3; y++) grid[idx(x, y, c)] ??= 'head'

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
const COAT = 'dark_orange' // robe fauve-roux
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
    case 'head': return COAT
    case 'mane': case 'ruff': {
      // Frange plus claire au bord de la crinière, fauve près de la face.
      // Le sommet du crâne reste fauve : la frange claire est sur les côtés et sous le menton.
      const d = maneD(x, u < MANE[1] ? u : MANE[1] + (u - MANE[1]) * 0.7)
      if (r === 'ruff') return d > 0.88 && x < 9 ? LIGHT : COAT // frange fondue : pas de clair contre le poitrail
      return u < MANE[1] - 2.4 && d > 0.78 && x < 8 ? LIGHT : COAT // clair seulement sur les mèches basses du pourtour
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
    case 'plume': {
      // Panache : orange dessus (contre la croupe), dessous plus clair, pointe sable.
      const { r, deg } = polar(x, u)
      const s = plumeAt(deg)
      if (!s || s.t < 0.18) return CREAM
      return r > s.rc - 0.3 ? LIGHT : COAT
    }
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

// Masque, d'après la photo (repris de h1-masque) : brun foncé sur le chanfrein, il remonte entre les
// yeux en se rétrécissant ; les joues passent du brun-roux (SHADE) au fauve. La lèvre du bas reste sombre.
const SHADE = 'reddish_brown'
const BROW = 'medium_nougat' // paupière claire, une plate
// Le museau est brun sur ce qui dépasse de la face ; restent noirs la truffe, les lèvres du bas et le
// cœur du museau, pris dans la tête par de longues briques (le brun n'existe qu'en petites pièces).
const MUZZLE_IN = -6 // en arrière de ce plan, le museau est noyé dans la tête
for (const x of [HEAD[0] - 1, HEAD[0] + 1]) for (let y = NOSE_Y; y < MUZZLE_IN; y++) colors.set(`${x},${y},${NOSE_C}`, MASK)
for (const x of [HEAD[0] - 1, HEAD[0], HEAD[0] + 1]) {
  for (let y = NOSE_Y + 1; y < MUZZLE_IN; y++) colors.set(`${x},${y},${NOSE_C + 1}`, MASK)
  for (let y = NOSE_Y + 2; y <= MUZZLE_IN; y++) colors.set(`${x},${y},${NOSE_C + 2}`, MASK)
}
/** [dx depuis l'axe, rang, couleur] : la façade (cellule de face et celle derrière) prend la couleur. */
const FACE_MAP: [number, number, string][] = [
  // Triangle du masque : large au museau, il prend le coin interne des yeux puis file en trait sur le front.
  [-1, EYE_C, SHADE], [0, EYE_C, MASK], [1, EYE_C, SHADE],
  [-1, EYE_C + 1, SHADE], [0, EYE_C + 1, MASK], [1, EYE_C + 1, SHADE],
  [0, EYE_C + 2, MASK], [0, EYE_C + 3, SHADE],
  [-2, NOSE_C + 1, MASK], [2, NOSE_C + 1, MASK], [-3, NOSE_C + 1, SHADE], [3, NOSE_C + 1, SHADE],
  [-2, NOSE_C, MASK], [2, NOSE_C, MASK], [-3, NOSE_C, SHADE], [3, NOSE_C, SHADE],
  [-2, NOSE_C - 1, SHADE], [2, NOSE_C - 1, SHADE],
  [-1, NOSE_C - 2, SHADE], [0, NOSE_C - 2, SHADE], [1, NOSE_C - 2, SHADE], [-2, NOSE_C - 2, SHADE], [2, NOSE_C - 2, SHADE],
]
for (const [dx, c, k] of FACE_MAP) {
  const x = HEAD[0] + dx, y = front(x, c)
  if (y !== null) for (const yy of [y, y + 1]) if (['head', 'ruff', 'mane'].includes(get(x, yy, c) ?? '')) colors.set(`${x},${yy},${c}`, k)
}

// Crâne fauve saturé : au-dessus des yeux, tout ce qui n'est pas le trait du masque reste dark_orange.
for (const [key, k] of colors) {
  const [x, y, c] = key.split(',').map(Number)
  if (c >= EYE_C + 2 && Math.abs(x - HEAD[0]) <= 7 && k !== MASK && k !== SHADE && k !== 'reddish_brown' && ['head', 'mane'].includes(get(x, y, c) ?? '')) colors.set(key, COAT)
}

// Yeux mi-clos : deux plates noires sous une paupière fauve, à fleur de la tête.
const plateColors = new Map<string, string>() // "x,y,z" -> couleur, prioritaire
const eyeCourse = EYE_C
const eyes = [HEAD[0] - 2, HEAD[0] + 2].map((x) => ({ x, y: front(x, eyeCourse) }))
// Œil rond : la grande tête permet un rang entier de noir (trois plates) au coin du masque, sous une
// paupière claire d'une plate qui déborde d'un tenon vers la tempe (le coin externe tombe).
for (const e of eyes) if (e.y !== null) {
  const out = e.x + Math.sign(e.x - HEAD[0])
  for (const k of [0, 1, 2]) plateColors.set(`${e.x},${e.y},${eyeCourse * 3 + k}`, 'black')
  plateColors.set(`${e.x},${e.y},${eyeCourse * 3 + 3}`, BROW)
  plateColors.set(`${out},${e.y},${eyeCourse * 3 + 2}`, BROW)
}

// Langue bleu-violacé : une plate fine pincée entre les deux mâchoires, qui dépasse d'un tenon devant
// la truffe. Rien de plus épais : la mâchoire du bas reste entière dessous.
for (let y = NOSE_Y - 1; y <= NOSE_Y + 2; y++) plateColors.set(`${HEAD[0]},${y},${NOSE_C * 3}`, 'medium_lavender')

// Liseré gris de la lèvre, sous la truffe (repris de h7) : une plate 1×2 de chaque côté de la langue.
for (const x of [HEAD[0] - 1, HEAD[0] + 1]) for (const y of [NOSE_Y, NOSE_Y + 1]) plateColors.set(`${x},${y},${NOSE_C * 3}`, 'light_gray')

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
const EAR_W = 4
const ears = [-1, 1].map((side) => {
  // Vrais triangles, plus larges que hauts, à demi noyés : le rang du bas flanque le sommet du crâne.
  const x0 = side === 1 ? HEAD[0] + 3 : HEAD[0] - 6
  const y = Math.round(HEAD[1])
  const z = top(HEAD[0] + 4 * side, y)
  for (let x = x0; x < x0 + EAR_W; x++) for (const yy of [y, y + 1]) {
    for (let c = z / 3; c < COURSES; c++) if (get(x, yy, c)) { put(null, x, yy, c); colors.delete(`${x},${yy},${c}`) }
    for (let c = top(x, yy) / 3; c < z / 3; c++) { put('mane', x, yy, c); colors.set(`${x},${yy},${c}`, COAT) }
  }
  return { side, x: x0, y, z }
})
const underEar = (x: number, y: number, z: number) => ears.some((e) => (y === e.y || y === e.y + 1) && x >= e.x && x < e.x + EAR_W && z === e.z - 3)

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
const cheek = (x: number, y: number, z: number, dy: number) => dy !== 0 && Math.abs(x - HEAD[0]) >= 6 && get(x, y, Math.floor(z / 3)) === 'head'

// Silhouette d'abord : sur les pattes avant, et sur le bord du corps vu de face (une cellule sans voisine
// d'un côté en x), la pente tombe le long du mur et non vers le spectateur : le contour devient une ligne.
const LEG_R = ['front', 'frontFar']
const BODY_R = ['trunk', 'plume', 'tail']
const outline = (x: number, y: number, z: number, dy: number) => {
  if (dy === 0) return true
  const c = Math.floor(z / 3), r = get(x, y, c) ?? ''
  if (LEG_R.includes(r)) return false
  return !(BODY_R.includes(r) && !get(x - 1, y, c) !== !get(x + 1, y, c))
}

b.sculpt({
  prune: true, // pas de brique pendue sous une autre
  from: [X0, Y0, 0],
  size: [W, D, COURSES * 3],
  voxel: (x, y, z) => plateColors.get(`${x},${y},${z}`) ?? colors.get(`${x},${y},${Math.floor(z / 3)}`) ?? null,
  // Pas de pente vers le mur (le dos reste plan), ni sous les oreilles, ni sur les bouts de pattes, ni autour des yeux.
  // Pas de pente en travers sur le museau : elle ne tomberait que d'un côté et le rendrait dissymétrique.
  smooth: (x, y, z, dx, dy) => outline(x, y, z, dy) && !cheek(x, y, z, dy) && (dy !== 1 || ['hind', 'pawHind'].includes(get(x, y, Math.floor(z / 3)) ?? '')) && (z === 0 || !!get(x, y, Math.floor(z / 3) - 1)) && !(['paw', 'pawFar'].includes(get(x, y, Math.floor(z / 3)) ?? '') && dx !== 1) && !((dx !== 0 || Math.floor(z / 3) <= NOSE_C) && get(x, y, Math.floor(z / 3)) === 'muzzle') && !underEar(x, y, z) && !flat.has(`${x},${y},${Math.floor(z / 3)}`) && !(dy === -1 && Math.floor(z / 3) <= EYE_C && Math.floor(z / 3) >= NOSE_C - 1 && Math.abs(x - HEAD[0]) >= 2 && Math.abs(x - HEAD[0]) <= 3 && get(x, y, Math.floor(z / 3)) === 'head' && y < -5),
  // Dessous du croissant : des pentes inversées à la place des marches, sauf contre le mur et sur le museau et les bouts de pattes.
  smoothUnder: (x, y, z, dx, dy) => outline(x, y, z, dy) && dy !== 1 && !(Math.floor(z / 3) === NOSE_C - 2 && Math.abs(x - HEAD[0]) <= 1) && !!get(x, y, Math.floor(z / 3) + 1) && !cheek(x, y, z, dy) && !['muzzle', 'paw', 'pawFar'].includes(get(x, y, Math.floor(z / 3)) ?? '') && !flat.has(`${x},${y},${Math.floor(z / 3)}`),
})

for (const h of hooks) b.retype([h.x, YB, h.c * 3], 'technic_brick_1x2')

// Oreilles : une seule pente, bord extérieur vertical ; l'intérieur sombre devant, le revers fauve derrière.
for (const e of ears) {
  for (const y of [e.y, e.y + 1]) {
    b.place('slope_45_2x1', y === e.y ? MASK : COAT, [e.x, y, e.z], 270)
    b.place('slope_45_2x1', y === e.y ? MASK : COAT, [e.x + 2, y, e.z], 90)
  }
  b.place('slope_45_2x2_double', COAT, [e.x + 1, e.y, e.z + 3], 90)
}

// Truffe lisse : une tuile noire en travers du bout du museau.
b.place('tile_1x3', 'black', [HEAD[0] - 1, NOSE_Y, (NOSE_C + 1) * 3])

// Les griffes s'accrochent sous le bout de la patte, par leurs deux tenons.
for (const k of claws) b.place('plate_1x2_teeth', CLAW, k.at, k.rot)

// Finition : des tuiles lisses sur les tenons restés nus (le ventre, le crâne, les bouts de pattes).
b.tileStuds((x, y, z) => !(x === HEAD[0] && y === NOSE_Y - 1 && z === NOSE_C * 3 + 1)) // pas sur le bout de la langue, qui reste fine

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

export default b
