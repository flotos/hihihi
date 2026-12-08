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
  | 'muzzle' | 'head' | 'ruff' | 'trunk' | 'tail' | 'plume'
  | 'front' | 'paw' | 'frontFar' | 'pawFar' | 'hind' | 'hindFar' | 'pawHindFar'
interface Shape { region: Region; inside: (p: P) => boolean }
const shapes: Shape[] = []

/** Ellipsoïde de révolution : centre [x, u], rayon r dans le plan du mur, centre yc et rayon ry en épaisseur. */
const ball = (region: Region, [cx, cu]: [number, number], r: number, yc = YM, ry = r) =>
  shapes.push({ region, inside: ([x, y, u]) => ((x - cx) ** 2 + (u - cu) ** 2) / r ** 2 + ((y - yc) / ry) ** 2 <= 1 })

/** Membre : chaîne de cônes arrondis le long de points [x, u, rayon] ; `flat` écrase l'épaisseur. */
const limb = (region: Region, pts: [number, number, number][], yc = YM, flat = 1) => {
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, au, ra] = pts[i]
    const [bx, bu, rb] = pts[i + 1]
    const [dx, du] = [bx - ax, bu - au]
    shapes.push({ region, inside: ([x, y, u]) => {
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (u - au) * du) / (dx * dx + du * du || 1)))
      const r = ra + t * (rb - ra)
      return ((x - ax - t * dx) ** 2 + (u - au - t * du) ** 2) / r ** 2 + ((y - yc) / (r * flat)) ** 2 <= 1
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
const ARC_C: [number, number] = [16.2, 16.6]
const ARC_R = 11.3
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
const HEAD: P = [7, -1.8, 22.6]
shapes.push({ region: 'head', inside: ([x, y, u]) => ((x - HEAD[0]) / 4.4) ** 2 + ((y - HEAD[1]) / 4.0) ** 2 + ((u - HEAD[2]) / 3.7) ** 2 <= 1 })
// Pattes avant, levées en biais vers le creux du croissant, le bout de patte à l'horizontale.
// Celle du premier plan (côté spectateur) est plus basse, celle du fond dépasse derrière elle.
limb('front', [[9.6, 12.6, 2.0], [12.2, 15.2, 1.6], [13.2, 16.4, 1.4]], -4)
limb('paw', [[13.6, 16.9, 1.5], [15.4, 16.9, 1.4]], -4)
// Patte arrière du premier plan : levée vers le spectateur, dans le sens du
// museau. Elle sort du mur en montant un peu et découvre le ventre.
reach('hind', [[25.4, -2.4, 11.6, 2.4], [26.0, -5.6, 14.0, 1.75], [26.3, -7.9, 16.4, 1.5]])
// Membres du second plan (côté mur).
limb('frontFar', [[11.0, 11.8, 1.9], [14.6, 15.6, 1.5], [16.2, 18.4, 1.3]], 0.2)
limb('pawFar', [[16.4, 19.3, 1.4], [18.0, 19.3, 1.35]], 0)
// L'autre patte arrière, dressée : c'est la corne droite du croissant. Elle suit l'arc et s'effile.
limb('hindFar', [[25.2, 12.2, 2.5], [26.8, 16.0, 1.9], [26.7, 19.2, 1.45]], -0.6)
limb('pawHindFar', [[26.6, 19.6, 1.4], [25.4, 22.6, 1.15]], -0.6)
// Corps : collerette fournie, tronc en berceau, queue repliée et panache couché le long du dos.
ball('ruff', [6.6, 17.2], 5.0, YM, 4.6)
limb('tail', [[28.6, 11.2, 2.0], [29.3, 8.6, 2.5]], YM, 0.9)
limb('plume', [[29.0, 7.0, 2.9], [26.0, 4.1, 2.4], [22.9, 2.9, 1.5]], YM, 0.95)
/** L'échine : la ligne médiane du tronc, de l'épaule à la croupe, [x, u, rayon]. */
const SPINE: [number, number, number][] = [[192, 4.2], [210, 4.5], [230, 4.5], [250, 4.4], [270, 4.3], [290, 4.3], [310, 4.3], [328, 4.1]]
  .map(([deg, r]) => [...arc(deg), r] as [number, number, number])
limb('trunk', SPINE, YM, 1.05)

const region = (p: P): Region | null => (p[1] > YB + 0.5 ? null : shapes.find((s) => s.inside(p))?.region ?? null)

// ------------------------------------------------------------ voxelisation
const X0 = -1, X1 = Math.ceil(33 * S), Y0 = -Math.ceil(9 * S) - 1, COURSES = Math.ceil((29 * S * PLATES_PER_UNIT) / 3)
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

