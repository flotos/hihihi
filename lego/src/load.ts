// Chargement d'un modèle depuis un fichier .json (liste d'opérations) ou un
// module .ts/.js/.mjs dont l'export par défaut est un Builder, un Model ou une
// spec { name, ops }.
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { Builder, BuildError } from './builder.ts'
import type { Model, ModelSpec } from './model.ts'

export function fromUnknown(value: unknown): Model {
  if (value instanceof Builder) return value.build()
  if (value && typeof value === 'object') {
    const v = value as Partial<Model & ModelSpec>
    if (Array.isArray(v.ops)) return Builder.fromSpec(v as ModelSpec).build()
    if (Array.isArray(v.placements) && typeof v.name === 'string') return v as Model
  }
  throw new BuildError('Modèle invalide : attendu un Builder, { name, ops } ou { name, placements }')
}

export async function loadModel(file: string): Promise<Model> {
  const abs = path.resolve(file)
  if (!fs.existsSync(abs)) throw new BuildError(`Fichier introuvable : ${file}`)
  if (abs.endsWith('.json')) return fromUnknown(JSON.parse(fs.readFileSync(abs, 'utf8')))
  const mod = await import(`${pathToFileURL(abs).href}?t=${Date.now()}`)
  const value = typeof mod.default === 'function' ? await mod.default() : mod.default
  return fromUnknown(value)
}

export function slugify(name: string): string {
  return name.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'modele'
}
