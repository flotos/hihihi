// Eurasier debout — générateur de poses (maquettes d'étude, environ 20 cm).
// Même principe que models/eurasier.model.ts : des formes simples en « unités
// tenon » (1 u = 8 mm) échantillonnées rang par rang, puis Builder.sculpt.
// La chienne regarde vers -y ; son flanc gauche est du côté +x.
import { Builder } from '../src/index.ts'

type P = [number, number, number]
const PLATES_PER_UNIT = 2.5

export interface Pose {
  name: string
  description: string
  /** Tête : rotation vers +x (degrés), avancée (dy < 0 = vers l'avant) et hauteur. */
  head?: { yaw?: number; dy?: number; dh?: number }
  /** Décalage du pied le long du corps, par patte (négatif = vers l'avant). */
  legs?: { frontLeft?: number; frontRight?: number; hindLeft?: number; hindRight?: number }
  /** Patte avant levée et repliée. */
  raised?: 'frontLeft' | 'frontRight'
  tongue?: boolean
  /** Bonus « requin » : aileron dorsal gris. */
  fin?: boolean
}

const ell = (p: P, c: P, r: P) => ((p[0] - c[0]) / r[0]) ** 2 + ((p[1] - c[1]) / r[1]) ** 2 + ((p[2] - c[2]) / r[2]) ** 2 <= 1
/** Cône arrondi entre a (rayon ra) et b (rayon rb). */
const cone = (p: P, a: P, ra: number, b: P, rb: number) => {
  const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
  const ap = [p[0] - a[0], p[1] - a[1], p[2] - a[2]]
  const t = Math.max(0, Math.min(1, (ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / (ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2)))
  const q = [a[0] + t * ab[0], a[1] + t * ab[1], a[2] + t * ab[2]]
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) <= ra + t * (rb - ra)
}

type Region = 'eye' | 'ear' | 'muzzle' | 'tongue' | 'head' | 'fin' | 'tail' | 'paw' | 'leg' | 'body'

const COAT = 'dark_orange'
const LIGHT = 'medium_nougat'
const CREAM = 'tan'
const MASK = 'dark_brown'
const MUZZLE = 'black'
const HIDDEN = 'tan'
const BASE_COLOR = 'green'
const BASE = 2

