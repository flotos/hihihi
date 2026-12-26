// Notice de montage en PDF : une image par étape (les pièces neuves entourées), l'encadré des pièces à
// prendre, les sous-ensembles à part, le résultat à la dernière page, puis l'inventaire.
// Avec `secret`, rien ne montre ni ne nomme le modèle fini avant la page de fin.
// Les images viennent de viewer.html ouvert dans Chromium (Playwright) ; la mise en page est du HTML imprimé.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { bom, type Lot } from '../bom.ts'
import { FLIP, findPart, footprint, studCells, underCells } from '../catalog.ts'
import { findColor } from '../colors.ts'
import { buildStages, buildSteps, stepReport } from '../steps.ts'
import { validate } from '../validate.ts'
import type { Form, Model, Placement } from '../model.ts'
import { viewerHtml } from './viewer.ts'
import { launchChromium } from './png.ts'
import { heapKey, pieceKey, pruneShots, shotBase, shotPage, type ShotPage } from './shots.ts'

type Page = Awaited<ReturnType<Awaited<ReturnType<typeof launchChromium>>['newPage']>>

export interface NoticeOptions {
  /** Ne montre ni ne nomme le modèle fini avant la page de fin (cadeau, surprise). */
  secret?: boolean
  /** Suivi de l'avancement (une ligne par étape rendue). */
  progress?: (done: number, total: number) => void
  /** Reçoit, dans l'ordre du livret, ce que chaque image d'étape pose et sous quelle vue (essais de lisibilité). */
  onFrames?: (frames: NoticeFrame[]) => void
  /** Dossier où écrire chaque image d'étape telle qu'elle paraît dans le livret (001.png, 002.png…). */
  frameDir?: string
  /** Ne rendre que ces étapes (numéros à partir de 1) : pour relire vite quelques images après un réglage. */
  onlySteps?: number[]
}

/** Une image d'étape du livret : l'étape, sa lettre si l'étape a plusieurs images, la vue (rang) et les pièces qu'elle pose. */
export interface NoticeFrame {
  n: number; part?: string; view: number; placements: Placement[]
  /** Morceau de la notice (rang dans `buildStages`), et ce que l'image fait quand elle ne pose pas de pièces. */
  stage?: number
  act?: 'join' | 'flip'
}

interface Thumb { image: string; w: number; h: number; scale: number }
interface StepLine { key: string; qty: number; label: string; colorName: string }
const FAMILY: Record<string, string> = { brick: 'brique', plate: 'plate', tile: 'tuile', slope: 'pente', round: 'ronde', technic: 'brique Technic' }
export interface NoticeStep {
  n: number
  /** Lettre de l'image quand l'étape en a plusieurs : une image par couche empilée, celle du dessous d'abord. */
  part?: string
  image: string
  /** Vignette du montage entier, pièces neuves en rouge, quand l'image est un gros plan. */
  inset?: string | null
  /** Les pièces de l'image vues de dessus : sur quels tenons elles se posent. */
  top?: string | null
  /** Petite image d'un autre angle, pour une pièce neuve que l'image montre à peine. */
  alt?: string | null
  /** Petits blocs à clipser en main avant de les poser : leurs pièces l'une au-dessus de l'autre. */
  blocks?: string[]
  lines: StepLine[]
  /** Vue retenue (0 devant-droite, 1 devant-gauche, 2 et 3 de dos, 4 et 5 de plus haut) et si elle vient de changer. */
  view: number
  turned: boolean
  /** Les pièces de l'image se clipsent par-dessous. */
  under: boolean
  /** Pièces neuves que l'image ne montre pas (cachées par ce qui est déjà monté). */
  hidden?: number
  /** Des pièces de l'image ne tiennent pas encore au montage : l'image suivante les relie. */
  loose?: boolean
  /** Piles de l'image (des pièces de même emprise l'une sur l'autre) : leurs références, de bas en haut, et combien de fois. */
  piles?: { keys: string[]; times: number }[]
  /** Forme en cours (sous-ensemble monté à part) : sa lettre. */
  form?: string
  /** La forme se monte à l'envers : tenons vers la table. */
  upside?: boolean
  /** Assemblage : la lettre de la forme qui se clipse, et celles de ce qui est déjà réuni. */
  join?: { top: string; base: string }
  /** Retournement d'une forme montée à l'envers : telle qu'on vient de la monter, puis à l'endroit. */
  flip?: { from: string; to: string }
}
export interface NoticeData {
  name: string
  secret: boolean
  parts: number
  size: { cm: [number, number, number] }
  steps: NoticeStep[]
  /** Sous-ensemble amovible (monté à part, clipsé sous le modèle à la fin). */
  accessory?: { n: number; alone: string; attach: string; lines: StepLine[] }
  final: string
  lots: StepLine[]
  thumbs: Record<string, Thumb>
}

/** Pour chaque pièce, celles qui s'emboîtent avec elle par les tenons (dessus et dessous). */
function studLinks(placements: Placement[]): Map<Placement, Placement[]> {
  const studs = new Map<string, Placement>()
  for (const p of placements) {
    const part = findPart(p.part)
    if (part) for (const [a, b] of studCells(part, p.rot)) studs.set(`${p.x + a},${p.y + b},${p.z + part.h}`, p)
  }
  const links = new Map<Placement, Placement[]>(placements.map((p) => [p, []]))
  for (const p of placements) {
    const part = findPart(p.part)
    if (!part) continue
    for (const [a, b] of underCells(part, p.rot)) {
      const q = studs.get(`${p.x + a},${p.y + b},${p.z}`)
      if (q && q !== p && !links.get(p)!.includes(q)) { links.get(p)!.push(q); links.get(q)!.push(p) }
    }
  }
  return links
}

/** Cases communes à deux pièces vues de dessus. */
function shared(p: Placement, q: Placement): number {
  const a = footprint(findPart(p.part)!, p.rot), b = footprint(findPart(q.part)!, q.rot)
  return Math.max(0, Math.min(p.x + a.w, q.x + b.w) - Math.max(p.x, q.x)) * Math.max(0, Math.min(p.y + a.d, q.y + b.d) - Math.max(p.y, q.y))
}

/** Au-delà, une étape qui empile ses pièces est montrée couche par couche. */
const MAX_STACKED = 6
/**
 * Pièces par image, au plus. Les monteurs d'essai notaient mieux les images de quatre pièces, mais la notice en
 * devenait hachée (une soixantaine d'images d'une seule pièce) : six, tant que le lot tient dans une zone.
 */
const MAX_SHOWN = 6
/**
 * Exception pour un lot simple : tout au même niveau, ou des piles de même emprise dont les pieds sont au même
 * niveau. Rien ne s'y cache et la vue de dessus montre chaque pièce (ou le haut de chaque pile).
 */
const MAX_FLAT = 10
/** La pièce de `lot` sur laquelle `p` est en pile (même emprise, plus bas), s'il y en a une. */
function pileUnder(p: Placement, lot: Placement[]): Placement | undefined {
  const a = footprint(findPart(p.part)!, p.rot)
  return lot.find((q) => { const b = footprint(findPart(q.part)!, q.rot); return q.z < p.z && q.x === p.x && q.y === p.y && a.w === b.w && a.d === b.d })
}
/** Un lot simple : les pièces qui ne sont pas en pile sur une autre sont toutes au même niveau. */
const isFlat = (lot: Placement[]) => new Set(lot.filter((p) => !pileUnder(p, lot)).map((p) => p.z)).size <= 1
const capOf = (lot: Placement[]) => (isFlat(lot) ? MAX_FLAT : MAX_SHOWN)
/** Étendue d'une image, en tenons : au-delà le gros plan recule et la vue de dessus ne se compte plus. */
const MAX_SPAN = 12
/** Tenons vides entre les emprises de `p` et `q` (0 : elles se touchent ou se recouvrent). */
function apart(p: Placement, q: Placement): number {
  const fa = footprint(findPart(p.part)!, p.rot), fb = footprint(findPart(q.part)!, q.rot)
  return Math.max(p.x - (q.x + fb.w), q.x - (p.x + fa.w), p.y - (q.y + fb.d), q.y - (p.y + fa.d), 0)
}
/**
 * Découpe un lot de pièces en images : une zone de travail par image (deux pièces séparées de plus d'un tenon,
 * deux dans un petit lot, ne sont pas de la même zone ; une pièce isolée rejoint la zone voisine si elle est à
 * trois tenons au plus), puis `MAX_SHOWN` pièces au plus (`MAX_FLAT` pour un lot au même niveau ou en piles),
 * la zone coupée en deux dans sa longueur, au plus grand vide entre deux pièces. Une pièce reste après celles qui la portent.
 */
