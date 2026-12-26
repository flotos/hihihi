// Page de rendu paresseuse et mémoire des images : une image déjà rendue à l'identique est relue du disque, et le
// navigateur ne s'ouvre que s'il en manque une. Changer une étape ne redessine donc que les images qu'elle touche.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { CACHE_DIR, ROOT } from '../paths.ts'
import { findPart, footprint } from '../catalog.ts'
import type { Placement } from '../model.ts'

const DIR = path.join(CACHE_DIR, 'notice')
const KEEP_DAYS = 14
const sha = (text: string) => crypto.createHash('sha1').update(text).digest('hex')

interface Evaluates { evaluate(code: string): Promise<unknown>; close(): Promise<void> }
export interface ShotPage {
  /** Évalue `code` dans la page. `key` : tout ce dont l'image dépend ; sans elle, rien n'est gardé. */
  evaluate(code: string, key?: unknown): Promise<unknown>
  close(): Promise<void>
}

/** Une pièce, telle qu'elle compte pour une image. */
export const pieceKey = (p: Placement) => [p.part, p.color, p.x, p.y, p.z, p.rot].join()
/** Des pièces déjà montées : leur ordre de pose ne change rien à l'image. */
export const heapKey = (ps: Placement[]) => ps.map(pieceKey).sort()

/** Ce dont dépendent toutes les images d'un modèle : le code qui les dessine et l'encombrement du modèle. */
export function shotBase(ps: Placement[]): string {
  const code = ['src/render/viewer-client.js', 'src/render/viewer.ts', 'node_modules/three/package.json'].map((f) => fs.readFileSync(path.join(ROOT, f), 'utf8'))
  const span = (from: (p: Placement) => number, to: (p: Placement) => number) => [Math.min(...ps.map(from)), Math.max(...ps.map(to))]
  const size = (p: Placement) => footprint(findPart(p.part)!, p.rot)
  return sha(JSON.stringify([code, span((p) => p.x, (p) => p.x + size(p).w), span((p) => p.y, (p) => p.y + size(p).d), span((p) => p.z, (p) => p.z + findPart(p.part)!.h)]))
}

export function shotPage(open: () => Promise<Evaluates>, base: string): ShotPage {
  let page: Promise<Evaluates> | undefined
  const kept = process.env.BRICK_NOTICE_CACHE !== '0'
  return {
    async evaluate(code, key) {
      const file = kept && key !== undefined ? path.join(DIR, `${sha(base + JSON.stringify(key))}.json`) : undefined
      if (file && fs.existsSync(file)) {
        const now = new Date()
        fs.utimesSync(file, now, now)
        return JSON.parse(fs.readFileSync(file, 'utf8'))
      }
      const value = await (await (page ??= open())).evaluate(code)
      if (file) {
        fs.mkdirSync(DIR, { recursive: true })
        const part = `${file}.${process.pid}`
        fs.writeFileSync(part, JSON.stringify(value))
        fs.renameSync(part, file)
      }
      return value
    },
    async close() { if (page) await (await page).close() },
  }
}

/** Oublie les images qui n'ont pas servi depuis deux semaines. */
export function pruneShots(): void {
  if (!fs.existsSync(DIR)) return
  const limit = Date.now() - KEEP_DAYS * 86_400_000
  for (const f of fs.readdirSync(DIR)) {
    const file = path.join(DIR, f)
    if (fs.statSync(file).mtimeMs < limit) fs.rmSync(file)
  }
}
