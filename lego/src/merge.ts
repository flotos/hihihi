// Fusion de pièces voisines : deux pièces de même forme et de même couleur, côte à côte au même niveau, deviennent
// une seule pièce plus grande quand elle existe au catalogue dans cette couleur. Le volume, les couleurs et les
// tenons restent exactement les mêmes : seuls des joints disparaissent. Moins de pièces, moins de 1×1, et une
// structure au moins aussi liée (la pièce fusionnée tient à tout ce que tenaient les deux autres).
import { PARTS, footprint, isCommon, isCurrent, overhangCells, studCells, type Part, type Rot } from './catalog.ts'
import { findColor } from './colors.ts'
import type { Placement } from './model.ts'

/** Briques, plates et tuiles pleines : elles s'agrandissent dans les deux sens. */
const BOX = /^(brick|plate|tile)_\d+x\d+$/
/** Pentes : elles ne s'allongent que le long de leur arête (la largeur à rot 0). */
const WEDGE = /^(slope_45_2|cheese_1)x\d+(_inv)?$/

const byId = new Map(PARTS.map((p) => [p.id, p]))
const series = (id: string): string | null => {
  const box = BOX.exec(id)
  if (box) return box[1]
  const wedge = WEDGE.exec(id)
  return wedge ? `${wedge[1]}${wedge[2] ?? ''}` : null
}
const bySeries = new Map<string, Part[]>()
for (const p of PARTS) {
  const s = series(p.id)
  if (s) bySeries.set(s, [...(bySeries.get(s) ?? []), p])
}
/** Disponibilité d'une pièce dans une couleur : 3 = produite et courante, 0 = ni l'un ni l'autre. */
const rank = (id: string, rb: number) => (isCurrent(id, rb) ? 2 : 0) + (isCommon(id, rb) ? 1 : 0)
const cells = (list: [number, number][], p: Placement) => list.map(([i, j]) => `${p.x + i},${p.y + j}`).sort().join(' ')

/**
 * La pièce qui remplace `a` et `b`, ou null si elles ne se fusionnent pas. Une pièce `free` (qu'on ne voit pas)
 * prend la couleur de l'autre.
 */
function fuse(a: Placement, b: Placement, freeA = false, freeB = false): Placement | null {
  if (a.z !== b.z || a.step !== undefined || b.step !== undefined) return null
  if (a.color !== b.color && !freeA && !freeB) return null
  const color = a.color === b.color || freeB ? a.color : b.color
  const s = series(a.part)
  if (!s || s !== series(b.part)) return null
  const pa = byId.get(a.part)!, pb = byId.get(b.part)!
  if (pa.h !== pb.h) return null
  const fa = footprint(pa, a.rot), fb = footprint(pb, b.rot)
  // Côte à côte : un bord entier en commun.
  const alongX = a.y === b.y && fa.d === fb.d && (a.x + fa.w === b.x || b.x + fb.w === a.x)
  const alongY = a.x === b.x && fa.w === fb.w && (a.y + fa.d === b.y || b.y + fb.d === a.y)
  if (!alongX && !alongY) return null
  const box = BOX.test(a.part)
  if (!box) {
    // Deux pentes : même sens, et voisines le long de leur arête.
    if (a.rot !== b.rot) return null
    if ((a.rot === 0 || a.rot === 180) !== alongX) return null
  }
  const w = alongX ? fa.w + fb.w : fa.w, d = alongX ? fa.d : fa.d + fb.d
  const rb = findColor(color)!.rebrickable
  const need = Math.max(rank(a.part, findColor(a.color)!.rebrickable), rank(b.part, findColor(b.color)!.rebrickable))
  for (const part of bySeries.get(s)!) {
    for (const rot of (box ? [0, 90] : [a.rot]) as Rot[]) {
      const f = footprint(part, rot)
      if (f.w !== w || f.d !== d || part.h !== pa.h || rank(part.id, rb) < need) continue
      const m: Placement = { part: part.id, color, x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), z: a.z, rot }
      // Mêmes tenons et mêmes porte-à-faux qu'avant : la fusion ne change rien à ce qui s'accroche.
      const same = (of: (p: Part, r: Rot) => [number, number][]) =>
        cells(of(part, rot), m) === [cells(of(pa, a.rot), a), cells(of(pb, b.rot), b)].join(' ').split(' ').filter(Boolean).sort().join(' ')
      if (same(studCells) && same(overhangCells)) return m
    }
  }
  return null
}

