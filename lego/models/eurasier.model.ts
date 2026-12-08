// Eurasier assise — sculpture d'environ 20 cm de haut.
// Le volume est décrit par des formes simples (ellipsoïdes, cônes arrondis) en
// « unités tenon » (1 u = 8 mm), échantillonnées rang par rang, puis confié à
// Builder.sculpt qui choisit briques et pentes. La chienne regarde vers -y.
import { Builder } from '../src/index.ts'

type P = [number, number, number]
const PLATES_PER_UNIT = 2.5

const ell = (p: P, c: P, r: P) => ((p[0] - c[0]) / r[0]) ** 2 + ((p[1] - c[1]) / r[1]) ** 2 + ((p[2] - c[2]) / r[2]) ** 2 <= 1
/** Cône arrondi entre a (rayon ra) et b (rayon rb). */
const cone = (p: P, a: P, ra: number, b: P, rb: number) => {
  const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
  const ap = [p[0] - a[0], p[1] - a[1], p[2] - a[2]]
  const t = Math.max(0, Math.min(1, (ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / (ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2)))
  const q = [a[0] + t * ab[0], a[1] + t * ab[1], a[2] + t * ab[2]]
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) <= ra + t * (rb - ra)
}
const mirror = (p: P): P => [Math.abs(p[0]), p[1], p[2]]

// ---------------------------------------------------------------- anatomie
type Region = 'muzzle' | 'head' | 'tail' | 'paw' | 'leg' | 'body'

function region(p: P): Region | null {
  const m = mirror(p)
  // Museau : un cône qui s'enfonce dans la tête, pour que ses briques y soient prises.
  if (cone(p, [0, -3.2, 19.1], 1.9, [0, -8.6, 18.8], 1.35)) return 'muzzle'
  if (ell(p, [0, -2.8, 20.3], [4.4, 4.0, 3.7])) return 'head'
  // Panache : monte le long du dos puis s'enroule vers l'avant.
  if (cone(p, [0, 8.4, 3.5], 2.4, [0.6, 7.4, 11.5], 2.5) || ell(p, [1.0, 5.6, 12.6], [2.6, 2.8, 2.3])) return 'tail'
  if (ell(m, [2.6, -5.6, 0.7], [1.5, 2.3, 1.1]) || ell(m, [4.7, -2.9, 0.7], [1.5, 2.4, 1.0])) return 'paw'
  if (cone(m, [2.6, -4.3, 0], 1.5, [2.4, -3.6, 9.5], 1.9)) return 'leg'
  if (
    ell(p, [0, 3.4, 4.4], [5.7, 5.6, 5.2]) || // arrière-train
    ell(m, [4.2, 1.4, 3.2], [2.3, 3.8, 3.5]) || // cuisses
    ell(m, [4.6, -2.0, 1.7], [1.6, 2.8, 1.8]) || // jarrets, au-dessus des pieds arrière
    cone(p, [0, 3.0, 5.5], 5.0, [0, -1.2, 13.2], 4.7) || // tronc
    ell(p, [0, -1.7, 15.2], [5.9, 4.7, 4.0]) // collerette, plus large que la tête
  )
    return 'body'
  return null
}

// ------------------------------------------------------------ voxelisation
const X0 = -8, X1 = 8, Y0 = -11, Y1 = 12, COURSES = 21
const W = X1 - X0 + 1
const D = Y1 - Y0 + 1
const idx = (x: number, y: number, c: number) => (c * D + (y - Y0)) * W + (x - X0)
const inside = (x: number, y: number, c: number) => x >= X0 && x <= X1 && y >= Y0 && y <= Y1 && c >= 0 && c < COURSES
const grid: (Region | null)[] = new Array(W * D * COURSES).fill(null)
const center = (x: number, y: number, c: number): P => [x, y, (c * 3 + 1.5) / PLATES_PER_UNIT]
for (let c = 0; c < COURSES; c++)
  for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) grid[idx(x, y, c)] = region(center(x, y, c))
const get = (x: number, y: number, c: number) => (inside(x, y, c) ? grid[idx(x, y, c)] : null)

/** Visible de l'extérieur : au moins un des 26 voisins est vide. */
const isSurface = (x: number, y: number, c: number) => {
  for (let dc = -1; dc <= 1; dc++)
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!get(x + dx, y + dy, c + dc) && (c + dc >= 0)) return true
  return false
}

/**
 * Cachée : ni en surface ni voisine d'une cellule de surface. La peau garde ainsi
 * deux tenons d'épaisseur dans la couleur du pelage, assez pour que les briques
 * des surplombs (collerette, joues) soient prises dans celles de l'intérieur.
 */
