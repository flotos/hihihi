// Constructeur de modèles : pose pièce par pièce ou par volumes (`fill`, `roof`).
// Toute pose invalide (pièce/couleur inconnue, collision, hors grille) lève une
// erreur immédiate avec les coordonnées en cause : c'est le garde-fou principal
// quand un agent écrit le modèle.
import { PARTS, findPart, footprint, isCommon, isCurrent, studCells, type Part, type Rot } from './catalog.ts'
import { findColor } from './colors.ts'
import type { Form, Box, FillOp, Model, ModelSpec, Op, Placement, RoofOp, Vec3 } from './model.ts'

export class BuildError extends Error {}

export interface SculptOptions {
  /** Coin (x min, y min, z bas) de la boîte explorée. */
  from: Vec3
  /** [largeur x, profondeur y, hauteur en plates]. */
  size: Vec3
  /** Couleur de la cellule (x, y en tenons ; z en plates), ou null si vide. */
  voxel: (x: number, y: number, z: number) => string | null | undefined
  /** Pentes de lissage : oui (défaut), non, ou au cas par cas (cellule basse de la pente, sens de la descente dx, dy). */
  smooth?: boolean | ((x: number, y: number, z: number, dx: number, dy: number) => boolean)
  /**
   * Pentes inversées sous les surplombs d'un tenon : non (défaut), oui, ou au cas par cas (cellule en
   * surplomb, sens du porte-à-faux dx, dy). Le dessous d'un volume arrondi devient lisse au lieu de faire des marches.
   */
  smoothUnder?: boolean | ((x: number, y: number, z: number, dx: number, dy: number) => boolean)
  /** Retire du volume les cellules en surplomb qu'aucune brique ne peut accrocher à un appui (listées dans `pruned`). */
  prune?: boolean
  only?: string[]
  maxLength?: number
}

const key = (x: number, y: number, z: number) => `${x},${y},${z}`