/**
 * Fusionne tant que c'est possible, en commençant par faire disparaître les plus petites pièces.
 * `keep` protège des pièces (elles ne sont ni fusionnées ni absorbées) ; `free` désigne celles qu'on ne voit pas :
 * elles prennent la couleur de la voisine avec laquelle elles fusionnent. Rend la nouvelle liste, dans l'ordre d'origine.
 */
export function mergeParts(placements: Placement[], keep: (p: Placement) => boolean = () => false, free: (p: Placement) => boolean = () => false): { placements: Placement[]; merged: number } {
  const list: (Placement | null)[] = [...placements]
  const loose = new Set(placements.filter(free))
  const area = (p: Placement) => { const part = byId.get(p.part)!; return part.w * part.d }
  let merged = 0
  for (;;) {
    let best: { i: number; j: number; m: Placement; small: number; big: number } | null = null
    const levels = new Map<number, number[]>()
    list.forEach((p, i) => { if (p && series(p.part) && !keep(p)) levels.set(p.z, [...(levels.get(p.z) ?? []), i]) })
    for (const ids of levels.values())
      for (let u = 0; u < ids.length; u++)
        for (let v = u + 1; v < ids.length; v++) {
          const a = list[ids[u]]!, b = list[ids[v]]!
          const m = fuse(a, b, loose.has(a), loose.has(b))
          if (!m) continue
          const small = Math.min(area(a), area(b)), big = area(m)
          if (!best || small < best.small || (small === best.small && big > best.big)) best = { i: ids[u], j: ids[v], m, small, big }
        }
    if (!best) break
    if (loose.has(list[best.i]!) && loose.has(list[best.j]!)) loose.add(best.m)
    list[best.i] = best.m
    list[best.j] = null
    merged++
  }
  return { placements: list.filter((p): p is Placement => p !== null), merged }
}

/** Trois plates identiques empilées, de même couleur, deviennent une brique : même volume, deux pièces de moins. */
export function stackPlates(placements: Placement[], keep: (p: Placement) => boolean = () => false): { placements: Placement[]; merged: number } {
  const list: (Placement | null)[] = [...placements]
  const at = new Map<string, number>()
  const sig = (p: Placement, z: number) => `${p.part}|${p.color}|${p.x},${p.y},${z}|${byId.get(p.part)!.w === byId.get(p.part)!.d ? 0 : p.rot % 180}`
  list.forEach((p, i) => { if (p && /^plate_\d+x\d+$/.test(p.part) && p.step === undefined && !keep(p)) at.set(sig(p, p.z), i) })
  let merged = 0
  for (const [, i] of [...at].sort((u, v) => list[u[1]]!.z - list[v[1]]!.z)) {
    const p = list[i]
    if (!p) continue
    const j = at.get(sig(p, p.z + 1)), k = at.get(sig(p, p.z + 2))
    if (j === undefined || k === undefined || !list[j] || !list[k]) continue
    const brick = byId.get(p.part.replace('plate_', 'brick_'))
    const rb = findColor(p.color)!.rebrickable
    if (!brick || brick.h !== 3 || rank(brick.id, rb) < rank(p.part, rb)) continue
    list[i] = { ...p, part: brick.id }
    list[j] = list[k] = null
    merged++
  }
  return { placements: list.filter((p): p is Placement => p !== null), merged }
}

// ---------------------------------------------------------------------------------------------- redécoupage

interface Rect { x: number; y: number; w: number; d: number }

