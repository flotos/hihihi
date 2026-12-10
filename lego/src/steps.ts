// Étapes de notice : une croissance gloutonne sur le graphe des tenons.
// Une étape n'est pas une couche : c'est un petit lot de pièces voisines, chacune pressée sur ce
// qui est déjà monté. Synthèse et sources : reports/Étapes de notice LEGO.md.
import { findPart, footprint, studCells, underCells } from './catalog.ts'
import type { Model, Placement } from './model.ts'

export interface StepOptions {
  /** Nombre maximal de pièces par étape (défaut 10). La première étape pose une seule pièce. */
  maxParts?: number
  /** Nombre maximal de références différentes (pièce + couleur) par étape (défaut 5). */
  maxKinds?: number
  /** Écart maximal, en tenons, entre une pièce et le reste de son étape (défaut 3). */
  maxGap?: number
  /** Couches empilées dans une même étape, au plus (défaut 3 ; 1 = rien ne se pose sur une pièce de l'étape). */
  maxStack?: number
  /** Taille maximale d'une étape qui empile ses pièces (défaut 6). */
  maxStackParts?: number
}

/** Emprise au sol : [x min, y min, x max, y max], bornes comprises. */
type Box = readonly [number, number, number, number]
const gap = (a: Box, b: Box) => Math.max(a[0] - b[2], b[0] - a[2], a[1] - b[3], b[1] - a[3], 0)
const union = (a: Box, b: Box): Box => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]
const key = (x: number, y: number, z: number) => `${x},${y},${z}`

interface Graph {
  P: Placement[]
  /** Pièces sur lesquelles la pièce s'emboîte (dessous) et pièces emboîtées sur elle (dessus). */
  lower: number[][]
  upper: number[][]
  /** Nombre de paires tenon/creux engagées avec chaque voisine, dans les deux sens. */
  pairs: Map<number, number>[]
  /** Voisines par les tenons, dessous et dessus confondus. */
  adj: number[][]
  /** Pièces plus basses dans la colonne de l'emprise, hors pièces accrochées par-dessous. */
  cover: number[][]
  box: Box[]
  /** Surface de l'emprise, en tenons. */
  area: number[]
  /** Niveau du sol : le z le plus bas, hors pièces suspendues sous le modèle (z < 0). */
  ground: number
  /** Sans étape imposée. */
  free: boolean[]
  /** Accrochée par-dessous : aucune chaîne de tenons ne la fait reposer sur le sol. */
  hangs: boolean[]
  /**
   * Partie de chaque pièce, une fois tenu compte de ce qui la porte : jamais avant la partie d'une pièce qui
   * doit être posée avant elle. Une partie se monte donc d'une traite.
   */
  group: number[]
}