export class Builder {
  readonly name: string
  description?: string
  author?: string
  readonly placements: Placement[] = []
  private parts: Form[] = []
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
    return { name: this.name, description: this.description, author: this.author, ...(this.parts.length ? { forms: this.parts } : {}), placements: [...this.placements] }
  }

  // ------------------------------------------------------------------ place

  private resolve(partRef: string, colorRef: string): { part: Part; color: string } {
    const part = findPart(String(partRef))
    if (!part) throw new BuildError(`pièce inconnue « ${partRef} » — voir \`brick parts\``)
    const color = findColor(colorRef)
    if (!color) throw new BuildError(`couleur inconnue « ${colorRef} » — voir \`brick colors\``)
    return { part, color: color.id }
  }

  /** Cellules [x, y, z] retirées par `sculpt({ prune: true })`. */
  readonly pruned: Vec3[] = []
  private link: number[] = [0]
  private root(i: number): number {
    while (this.link[i] !== i) i = this.link[i] = this.link[this.link[i]]
    return i
  }
  private union(a: number, b: number): void {
    this.link[this.root(a)] = this.root(b)
  }
  /** Vrai si la pièce est reliée au sol par une chaîne de tenons (pièces posées jusqu'ici). */
  private grounded(index: number): boolean {
    return this.root(index + 1) === this.root(0)
  }

  /** Pose une pièce ; `at` = coin (x min, y min, z bas) après rotation. */
  place(partRef: string, colorRef: string, at: Vec3, rot: Rot = 0, step?: number): this {
    const { part, color } = this.resolve(partRef, colorRef)
    if (![0, 90, 180, 270].includes(rot)) throw new BuildError(`rot doit valoir 0, 90, 180 ou 270 (reçu ${rot})`)
    if (!Array.isArray(at) || at.length !== 3 || at.some((v) => !Number.isInteger(v)))
      throw new BuildError(`at doit être [x, y, z] entiers (reçu ${JSON.stringify(at)})`)
    const [x, y, z] = at
    if (z < 0 && step === undefined)
      throw new BuildError(`${part.id} en ${JSON.stringify(at)} : z < 0 (sous le sol) n'est permis qu'avec une étape imposée, pour une pièce suspendue`)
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
    // Liaisons par les tenons du dessous (nœud 0 = le sol).
    this.link.push(index + 1)
    if (z === 0) this.union(index + 1, 0)
    for (let dy = 0; dy < fp.d; dy++)
      for (let dx = 0; dx < fp.w; dx++) {
        const u = this.studs.get(key(x + dx, y + dy, z))
        if (u !== undefined) this.union(index + 1, u + 1)
      }
    for (const [i, j] of studCells(part, rot)) this.studs.set(key(x + i, y + j, z + part.h), index)
    this.placements.push({ part: part.id, color, x, y, z, rot, ...(step !== undefined ? { step } : {}) })
    return this
  }

  /**
   * Remplace la pièce qui occupe une cellule par une autre de même encombrement
   * (par exemple une brique 1×2 par une brique à trou 1×2), sans la déplacer.
   */
  retype(cell: Vec3, partRef: string, colorRef?: string): this {
    const index = this.occ.get(key(cell[0], cell[1], cell[2]))
    if (index === undefined) throw new BuildError(`retype : aucune pièce en [${cell}]`)
    const p = this.placements[index]
    const { part, color } = this.resolve(partRef, colorRef ?? p.color)
    const old = findPart(p.part)!
    const same = (a: number[][], b: number[][]) => a.length === b.length && a.every((c, i) => c[0] === b[i][0] && c[1] === b[i][1])
    if (old.w !== part.w || old.d !== part.d || old.h !== part.h || !same(studCells(old, p.rot as Rot), studCells(part, p.rot as Rot)))
      throw new BuildError(`retype : ${part.id} n'a pas l'encombrement de ${old.id} en [${cell}]`)
    p.part = part.id
    p.color = color
    return this
  }

  /**
   * Retravaille toutes les pièces d'un coup (fusion, redécoupage, évidement) : `fn` reçoit la liste des pièces
   * et rend la nouvelle, qui est reposée pièce par pièce avec les mêmes garde-fous que `place`.
   */
  rework(fn: (placements: Placement[]) => Placement[]): this {
    const next = fn(this.placements.map((p) => ({ ...p })))
    this.placements.length = 0
    this.occ.clear()
    this.studs.clear()
    this.link = [0]
    // Du bas vers le haut : `place` ne relie une pièce qu'aux tenons déjà posés sous elle.
    for (const p of [...next].sort((u, v) => u.z - v.z)) this.place(p.part, p.color, [p.x, p.y, p.z], p.rot, p.step)
    return this
  }

  /**
   * Range les pièces par parties (une patte, la tête…) : la notice finit une partie avant d'entamer la suivante.
   * `of` rend le numéro de la partie d'une pièce, ou rien si elle suit simplement celles qui la portent.
   * À appeler en dernier : `place` et `rework` posent des pièces sans partie.
   */
  chapters(of: (p: Placement) => number | undefined): this {
    for (const p of this.placements) {
      const g = of(p)
      if (g === undefined) delete p.group
      else p.group = g
    }
    return this
  }

  /**
   * Monte le modèle par formes : chacune à part, à plat sur la table (à l'envers si `flip`), puis clipsée d'un bloc
   * sur les précédentes, dans l'ordre de la liste. `of` rend l'id de la forme d'une pièce ; sans forme, elle se pose
   * à la fin, sur le tout assemblé. À appeler en dernier, comme `chapters`.
   */
  forms(list: Form[], of: (p: Placement) => number | undefined): this {
    this.parts = list
    for (const p of this.placements) {
      const id = p.step === undefined ? of(p) : undefined
      if (id === undefined) delete p.form
      else if (!list.some((f) => f.id === id)) throw new BuildError(`forms : forme ${id} inconnue`)
      else p.form = id
    }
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
    const palette = this.palette(family, colorId, op)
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
      this.fillCells(mask, z, palette, colorId)
    }
    return this
  }

  /**
   * Finition lisse : pose des tuiles sur les tenons libres des briques et des plates (pas des
   * pentes ni des pièces spéciales), dans la couleur de la pièce qui les porte. `keep` choisit
   * les tenons à couvrir (x, y en tenons ; z = dessus de la pièce porteuse, en plates).
   */
  tileStuds(keep: (x: number, y: number, z: number) => boolean = () => true): this {
    const groups = new Map<string, Set<string>>() // "z|couleur" -> cellules
    for (const [k, index] of this.studs) {
      if (this.occ.has(k)) continue
      const p = this.placements[index]
      const part = findPart(p.part)!
      if ((part.family !== 'brick' && part.family !== 'plate') || part.overhang) continue
      const [x, y, z] = k.split(',').map(Number)
      if (!keep(x, y, z)) continue
      const g = `${z}|${p.color}`
      if (!groups.has(g)) groups.set(g, new Set())
      groups.get(g)!.add(`${x},${y}`)
    }
    for (const [g, mask] of groups) {
      const [z, color] = g.split('|')
      this.fillCells(mask, Number(z), this.palette('tile', color, {}), color)
    }
    return this
  }

  /** Pièces utilisables pour remplir dans une couleur : de préférence celles encore produites. */
  private palette(family: string, colorId: string, op: { only?: string[]; maxLength?: number }): Part[] {
    const maxLength = op.maxLength ?? 8
    const rbColor = findColor(colorId)!.rebrickable
    let palette = (op.only?.map((id) => {
      const p = findPart(id)
      if (!p) throw new BuildError(`only : pièce inconnue « ${id} »`)
      return p
    }) ?? [...allParts(family)])
      .filter((p) => Math.max(p.w, p.d) <= maxLength)
      .sort((a, b) => b.w * b.d - a.w * a.d)
    if (!op.only) {
      // Ne garde que les pièces encore produites dans cette couleur, si cela suffit à tout remplir.
      // Parmi elles, écarte les pièces rares (donc chères) quand les courantes suffisent.
      const current = palette.filter((p) => isCurrent(p.id, rbColor))
      if (current.some((p) => p.w === 1 && p.d === 1)) palette = current
      const common = palette.filter((p) => isCommon(p.id, rbColor))
      if (common.some((p) => p.w === 1 && p.d === 1)) palette = common
    }
    if (!palette.some((p) => p.w === 1 && p.d === 1))
      throw new BuildError('la palette doit contenir une pièce 1×1 pour pouvoir tout remplir')
    return palette
  }

  /**
   * Couvre un ensemble de cellules `x,y` d'un même niveau avec les pièces de la
   * palette : les plus grandes possibles, à cheval sur les joints du dessous,
   * et ancrées sur un appui quand elles débordent dans le vide.
   */
  private fillCells(mask: Set<string>, z: number, palette: Part[], colorId: string, anchor: boolean | 'prune' = false): void {
    const below = (x: number, y: number) => this.studs.get(key(x, y, z))
    if (anchor && z > 0) this.anchorOverhangs(mask, z, palette, colorId, anchor === 'prune')
    const cells = [...mask].map((k) => k.split(',').map(Number) as [number, number]).sort((p, q) => p[1] - q[1] || p[0] - q[0])
    for (const [x, y] of cells) {
      if (!mask.has(`${x},${y}`)) continue
      let best: { part: Part; rot: Rot; fw: number; fd: number; score: number } | null = null
      for (const part of palette)
        for (const rot of (part.w === part.d ? [0] : [0, 90]) as Rot[]) {
          const fw = rot ? part.d : part.w
          const fd = rot ? part.w : part.d
          let fits = true
          let unsupported = 0
          const under = new Set<number>()
          for (let dy = 0; dy < fd && fits; dy++)
            for (let dx = 0; dx < fw; dx++) {
              if (!mask.has(`${x + dx},${y + dy}`)) { fits = false; break }
              const u = below(x + dx, y + dy)
              if (u !== undefined) under.add(u)
              else unsupported++
            }
          if (!fits) continue
          // Pénalise les bords alignés sur un joint du rang inférieur.
          const seam = (edge: [number, number, number, number][]) => {
            let total = 0
            let aligned = 0
            for (const [ix, iy, ox, oy] of edge) {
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
          // Porte-à-faux : une pièce appuyée qui déborde dans le vide vaut mieux qu'une pièce sans appui.
          const overhang = z > 0 ? (under.size ? 1.5 * unsupported : -5) : 0
          const score = fw * fd + 4 * Math.max(0, under.size - 1) - 6 * (seam(right) + seam(bottom)) + overhang
          if (!best || score > best.score) best = { part, rot, fw, fd, score }
        }
      if (!best) throw new BuildError(`impossible de couvrir la cellule [${x},${y},${z}]`)
      this.place(best.part.id, colorId, [x, y, z], best.rot)
      for (let dy = 0; dy < best.fd; dy++) for (let dx = 0; dx < best.fw; dx++) mask.delete(`${x + dx},${y + dy}`)
    }
  }

  /**
   * Accroches d'abord : chaque cellule sans appui relié au sol (surplomb, ou
   * posée sur une pièce elle-même encore en l'air) reçoit une pièce qui déborde
   * depuis un appui sûr, avant que le pavage glouton ne prenne ses voisines.
   */
  private anchorOverhangs(mask: Set<string>, z: number, palette: Part[], colorId: string, prune = false): void {
    const firm = (x: number, y: number) => {
      const u = this.studs.get(key(x, y, z))
      return u !== undefined && this.grounded(u)
    }
    const around = [[1, 0], [-1, 0], [0, 1], [0, -1]]
    // Distance de chaque cellule à l'appui le plus proche, à travers les cellules à remplir.
    const dist = new Map<string, number>()
    let frontier = [...mask].filter((k) => { const [x, y] = k.split(',').map(Number); return firm(x, y) })
    for (const k of frontier) dist.set(k, 0)
    for (let d = 1; frontier.length; d++) {
      const next: string[] = []
      for (const k of frontier) {
        const [x, y] = k.split(',').map(Number)
        for (const [ax, ay] of around) {
          const nk = `${x + ax},${y + ay}`
          if (mask.has(nk) && !dist.has(nk)) { dist.set(nk, d); next.push(nk) }
        }
      }
      frontier = next
    }
    // Les cellules les plus éloignées d'abord : leur pièce, la plus longue, traverse les autres jusqu'à l'appui.
    const needy = [...mask]
      .filter((k) => dist.get(k) !== 0)
      .sort((a, b) => (dist.get(b) ?? Infinity) - (dist.get(a) ?? Infinity))
      .map((k) => k.split(',').map(Number) as [number, number])
    for (const [cx, cy] of needy) {
      if (!mask.has(`${cx},${cy}`)) continue
      let best: { part: Part; rot: Rot; x: number; y: number; fw: number; fd: number; score: number } | null = null
      for (const part of palette)
        for (const rot of (part.w === part.d ? [0] : [0, 90]) as Rot[]) {
          const fw = rot ? part.d : part.w
          const fd = rot ? part.w : part.d
          for (let oy = cy - fd + 1; oy <= cy; oy++)
            for (let ox = cx - fw + 1; ox <= cx; ox++) {
              let fits = true
              let supported = 0
              const under = new Set<number>()
              for (let dy = 0; dy < fd && fits; dy++)
                for (let dx = 0; dx < fw; dx++) {
                  if (!mask.has(`${ox + dx},${oy + dy}`)) { fits = false; break }
                  if (firm(ox + dx, oy + dy)) { under.add(this.studs.get(key(ox + dx, oy + dy, z))!); supported++ }
                }
              if (!fits || !supported) continue
              const covers = (x: number, y: number) => x >= ox && x < ox + fw && y >= oy && y < oy + fd
              // Ne pas isoler une voisine en l'air : elle doit garder, en ligne droite et hors de cette
              // pièce, un chemin de cellules libres jusqu'à un appui (la portée d'une brique de 6).
              const reaches = (x: number, y: number) =>
                around.some(([bx, by]) => {
                  for (let i = 1; i <= 5; i++) {
                    const [mx, my] = [x + bx * i, y + by * i]
                    if (covers(mx, my) || !mask.has(`${mx},${my}`)) return false
                    if (firm(mx, my)) return true
                  }
                  return false
                })
              let stranded = 0
              const seen = new Set<string>()
              for (let dy = 0; dy < fd; dy++)
                for (let dx = 0; dx < fw; dx++)
                  for (const [ax, ay] of around) {
                    const nx = ox + dx + ax
                    const ny = oy + dy + ay
                    const nk = `${nx},${ny}`
                    if (covers(nx, ny) || seen.has(nk) || !mask.has(nk) || firm(nx, ny)) continue
                    seen.add(nk)
                    if (!reaches(nx, ny)) stranded++
                  }
              // Au moins autant d'appui que de vide, puis la pièce la plus grande.
              const hang = fw * fd - supported
              const score = Math.min(supported, hang) * 3 + 4 * (under.size - 1) + supported - Math.max(0, hang - supported) * 2 - 10 * stranded
              if (!best || score > best.score) best = { part, rot, x: ox, y: oy, fw, fd, score }
            }
        }
      if (!best) {
        // Aucun appui à portée. Sans `prune`, le pavage glouton s'en charge et la pièce pendra sous
        // celle du dessus (ou la validation tranchera) ; avec, la cellule est retirée du volume.
        if (prune) {
          mask.delete(`${cx},${cy}`)
          this.pruned.push([cx, cy, z])
        }
        continue
      }
      this.place(best.part.id, colorId, [best.x, best.y, z], best.rot)
      for (let dy = 0; dy < best.fd; dy++) for (let dx = 0; dx < best.fw; dx++) mask.delete(`${best.x + dx},${best.y + dy}`)
    }
  }

  // ----------------------------------------------------------------- sculpt

  /**
   * Sculpte un volume libre décrit par une fonction `voxel(x, y, z)` qui rend
   * une couleur ou `null` (z en plates). Les cellules uniformes sur un rang de
   * 3 plates deviennent des briques, les autres des plates. Avec `smooth`, les
   * marches exposées vers le haut sont remplacées par des pentes 45°.
   */
  sculpt(op: SculptOptions): this {
    const [x0, y0, z0] = op.from
    const [w, d, hPlates] = op.size
    if ([x0, y0, z0, w, d, hPlates].some((v) => !Number.isInteger(v)) || w < 1 || d < 1 || hPlates < 1)
      throw new BuildError('sculpt : from/size doivent être des entiers positifs')
    const colorOf = new Map<string, string>()
    const at = (x: number, y: number, z: number): string | null => {
      if (x < x0 || x >= x0 + w || y < y0 || y >= y0 + d || z < z0 || z >= z0 + hPlates) return null
      const raw = op.voxel(x, y, z)
      if (!raw) return null
      let id = colorOf.get(raw)
      if (!id) colorOf.set(raw, (id = this.resolve('brick_1x1', raw).color))
      return id
    }
    const smooth = op.smooth === undefined || op.smooth === true ? () => true : op.smooth === false ? () => false : op.smooth
    const slopeIds: Record<number, string> = { 4: 'slope_45_2x4', 3: 'slope_45_2x3', 2: 'slope_45_2x2', 1: 'slope_45_2x1' }
    // Direction vers l'extérieur de la marche : [dx, dy, rotation de la pente, axe du bord]
    const dirs: [number, number, Rot][] = [[0, -1, 0], [0, 1, 180], [-1, 0, 270], [1, 0, 90]]

    for (let z = z0; z < z0 + hPlates; z += 3) {
      const bricks = new Map<string, Set<string>>() // couleur -> cellules en briques
      const plates: Map<string, Set<string>>[] = [new Map(), new Map(), new Map()]
      const add = (m: Map<string, Set<string>>, color: string, x: number, y: number) => {
        if (!m.has(color)) m.set(color, new Set())
        m.get(color)!.add(`${x},${y}`)
      }
      for (let y = y0; y < y0 + d; y++)
        for (let x = x0; x < x0 + w; x++) {
          const v = [at(x, y, z), at(x, y, z + 1), at(x, y, z + 2)]
          if (v[0] && v[0] === v[1] && v[1] === v[2]) add(bricks, v[0], x, y)
          else v.forEach((c, k) => c && add(plates[k], c, x, y))
        }
      const emptyCourse = (x: number, y: number) => !at(x, y, z) && !at(x, y, z + 1) && !at(x, y, z + 2)
      const around = [[1, 0], [-1, 0], [0, 1], [0, -1]]
      /** Cellule pleine sans tenon dessous : elle devra s'accrocher à ses voisines. */
      const hangs = (x: number, y: number) => z > 0 && !!at(x, y, z) && this.studs.get(key(x, y, z)) === undefined
      // Une brique en surplomb ne tient que si une même pièce, donc une même couleur, la relie à une
      // cellule bien appuyée. Quand une limite de couleur l'en sépare, les cellules du chemin le plus
      // court vers un appui prennent sa couleur : la limite recule d'un ou deux tenons.
      if (z > 0) {
        const colorAt = new Map<string, string>()
        for (const [color, cells] of bricks) for (const k of cells) colorAt.set(k, color)
        const firm = (x: number, y: number) => {
          const u = this.studs.get(key(x, y, z))
          return u !== undefined && this.grounded(u)
        }
        const REACH = 5 // avec la cellule en surplomb : une brique de 6 au plus
        for (const k of [...colorAt.keys()]) {
          const color = colorAt.get(k)! // couleur du moment : un passage précédent a pu la changer
          const [x, y] = k.split(',').map(Number)
          if (firm(x, y)) continue
          let best: string[] | null = null
          let reachable = false
          for (const [dx, dy] of around) {
            const path: string[] = []
            for (let i = 1; i <= REACH; i++) {
              const [nx, ny] = [x + dx * i, y + dy * i]
              const nk = `${nx},${ny}`
              if (!colorAt.has(nk)) break
              path.push(nk)
              if (!firm(nx, ny)) continue
              // Deux tenons d'appui valent mieux qu'un : on prend la cellule suivante si elle est appuyée aussi.
              const next = `${nx + dx},${ny + dy}`
              // (sauf si le chemin est déjà de la bonne couleur et qu'elle ne l'est pas : il se suffit)
              const pure = path.every((c) => colorAt.get(c) === color)
              if (i < REACH && colorAt.has(next) && firm(nx + dx, ny + dy) && (!pure || colorAt.get(next) === color)) path.push(next)
              if (path.every((c) => colorAt.get(c) === color)) reachable = true
              else if (!best || path.length < best.length) best = path
              break
            }
          }
          if (reachable || !best) continue
          for (const nk of best) {
            bricks.get(colorAt.get(nk)!)!.delete(nk)
            bricks.get(color)!.add(nk)
            colorAt.set(nk, color)
          }
        }
      }

      // Pentes : cellule A exposée vers le haut et vers l'extérieur, B sa voisine intérieure.
      for (const [color, cells] of bricks) {
        const rb = findColor(color)!.rebrickable
        const lengths = [4, 3, 2, 1].filter((l) => isCommon(slopeIds[l], rb))
        if (!lengths.includes(1)) continue
        for (const [dx, dy, rot] of dirs) {
          const picked: [number, number][] = []
          for (const k of [...cells]) {
            const [ax, ay] = k.split(',').map(Number)
            const bx = ax - dx
            const by = ay - dy
            if (!cells.has(k) || !cells.has(`${bx},${by}`)) continue
            if (at(ax, ay, z + 3) || !emptyCourse(ax + dx, ay + dy) || !smooth(ax, ay, z, dx, dy)) continue
            // Une voisine en surplomb aura besoin de ces cellules pour s'accrocher : on y garde des briques.
            if ([[ax, ay], [bx, by]].some(([px, py]) => around.some(([ex, ey]) => hangs(px + ex, py + ey) && !(px + ex === ax && py + ey === ay)))) continue
            // Une pente doit reposer sur quelque chose : le sol, ou un tenon sous l'une de ses deux cellules.
            if (z > 0 && this.studs.get(key(ax, ay, z)) === undefined && this.studs.get(key(bx, by, z)) === undefined) continue
            cells.delete(k)
            cells.delete(`${bx},${by}`)
            picked.push([ax, ay])
          }
          // Regroupe les pentes voisines le long du bord en pièces plus longues.
          const along = dx === 0 ? 0 : 1 // indice de la coordonnée qui court le long du bord
          picked.sort((p, q) => p[1 - along] - q[1 - along] || p[along] - q[along])
          for (let i = 0; i < picked.length; ) {
            let run = 1
            while (i + run < picked.length && picked[i + run][1 - along] === picked[i][1 - along] && picked[i + run][along] === picked[i][along] + run) run++
            let done = 0
            while (done < run) {
              const len = lengths.find((l) => l <= run - done)!
              const [ax, ay] = picked[i + done]
              // Coin (x min, y min) de l'empreinte : A est du côté bas, B du côté haut.
              const origin: Vec3 = [dx === 1 ? ax - 1 : ax, dy === 1 ? ay - 1 : ay, z]
              this.place(slopeIds[len], color, origin, rot)
              done += len
            }
            i += run
          }
        }
      }
      // Pentes inversées : cellule A en surplomb, sans rien dessous ni vers l'extérieur ; B, sa voisine
      // intérieure, repose sur un tenon. La pièce tient par B et porte normalement le rang du dessus.
      if (z > 0 && op.smoothUnder) {
        const under = op.smoothUnder === true ? () => true : op.smoothUnder
        const firm = (x: number, y: number) => {
          const u = this.studs.get(key(x, y, z))
          return u !== undefined && this.grounded(u)
        }
        const taken = new Set<string>() // cellules déjà prises par une pente inversée
        const bare = (x: number, y: number) => this.studs.get(key(x, y, z)) === undefined && !at(x, y, z - 1) && !this.occ.has(key(x, y, z - 1))
        for (const [color, cells] of bricks) {
          const rb = findColor(color)!.rebrickable
          // Selon la couleur, la 2×1 ou la 2×2 inversée peut manquer : on pose ce qui existe.
          const single = isCommon('slope_45_2x1_inv', rb)
          const wide = isCommon('slope_45_2x2_inv', rb)
          if (!single && !wide) continue
          for (const [dx, dy, rot] of dirs) {
            const fits = (ax: number, ay: number) => {
              const [bx, by] = [ax - dx, ay - dy]
              if (!cells.has(`${ax},${ay}`) || !cells.has(`${bx},${by}`)) return false
              if (!bare(ax, ay) || !firm(bx, by) || !emptyCourse(ax + dx, ay + dy) || !under(ax, ay, z, dx, dy)) return false
              // Les voisines en surplomb doivent pouvoir se passer de ces deux cellules pour s'accrocher.
              const lateral = [[ax + dy, ay + dx], [ax - dy, ay - dx]]
              if (lateral.some(([px, py]) => hangs(px, py) && !taken.has(`${px},${py}`) && !(cells.has(`${px - dx},${py - dy}`) && firm(px - dx, py - dy)))) return false
              return !around.some(([ex, ey]) => hangs(bx + ex, by + ey) && !taken.has(`${bx + ex},${by + ey}`) && !(bx + ex === ax && by + ey === ay))
            }
            const along = dx === 0 ? 0 : 1 // indice de la coordonnée qui court le long du bord
            const picked = [...cells].map((k) => k.split(',').map(Number) as [number, number]).filter(([ax, ay]) => fits(ax, ay))
            picked.sort((p, q) => p[1 - along] - q[1 - along] || p[along] - q[along])
            for (let i = 0; i < picked.length; ) {
              const [ax, ay] = picked[i]
              const next = picked[i + 1]
              const pair = wide && next !== undefined && next[1 - along] === picked[i][1 - along] && next[along] === picked[i][along] + 1
              if (!fits(ax, ay) || (pair ? !fits(next[0], next[1]) : !single)) { i++; continue }
              for (const [px, py] of pair ? [picked[i], next] : [picked[i]]) {
                for (const k of [`${px},${py}`, `${px - dx},${py - dy}`]) { cells.delete(k); taken.add(k) }
              }
              this.place(pair ? 'slope_45_2x2_inv' : 'slope_45_2x1_inv', color, [dx === 1 ? ax - 1 : ax, dy === 1 ? ay - 1 : ay, z], rot)
              i += pair ? 2 : 1
            }
          }
        }
      }
      for (const [color, cells] of bricks) this.fillCells(cells, z, this.palette('brick', color, op), color, op.prune ? 'prune' : true)
      plates.forEach((level, k) => {
        for (const [color, cells] of level) this.fillCells(cells, z + k, this.palette('plate', color, op), color, true)
      })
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
