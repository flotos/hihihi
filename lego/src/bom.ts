// Nomenclature (liste de pièces) et exports d'achat.
import { availability, findPart, type Part } from './catalog.ts'
import { findColor, type Color } from './colors.ts'
import type { Model } from './model.ts'

export interface Lot {
  part: Part
  color: Color
  qty: number
  /** Numéro d'élément LEGO (pièce + couleur) le plus récent, s'il existe. */
  element?: string
  sets: number
  lastYear?: number
}

export function bom(model: Model): Lot[] {
  const lots = new Map<string, Lot>()
  for (const p of model.placements) {
    const part = findPart(p.part)
    const color = findColor(p.color)
    if (!part || !color) continue
    const k = `${part.id}|${color.id}`
    let lot = lots.get(k)
    if (!lot) {
      const a = availability(part.id, color.rebrickable)
      lot = { part, color, qty: 0, element: a?.elements[0], sets: a?.sets ?? 0, lastYear: a?.to || undefined }
      lots.set(k, lot)
    }
    lot.qty++
  }
  return [...lots.values()].sort((a, b) => b.qty - a.qty || a.part.id.localeCompare(b.part.id) || a.color.id.localeCompare(b.color.id))
}

const xml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/**
 * Liste de souhaits BrickLink (XML). À coller dans
 * https://www.bricklink.com/v2/wanted/upload.page ; aussi acceptée par
 * https://www.brickowl.com/wishlist/import.
 */
export function toBrickLinkXml(lots: Lot[], opts: { condition?: 'N' | 'U' | 'X'; remarks?: string } = {}): string {
  const condition = opts.condition ?? 'X'
  const items = lots.map((l) =>
    [
      '<ITEM>',
      '<ITEMTYPE>P</ITEMTYPE>',
      `<ITEMID>${xml(l.part.bricklink)}</ITEMID>`,
      `<COLOR>${l.color.bricklink}</COLOR>`,
      `<MINQTY>${l.qty}</MINQTY>`,
      ...(condition !== 'X' ? [`<CONDITION>${condition}</CONDITION>`] : []),
      ...(opts.remarks ? [`<REMARKS>${xml(opts.remarks)}</REMARKS>`] : []),
      '</ITEM>',
    ].join(''),
  )
  return `<INVENTORY>\n${items.join('\n')}\n</INVENTORY>\n`
}

/** CSV Rebrickable (import d'une liste de pièces ou d'un MOC). */
export function toRebrickableCsv(lots: Lot[]): string {
  return 'Part,Color,Quantity\n' + lots.map((l) => `${l.part.rebrickable},${l.color.rebrickable},${l.qty}`).join('\n') + '\n'
}

/**
 * CSV LEGO Pick a Brick (« Envoyer la liste » sur lego.com) : numéros
 * d'élément + quantité, 200 lignes maximum par fichier. Les lots sans élément
 * connu sont renvoyés à part.
 */
export function toPickABrickCsv(lots: Lot[]): { files: string[]; missing: Lot[] } {
  const rows = lots.filter((l) => l.element).map((l) => `${l.element},${l.qty}`)
  const files: string[] = []
  for (let i = 0; i < rows.length; i += 200) files.push('elementId,quantity\n' + rows.slice(i, i + 200).join('\n') + '\n')
  return { files, missing: lots.filter((l) => !l.element) }
}

export function toBomMarkdown(lots: Lot[]): string {
  const total = lots.reduce((s, l) => s + l.qty, 0)
  const head = [
    `**${total} pièces, ${lots.length} références**`,
    '',
    '| Qté | Pièce | Couleur | BrickLink | Élément LEGO | Sets | Dernière année |',
    '|---:|---|---|---|---|---:|---:|',
  ]
  const rows = lots.map(
    (l) =>
      `| ${l.qty} | ${l.part.name} (\`${l.part.id}\`) | ${l.color.name} | ${l.part.bricklink} / ${l.color.bricklink} | ${l.element ?? '—'} | ${l.sets} | ${l.lastYear ?? '—'} |`,
  )
  return [...head, ...rows].join('\n') + '\n'
}

export function bomJson(lots: Lot[]) {
  return lots.map((l) => ({
    qty: l.qty,
    part: l.part.id,
    name: l.part.name,
    color: l.color.id,
    colorName: l.color.name,
    ldraw: { part: l.part.ldraw, color: l.color.ldraw },
    bricklink: { item: l.part.bricklink, color: l.color.bricklink },
    rebrickable: { part: l.part.rebrickable, color: l.color.rebrickable },
    lego: { design: l.part.design, color: l.color.lego, element: l.element ?? null },
    brickowl: l.part.brickowl || null,
    sets: l.sets,
    lastYear: l.lastYear ?? null,
  }))
}
