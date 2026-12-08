// Constructeur de modèles : pose pièce par pièce ou par volumes (`fill`, `roof`).
// Toute pose invalide (pièce/couleur inconnue, collision, hors grille) lève une
// erreur immédiate avec les coordonnées en cause : c'est le garde-fou principal
// quand un agent écrit le modèle.
import { PARTS, findPart, footprint, isCurrent, studCells, type Part, type Rot } from './catalog.ts'
import { findColor } from './colors.ts'
import type { Box, FillOp, Model, ModelSpec, Op, Placement, RoofOp, Vec3 } from './model.ts'

export class BuildError extends Error {}

const key = (x: number, y: number, z: number) => `${x},${y},${z}`

export class Builder {
  readonly name: string
  description?: string
  author?: string
  readonly placements: Placement[] = []
  /** Cellule occupée -> index de la pièce. */
  private occ = new Map<string, number>()
  /** Tenon présent sous le plan z (clé x,y,z) -> index de la pièce qui le porte. */
  private studs = new Map<string, number>()

  constructor(meta: { name: string; description?: string; author?: string }) {
    this.name = meta.name
    this.description = meta.description
    this.author = meta.author
  }

  static fromSpec(spec: ModelSpec): Builder {
    if (!spec || typeof spec.name !== 'string' || !Array.isArray(spec.ops))
      throw new BuildError('Modèle invalide : attendu { name, ops: [...] }')
    const b = new Builder(spec)
    spec.ops.forEach((op, i) => {
      try {
        b.apply(op)
      } catch (e) {
        if (e instanceof BuildError) throw new BuildError(`ops[${i}] (${op?.op}) : ${e.message}`)
        throw e
      }
    })
    return b
  }

  apply(op: Op): this {
    switch (op?.op) {
      case 'place': return this.place(op.part, op.color, op.at, op.rot ?? 0, op.step)
      case 'fill': return this.fill(op)
      case 'roof': return this.roof(op)
      default: throw new BuildError(`opération inconnue « ${(op as { op?: string })?.op} » (attendu : place, fill, roof)`)
    }
  }

  build(): Model {
    return { name: this.name, description: this.description, author: this.author, placements: [...this.placements] }
  }

  // ------------------------------------------------------------------ place

  private resolve(partRef: string, colorRef: string): { part: Part; color: string } {
    const part = findPart(String(partRef))
    if (!part) throw new BuildError(`pièce inconnue « ${partRef} » — voir \`brick parts\``)
    const color = findColor(colorRef)
    if (!color) throw new BuildError(`couleur inconnue « ${colorRef} » — voir \`brick colors\``)
    return { part, color: color.id }
  }

  /** Pose une pièce ; `at` = coin (x min, y min, z bas) après rotation. */
  place(partRef: string, colorRef: string, at: Vec3, rot: Rot = 0, step?: number): this {
    const { part, color } = this.resolve(partRef, colorRef)
    if (![0, 90, 180, 270].includes(rot)) throw new BuildError(`rot doit valoir 0, 90, 180 ou 270 (reçu ${rot})`)
    if (!Array.isArray(at) || at.length !== 3 || at.some((v) => !Number.isInteger(v)))
      throw new BuildError(`at doit être [x, y, z] entiers (reçu ${JSON.stringify(at)})`)
    const [x, y, z] = at
    if (z < 0) throw new BuildError(`${part.id} en ${JSON.stringify(at)} : z < 0 (sous le sol)`)
    const fp = footprint(part, rot)
    const index = this.placements.length
    const cells: string[] = []
    for (let dz = 0; dz < part.h; dz++)
      for (let dy = 0; dy < fp.d; dy++)
        for (let dx = 0; dx < fp.w; dx++) {
          const k = key(x + dx, y + dy, z + dz)
          const other = this.occ.get(k)
          if (other !== undefined) {
            const o = this.placements[other]
            throw new BuildError(
              `collision : ${part.id} en [${at}] (rot ${rot}, empreinte ${fp.w}×${fp.d}×${part.h}) ` +
                `chevauche ${o.part} ${o.color} posé en [${o.x},${o.y},${o.z}] à la cellule [${x + dx},${y + dy},${z + dz}]`,
            )
          }
          cells.push(k)
        }
    for (const k of cells) this.occ.set(k, index)
    for (const [i, j] of studCells(part, rot)) this.studs.set(key(x + i, y + j, z + part.h), index)
    this.placements.push({ part: part.id, color, x, y, z, rot, ...(step !== undefined ? { step } : {}) })
    return this
  }

