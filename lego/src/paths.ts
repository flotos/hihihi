import { fileURLToPath } from 'node:url'
import path from 'node:path'

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
export const DATA_DIR = path.join(ROOT, 'data')
export const CACHE_DIR = path.join(ROOT, '.cache')
/** Bibliothèque de pièces LDraw (téléchargée par `brick setup`). */
export const LDRAW_DIR = process.env.LDRAW_DIR ?? path.join(CACHE_DIR, 'ldraw')
export const REBRICKABLE_CACHE = path.join(CACHE_DIR, 'rebrickable')
