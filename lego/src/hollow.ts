// Évidement : retire des pièces qu'on ne voit pas, tant que l'assemblage reste lié et que chaque pièce garde
// son appui. Pour une sculpture murale, le dos plaqué au mur compte comme caché.
import { PARTS, footprint, overhangCells, studCells, type Rot } from './catalog.ts'
import type { Placement } from './model.ts'

const byId = new Map(PARTS.map((p) => [p.id, p]))
const key = (x: number, y: number, z: number) => `${x},${y},${z}`
/** Pièces pleines : elles arrêtent le regard. Une pente, une pièce ronde ou dentée le laisse passer. */
const SOLID = /^(brick|plate|tile|technic_brick)_\d+x\d+$/

export interface VisibleOptions {
  /** Face plaquée contre un mur : on ne regarde pas de ce côté. */
  wall?: '+y' | '-y' | '+x' | '-x'
}

/** Pour chaque pièce : la voit-on de l'extérieur ? L'air part de l'extérieur et s'arrête aux pièces pleines. */
export function visible(placements: Placement[], opts: VisibleOptions = {}): boolean[] {
  const solid = new Map<string, number>(), soft = new Map<string, number>()
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]
  placements.forEach((p, i) => {
    const part = byId.get(p.part)!, f = footprint(part, p.rot)
    for (let x = p.x; x < p.x + f.w; x++) for (let y = p.y; y < p.y + f.d; y++) for (let z = p.z; z < p.z + part.h; z++) {
      ;(SOLID.test(p.part) ? solid : soft).set(key(x, y, z), i)
      ;[x, y, z].forEach((v, a) => { lo[a] = Math.min(lo[a], v); hi[a] = Math.max(hi[a], v) })
    }
  })
  const seen = placements.map(() => false)
  const air = new Set<string>()
  const stack: [number, number, number][] = [[lo[0] - 1, lo[1] - 1, lo[2] - 1]]
  while (stack.length) {
    const [x, y, z] = stack.pop()!
    if (x < lo[0] - 1 || y < lo[1] - 1 || z < lo[2] - 1 || x > hi[0] + 1 || y > hi[1] + 1 || z > hi[2] + 1) continue
    if ((opts.wall === '+y' && y > hi[1]) || (opts.wall === '-y' && y < lo[1]) || (opts.wall === '+x' && x > hi[0]) || (opts.wall === '-x' && x < lo[0])) continue
    const k = key(x, y, z)
    if (air.has(k)) continue
    const s = solid.get(k)
    if (s !== undefined) { seen[s] = true; continue }
    air.add(k)
    const t = soft.get(k)
    if (t !== undefined) seen[t] = true
    stack.push([x + 1, y, z], [x - 1, y, z], [x, y + 1, z], [x, y - 1, z], [x, y, z + 1], [x, y, z - 1])
  }
  return seen
}

export interface HollowOptions extends VisibleOptions {
  /** Pièces à garder quoi qu'il arrive (autour d'une accroche, par exemple). */
  keep?: (p: Placement) => boolean
  /** Part des tenons engagés à conserver à travers chaque plan horizontal (défaut 0,6). */
  strength?: number
  /**
   * Ne retire que le cœur : les pièces qui ne tiennent à aucune pièce visible. Chaque pièce visible garde alors
   * exactement les tenons qui la tenaient.
   */
  coreOnly?: boolean
}

/**
 * Retire les pièces cachées dont on peut se passer. Une pièce n'est retirée que si, sans elle :
 * - chaque pièce posée dessus garde au moins deux tenons d'appui (un pour une 1×1) ;
 * - aucune de ses voisines ne se retrouve tenue par un seul tenon ;
 * - ses voisines restent liées entre elles par un chemin court (elle n'était pas la seule à les tenir ensemble) ;
 * - chaque plan horizontal qu'elle traverse garde la part `strength` de ses tenons engagés.
 */
