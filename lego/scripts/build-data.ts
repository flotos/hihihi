// Génère data/catalog.json (géométrie dérivée de LDraw) et
// data/availability.json (éléments LEGO, années et nombre de sets par
// pièce × couleur, dérivés des exports CSV publics de Rebrickable).
//
//   node scripts/build-data.ts
//
// Prérequis : `brick setup` (bibliothèque LDraw dans .cache/ldraw).
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { PART_SPECS } from './catalog-spec.ts'
import { COLORS } from '../src/colors.ts'
import { partGeometry, ldrawAvailable } from '../src/ldraw/library.ts'
import { DATA_DIR, REBRICKABLE_CACHE } from '../src/paths.ts'

const RB_CDN = 'https://cdn.rebrickable.com/media/downloads'
const RB_FILES = [
  'colors', 'parts', 'elements', 'part_relationships', 'inventory_parts', 'inventories', 'sets',
  'part_mappings', 'color_mappings',
]

async function fetchRebrickable(): Promise<void> {
  fs.mkdirSync(REBRICKABLE_CACHE, { recursive: true })
  for (const name of RB_FILES) {
    const file = path.join(REBRICKABLE_CACHE, `${name}.csv.gz`)
    if (fs.existsSync(file)) continue
    process.stderr.write(`Téléchargement ${name}.csv.gz…\n`)
    const res = await fetch(`${RB_CDN}/${name}.csv.gz`)
    if (!res.ok) throw new Error(`Rebrickable ${name}: HTTP ${res.status}`)
    fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()))
  }
}

function* rows(name: string): Generator<string[]> {
  const text = zlib.gunzipSync(fs.readFileSync(path.join(REBRICKABLE_CACHE, `${name}.csv.gz`))).toString('utf8')
  let first = true
  for (const line of text.split('\n')) {
    if (first) { first = false; continue }
    if (!line) continue
    // Parseur CSV minimal avec guillemets.
    const out: string[] = []
    let cur = ''
    let quoted = false
    for (let i = 0; i < line.length; i++) {
      const ch = line[i]
      if (quoted) {
        if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++ }
        else if (ch === '"') quoted = false
        else cur += ch
      } else if (ch === '"') quoted = true
      else if (ch === ',') { out.push(cur); cur = '' }
      else cur += ch
    }
    out.push(cur.replace(/\r$/, ''))
    yield out
  }
}

// ---------------------------------------------------------------- catalogue
if (!ldrawAvailable()) {
  console.error('Bibliothèque LDraw absente : lancez `npm run setup` d\'abord.')
  process.exit(1)
}

const problems: string[] = []
const near = (v: number, step: number) => Math.abs(v / step - Math.round(v / step)) < 0.06

const catalog = PART_SPECS.map((spec) => {
  const g = partGeometry(`${spec.ldraw}.dat`)
  if (spec.extent) [g.min[0], g.min[2], g.max[0], g.max[2]] = spec.extent
  if (g.description.startsWith('~')) problems.push(`${spec.id} : ${spec.ldraw}.dat est un alias LDraw (« ${g.description} »)`)
  const top = g.studs.length ? Math.max(...g.studs.map((s) => s[1])) : g.min[1]
  const sizeX = g.max[0] - g.min[0]
  const sizeZ = g.max[2] - g.min[2]
  const height = g.max[1] - top
  if (!near(sizeX, 20) || !near(sizeZ, 20) || !near(height, 8))
    problems.push(`${spec.id} (${spec.ldraw}) : dimensions hors grille ${sizeX}×${sizeZ}×${height} LDU`)
  const w = Math.round(sizeX / 20)
  const d = Math.round(sizeZ / 20)
  const studs = g.studs
    .filter((s) => Math.abs(s[1] - top) < 0.5)
    .map((s) => [Math.floor((s[0] - g.min[0]) / 20), Math.floor((s[2] - g.min[2]) / 20)] as [number, number])
    .sort((a, b) => a[1] - b[1] || a[0] - b[0])
  if (g.otherStudPrims.some((n) => !/^stud(2s|3|4|8|12|16)/.test(n)))
    problems.push(`${spec.id} : primitives de tenon non reconnues ${g.otherStudPrims.join(', ')}`)
  const full = studs.length === w * d
  return {
    id: spec.id,
    name: g.description,
    family: spec.family,
    ldraw: spec.ldraw,
    /** Numéros dans chaque système (complétés plus bas depuis part_mappings.csv). */
    bricklink: spec.bricklink ?? spec.ldraw,
    rebrickable: spec.rebrickable ?? spec.ldraw,
    design: spec.ldraw.replace(/[a-z]$/, ''),
    brickowl: '',
    /** Empreinte en tenons (x, y) et hauteur en plates. */
    w, d, h: Math.round(height / 8),
    /** Tenons du dessus : 'all', ou liste de cellules [i, j] dans l'empreinte. */
    studs: full ? 'all' : studs,
    /** Origine LDraw par rapport au centre de l'empreinte (LDU) et Y du dessous. */
    origin: [(g.min[0] + g.max[0]) / 2, g.max[1], (g.min[2] + g.max[2]) / 2],
    /** Cellules en porte-à-faux (sans accroche dessous). */
    ...(spec.overhang ? { overhang: spec.overhang } : {}),
  }
})

// ------------------------------------------------------------ disponibilité
await fetchRebrickable()