  // ------------------------------------------------------------------- fill

  /**
   * Remplit un volume rang par rang avec des pièces de la famille choisie, en
   * croisant les joints d'un rang sur l'autre (appareillage décalé) pour que
   * l'ensemble se tienne.
   */
  fill(op: Omit<FillOp, 'op'>): this {
    const family = op.family ?? 'brick'
    if (!['brick', 'plate', 'tile'].includes(family)) throw new BuildError(`fill : famille « ${family} » non gérée`)
    const colorId = this.resolve(family === 'brick' ? 'brick_1x1' : family === 'plate' ? 'plate_1x1' : 'tile_1x1', op.color).color
    const [x0, y0, z0] = op.from
    const [w, d, courses] = op.size
    if ([x0, y0, z0, w, d, courses].some((v) => !Number.isInteger(v)) || w < 1 || d < 1 || courses < 1)
      throw new BuildError(`fill : from/size doivent être des entiers positifs (from ${JSON.stringify(op.from)}, size ${JSON.stringify(op.size)})`)
    const maxLength = op.maxLength ?? 8
    const rbColor = findColor(colorId)!.rebrickable
    let palette = (op.only?.map((id) => {
      const p = findPart(id)
      if (!p) throw new BuildError(`fill.only : pièce inconnue « ${id} »`)
      return p
    }) ?? [...allParts(family)])
      .filter((p) => Math.max(p.w, p.d) <= maxLength)
      .sort((a, b) => b.w * b.d - a.w * a.d)
    if (!op.only) {
      // Ne garde que les pièces encore produites dans cette couleur, si cela suffit à tout remplir.
      const current = palette.filter((p) => isCurrent(p.id, rbColor))
      if (current.some((p) => p.w === 1 && p.d === 1)) palette = current
    }
    if (!palette.some((p) => p.w === 1 && p.d === 1))
      throw new BuildError('fill : la palette doit contenir une pièce 1×1 pour pouvoir tout remplir')
    const h = palette[0].h

    for (let c = 0; c < courses; c++) {
      const z = z0 + c * h
      // Masque du rang : cellules à remplir.
      const mask = new Set<string>()
      for (let y = y0; y < y0 + d; y++)
        for (let x = x0; x < x0 + w; x++) {
          if (op.hollow && x > x0 && x < x0 + w - 1 && y > y0 && y < y0 + d - 1) continue
          if (op.cut?.some((b) => inBox(b, x, y, z, h))) continue
          mask.add(`${x},${y}`)
        }
      const below = (x: number, y: number) => this.studs.get(key(x, y, z))
      for (let y = y0; y < y0 + d; y++)
        for (let x = x0; x < x0 + w; x++) {
          if (!mask.has(`${x},${y}`)) continue
          let best: { part: Part; rot: Rot; fw: number; fd: number; score: number } | null = null
          for (const part of palette)
            for (const rot of (part.w === part.d ? [0] : [0, 90]) as Rot[]) {
              const fw = rot ? part.d : part.w
              const fd = rot ? part.w : part.d
              let fits = true
              const under = new Set<number>()
              for (let dy = 0; dy < fd && fits; dy++)
                for (let dx = 0; dx < fw; dx++) {
                  if (!mask.has(`${x + dx},${y + dy}`)) { fits = false; break }
                  const u = below(x + dx, y + dy)
                  if (u !== undefined) under.add(u)
                }
              if (!fits) continue
              // Pénalise les bords alignés sur un joint du rang inférieur.
              const seam = (cells: [number, number, number, number][]) => {
                let total = 0
                let aligned = 0
                for (const [ix, iy, ox, oy] of cells) {
                  if (!mask.has(`${ox},${oy}`)) continue
                  total++
                  const a = below(ix, iy)
                  const b = below(ox, oy)
                  if (a !== undefined && b !== undefined && a !== b) aligned++
                }
                return total ? aligned / total : 0
              }
              const right: [number, number, number, number][] = []
              for (let dy = 0; dy < fd; dy++) right.push([x + fw - 1, y + dy, x + fw, y + dy])
              const bottom: [number, number, number, number][] = []
              for (let dx = 0; dx < fw; dx++) bottom.push([x + dx, y + fd - 1, x + dx, y + fd])
              const score = fw * fd + 4 * Math.max(0, under.size - 1) - 6 * (seam(right) + seam(bottom))
              if (!best || score > best.score) best = { part, rot, fw, fd, score }
            }
          if (!best) throw new BuildError(`fill : impossible de couvrir la cellule [${x},${y},${z}]`)
          this.place(best.part.id, colorId, [x, y, z], best.rot)
          for (let dy = 0; dy < best.fd; dy++) for (let dx = 0; dx < best.fw; dx++) mask.delete(`${x + dx},${y + dy}`)
        }
    }
    return this
  }