export function hollow(placements: Placement[], opts: HollowOptions = {}): { placements: Placement[]; removed: number } {
  const n = placements.length
  const seen = visible(placements, opts)
  const strength = opts.strength ?? 0.6
  // Liaisons par tenons : pour chaque pièce, les pièces du dessous et du dessus avec le nombre de tenons engagés.
  const studTop = new Map<string, number>()
  placements.forEach((p, i) => { const part = byId.get(p.part)!; for (const [a, b] of studCells(part, p.rot as Rot)) studTop.set(key(p.x + a, p.y + b, p.z + part.h), i) })
  const down: Map<number, number>[] = placements.map(() => new Map()), up: Map<number, number>[] = placements.map(() => new Map())
  const area: number[] = []
  placements.forEach((p, i) => {
    const part = byId.get(p.part)!, f = footprint(part, p.rot)
    area.push(f.w * f.d)
    const open = new Set(overhangCells(part, p.rot as Rot).map(([a, b]) => `${a},${b}`))
    for (let dx = 0; dx < f.w; dx++) for (let dy = 0; dy < f.d; dy++) {
      if (open.has(`${dx},${dy}`)) continue
      const j = studTop.get(key(p.x + dx, p.y + dy, p.z))
      if (j === undefined) continue
      down[i].set(j, (down[i].get(j) ?? 0) + 1)
      up[j].set(i, (up[j].get(i) ?? 0) + 1)
    }
  })
  const ground = Math.min(...placements.filter((p) => p.z >= 0).map((p) => p.z))
  const gone = new Set<number>()
  const sum = (m: Map<number, number>) => { let s = 0; for (const [j, c] of m) if (!gone.has(j)) s += c; return s }
  // Tenons engagés à travers chaque plan z.
  const cut = new Map<number, number>()
  placements.forEach((p, i) => { for (const c of down[i].values()) cut.set(p.z, (cut.get(p.z) ?? 0) + c) })
  const cut0 = new Map(cut)
  const top = (i: number) => placements[i].z + byId.get(placements[i].part)!.h
  const cand = placements.map((p, i) => i).filter((i) => !seen[i] && SOLID.test(placements[i].part) && !placements[i].part.startsWith('technic') && placements[i].step === undefined && !opts.keep?.(placements[i]))
  // Les plus enfouies d'abord : celles qui ne touchent aucune pièce visible.
  const buried = (i: number) => [...down[i].keys(), ...up[i].keys()].every((j) => !seen[j])
  if (opts.coreOnly) cand.splice(0, cand.length, ...cand.filter(buried))
  cand.sort((a, b) => Number(buried(b)) - Number(buried(a)) || area[a] - area[b])
  const removable = (i: number): boolean => {
    const p = placements[i]
    const ups = [...up[i].keys()].filter((j) => !gone.has(j)), downs = [...down[i].keys()].filter((j) => !gone.has(j))
    // Appui de ce qui est posé dessus.
    for (const j of ups) {
      const left = sum(down[j]) - up[i].get(j)!
      if (left < Math.min(2, area[j])) return false
    }
    // Aucune voisine tenue par un seul tenon.
    for (const j of [...ups, ...downs]) {
      const left = sum(down[j]) + sum(up[j]) - (up[i].get(j) ?? 0) - (down[i].get(j) ?? 0)
      if (left < 2 && !(area[j] === 1 && left === 1)) return false
    }
    // Les voisines restent liées par un chemin court.
    const around = [...ups, ...downs]
    if (around.length > 1) {
      const reach = new Set([around[0]])
      let frontier = [around[0]]
      for (let depth = 0; depth < 4 && frontier.length; depth++) {
        const next: number[] = []
        for (const a of frontier) for (const b of [...down[a].keys(), ...up[a].keys()]) if (b !== i && !gone.has(b) && !reach.has(b)) { reach.add(b); next.push(b) }
        frontier = next
      }
      if (around.some((j) => !reach.has(j))) return false
    }
    // Résistance des plans horizontaux.
    const lost = (z: number, m: Map<number, number>) => (cut.get(z) ?? 0) - sum(m) >= Math.min(cut0.get(z) ?? 0, Math.max(12, Math.ceil(strength * (cut0.get(z) ?? 0))))
    if (p.z > ground && !lost(p.z, down[i])) return false
    if (ups.length && !lost(top(i), up[i])) return false
    return true
  }
  for (let again = true; again; ) {
    again = false
    for (const i of cand) {
      if (gone.has(i) || !removable(i)) continue
      cut.set(placements[i].z, (cut.get(placements[i].z) ?? 0) - sum(down[i]))
      cut.set(top(i), (cut.get(top(i)) ?? 0) - sum(up[i]))
      gone.add(i)
      again = true
    }
  }
  void n
  return { placements: placements.filter((_, i) => !gone.has(i)), removed: gone.size }
}

