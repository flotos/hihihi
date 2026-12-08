// Eurasier en croissant de lune — décoration murale en relief, environ 26 cm.
// La chienne est sur le dos, enroulée le long d'un arc de cercle pointes en
// haut : la tête à gauche, les pattes arrière tendues à droite, le panache
// replié sur le dos (côté extérieur de l'arc).
//
// Le relief se construit à plat : x et y sont le plan du mur, z l'épaisseur
// (tenons vers le spectateur une fois accroché). Deux épaisseurs de plates
// croisées forment le fond ; le volume est un champ de hauteurs en plates,
// bombé, dont le pourtour est chanfreiné par des pentes. Deux briques à trou
// reçoivent la cordelette de suspension.
import { Builder } from '../src/index.ts'


// --------------------------------------------------------------- le dessin
// Coordonnées de dessin : x vers la droite, r vers le bas (r = 0 en haut des
// pointes). Le croissant s'inscrit entre un cercle extérieur (centre 18,5 ; 12,
// rayon 15,5) et un cercle intérieur décalé vers le haut : épais en bas, fin
// aux pointes. La truffe est la pointe gauche, les pattes arrière la droite.
type V = [number, number]
type Region =
  | 'muzzle' | 'tongue' | 'head' | 'ear' | 'earFar' | 'ruff' | 'trunk' | 'thigh' | 'tail' | 'plume'
  | 'front' | 'frontFar' | 'hind' | 'hindFar' | 'paw' | 'pawFar'
interface Shape { region: Region; h: number; dome: (p: V) => number }
const shapes: Shape[] = []

/** Disque bombé. */
const disc = (region: Region, h: number, c: V, r: number) =>
  shapes.push({ region, h, dome: (p) => {
    const d = Math.hypot(p[0] - c[0], p[1] - c[1]) / r
    return d <= 1 ? Math.sqrt(1 - d * d) : -1
  } })
/** Membre : chaîne de capsules bombées le long de points [x, r, rayon]. */
const limb = (region: Region, h: number, pts: [number, number, number][]) => {
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, ay, ra] = pts[i]
    const [bx, by, rb] = pts[i + 1]
    const ab = [bx - ax, by - ay]
    shapes.push({ region, h, dome: (p) => {
      const t = Math.max(0, Math.min(1, ((p[0] - ax) * ab[0] + (p[1] - ay) * ab[1]) / (ab[0] ** 2 + ab[1] ** 2 || 1)))
      const d = Math.hypot(p[0] - ax - t * ab[0], p[1] - ay - t * ab[1]) / (ra + t * (rb - ra))
      return d <= 1 ? Math.sqrt(1 - d * d) : -1
    } })
  }
}

// Hauteurs en plates au-dessus du fond. Ce qui est devant (tête, cuisse, pattes
// du premier plan) dépasse ce qui est derrière (pattes du second plan).
limb('earFar', 7, [[3.6, 5.4, 1.35], [1.3, 4.2, 0.65]])
limb('ear', 12, [[3.8, 8.3, 1.75], [0.7, 9.7, 0.75]])
disc('head', 17, [6.5, 7.0], 3.8)
limb('muzzle', 13, [[7.7, 4.2, 1.95], [8.7, 2.3, 1.5]])
limb('muzzle', 9, [[8.7, 2.3, 1.5], [9.6, 0.5, 1.05]]) // la truffe s'abaisse vers la pointe
limb('tongue', 7, [[10.0, 2.8, 0.75], [11.4, 3.9, 0.7]])
disc('ruff', 16, [6.7, 11.7], 4.4)
limb('trunk', 15, [[6.9, 13.2, 4.2], [9.6, 19.0, 4.4], [14.2, 22.6, 4.5], [20.2, 23.4, 4.5], [25.6, 21.6, 4.4], [29.4, 17.2, 4.2]])
disc('thigh', 16, [28.8, 15.2], 3.9)
limb('tail', 12, [[32.0, 18.6, 1.9], [32.8, 21.8, 2.3]])
limb('plume', 16, [[32.2, 23.2, 2.8], [28.2, 26.0, 2.4]])
limb('frontFar', 8, [[11.8, 16.6, 1.8], [15.4, 14.4, 1.4], [17.6, 12.4, 1.2]])
disc('pawFar', 8, [18.3, 11.5], 1.35)
limb('hindFar', 7, [[26.4, 13.2, 2.0], [26.6, 8.8, 1.5], [24.8, 6.0, 1.2], [24.2, 3.4, 1.0]])
limb('front', 13, [[9.6, 14.8, 2.0], [12.8, 12.4, 1.55], [14.6, 9.8, 1.3]])
disc('paw', 12, [15.0, 8.7], 1.5)
limb('hind', 12, [[28.9, 13.4, 2.4], [30.7, 8.7, 1.8], [29.0, 4.5, 1.4]])
limb('hind', 9, [[29.0, 4.5, 1.4], [27.4, 0.5, 1.05]]) // le pied s'abaisse vers la pointe