const isHidden = (x: number, y: number, c: number) => {
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (isSurface(x + dx, y + dy, c)) return false
  return true
}

// ----------------------------------------------------------------- couleurs
const COAT = 'dark_orange' // robe fauve-roux
const LIGHT = 'medium_nougat' // zones plus claires : poitrail, culottes, pattes
const CREAM = 'tan' // panache
const MASK = 'dark_brown' // masque qui s'estompe entre les yeux, liseré des oreilles
const MUZZLE = 'black' // museau charbonné
const HIDDEN = 'tan' // briques intérieures, invisibles : couleur courante et bon marché

/** Position le long du tronc : 0 à la croupe, 1 à la base du cou. */
const along = (py: number, h: number) => ((py - 3.0) * -4.2 + (h - 5.5) * 7.7) / (4.2 ** 2 + 7.7 ** 2)

function coat(x: number, y: number, c: number, r: Region): string {
  // Le cœur du museau reste de la couleur du masque : de longues briques le relient à la tête.
  if (r === 'muzzle') return MUZZLE // cœur compris : de longues briques le relient à la tête
  if (isHidden(x, y, c)) return HIDDEN
  const [, py, h] = center(x, y, c)
  const ax = Math.abs(x)
  switch (r) {
    case 'tail': return h < 4.5 ? LIGHT : CREAM
    case 'paw': return LIGHT
    case 'leg': return h < 2.6 ? LIGHT : COAT
    case 'head':
      // Le masque déborde du museau sur les joues, sous les yeux.
      if (ax <= 2 && py < -4.5 && h > 18.0 && h < 20.4) return MASK
      return COAT
    case 'body':
      if (py < -2.5 && ax <= 2 && h > 9.5 && h < 14.2) return LIGHT // plastron
      if (py > 6.2 && h < 6.2) return LIGHT // culottes
      // Trait plus clair sur les flancs, en arrière de l'épaule, perpendiculaire au dos.
      if (ax >= 2 && py > -3 && Math.abs(along(py, h) - 0.62) <= 0.11) return LIGHT
      return COAT
  }
}

const colors = new Map<string, string>() // "x,y,c" -> couleur
for (let c = 0; c < COURSES; c++)
  for (let y = Y0; y <= Y1; y++)
    for (let x = X0; x <= X1; x++) {
      const r = get(x, y, c)
      if (r) colors.set(`${x},${y},${c}`, coat(x, y, c, r))
    }

/** Cellule la plus en avant (y min) d'une colonne x à un rang donné, pour une région. */
const front = (x: number, c: number, r: Region) => {
  for (let y = Y0; y <= Y1; y++) if (get(x, y, c) === r) return y
  return null
}
const courseAt = (h: number) => Math.floor((h * PLATES_PER_UNIT) / 3)

// Yeux : deux briques noires de part et d'autre du masque.
const eyeCourse = courseAt(20.6)
for (const x of [-2, 2]) {
  const y = front(x, eyeCourse, 'head')
  if (y !== null) colors.set(`${x},${y},${eyeCourse}`, 'black')
}
// Truffe : le bout du museau, au rang le plus haut qui l'atteint.
const muzzleCourses = [...Array(COURSES).keys()].filter((c) => front(0, c, 'muzzle') !== null)
const noseY = Math.min(...muzzleCourses.map((c) => front(0, c, 'muzzle')!))
const noseCourse = Math.max(...muzzleCourses.filter((c) => front(0, c, 'muzzle') === noseY))
colors.set(`0,${noseY},${noseCourse}`, 'black')

// Langue bleu-violacé : une plate accrochée sous le museau, qui dépasse d'un tenon.
const plateColors = new Map<string, string>() // "x,y,z" -> couleur, prioritaire
const jawCourse = Math.min(...muzzleCourses.filter((c) => front(0, c, 'muzzle')! <= noseY + 1))
const jawY = front(0, jawCourse, 'muzzle')!
for (const y of [jawY - 1, jawY, jawY + 1]) plateColors.set(`0,${y},${jawCourse * 3 - 1}`, 'medium_lavender')

// Socle : deux épaisseurs de plates croisées, aux coins arrondis. Il relie les
// quatre pattes, l'arrière-train et le panache, et stabilise la sculpture.
const BASE = 2
const BASE_COLOR = 'green'
// Rectangle de 17 × 23 tenons aux coins coupés.
const onBase = (x: number, y: number) =>
  Math.abs(x) <= X1 && y >= Y0 + 1 && y <= Y1 && X1 - Math.abs(x) + Math.min(y - (Y0 + 1), Y1 - y) >= 2

