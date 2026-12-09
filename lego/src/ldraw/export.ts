// Export LDraw (.ldr) : format pivot ouvert, lisible par BrickLink Studio,
// LeoCAD, LPub3D, Mecabricks, Rebrickable…
// Repère : x modèle -> X LDraw, y modèle -> Z LDraw, z modèle -> -Y LDraw.
// 1 tenon = 20 LDU, 1 plate = 8 LDU.
import { findPart, footprint, studCells, underCells } from '../catalog.ts'
import { findColor } from '../colors.ts'
import type { Model, Placement } from '../model.ts'

const ROT: Record<number, [number, number]> = { 0: [1, 0], 90: [0, 1], 180: [-1, 0], 270: [0, -1] }
const fmt = (v: number) => String(Math.round(v * 1000) / 1000)

/** Ligne LDraw de type 1 pour une pièce posée. */
export function placementLine(p: Placement): string {
  const part = findPart(p.part)!
  const color = findColor(p.color)!
  const fp = footprint(part, p.rot)
  const [cos, sin] = ROT[p.rot]
  const [ox, bottom, oz] = part.origin
  // Centre de l'empreinte dans le monde, moins le décalage (tourné) de l'origine de la pièce.
  const X = (p.x + fp.w / 2) * 20 - (cos * ox - sin * oz)
  const Z = (p.y + fp.d / 2) * 20 - (sin * ox + cos * oz)
  const Y = -p.z * 8 - bottom
  return `1 ${color.ldraw} ${fmt(X)} ${fmt(Y)} ${fmt(Z)} ${cos} 0 ${-sin} 0 1 0 ${sin} 0 ${cos} ${part.ldraw}.dat`
}

export interface StepOptions {
  /** Nombre maximal de pièces par étape (défaut 10). `Infinity` : une étape par niveau. */
  maxParts?: number
  /** Nombre maximal de références différentes (pièce + couleur) par étape (défaut 5). */
  maxKinds?: number
  /** Écart maximal, en tenons, entre une pièce et le reste de son étape (défaut 3). */
  maxGap?: number
}

/**
 * Découpe le montage en étapes de notice. Une étape n'est pas une couche : c'est une poignée de
 * pièces voisines (dix au plus, de cinq références au plus) que l'on pose d'un même geste.
 *
 * - Le montage va du bas vers le haut, niveau par niveau : rien de déjà posé ne gêne jamais la pose.
 * - Une pièce n'entre dans une étape que si quelque chose de déjà posé la tient par un tenon (ou si
 *   elle repose sur le sol) : celle qui s'accroche sous une pièce plus haute (une griffe sous une
 *   patte) attend l'étape de cette pièce.
 * - Dans un niveau, les étapes avancent de proche en proche, de gauche à droite : chaque étape
 *   reste groupée (`maxGap`) et commence près de la précédente.
 */
export function buildSteps(model: Model, opts: StepOptions = {}): Placement[][] {
  const { maxParts = 10, maxKinds = 5, maxGap = 3 } = opts
  const groups = new Map<number, number[]>()
  const P = model.placements
  P.forEach((p, i) => {
    const k = p.step ?? p.z
    if (!groups.has(k)) groups.set(k, [])
    groups.get(k)!.push(i)
  })
  // Liaisons par les tenons, dans les deux sens.
  const key = (x: number, y: number, z: number) => `${x},${y},${z}`
  const studs = new Map<string, number>()
  P.forEach((p, i) => {
    const part = findPart(p.part)
    if (part) for (const [a, b] of studCells(part, p.rot)) studs.set(key(p.x + a, p.y + b, p.z + part.h), i)
  })
  const adj: number[][] = P.map(() => [])
  P.forEach((p, i) => {
    const part = findPart(p.part)
    if (!part) return
    for (const [dx, dy] of underCells(part, p.rot)) {
      const u = studs.get(key(p.x + dx, p.y + dy, p.z))
      if (u !== undefined && u !== i) { adj[u].push(i); adj[i].push(u) }
    }
  })
  // Emprise au sol de chaque pièce, pour mesurer les écarts.
  const box = P.map((p) => {
    const part = findPart(p.part)
    const fp = part ? footprint(part, p.rot) : { w: 1, d: 1 }
    return [p.x, p.y, p.x + fp.w - 1, p.y + fp.d - 1] as const
  })
  const gap = (a: readonly number[], b: readonly number[]) => Math.max(a[0] - b[2], b[0] - a[2], a[1] - b[3], b[1] - a[3], 0)
  const union = (a: readonly number[], b: readonly number[]) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])] as const
  const kind = (i: number) => `${P[i].part}|${P[i].color}`

  // Le sol est le niveau le plus bas, hors pièces suspendues sous le modèle (z < 0).
  const above = P.filter((p) => p.z >= 0)
  const ground = Math.min(...(above.length ? above : P).map((p) => p.z))
  const held = new Set<number>()
  const ready = (i: number) => P[i].z === ground || adj[i].some((n) => held.has(n))
  const steps: number[][] = []
  let waiting: number[] = []
  for (const [, list] of [...groups.entries()].sort((a, b) => a[0] - b[0])) {
    const pending = new Set([...waiting, ...list])
    let last: readonly number[] | null = null // emprise de l'étape précédente du niveau
    for (;;) {
      const free = [...pending].filter(ready)
      if (!free.length) break
      // Première pièce : la plus à gauche du niveau, puis la plus proche de l'étape précédente.
      const first = free.reduce((best, i) => {
        const [da, db] = last ? [gap(box[i], last), gap(box[best], last)] : [0, 0]
        return da < db || (da === db && (P[i].x < P[best].x || (P[i].x === P[best].x && P[i].y > P[best].y))) ? i : best
      })
      const step = [first]
      const kinds = new Set([kind(first)])
      let around: readonly number[] = box[first]
      held.add(first)
      pending.delete(first)
      // L'étape grossit de proche en proche, tant qu'elle reste petite et groupée.
      while (step.length < maxParts) {
        let next = -1
        let dist = Infinity
        for (const i of pending) {
          if (!ready(i) || (!kinds.has(kind(i)) && kinds.size >= maxKinds)) continue
          const d = gap(box[i], around)
          if (d < dist || (d === dist && next >= 0 && (P[i].x < P[next].x || (P[i].x === P[next].x && P[i].y > P[next].y)))) { next = i; dist = d }
        }
        if (next < 0 || dist > maxGap) break
        step.push(next)
        kinds.add(kind(next))
        around = union(around, box[next])
        held.add(next)
        pending.delete(next)
      }
      steps.push(step)
      last = around
    }
    waiting = [...pending]
  }
  // Ce qui n'est relié à rien (modèle invalide) part dans une dernière étape.
  if (waiting.length) steps.push(waiting)
  return steps.map((step) => step.map((i) => P[i]).sort((a, b) => a.z - b.z || a.y - b.y || a.x - b.x))
}

export function toLDraw(model: Model): string {
  const slug = model.name.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  const lines = [
    `0 ${model.name}`,
    `0 Name: ${slug}.ldr`,
    `0 Author: ${model.author ?? 'brickforge'}`,
    ...(model.description ? [`0 // ${model.description.replace(/\s+/g, ' ')}`] : []),
  ]
  const steps = buildSteps(model)
  steps.forEach((step, i) => {
    for (const p of step) lines.push(placementLine(p))
    if (i < steps.length - 1) lines.push('0 STEP')
  })
  return lines.join('\n') + '\n'
}