function studGraph(model: Model): Graph {
  const P = model.placements
  const parts = P.map((p) => findPart(p.part))
  const studs = new Map<string, number>()
  P.forEach((p, i) => {
    const part = parts[i]
    if (part) for (const [a, b] of studCells(part, p.rot)) studs.set(key(p.x + a, p.y + b, p.z + part.h), i)
  })
  const lower = P.map(() => new Set<number>())
  const upper = P.map(() => new Set<number>())
  const pairs = P.map(() => new Map<number, number>())
  P.forEach((p, i) => {
    const part = parts[i]
    if (!part) return
    for (const [dx, dy] of underCells(part, p.rot)) {
      const u = studs.get(key(p.x + dx, p.y + dy, p.z))
      if (u === undefined || u === i) continue
      lower[i].add(u)
      upper[u].add(i)
      pairs[i].set(u, (pairs[i].get(u) ?? 0) + 1)
      pairs[u].set(i, (pairs[u].get(i) ?? 0) + 1)
    }
  })
  const box = P.map((p, i): Box => {
    const fp = parts[i] ? footprint(parts[i]!, p.rot) : { w: 1, d: 1 }
    return [p.x, p.y, p.x + fp.w - 1, p.y + fp.d - 1]
  })
  const free = P.map((p) => p.step === undefined)
  const levels = (keep: (p: Placement, i: number) => boolean) => P.filter(keep).map((p) => p.z)
  const candidates = [levels((p, i) => free[i] && p.z >= 0), levels((p) => p.z >= 0), levels(() => true)]
  const ground = Math.min(...(candidates.find((l) => l.length) ?? [0]))

  // Repose sur le sol : atteinte depuis une pièce au sol en ne montant que de tenon en creux.
  const rooted = P.map((p, i) => free[i] && p.z === ground)
  const stack = rooted.flatMap((r, i) => (r ? [i] : []))
  while (stack.length)
    for (const n of upper[stack.pop()!]) if (free[n] && !rooted[n]) { rooted[n] = true; stack.push(n) }
  const hangs = P.map((_, i) => free[i] && !rooted[i])

  const columns = new Map<string, number[]>()
  const cells = (i: number, visit: (k: string) => void) => {
    for (let x = box[i][0]; x <= box[i][2]; x++) for (let y = box[i][1]; y <= box[i][3]; y++) visit(`${x},${y}`)
  }
  P.forEach((_, i) => {
    if (free[i] && !hangs[i]) cells(i, (k) => (columns.get(k) ?? columns.set(k, []).get(k)!).push(i))
  })
  const cover = P.map((p, i) => {
    const below = new Set<number>()
    if (free[i]) cells(i, (k) => { for (const c of columns.get(k) ?? []) if (P[c].z < p.z) below.add(c) })
    return [...below]
  })
  // Parties : une pièce vient au plus tôt avec la dernière des pièces qui doivent la précéder (ce qui est plus
  // bas dans sa colonne, ce sur quoi elle s'emboîte ; pour une pièce accrochée par-dessous, celle qui la tient).
  const group = P.map((p) => p.group ?? -Infinity)
  const order = P.map((_, i) => i).sort((a, b) => Number(hangs[a]) - Number(hangs[b]) || P[a].z - P[b].z)
  for (const i of order) {
    if (!free[i]) continue
    const before = hangs[i] ? [...lower[i], ...upper[i]].filter((n) => !hangs[n]) : [...cover[i], ...lower[i]]
    for (const n of before) if (free[n] && group[n] > group[i]) group[i] = group[n]
  }
  const first = Math.min(...group.filter((v, i) => free[i] && v > -Infinity), 0)
  for (let i = 0; i < group.length; i++) if (group[i] === -Infinity) group[i] = first
  return {
    P, pairs, cover, box, ground, free, hangs, group,
    lower: lower.map((s) => [...s]),
    upper: upper.map((s) => [...s]),
    adj: pairs.map((m) => [...m.keys()]),
    area: box.map((b) => (b[2] - b[0] + 1) * (b[3] - b[1] + 1)),
  }
}

/** Rang d'une pièce candidate : 0 = pas encore posable, puis par ordre de préférence. */
const HANGING = 1 // accrochée sous une pièce posée : avec elle, ou juste après
const LINKED = 2 // tenue par un tenon de ce qui est déjà monté
const BRIDGE = 3 // à cheval : elle arrive avec les pièces qu'elle relie par-dessous au reste du montage
const LOOSE = 4 // posée au sol, reliée à rien : la toute première pièce, ou faute de mieux
type Rule = { rank: (i: number, step: Set<number>) => number; live: (i: number) => boolean; flat?: boolean }