// Museau, posé à la main : mâchoire du haut sur deux rangs (le chanfrein descend en pente vers la
// truffe), mâchoire du bas un rang dessous, plus courte de deux tenons. Trois tenons de large, pris
// dans la tête jusqu'au plan médian.
const HEAD_C = courseAt(HEAD[2]) // rang du centre de la tête
const EYE_C = HEAD_C
const NOSE_C = HEAD_C - 3 // rang de la truffe, le bas de la mâchoire du haut
const NOSE_Y = -8 // bout de la truffe
for (const x of [HEAD[0] - 1, HEAD[0], HEAD[0] + 1]) {
  for (let y = NOSE_Y; y <= -3; y++) grid[idx(x, y, NOSE_C)] = 'muzzle'
  for (let y = NOSE_Y + 1; y <= -3; y++) grid[idx(x, y, NOSE_C + 1)] = 'muzzle'
  for (let y = NOSE_Y + 2; y <= -3; y++) grid[idx(x, y, NOSE_C - 1)] = 'muzzle'
}
// La face est plane autour du museau et des yeux : rien n'y est en porte-à-faux.
const FACE_Y = -5
for (let c = NOSE_C - 1; c <= EYE_C + 1; c++)
  for (let x = HEAD[0] - 2; x <= HEAD[0] + 2; x++)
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

/** Ventre : le tiers du corps tourné vers le creux du croissant, des pattes avant à l'aine. */
const belly = (x: number, y: number, u: number) => {
  const { r, deg } = polar(x, u)
  const off = ARC_R - r
  return deg >= 222 && off > 0.3 * Math.hypot(off, y - YM)
}
/** Trait plus clair du flanc, en arrière des pattes avant : une bande verticale en travers du tronc. */
const stripe = (x: number) => x >= 11.5 && x <= 13.5

function coat(r: Region, [x, y, u]: P): string {
  switch (r) {
    case 'muzzle': return 'black'
    case 'head': return COAT
    case 'ruff': return COAT
    case 'trunk':
      if (belly(x, y, u)) return x > 18.6 && x < 24 ? CREAM : LIGHT // le bidou, découvert par la patte ouverte
      return stripe(x) ? LIGHT : COAT
    case 'tail': return LIGHT
    case 'plume': return CREAM
    case 'front': case 'frontFar': return COAT
    case 'hind': return u > 15.6 ? LIGHT : COAT // le bout de la patte, plus clair
    case 'hindFar': return COAT
    case 'paw': case 'pawFar': case 'pawHindFar': return LIGHT
  }
}

const colors = new Map<string, string>() // "x,y,c" -> couleur
for (let c = 0; c < COURSES; c++)
  for (let y = Y0; y <= YB; y++)
    for (let x = X0; x <= X1; x++) {
      const r = get(x, y, c)
      // Le museau et la patte levée gardent leur couleur à cœur : de longues briques les prennent dans la masse.
      if (r) colors.set(`${x},${y},${c}`, r !== 'muzzle' && r !== 'hind' && isHidden(x, y, c) ? HIDDEN : coat(r, center(x, y, c)))
    }

/** Cellule la plus proche du spectateur dans une colonne, à un rang donné. */
const front = (x: number, c: number) => {
  for (let y = Y0; y <= YB; y++) if (get(x, y, c)) return y
  return null
}

// Masque : il entoure le museau (babines de chaque côté, chanfrein entre les yeux) sans toucher les yeux.
const maskCells: [number, number][] = [
  [HEAD[0] - 2, NOSE_C], [HEAD[0] + 2, NOSE_C], [HEAD[0] - 2, NOSE_C + 1], [HEAD[0] + 2, NOSE_C + 1],
]
// La mâchoire du bas, brune : la gueule ouverte se lit entre la truffe noire et elle.
for (const x of [HEAD[0] - 1, HEAD[0], HEAD[0] + 1]) for (let y = NOSE_Y + 2; y <= -3; y++) colors.set(`${x},${y},${NOSE_C - 1}`, MASK)
for (const [x, c] of maskCells) {
  const y = front(x, c)
  if (y !== null) for (const yy of [y, y + 1]) if (get(x, yy, c) === 'head' || get(x, yy, c) === 'ruff') colors.set(`${x},${yy},${c}`, MASK)
}

// Yeux : deux briques noires à fleur de la tête, de part et d'autre du chanfrein.
const eyeCourse = EYE_C
const eyes = [HEAD[0] - 2, HEAD[0] + 2].map((x) => ({ x, y: front(x, eyeCourse) }))
for (const e of eyes) if (e.y !== null) colors.set(`${e.x},${e.y},${eyeCourse}`, 'black')

// Langue bleu-violacé : une plate posée sur la mâchoire du bas, sous celle du haut, qui dépasse d'un tenon.
const plateColors = new Map<string, string>() // "x,y,z" -> couleur, prioritaire
for (const y of [NOSE_Y - 1, NOSE_Y, NOSE_Y + 1, NOSE_Y + 2]) plateColors.set(`${HEAD[0]},${y},${NOSE_C * 3}`, 'medium_lavender')

