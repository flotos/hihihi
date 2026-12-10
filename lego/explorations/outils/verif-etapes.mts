// verif-etapes.mts <modèle.model.ts> : contrôle indépendant de l'ordre de montage calculé par buildSteps.
// Pour chaque pièce, au moment où on la pose : tenons engagés avec ce qui est DÉJÀ posé (étapes précédentes),
// avec l'étape en cours, et rien à glisser plus tard sous elle. Après chaque étape : un seul bloc ?
import { pathToFileURL } from 'node:url'
import path from 'node:path'
import { findPart, footprint, studCells, underCells } from '/home/user/hihihi/lego/src/catalog.ts'
import { buildSteps } from '/home/user/hihihi/lego/src/steps.ts'
const mod = await import(pathToFileURL(path.resolve(process.argv[2]!)).href)
const model = mod.default?.build ? mod.default.build() : mod.default ?? mod.model
const steps = buildSteps(model)
type P = { part: string; color: string; x: number; y: number; z: number; rot: number; step?: number }
const key = (x: number, y: number, z: number) => `${x},${y},${z}`
const all: { p: P; s: number; h: number; studs: string[]; under: string[]; cols: string[] }[] = []
steps.forEach((ps, s) => ps.forEach((p: P) => {
  const part = findPart(p.part)!
  const h = (part as any).h as number
  const fp = footprint(part, p.rot as any)
  const cols: string[] = []
  for (let i = 0; i < fp.w; i++) for (let j = 0; j < fp.d; j++) cols.push(`${p.x + i},${p.y + j}`)
  all.push({ p, s, h, cols,
    studs: studCells(part, p.rot as any).map(([i, j]) => key(p.x + i, p.y + j, p.z + h)), // la cellule que le tenon pénètre
    under: underCells(part, p.rot as any).map(([i, j]) => key(p.x + i, p.y + j, p.z)) })
}))
const studAt = new Map<string, number[]>(), underAt = new Map<string, number[]>()
all.forEach((a, i) => { for (const k of a.studs) (studAt.get(k) ?? studAt.set(k, []).get(k)!).push(i); for (const k of a.under) (underAt.get(k) ?? underAt.set(k, []).get(k)!).push(i) })
// liens : i -> j avec nombre de tenons
const links = all.map(() => new Map<number, number>())
all.forEach((a, i) => { for (const k of a.under) for (const j of studAt.get(k) ?? []) if (j !== i) { links[i]!.set(j, (links[i]!.get(j) ?? 0) + 1); links[j]!.set(i, (links[j]!.get(i) ?? 0) + 1) } })
const name = (a: (typeof all)[number]) => `${a.p.part} ${a.p.color} [${a.p.x},${a.p.y},${a.p.z}]`
let noPrev = 0, onlySame = 0, below = 0, one = 0
const zmin = Math.min(...all.filter((a) => a.p.z >= 0).map((a) => a.p.z))
const out: string[] = []
all.forEach((a, i) => {
  let prev = 0, same = 0, fromAbove = 0, fromBelow = 0
  for (const [j, n] of links[i]!) { if (all[j]!.s < a.s) { prev += n; if (all[j]!.p.z > a.p.z) fromAbove += n; else fromBelow += n } else if (all[j]!.s === a.s) same += n }
  if (prev === 0) {
    if (a.p.z === zmin) return // premier niveau : posé sur la table
    if (same > 0) { onlySame++; out.push(`étape ${a.s + 1} : ${name(a)} ne tient qu'à une pièce de la MÊME étape`) }
    else { noPrev++; out.push(`étape ${a.s + 1} : ${name(a)} ne tient à RIEN de déjà posé`) }
  } else if (fromBelow === 0) out.push(`étape ${a.s + 1} : ${name(a)} se clipse par-dessous (${fromAbove} tenon(s))`)
  else if (prev === 1 && a.cols.length > 1) one++
})
// rien à glisser plus tard sous une pièce déjà posée
const colParts = new Map<string, number[]>()
all.forEach((a, i) => { for (const c of a.cols) (colParts.get(c) ?? colParts.set(c, []).get(c)!).push(i) })
const late = new Set<string>()
for (const [, is] of colParts) for (const i of is) for (const j of is) if (all[j]!.p.z < all[i]!.p.z && all[j]!.s > all[i]!.s) { late.add(`étape ${all[j]!.s + 1} : ${name(all[j]!)} se pose sous des pièces déjà posées`) }
below = late.size
// blocs après chaque étape (les pièces du premier niveau non encore reliées comptent)
const comp = (upTo: number) => { const seen = new Set<number>(); let n = 0; const sizes: number[] = []
  all.forEach((a, i) => { if (a.s > upTo || seen.has(i)) return; n++; let size = 0; const st = [i]; seen.add(i)
    while (st.length) { const u = st.pop()!; size++; for (const [v] of links[u]!) if (all[v]!.s <= upTo && !seen.has(v)) { seen.add(v); st.push(v) } } sizes.push(size) })
  return sizes.sort((x, y) => y - x) }
const multi: string[] = []
for (let s = 0; s < steps.length; s++) { const c = comp(s); if (c.length > 1) multi.push(`après l'étape ${s + 1} : ${c.length} blocs (${c.join(' + ')} pièces)`) }
console.log(`${all.length} pièces, ${steps.length} étapes`)
console.log(`sans accroche à du déjà posé : ${noPrev} ; tenues seulement par la même étape : ${onlySame} ; à glisser sous du déjà posé : ${below} ; tenues par 1 seul tenon (pièce de plus d'un tenon) : ${one}`)
console.log(out.join('\n')); console.log([...late].join('\n')); console.log(multi.length ? multi.join('\n') : 'Un seul bloc après chaque étape.')