// ---------------------------------------------------------------- couleurs
const COAT = 'dark_orange' // robe fauve-roux
const LIGHT = 'medium_nougat' // ventre, plastron, bas des pattes, trait des flancs
const CREAM = 'tan' // panache
const MASK = 'dark_brown' // masque autour du museau, pointe des oreilles
const HIDDEN = 'tan' // briques recouvertes : couleur courante
const BACK = 'reddish_brown' // fond : un liseré sombre sous le pourtour

/** Distance au centre du croissant : le ventre est du côté intérieur. */
const inner = (x: number, r: number) => Math.hypot(x - 18.5, r - 10)
/** Trait plus clair du flanc, en arrière de l'épaule. */
const stripe = (x: number, r: number) => {
  const [ax, ay, bx, by] = [5.6, 17.9, 10.4, 14.9]
  const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (r - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)))
  return Math.hypot(x - ax - t * (bx - ax), r - ay - t * (by - ay)) <= 0.9
}
function coat(region: Region, x: number, r: number): string {
  switch (region) {
    case 'muzzle': return 'black'
    case 'tongue': return 'medium_lavender'
    case 'head': return r < 5.3 ? MASK : COAT
    case 'ear': return x < 2.3 ? MASK : COAT
    case 'earFar': return x < 2.4 ? MASK : COAT
    case 'ruff': return x > 8.6 ? LIGHT : COAT
    case 'trunk': return inner(x, r) < 11.2 || stripe(x, r) ? LIGHT : COAT
    case 'thigh': return COAT
    case 'tail': return LIGHT
    case 'plume': return CREAM
    case 'front': return r < 10.8 ? LIGHT : COAT
    case 'frontFar': return r < 13.2 ? LIGHT : COAT
    case 'paw': case 'pawFar': return LIGHT
    case 'hind': return r < 4.8 ? LIGHT : COAT
    case 'hindFar': return r < 6.2 ? LIGHT : COAT
  }
}

// ------------------------------------------------------- champ de hauteurs
// Passage au repère du modèle : x centré, y vers le haut du mur.
const OX = 17, OY = 13
const REACH = 19
interface Cell { h: number; color: string; region: Region }
const cells = new Map<string, Cell>()
const cell = (x: number, y: number) => cells.get(`${x},${y}`)
for (let y = -REACH; y <= REACH; y++)
  for (let x = -REACH; x <= REACH; x++) {
    const p: V = [x + OX, OY - y]
    let best: { region: Region; h: number } | null = null
    for (const s of shapes) {
      const f = s.dome(p)
      if (f < 0) continue
      const h = s.h * (0.38 + 0.62 * f) // section bombée : bords à 38 % de la hauteur
      if (!best || h > best.h) best = { region: s.region, h }
    }
    if (best) cells.set(`${x},${y}`, { h: Math.max(4, Math.round(best.h)), color: coat(best.region, p[0], p[1]), region: best.region })
  }