// --------------------------------------------------------------- construction
const b = new Builder({
  name: 'Eurasier assise',
  description: 'Sculpture d\'une chienne Eurasier fauve assise : masque sombre, panache crème enroulé sur le dos, langue violette, trait clair sur les flancs.',
})

// Épaisseur du bas en bandes le long de y, épaisseur du haut en bandes le long
// de x : chaque plate croise celles de l'autre épaisseur.
const LONG = [10, 8, 6, 4, 3, 2]
const THIN = [8, 6, 4, 3, 2, 1]
/** Pose une épaisseur en bandes ; `groups` liste les rangées (seules ou par paires) en travers. */
function strips(z: number, alongY: boolean, groups: number[][]) {
  const cell = (u: number, v: number) => (alongY ? onBase(u, v) : onBase(v, u)) // u : en travers, v : le long
  const [v0, v1] = alongY ? [Y0, Y1] : [X0, X1]
  const lay = (u: number, width: 1 | 2, ok: (v: number) => boolean) => {
    for (let v = v0; v <= v1; ) {
      if (!ok(v)) { v++; continue }
      let run = 0
      while (v + run <= v1 && ok(v + run)) run++
      for (let done = 0; done < run; ) {
        if (width === 2 && run - done === 1) {
          // Reste d'un tenon sur une bande double : une plate 1×2 en travers.
          b.place('plate_1x2', BASE_COLOR, alongY ? [u, v + done, z] : [v + done, u, z], alongY ? 0 : 90)
          break
        }
        const left = run - done
        const len = width === 2 ? LONG.find((l) => l <= left && left - l !== 1)! : THIN.find((l) => l <= left)!
        const part = len === 1 ? 'plate_1x1' : width === 2 && len === 2 ? 'plate_2x2' : `plate_${width}x${len}`
        b.place(part, BASE_COLOR, alongY ? [u, v + done, z] : [v + done, u, z], alongY ? 90 : 0)
        done += len
      }
      v += run
    }
  }
  for (const [u, u2] of groups) {
    if (u2 === undefined) { lay(u, 1, (v) => cell(u, v)); continue }
    lay(u, 2, (v) => cell(u, v) && cell(u2, v))
    lay(u, 1, (v) => cell(u, v) && !cell(u2, v))
    lay(u2, 1, (v) => cell(u2, v) && !cell(u, v))
  }
}
const pairs = (from: number, to: number) => { const g: number[][] = []; for (let u = from; u < to; u += 2) g.push([u, u + 1]); return g }
// Les paires sont symétriques et décalées d'une épaisseur à l'autre, pour que
// les petites plates des coins reposent toujours sur une grande (ou dessous).
strips(0, true, [...pairs(-8, -1), [0], ...pairs(1, 8)])
strips(1, false, [[Y0 + 1], ...pairs(Y0 + 2, 0), [1], ...pairs(2, Y1 - 1), [Y1]])

b.sculpt({
  prune: true, // pas de brique pendue sous une autre : seule la langue s'accroche par-dessous
  from: [X0, Y0 - 1, BASE],
  size: [W, D + 1, COURSES * 3],
  voxel: (x, y, z) => plateColors.get(`${x},${y},${z - BASE}`) ?? colors.get(`${x},${y},${Math.floor((z - BASE) / 3)}`) ?? null,
  // Pas de pentes sur les pattes ni autour des yeux : on garde des formes nettes.
  smooth: (x, y, z) => {
    const c = Math.floor((z - BASE) / 3)
    const r = get(x, y, c)
    return r !== 'paw' && !(r === 'head' && c === eyeCourse && Math.abs(x) <= 2 && y < -4)
  },
})

// Oreilles dressées : une brique et une pente, le bord extérieur vertical.
const top = (x: number, y: number) => {
  for (let c = COURSES - 1; c >= 0; c--) if (get(x, y, c)) return BASE + (c + 1) * 3
  return BASE
}
for (const side of [-1, 1]) {
  const inner = 2 * side
  const outer = 3 * side
  const y = -3
  const z = Math.max(top(inner, y), top(outer, y))
  const x = Math.min(inner, outer)
  b.place('brick_1x2', COAT, [x, y, z])
  b.place('slope_45_2x1', MASK, [x, y, z + 3], side === 1 ? 270 : 90)
}

export default b