function zones(group: Placement[]): Placement[][] {
  let lots: Placement[][] = []
  // Un lot qui tient dans une image tolère deux tenons d'écart ; plus gros, à un tenon près, chacun sa zone.
  const reach = group.length > capOf(group) ? 1 : 2
  const left = new Set(group)
  while (left.size) {
    const [seed] = left
    const lot = [seed], stack = [seed]
    left.delete(seed)
    while (stack.length) { const p = stack.pop()!; for (const q of [...left]) if (apart(p, q) <= reach) { left.delete(q); lot.push(q); stack.push(q) } }
    lots.push(lot)
  }
  // Une pièce seule rejoint la zone voisine si elle en est à trois tenons au plus ; plus loin, elle a son image.
  const far = (a: Placement[], b: Placement[]) => Math.min(...a.flatMap((p) => b.map((q) => apart(p, q))))
  for (const one of lots.filter((l) => l.length === 1)) {
    const others = lots.filter((l) => l !== one)
    if (!others.length) break
    const next = others.reduce((a, b) => (far(b, one) < far(a, one) ? b : a))
    if (far(next, one) > 3) continue
    next.push(one[0])
    lots = others
  }
  const order = (lot: Placement[]) => group.filter((p) => lot.includes(p))
  const fp = (p: Placement) => footprint(findPart(p.part)!, p.rot)
  // Trop de pièces, ou une zone trop étalée (le cadrage recule et les tenons deviennent illisibles) : coupée en
  // deux dans sa longueur, autant de fois qu'il le faut.
  const halve = (lot: Placement[]): Placement[][] => {
    const span = (k: 'x' | 'y') => Math.max(...lot.map((p) => p[k] + (k === 'x' ? fp(p).w : fp(p).d))) - Math.min(...lot.map((p) => p[k]))
    const k = span('x') >= span('y') ? 'x' : 'y'
    const cap = capOf(lot)
    if (lot.length < 2 || (lot.length <= cap && span(k) <= MAX_SPAN)) return [lot]
    const mid = (p: Placement) => p[k] + (k === 'x' ? fp(p).w : fp(p).d) / 2
    const sorted = [...lot].sort((a, b) => mid(a) - mid(b))
    // La coupe passe au plus grand vide entre deux pièces voisines (au plus près du milieu à égalité), sans
    // laisser plus de pièces que le plafond d'un côté quand le lot en a trop.
    const half = Math.ceil(lot.length / 2)
    const lo = lot.length > cap ? Math.max(1, lot.length - cap) : 1
    const hi = lot.length > cap ? Math.min(lot.length - 1, cap) : lot.length - 1
    const gap = (j: number) => mid(sorted[j]) - mid(sorted[j - 1])
    let cut = Math.min(hi, Math.max(lo, half))
    for (let i = lo; i <= hi; i++) if (gap(i) > gap(cut) || (gap(i) === gap(cut) && Math.abs(i - half) < Math.abs(cut - half))) cut = i
    const first = new Set(sorted.slice(0, cut))
    for (let moved = true; moved; ) {
      moved = false
      for (const p of [...first]) if (lot.some((q) => !first.has(q) && q.z < p.z && overlaps(p, q))) { first.delete(p); moved = true }
    }
    const parts = [order([...first]), order(lot.filter((p) => !first.has(p)))].filter((l) => l.length)
    return parts.length > 1 ? parts.flatMap(halve) : parts
  }
  return lots.map(order).sort((a, b) => group.indexOf(a[0]) - group.indexOf(b[0])).flatMap(halve)
}
/**
 * Une image ne pose jamais une pièce avec celles qui la recouvrent pour moitié ou plus : vue de dessus on n'en
 * verrait qu'un bout, qui ne ressemble à aucune pièce de l'encadré. Elle passe dans une image d'avant, avec ce
 * qui la porte. Un escalier qui laisse voir plus de la moitié de chaque marche reste dans une seule image, et
 * une pile (même emprise, l'une sur l'autre) aussi : une note dit laquelle va dessous.
 */
function levels(group: Placement[]): Placement[][] {
  const box = (p: Placement) => ({ ...footprint(findPart(p.part)!, p.rot), x: p.x, y: p.y })
  const buried = (p: Placement, lot: Placement[]) => {
    const a = box(p)
    let covered = 0
    for (let i = 0; i < a.w; i++) for (let j = 0; j < a.d; j++) {
      if (lot.some((q) => { const b = box(q); return q.z > p.z && !(b.x === a.x && b.y === a.y && b.w === a.w && b.d === a.d) && a.x + i >= b.x && a.x + i < b.x + b.w && a.y + j >= b.y && a.y + j < b.y + b.d })) covered++
    }
    return covered * 2 >= a.w * a.d
  }
  const under = group.filter((p) => buried(p, group))
  if (!under.length) return [group]
  const first = new Set(under)
  for (let grown = true; grown; ) {
    grown = false
    for (const p of [...first]) for (const q of group) if (!first.has(q) && q.z < p.z && overlaps(p, q)) { first.add(q); grown = true }
  }
  return [...levels(group.filter((p) => first.has(p))), ...levels(group.filter((p) => !first.has(p)))]
}
/** Le pan d'une pente est dessous : pente inversée posée à l'endroit, ou pente ordinaire tenue à l'envers. */
const leansUnder = (p: Placement) => { const part = findPart(p.part)!; return part.family === 'slope' && part.id.endsWith('_inv') !== !!part.flipped }
/** Côté où descend le pan (où il déborde, s'il est dessous), en x, y ; retournée, la pièce échange devant et dos. */
const slopeSide = (p: Placement): [number, number] => {
  const flipped = findPart(p.part)!.flipped
  const [x, y] = ([[0, -1], [1, 0], [0, 1], [-1, 0]] as [number, number][])[(flipped ? (360 - p.rot) % 360 : p.rot) / 90]
  return [x, flipped ? -y : y]
}
/** Azimut des vues du livret (voir NOTICE_VIEWS côté visionneuse). */
const VIEW_AZ = [35, -35, 145, -145, 35, -35]
/**
 * Poids de chaque vue pour un lot de pièces : une pente se lit par son pan incliné, vue de dos elle passe pour
 * une brique ; et l'on regarde un flanc du côté où il est. `mid` : le milieu du modèle en x.
 */
function viewBias(group: Placement[], mid: number): number[] {
  const faces: [number, number][] = []
  let cx = 0
  for (const p of group) {
    const part = findPart(p.part)!
    const f = footprint(part, p.rot)
    cx += (p.x + f.w / 2) / group.length
    if (part.family === 'slope' && !leansUnder(p)) faces.push(slopeSide(p))
  }
  return VIEW_AZ.map((az) => {
    const a = (az * Math.PI) / 180, c = [Math.sin(a), -Math.cos(a)]
    const shown = faces.filter(([x, y]) => x * c[0] + y * c[1] > 0).length
    const side = Math.abs(cx - mid) > 3 && Math.sign(cx - mid) === Math.sign(c[0]) ? 0.12 : 0
    return 1 + (faces.length ? 0.45 * (shown / faces.length) : 0) + side
  })
}
/** Les emprises de `p` et `q` se recouvrent (l'une est au-dessus de l'autre). */
function overlaps(p: Placement, q: Placement): boolean {
  const a = findPart(p.part), b = findPart(q.part)
  if (!a || !b) return false
  const fa = footprint(a, p.rot), fb = footprint(b, q.rot)
  return p.x < q.x + fb.w && q.x < p.x + fa.w && p.y < q.y + fb.d && q.y < p.y + fa.d
}

/**
 * Tenons par lesquels `lot` se clipse sur ce qui est déjà réuni, [x, y, z] au centre du tenon : le plus à gauche et le
 * plus à droite, là où la page d'assemblage dessine ses flèches.
 */