const around: V[] = [[1, 0], [-1, 0], [0, 1], [0, -1]]
// Pourtour : une brique de haut exactement, pour recevoir le chanfrein en pentes.
const edge = new Set<string>()
for (const k of cells.keys()) {
  const [x, y] = k.split(',').map(Number)
  if (around.some(([dx, dy]) => !cell(x + dx, y + dy))) edge.add(k)
}
for (const k of edge) cells.get(k)!.h = 3

/** Cellule du modèle la plus proche d'un point du dessin. */
const toCell = (x: number, r: number): V => [Math.round(x - OX), Math.round(OY - r)]
// Œil : une cellule noire sur la tête, entre museau et oreille.
const eye = toCell(5.4, 5.9)
if (cell(eye[0], eye[1])) cell(eye[0], eye[1])!.color = 'black'

// Suspension : une brique à trou sur chaque pointe, dans le sens du membre ;
// la cordelette passe dans les deux trous puis sur le clou. Les deux cellules
// qui la portent restent des briques pleines, d'une brique de haut, sans chanfrein.
const hooks = ([[9.4, 1.0, 'black'], [27.6, 1.0, LIGHT]] as [number, number, string][]).map(([x, r, color]) => {
  const [cx, cy] = toCell(x, r)
  const pair = [cell(cx, cy - 1), cell(cx, cy)]
  if (!pair[0] || !pair[1]) throw new Error(`accroche hors du dessin en ${cx},${cy}`)
  const z = 3 // au ras du pourtour : la brique à trou dépasse seule, son trou dégagé des deux côtés
  pair[0].h = pair[1].h = z
  return { x: cx, y: cy - 1, z, color }
})
const isHook = (x: number, y: number) => hooks.some((h) => h.x === x && (h.y === y || h.y + 1 === y))

// -------------------------------------------------------------- construction
const b = new Builder({
  name: 'Eurasier croissant de lune',
  description: 'Relief mural : une Eurasier fauve enroulée en croissant, sur le dos, à suspendre par la tête et les pattes arrière.',
})