/** Tous les pavages d'un ensemble de cellules par des rectangles de tailles permises (au plus `cap`). */
function tilings(cellSet: Set<string>, sizes: [number, number][], cap: number): Rect[][] {
  const order = [...cellSet].map((k) => k.split(',').map(Number) as [number, number]).sort((a, b) => a[1] - b[1] || a[0] - b[0])
  const out: Rect[][] = []
  const used = new Set<string>()
  const cur: Rect[] = []
  const walk = (from: number) => {
    if (out.length >= cap) return
    while (from < order.length && used.has(`${order[from][0]},${order[from][1]}`)) from++
    if (from === order.length) return void out.push([...cur])
    // La première cellule libre (dans l'ordre des rangées) est forcément le coin d'une pièce.
    const [x, y] = order[from]
    for (const [w, d] of sizes) {
      const ks: string[] = []
      for (let j = 0; j < d && ks.length === j * w; j++) for (let i = 0; i < w; i++) {
        const k = `${x + i},${y + j}`
        if (!cellSet.has(k) || used.has(k)) break
        ks.push(k)
      }
      if (ks.length !== w * d) continue
      for (const k of ks) used.add(k)
      cur.push({ x, y, w, d })
      walk(from + 1)
      cur.pop()
      for (const k of ks) used.delete(k)
    }
  }
  walk(0)
  return out
}

/**
 * Redécoupe les petites pièces pleines (1×1 et 1×2) avec leurs voisines de même couleur, au même niveau, en
 * pièces plus grandes : d'abord moins de 1×1, puis moins de pièces. Le volume et les couleurs ne changent pas.
 * Un redécoupage n'est retenu que s'il ne défait rien : tout ce qui était relié à travers les pièces d'origine
 * le reste, aucune pièce de plus n'est tenue par un seul tenon ou posée sans appui.
 */