function contacts(mounted: Placement[], lot: Placement[], all = false): number[][] {
  const studs = new Set(mounted.flatMap((p) => { const part = findPart(p.part)!; return studCells(part, p.rot).map(([a, b]) => `${p.x + a},${p.y + b},${p.z + part.h}`) }))
  const at = lot.flatMap((p) => underCells(findPart(p.part)!, p.rot).map(([a, b]) => [p.x + a, p.y + b, p.z])).filter((c) => studs.has(c.join()))
  if (all) return at
  // À égalité, le plus en avant : il se voit.
  at.sort((a, b) => a[0] - b[0] || a[1] - b[1])
  if (!at.length) return []
  const right = at.filter((c) => c[0] === at.at(-1)![0])[0]
  return right[0] - at[0][0] > 4 ? [at[0], right] : [at[Math.floor(at.length / 2)]]
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const lotKey = (part: string, color: string) => `${part}|${color}`
/** « brick_2x4 » → « 2×4 » : la taille, pour distinguer deux pièces voisines sur l'image. */
const sizeLabel = (id: string) => (/(\d+)x(\d+)/.exec(id) ? id.replace(/^.*?(\d+)x(\d+).*$/, '$1×$2') : '')
const lines = (lots: Lot[]): StepLine[] =>
  lots.map((l) => ({ key: lotKey(l.part.id, l.color.id), qty: l.qty, label: partLabel(l.part.id, l.part.family), colorName: l.color.name }))
/** Le nom d'une pièce dans l'encadré : deux pièces différentes n'ont jamais le même. */
function partLabel(id: string, family: string): string {
  const kind = id.includes('teeth') ? 'plate à dents'
    : id.endsWith('_inv') ? 'pente inversée'
    : id.startsWith('curved_') ? 'pente courbe'
    : id.startsWith('cheese_') ? 'petite pente'
    : FAMILY[family] ?? ''
  return `${kind} ${sizeLabel(id)}`.trim()
}

// Pictogrammes : la notice ne dit rien en mots. Le modèle a tourné ; la pièce se clipse par-dessous ; la forme se monte
// à l'envers (tenons en bas) ; on la retourne ; ce qui est vu de dessus.
const icon = (body: string, cls = 'ico') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`
const ICON_TURN = icon('<path d="M20 9.5C18.5 7.4 15.5 6 12 6 7 6 3 8.7 3 12s4 6 9 6c3.4 0 6.300-1.200 7.900-3.100"/><path d="M20.500 4.500v5h-5"/>')
const ICON_UNDER = icon('<path d="M3 5h18"/><path d="M12 21V9m-5 5 5-5 5 5"/>')
const ICON_UPSIDE = icon('<path d="M3 5h18v9H3z"/><path d="M5.500 14v3h4v-3M14.500 14v3h4v-3"/><path d="M2 20.500h20"/>')
const ICON_EYE = icon('<path d="M2 12s3.600-6 10-6 10 6 10 6-3.600 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="2.800"/>')
const ICON_INTO = icon('<path d="M3 12h17M13 5l7 7-7 7"/>', 'into')
const ICON_FLIP = icon('<path d="M1 12h3M7 12h3M20 12h3" stroke-width="1.4"/><path d="M12 3.500c5.500 1 5.500 16 0 17"/><path d="M16.500 20.800 12 20.500l1.400-4.300"/>', 'big')
const ICON_DOWN = icon('<path d="M12 3v17m-7-7 7 7 7-7"/>', 'down')
const MM_PER_LDU = 0.17 // taille des vignettes : une brique 2×4 fait environ 15 mm

/** `upside` : la pièce telle qu'on la pose dans une forme montée à l'envers. */
function thumb(d: NoticeData, l: StepLine, k = 1, upside = false): string {
  const t = d.thumbs[upside ? l.key + FLIP : l.key] ?? d.thumbs[l.key]
  if (!t) return ''
  const w = (t.w / t.scale) * MM_PER_LDU * k
  return `<img src="${t.image}" style="width:${w.toFixed(1)}mm" alt="">`
}

/** Le livret, en HTML prêt à imprimer en A4. Fonction pure : toutes les images sont dans `d`. */
export function noticeHtml(d: NoticeData): string {
  const total = new Set(d.steps.map((s) => s.n)).size + (d.accessory ? 1 : 0)
  const size = (l: StepLine) => l.label.match(/\d+×\d+/)?.[0] ?? ''
  const partsBox = (ls: StepLine[], upside = false) =>
    `<ul class="parts">${ls.map((l) => `<li>${thumb(d, l, 1.15, upside)}<span><b>${l.qty}×</b><small>${size(l)}</small></span></li>`).join('')}</ul>`
  // Une pile se lit comme elle se monte : ses pièces l'une au-dessus de l'autre, une flèche vers le bas.
  const byKey = new Map(d.steps.flatMap((s) => s.lines).map((l) => [l.key, l]))
  const pile = ({ keys, times }: { keys: string[]; times: number }, upside = false) =>
    `<div class="pile">${times > 1 ? `<b>${times}×</b>` : ''}${ICON_DOWN}<div>${[...keys].reverse().map((k) => thumb(d, byKey.get(k)!, 1.15, upside)).join('')}</div></div>`
  const tile = (letter: string) => [...letter].map((c) => `<span class="tile">${esc(c)}</span>`).join('')
  const stepBlock = (s: NoticeStep, frame: number) => {
    const head = `<div class="head"><div class="num">${s.n}${s.part ? `<small>${s.part}</small>` : ''}</div>${s.form && !s.join ? tile(s.form) : ''}${s.upside ? ICON_UPSIDE : ''}${s.turned ? ICON_TURN : ''}${s.under ? ICON_UNDER : ''}</div>`
    if (s.flip) return `
  <section class="step flip" data-frame="${frame}">
    <div class="side"><div class="head">${tile(s.form ?? '')}</div></div>
    <img class="shot" src="${s.flip.from}" alt="">${ICON_FLIP}<img class="shot" src="${s.flip.to}" alt="">
  </section>`
    return `
  <section class="step${s.top ? ' topped' : ''}" data-frame="${frame}">
    <div class="side">
      ${head}
      ${s.join ? `<div class="stack">${tile(s.join.top)}${ICON_DOWN}<div>${tile(s.join.base)}</div></div>` : partsBox(s.lines, s.upside)}
      ${(s.blocks ?? []).length ? `<div class="blocks${s.blocks!.length > 1 ? ' many' : ''}">${s.blocks!.map((b) => `<div class="block"><img src="${b}" alt=""></div>`).join('')}${ICON_INTO}</div>` : ''}
      ${(s.piles ?? []).length ? `<div class="piles">${s.piles!.map((p) => pile(p, s.upside)).join('')}</div>` : ''}
      ${s.inset ? `<img class="where" src="${s.inset}" alt="">` : ''}
    </div>
    <img class="shot" src="${s.image}" alt="Étape ${s.n}">
    ${s.top ? `<figure class="top${s.alt ? ' two' : ''}">${ICON_EYE}<img src="${s.top}" alt="">${s.alt ? `${ICON_TURN}<img src="${s.alt}" alt="">` : ''}</figure>` : ''}
  </section>`
  }
  const pages: string[] = []
  // --- couverture
  pages.push(`
<div class="page cover">
  <p class="kicker">Notice de montage</p>
  ${d.secret
    ? `<h1>Modèle surprise</h1><div class="mystery" aria-hidden="true">?</div>
       <p class="lead">Le résultat n'est montré qu'à la dernière page.<br>Ne feuilletez pas jusqu'au bout !</p>`
    : `<h1>${esc(d.name)}</h1><img class="hero" src="${d.final}" alt="">`}
  <p class="facts">${d.parts} pièces · ${total} étapes</p>
</div>`)
  // --- étapes, trois images par page
  for (let i = 0; i < d.steps.length; i += 3) {
    const lot = d.steps.slice(i, i + 3)
    pages.push(`<div class="page steps">${lot.map((s, k) => stepBlock(s, i + k)).join('')}<footer>${pages.length + 1}</footer></div>`)
  }
  // --- sous-ensemble
  if (d.accessory) {
    const a = d.accessory
    pages.push(`
<div class="page steps">
  <section class="step">
    <div class="side"><div class="head"><div class="num">${a.n}<small>a</small></div></div>${partsBox(a.lines)}</div>
    <img class="shot" src="${a.alone}" alt="Le sous-ensemble">
  </section>
  <section class="step">
    <div class="side"><div class="head"><div class="num">${a.n}<small>b</small></div>${ICON_UNDER}</div></div>
    <img class="shot" src="${a.attach}" alt="Le sous-ensemble sous le modèle">
  </section>
  <footer>${pages.length + 1}</footer>
</div>`)
  }
  // --- fin
  pages.push(`
<div class="page cover">
  <p class="kicker">Terminé !</p>
  <h1>${esc(d.name)}</h1>
  <img class="hero" src="${d.final}" alt="${esc(d.name)}">
  <p class="facts">${d.parts} pièces · ${d.size.cm[0]} × ${d.size.cm[1]} × ${d.size.cm[2]} cm</p>
</div>`)
  // --- inventaire
  const PER_PAGE = 44
  for (let i = 0; i < d.lots.length; i += PER_PAGE) {
    pages.push(`
<div class="page inventory">
  <h2>Inventaire${i ? ' (suite)' : ''}</h2>
  <ul>${d.lots.slice(i, i + PER_PAGE).map((l) => `<li><span class="pic">${thumb(d, l, 0.8)}</span><b>${l.qty}×</b><i>${l.label}</i><small>${esc(l.colorName)}</small></li>`).join('')}</ul>
</div>`)
  }
  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<title>${d.secret ? 'Notice de montage' : `Notice de montage — ${esc(d.name)}`}</title>
<style>
  @page { size: A4; margin: 0; }
  * { box-sizing: border-box; }
  html, body { margin: 0; font: 11pt/1.4 system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; color: #1c2530; }
  .page { width: 210mm; height: 297mm; padding: 12mm; position: relative; overflow: hidden; page-break-after: always; break-after: page; }
  .page:last-child { page-break-after: auto; break-after: auto; }
  h1 { font-size: 30pt; margin: 4mm 0 8mm; text-wrap: balance; }
  h2 { font-size: 18pt; margin: 0 0 8mm; }
  .cover { display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; }
  .kicker { text-transform: uppercase; letter-spacing: 0.12em; font-size: 11pt; color: #c8102e; margin: 0; font-weight: 700; }
  .lead { font-size: 13pt; color: #5b6876; }
  .facts { font-size: 12pt; color: #5b6876; font-variant-numeric: tabular-nums; }
  .hero { width: 170mm; height: 170mm; object-fit: contain; }
  .mystery { width: 90mm; height: 90mm; margin: 6mm 0 10mm; border-radius: 12mm; background: #1c2530; color: #ffd500; font-size: 200pt; font-weight: 800; line-height: 90mm; }
  .steps { display: grid; grid-template-rows: repeat(3, 1fr) auto; gap: 3mm; padding-top: 9mm; padding-bottom: 8mm; }
  .step { display: grid; grid-template-columns: 52mm 1fr; gap: 4mm; align-items: start; min-height: 0; overflow: hidden; border-top: 0.4mm solid #d5dbe3; padding-top: 3mm; }
  .step:first-child { border-top: 0; padding-top: 0; }
  .head { display: flex; justify-content: space-between; align-items: flex-start; gap: 2mm; margin-bottom: 2mm; }
  .num { font-size: 26pt; font-weight: 800; line-height: 1; white-space: nowrap; }
  .num small { font-size: 15pt; color: #5b6876; margin-left: 0.5mm; }
  .head { flex-wrap: wrap; justify-content: flex-start; align-items: center; gap: 2.5mm; }
  .ico { width: 9mm; height: 9mm; color: #c8102e; }
  .top .ico { width: 5.5mm; height: 5.5mm; color: #5b6876; display: block; margin: 0 0 0.8mm; }
  .big { width: 26mm; height: 26mm; color: #c8102e; align-self: center; }
  .down { width: 5mm; height: 5mm; color: #c8102e; }
  .tile { display: inline-flex; align-items: center; justify-content: center; min-width: 8.5mm; height: 8.5mm; border-radius: 1.8mm; background: #1c2530; color: #fff; font-size: 15pt; font-weight: 800; line-height: 1; margin-right: 1mm; }
  .stack { display: flex; flex-direction: column; align-items: flex-start; gap: 2mm; margin-top: 3mm; }
  .stack div { display: flex; flex-wrap: wrap; gap: 1mm 0; }
  .stack .down { width: 9mm; height: 9mm; }
  .where { display: block; max-width: 32mm; max-height: 22mm; object-fit: contain; margin-top: 2.5mm; }
  .blocks { position: relative; margin-top: 2.5mm; display: grid; gap: 1.5mm; }
  .blocks.many { grid-template-columns: 1fr 1fr; }
  .block { border: 0.5mm solid #c8102e; border-radius: 2.5mm; background: #fff; padding: 1.5mm; display: grid; align-items: center; }
  .block img { display: block; margin: 0 auto; max-width: 100%; max-height: 42mm; object-fit: contain; }
  .blocks .into { position: absolute; right: -5.5mm; top: calc(50% - 4mm); width: 8mm; height: 8mm; background: #fff; border-radius: 4mm; color: #c8102e; }
  .step.dense .head { flex-wrap: nowrap; gap: 1.6mm; }
  .step.dense .head .ico { width: 7.5mm; height: 7.5mm; }
  .step.dense .block img { max-height: 32mm; }
  .step.denser .block img { max-height: 22mm; }
  .step.densest .block img { max-height: 17mm; }
  .piles { display: flex; flex-wrap: wrap; gap: 2mm 4mm; margin-top: 2mm; }
  .pile { display: flex; align-items: center; gap: 1mm; }
  .pile div { display: flex; flex-direction: column; gap: 0.6mm; align-items: center; }
  .pile img { max-width: 14mm; max-height: 7mm; object-fit: contain; display: block; }
  .step.flip { grid-template-columns: 16mm 1fr 28mm 1fr; align-items: center; }
  .step.dense .where { max-height: 15mm; margin-top: 1.5mm; }
  .step.denser .where { max-height: 11mm; }
  .step.denser .pile img { max-height: 4.5mm; }
  .shot { width: 100%; height: 84mm; object-fit: contain; }
  .step.topped { grid-template-columns: 46mm 1fr 56mm; gap: 3mm; }
  .step.topped:has(.blocks) { grid-template-columns: 58mm 1fr 52mm; gap: 3mm; }
  .step:has(.blocks) .parts { width: 46mm; }
  .top { margin: 0; align-self: center; }
  .top img { width: 100%; max-height: 70mm; object-fit: contain; border: 0.3mm solid #9aa7b4; border-radius: 1.5mm; padding: 0.6mm; }
  .top.two img { max-height: 33mm; }
  .top.two .ico:nth-of-type(2) { margin-top: 1.5mm; }
  .parts { list-style: none; margin: 0; padding: 1.8mm 2.2mm; border: 0.4mm solid #9aa7b4; border-radius: 2.5mm; background: #fff; display: grid; gap: 1.4mm; }
  .parts li, .inventory li { display: flex; align-items: center; gap: 2mm; }
  .parts img { max-width: 20mm; max-height: 11mm; object-fit: contain; }
  .parts span { line-height: 1.15; }
  .parts small { color: #5b6876; font-size: 9pt; margin-left: 1.6mm; }
  .parts b { font-size: 14pt; }
  .inventory b { font-size: 11pt; font-variant-numeric: tabular-nums; }
  .parts i, .inventory i { font-style: normal; color: #1c2530; font-size: 8.5pt; }
  .step.dense .parts { gap: 0.5mm; padding: 1.2mm 2mm; }
  .step.dense .parts img { max-width: 11mm; max-height: 6mm; }
  .step.dense .parts span { line-height: 1.05; }
  .step.denser .parts { gap: 0; padding: 0.8mm 2mm; font-size: 8pt; }
  .step.denser .parts img { max-height: 5mm; }
  footer { grid-row: 4; font-size: 9pt; color: #5b6876; text-align: center; font-variant-numeric: tabular-nums; }
  .inventory ul { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(4, 1fr); gap: 3mm 4mm; }
  .inventory li { border-bottom: 0.3mm solid #d5dbe3; padding-bottom: 2mm; min-height: 14mm; flex-wrap: wrap; }
  .inventory .pic { width: 17mm; display: flex; justify-content: center; }
  .inventory .pic img { max-width: 17mm; max-height: 12mm; object-fit: contain; }
  .inventory small { flex-basis: 100%; color: #5b6876; font-size: 8pt; }
</style>
</head>
<body>
${pages.join('\n')}
</body>
</html>
`
}