// Fond : deux épaisseurs de plates croisées (bandes le long de x, puis de y).
const BASE = 2
const LONG = [10, 8, 6, 4, 3, 2]
const THIN = [8, 6, 4, 3, 2, 1]
interface Piece { part: string; x: number; y: number; rot: 0 | 90; cells: string[] }
/** Découpe un ensemble de cellules en bandes doubles (et simples pour les restes) le long de x ou de y. */
function strips(free: Set<string>, alongX: boolean, double: boolean): Piece[] {
  const out: Piece[] = []
  const has = (line: number, k: number) => free.has(alongX ? `${k},${line}` : `${line},${k}`)
  const put = (part: string, line: number, k: number, lengthwise: boolean, len: number, width: number) => {
    const [x, y] = alongX ? [k, line] : [line, k]
    const cellsOf: string[] = []
    for (let i = 0; i < len; i++) for (let j = 0; j < width; j++) cellsOf.push(alongX ? `${k + i},${line + j}` : `${line + j},${k + i}`)
    out.push({ part, x, y, rot: lengthwise === alongX ? 0 : 90, cells: cellsOf })
  }
  const lay = (line: number, width: 1 | 2, ok: (k: number) => boolean, stagger: boolean) => {
    for (let k = -REACH; k <= REACH; ) {
      if (!ok(k)) { k++; continue }
      let run = 0
      while (ok(k + run)) run++
      for (let done = 0; done < run; ) {
        const left = run - done
        if (width === 2 && left === 1) {
          put('plate_1x2', line, k + done, false, 1, 2) // reste d'un tenon : une plate 1×2 en travers
          break
        }
        // Une bande sur deux commence par une pièce courte, pour décaler les joints.
        const cap = stagger && done === 0 && left > 8 ? 6 : Infinity
        const len = width === 2 ? LONG.find((l) => l <= left && l <= cap && left - l !== 1)! : THIN.find((l) => l <= left && l <= cap)!
        put(len === 1 ? 'plate_1x1' : width === 2 && len === 2 ? 'plate_2x2' : `plate_${width}x${len}`, line, k + done, true, len, width)
        done += len
      }
      k += run
    }
  }
  for (let line = -REACH, i = 0; line <= REACH; line += double ? 2 : 1, i++) {
    const odd = i % 2 === 1
    if (!double) { lay(line, 1, (k) => has(line, k), odd); continue }
    lay(line, 2, (k) => has(line, k) && has(line + 1, k), odd)
    lay(line, 1, (k) => has(line, k) && !has(line + 1, k), odd)
    lay(line + 1, 1, (k) => has(line + 1, k) && !has(line, k), odd)
  }
  return out
}
const lower = strips(new Set(cells.keys()), true, false)
// Dessus : bandes simples dans l'autre sens, d'un bord à l'autre du dessin :
// deux cellules voisines en hauteur sont toujours sous la même plate. Là où il reste un îlot (petits
// restes empilés dans les angles), on impose une plate 1×2 à cheval sur l'îlot
// et sa voisine, puis on redécoupe, jusqu'à ce que le fond soit d'un seul tenant.
const forced: Piece[] = []
let upper: Piece[] = []
for (let pass = 0; pass < 12; pass++) {
  const taken = new Set(forced.flatMap((f) => f.cells))
  upper = [...forced, ...strips(new Set([...cells.keys()].filter((k) => !taken.has(k))), false, false)]
  // Composantes du fond : une plate du dessus relie toutes celles du dessous qu'elle recouvre.
  const lowerOf = new Map<string, number>()
  lower.forEach((l, i) => l.cells.forEach((k) => lowerOf.set(k, i)))
  const group = lower.map((_, i) => i)
  const find = (i: number): number => (group[i] === i ? i : (group[i] = find(group[i])))
  for (const u of upper) for (const k of u.cells) group[find(lowerOf.get(k)!)] = find(lowerOf.get(u.cells[0])!)
  const size = new Map<number, number>()
  lower.forEach((l, i) => size.set(find(i), (size.get(find(i)) ?? 0) + l.cells.length))
  const main = [...size.entries()].sort((a, c) => c[1] - a[1])[0][0]
  if (size.size === 1) break
  let added = 0
  const done = new Set<number>()
  for (const [k] of cells) {
    const g = find(lowerOf.get(k)!)
    if (g === main || done.has(g) || taken.has(k)) continue
    const [x, y] = k.split(',').map(Number)
    for (const [dx, dy] of around) {
      const n = `${x + dx},${y + dy}`
      if (!cells.has(n) || taken.has(n) || find(lowerOf.get(n)!) === g) continue
      forced.push({ part: 'plate_1x2', x: Math.min(x, x + dx), y: Math.min(y, y + dy), rot: dx ? 0 : 90, cells: [k, n] })
      taken.add(k).add(n)
      done.add(g)
      added++
      break
    }
  }
  if (!added) break
}
for (const p of lower) b.place(p.part, BACK, [p.x, p.y, 0], p.rot)
for (const p of upper) b.place(p.part, BACK, [p.x, p.y, 1], p.rot)

// Volume. Un rang de briques entièrement recouvert passe en couleur courante.
// Sauf contre le pourtour : la pente du chanfrein prend sa voisine intérieure avec elle.
const hidden = (x: number, y: number, course: number) => {
  const top = course * 3 + 3
  return (
    cell(x, y)!.h > top &&
    around.every(([dx, dy]) => (cell(x + dx, y + dy)?.h ?? 0) >= top && !(course === 0 && edge.has(`${x + dx},${y + dy}`)))
  )
}
const TOP = Math.max(...[...cells.values()].map((c) => c.h))
b.sculpt({
  from: [-REACH, -REACH, BASE],
  size: [2 * REACH + 1, 2 * REACH + 1, Math.ceil(TOP / 3) * 3],
  voxel: (x, y, z) => {
    const c = cell(x, y)
    const h = z - BASE
    if (!c || h >= c.h) return null
    return hidden(x, y, Math.floor(h / 3)) ? HIDDEN : c.color
  },
  smooth: (x, y) => !isHook(x, y),
})

for (const h of hooks) b.place('technic_brick_1x2', h.color, [h.x, h.y, BASE + h.z], 90)

export default b
