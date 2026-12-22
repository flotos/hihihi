// Validation d'un modèle : pièces et couleurs réelles, collisions, assemblage
// d'un seul tenant, liaisons fragiles, équilibre, disponibilité à l'achat.
import { availability, findPart, footprint, overhangCells, studCells, underCells, AVAILABILITY_DATE, AVAILABILITY_YEAR, RARE_SETS } from './catalog.ts'
import { findColor } from './colors.ts'
import { buildSteps } from './ldraw/export.ts'
import type { Model } from './model.ts'

export interface Issue {
  code: string
  message: string
  /** Index des pièces concernées dans model.placements. */
  parts?: number[]
}

export interface Report {
  ok: boolean
  errors: Issue[]
  warnings: Issue[]
  stats: {
    parts: number
    lots: number
    /** Dimensions hors tout en tenons / plates et en centimètres. */
    size: { studs: [number, number]; plates: number; cm: [number, number, number] }
    assemblies: number
    steps: number
  }
}

const key = (x: number, y: number, z: number) => `${x},${y},${z}`
const describe = (m: Model, i: number) => {
  const p = m.placements[i]
  return `${p.part} ${p.color} en [${p.x},${p.y},${p.z}]`
}

export function validate(model: Model, opts: { year?: number } = {}): Report {
  const errors: Issue[] = []
  const warnings: Issue[] = []
  const n = model.placements.length
  const occ = new Map<string, number>()
  const studs = new Map<string, number>()
  const lots = new Map<string, number[]>()
  const min = [Infinity, Infinity, Infinity]
  const max = [-Infinity, -Infinity, -Infinity]
  const valid: boolean[] = []

  if (n === 0) errors.push({ code: 'empty', message: 'Le modèle ne contient aucune pièce.' })

  model.placements.forEach((p, i) => {
    const part = findPart(p.part)
    const color = findColor(p.color)
    valid[i] = false
    if (!part) return void errors.push({ code: 'unknown-part', message: `Pièce inconnue « ${p.part} » (index ${i}).`, parts: [i] })
    if (!color) return void errors.push({ code: 'unknown-color', message: `Couleur inconnue « ${p.color} » (index ${i}).`, parts: [i] })
    if (![p.x, p.y, p.z].every(Number.isInteger) || ![0, 90, 180, 270].includes(p.rot))
      return void errors.push({ code: 'off-grid', message: `Position ou rotation hors grille pour ${describe(model, i)}.`, parts: [i] })
    // Sous le sol : réservé aux accessoires suspendus, clipsés après coup (étape imposée).
    if (p.z < 0 && p.step === undefined)
      return void errors.push({
        code: 'below-ground',
        message: `${describe(model, i)} est sous le sol (z < 0). Seule une pièce suspendue sous le modèle, avec une étape imposée (step), peut y descendre.`,
        parts: [i],
      })
    valid[i] = true
    const fp = footprint(part, p.rot)
    for (let dz = 0; dz < part.h; dz++)
      for (let dy = 0; dy < fp.d; dy++)
        for (let dx = 0; dx < fp.w; dx++) {
          const k = key(p.x + dx, p.y + dy, p.z + dz)
          const other = occ.get(k)
          if (other !== undefined && other !== i) {
            if (!errors.some((e) => e.code === 'collision' && e.parts![0] === other && e.parts![1] === i))
              errors.push({
                code: 'collision',
                message: `Collision : ${describe(model, i)} chevauche ${describe(model, other)} (cellule [${k}]).`,
                parts: [other, i],
              })
          } else occ.set(k, i)
        }
    for (const [ci, cj] of studCells(part, p.rot)) studs.set(key(p.x + ci, p.y + cj, p.z + part.h), i)
    min[0] = Math.min(min[0], p.x); max[0] = Math.max(max[0], p.x + fp.w)
    min[1] = Math.min(min[1], p.y); max[1] = Math.max(max[1], p.y + fp.d)
    min[2] = Math.min(min[2], p.z); max[2] = Math.max(max[2], p.z + part.h)
    const lot = `${part.id}|${color.id}`
    if (!lots.has(lot)) lots.set(lot, [])
    lots.get(lot)!.push(i)
  })

  // --- Graphe de liaisons tenon -> dessous de pièce.
  const links = new Map<string, number>() // "a|b" (a dessous, b dessus) -> nb de tenons
  const adj: Set<number>[] = Array.from({ length: n }, () => new Set())
  model.placements.forEach((p, i) => {
    if (!valid[i]) return
    const part = findPart(p.part)!
    for (const [dx, dy] of underCells(part, p.rot)) {
      const under = studs.get(key(p.x + dx, p.y + dy, p.z))
      if (under === undefined || under === i) continue
      const k = `${under}|${i}`
      links.set(k, (links.get(k) ?? 0) + 1)
      adj[under].add(i)
      adj[i].add(under)
    }
    // Sous un porte-à-faux (pente inversée), un tenon buterait dans la pente.
    for (const [dx, dy] of overhangCells(part, p.rot)) {
      const under = studs.get(key(p.x + dx, p.y + dy, p.z))
      if (under !== undefined && under !== i)
        errors.push({
          code: 'collision',
          message: `Collision : un tenon de ${describe(model, under)} bute sous le porte-à-faux de ${describe(model, i)} (cellule [${key(p.x + dx, p.y + dy, p.z)}]).`,
          parts: [under, i],
        })
    }
  })
  // Niveau du sol : le plus bas, hors pièces suspendues sous le modèle (z < 0).
  const aboveGround = model.placements.filter((p, i) => valid[i] && p.z >= 0).map((p) => p.z)
  const ground = aboveGround.length ? Math.min(...aboveGround) : min[2]

  // --- Composantes connexes : un set doit tenir d'un seul bloc.
  const comp = new Array<number>(n).fill(-1)
  const groups: number[][] = []
  for (let i = 0; i < n; i++) {
    if (!valid[i] || comp[i] !== -1) continue
    const group: number[] = []
    const stack = [i]
    comp[i] = groups.length
    while (stack.length) {
      const cur = stack.pop()!
      group.push(cur)
      for (const nb of adj[cur]) if (comp[nb] === -1) { comp[nb] = groups.length; stack.push(nb) }
    }
    groups.push(group)
  }
  if (groups.length > 1) {
    groups.sort((a, b) => b.length - a.length)
    const main = groups[0]
    for (const g of groups.slice(1)) {
      const lowest = Math.min(...g.map((i) => model.placements[i].z))
      const sample = g.slice(0, 3).map((i) => describe(model, i)).join(' ; ')
      const more = g.length > 3 ? ` … (+${g.length - 3})` : ''
      errors.push({
        code: lowest > 0 ? 'floating' : 'detached',
        message:
          lowest > 0
            ? `${g.length} pièce(s) flottante(s), reliée(s) à rien : ${sample}${more}. Chaque pièce doit s'emboîter sur un tenon (ou en recevoir un) relié au reste.`
            : `${g.length} pièce(s) posée(s) au sol mais non reliée(s) à l'assemblage principal (${main.length} pièces) : ${sample}${more}. Ajoutez une plaque de base ou des pièces qui croisent les joints.`,
        parts: g,
      })
    }
  }

  // --- Liaisons fragiles : sous-ensemble tenu par un seul tenon (point d'articulation).
  if (groups.length === 1 && n > 1) {
    const linkCount = (a: number, b: number) => (links.get(`${a}|${b}`) ?? 0) + (links.get(`${b}|${a}`) ?? 0)
    model.placements.forEach((_, i) => {
      if (!valid[i]) return
      let total = 0
      for (const nb of adj[i]) total += linkCount(i, nb)
      if (total === 1) {
        const part = findPart(model.placements[i].part)!
        if (part.w * part.d > 1)
          warnings.push({
            code: 'weak-link',
            message: `${describe(model, i)} ne tient que par un seul tenon : elle pivotera. Décalez-la ou ajoutez une pièce qui la verrouille.`,
            parts: [i],
          })
      }
    })
  }

  // --- Pièces qui ne reposent sur rien : elles tiennent par le dessus, à clipser par-dessous.
  if (groups.length === 1) {
    const hanging: number[] = []
    // Une forme montée à l'envers se renverse : ce qui pend dans le modèle fini s'y pose par-dessus, sur ses tenons.
    const flipped = new Set((model.forms ?? []).filter((f) => f.flip).map((f) => f.id))
    const laid = new Set<number>()
    model.placements.forEach((p, i) => {
      if (!valid[i] || p.form === undefined || !flipped.has(p.form)) return
      for (const [dx, dy] of underCells(findPart(p.part)!, p.rot)) {
        const under = studs.get(key(p.x + dx, p.y + dy, p.z))
        if (under !== undefined && under !== i && model.placements[under].form === p.form) laid.add(under)
      }
    })
    model.placements.forEach((p, i) => {
      if (!valid[i] || p.z <= ground || laid.has(i)) return
      for (const [dx, dy] of underCells(findPart(p.part)!, p.rot)) {
        const under = studs.get(key(p.x + dx, p.y + dy, p.z))
        if (under !== undefined && under !== i) return
      }
      hanging.push(i)
    })
    const suspended = model.placements.flatMap((p, i) => (valid[i] && p.z < 0 ? [i] : []))
    if (suspended.length)
      warnings.push({
        code: 'suspended',
        message: `${suspended.length} pièce(s) suspendue(s) sous le modèle (z < 0) : elles ne tiennent que par le serrage des tenons. Voulu pour un accessoire amovible léger.`,
        parts: suspended,
      })
    if (hanging.length) {
      const sample = hanging.slice(0, 3).map((i) => describe(model, i)).join(' ; ')
      warnings.push({
        code: 'hanging',
        message: `${hanging.length} pièce(s) ne reposent sur aucun tenon et s'accrochent sous la pièce du dessus : ${sample}${hanging.length > 3 ? ` … (+${hanging.length - 3})` : ''}. Voulu pour un détail (une langue) ; sinon, décalez-les sur un appui.`,
        parts: hanging,
      })
    }
  }

  // --- Équilibre : centre de gravité au-dessus de la zone d'appui au sol.
  if (errors.length === 0 && n > 0) {
    let mass = 0, cx = 0, cy = 0
    let sx0 = Infinity, sx1 = -Infinity, sy0 = Infinity, sy1 = -Infinity
    for (const p of model.placements) {
      const part = findPart(p.part)!
      const fp = footprint(part, p.rot)
      const m = fp.w * fp.d * part.h
      mass += m
      cx += m * (p.x + fp.w / 2)
      cy += m * (p.y + fp.d / 2)
      if (p.z === ground) {
        sx0 = Math.min(sx0, p.x); sx1 = Math.max(sx1, p.x + fp.w)
        sy0 = Math.min(sy0, p.y); sy1 = Math.max(sy1, p.y + fp.d)
      }
    }
    cx /= mass; cy /= mass
    if (cx < sx0 || cx > sx1 || cy < sy0 || cy > sy1)
      warnings.push({
        code: 'unbalanced',
        message: `Le centre de gravité (x ${cx.toFixed(1)}, y ${cy.toFixed(1)}) sort de la zone d'appui au sol (x ${sx0}–${sx1}, y ${sy0}–${sy1}) : le modèle basculera.`,
      })
  }

  // --- Disponibilité : la pièce existe-t-elle dans cette couleur ?
  const year = opts.year ?? AVAILABILITY_YEAR
  for (const [lot, indexes] of lots) {
    const [partId, colorId] = lot.split('|')
    const color = findColor(colorId)!
    const a = availability(partId, color.rebrickable)
    if (!a || (a.sets === 0 && a.elements.length === 0))
      errors.push({
        code: 'no-such-element',
        message: `${partId} n'a jamais été produite en ${color.name} (données Rebrickable du ${AVAILABILITY_DATE}) : ${indexes.length} pièce(s) inachetable(s). Voir \`brick parts ${partId}\` pour les couleurs existantes.`,
        parts: indexes,
      })
    else if (a.sets === 0)
      warnings.push({
        code: 'rare',
        message: `${partId} en ${color.name} est un élément LEGO référencé mais absent de tout set (×${indexes.length}) : disponibilité incertaine.`,
        parts: indexes,
      })
    else if (a.to < year - 3)
      warnings.push({
        code: 'retired',
        message: `${partId} en ${color.name} n'apparaît plus dans un set depuis ${a.to} (×${indexes.length}) : absente de Pick a Brick, plus chère en occasion.`,
        parts: indexes,
      })
    else if (a.sets > 0 && a.sets < RARE_SETS)
      warnings.push({
        code: 'rare',
        message: `${partId} en ${color.name} n'existe que dans ${a.sets} set(s) (×${indexes.length}) : rare, donc chère.`,
        parts: indexes,
      })
  }

  const steps = n ? buildSteps(model).length : 0
  const size = n && Number.isFinite(min[0]) ? [max[0] - min[0], max[1] - min[1], max[2] - min[2]] : [0, 0, 0]
  return {
    ok: errors.length === 0,
    errors,
    warnings,
    stats: {
      parts: n,
      lots: lots.size,
      size: {
        studs: [size[0], size[1]],
        plates: size[2],
        cm: [round1(size[0] * 0.8), round1(size[1] * 0.8), round1(size[2] * 0.32 + 0.17)],
      },
      assemblies: groups.length,
      steps,
    },
  }
}