/**
 * Les images d'un morceau de la notice, page `page` ouverte sur `model` : les étapes `own` de `mainSteps` (numéros à
 * partir de 1 ; les autres sont déjà montées). `offset` : le numéro, dans le livret, de l'étape qui précède la première.
 */
async function shootSteps(page: ShotPage, model: Model, mainSteps: Placement[][], own: number[], offset: number, opts: NoticeOptions, tick: () => void) {
  const hanging = new Set(stepReport(model).hanging.map((p) => `${p.part}|${p.x},${p.y},${p.z}`))
  const pendingFrames: { n: number; part?: string; group: Placement[]; loose: boolean; only: number[]; placed: number[]; split: boolean }[] = []
  const steps: NoticeStep[] = []
  const frames: NoticeFrame[] = []
  const isHanging = (p: Placement) => hanging.has(`${p.part}|${p.x},${p.y},${p.z}`)
  const touching = studLinks(model.placements)
  const done = new Set<Placement>()
  type Shot = { image: string; inset: string | null; top: string | null; alt: string | null; view: number; turned: boolean; hidden: number[]; covered: number[]; blind: number[]; blocks: string[] }
  // Ordre imposé par le modèle : rien n'y est jamais posé libre. Une image ne se coupe donc que si tout tient d'un seul
  // morceau à la fin de chacune.
  const imposed = own.flatMap((n) => mainSteps[n - 1]).every((p) => p.order !== undefined || p.step !== undefined)
  const oneLump = (ps: Placement[]) => {
    const here = new Set(ps), seen = new Set(ps.slice(0, 1)), todo = ps.slice(0, 1)
    while (todo.length) for (const q of touching.get(todo.pop()!)!) if (here.has(q) && !seen.has(q)) { seen.add(q); todo.push(q) }
    return seen.size === here.size
  }
  const linked = (cuts: Placement[][], before: Placement[]): Placement[][] => {
    if (!imposed) return cuts
    const out: Placement[][] = []
    const placed = [...before]
    let held: Placement[] = []
    for (const cut of cuts) {
      held = [...held, ...cut]
      if (!oneLump([...placed, ...held])) continue
      out.push(held); placed.push(...held); held = []
    }
    if (held.length) out.push([...(out.pop() ?? []), ...held])
    // Pas d'image pour une seule pièce : elle rejoint l'image d'après, sinon celle d'avant.
    for (let k = 0; k < out.length; k++) {
      if (out[k].length > 1 || out.length < 2) continue
      const to = [k + 1, k - 1].filter((j) => out[j] && out[j].length < 10).sort((a, b) => out[a].length - out[b].length)[0]
      if (to === undefined) continue
      out.splice(Math.min(k, to), 2, [...out[Math.min(k, to)], ...out[Math.max(k, to)]])
      k = -1
    }
    return out
  }
  const lowerOf = (p: Placement) => touching.get(p)!.filter((q) => q.z < p.z)
  const upperOf = (p: Placement) => touching.get(p)!.filter((q) => q.z > p.z)
  /**
   * Les petits blocs d'une image : une pièce qui n'a rien dessous ne tient que par celle qui la coiffe. On les clipse
   * l'une à l'autre en main, avec ce qui les accompagne, puis on pose le tout d'un geste.
   */
  /** Côte à côte vues de dessus : un bord commun d'au moins un tenon, sans se recouvrir. */
  const beside = (p: Placement, q: Placement) => {
    const a = footprint(findPart(p.part)!, p.rot), b = footprint(findPart(q.part)!, q.rot)
    const gx = Math.max(p.x, q.x) - Math.min(p.x + a.w, q.x + b.w), gy = Math.max(p.y, q.y) - Math.min(p.y + a.d, q.y + b.d)
    return (gx === 0 && gy < 0) || (gy === 0 && gx < 0)
  }
  const blocksOf = (group: Placement[], first: boolean): Placement[][] => {
    if (!imposed || first) return []
    const here = new Set(group), bare = new Set(group.filter((p) => !lowerOf(p).length))
    const blocks: Set<Placement>[] = []
    for (const start of bare) {
      if (blocks.some((b) => b.has(start))) continue
      const b = new Set([start])
      for (let grown = true; grown; ) {
        grown = false
        for (const p of [...b]) {
          for (const q of upperOf(p)) if (here.has(q) && !b.has(q) && lowerOf(q).every((x) => b.has(x) || bare.has(x))) { b.add(q); grown = true }
          for (const q of lowerOf(p)) if (bare.has(q) && !b.has(q)) { b.add(q); grown = true }
        }
      }
      // La pièce qui relie le bloc au montage : celle qui le tient par le plus de tenons.
      const ties = [...new Set([...b].flatMap(upperOf))].filter((q) => here.has(q) && !b.has(q))
      const grip = (q: Placement) => [...b].filter((p) => touching.get(p)!.includes(q)).reduce((n, p) => n + shared(p, q), 0)
      // Ses jumelles qui se posent sur le même bloc viennent avec : on les prendrait pour oubliées.
      if (ties.length) {
        const main = ties.reduce((a, q) => (grip(q) > grip(a) ? q : a))
        for (const q of ties) if (q.part === main.part && q.color === main.color && q.rot === main.rot && q.z === main.z && grip(q) === grip(main)) b.add(q)
      }
      for (const other of blocks.filter((o) => [...o].some((p) => b.has(p)))) { for (const p of other) b.add(p); blocks.splice(blocks.indexOf(other), 1) }
      blocks.push(b)
    }
    return blocks.map((b) => [...b].sort((a, q) => a.z - q.z)).filter((b) => b.length > 1)
  }
  for (let n = 1; n <= mainSteps.length; n++) {
    const ps = mainSteps[n - 1]
    // Les étapes d'un autre morceau (les formes déjà assemblées) : montées, sans image.
    if (!own.includes(n) || (opts.onlySteps && !opts.onlySteps.includes(n + offset))) { for (const p of ps) done.add(p); continue }
    // Le rang des pièces est celui du fichier LDraw (20 unités par tenon, 8 par plate) : on le vérifie.
    const boxes = (await page.evaluate(`window.__noticeBoxes(${n})`, ['boxes', ps.map(pieceKey)])) as number[][]
    const sameOrder = boxes.length === ps.length && boxes.every((b, k) => b[0] === 20 * ps[k].x && Math.abs(b[1] - 8 * ps[k].z) <= 5) // à l'envers, les tenons dépassent dessous
    // Une image par étape tant que le lot reste petit. Une grosse étape qui empile ses pièces est montrée
    // couche par couche : d'abord ce qui se pose sur le montage, puis ce qui se pose sur ces pièces-là. Les
    // pièces qui se clipsent par-dessous viennent à la fin, une fois posée celle qui les tient.
    const rest = imposed ? ps : ps.filter((p) => !isHanging(p))
    const depth = new Map<Placement, number>()
    const layerOf = (p: Placement): number => {
      // Une plate en pile sur une autre reste avec elle : la pile se lit d'un coup, de bas en haut.
      const base = findPart(p.part)!.h === 1 ? pileUnder(p, rest.filter((q) => findPart(q.part)!.h === 1)) : undefined
      if (!depth.has(p)) depth.set(p, base ? layerOf(base) : 1 + Math.max(0, ...rest.filter((q) => q.z < p.z && overlaps(p, q)).map(layerOf)))
      return depth.get(p)!
    }
    const tall = Math.max(0, ...rest.map(layerOf))
    const groups = sameOrder && tall > 1 && rest.length > MAX_STACKED && !isFlat(rest) ? Array.from({ length: tall }, (_, k) => rest.filter((p) => layerOf(p) === k + 1)).reduce<Placement[][]>((list, layer) => {
      // Deux couches qui tiennent dans une image n'en font qu'une.
      const both = [...(list.at(-1) ?? []), ...layer]
      if (list.length && both.length <= (isFlat(both) ? MAX_FLAT : MAX_STACKED)) list[list.length - 1] = both
      else list.push(layer)
      return list
    }, []) : [rest]
    const clipped = imposed ? [] : ps.filter(isHanging)
    if (clipped.length && sameOrder) groups.push(clipped)
    else if (clipped.length) groups[0].push(...clipped)
    linked(groups.filter((g) => g.length), [...done]).forEach((group, k, list) => {
      // Tient au montage : par les tenons, directement ou à travers une autre pièce de l'image.
      const held = group.filter((p) => touching.get(p)!.some((q) => done.has(q)))
      const seen = new Set(held)
      while (held.length) for (const q of touching.get(held.pop()!)!) if (group.includes(q) && !seen.has(q)) { seen.add(q); held.push(q) }
      const loose = done.size > 0 && seen.size < group.length
      pendingFrames.push({ n, part: list.length > 1 ? 'abcdefghij'[k] : undefined, group, loose, only: group.map((p) => ps.indexOf(p)), placed: list.slice(0, k).flat().map((p) => ps.indexOf(p)), split: sameOrder })
      for (const p of group) done.add(p)
    })
  }
  // Une pièce neuve que d'autres pièces neuves cachent sur l'image reste avec elles : la vue de dessus la montre.
  // Sauf si le montage la couvre déjà pour moitié ou plus (elle se glisse sous un surplomb) : aucune vue ne la
  // montrerait, elle passe alors dans une image d'avant, avec ce qui la porte dans l'étape.
  const stepOf = new Map<Placement, number>()
  mainSteps.forEach((ps, k) => ps.forEach((p) => stepOf.set(p, k + 1)))
  const isLoose = (group: Placement[], n: number, placed: Placement[]) => {
    const before = (q: Placement) => (stepOf.get(q) ?? Infinity) < n || placed.includes(q)
    if (n === 1 && !placed.length) return false
    const held = group.filter((p) => touching.get(p)!.some(before))
    const seen = new Set(held)
    while (held.length) for (const q of touching.get(held.pop()!)!) if (group.includes(q) && !seen.has(q)) { seen.add(q); held.push(q) }
    return seen.size < group.length
  }
  type Frame = (typeof pendingFrames)[number]
  const columns = new Map<string, Placement[]>()
  for (const p of mainSteps.flat()) { const a = footprint(findPart(p.part)!, p.rot); for (let i = 0; i < a.w; i++) for (let j = 0; j < a.d; j++) { const k = `${p.x + i},${p.y + j}`; columns.set(k, [...(columns.get(k) ?? []), p]) } }
  const roofed = (p: Placement, n: number) => {
    const a = footprint(findPart(p.part)!, p.rot)
    let covered = 0
    for (let i = 0; i < a.w; i++) for (let j = 0; j < a.d; j++) if (columns.get(`${p.x + i},${p.y + j}`)!.some((q) => q.z > p.z && stepOf.get(q)! < n)) covered++
    return covered * 2 >= a.w * a.d
  }
  const ground = Math.min(...mainSteps.flat().map((p) => p.z))
  const xs = model.placements.flatMap((p) => [p.x, p.x + footprint(findPart(p.part)!, p.rot).w])
  const mid = (Math.min(...xs) + Math.max(...xs)) / 2
  // Pentes d'un lot : leur rang dans l'étape et le sens où elles descendent (pour une pente inversée, le côté
  // qui déborde), pour la flèche de la vue de dessus.
  const slopesOf = (f: Frame) => f.group.flatMap((p) => {
    const part = findPart(p.part)!
    if (part.family !== 'slope') return []
    return [{ k: mainSteps[f.n - 1].indexOf(p), d: slopeSide(p), u: leansUnder(p) }]
  })
  // Niveaux d'un lot posé à plusieurs hauteurs : le rang de chaque pièce dans l'étape et son niveau, 1 le plus bas.
  const tuckedOf = (f: Frame) => blocksOf(f.group, !f.placed.length && f.n === 1).flatMap((b) => b.filter((p) => upperOf(p).some((q) => b.includes(q))))
  const ranksOf = (f: Frame) => {
    const tucked = tuckedOf(f), boxed = new Set(blocksOf(f.group, !f.placed.length && f.n === 1).flat())
    const group = f.group.filter((p) => !tucked.includes(p) && !boxed.has(p)) // l'encadré d'un bloc dit déjà son ordre
    const zs = [...new Set(group.map((p) => p.z))].sort((a, b) => a - b)
    return zs.length > 1 && !isFlat(group) && (imposed || !group.some(isHanging)) ? group.map((p) => ({ k: mainSteps[f.n - 1].indexOf(p), n: zs.indexOf(p.z) + 1 })) : []
  }
  // Pièces de l'image posées sur la table sans tenir au reste (d'autres les relieront) : on dessine la table dessous.
  const onTable = (f: Frame): number[] => {
    const ps = mainSteps[f.n - 1]
    const here = new Set([...mainSteps.slice(0, f.n - 1).flat(), ...f.placed.map((k) => ps[k]), ...f.group])
    const lots: Placement[][] = []
    const seen = new Set<Placement>()
    for (const p of here) {
      if (seen.has(p)) continue
      const lot = [p]
      seen.add(p)
      for (let k = 0; k < lot.length; k++) for (const q of touching.get(lot[k])!) if (here.has(q) && !seen.has(q)) { seen.add(q); lot.push(q) }
      lots.push(lot)
    }
    const main = lots.reduce((a, b) => (b.length > a.length ? b : a))
    return lots.length < 2 ? [] : f.group.filter((p) => p.z === ground && !main.includes(p)).map((p) => ps.indexOf(p))
  }
  const shoot = async (f: Frame) => {
    const blocks = blocksOf(f.group, !f.placed.length && f.n === 1)
    const rank = (p: Placement) => mainSteps[f.n - 1].indexOf(p)
    const opts = {
      ...(f.split ? { only: f.only, placed: f.placed } : {}),
      prev: steps.at(-1)?.view ?? 0, top: true, bias: viewBias(f.group, mid), slopes: slopesOf(f), ranks: ranksOf(f), table: onTable(f),
      blocks: blocks.map((b) => b.map(rank)),
      joints: blocks.map((b) => b.flatMap((p, i) => b.flatMap((q, k) => (touching.get(p)!.includes(q) && q.z < p.z ? [[i, k, contacts([q], [p], true)]] : [])))),
      tucked: tuckedOf(f).map(rank),
    }
    return (await page.evaluate(`window.__noticeStep(${f.n}, ${JSON.stringify(opts)})`, ['step', heapKey(mainSteps.slice(0, f.n - 1).flat()), mainSteps[f.n - 1].map(pieceKey), opts])) as Shot
  }
  const keep = (f: Frame, shot: Shot) => {
    // Les piles : même emprise, l'une sur l'autre, de bas en haut.
    const sameSpot = (p: Placement, q: Placement) => { const a = footprint(findPart(p.part)!, p.rot), b = footprint(findPart(q.part)!, q.rot); return p.x === q.x && p.y === q.y && a.w === b.w && a.d === b.d }
    const piles = new Map<string, { keys: string[]; times: number }>()
    const boxed = new Set(blocksOf(f.group, !f.placed.length && f.n === 1).flat()) // déjà détaillées dans leur encadré
    for (const p of f.group) {
      if (boxed.has(p) || f.group.some((q) => q.z < p.z && sameSpot(p, q))) continue
      const keys = f.group.filter((q) => sameSpot(p, q)).sort((a, b) => a.z - b.z).map((q) => lotKey(findPart(q.part)!.id.replace(FLIP, ''), findColor(q.color)!.id))
      if (keys.length < 2) continue
      const known = piles.get(keys.join())
      if (known) known.times++
      else piles.set(keys.join(), { keys, times: 1 })
    }
    frames.push({ n: f.n, part: f.part, view: shot.view, placements: f.group })
    steps.push({
      n: f.n, part: f.part, image: shot.image, inset: shot.inset, top: shot.top, alt: shot.alt, blocks: shot.blocks, view: shot.view, turned: shot.turned && steps.length > 0, hidden: shot.hidden.length,
      lines: lines(bom({ ...model, placements: f.group })), under: !imposed && f.group.every(isHanging), loose: f.loose, piles: [...piles.values()],
    })
  }
  for (const [at, f] of pendingFrames.entries()) {
    const ps = mainSteps[f.n - 1]
    const shot = await shoot(f)
    // Trois lots au plus : d'abord les pièces que d'autres pièces neuves cachent et qu'on ne verrait pas non
    // plus de dessus (avec ce qui les porte), puis celles qui se voient, enfin celles que le montage cache sous
    // cette vue (l'autre flanc, le dos), qui ont leur image sous un autre angle, avec ce qui se pose dessus.
    const can = f.split && (imposed || !f.group.some(isHanging))
    const first = new Set(can ? shot.covered.map((k) => f.group[k]).filter((p) => roofed(p, f.n)) : [])
    // Une pièce qu'aucun angle ne montre bien parmi les autres passe seule, avant qu'elles la cachent.
    if (can && f.group.length > shot.blind.length) for (const k of shot.blind) first.add(f.group[k])
    // Elle emmène ses voisines du même rang : pas d'image pour une seule pièce.
    if (shot.blind.length && first.size) { const z = Math.max(...[...first].map((p) => p.z)); for (const p of f.group) if (p.z <= z) first.add(p) }
    for (let grown = first.size > 0; grown; ) {
      grown = false
      for (const p of [...first]) for (const q of f.group) if (!first.has(q) && q.z < p.z && overlaps(p, q)) { first.add(q); grown = true }
    }
    const away = new Set(can ? shot.hidden.map((k) => f.group[k]).filter((p) => !first.has(p)) : [])
    for (let grown = away.size > 0; grown; ) {
      grown = false
      for (const p of f.group) if (!first.has(p) && !away.has(p) && [...away].some((q) => q.z < p.z && overlaps(p, q))) { away.add(p); grown = true }
    }
    const cuts = [f.group.filter((p) => first.has(p)), f.group.filter((p) => !first.has(p) && !away.has(p)), f.group.filter((p) => away.has(p))].filter((c) => c.length).flatMap((c) => (can ? levels(c).flatMap(zones) : [c]))
    let parts = linked(cuts, [...mainSteps.slice(0, f.n - 1).flat(), ...f.placed.map((k) => ps[k])])
    // Un petit bloc et d'autres pièces, à six ou plus : le bloc a son image, le reste la suivante. Deux blocs : un chacun, dès cinq pièces.
    // Dès quatre aussi quand le bloc touche, à une autre hauteur, une pièce de même couleur : vues de dessus, elles se confondent.
    const blocks = parts.length === 1 && can && f.group.length >= 4 ? blocksOf(f.group, !f.placed.length && f.n === 1) : []
    const inBlock = new Set(blocks.flat())
    const alike = [...inBlock].some((p) => f.group.some((q) => !inBlock.has(q) && q.color === p.color && q.z !== p.z && beside(p, q)))
    if ((blocks.length > 1 && f.group.length >= 5) || (blocks.length && (f.group.length >= 6 || alike))) {
      const split = (seed: Placement[]) => {
        const own = new Set(seed)
        for (let grown = own.size > 0; grown; ) {
          grown = false
          for (const p of f.group) if (!own.has(p) && [...own].some((q) => p.z < q.z && overlaps(p, q))) { own.add(p); grown = true }
        }
        return [f.group.filter((p) => own.has(p)), f.group.filter((p) => !own.has(p))]
      }
      const cut = [split(blocks.flat()), ...(blocks.length > 1 ? blocks.map(split) : [])].find(([a, b]) => a.length > 1 && b.length > 1)
      if (cut) parts = linked(cut, [...mainSteps.slice(0, f.n - 1).flat(), ...f.placed.map((k) => ps[k])])
    }
    if (parts.length > 1) {
      const before = f.placed.map((k) => ps[k])
      const queue = [...parts]
      while (queue.length) {
        const group = queue.shift()!
        const part: Frame = { ...f, group, only: group.map((p) => ps.indexOf(p)), placed: before.map((p) => ps.indexOf(p)), loose: isLoose(group, f.n, before) }
        keep(part, await shoot(part))
        before.push(...group)
        // Des pièces laissées libres sont reliées au montage dès l'image suivante : celle qui les touche passe
        // devant les autres (de préférence celle qui tient déjà au montage), si rien de ce qu'elle double ne la porte.
        if (part.loose && queue.length > 1) {
          const free = (k: number) => !queue[k].some((p) => queue.slice(0, k).flat().some((q) => q.z < p.z && overlaps(p, q)))
          const ties = queue.map((c, k) => k).filter((k) => queue[k].some((p) => group.some((q) => touching.get(p)!.includes(q))) && free(k))
          const next = ties.find((k) => !isLoose(queue[k], f.n, before)) ?? ties[0]
          if (next) queue.unshift(...queue.splice(next, 1))
        }
      }
    } else keep(f, shot)
    tick()
  }
  // Des pièces laissées libres que l'image suivante ne touche pas : le monteur ne voit pas à quoi elles servent.
  const adrift = steps.flatMap((st, k) => (st.loose && frames[k + 1] && !frames[k + 1].placements.some((p) => frames[k].placements.some((q) => touching.get(p)!.includes(q))) ? [k] : []))
  // Les images d'une même étape portent une lettre : a, b, c…
  for (const list of [steps, frames]) {
    const count = new Map<number, number>()
    for (const s of list) count.set(s.n, (count.get(s.n) ?? 0) + 1)
    const rank = new Map<number, number>()
    for (const s of list) {
      const k = rank.get(s.n) ?? 0
      rank.set(s.n, k + 1)
      s.part = count.get(s.n)! > 1 ? 'abcdefghij'[k] : undefined
    }
  }
  for (const list of [steps, frames]) for (const s of list) s.n += offset
  return { steps, frames, adrift }
}