export function retile(placements: Placement[], keep: (p: Placement) => boolean = () => false): { placements: Placement[]; changed: number } {
  let list = [...placements]
  let changed = 0
  const key = (x: number, y: number, z: number) => `${x},${y},${z}`
  for (let pass = 0; pass < 6; pass++) {
    let progress = false
    // Index : cellule occupée, tenon sous un plan, dessous emboîtable au-dessus d'un plan.
    let occ = new Map<string, number>(), studTop = new Map<string, number>(), under = new Map<string, number>()
    const index = () => {
      occ = new Map(); studTop = new Map(); under = new Map()
      list.forEach((p, i) => {
        const part = byId.get(p.part)!, f = footprint(part, p.rot)
        for (let dx = 0; dx < f.w; dx++) for (let dy = 0; dy < f.d; dy++) for (let dz = 0; dz < part.h; dz++) occ.set(key(p.x + dx, p.y + dy, p.z + dz), i)
        for (const [i2, j] of studCells(part, p.rot)) studTop.set(key(p.x + i2, p.y + j, p.z + part.h), i)
        const open = new Set(overhangCells(part, p.rot).map(([a, b]) => `${a},${b}`))
        for (let dx = 0; dx < f.w; dx++) for (let dy = 0; dy < f.d; dy++) if (!open.has(`${dx},${dy}`)) under.set(key(p.x + dx, p.y + dy, p.z), i)
      })
    }
    index()
    const small = (p: Placement) => { const m = BOX.exec(p.part); const part = byId.get(p.part)!; return !!m && part.w * part.d <= 2 && p.step === undefined && !keep(p) }
    for (let t = 0; t < list.length; t++) {
      const p = list[t]
      if (!small(p)) continue
      const fam = BOX.exec(p.part)![1], part = byId.get(p.part)!, f = footprint(part, p.rot), h = part.h
      const near = new Set<number>()
      for (let dx = 0; dx < f.w; dx++) for (let dy = 0; dy < f.d; dy++)
        for (const [ex, ey] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const q = occ.get(key(p.x + dx + ex, p.y + dy + ey, p.z))
          if (q === undefined || q === t) continue
          const o = list[q]
          if (o.z === p.z && o.color === p.color && BOX.exec(o.part)?.[1] === fam && o.step === undefined && !keep(o)) near.add(q)
        }
      const ns = [...near]
      const groups: number[][] = [...ns.map((a) => [t, a]), ...ns.flatMap((a, i) => ns.slice(i + 1).map((b) => [t, a, b]))]
      const rb = findColor(p.color)!.rebrickable
      // Ce que touche une cellule : la pièce dont elle coiffe un tenon, celle qui coiffe le sien.
      const below = (x: number, y: number) => (p.z === 0 ? -1 : studTop.get(key(x, y, p.z)))
      const above = (x: number, y: number) => (fam === 'tile' ? undefined : under.get(key(x, y, p.z + h)))
      const grade = (rects: Rect[]) => {
        // Pour chaque pièce : ses appuis, ses voisines du dessus. Puis ce que le lot relie.
        let loose = 0, weak = 0, bonds = 0
        const sets: Set<number>[] = []
        for (const r of rects) {
          const ext = new Set<number>()
          let held = 0
          for (let i = 0; i < r.w; i++) for (let j = 0; j < r.d; j++) {
            const b = below(r.x + i, r.y + j), a = above(r.x + i, r.y + j)
            if (b !== undefined) { held++; ext.add(b) }
            if (a !== undefined) ext.add(a)
          }
          if (!ext.size) return null
          if (!held) loose++
          else if (r.w * r.d > 1 && held < 2) weak++
          bonds += ext.size
          sets.push(ext)
        }
        return { loose, weak, bonds, sets }
      }
      let best: { group: number[]; rects: Rect[]; ones: number; bonds: number } | null = null
      for (const group of groups) {
        const olds = group.map((i) => list[i])
        const oldRects: Rect[] = olds.map((o) => { const fo = footprint(byId.get(o.part)!, o.rot); return { x: o.x, y: o.y, w: fo.w, d: fo.d } })
        const cellSet = new Set<string>()
        for (const r of oldRects) for (let i = 0; i < r.w; i++) for (let j = 0; j < r.d; j++) cellSet.add(`${r.x + i},${r.y + j}`)
        if (cellSet.size > 24) continue
        const need = Math.max(...olds.map((o) => rank(o.part, rb)))
        const sizes = bySeries.get(fam)!.filter((q) => q.h === h && rank(q.id, rb) >= need).flatMap((q) => (q.w === q.d ? [[q.w, q.d]] : [[q.w, q.d], [q.d, q.w]]) as [number, number][])
        const was = grade(oldRects)
        if (!was) continue
        const ones0 = oldRects.filter((r) => r.w * r.d === 1).length
        for (const rects of tilings(cellSet, sizes, 4000)) {
          const ones = rects.filter((r) => r.w * r.d === 1).length
          if (!(ones < ones0 || (ones === ones0 && rects.length < oldRects.length))) continue
          if (best && (ones - ones0 > best.ones || (ones - ones0 === best.ones && rects.length - oldRects.length >= best.rects.length - best.group.length))) {
            // pas mieux que le meilleur déjà trouvé, à liaisons près
            if (!(ones - ones0 === best.ones && rects.length - oldRects.length === best.rects.length - best.group.length)) continue
          }
          const now = grade(rects)
          if (!now || now.loose > was.loose || now.weak > was.weak) continue
          // Rien de défait : ce que reliait chaque pièce d'origine reste relié par le nouveau lot.
          const link = new Map<number, number>()
          const root = (a: number): number => { let r = a; while (link.get(r) !== undefined && link.get(r) !== r) r = link.get(r)!; return r }
          for (const s of now.sets) { const [first, ...rest] = [...s]; for (const o of rest) link.set(root(o), root(first)) }
          if (!was.sets.every((s) => new Set([...s].map(root)).size <= 1)) continue
          const gain = ones - ones0
          if (!best || gain < best.ones || (gain === best.ones && (rects.length - oldRects.length < best.rects.length - best.group.length || (rects.length - oldRects.length === best.rects.length - best.group.length && now.bonds > best.bonds))))
            best = { group, rects, ones: gain, bonds: now.bonds }
        }
      }
      if (!best) continue
      const fresh: Placement[] = best.rects.map((r) => {
        const q = bySeries.get(fam)!.find((c) => c.h === h && ((c.w === r.w && c.d === r.d) || (c.w === r.d && c.d === r.w)))!
        return { part: q.id, color: p.color, x: r.x, y: r.y, z: p.z, rot: (q.w === r.w && q.d === r.d ? 0 : 90) as Rot }
      })
      const gone = new Set(best.group)
      const at = Math.min(...best.group)
      list = list.flatMap((q, i) => (i === at ? fresh : gone.has(i) ? [] : [q]))
      changed++
      progress = true
      index()
      t = at - 1 // la liste a changé à partir d'ici ; la passe suivante revoit ce qui précède
    }
    if (!progress) break
  }
  return { placements: list, changed }
}