const round1 = (v: number) => Math.round(v * 10) / 10

/** Vue texte par niveau : une lettre par couleur, majuscule = bas de pièce à ce niveau. */
export function layerView(model: Model): string {
  const cells = new Map<string, { letter: string; base: boolean }>()
  const letters = new Map<string, string>()
  const used = new Set<string>()
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z1 = 0
  const starts = new Set<number>()
  for (const p of model.placements) {
    const part = findPart(p.part)
    if (!part) continue
    if (!letters.has(p.color)) {
      const letter = [...p.color.replace(/_/g, '').toUpperCase(), ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].find((ch) => !used.has(ch)) ?? '?'
      used.add(letter)
      letters.set(p.color, letter)
    }
    const fp = footprint(part, p.rot)
    starts.add(p.z)
    for (let dz = 0; dz < part.h; dz++)
      for (let dy = 0; dy < fp.d; dy++)
        for (let dx = 0; dx < fp.w; dx++)
          cells.set(key(p.x + dx, p.y + dy, p.z + dz), { letter: letters.get(p.color)!, base: dz === 0 })
    x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x + fp.w)
    y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y + fp.d)
    z1 = Math.max(z1, p.z + part.h)
  }
  if (!Number.isFinite(x0)) return '(modèle vide)'
  const out: string[] = [
    `Légende : ${[...letters].map(([c, l]) => `${l}=${c}`).join(' ')}   (majuscule = pièce qui démarre à ce niveau, minuscule = pièce qui continue, . = vide)`,
    `x de ${x0} à ${x1 - 1} (gauche→droite), y de ${y0} à ${y1 - 1} (haut→bas)`,
  ]
  for (const z of [...starts].sort((a, b) => a - b)) {
    out.push(`z=${z}`)
    for (let y = y0; y < y1; y++) {
      let row = ''
      for (let x = x0; x < x1; x++) {
        const c = cells.get(key(x, y, z))
        row += c ? (c.base ? c.letter : c.letter.toLowerCase()) : '.'
      }
      out.push('  ' + row)
    }
  }
  return out.join('\n')
}