function plan(g: Graph, opts: StepOptions): { steps: number[][]; forced: Set<number> } {
  const { maxParts = 10, maxKinds = 5, maxGap = 3, maxStack = 3, maxStackParts = 6 } = opts
  const { P, box } = g
  const kind = (i: number) => `${P[i].part}|${P[i].color}`
  /** Posé avant l'étape en cours. */
  const placed = new Set<number>()
  const steps: number[][] = []
  let last: Box | null = null
  /** Pièces plus basses dans la colonne et pas encore posées : tant qu'il en reste, la pièce attend. */
  const blockers = g.cover.map((list) => list.length)
  const above: number[][] = P.map(() => [])
  g.cover.forEach((list, i) => { for (const c of list) above[c].push(i) })
  // À égalité : la plus à gauche, puis la plus au fond (la façade des rendus est du côté y min).
  const leftmost = (a: number, b: number) => P[a].x - P[b].x || P[b].y - P[a].y || P[a].z - P[b].z || a - b

  const pending = new Set(P.flatMap((_, i) => (g.free[i] ? [i] : [])))
  const capOf = () => (steps.length ? maxParts : Math.min(3, maxParts)) // fondation : trois pièces au plus
  /**
   * Les pièces pas encore posées qui se trouvent sous `i`, de proche en proche, si `i` peut les amener
   * avec elle dans une étape de `room` pièces : aucune ne se poserait seule, et le lot tient au montage.
   * C'est ainsi qu'arrive une pièce du premier niveau : avec la pièce à cheval qui la relie au reste,
   * jamais posée seule à côté.
   */
  const carried = (i: number, step: Set<number>, room: number): number[] | null => {
    const lot = new Set<number>([i])
    const stack = [i]
    while (stack.length)
      for (const c of g.cover[stack.pop()!]) {
        if (placed.has(c) || lot.has(c)) continue
        if (step.has(c) || !pending.has(c) || lot.size >= room) return null
        if (!blockers[c] && g.lower[c].some((n) => placed.has(n))) return null // elle se pose seule, d'abord
        lot.add(c)
        stack.push(c)
      }
    if (new Set([...lot].map(kind)).size > maxKinds) return null
    // Tout le lot doit tenir, par les tenons, à ce qui est déjà monté.
    const held = [...lot].filter((m) => g.adj[m].some((n) => placed.has(n)))
    const seen = new Set(held)
    while (held.length) for (const n of g.adj[held.pop()!]) if (lot.has(n) && !seen.has(n)) { seen.add(n); held.push(n) }
    if (seen.size < lot.size) return null
    lot.delete(i)
    return [...lot]
  }

  /** Compose une étape parmi `pending` : une première pièce, puis ses voisines, sous les plafonds. */
  const compose = (pending: Set<number>, rule: Rule): boolean => {
    const step = new Set<number>()
    const ranks = new Map<number, number>()
    for (const i of pending) {
      const r = rule.rank(i, step)
      if (r) ranks.set(i, r)
    }
    if (!ranks.size) return false
    // Une pièce posée libre au sol : seulement s'il n'y a rien d'autre à poser, et seule dans son étape.
    const anchored = [...ranks.values()].some((r) => r !== LOOSE)
    for (const [i, r] of ranks) if (r === LOOSE && anchored) ranks.delete(i)
    // Première pièce : près de l'étape précédente et bas, deux tenons d'écart valant un rang de hauteur.
    const lowest = Math.min(...[...ranks.keys()].map((i) => P[i].z))
    const cost = (i: number) => (ranks.get(i) === HANGING ? -1 : (last ? gap(box[i], last) : 0) + (2 * (P[i].z - lowest)) / 3)
    const seed = [...ranks.keys()].reduce((a, b) => (cost(b) - cost(a) || leftmost(b, a)) < 0 ? b : a)
    let around = box[seed]
    const kinds = new Set<string>()
    const cap = capOf()
    /** Ajoute la pièce, et d'abord celles qu'elle amène dessous ; faux si le lot ne tient plus dans l'étape. */
    const add = (i: number): boolean => {
      const lot = ranks.get(i) === BRIDGE ? carried(i, step, cap - step.size) : []
      ranks.delete(i)
      if (!lot) return false
      const all = [...lot, i]
      if (step.size && new Set([...kinds, ...all.map(kind)]).size > maxKinds) return false
      for (const m of all) {
        step.add(m)
        ranks.delete(m)
        kinds.add(kind(m))
        around = union(around, box[m])
      }
      return true
    }
    const loose = ranks.get(seed) === LOOSE
    // Un seul niveau par étape : les voisines se posent à la hauteur de la première pièce (une pièce à cheval
    // amène ce qu'elle couvre, une pièce pendue suit celle qui la tient). L'image n'a qu'une hauteur à montrer.
    const level = P[seed].z
    add(seed)
    if (loose) ranks.clear()
    const refused = new Set<number>() // lots qui ne tiennent pas dans cette étape
    while (step.size < cap && !loose) {
      for (const i of pending) {
        if (step.has(i) || ranks.has(i) || refused.has(i) || !rule.live(i)) continue
        const r = rule.rank(i, step)
        if (r && r !== LOOSE) ranks.set(i, r)
      }
      let next = -1
      let best = [0, 0]
      for (const [i, r] of ranks) {
        if (r !== BRIDGE && !kinds.has(kind(i)) && kinds.size >= maxKinds) continue
        if (rule.flat && r !== HANGING && P[i].z !== level) continue
        const d = gap(box[i], around)
        if (d > maxGap) continue
        if (next < 0 || (r - best[0] || d - best[1] || P[i].z - P[next].z || leftmost(i, next)) < 0) { next = i; best = [r, d] }
      }
      if (next < 0) break
      if (!add(next)) refused.add(next)
    }
    if (!step.size) return false
    for (const i of step) {
      placed.add(i)
      pending.delete(i)
      for (const a of above[i]) blockers[a]--
    }
    steps.push([...step])
    last = around
    return true
  }

  // Pièces sans étape imposée : rien ne se glisse sous du posé, et le montage reste d'un seul bloc. Une
  // pièce se presse sur ce qui est déjà monté ; seule une pièce à cheval amène avec elle ce qu'elle couvre.
  const strict: Rule = {
    flat: true,
    live: (i) => g.hangs[i] || blockers[i] > 0,
    rank: (i, step) => {
      if (g.hangs[i]) return !blockers[i] && g.adj[i].some((n) => placed.has(n) || step.has(n)) ? HANGING : 0
      if (blockers[i]) return carried(i, step, capOf() - step.size) ? BRIDGE : 0
      if (g.lower[i].some((n) => placed.has(n))) return LINKED
      return P[i].z === g.ground ? LOOSE : 0
    },
  }
  // Repli (modèle à corriger) : une accroche dans n'importe quel sens, sans regarder ce qui couvre.
  const anyLink: Rule = { live: () => false, rank: (i) => (g.adj[i].some((n) => placed.has(n)) ? LINKED : 0) }
  // Étapes imposées (accessoire suspendu) : un sous-ensemble qui se monte de proche en proche.
  const chained: Rule = { live: () => true, rank: (i, step) => (g.adj[i].some((n) => placed.has(n) || step.has(n)) ? LINKED : 0) }

  // Parties : on ne pose que des pièces de la partie en cours, la plus petite qui ait encore de quoi faire.
  // On ne passe à la suivante que lorsqu'elle est finie, ou que rien n'y tient encore au montage.
  let limit = Infinity
  const gated = (rule: Rule): Rule => ({ flat: rule.flat, live: (i) => g.group[i] <= limit && rule.live(i), rank: (i, step) => (g.group[i] <= limit ? rule.rank(i, step) : 0) })
  const none = new Set<number>()
  const open = () => {
    const levels = [...new Set([...pending].map((i) => g.group[i]))].sort((a, b) => a - b)
    for (const level of levels) {
      limit = level
      for (const i of pending) if (g.group[i] <= level) { const r = strict.rank(i, none); if (r && r !== LOOSE) return }
    }
    limit = Infinity
  }
  const forced = new Set<number>()
  while (pending.size) {
    open()
    if (compose(pending, gated(strict))) continue
    limit = Infinity
    if (compose(pending, strict)) continue
    if (!compose(pending, anyLink)) break
    for (const i of steps[steps.length - 1]) forced.add(i)
  }
  // Fondation : une brique seule sur la table ne dit rien, et l'étape suivante en pose alors plusieurs d'un coup
  // sous la pièce qui les relie. Les pièces du sol que cette pièce amène passent donc à la première étape, posées
  // côte à côte (trois au plus, flanc contre flanc) ; l'étape 2 les coiffe et n'est jamais regroupée avec la suite.
  if (steps.length > 1 && steps[0].length === 1 && !forced.has(steps[0][0])) {
    const beside = (a: Box, b: Box) => { const dx = Math.max(a[0] - b[2], b[0] - a[2]), dy = Math.max(a[1] - b[3], b[1] - a[3]); return (dx === 1 && dy <= 0) || (dy === 1 && dx <= 0) }
    const low = steps[1].filter((i) => P[i].z === g.ground && !g.hangs[i] && !g.lower[i].some((n) => g.free[n]))
    const base = [...steps[0]]
    for (let grown = true; grown; ) {
      grown = false
      for (const i of low) if (!base.includes(i) && base.length < 3 && base.some((n) => beside(box[n], box[i]))) { base.push(i); grown = true }
    }
    const rest = steps[1].filter((i) => !base.includes(i))
    if (base.length > 1 && rest.length && base.length === low.length + 1) steps.splice(0, 2, base, rest)
  }
  const founded = steps[0]?.length > 1 ? 3 : 2
  // Deux étapes qui se suivent n'en font qu'une quand elles tiennent sous les plafonds, restent voisines et sont
  // de la même partie. Si la seconde se pose sur la première (une colonne étroite, une patte qui monte), le lot
  // reste petit : `maxStackParts` pièces sur `maxStack` couches au plus, pour que l'image reste lisible ; des piles
  // de plates de même emprise (des 1×1 l'une sur l'autre) peuvent en compter davantage, jusqu'à `maxParts`.
  const partOf = (step: number[]) => Math.max(...step.map((i) => g.group[i]))
  /** Pièces posées à une autre hauteur que le niveau principal de l'étape (hors pièces pendues). */
  const offLevel = (step: number[]) => {
    const count = new Map<number, number>()
    for (const i of step) if (!g.hangs[i]) count.set(P[i].z, (count.get(P[i].z) ?? 0) + 1)
    const all = [...count.values()]
    return all.reduce((x, y) => x + y, 0) - Math.max(0, ...all)
  }
  const boxOf = (step: number[]) => step.map((i) => box[i]).reduce(union)
  /**
   * Des piles de pièces minces : tout ce qui se pose sur une pièce du lot est une plate ou une tuile posée sur une
   * plate de même emprise (trois plates 1×1 l'une sur l'autre, pour des rayures), et les pieds des piles sont au
   * même niveau à une ou deux pièces près. L'image se lit pile par pile.
   */
  const thin = (i: number) => findPart(P[i].part)!.h === 1
  const piled = (step: number[]) => {
    const inside = new Set(step)
    const under = (i: number) => (g.hangs[i] ? [] : [...g.cover[i], ...g.lower[i]].filter((n) => inside.has(n)))
    return step.every((i) => under(i).every((n) => thin(i) && thin(n) && box[i].every((v, k) => v === box[n][k]))) && offLevel(step.filter((i) => !under(i).length)) <= 2
  }
  const layers = (step: number[]) => {
    const inside = new Set(step), depth = new Map<number, number>()
    const of = (i: number): number => {
      if (!depth.has(i)) depth.set(i, 1 + Math.max(0, ...[...g.cover[i], ...g.lower[i]].filter((n) => inside.has(n) && !g.hangs[i]).map(of)))
      return depth.get(i)!
    }
    return Math.max(...step.map(of))
  }
  for (let k = founded; k < steps.length; ) {
    const a = steps[k - 1], b = steps[k]
    const both = [...a, ...b]
    // Une image, une hauteur de pose : tout au même niveau, à une ou deux pièces près (une pièce posée dessus,
    // une cale dessous). Seul un petit lot peut monter davantage : une colonne étroite, une patte.
    const fits = both.length <= maxParts
      && new Set(both.map(kind)).size <= maxKinds
      && !both.some((i) => forced.has(i))
      && partOf(a) === partOf(b)
      && gap(boxOf(a), boxOf(b)) <= maxGap
      && layers(both) <= maxStack
      && (offLevel(both) <= 2 || both.length <= maxStackParts || piled(both))
    if (fits) steps.splice(k - 1, 2, both)
    else k++
  }
  const imposed = new Map<number, number[]>()
  P.forEach((p, i) => {
    if (p.step !== undefined) (imposed.get(p.step) ?? imposed.set(p.step, []).get(p.step)!).push(i)
  })
  for (const [, list] of [...imposed].sort((a, b) => a[0] - b[0])) {
    for (const i of list) pending.add(i)
    while (compose(pending, chained)) for (const i of steps[steps.length - 1]) if (g.free[i]) forced.add(i)
  }
  // Ce qui n'est relié à rien (modèle invalide) part dans une dernière étape.
  if (pending.size) {
    for (const i of pending) forced.add(i)
    steps.push([...pending])
  }
  return { steps, forced }
}

