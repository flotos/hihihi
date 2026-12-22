// Notice de montage en PDF : une image par étape (les pièces neuves entourées), l'encadré des pièces à
// prendre, les sous-ensembles à part, le résultat à la dernière page, puis l'inventaire.
// Avec `secret`, rien ne montre ni ne nomme le modèle fini avant la page de fin.
// Les images viennent de viewer.html ouvert dans Chromium (Playwright) ; la mise en page est du HTML imprimé.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { bom, type Lot } from '../bom.ts'
import { findPart, footprint, studCells, underCells } from '../catalog.ts'
import { findColor } from '../colors.ts'
import { buildStages, buildSteps, stepReport } from '../steps.ts'
import { validate } from '../validate.ts'
import type { Model, Placement } from '../model.ts'
import { viewerHtml } from './viewer.ts'
import { launchChromium } from './png.ts'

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
export interface NoticeFrame { n: number; part?: string; view: number; placements: Placement[] }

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
  /** L'image pose une pente inversée : sa flèche, vue de dessus, montre le côté qui déborde. */
  inverted?: boolean
  /** Les pièces pas encore fixées reposent sur la table. */
  table?: boolean
  /** Les pièces de l'image relient au montage celles de l'image précédente. */
  locks?: boolean
  /** Première étape à plusieurs pièces : posées côte à côte sur la table, l'étape suivante les relie. */
  base?: boolean
  /** L'image pose des pièces à plusieurs hauteurs : la vue de dessus numérote les niveaux, 1 le plus bas. */
  ranked?: boolean
  /** Piles de l'image (des pièces de même emprise posées l'une sur l'autre) : une phrase par note, de bas en haut. */
  piles?: string[]
  /** Toutes les pièces de l'image se posent sur celles de l'image précédente : un niveau de plus. */
  above?: boolean
  /** Pièces qui ne tiennent que par un ou deux tenons, le reste au-dessus du vide : [nom, tenons d'appui]. */
  jut?: string[]
  /** Forme en cours (sous-ensemble monté à part), et consigne à sa première image. */
  form?: string
  intro?: string
  /** Assemblage : une forme entière se clipse sur ce qui est déjà monté. Les consignes, en HTML. */
  join?: string[]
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
  /** Pièces du premier niveau posées sans tenon engagé. */
  loose: number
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

const ICON_TURN = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12a7 7 0 1 1-2.6-5.4" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M17.5 2.5v5h-5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'
const ICON_UNDER = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M12 21V11m-5 5 5-5 5 5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'
const VIEW_NAMES = ['vu de devant, par la droite', 'vu de devant, par la gauche', 'vu de dos, par la gauche', 'vu de dos, par la droite', 'vu de plus haut, par la droite', 'vu de plus haut, par la gauche']
const MM_PER_LDU = 0.17 // taille des vignettes : une brique 2×4 fait environ 15 mm

function thumb(d: NoticeData, l: StepLine, k = 1): string {
  const t = d.thumbs[l.key]
  if (!t) return ''
  const w = (t.w / t.scale) * MM_PER_LDU * k
  return `<img src="${t.image}" style="width:${w.toFixed(1)}mm" alt="">`
}

