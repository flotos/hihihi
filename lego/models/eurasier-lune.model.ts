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

// L'ordre compte : la première forme qui contient un point lui donne sa région.
// Tête, corne gauche : sur le dos, elle tourne la tête vers le spectateur. On
// la voit donc de face, droite, le museau en avant du mur.
const HEAD: P = [7, -1.8, 21.4]
shapes.push({ region: 'muzzle', inside: ([x, y, u]) => {
  // Cône arrondi qui s'enfonce dans la tête, pour que ses briques y soient prises.
  const t = Math.max(0, Math.min(1, (HEAD[1] - 0.4 - y) / 5.4))
  return Math.hypot(x - HEAD[0], y - (HEAD[1] - 0.4 - t * 5.4), u - (HEAD[2] - 1.2 - t * 0.3)) <= 1.9 - t * 0.55
} })
shapes.push({ region: 'head', inside: ([x, y, u]) => ((x - HEAD[0]) / 4.4) ** 2 + ((y - HEAD[1]) / 4.0) ** 2 + ((u - HEAD[2]) / 3.7) ** 2 <= 1 })
// Membres du premier plan (côté spectateur) : poignet cassé, la patte retombe.
limb('front', [[10.6, 13.8, 2.0], [12.6, 17.4, 1.55], [13.2, 19.8, 1.35]], -4)
limb('paw', [[13.4, 20.4, 1.6], [14.8, 20.4, 1.5]], -4)
// Patte arrière du premier plan : levée vers le spectateur, dans le sens du
// museau. Elle sort du mur en montant un peu et découvre le ventre.
reach('hind', [[25.4, -2.4, 11.6, 2.4], [26.0, -5.6, 14.0, 1.75], [26.3, -7.9, 16.4, 1.5]])
// Membres du second plan (côté mur).
limb('frontFar', [[11.8, 12.4, 1.9], [14.6, 15.6, 1.5], [15.8, 18.0, 1.3]], 0.2)
limb('pawFar', [[15.8, 18.2, 1.3], [16.8, 19.6, 1.15]], 0.2)
// L'autre patte arrière, dressée : c'est la corne droite du croissant.
limb('hindFar', [[23.4, 13.4, 2.3], [25.8, 17.4, 1.7], [24.4, 21.2, 1.35]], -0.6)
limb('pawHindFar', [[24.4, 21.4, 1.35], [25.4, 25.4, 1.25]], -0.6)
// Corps : collerette fournie, tronc en berceau, queue repliée et panache.
ball('ruff', [7.0, 16.0], 5.1, YM, 5.0)
limb('tail', [[28.2, 10.4, 2.0], [29.2, 7.4, 2.5]], YM, 0.9)
limb('plume', [[28.8, 5.6, 3.0], [24.8, 2.6, 2.5]], YM, 0.95)
limb('trunk', [[7.5, 14.6, 4.3], [9.6, 9.4, 4.5], [13.4, 5.8, 4.5], [17.6, 4.8, 4.4], [21.6, 6.4, 4.3], [24.8, 10.6, 4.1]], YM, 1.05)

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

/** Distance au centre du croissant : le ventre est du côté intérieur. */
const inner = (x: number, u: number) => Math.hypot(x - 16.4, u - 18.0)
/** Trait plus clair du flanc, en arrière de l'épaule, en travers du tronc. */
const stripe = (x: number, u: number) => Math.abs(((x - 12.6) * 4.6 + (u - 7.4) * -3.6) / 5.84) <= 0.62

