// Export LDraw (.ldr) : format pivot ouvert, lisible par BrickLink Studio,
// LeoCAD, LPub3D, Mecabricks, Rebrickable…
// Repère : x modèle -> X LDraw, y modèle -> Z LDraw, z modèle -> -Y LDraw.
// 1 tenon = 20 LDU, 1 plate = 8 LDU.
import { findPart, footprint } from '../catalog.ts'
import { findColor } from '../colors.ts'
import type { Model, Placement } from '../model.ts'
import { buildSteps } from '../steps.ts'

const ROT: Record<number, [number, number]> = { 0: [1, 0], 90: [0, 1], 180: [-1, 0], 270: [0, -1] }
const fmt = (v: number) => String(Math.round(v * 1000) / 1000)

/** Ligne LDraw de type 1 pour une pièce posée. */
export function placementLine(p: Placement): string {
  const part = findPart(p.part)!
  if (part.flipped) {
    // À l'envers : la ligne de la pièce à l'endroit, tournée d'un demi-tour autour de l'axe X.
    const fp = footprint(part, p.rot)
    const t = placementLine({ ...p, part: part.id, rot: ((360 - p.rot) % 360) as Placement['rot'], y: -p.y - fp.d, z: -p.z - part.h }).split(' ')
    const neg = (v: string) => fmt(-Number(v) || 0)
    return [t[0], t[1], t[2], neg(t[3]), neg(t[4]), ...t.slice(5, 8), ...t.slice(8, 14).map(neg), t[14]].join(' ')
  }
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

// Le découpage en étapes vit dans src/steps.ts ; il reste exporté d'ici pour les appelants existants.
export { buildSteps, type StepOptions } from '../steps.ts'

/** `steps` : un autre découpage que celui de la notice (des formes entières, pour l'image d'un assemblage). */
export function toLDraw(model: Model, steps: Placement[][] = buildSteps(model)): string {
  const slug = model.name.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  const lines = [
    `0 ${model.name}`,
    `0 Name: ${slug}.ldr`,
    `0 Author: ${model.author ?? 'brickforge'}`,
    ...(model.description ? [`0 // ${model.description.replace(/\s+/g, ' ')}`] : []),
  ]
  steps.filter((s) => s.length).forEach((step, i, all) => {
    for (const p of step) lines.push(placementLine(p))
    if (i < all.length - 1) lines.push('0 STEP')
  })
  return lines.join('\n') + '\n'
}