export function eurasierDebout(pose: Pose): Builder {
  const yaw = ((pose.head?.yaw ?? 0) * Math.PI) / 180
  const headDy = pose.head?.dy ?? 0
  const headDh = pose.head?.dh ?? 0
  const PIVOT_Y = -7.5
  /** Point du monde → repère de la tête (pose neutre). */
  const toHead = (p: P): P => {
    const x = p[0]
    const y = p[1] - PIVOT_Y
    return [x * Math.cos(yaw) + y * Math.sin(yaw), -x * Math.sin(yaw) + y * Math.cos(yaw) + PIVOT_Y - headDy, p[2] - headDh]
  }
  const fromHead = (q: P): P => {
    const x = q[0]
    const y = q[1] + headDy - PIVOT_Y
    return [x * Math.cos(yaw) - y * Math.sin(yaw), x * Math.sin(yaw) + y * Math.cos(yaw) + PIVOT_Y, q[2] + headDh]
  }
  const HEAD: P = [0, -9.3, 21.0]
  const headWorld = fromHead(HEAD)

  const legs = [
    { side: 1, front: true, o: pose.legs?.frontLeft ?? 0, raised: pose.raised === 'frontLeft' },
    { side: -1, front: true, o: pose.legs?.frontRight ?? 0, raised: pose.raised === 'frontRight' },
    { side: 1, front: false, o: pose.legs?.hindLeft ?? 0, raised: false },
    { side: -1, front: false, o: pose.legs?.hindRight ?? 0, raised: false },
  ]

  function region(p: P): Region | null {
    const q = toHead(p)
    const qm: P = [Math.abs(q[0]), q[1], q[2]]
    if (ell(qm, [1.9, -12.3, 21.7], [0.8, 0.9, 0.7])) return 'eye'
    if (cone(qm, [2.6, -8.8, 23.4], 1.25, [2.9, -8.6, 26.4], 0.55)) return 'ear'
    if (cone(q, [0, -9.5, 20.3], 1.9, [0, -14.4, 19.8], 1.3)) return 'muzzle'
    if (pose.tongue && ell(q, [0, -14.3, 18.5], [0.6, 1.2, 0.7])) return 'tongue'
    if (ell(q, HEAD, [4.2, 3.8, 3.5])) return 'head'
    // Aileron : une lame d'un tenon d'épaisseur, bord d'attaque incliné vers l'arrière.
    if (pose.fin && Math.abs(p[0]) < 0.5 && p[1] >= -3.6 && p[1] <= 1.6 && p[2] > 16.5 && p[2] <= 17.6 + 5.2 * Math.min(1, (p[1] + 3.6) / 4.2)) return 'fin'
    if (cone(p, [0, 9.6, 15.0], 1.7, [0.4, 8.6, 18.4], 2.2) || ell(p, [0.8, 5.6, 19.0], [2.6, 3.8, 2.3])) return 'tail'
    for (const l of legs) {
      const x = 2.5 * l.side
      if (l.front) {
        const shoulder: P = [x, -5.2, 11.0]
        if (l.raised) {
          const wrist: P = [x, -6.0, 6.4]
          if (ell(p, [x, -8.6, 4.6], [1.3, 1.5, 1.1])) return 'paw'
          if (cone(p, shoulder, 1.9, wrist, 1.4) || cone(p, wrist, 1.4, [x, -8.2, 4.8], 1.2)) return 'leg'
        } else {
          const y = -5.2 + l.o
          if (ell(p, [x, y - 0.6, 0.75], [1.4, 2.0, 1.0])) return 'paw'
          if (cone(p, shoulder, 1.9, [x, y, 1.6], 1.3)) return 'leg'
        }
      } else {
        const y = 8.2 + l.o
        const hock: P = [x, 9.2 + l.o * 0.6, 4.8]
        if (ell(p, [x, y - 0.6, 0.75], [1.4, 2.0, 1.0])) return 'paw'
        if (cone(p, [x, 7.2, 10.5], 2.1, hock, 1.4) || cone(p, hock, 1.4, [x, y, 1.6], 1.3)) return 'leg'
      }
    }
    if (
      cone(p, [0, 6.5, 13.3], 4.0, [0, -4.5, 13.7], 4.3) || // tronc
      ell(p, [0, 7.0, 13.0], [4.2, 3.6, 4.2]) || // croupe
      ell(p, [0, -6.0, 14.6], [4.9, 3.8, 4.6]) || // poitrail et collerette
      cone(p, [0, -6.0, 16.0], 3.9, headWorld, 3.2) // cou
    )
      return 'body'
    return null
  }

  // -------------------------------------------------------------- voxelisation
  const X0 = -8, X1 = 8, Y0 = -19, Y1 = 14, COURSES = 24
  const W = X1 - X0 + 1
  const D = Y1 - Y0 + 1
  const idx = (x: number, y: number, c: number) => (c * D + (y - Y0)) * W + (x - X0)
  const inside = (x: number, y: number, c: number) => x >= X0 && x <= X1 && y >= Y0 && y <= Y1 && c >= 0 && c < COURSES
  const center = (x: number, y: number, c: number): P => [x, y, (c * 3 + 1.5) / PLATES_PER_UNIT]
  const grid: (Region | null)[] = new Array(W * D * COURSES).fill(null)
  for (let c = 0; c < COURSES; c++)
    for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) grid[idx(x, y, c)] = region(center(x, y, c))
  const get = (x: number, y: number, c: number) => (inside(x, y, c) ? grid[idx(x, y, c)] : null)
  const isSurface = (x: number, y: number, c: number) => {
    for (let dc = -1; dc <= 1; dc++)
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!get(x + dx, y + dy, c + dc) && c + dc >= 0) return true
    return false
  }
  /** Peau de deux tenons dans la couleur visible, pour que les surplombs s'y accrochent. */
  const isHidden = (x: number, y: number, c: number) => {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (isSurface(x + dx, y + dy, c)) return false
    return true
  }

  function coat(x: number, y: number, c: number, r: Region): string {
    const p = center(x, y, c)
    const q = toHead(p)
    const [, py, h] = p
    const ax = Math.abs(x)
    switch (r) {
      case 'eye': return 'black'
      case 'muzzle': return MUZZLE
      case 'tongue': return 'medium_lavender'
      case 'fin': return 'light_gray'
      case 'ear': return q[2] > 24.6 ? MASK : COAT
    }
    if (isHidden(x, y, c)) return HIDDEN
    switch (r) {
      case 'head': return Math.abs(q[0]) <= 2.2 && q[1] < -11.2 && q[2] > 19.0 && q[2] < 21.2 ? MASK : COAT
      case 'tail': return h < 16.6 ? LIGHT : CREAM
      case 'paw': return LIGHT
      case 'leg': return h < 3.4 ? LIGHT : COAT
      default:
        if (py < -8.2 && ax <= 2 && h > 10.4 && h < 15.2) return LIGHT // plastron
        if (py > 9.4 && h < 13) return LIGHT // culottes
        if (h < 10.4 && ax <= 2) return LIGHT // ventre
        if (ax >= 3 && py > -3.6 && py < -1.4 && h > 11 && h < 16.8) return LIGHT // trait clair des flancs
        return COAT
    }
  }

  const colors = new Map<string, string>()
  for (let c = 0; c < COURSES; c++)
    for (let y = Y0; y <= Y1; y++)
      for (let x = X0; x <= X1; x++) {
        const r = get(x, y, c)
        if (r) colors.set(`${x},${y},${c}`, coat(x, y, c, r))
      }

  // -------------------------------------------------------------- construction
  const b = new Builder({ name: pose.name, description: pose.description })

  // Socle : deux épaisseurs de plates croisées, coins coupés.
  const BX = 6, BY0 = -12, BY1 = 14, MID = 1
  const onBase = (x: number, y: number) => Math.abs(x) <= BX && y >= BY0 && y <= BY1 && BX - Math.abs(x) + Math.min(y - BY0, BY1 - y) >= 2
  const LONG = [10, 8, 6, 4, 3, 2]
  const THIN = [8, 6, 4, 3, 2, 1]
  const strips = (z: number, alongY: boolean, groups: number[][]) => {
    const cell = (u: number, v: number) => (alongY ? onBase(u, v) : onBase(v, u))
    const [v0, v1] = alongY ? [BY0, BY1] : [-BX, BX]
    const lay = (u: number, width: 1 | 2, ok: (v: number) => boolean) => {
      for (let v = v0; v <= v1; ) {
        if (!ok(v)) { v++; continue }
        let run = 0
        while (v + run <= v1 && ok(v + run)) run++
        for (let done = 0; done < run; ) {
          const left = run - done
          if (width === 2 && left === 1) {
            b.place('plate_1x2', BASE_COLOR, alongY ? [u, v + done, z] : [v + done, u, z], alongY ? 0 : 90)
            break
          }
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
  strips(0, true, [...pairs(-BX, -1), [0], ...pairs(1, BX)])
  strips(1, false, [[BY0], ...pairs(BY0 + 1, MID - 1), [MID], ...pairs(MID + 1, BY1 - 1), [BY1]])

  b.sculpt({
    from: [X0, Y0, BASE],
    size: [W, D, COURSES * 3],
    voxel: (x, y, z) => colors.get(`${x},${y},${Math.floor((z - BASE) / 3)}`) ?? null,
    // Arêtes nettes sur les pieds, les yeux et l'aileron.
    smooth: (x, y, z) => {
      const r = get(x, y, Math.floor((z - BASE) / 3))
      return r !== 'paw' && r !== 'eye' && r !== 'fin' && r !== 'tongue'
    },
  })
  return b
}