export interface LatticeOptions extends VisibleOptions {
  keep?: (p: Placement) => boolean
  /** Couleur des pièces du treillis : une teinte à part, pour s'y repérer pendant le montage. */
  color: string
  /** Pas du motif, en tenons (défaut 4 : deux tenons pleins, deux vides). */
  period?: number
  /**
   * `croisé` (défaut) : nervures et poutres alternées d'un rang à l'autre, coupées à la forme de l'intérieur.
   * `piliers` : une seule pièce, la brique 2×4, empilée à pas fixe contre le mur ; rien là où elle n'entre pas entière.
   */
  pattern?: 'croisé' | 'piliers'
}

const LENGTHS = [8, 6, 4, 3, 2, 1]

/**
 * Remplace l'intérieur caché par un treillis régulier, d'une seule couleur : un rang sur deux, des nervures de deux
 * tenons de large perpendiculaires au mur, tous les `period` tenons ; l'autre rang, des poutres de deux tenons le
 * long du mur, qui coiffent et relient les nervures. Là où une pièce visible perdrait son appui, les cellules qui
 * la portaient sont rendues (des cales, de la même couleur). Rend aussi les pièces du treillis, pour les protéger
 * d'un redécoupage.
 */
export function lattice(placements: Placement[], opts: LatticeOptions): { placements: Placement[]; ribs: Placement[]; shims: Placement[]; removed: number } {
  const period = opts.period ?? 4
  const seen = visible(placements, opts)
  const inside = placements.map((p, i) => !seen[i] && /^brick_\d+x\d+$/.test(p.part) && p.step === undefined && p.z % 3 === 0 && !opts.keep?.(p))
  const others = placements.filter((_, i) => !inside[i])
  const gone = placements.filter((_, i) => inside[i])
  if (!gone.length) return { placements, ribs: [], shims: [], removed: 0 }
  const rects = (p: Placement) => { const f = footprint(byId.get(p.part)!, p.rot); return f }
  // Cellules de l'intérieur, par niveau.
  const room = new Map<number, Set<string>>()
  for (const p of gone) {
    const f = rects(p)
    const s = room.get(p.z) ?? new Set<string>()
    room.set(p.z, s)
    for (let x = p.x; x < p.x + f.w; x++) for (let y = p.y; y < p.y + f.d; y++) s.add(`${x},${y}`)
  }
  const ys = placements.filter((p) => p.step === undefined).flatMap((p) => [p.y, p.y + rects(p).d - 1])
  const back = opts.wall === '-y' ? Math.min(...ys) : Math.max(...ys)
  const mod = (v: number) => ((v % period) + period) % period
  /** Pave une bande de deux rangées (ou d'une seule, au bord) avec les briques les plus longues. */
  const strip = (cells: Set<string>, z: number, alongY: boolean, a0: number, out: Placement[]) => {
    // a : la coordonnée en travers de la bande (deux valeurs a0, a0+1), b : celle qui court le long.
    const has = (a: number, b: number) => cells.has(alongY ? `${a},${b}` : `${b},${a}`)
    const bs = [...cells].map((k) => k.split(',').map(Number)).filter(([x, y]) => { const a = alongY ? x : y; return a === a0 || a === a0 + 1 }).map(([x, y]) => (alongY ? y : x))
    if (!bs.length) return
    const put = (a: number, b: number, wide: number, len: number) => {
      const id = `brick_${Math.min(wide, len)}x${Math.max(wide, len)}`
      const part = byId.get(id)!
      const [w, d] = alongY ? [wide, len] : [len, wide]
      out.push({ part: id, color: opts.color, x: alongY ? a : b, y: alongY ? b : a, z, rot: (part.w === w && part.d === d ? 0 : 90) as Rot })
    }
    for (let b = Math.min(...bs); b <= Math.max(...bs); ) {
      const kind = (bb: number) => (has(a0, bb) ? 1 : 0) + (has(a0 + 1, bb) ? 2 : 0)
      const k = kind(b)
      if (!k) { b++; continue }
      let run = 1
      while (kind(b + run) === k) run++
      for (let left = run, at = b; left > 0; ) {
        const len = LENGTHS.find((l) => l <= left)!
        put(k === 2 ? a0 + 1 : a0, at, k === 3 ? 2 : 1, len)
        at += len
        left -= len
      }
      b += run
    }
  }
  let ribs: Placement[] = []
  if (opts.pattern === 'piliers') {
    const dir = opts.wall === '-y' ? 1 : -1
    for (const [z, cells] of room)
      for (const x0 of new Set([...cells].map((k) => Number(k.split(',')[0])).filter((x) => mod(x) === 0))) {
        const y0 = dir === -1 ? back - 3 : back
        let whole = true
        for (let x = x0; x < x0 + 2 && whole; x++) for (let y = y0; y < y0 + 4; y++) if (!cells.has(`${x},${y}`)) { whole = false; break }
        if (whole) ribs.push({ part: 'brick_2x4', color: opts.color, x: x0, y: y0, z, rot: 90 })
      }
  } else for (const [z, cells] of room) {
    const alongY = (z / 3) % 2 === 0
    const starts = new Set<number>()
    for (const k of cells) {
      const [x, y] = k.split(',').map(Number)
      const a = alongY ? x : y
      const m = alongY ? mod(a) : mod(back - a)
      if (m < 2) starts.add(alongY ? a - m : a + m - 1)
    }
    const kept = new Set([...cells].filter((k) => { const [x, y] = k.split(',').map(Number); return alongY ? mod(x) < 2 : mod(back - y) < 2 }))
    for (const a0 of starts) strip(kept, z, alongY, a0, ribs)
  }
  // Liaisons, appuis : on retire les pièces du treillis posées sur rien, puis on cale les pièces visibles.
  const key3 = (x: number, y: number, z: number) => `${x},${y},${z}`
  const studsOf = (list: Placement[]) => {
    const m = new Set<string>()
    for (const p of list) { const part = byId.get(p.part)!; for (const [a, b] of studCells(part, p.rot as Rot)) m.add(key3(p.x + a, p.y + b, p.z + part.h)) }
    return m
  }
  const heldCells = (p: Placement, studs: Set<string>) => {
    const part = byId.get(p.part)!, f = footprint(part, p.rot)
    const open = new Set(overhangCells(part, p.rot as Rot).map(([a, b]) => `${a},${b}`))
    const out: [number, number][] = []
    for (let dx = 0; dx < f.w; dx++) for (let dy = 0; dy < f.d; dy++) if (!open.has(`${dx},${dy}`) && studs.has(key3(p.x + dx, p.y + dy, p.z))) out.push([p.x + dx, p.y + dy])
    return out
  }
  const ground = Math.min(...placements.filter((p) => p.z >= 0).map((p) => p.z))
  const before = studsOf(placements)
  const need = new Map<Placement, number>()
  for (const p of others) if (p.step === undefined && p.z > ground) need.set(p, Math.min(2, heldCells(p, before).length))
  let shims: Placement[] = []
  for (let round = 0; round < 30; round++) {
    let changed = false
    let studs = studsOf([...others, ...ribs, ...shims])
    // Pièces du treillis sans appui : elles ne tiendraient que par le dessus.
    const firm = (p: Placement) => p.z === ground || heldCells(p, studs).length > 0
    const r2 = ribs.filter(firm)
    if (r2.length !== ribs.length) { ribs = r2; changed = true; studs = studsOf([...others, ...ribs, ...shims]) }
    const taken = new Set<string>()
    for (const p of [...ribs, ...shims]) { const f = rects(p); for (let x = p.x; x < p.x + f.w; x++) for (let y = p.y; y < p.y + f.d; y++) taken.add(key3(x, y, p.z)) }
    const add = new Map<number, Set<string>>()
    const give = (x: number, y: number, z: number) => {
      if (!room.get(z)?.has(`${x},${y}`) || taken.has(key3(x, y, z))) return false
      const s = add.get(z) ?? new Set<string>()
      add.set(z, s)
      s.add(`${x},${y}`)
      return true
    }
    // Pièces visibles qui ont perdu leur appui : on rend les cellules de l'intérieur qui étaient sous elles.
    for (const [p, n] of need) {
      if (heldCells(p, studs).length >= n) continue
      const f = rects(p)
      for (let x = p.x; x < p.x + f.w; x++) for (let y = p.y; y < p.y + f.d; y++) give(x, y, p.z - 3)
    }
    // Une cale doit elle-même reposer sur quelque chose : on rend la cellule du dessous, jusqu'à trouver un appui.
    const stuck: Placement[] = []
    for (const p of shims) if (!firm(p) && !give(p.x, p.y, p.z - 3) && !add.get(p.z - 3)?.has(`${p.x},${p.y}`)) stuck.push(p)
    if (stuck.length) { shims = shims.filter((p) => !stuck.includes(p)); changed = true }
    for (const [z, cells] of add) for (const k of cells) { const [x, y] = k.split(',').map(Number); shims.push({ part: 'brick_1x1', color: opts.color, x, y, z, rot: 0 }); changed = true }
    if (!changed) break
  }
  return { placements: [...others, ...ribs, ...shims], ribs, shims, removed: gone.length }
}