/** Le livret, en HTML prêt à imprimer en A4. Fonction pure : toutes les images sont dans `d`. */
export function noticeHtml(d: NoticeData): string {
  const total = new Set(d.steps.map((s) => s.n)).size + (d.accessory ? 1 : 0)
  const partsBox = (ls: StepLine[]) =>
    `<ul class="parts">${ls.map((l) => `<li>${thumb(d, l)}<span><b>${l.qty}×</b> <i>${l.label.replace(/ (?=\S+$)/, '\u00a0')}</i><small>${esc(l.colorName)}</small></span></li>`).join('')}</ul>`
  // Une forme montée à part a son propre devant (à l'envers, c'est le dos du modèle fini) : on parle d'elle, pas du modèle.
  const seen = (s: NoticeStep) => (s.form && !s.join ? `Forme ${VIEW_NAMES[s.view].replace(/^vu\b/, 'vue')}` : `Modèle ${VIEW_NAMES[s.view]}`)
  const stepBlock = (s: NoticeStep, frame: number) => `
  <section class="step${s.top ? ' topped' : ''}" data-frame="${frame}">
    <div class="side">
      <div class="head"><div class="num">${s.n}${s.part ? `<small>${s.part}</small>` : ''}</div>${s.inset ? `<img class="where" src="${s.inset}" alt="Où poser">` : ''}</div>
      ${s.form ? `<p class="form">${esc(s.form)}</p>` : ''}
      ${s.intro ? `<p class="note intro-form">${s.intro}</p>` : ''}
      ${s.join ? s.join.map((t) => `<p class="note big">${t}</p>`).join('') : partsBox(s.lines)}
      ${s.under ? `<p class="note">${ICON_UNDER}${s.lines.reduce((n, l) => n + l.qty, 0) > 1 ? 'Ces pièces se clipsent' : 'Cette pièce se clipse'} par-dessous, sous une pièce déjà posée : soulevez le modèle.</p>` : ''}
      ${s.loose ? `<p class="note"><b>Pas encore fixé :</b> ${s.table ? 'posez sur la table, à côté du modèle,' : 'mettez en place'} comme sur l'image, l'image suivante relie le tout au modèle.</p>` : ''}
      ${s.base ? '<p class="note"><b>Sur la table :</b> posez ces pièces côte à côte, comme sur l\'image. L\'étape suivante les relie.</p>' : ''}
      ${s.locks ? '<p class="note">Se pose sur les pièces de l\'image précédente.</p>' : s.above ? '<p class="note">Un niveau plus haut : sur les pièces de l\'image précédente.</p>' : ''}
      ${s.inverted && !s.jut?.length && !s.piles?.length ? '<p class="note">Vue de dessus : la flèche d\'une pente montre le côté qui déborde.</p>' : ''}
      ${s.ranked ? '<p class="note">Vue de dessus : <b>1</b> est le plus bas, à poser d\'abord.</p>' : ''}
      ${(s.piles ?? []).map((pile) => `<p class="note"><b>Empilées au même endroit</b>, de bas en haut${esc(pile)}.</p>`).join('')}
      ${(s.jut ?? []).map((t) => `<p class="note">${esc(t)}</p>`).join('')}
      ${s.turned || (s.view >= 2 && s.view < 4) ? `<p class="note turn">${ICON_TURN}${seen(s)}</p>` : `<p class="note view">${seen(s)}</p>`}
      ${s.hidden ? `<p class="note">${s.hidden} pièce${s.hidden > 1 ? 's' : ''} de l'encadré ${s.hidden > 1 ? 'sont cachées' : 'est cachée'} sur l'image, derrière ce qui est déjà monté.</p>` : ''}
    </div>
    <img class="shot" src="${s.image}" alt="Étape ${s.n}">
    ${s.top ? `<figure class="top"><figcaption>Vu de dessus</figcaption><img src="${s.top}" alt="Vu de dessus"><small>▼ ${s.view === 2 || s.view === 3 ? 'dos' : 'devant'} ${s.form && !s.join ? 'de la forme' : 'du modèle'}</small></figure>` : ''}
  </section>`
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
  // --- avant de commencer
  pages.push(`
<div class="page intro">
  <h2>Avant de commencer</h2>
  <ul>
    <li><b>Une étape, une image.</b> L'encadré montre les pièces à prendre : leur nombre, leur nom, leur taille en tenons et leur couleur. Quand des pièces d'une étape se cachent l'une l'autre, ou se posent sur une autre face du modèle, l'étape a plusieurs images (a, b…), à suivre dans l'ordre.</li>
    ${d.steps.some((s) => s.join) ? `<li>Le montage se fait <b>par formes</b> : ${[...new Set(d.steps.flatMap((s) => (s.form && !s.join ? [s.form] : [])))].join(', ')}. Chacune se monte seule, bien à plat sur la table, puis se clipse d'un bloc sur les autres. Aucune cale n'est nécessaire.</li>
    <li><b>Assemblage</b> : tenez les deux blocs dans les mains et pressez-les l'un contre l'autre, jamais sur un bout qui dépasse.</li>` : '<li>Le montage avance <b>partie par partie</b> : on finit ce qu\'on a commencé avant de passer à la suite.</li>'}
    <li><b>Le liseré rouge</b> entoure chaque pièce que l'on vient de poser, dans sa vraie couleur. Tout ce qui est déjà monté est dessiné <b>en plus pâle</b>.</li>
    <li><b>L'image est un gros plan.</b> La vignette à côté du numéro montre le montage entier, avec en rouge l'endroit où l'on travaille. À droite, les mêmes pièces <b>vues de dessus</b> : comptez-y les tenons pour les caler. Une flèche sur une pente va du haut vers le bas du pan incliné ; sur une pente inversée, elle montre le côté qui déborde.</li>
    <li>${ICON_TURN} signale que le modèle est montré sous un autre angle qu'à l'image précédente.</li>
    <li>Le montage reste <b>d'un seul bloc</b> à la fin de chaque étape. Seule exception en cours d'étape, signalée par « Pas encore fixé » : des pièces mises en place à côté ou sur le modèle, que l'image suivante coiffe et fixe.</li>
    <li><b>Pressez là où les tenons s'emboîtent</b>, jamais sur la partie qui dépasse : elle ferait levier. Une pièce qui dépasse beaucoup se <b>pince</b> entre deux doigts, l'un dessus, l'autre dessous.</li>
    ${d.steps.some((s) => s.under) ? `<li>${ICON_UNDER} signale une pièce qui se clipse par-dessous, sous une pièce déjà posée.</li>` : ''}
    ${d.accessory ? '<li>La dernière étape est un <b>sous-ensemble</b> : on le monte à part, puis on le clipse sous le modèle.</li>' : ''}
    <li>L'inventaire complet des pièces est à la fin du livret${d.secret ? ', après la page du résultat' : ''}.</li>
  </ul>
</div>`)
  // --- étapes, trois images par page
  for (let i = 0; i < d.steps.length; i += 3) {
    const lot = d.steps.slice(i, i + 3)
    const ns = [...new Set(lot.map((s) => s.n))]
    pages.push(`<div class="page steps">${lot.map((s, k) => stepBlock(s, i + k)).join('')}<footer>Étape${ns.length > 1 ? `s ${ns[0]} à ${ns.at(-1)}` : ` ${ns[0]}`} sur ${total}</footer></div>`)
  }
  // --- sous-ensemble
  if (d.accessory) {
    const a = d.accessory
    pages.push(`
<div class="page steps">
  <section class="step">
    <div class="side"><div class="num">${a.n}</div><p class="note">Sous-ensemble : montez-le à part.</p>${partsBox(a.lines)}</div>
    <img class="shot" src="${a.alone}" alt="Le sous-ensemble">
  </section>
  <section class="step">
    <div class="side"><p class="note">${ICON_UNDER}Soulevez le modèle et clipsez le sous-ensemble par-dessous.</p></div>
    <img class="shot" src="${a.attach}" alt="Le sous-ensemble sous le modèle">
  </section>
  <footer>Étape ${a.n} sur ${total}</footer>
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
  const PER_PAGE = 48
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
  .intro ul { padding-left: 6mm; max-width: 165mm; }
  .intro li { margin-bottom: 4mm; }
  .steps { display: grid; grid-template-rows: repeat(3, 1fr) auto; gap: 3mm; padding-top: 9mm; padding-bottom: 8mm; }
  .step { display: grid; grid-template-columns: 52mm 1fr; gap: 4mm; align-items: start; min-height: 0; overflow: hidden; border-top: 0.4mm solid #d5dbe3; padding-top: 3mm; }
  .step:first-child { border-top: 0; padding-top: 0; }
  .head { display: flex; justify-content: space-between; align-items: flex-start; gap: 2mm; margin-bottom: 2mm; }
  .num { font-size: 26pt; font-weight: 800; line-height: 1; white-space: nowrap; }
  .num small { font-size: 15pt; color: #5b6876; margin-left: 0.5mm; }
  .where { max-width: 27mm; max-height: 19mm; object-fit: contain; border: 0.3mm solid #9aa7b4; border-radius: 1.5mm; padding: 0.6mm; }
  .shot { width: 100%; height: 84mm; object-fit: contain; }
  .step.topped { grid-template-columns: 46mm 1fr 56mm; gap: 3mm; }
  .top { margin: 0; align-self: center; }
  .top figcaption { font-size: 7.5pt; color: #5b6876; text-transform: uppercase; letter-spacing: 0.06em; margin-bottom: 1mm; }
  .top img { width: 100%; max-height: 70mm; object-fit: contain; border: 0.3mm solid #9aa7b4; border-radius: 1.5mm; padding: 0.6mm; }
  .parts { list-style: none; margin: 0; padding: 1.8mm 2.2mm; border: 0.4mm solid #9aa7b4; border-radius: 2.5mm; background: #fff; display: grid; gap: 1.4mm; }
  .parts li, .inventory li { display: flex; align-items: center; gap: 2mm; }
  .parts img { max-width: 14mm; max-height: 8.5mm; object-fit: contain; }
  .parts span { line-height: 1.15; }
  .parts small { display: block; color: #5b6876; font-size: 7.5pt; }
  .parts b, .inventory b { font-size: 11pt; font-variant-numeric: tabular-nums; }
  .parts i, .inventory i { font-style: normal; color: #1c2530; font-size: 8.5pt; }
  .note { margin: 1.3mm 0 0; font-size: 8pt; line-height: 1.22; color: #1c2530; }
  .ico { width: 1.15em; height: 1.15em; vertical-align: -0.2em; margin-right: 0.35em; }
  .note.big { font-size: 9.5pt; line-height: 1.3; margin-top: 2.2mm; }
  .form { margin: 0 0 1.6mm; font-size: 9pt; font-weight: 700; color: #fff; background: #1c2530; border-radius: 1.5mm; padding: 0.6mm 2mm; width: fit-content; }
  .intro-form { margin: 0 0 1.6mm; }
  .note.turn { color: #c8102e; font-weight: 600; }
  .step.dense .parts { gap: 0.5mm; padding: 1.2mm 2mm; }
  .step.dense .parts img { max-width: 11mm; max-height: 6mm; }
  .step.dense .parts span { line-height: 1.05; }
  .step.dense .where { max-height: 15mm; }
  .step.denser .where { max-height: 11mm; }
  .step.denser .parts { gap: 0; padding: 0.8mm 2mm; font-size: 8pt; }
  .step.denser .parts img { max-height: 5mm; }
  .step.denser .note { margin-top: 0.6mm; font-size: 7pt; }
  .step.denser .form { margin-bottom: 0.8mm; font-size: 8pt; }
  .step.dense .note { margin-top: 0.9mm; font-size: 7.5pt; line-height: 1.15; }
  .note.view { color: #5b6876; font-size: 7.5pt; }
  .top small { display: block; text-align: center; font-size: 7pt; color: #5b6876; margin-top: 0.6mm; }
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
async function shootSteps(page: Page, model: Model, mainSteps: Placement[][], own: number[], offset: number, opts: NoticeOptions, tick: () => void) {
  const hanging = new Set(stepReport(model).hanging.map((p) => `${p.part}|${p.x},${p.y},${p.z}`))
  const pendingFrames: { n: number; part?: string; group: Placement[]; loose: boolean; locks: boolean; only: number[]; placed: number[]; split: boolean }[] = []
  const steps: NoticeStep[] = []
  const frames: NoticeFrame[] = []
  const isHanging = (p: Placement) => hanging.has(`${p.part}|${p.x},${p.y},${p.z}`)
  const touching = studLinks(model.placements)
  const done = new Set<Placement>()
  type Shot = { image: string; inset: string | null; top: string | null; view: number; turned: boolean; hidden: number[]; covered: number[] }
  for (let n = 1; n <= mainSteps.length; n++) {
    const ps = mainSteps[n - 1]
    // Les étapes d'un autre morceau (les formes déjà assemblées) : montées, sans image.
    if (!own.includes(n) || (opts.onlySteps && !opts.onlySteps.includes(n + offset))) { for (const p of ps) done.add(p); continue }
    // Le rang des pièces est celui du fichier LDraw (20 unités par tenon, 8 par plate) : on le vérifie.
    const boxes = (await page.evaluate(`window.__noticeBoxes(${n})`)) as number[][]
    const sameOrder = boxes.length === ps.length && boxes.every((b, k) => b[0] === 20 * ps[k].x && b[1] === 8 * ps[k].z)
    // Une image par étape tant que le lot reste petit. Une grosse étape qui empile ses pièces est montrée
    // couche par couche : d'abord ce qui se pose sur le montage, puis ce qui se pose sur ces pièces-là. Les
    // pièces qui se clipsent par-dessous viennent à la fin, une fois posée celle qui les tient.
    const rest = ps.filter((p) => !isHanging(p))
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
    const clipped = ps.filter(isHanging)
    if (clipped.length && sameOrder) groups.push(clipped)
    else if (clipped.length) groups[0].push(...clipped)
    let wasLoose = false
    groups.filter((g) => g.length).forEach((group, k, list) => {
      // Tient au montage : par les tenons, directement ou à travers une autre pièce de l'image.
      const held = group.filter((p) => touching.get(p)!.some((q) => done.has(q)))
      const seen = new Set(held)
      while (held.length) for (const q of touching.get(held.pop()!)!) if (group.includes(q) && !seen.has(q)) { seen.add(q); held.push(q) }
      const loose = done.size > 0 && seen.size < group.length
      pendingFrames.push({ n, part: list.length > 1 ? 'abcdefghij'[k] : undefined, group, loose, locks: wasLoose, only: group.map((p) => ps.indexOf(p)), placed: list.slice(0, k).flat().map((p) => ps.indexOf(p)), split: sameOrder })
      wasLoose = loose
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
  // Les tenons du modèle, pour savoir sur combien d'entre eux une pièce repose au moment où on la pose.
  const studAt = new Map<string, Placement>()
  for (const p of model.placements) { const part = findPart(p.part)!; for (const [a, b] of studCells(part, p.rot)) studAt.set(`${p.x + a},${p.y + b},${p.z + part.h}`, p) }
  // Un débord creux juste dessous, tenu par deux tenons au plus : appuyer dessus fait levier, on pince la pièce.
  const filled = new Set<string>()
  for (const p of model.placements) { const f = footprint(findPart(p.part)!, p.rot); for (let a = 0; a < f.w; a++) for (let b = 0; b < f.d; b++) filled.add(`${p.x + a},${p.y + b},${p.z + findPart(p.part)!.h}`) }
  const finger = (p: Placement, on: number, off: [number, number][]) => on <= 2 && p.z > ground && off.every(([a, b]) => !filled.has(`${p.x + a},${p.y + b},${p.z}`))
  // Pièces de plus d'un tenon qui ne tiennent que par un seul à la pose, et qu'une étape ultérieure vient coiffer :
  // une seule note pour l'image, avec l'étape à partir de laquelle on peut les lâcher.
  const engaged = (p: Placement, n: number, placed: Placement[], group: Placement[]) => underCells(findPart(p.part)!, p.rot)
    .filter(([a, b]) => { const q = studAt.get(`${p.x + a},${p.y + b},${p.z}`); return q && ((stepOf.get(q) ?? Infinity) < n || placed.includes(q) || group.includes(q)) }).length
  const lockStep = (p: Placement) => Math.min(...touching.get(p)!.filter((q) => q.z > p.z).map((q) => stepOf.get(q) ?? Infinity))
  const isFrail = (p: Placement, n: number, placed: Placement[], group: Placement[]) => {
    const part = findPart(p.part)!, lock = lockStep(p)
    return part.w * part.d > 1 && engaged(p, n, placed, group) === 1 && lock > n && Number.isFinite(lock)
  }
  const frail = (group: Placement[], n: number, placed: Placement[]): string[] => {
    const list = group.filter((p) => isFrail(p, n, placed, group))
    if (!list.length) return []
    const names = [...new Set(list.map((p) => { const part = findPart(p.part)!; return `${partLabel(part.id, part.family)} ${findColor(p.color)?.name ?? ''}` }))]
    return [`Un seul tenon tient ${list.length > 1 ? 'ces pièces' : 'cette pièce'} pour l'instant : ${names.join(', ')}. L'étape ${Math.max(...list.map(lockStep)) + offset} ${list.length > 1 ? 'les' : 'la'} fixe.`]
  }
  // Pièces posées à moitié (ou plus) au-dessus du vide, et de quel côté elles dépassent sur l'image.
  const jutting = (group: Placement[], n: number, placed: Placement[], view: number): string[] => group.flatMap((p) => {
    const part = findPart(p.part)!
    const cells = underCells(part, p.rot)
    const on = cells.filter(([a, b]) => { const q = studAt.get(`${p.x + a},${p.y + b},${p.z}`); return q && ((stepOf.get(q) ?? Infinity) < n || placed.includes(q) || group.includes(q)) })
    const off = cells.filter((c) => !on.includes(c))
    if (!on.length || on.length > 2 || off.length < 2 || on.length >= off.length || isFrail(p, n, placed, group)) return []
    const mean = (list: [number, number][], k: 0 | 1) => list.reduce((sum, c) => sum + c[k], 0) / list.length
    const dx = mean(off, 0) - mean(on, 0), dy = mean(off, 1) - mean(on, 1)
    const back = view === 2 || view === 3
    const side = Math.max(Math.abs(dx), Math.abs(dy)) < 1 ? 'est au-dessus du vide'
      : Math.abs(dx) >= Math.abs(dy) ? `dépasse vers la ${(dx > 0) !== back ? 'droite' : 'gauche'} de l'image`
      : `dépasse vers ${dy < 0 ? "l'avant" : 'le dos'} du modèle`
    const twin = group.some((q) => q !== p && q.part === p.part && q.color === p.color)
    return [`${twin ? 'Une' : 'La'} ${partLabel(part.id, part.family)} ${findColor(p.color)?.name ?? ''} ne tient que par ${on.length} tenon${on.length > 1 ? 's' : ''} : le reste ${side}.${finger(p, on.length, off) ? ' Pincez-la entre deux doigts, un dessus, un dessous.' : ''}`]
  })
  // Pentes d'un lot : leur rang dans l'étape et le sens où elles descendent (pour une pente inversée, le côté
  // qui déborde), pour la flèche de la vue de dessus.
  const slopesOf = (f: Frame) => f.group.flatMap((p) => {
    const part = findPart(p.part)!
    if (part.family !== 'slope') return []
    return [{ k: mainSteps[f.n - 1].indexOf(p), d: slopeSide(p) }]
  })
  // Niveaux d'un lot posé à plusieurs hauteurs : le rang de chaque pièce dans l'étape et son niveau, 1 le plus bas.
  const ranksOf = (f: Frame) => {
    const zs = [...new Set(f.group.map((p) => p.z))].sort((a, b) => a - b)
    return zs.length > 1 && !isFlat(f.group) && !f.group.some(isHanging) ? f.group.map((p) => ({ k: mainSteps[f.n - 1].indexOf(p), n: zs.indexOf(p.z) + 1 })) : []
  }
  const shoot = async (f: Frame) =>
    (await page.evaluate(`window.__noticeStep(${f.n}, ${JSON.stringify({ ...(f.split ? { only: f.only, placed: f.placed } : {}), prev: steps.at(-1)?.view ?? 0, top: true, bias: viewBias(f.group, mid), slopes: slopesOf(f), ranks: ranksOf(f) })})`)) as Shot
  const keep = (f: Frame, shot: Shot) => {
    const prev = frames.at(-1)?.placements ?? []
    // Les piles : même emprise, l'une sur l'autre, de bas en haut.
    const sameSpot = (p: Placement, q: Placement) => { const a = footprint(findPart(p.part)!, p.rot), b = footprint(findPart(q.part)!, q.rot); return p.x === q.x && p.y === q.y && a.w === b.w && a.d === b.d }
    const named = (p: Placement) => { const part = findPart(p.part)!; return `${partLabel(part.id, part.family)} ${findColor(p.color)?.name ?? p.color}` }
    const piles = f.group.filter((p) => !f.group.some((q) => q.z < p.z && sameSpot(p, q)))
      .map((p) => f.group.filter((q) => sameSpot(p, q)).sort((a, b) => a.z - b.z)).filter((pile) => pile.length > 1)
    // Des piles d'une seule référence de forme (des plates 1×1) tiennent en une note : les couleurs, pile par pile.
    const shape = (p: Placement) => { const part = findPart(p.part)!; return partLabel(part.id, part.family) }
    const tally = (list: string[]) => [...new Set(list)].map((t) => { const n = list.filter((u) => u === t).length; return n > 1 ? `${t} (${n} piles)` : t })
    const oneShape = piles.length > 1 && new Set(piles.flat().map(shape)).size === 1
    const pileNotes = oneShape
      ? [` (${shape(piles[0][0])}) : ${tally(piles.map((pile) => pile.map((p) => findColor(p.color)?.name ?? p.color).join(', '))).join(' ; ')}`]
      : tally(piles.map((pile) => pile.map(named).join(', puis '))).map((t) => ` : ${t}`)
    const locks = !!f.locks && !f.loose && f.group.some((p) => touching.get(p)!.some((q) => prev.includes(q)))
    const above = !f.group.some(isHanging) && f.group.every((p) => touching.get(p)!.some((q) => q.z < p.z && prev.includes(q)))
    frames.push({ n: f.n, part: f.part, view: shot.view, placements: f.group })
    steps.push({
      n: f.n, part: f.part, image: shot.image, inset: shot.inset, top: shot.top, view: shot.view, turned: shot.turned && steps.length > 0, hidden: shot.hidden.length,
      lines: lines(bom({ ...model, placements: f.group })), under: f.group.every(isHanging), inverted: !!shot.top && f.group.some(leansUnder), loose: f.loose, table: !!f.loose && f.group.every((p) => p.z === ground), locks, base: f.n === 1 && !f.placed.length && f.group.length > 1,
      above: above && !locks, piles: pileNotes, ranked: !!shot.top && ranksOf(f).length > 0,
      jut: f.group.some(isHanging) ? [] : ((placed) => [...frail(f.group, f.n, placed), ...jutting(f.group, f.n, placed, shot.view)].slice(0, 2))(f.placed.map((k) => mainSteps[f.n - 1][k])),
    })
  }
  for (const [at, f] of pendingFrames.entries()) {
    const ps = mainSteps[f.n - 1]
    const shot = await shoot(f)
    // Trois lots au plus : d'abord les pièces que d'autres pièces neuves cachent et qu'on ne verrait pas non
    // plus de dessus (avec ce qui les porte), puis celles qui se voient, enfin celles que le montage cache sous
    // cette vue (l'autre flanc, le dos), qui ont leur image sous un autre angle, avec ce qui se pose dessus.
    const can = f.split && !f.group.some(isHanging)
    const first = new Set(can ? shot.covered.map((k) => f.group[k]).filter((p) => roofed(p, f.n)) : [])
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
    if (cuts.length > 1) {
      const before = f.placed.map((k) => ps[k])
      let wasLoose = f.locks
      const queue = [...cuts]
      while (queue.length) {
        const group = queue.shift()!
        const part: Frame = { ...f, group, only: group.map((p) => ps.indexOf(p)), placed: before.map((p) => ps.indexOf(p)), loose: isLoose(group, f.n, before), locks: wasLoose }
        keep(part, await shoot(part))
        wasLoose = part.loose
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
  const sheet: Model = {
    name: 'pièces',
    placements: lots.map((l, i) => ({ part: l.part.id, color: l.color.id, x: i * 12, y: 0, z: 0, rot: 0 as const })),
  }
  fs.mkdirSync(outDir, { recursive: true })
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'brick-notice-'))
  const browser = await launchChromium()
  try {
    const open = async (m: Model, file: string, width: number, height: number, lots?: Placement[][]) => {
      fs.writeFileSync(path.join(tmp, file), await viewerHtml(m, lots))
      const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 })
      await page.goto(`${pathToFileURL(path.join(tmp, file)).href}?shot=iso`)
      await page.waitForFunction('window.__ready || window.__error', undefined, { timeout: 120_000 })
      const error = await page.evaluate('window.__error')
      if (error) throw new Error(`Rendu impossible : ${error}`)
      return page
    }
    // --- vignettes
    const thumbs: Record<string, Thumb> = {}
    const sheetPage = await open(sheet, 'pieces.html', 300, 255)
    for (let i = 0; i < lots.length; i++)
      thumbs[lotKey(lots[i].part.id, lots[i].color.id)] = (await sheetPage.evaluate(`window.__noticePart(${i + 1})`)) as Thumb
    await sheetPage.close()
    // --- étapes : un modèle d'un seul tenant, ou forme par forme (chacune dans sa page, en parallèle)
    const steps: NoticeStep[] = []
    const frames: NoticeFrame[] = []
    const adrift: number[] = []
    let made = 0
    const total = built.filter((ps) => ps.length).length
    const tick = () => opts.progress?.(++made, total)
    const bare: Model = { ...model, forms: undefined }
    const { page, last } = await (async () => {
      if (!model.forms?.length) {
        const page = await open(model, 'modele.html', 1500, 1125)
        const all = await shootSteps(page, model, mainSteps, mainSteps.map((_, k) => k + 1), 0, opts, tick)
        steps.push(...all.steps); frames.push(...all.frames); adrift.push(...all.adrift)
        return { page, last: mainSteps.length }
      }
      const stages = buildStages(model)
      let at = 0
      const jobs = stages.map((stage, k) => { const offset = at; at += stage.kind === 'finish' ? stage.steps.filter((ps) => !isAccessory(ps)).length : stage.steps.length; return { stage, offset, k } })
      // Lots de la page d'assemblage : une forme, ou les pièces posées une à une entre deux assemblages.
      const joined = jobs.filter((j) => j.stage.kind !== 'join').map((j) => j.stage.source.flat())
      const joinPage = await open(bare, 'assemblage.html', 1500, 1125, joined)
      const parts = new Array<{ steps: NoticeStep[]; frames: NoticeFrame[]; adrift: number[] }>(jobs.length)
      const work = async ({ stage, offset, k }: (typeof jobs)[number]) => {
        if (stage.kind === 'join' || !stage.model) return
        // Ce qui est déjà assemblé compte pour une première étape, sans image.
        const mine = stage.steps.filter((ps) => !isAccessory(ps))
        const all = stage.before?.length ? [stage.before, ...mine] : mine
        const own = mine.map((_, i) => all.length - mine.length + 1 + i)
        if (!own.length) { parts[k] = { steps: [], frames: [], adrift: [] }; return }
        const page = await open(stage.model, `forme-${k}.html`, 1500, 1125, all)
        const got = await shootSteps(page, stage.model, all, own, offset - (own[0] - 1), opts, tick)
        await page.close()
        if (stage.kind === 'form' && stage.form && got.steps.length) {
          for (const s of got.steps) {
            s.form = stage.form.name
            s.jut = s.jut?.map((t) => t.replace(/du modèle/g, 'de la forme'))
          }
          got.steps[0].intro = stage.form.flip
            ? 'Cette forme se monte <b>à l\'envers</b>, tenons vers la table : posez chaque pièce tête en bas, comme sur l\'image.'
            : offset ? 'Nouvelle forme, <b>à part</b> : laissez de côté ce qui est déjà monté.' : undefined
        }
        parts[k] = got
      }
      // Trois pages à la fois : le rendu est logiciel, chaque page occupe un cœur.
      const queue = [...jobs]
      await Promise.all(Array.from({ length: 3 }, async () => { for (let j = queue.shift(); j; j = queue.shift()) await work(j) }))
      let rank = 0, before = '', turned = false
      const turnNote = `<b>Retournez « ${esc(jobs[0].stage.form!.name)} »</b> : ses tenons regardent maintenant vers le haut.`
      const first = jobs[0].stage.form!
      for (const { stage, offset, k } of jobs) {
        if (stage.kind === 'join') {
          const turn = first.flip && !turned ? turnNote : ''
          turned = true
          // Une petite forme se presse d'un geste ; une grande zone par zone.
          const small = stage.source.length && jobs[k - 1].stage.source.flat().length <= 25
          if (!opts.onlySteps || opts.onlySteps.includes(offset + 1)) {
            const shot = (await joinPage.evaluate(`window.__noticeJoin(${rank}, ${steps.at(-1)?.view ?? 0})`)) as { image: string; view: number; top: string }
            steps.push({
              n: offset + 1, form: 'Assemblage', image: shot.image, view: shot.view, top: shot.top, turned: false, under: false, lines: [],
              join: [turn, `Posez <b>« ${esc(stage.form!.name)} »</b> sur ${before}, tenons en face (${stage.studs} tenons).`,
small ? '<b>Une main dessous</b>, juste en face ; de l\'autre, pressez la base de la forme, jamais son bout, jusqu\'à ne plus voir de jour.'
                  : 'Prenez le tout <b>dans les mains</b>, une paume dessus, l\'autre juste en face dessous, et pressez zone par zone jusqu\'à ne plus voir de jour.'].filter(Boolean),
            })
            frames.push({ n: offset + 1, view: shot.view, placements: [] })
          }
          before = 'ce qui est déjà assemblé'
          continue
        }
        rank++
        if (rank === 1) before = `« ${esc(first.name)} »`
        if (parts[k]) {
          if (stage.kind === 'finish' && first.flip && !turned && parts[k].steps.length) { parts[k].steps[0].intro = turnNote; turned = true }
          adrift.push(...parts[k].adrift.map((i) => i + steps.length))
          steps.push(...parts[k].steps); frames.push(...parts[k].frames)
        }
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
      steps, accessory, final, lots: lines(lots), thumbs, loose: report.loose,
    })
    const htmlFile = path.join(tmp, 'notice.html')
    fs.writeFileSync(htmlFile, html)
    // Une colonne de gauche qui déborde de son bloc (cinq références et deux notes) passe en mise en page serrée ;
    // celles qui débordent encore sont signalées.
    const fit = `[...document.querySelectorAll('section.step[data-frame]')].flatMap((s) => {
      const side = s.querySelector('.side'), over = () => side.getBoundingClientRect().bottom > s.getBoundingClientRect().bottom + 1
      if (side && over()) s.classList.add('dense')
      if (side && over()) s.classList.add('denser')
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
    await browser.close()
    fs.rmSync(tmp, { recursive: true, force: true })
  }
}