const inOrder = (a: Placement, b: Placement) => a.z - b.z || a.y - b.y || a.x - b.x

/**
 * Partie effective de chaque pièce (dans l'ordre de `model.placements`) : celle qu'elle déclare, repoussée s'il
 * le faut à la partie d'une pièce qui doit être posée avant elle.
 */
export function stepGroups(model: Model): number[] {
  return studGraph(model).group
}

/**
 * Découpe le montage en étapes de notice. Une étape n'est pas une couche : c'est une poignée de
 * pièces voisines (dix au plus, de cinq références au plus) que l'on presse sur ce qui est déjà monté.
 *
 * - Le montage reste d'un seul bloc : la première étape pose une seule pièce au sol, et toute pièce
 *   ajoutée ensuite tient par un tenon à ce qui est déjà monté. Deux morceaux qui ne se tiennent pas
 *   ne sont jamais posés dans la même étape.
 * - Une pièce se presse sur une pièce posée AVANT l'étape, une fois posé tout ce qui se trouve plus bas
 *   dans sa colonne : une étape n'empile pas ses pièces, et rien ne se glisse sous une pièce posée.
 * - Exception, la pièce à cheval : elle amène avec elle les pièces qu'elle couvre et qui ne tenaient
 *   encore à rien (une brique du premier niveau, une petite colonne), reliées au montage par elle.
 * - Une pièce accrochée par-dessous (une griffe sous une patte) entre avec la pièce qui la tient,
 *   ou juste après.
 * - Chaque étape commence près de la précédente, au plus bas, puis grossit de proche en proche en
 *   préférant les pièces simplement pressées aux pièces à cheval. Une pièce n'est posée libre au sol que
 *   s'il n'y a rien d'autre à poser (un îlot que rien ne peut relier dans une seule étape).
 * - Les pièces à étape imposée (`step`, un accessoire suspendu) viennent après toutes les autres.
 */