const rbColors = new Map<number, string>()
for (const r of rows('colors')) rbColors.set(Number(r[0]), r[1])
// Correspondances officielles Rebrickable -> LDraw (LD), BrickLink (BL), LEGO (LE).
const colorMap = new Map<string, string[]>()
for (const r of rows('color_mappings')) {
  if (r[4] !== 'True') continue
  const k = `${r[0]}|${r[1]}`
  colorMap.set(k, [...(colorMap.get(k) ?? []), r[2]])
}
for (const col of COLORS) {
  const rbName = rbColors.get(col.rebrickable)
  if (rbName !== col.name) problems.push(`couleur ${col.id} : Rebrickable #${col.rebrickable} = « ${rbName} » ≠ « ${col.name} »`)
  for (const [system, value] of [['LD', col.ldraw], ['BL', col.bricklink], ['LE', col.lego]] as const) {
    const expected = colorMap.get(`${col.rebrickable}|${system}`)
    if (!expected?.includes(String(value)))
      problems.push(`couleur ${col.id} : ${system} attendu ${expected}, table = ${value}`)
  }
}

const rbParts = new Set<string>()
for (const r of rows('parts')) rbParts.add(r[0])

// Numéros de pièce dans les autres systèmes (identifiant d'export).
const partMap = new Map<string, string>()
for (const r of rows('part_mappings')) if (r[3] === 'True') partMap.set(`${r[0]}|${r[1]}`, r[2])
for (const part of catalog) {
  const spec = PART_SPECS.find((s) => s.id === part.id)!
  const ld = partMap.get(`${part.rebrickable}|LD`)
  if (ld !== part.ldraw) problems.push(`${part.id} : Rebrickable ${part.rebrickable} ↔ LDraw ${ld} ≠ ${part.ldraw}`)
  const bl = partMap.get(`${part.rebrickable}|BL`)
  if (!bl) problems.push(`${part.id} : pas de correspondance BrickLink`)
  else if (spec.bricklink && spec.bricklink !== bl) problems.push(`${part.id} : BrickLink ${bl} ≠ ${spec.bricklink} (catalog-spec)`)
  else part.bricklink = bl
  part.design = partMap.get(`${part.rebrickable}|LE`) ?? part.design
  part.brickowl = partMap.get(`${part.rebrickable}|BO`) ?? ''
}

// Variantes de moule (relation M) : même pièce pour un acheteur.
const molds = new Map<string, Set<string>>()
const link = (a: string, b: string) => {
  if (!molds.has(a)) molds.set(a, new Set())
  molds.get(a)!.add(b)
}
for (const r of rows('part_relationships')) if (r[0] === 'M') { link(r[1], r[2]); link(r[2], r[1]) }

const variantOwner = new Map<string, string>() // n° Rebrickable (ou variante) -> id catalogue
for (const part of catalog) {
  if (!rbParts.has(part.rebrickable)) problems.push(`${part.id} : ${part.rebrickable} absent de Rebrickable`)
  const group = new Set([part.rebrickable])
  const stack = [part.rebrickable]
  while (stack.length) for (const m of molds.get(stack.pop()!) ?? []) if (!group.has(m)) { group.add(m); stack.push(m) }
  for (const v of group) if (!variantOwner.has(v)) variantOwner.set(v, part.id)
}

const colorIds = new Set(COLORS.map((col) => col.rebrickable))
interface Avail { elements: string[]; sets: number; from: number; to: number }
const avail = new Map<string, Avail>()
const entry = (partId: string, color: number) => {
  const key = `${partId}|${color}`
  let a = avail.get(key)
  if (!a) avail.set(key, (a = { elements: [], sets: 0, from: 9999, to: 0 }))
  return a
}

for (const r of rows('elements')) {
  const owner = variantOwner.get(r[1])
  const color = Number(r[2])
  if (owner && colorIds.has(color)) entry(owner, color).elements.push(r[0])
}

const setYear = new Map<string, number>()
for (const r of rows('sets')) setYear.set(r[0], Number(r[2]))
const invSet = new Map<string, string>()
for (const r of rows('inventories')) invSet.set(r[0], r[2])
const seen = new Set<string>()
for (const r of rows('inventory_parts')) {
  const owner = variantOwner.get(r[1])
  if (!owner) continue
  const color = Number(r[2])
  if (!colorIds.has(color)) continue
  const set = invSet.get(r[0])
  const year = set ? setYear.get(set) : undefined
  if (!set || !year) continue
  const dedupe = `${owner}|${color}|${set}`
  if (seen.has(dedupe)) continue
  seen.add(dedupe)
  const a = entry(owner, color)
  a.sets++
  if (year < a.from) a.from = year
  if (year > a.to) a.to = year
}

const availability: Record<string, Record<string, Avail>> = {}
for (const [key, a] of [...avail].sort()) {
  const [partId, color] = key.split('|')
  // Éléments les plus récents en premier (les n° à 7 chiffres sont les plus récents).
  a.elements.sort((x, y) => y.length - x.length || Number(y) - Number(x))
  ;(availability[partId] ??= {})[color] = a
}

fs.mkdirSync(DATA_DIR, { recursive: true })
fs.writeFileSync(
  path.join(DATA_DIR, 'catalog.json'),
  '[\n' + catalog.map((part) => '  ' + JSON.stringify(part)).join(',\n') + '\n]\n',
)
fs.writeFileSync(
  path.join(DATA_DIR, 'availability.json'),
  JSON.stringify({ generated: new Date().toISOString().slice(0, 10), source: 'rebrickable.com/downloads', parts: availability }, null, 0)
    .replace(/("[a-z0-9_]+":\{"\d+":)/g, '\n$1') + '\n',
)

console.log(`${catalog.length} pièces, ${avail.size} combinaisons pièce × couleur`)
if (problems.length) {
  console.error('\nPoints à vérifier :\n- ' + problems.join('\n- '))
  process.exitCode = 1
}
