// Lecture de la bibliothèque LDraw : résolution des fichiers, aplatissement de
// la géométrie (boîte englobante, tenons) et empaquetage d'un modèle en MPD
// autonome pour le rendu.
import fs from 'node:fs'
import path from 'node:path'
import { LDRAW_DIR } from '../paths.ts'

export type Mat = [number, number, number, number, number, number, number, number, number]
export type Vec = [number, number, number]

const IDENTITY: Mat = [1, 0, 0, 0, 1, 0, 0, 0, 1]

export function ldrawAvailable(dir = LDRAW_DIR): boolean {
  return fs.existsSync(path.join(dir, 'parts')) && fs.existsSync(path.join(dir, 'p'))
}

/** Résout une référence LDraw (`3001.dat`, `s\3001s01.dat`, `stud.dat`…) vers un fichier. */
export function resolveFile(ref: string, dir = LDRAW_DIR): string | null {
  const rel = ref.trim().toLowerCase().replace(/\\/g, '/')
  for (const sub of ['parts', 'p', 'models', '']) {
    const candidate = path.join(dir, sub, rel)
    if (fs.existsSync(candidate)) return candidate
  }
  return null
}

const fileCache = new Map<string, string[]>()
function readLines(file: string): string[] {
  let lines = fileCache.get(file)
  if (!lines) {
    lines = fs.readFileSync(file, 'utf8').split(/\r?\n/)
    fileCache.set(file, lines)
  }
  return lines
}

function mul(a: Mat, b: Mat): Mat {
  const r = new Array(9) as Mat
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++)
      r[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]
  return r
}
function apply(m: Mat, t: Vec, v: Vec): Vec {
  return [
    m[0] * v[0] + m[1] * v[1] + m[2] * v[2] + t[0],
    m[3] * v[0] + m[4] * v[1] + m[5] * v[2] + t[1],
    m[6] * v[0] + m[7] * v[1] + m[8] * v[2] + t[2],
  ]
}

export interface PartGeometry {
  description: string
  min: Vec
  max: Vec
  /** Tenons (dessus) : origine de chaque primitive stud, dans le repère de la pièce. */
  studs: Vec[]
  /** Primitives stud rencontrées qui ne sont pas reconnues comme tenons du dessus. */
  otherStudPrims: string[]
}

// Primitives de tenons « mâles » (dessus). stud3/stud4… sont les tubes du dessous.
const TOP_STUDS = new Set([
  'stud.dat', 'stud2.dat', 'stud2a.dat', 'studp01.dat', 'studel.dat',
  'stud6.dat', 'stud6a.dat', 'stud9.dat', 'stud10.dat', 'stud15.dat', 'stud17.dat', 'stud20.dat',
])

/** Aplatit une pièce : boîte englobante + positions des tenons. */
export function partGeometry(ref: string, dir = LDRAW_DIR): PartGeometry {
  const file = resolveFile(ref, dir)
  if (!file) throw new Error(`Pièce LDraw introuvable : ${ref}`)
  const geo: PartGeometry = {
    description: readLines(file)[0]?.replace(/^0\s+/, '').replace(/\s+/g, ' ').trim() ?? '',
    min: [Infinity, Infinity, Infinity],
    max: [-Infinity, -Infinity, -Infinity],
    studs: [],
    otherStudPrims: [],
  }
  const visit = (f: string, m: Mat, t: Vec) => {
    for (const line of readLines(f)) {
      const tok = line.trim().split(/\s+/)
      const type = tok[0]
      if (type === '1') {
        const n = tok.slice(2, 14).map(Number)
        const childRef = tok.slice(14).join(' ')
        const ct: Vec = [n[0], n[1], n[2]]
        const cm = n.slice(3) as Mat
        const wm = mul(m, cm)
        const wt = apply(m, t, ct)
        const base = childRef.toLowerCase().replace(/\\/g, '/').split('/').pop()!
        if (/^stud\d*[a-z]?\d*\.dat$/.test(base)) {
          // Tenon du dessus : primitive reconnue et orientée vers le haut (-Y).
          if (TOP_STUDS.has(base) && wm[4] > 0.99) geo.studs.push(wt)
          else if (!geo.otherStudPrims.includes(base)) geo.otherStudPrims.push(base)
        }
        const child = resolveFile(childRef, dir)
        if (child) visit(child, wm, wt)
      } else if (type === '2' || type === '3' || type === '4') {
        const count = Number(type)
        for (let i = 0; i < count; i++) {
          const p = apply(m, t, [Number(tok[2 + i * 3]), Number(tok[3 + i * 3]), Number(tok[4 + i * 3])])
          for (let k = 0; k < 3; k++) {
            if (p[k] < geo.min[k]) geo.min[k] = p[k]
            if (p[k] > geo.max[k]) geo.max[k] = p[k]
          }
        }
      }
    }
  }
  visit(file, IDENTITY, [0, 0, 0])
  return geo
}

/**
 * Empaquette un modèle .ldr et toutes les pièces/primitives qu'il référence
 * dans un seul fichier MPD autonome (lisible par three.js LDrawLoader sans
 * accès à la bibliothèque).
 */
export function packModel(ldr: string, dir = LDRAW_DIR): string {
  const chunks: string[] = []
  const seen = new Set<string>()
  const queue: string[] = []
  const enqueueRefs = (text: string) => {
    for (const line of text.split(/\r?\n/)) {
      const tok = line.trim().split(/\s+/)
      if (tok[0] !== '1') continue
      const ref = tok.slice(14).join(' ').toLowerCase().replace(/\\/g, '/')
      if (!seen.has(ref)) {
        seen.add(ref)
        queue.push(ref)
      }
    }
  }
  enqueueRefs(ldr)
  while (queue.length) {
    const ref = queue.shift()!
    const file = resolveFile(ref, dir)
    if (!file) throw new Error(`Référence LDraw introuvable : ${ref}`)
    const text = fs.readFileSync(file, 'utf8')
    // On retire les commentaires d'historique pour alléger, on garde BFC & co.
    const body = text
      .split(/\r?\n/)
      .filter((l) => l.trim() && !/^0 !(HISTORY|KEYWORDS|HELP|CATEGORY|CMDLINE)/.test(l.trim()))
      .join('\n')
    // LDrawLoader cherche les sous-pièces sous parts/s/ et les primitives haute résolution sous p/48/.
    const name = ref.startsWith('s/') ? `parts/${ref}` : ref.startsWith('48/') ? `p/${ref}` : ref
    chunks.push(`0 FILE ${name}\n${body}\n0 NOFILE`)
    enqueueRefs(text)
  }
  return `0 FILE main.ldr\n${ldr.trim()}\n0 NOFILE\n${chunks.join('\n')}\n`
}