  // ------------------------------------------------------------------- roof

  /** Toit à deux pans en pentes 45° (un rang rentre d'un tenon par rapport au précédent). */
  roof(op: Omit<RoofOp, 'op'>): this {
    const [x0, y0, z0] = op.from
    const [w, d] = op.size
    const ridge = op.ridge ?? (w >= d ? 'x' : 'y')
    const length = ridge === 'x' ? w : d
    const span = ridge === 'x' ? d : w
    if (span % 2 !== 0 || span < 4)
      throw new BuildError(`roof : la dimension perpendiculaire au faîte doit être paire et ≥ 4 (reçu ${span})`)
    // (a le long du faîte, b en travers) -> grille
    const at = (a: number, b: number, z: number): Vec3 =>
      ridge === 'x' ? [x0 + a, y0 + b, z] : [x0 + b, y0 + a, z]
    const rotLow: Rot = ridge === 'x' ? 0 : 270 // côté haut vers +b
    const rotHigh: Rot = ridge === 'x' ? 180 : 90 // côté haut vers -b
    const run = (z: number, b: number, rot: Rot, offset: boolean, ids: Record<number, string>, colorRef: string) => {
      const rbColor = findColor(this.resolve(ids[1], colorRef).color)!.rebrickable
      const lengths = Object.keys(ids).map(Number).sort((p, q) => q - p)
      // Comme `fill` : de préférence des pièces encore produites dans la couleur.
      const current = lengths.filter((l) => isCurrent(ids[l], rbColor))
      let a = 0
      let first = offset
      while (a < length) {
        const rest = length - a
        // Décale les joints un rang sur deux.
        const max = first && rest > 2 ? 2 : rest
        const len = current.find((l) => l <= max) ?? lengths.find((l) => l <= max)!
        first = false
        this.place(ids[len], colorRef, at(a, b, z), rot)
        a += len
      }
    }
    const slopes = { 4: 'slope_45_2x4', 3: 'slope_45_2x3', 2: 'slope_45_2x2', 1: 'slope_45_2x1' }
    const courses = (span - 2) / 2
    for (let k = 0; k < courses; k++) {
      const z = z0 + k * 3
      run(z, k, rotLow, k % 2 === 1, slopes, op.color)
      run(z, span - 2 - k, rotHigh, k % 2 === 1, slopes, op.color)
      if (op.gable) {
        const inset = op.gable.inset ?? 0
        const from = k + 2
        const count = span - 2 * from
        if (count > 0)
          for (const a of [inset, length - 1 - inset]) {
            const [gx, gy] = at(a, from, z)
            this.fill({
              color: op.gable.color,
              from: [gx, gy, z],
              size: ridge === 'x' ? [1, count, 1] : [count, 1, 1],
            })
          }
      }
    }
    // Faîtière : pentes doubles posées sur les deux rangées de tenons du sommet.
    run(z0 + courses * 3, span / 2 - 1, ridge === 'x' ? 0 : 90, false, {
      2: 'slope_45_2x2_double',
      1: 'slope_45_2x1_double',
    }, op.ridgeColor ?? op.color)
    return this
  }
}

function inBox(b: Box, x: number, y: number, z: number, h: number): boolean {
  const [bx, by, bz] = b.from
  const [bw, bd, bh] = b.size
  return x >= bx && x < bx + bw && y >= by && y < by + bd && z < bz + bh && z + h > bz
}

function* allParts(family: string): Generator<Part> {
  for (const p of PARTS) if (p.family === family && (family === 'tile' || p.studs === 'all')) yield p
}
