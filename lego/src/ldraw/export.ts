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

/**
 * Regroupe les pièces en étapes de montage, du bas vers le haut par défaut.
 * Une pièce n'entre dans une étape que si quelque chose de déjà posé la tient
 * (le sol, ou un tenon relié au sol) : celle qui s'accroche sous une pièce plus
 * haute (une langue sous un museau) attend l'étape de cette pièce.
 */
export function buildSteps(model: Model): Placement[][] {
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
  // Le sol est le niveau le plus bas, hors pièces suspendues sous le modèle (z < 0).
  const above = P.filter((p) => p.z >= 0)
  const ground = Math.min(...(above.length ? above : P).map((p) => p.z))
  const held = new Set<number>()
  const steps: number[][] = []
  let waiting: number[] = []
  for (const [, list] of [...groups.entries()].sort((a, b) => a[0] - b[0])) {
    const pending = new Set([...waiting, ...list])
    const step: number[] = []
    for (let changed = true; changed; ) {
      changed = false
      for (const i of pending)
        if (P[i].z === ground || adj[i].some((n) => held.has(n))) {
          held.add(i)
          pending.delete(i)
          step.push(i)
          changed = true
        }
    }
    waiting = [...pending]
    if (step.length) steps.push(step)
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