export function buildSteps(model: Model, opts: StepOptions = {}): Placement[][] {
  const g = studGraph(model)
  return plan(g, opts).steps.map((step) => step.map((i) => g.P[i]).sort(inOrder))
}

export interface StepNote {
  /** Numéro de l'étape, à partir de 1. */
  step: number
  placement: Placement
}

export interface StepReport {
  steps: number
  parts: number
  /** Pièces par étape : moyenne, maximum, et taille de la première étape (la fondation). */
  mean: number
  max: number
  first: number
  /** Pièces qu'aucun tenon ne reliait à ce qui était posé à la fin de leur étape. */
  loose: number
  /** Pièces de plus d'un tenon tenues par un seul tenon à la fin de leur étape. */
  singleStud: number
  /** Pièces accrochées par-dessous : elles ne reposent sur rien et se clipsent sous une autre. */
  hanging: Placement[]
  /** Pièces qu'aucun ordre propre n'a pu placer (accroche forcée ou dernière étape fourre-tout). */
  forced: number
  /** Niveau du sol (z) : une pièce libre n'est attendue qu'à ce niveau. */
  ground: number
  looseParts: StepNote[]
  singleStudParts: StepNote[]
}

function measure(g: Graph, steps: number[][], forced = 0): StepReport {
  const placed = new Set<number>()
  const looseParts: StepNote[] = []
  const singleStudParts: StepNote[] = []
  steps.forEach((step, s) => {
    for (const i of step) placed.add(i)
    for (const i of [...step].sort((a, b) => inOrder(g.P[a], g.P[b]))) {
      // Tenons engagés avec ce qui est posé ; une pièce pendue sous elle ne la tient pas.
      let engaged = 0
      for (const [n, count] of g.pairs[i]) if (placed.has(n) && (g.hangs[i] || !g.hangs[n])) engaged += count
      if (engaged === 0) looseParts.push({ step: s + 1, placement: g.P[i] })
      else if (engaged === 1 && g.area[i] > 1) singleStudParts.push({ step: s + 1, placement: g.P[i] })
    }
  })
  const parts = g.P.length
  return {
    steps: steps.length,
    parts,
    mean: steps.length ? Math.round((parts / steps.length) * 10) / 10 : 0,
    max: Math.max(0, ...steps.map((s) => s.length)),
    first: steps[0]?.length ?? 0,
    loose: looseParts.length,
    singleStud: singleStudParts.length,
    hanging: g.P.filter((_, i) => g.hangs[i]),
    forced,
    ground: g.ground,
    looseParts,
    singleStudParts,
  }
}

