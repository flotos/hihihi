// Eurasier en croissant — décoration murale en relief (maquettes d'étude).
// La chienne est enroulée le long d'un arc de cercle, le dos vers l'extérieur.
// Le relief se construit à plat : x et y sont le plan du mur, z l'épaisseur
// (tenons vers le spectateur une fois accroché), ce qui fait travailler les
// pièces en cisaillement et non à l'arrachement.
import { Builder } from '../src/index.ts'

type V = [number, number]

export interface Croissant {
  name: string
  description: string
  /** Angle de la truffe (degrés, 0 = à droite, 90 = en haut) et ouverture de l'arc (sens trigonométrique). */
  from: number
  span: number
  /** Rayon de la ligne du dos au ventre (tenons). */
  radius: number
  /** Grosseur du corps par rapport à sa longueur (1 = proportions naturelles). */
  girth?: number
  /** Grossissement de la tête, pour la lisibilité (1,2 par défaut). */
  headScale?: number
  /** Pattes avant : repliées vers le menton, tendues vers le centre, ou lancées vers l'avant. */
  front: 'tucked' | 'reach' | 'leap'
  tongue?: boolean
  /** Bonus « requin » : aileron sur le dos. */
  fin?: boolean
  /** Points d'accroche : aux deux pointes (tête et pattes arrière) ou au sommet du dos. */
  hooks: 'tips' | 'back'
}

type Region = 'eye' | 'muzzle' | 'tongue' | 'ear' | 'head' | 'ruff' | 'trunk' | 'tail' | 'leg' | 'legFar' | 'fin'
interface Shape { region: Region; h: number; dome: (p: V) => number }

const COAT = 'dark_orange'
const LIGHT = 'medium_nougat'
const CREAM = 'tan'
const MASK = 'dark_brown'
const REF = 36 // longueur de référence, de la truffe au bout des pattes arrière