function coat(r: Region, [x, y, u]: P): string {
  switch (r) {
    case 'muzzle': return 'black'
    // Le masque déborde du museau sur les joues, sous les yeux.
    case 'head': return Math.abs(x - HEAD[0]) <= 2 && y < HEAD[1] - 1.7 && u > HEAD[2] - 2.3 && u < HEAD[2] + 0.1 ? MASK : COAT
    case 'ruff': return x > 8.4 && u > 14.5 ? LIGHT : COAT
    case 'trunk':
      if (x > 18.6 && x < 24 && u > 9.4) return CREAM // le bidou, découvert par la patte ouverte
      return inner(x, u) < (x > 15 ? 12.4 : 11.0) || stripe(x, u) ? LIGHT : COAT
    case 'tail': return LIGHT
    case 'plume': return CREAM
    case 'front': case 'frontFar': return COAT
    case 'hind': return u > 15.6 ? LIGHT : COAT // le bout de la patte, plus clair
    case 'hindFar': return x < 23.4 && u < 18 ? LIGHT : COAT // intérieur de la cuisse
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

const courseAt = (u: number) => Math.floor(((u - DROP) * S * PLATES_PER_UNIT) / 3)
/** Cellule la plus proche du spectateur dans une colonne, à un rang donné. */
const front = (x: number, c: number) => {
  for (let y = Y0; y <= YB; y++) if (get(x, y, c)) return y
  return null
}

// Yeux : deux briques noires à fleur de la tête, de part et d'autre du masque.
const eyeCourse = courseAt(HEAD[2] + 0.3)
const eyes = [HEAD[0] - 2, HEAD[0] + 2].map((x) => ({ x, y: front(x, eyeCourse) }))
for (const e of eyes) if (e.y !== null) colors.set(`${e.x},${e.y},${eyeCourse}`, 'black')

// Langue bleu-violacé : une plate posée sur la mâchoire du bas, sous celle du haut, qui dépasse d'un tenon.
const plateColors = new Map<string, string>() // "x,y,z" -> couleur, prioritaire
const muzzleFront = (c: number) => {
  for (let y = Y0; y <= YB; y++) if (get(HEAD[0], y, c) === 'muzzle') return y
  return null
}
const muzzleCourses = [...Array(COURSES).keys()].filter((c) => muzzleFront(c) !== null)
const noseY = Math.min(...muzzleCourses.map((c) => muzzleFront(c)!))
const jawCourse = Math.min(...muzzleCourses.filter((c) => muzzleFront(c)! <= noseY + 1))
const jawY = muzzleFront(jawCourse)!
for (const y of [jawY - 1, jawY, jawY + 1]) plateColors.set(`${HEAD[0]},${y},${(jawCourse + 1) * 3}`, 'medium_lavender')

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
const flat = new Set<string>() // cellules "x,y,c" ajoutées à la main : briques pleines, pas de pente
const extend = (cells: [number, number, number][]) => {
  for (const [x, y, c] of cells) { colors.set(`${x},${y},${c}`, LIGHT); flat.add(`${x},${y},${c}`) }
}
extend([[16, -5, 16]]) // bout de la patte avant, deux tenons de profondeur
const claws: { at: [number, number, number]; rot: 0 | 90 | 180 | 270 }[] = [
  { at: [16, -5, 51], rot: 90 },  // patte avant proche : dents vers +x
  { at: [17, 0, 48], rot: 90 },   // patte avant du fond : dents vers +x
]
for (const k of claws) {
  // La plate repose sur deux tenons ; rien sous les dents ni à leur place.
  const [dx, dy] = k.rot === 0 ? [0, -1] : k.rot === 90 ? [1, 0] : k.rot === 270 ? [-1, 0] : [0, 1]
  const c = k.at[2] / 3 - 1
  const plate = [0, 1].map((i) => (dx ? [k.at[0] + (dx < 0 ? 1 : 0), k.at[1] + i] : [k.at[0] + i, k.at[1] + 1]))
  for (const [x, y] of plate) {
    if (!colors.has(`${x},${y},${c}`) || colors.has(`${x},${y},${c + 1}`)) throw new Error(`griffe mal posée en ${x},${y},${k.at[2]}`)
    if (colors.has(`${x + dx},${y + dy},${c}`) || colors.has(`${x + dx},${y + dy},${c + 1}`)) throw new Error(`griffe gênée en ${x + dx},${y + dy},${k.at[2]}`)
    flat.add(`${x},${y},${c}`)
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

b.sculpt({
  prune: true, // pas de brique pendue sous une autre
  from: [X0, Y0, 0],
  size: [W, D, COURSES * 3],
  voxel: (x, y, z) => plateColors.get(`${x},${y},${z}`) ?? colors.get(`${x},${y},${Math.floor(z / 3)}`) ?? null,
  // Pas de pente vers le mur (le dos reste plan), ni sous les oreilles, ni sur les bouts de pattes, ni autour des yeux.
  // Pas de pente en travers sur le museau : elle ne tomberait que d'un côté et le rendrait dissymétrique.
  smooth: (x, y, z, dx, dy) => dy !== 1 && !(dx !== 0 && get(x, y, Math.floor(z / 3)) === 'muzzle') && !underEar(x, y, z) && !['paw', 'pawFar', 'hind'].includes(get(x, y, Math.floor(z / 3)) ?? '') && !flat.has(`${x},${y},${Math.floor(z / 3)}`) && !(Math.floor(z / 3) === eyeCourse && get(x, y, eyeCourse) === 'head' && y < HEAD[1] - 1.5),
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