/** Bilan des étapes produites par `buildSteps` : taille des étapes et qualité des accroches. */
export function stepReport(model: Model, opts: StepOptions = {}): StepReport {
  const g = studGraph(model)
  const { steps, forced } = plan(g, opts)
  return measure(g, steps, forced.size)
}

/** Même bilan pour un découpage fourni (les pièces sont celles de `model.placements`). */
export function measureSteps(model: Model, steps: Placement[][]): StepReport {
  const g = studGraph(model)
  const index = new Map(g.P.map((p, i) => [p, i]))
  return measure(g, steps.map((step) => step.flatMap((p) => index.get(p) ?? [])))
}

const where = (p: Placement) => `${p.part} ${p.color} en [${p.x},${p.y},${p.z}]`
const sample = (notes: StepNote[], max = 4) =>
  notes.slice(0, max).map((n) => `étape ${n.step}, ${where(n.placement)}`).join(' ; ') + (notes.length > max ? ` … (+${notes.length - max})` : '')

/** Bilan lisible, dans le style de `brick check`. */
export function formatStepReport(r: StepReport): string {
  const lines = [
    `ÉTAPES — ${r.parts} pièces en ${r.steps} étapes : ${r.mean} pièces par étape en moyenne, ${r.max} au plus, ${r.first} pour la première`,
  ]
  if (r.forced)
    lines.push(
      `ERREUR [no-order] ${r.forced} pièce(s) sans ordre de montage propre : il a fallu les glisser sous une pièce déjà posée, ou rien ne les relie au reste. C'est le modèle qu'il faut corriger (voir \`brick check\`).`,
    )
  const high = r.looseParts.filter((n) => n.placement.z !== r.ground)
  if (high.length)
    lines.push(`ATTENTION [loose] ${high.length} pièce(s) posée(s) sans aucun tenon engagé, ailleurs qu'au premier niveau : ${sample(high)}.`)
  if (r.singleStud)
    lines.push(
      `ATTENTION [single-stud] ${r.singleStud} pièce(s) de plus d'un tenon tenue(s) par un seul tenon à la pose (elles pivotent sous le doigt) : ${sample(r.singleStudParts)}. Décalez-les, allongez-les ou ajoutez une pièce de liaison.`,
    )
  if (r.hanging.length)
    lines.push(
      `ATTENTION [hanging] ${r.hanging.length} pièce(s) accrochée(s) par-dessous, posée(s) avec la pièce qui les tient ou juste après : ${r.hanging.slice(0, 4).map(where).join(' ; ')}${r.hanging.length > 4 ? ` … (+${r.hanging.length - 4})` : ''}.`,
    )
  // La première étape pose toujours ses pièces libres (la fondation) : on ne le signale qu'au-delà.
  const low = r.looseParts.filter((n) => n.placement.z === r.ground && n.step > 1).length
  if (low > 0)
    lines.push(
      `NOTE ${low} pièce(s) du premier niveau (z = ${r.ground}) posée(s) libre(s) après la première étape, sans tenon engagé : un morceau commencé à côté du modèle, que rien ne pouvait relier en une étape. Une pièce de liaison basse ou une plaque de base le tiendrait dès la pose.`,
    )
  return lines.join('\n')
}

/** Une ligne par étape : nombre de pièces, niveaux touchés, références. */
export function formatSteps(steps: Placement[][]): string {
  return steps
    .map((step, s) => {
      const kinds = new Map<string, number>()
      for (const p of step) kinds.set(`${p.part} ${p.color}`, (kinds.get(`${p.part} ${p.color}`) ?? 0) + 1)
      const zs = step.map((p) => p.z)
      const [lo, hi] = [Math.min(...zs), Math.max(...zs)]
      return `${String(s + 1).padStart(4)}  ${String(step.length).padStart(2)} pièce(s)  ${`z ${lo === hi ? lo : `${lo} à ${hi}`}`.padEnd(10)}  ${[...kinds].map(([k, n]) => `${n} × ${k}`).join(', ')}`
    })
    .join('\n')
}