/**
 * Rend les images puis écrit `<outDir>/notice.pdf`. Demande la bibliothèque LDraw, Playwright et Chromium.
 * `hiddenSteps` : les étapes dont l'image ne montre pas toutes les pièces neuves (à relire).
 * `cramped` : les images dont l'encadré et les notes débordent encore du bloc, même en mise en page serrée.
 * `adrift` : les images qui laissent des pièces libres sans que l'image suivante les relie au montage.
 */
export async function buildNotice(model: Model, outDir: string, opts: NoticeOptions = {}): Promise<{ file: string; hiddenSteps: number[]; cramped: string[]; adrift: string[] }> {
  const built = buildSteps(model)
  const report = stepReport(model)
  const lots = bom(model)
  // Sous-ensemble amovible : les étapes faites de pièces à étape imposée sous le modèle (comme dans viewer.ts).
  const isAccessory = (ps: Placement[]) => ps.every((p) => p.step !== undefined && p.z < 0)
  const mainSteps = built.filter((ps) => !isAccessory(ps))
  const accPlacements = built.filter(isAccessory).flat()
  // Planche de pièces : chaque référence une fois, rangées le long de x, pour en tirer les vignettes.
  // Les pièces des formes montées à l'envers y sont aussi telles qu'on les pose, tenons en bas.
  const upside = new Set((model.forms ?? []).filter((f) => f.flip).map((f) => f.id))
  const over = [...new Set(model.placements.filter((p) => p.form !== undefined && upside.has(p.form)).map((p) => lotKey(p.part, p.color)))].map((k) => k.split('|'))
  const shown = [...lots.map((l) => ({ key: lotKey(l.part.id, l.color.id), part: l.part.id, color: l.color.id })), ...over.map(([part, color]) => ({ key: lotKey(findPart(part)!.id, findColor(color)!.id) + FLIP, part: part + FLIP, color }))]
  const sheet: Model = {
    name: 'pièces',
    placements: shown.map((l, i) => ({ part: l.part, color: l.color, x: i * 12, y: 0, z: 0, rot: 0 as const })),
  }
  fs.mkdirSync(outDir, { recursive: true })
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'brick-notice-'))
  // Un navigateur par page : dans un même navigateur, toutes les pages passent par un seul processus graphique,
  // et le rendu logiciel n'occupe qu'un cœur.
  const browsers: Awaited<ReturnType<typeof launchChromium>>[] = []
  const launch = async () => { const b = await launchChromium(); browsers.push(b); return b }
  const browser = await launch()
  try {
    const open = async (m: Model, file: string, width: number, height: number, lots?: Placement[][], own = false) => {
      const host = own ? await launch() : browser
      fs.writeFileSync(path.join(tmp, file), await viewerHtml(m, lots))
      const page = await host.newPage({ viewport: { width, height }, deviceScaleFactor: 1 })
      await page.goto(`${pathToFileURL(path.join(tmp, file)).href}?shot=iso`)
      await page.waitForFunction('window.__ready || window.__error', undefined, { timeout: 120_000 })
      const error = await page.evaluate('window.__error')
      if (error) throw new Error(`Rendu impossible : ${error}`)
      return page
    }
    // --- vignettes
    const thumbs: Record<string, Thumb> = {}
    const sheetPage = await open(sheet, 'pieces.html', 300, 255)
    for (let i = 0; i < shown.length; i++)
      thumbs[shown[i].key] = (await sheetPage.evaluate(`window.__noticePart(${i + 1})`)) as Thumb
    await sheetPage.close()
    // --- étapes : un modèle d'un seul tenant, ou forme par forme (chacune dans sa page, en parallèle)
    const steps: NoticeStep[] = []
    const frames: NoticeFrame[] = []
    const adrift: number[] = []
    let made = 0
    const total = built.filter((ps) => ps.length).length
    const tick = () => opts.progress?.(++made, total)
    const bare: Model = { ...model, forms: undefined }
    const base = shotBase(model.placements)
    pruneShots()
    const { page, last } = await (async () => {
      if (!model.forms?.length) {
        const page = await open(model, 'modele.html', 1500, 1125)
        const all = await shootSteps(shotPage(async () => page, base), model, mainSteps, mainSteps.map((_, k) => k + 1), 0, opts, tick)
        steps.push(...all.steps); frames.push(...all.frames); adrift.push(...all.adrift)
        return { page, last: mainSteps.length }
      }
      const stages = buildStages(model)
      let at = 0
      const jobs = stages.map((stage, k) => { const offset = at; at += stage.kind === 'finish' ? stage.steps.filter((ps) => !isAccessory(ps)).length : stage.steps.length; return { stage, offset, k } })
      // Lots de la page d'assemblage : une forme, ou les pièces posées une à une entre deux assemblages.
      const joined = jobs.filter((j) => j.stage.kind !== 'join').map((j) => j.stage.source.flat())
      const joinPage = shotPage(() => open(bare, 'assemblage.html', 1500, 1125, joined), base)
      const lotKeys = joined.map(heapKey)
      const parts = new Array<{ steps: NoticeStep[]; frames: NoticeFrame[]; adrift: number[] }>(jobs.length)
      const letter = (form: Form) => form.name.split(' ').at(-1)!
      /** Vue d'une forme montée à l'envers, juste avant qu'on la retourne. */
      const turnedFrom = new Map<number, string>()
      const work = async ({ stage, offset, k }: (typeof jobs)[number]) => {
        if (stage.kind === 'join' || !stage.model) return
        // Ce qui est déjà assemblé compte pour une première étape, sans image.
        const mine = stage.steps.filter((ps) => !isAccessory(ps))
        const all = stage.before?.length ? [stage.before, ...mine] : mine
        const own = mine.map((_, i) => all.length - mine.length + 1 + i)
        if (!own.length) { parts[k] = { steps: [], frames: [], adrift: [] }; return }
        const whole = shotPage(() => open(stage.model!, `forme-${k}.html`, 1500, 1125, all, true), base)
        const got = await shootSteps(whole, stage.model, all, own, offset - (own[0] - 1), opts, tick)
        // Suite d'une forme déjà à l'endroit : elle garde sa lettre.
        if (stage.kind === 'finish' && stage.form) for (const s of got.steps) s.form = letter(stage.form)
        if (stage.kind === 'form' && stage.form && got.steps.length) {
          for (const s of got.steps) {
            s.form = letter(stage.form)
            s.upside = !!stage.form.flip
          }
          if (stage.form.flip) turnedFrom.set(k, (await whole.evaluate(`window.__noticeShot([35, 22])`, ['shot', heapKey(all.flat())])) as string)
        }
        await whole.close()
        parts[k] = got
      }
      // Une page par cœur (le rendu est logiciel), les plus longues formes d'abord.
      const queue = [...jobs].sort((a, b) => b.stage.steps.length - a.stage.steps.length)
      await Promise.all(Array.from({ length: Math.min(6, Math.max(2, os.availableParallelism())) }, async () => { for (let j = queue.shift(); j; j = queue.shift()) await work(j) }))
      let rank = 0, below = ''
      const mounted: Placement[] = []
      for (const { stage, offset, k } of jobs) {
        if (stage.kind === 'join') {
          const lot = joined[rank - 1]
          if (!opts.onlySteps || opts.onlySteps.includes(offset + 1)) {
            const at = contacts(mounted, lot)
            const args = `${steps.at(-1)?.view ?? 0}, ${JSON.stringify(at)}, ${JSON.stringify(contacts(mounted, lot, true))}`
            const shot = (await joinPage.evaluate(`window.__noticeJoin(${rank}, ${args})`, ['join', rank, args, lotKeys])) as { image: string; view: number; top: string; inset: string }
            steps.push({ n: offset + 1, image: shot.image, view: shot.view, top: shot.top, inset: shot.inset, turned: false, under: false, lines: [], join: { top: letter(stage.form!), base: below } })
            frames.push({ n: offset + 1, view: shot.view, placements: [], stage: k, act: 'join' })
          }
          below += letter(stage.form!)
          mounted.push(...lot)
          continue
        }
        rank++
        if (parts[k]) {
          adrift.push(...parts[k].adrift.map((i) => i + steps.length))
          steps.push(...parts[k].steps); frames.push(...parts[k].frames.map((f) => ({ ...f, stage: k })))
        }
        const from = turnedFrom.get(k)
        if (from && steps.length) {
          const to = (await joinPage.evaluate(`window.__noticeShot([35, 22], { only: ${rank - 1} })`, ['only', lotKeys[rank - 1]])) as string
          const n = steps.at(-1)!.n
          steps.push({ n, image: '', view: 0, turned: false, under: false, lines: [], form: letter(stage.form!), flip: { from, to } })
          frames.push({ n, view: 0, placements: [], stage: k, act: 'flip' })
        }
        // La première forme et ce qui se pose dessus n'ont pas de page d'assemblage : ils sont déjà réunis.
        if (!mounted.length || stage.kind === 'finish') { if (!mounted.length) below = letter(stage.form!); mounted.push(...stage.source.flat()) }
      }
      return { page: await (async () => { await joinPage.close(); return open(bare, 'modele.html', 1500, 1125, [model.placements.filter((p) => !isAccessory([p])), accPlacements].filter((l) => l.length)) })(), last: at }
    })()
    opts.onFrames?.(frames)
    let accessory: NoticeData['accessory']
    if (accPlacements.length) {
      accessory = {
        n: last + 1,
        alone: (await page.evaluate(`window.__noticeShot([35, 22], { accessory: 'seul' })`)) as string,
        attach: (await page.evaluate(`window.__noticeShot([35, -8], { accessory: 'détaché' })`)) as string,
        lines: lines(bom({ ...model, placements: accPlacements })),
      }
      await page.evaluate(`window.__accessory('attaché')`)
    }
    const final = (await page.evaluate(`window.__noticeShot([0, 8])`)) as string
    await page.close()
    const stats = validate(model).stats
    const html = noticeHtml({
      name: model.name, secret: !!opts.secret, parts: model.placements.length, size: { cm: stats.size.cm },
      steps, accessory, final, lots: lines(lots), thumbs,
    })
    const htmlFile = path.join(tmp, 'notice.html')
    fs.writeFileSync(htmlFile, html)
    // Une colonne de gauche qui déborde de son bloc (cinq références et deux notes) passe en mise en page serrée ;
    // celles qui débordent encore sont signalées.
    const fit = `[...document.querySelectorAll('section.step[data-frame]')].flatMap((s) => {
      const side = s.querySelector('.side'), over = () => side.getBoundingClientRect().bottom > s.getBoundingClientRect().bottom + 1
      if (side && over()) s.classList.add('dense')
      if (side && over()) s.classList.add('denser')
      if (side && over()) s.classList.add('densest')
      return side && over() ? [Number(s.dataset.frame)] : []
    })`
    const print = await browser.newPage({ viewport: { width: 794, height: 1123 } })
    await print.goto(pathToFileURL(htmlFile).href)
    const cramped = ((await print.evaluate(fit)) as number[]).map((k) => `${steps[k].n}${steps[k].part ?? ''}`)
    const out = path.join(outDir, 'notice.pdf')
    await print.pdf({ path: out, format: 'A4', printBackground: true, preferCSSPageSize: true })
    if (opts.frameDir) {
      fs.mkdirSync(opts.frameDir, { recursive: true })
      const sharp = await browser.newPage({ viewport: { width: 794, height: 1123 }, deviceScaleFactor: 2 })
      await sharp.goto(pathToFileURL(htmlFile).href)
      await sharp.evaluate(fit)
      for (let i = 0; i < steps.length; i++)
        await sharp.locator(`section.step[data-frame="${i}"]`).screenshot({ path: path.join(opts.frameDir, `${String(i + 1).padStart(3, '0')}.png`) })
      await sharp.close()
    }
    return { file: out, hiddenSteps: [...new Set(steps.filter((s) => s.hidden).map((s) => s.n))], cramped, adrift: adrift.map((k) => `${steps[k].n}${steps[k].part ?? ''}`) }
  } finally {
    await Promise.all(browsers.map((b) => b.close()))
    fs.rmSync(tmp, { recursive: true, force: true })
  }
}