export function eurasierCroissant(o: Croissant): Builder {
  const rad = (d: number) => (d * Math.PI) / 180
  const length = o.radius * rad(Math.abs(o.span))
  const kl = length / REF // échelle le long de l'arc
  const kw = kl * (o.girth ?? 1) // échelle en travers
  /** Point à `u` tenons de référence de la truffe, décalé de `off` vers le dos. */
  const at = (u: number, off: number): V => {
    const a = rad(o.from + (u / REF) * o.span)
    const r = o.radius + off * kw
    return [r * Math.cos(a), r * Math.sin(a)]
  }
  /** Coordonnées le long du corps d'un point du plan : [u, off]. */
  const along = (p: V): V => {
    const sign = Math.sign(o.span)
    let d = ((((Math.atan2(p[1], p[0]) * 180) / Math.PI - o.from) * sign) % 360 + 360) % 360
    const gap = 360 - Math.abs(o.span)
    if (d > Math.abs(o.span) + gap / 2) d -= 360
    return [(d / Math.abs(o.span)) * REF, (Math.hypot(p[0], p[1]) - o.radius) / kw]
  }

  const blob = (c: V, r: number) => (p: V) => {
    const d = Math.hypot(p[0] - c[0], p[1] - c[1]) / (r * kw)
    return d <= 1 ? Math.sqrt(1 - d * d) : -1
  }
  const capsule = (a: V, ra: number, b: V, rb: number) => (p: V) => {
    const ab = [b[0] - a[0], b[1] - a[1]]
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1]) / (ab[0] ** 2 + ab[1] ** 2 || 1)))
    const d = Math.hypot(p[0] - a[0] - t * ab[0], p[1] - a[1] - t * ab[1]) / ((ra + t * (rb - ra)) * kw)
    return d <= 1 ? Math.sqrt(1 - d * d) : -1
  }
  const hs = o.headScale ?? 1.2
  const shapes: Shape[] = []
  const add = (region: Region, h: number, dome: (p: V) => number) => shapes.push({ region, h, dome })
  /** Chaîne de capsules le long de points [u, off, rayon]. */
  const chain = (region: Region, h: number, pts: [number, number, number][]) => {
    for (let i = 0; i + 1 < pts.length; i++) add(region, h, capsule(at(pts[i][0], pts[i][1]), pts[i][2], at(pts[i + 1][0], pts[i + 1][1]), pts[i + 1][2]))
  }

  // ----------------------------------------------------------------- anatomie
  add('head', 4.6, blob(at(4.6, 0.4), 3.7 * hs))
  chain('muzzle', 3.7, [[3.6, -0.6, 2.0 * hs], [0.2, -1.5, 1.3 * hs]])
  chain('ear', 2.6, [[5.6, 3.0 * hs, 1.5 * hs], [7.2, 6.4 * hs, 0.6]])
  if (o.tongue) chain('tongue', 2.0, [[1.2, -2.2, 0.8], [0.9, -3.6, 0.7]])
  add('ruff', 4.5, blob(at(8.8, 0), 4.7))
  chain('trunk', 4.2, [[9, 0, 4.4], [15, 0, 4.0], [21, 0, 3.9], [24.6, 0, 4.1]])
  chain('tail', 3.4, [[25.6, 2.0, 1.9], [23.2, 4.4, 2.1]])
  add('tail', 4.4, capsule(at(22.6, 4.8), 2.7, at(19.6, 4.4), 2.3))
  const frontLeg: Record<Croissant['front'], [number, number, number][]> = {
    tucked: [[10.2, -2.0, 2.1], [9.4, -5.6, 1.6], [7.0, -7.4, 1.35]],
    reach: [[10.2, -2.0, 2.1], [9.6, -6.0, 1.6], [8.6, -9.6, 1.3]],
    leap: [[10.2, -2.0, 2.1], [6.6, -6.0, 1.6], [2.4, -7.4, 1.3]],
  }
  const hindLeg: [number, number, number][] = [[24.6, -1.0, 2.7], [27.6, -3.4, 2.0], [31.2, -1.7, 1.45], [36, -1.0, 1.25]]
  const shift = (pts: [number, number, number][], du: number, doff: number) => pts.map(([u, off, r]) => [u + du, off + doff, r] as [number, number, number])
  chain('legFar', 2.0, shift(frontLeg[o.front], 2.0, -0.2))
  chain('legFar', 2.0, shift(hindLeg, -1.6, -1.3))
  chain('leg', 3.0, frontLeg[o.front])
  chain('leg', 3.0, hindLeg)
  if (o.fin) chain('fin', 2.6, [[14.6, 3.4, 1.8], [17.4, 7.4, 0.6]])

  // --------------------------------------------------------- champ de hauteurs
  const reach = Math.ceil(o.radius + 9 * kw)
  const N = 2 * reach + 1
  const cells = new Map<string, { h: number; color: string }>()
  for (let y = -reach; y <= reach; y++)
    for (let x = -reach; x <= reach; x++) {
      let best: { region: Region; h: number } | null = null
      for (const s of shapes) {
        const f = s.dome([x, y])
        if (f < 0) continue
        const h = s.h * (0.5 + 0.5 * f) // bords à mi-épaisseur, sommet à pleine hauteur
        if (!best || h > best.h) best = { region: s.region, h }
      }
      if (!best) continue
      const [u, off] = along([x, y])
      let color = COAT
      switch (best.region) {
        case 'muzzle': color = u < 2.6 ? 'black' : MASK; break
        case 'tongue': color = 'medium_lavender'; break
        case 'ear': color = off > 4.6 * hs ? MASK : COAT; break
        case 'tail': color = CREAM; break
        case 'fin': color = 'light_gray'; break
        case 'ruff': color = off < -2.4 ? LIGHT : COAT; break
        case 'trunk': color = off < -2.0 || (u > 12.4 && u < 14.0 && off < 2.6) ? LIGHT : COAT; break // ventre, trait clair du flanc
        case 'leg': case 'legFar': color = off < -6.2 || u > 31.5 || (o.front === 'leap' && u < 5.5) ? LIGHT : COAT; break
      }
      cells.set(`${x},${y}`, { h: Math.max(1, Math.round(best.h)), color })
    }
  // Œil : la cellule la plus proche du point visé, sur la tête.
  const eye = at(3.3, 1.7 * hs).map(Math.round) as V
  const eyeCell = cells.get(`${eye[0]},${eye[1]}`)
  if (eyeCell) eyeCell.color = 'black'

  // -------------------------------------------------------------- construction
  const b = new Builder({ name: o.name, description: o.description })
  const top = Math.max(...[...cells.values()].map((c) => c.h))
  b.sculpt({
    from: [-reach, -reach, 0],
    size: [N, N, top * 3],
    voxel: (x, y, z) => {
      const c = cells.get(`${x},${y}`)
      return c && z < c.h * 3 ? c.color : null
    },
    smooth: (x, y) => !(x === eye[0] && y === eye[1]),
  })

  // Points d'accroche (repères gris) : aux deux pointes, ou au sommet du dos.
  const hooks: V[] = o.hooks === 'tips' ? [at(5.4, 2.6 * hs), at(34.6, -1.0)] : [at(13, 2.6), at(19, 2.2)]
  for (const [hx, hy] of hooks) {
    const x = Math.round(hx)
    const y = Math.round(hy)
    const c = cells.get(`${x},${y}`)
    if (c) b.place('round_brick_1x1', 'light_gray', [x, y, c.h * 3])
  }
  return b
}
