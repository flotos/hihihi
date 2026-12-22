import fs from 'node:fs'
import path from 'node:path'
import { DATA_DIR } from './paths.ts'

export type Family = 'brick' | 'plate' | 'tile' | 'slope' | 'round' | 'technic'
export type Rot = 0 | 90 | 180 | 270

export interface Part {
  id: string
  name: string
  family: Family
  ldraw: string
  bricklink: string
  rebrickable: string
  /** Design ID LEGO (BrickOwl, Pick a Brick). */
  design: string
  /** BOID BrickOwl. */
  brickowl: string
  /** Empreinte à rot 0 : w tenons en x, d tenons en y. Hauteur h en plates. */
  w: number
  d: number
  h: number
  studs: 'all' | [number, number][]
  /** Cellules de l'empreinte en porte-à-faux : rien ne s'y accroche par-dessous (pentes inversées). */
  overhang?: [number, number][]
  /** Pièce tenue à l'envers (référence suivie de `~`) : `studs` et `overhang` sont ceux de la pièce retournée. */
  flipped?: boolean
  /** Position de l'origine LDraw par rapport au centre de l'empreinte [x, y du dessous, z] (LDU). */
  origin: [number, number, number]
}

export interface Availability {
  /** Numéros d'élément LEGO (pièce + couleur), le plus récent d'abord. */
  elements: string[]
  /** Nombre de sets officiels contenant cette pièce dans cette couleur. */
  sets: number
  from: number
  to: number
}

const readJson = (name: string) => JSON.parse(fs.readFileSync(path.join(DATA_DIR, name), 'utf8'))

export const PARTS: Part[] = readJson('catalog.json')
const availabilityFile: { generated: string; parts: Record<string, Record<string, Availability>> } =
  readJson('availability.json')
export const AVAILABILITY_DATE = availabilityFile.generated
/** Année de référence des données : sert à juger si une pièce est encore produite. */
export const AVAILABILITY_YEAR = Number(AVAILABILITY_DATE.slice(0, 4))

const byId = new Map(PARTS.map((p) => [p.id, p]))
const byNumber = new Map<string, Part>()
for (const p of PARTS) for (const n of [p.ldraw, p.bricklink, p.rebrickable]) if (!byNumber.has(n)) byNumber.set(n, p)

/** Suffixe d'une pièce tenue à l'envers : dans une forme montée tête en bas, « brick_2x4~ » a ses tenons vers la table. */
export const FLIP = '~'
const upside = new Map<string, Part | undefined>()

/** Accepte l'id lisible (`brick_2x4`) ou un numéro LDraw / BrickLink (`3001`), suivi de `~` pour la pièce à l'envers. */
export function findPart(ref: string): Part | undefined {
  if (ref.endsWith(FLIP)) {
    if (!upside.has(ref)) upside.set(ref, flipPart(findPart(ref.slice(0, -1))))
    return upside.get(ref)
  }
  const key = ref.trim().toLowerCase().replace(/\.dat$/, '').replace(/[\s-]+/g, '_')
  return byId.get(key) ?? byNumber.get(key)
}

/**
 * La pièce retournée autour de l'axe x (la gauche reste à gauche, le devant passe derrière) : ce qui s'emboîtait
 * par-dessous est dessus, et inversement. L'id reste celui de la pièce : c'est la même brique dans la boîte.
 */
function flipPart(part: Part | undefined): Part | undefined {
  if (!part) return undefined
  const open = new Set((part.overhang ?? []).map(([i, j]) => `${i},${j}`))
  const has = part.studs === 'all' ? undefined : new Set(part.studs.map(([i, j]) => `${i},${j}`))
  const studs: [number, number][] = [], overhang: [number, number][] = []
  for (let j = 0; j < part.d; j++) for (let i = 0; i < part.w; i++) {
    if (!open.has(`${i},${j}`)) studs.push([i, part.d - 1 - j])
    if (has && !has.has(`${i},${j}`)) overhang.push([i, part.d - 1 - j])
  }
  return { ...part, flipped: true, studs, overhang }
}

/** Disponibilité d'une pièce dans une couleur (id couleur Rebrickable). */
export function availability(partId: string, rebrickableColor: number): Availability | undefined {
  return availabilityFile.parts[partId]?.[String(rebrickableColor)]
}

/** Vrai si la pièce figure dans un set récent dans cette couleur (donc facile à acheter). */
export function isCurrent(partId: string, rebrickableColor: number): boolean {
  const a = availability(partId, rebrickableColor)
  return !!a && a.sets > 0 && a.to >= AVAILABILITY_YEAR - 3
}

/** Seuil sous lequel une pièce est signalée « rare » dans une couleur (nombre de sets). */
export const RARE_SETS = 5

/** Vrai si la pièce est actuelle et assez répandue dans cette couleur pour ne pas être chère. */
export function isCommon(partId: string, rebrickableColor: number): boolean {
  return isCurrent(partId, rebrickableColor) && availability(partId, rebrickableColor)!.sets >= RARE_SETS
}

export function availableColors(partId: string): Record<string, Availability> {
  return availabilityFile.parts[partId] ?? {}
}

/** Empreinte après rotation. */
export function footprint(part: Part, rot: Rot): { w: number; d: number } {
  return rot === 90 || rot === 270 ? { w: part.d, d: part.w } : { w: part.w, d: part.d }
}

/** Fait tourner une cellule [i, j] de l'empreinte non tournée (sens antihoraire vu du dessus). */
export function rotateCell(part: Part, rot: Rot, i: number, j: number): [number, number] {
  switch (rot) {
    case 0: return [i, j]
    case 90: return [part.d - 1 - j, i]
    case 180: return [part.w - 1 - i, part.d - 1 - j]
    case 270: return [j, part.w - 1 - i]
  }
}

/** Cellules de l'empreinte (après rotation) portant un tenon sur le dessus. */
export function studCells(part: Part, rot: Rot): [number, number][] {
  const cells: [number, number][] = []
  if (part.studs === 'all') {
    for (let j = 0; j < part.d; j++) for (let i = 0; i < part.w; i++) cells.push(rotateCell(part, rot, i, j))
  } else {
    for (const [i, j] of part.studs) cells.push(rotateCell(part, rot, i, j))
  }
  return cells
}

/** Cellules de l'empreinte (après rotation) dont le dessous s'emboîte sur un tenon. */
export function underCells(part: Part, rot: Rot): [number, number][] {
  const open = new Set((part.overhang ?? []).map(([i, j]) => `${i},${j}`))
  const cells: [number, number][] = []
  for (let j = 0; j < part.d; j++)
    for (let i = 0; i < part.w; i++) if (!open.has(`${i},${j}`)) cells.push(rotateCell(part, rot, i, j))
  return cells
}

/** Cellules de l'empreinte (après rotation) en porte-à-faux : un tenon dessous buterait dans la pente. */
export function overhangCells(part: Part, rot: Rot): [number, number][] {
  return (part.overhang ?? []).map(([i, j]) => rotateCell(part, rot, i, j))
}