// Suspension : deux briques à trou noyées dans le dos de la sculpture, derrière
// la tête et derrière la cuisse. Le trou est parallèle au mur ; une encoche d'un
// tenon de chaque côté laisse passer la cordelette. Les briques posées
// par-dessus sont poussées vers le haut par la cordelette : la charge passe en
// compression dans toute la masse au lieu de tirer sur deux tenons.
const HOOK = 'reddish_brown' // couleur à part : la brique à trou ne doit fusionner avec aucune voisine
const hooks = [{ x: HEAD[0], c: courseAt(20.9) }, { x: Math.round(23 * S), c: courseAt(12.0) }]
for (const h of hooks) {
  for (const y of [YB - 1, YB]) {
    if (!get(h.x, y, h.c) || !get(h.x, y, h.c + 1) || !get(h.x, y, h.c - 1)) throw new Error(`accroche hors de la masse en ${h.x},${y},${h.c}`)
    colors.set(`${h.x},${y},${h.c}`, HOOK)
    for (const dx of [-1, 1]) colors.delete(`${h.x + dx},${y},${h.c}`)
  }
}

// Oreilles : deux cellules au sommet de la tête, de chaque côté.
const top = (x: number, y: number) => {
  for (let c = COURSES - 1; c >= 0; c--) if (get(x, y, c)) return (c + 1) * 3
  return 0
}
const ears = [-1, 1].map((side) => {
  const cellsX = [HEAD[0] + 2 * side, HEAD[0] + 3 * side]
  const y = Math.round(HEAD[1])
  return { side, x: Math.min(...cellsX), y, z: Math.max(...cellsX.map((x) => top(x, y))) }
})
const underEar = (x: number, y: number, z: number) => ears.some((e) => y === e.y && (x === e.x || x === e.x + 1) && z === e.z - 3)

// Griffes : une plate 1×2 à trois dents posée au bout des deux pattes avant, les dents dans l'axe de
// la patte (vers la droite). Les pattes arrière restent nues.
const CLAW = 'tan'
const flat = new Set<string>() // cellules "x,y,c" qui portent une pièce posée à la main : briques pleines, pas de pente
const claws: { at: [number, number, number]; rot: 0 | 90 | 180 | 270 }[] = []
for (const paw of ['paw', 'pawFar'] as const) {
  // Au bout de la patte (le plus à droite), sur son rang le plus haut : la plate repose sur deux
  // tenons, rien au-dessus d'elle. Ce qui dépasse encore du bout de patte devant les dents est rogné.
  const free = (x: number, y: number, c: number) => !colors.has(`${x},${y},${c}`)
  const trimmable = (x: number, y: number, c: number) => free(x, y, c) || (get(x, y, c) === paw && free(x + 1, y, c))
  let found: [number, number, number] | null = null
  for (let x = X1; x >= X0 && !found; x--)
    for (let c = COURSES - 1; c >= 0 && !found; c--)
      for (let y = Y0; y < YB && !found; y++)
        if ([y, y + 1].every((yy) => get(x, yy, c) === paw && free(x, yy, c + 1) && trimmable(x + 1, yy, c) && free(x + 1, yy, c + 1))) found = [x, y, c]
  if (!found) throw new Error(`pas de place pour la griffe de ${paw}`)
  const [x, y, c] = found
  for (const yy of [y, y + 1]) {
    colors.delete(`${x + 1},${yy},${c}`)
    grid[idx(x + 1, yy, c)] = null
    flat.add(`${x},${yy},${c}`)
  }
  claws.push({ at: [x, y, (c + 1) * 3], rot: 90 })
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

b.sculpt({
  prune: true, // pas de brique pendue sous une autre
  from: [X0, Y0, 0],
  size: [W, D, COURSES * 3],
  voxel: (x, y, z) => plateColors.get(`${x},${y},${z}`) ?? colors.get(`${x},${y},${Math.floor(z / 3)}`) ?? null,
  // Pas de pente vers le mur (le dos reste plan), ni sous les oreilles, ni sur les bouts de pattes, ni autour des yeux.
  // Pas de pente en travers sur le museau : elle ne tomberait que d'un côté et le rendrait dissymétrique.
  smooth: (x, y, z, dx, dy) => dy !== 1 && !(dx !== 0 && get(x, y, Math.floor(z / 3)) === 'muzzle') && !underEar(x, y, z) && !flat.has(`${x},${y},${Math.floor(z / 3)}`) && !(Math.floor(z / 3) === eyeCourse && get(x, y, eyeCourse) === 'head' && y < HEAD[1] - 1.5),
  // Dessous du croissant : des pentes inversées à la place des marches, sauf contre le mur et sur le museau et les bouts de pattes.
  smoothUnder: (x, y, z, dx, dy) => dy !== 1 && !['muzzle', 'paw', 'pawFar'].includes(get(x, y, Math.floor(z / 3)) ?? '') && !flat.has(`${x},${y},${Math.floor(z / 3)}`),
})

for (const h of hooks) b.retype([h.x, YB, h.c * 3], 'technic_brick_1x2')

// Oreilles dressées : une brique et une pente à pointe sombre, bord extérieur vertical.
for (const e of ears) {
  b.place('brick_1x2', COAT, [e.x, e.y, e.z])
  b.place('slope_45_2x1', MASK, [e.x, e.y, e.z + 3], e.side === 1 ? 270 : 90)
}

for (const k of claws) b.place('plate_1x2_teeth', CLAW, k.at, k.rot)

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
