// holes.mts <model.json> [x0 x1 y0 y1 z0 z1] : cellules VIDES (tenon × plate) coincées dans la matière — au moins
// 4 voisines pleines sur 6, ou pleines des deux côtés sur deux axes. Ce sont les « trous » qu'on voit en tournant autour.
import { readFileSync } from 'node:fs'
import { findPart, footprint } from '/home/user/hihihi/lego/src/catalog.ts'
const [f, ...r] = process.argv.slice(2)
const m = JSON.parse(readFileSync(f!, 'utf8'))
const occ = new Map<string, string>()
let b = [1e9, -1e9, 1e9, -1e9, 1e9, -1e9]
for (const p of m.placements) {
  const part = findPart(p.part)!; const fp = footprint(part, p.rot)
  for (let dx = 0; dx < fp.w; dx++) for (let dy = 0; dy < fp.d; dy++) for (let dz = 0; dz < (part as any).h; dz++) {
    const [x, y, z] = [p.x + dx, p.y + dy, p.z + dz]
    occ.set(`${x},${y},${z}`, `${p.part} ${p.color}`)
    b = [Math.min(b[0]!, x), Math.max(b[1]!, x), Math.min(b[2]!, y), Math.max(b[3]!, y), Math.min(b[4]!, z), Math.max(b[5]!, z)]
  }
}
const [x0, x1, y0, y1, z0, z1] = r.length === 6 ? r.map(Number) : b
const has = (x: number, y: number, z: number) => occ.has(`${x},${y},${z}`) || y > b[3]! // le mur compte comme plein
const out: string[] = []
for (let z = z0!; z <= z1!; z++) for (let y = y0!; y <= y1!; y++) for (let x = x0!; x <= x1!; x++) {
  if (has(x, y, z) || z < 0) continue
  const ax = [has(x - 1, y, z) && has(x + 1, y, z), has(x, y - 1, z) && has(x, y + 1, z), has(x, y, z - 1) && has(x, y, z + 1)]
  const n = [has(x - 1, y, z), has(x + 1, y, z), has(x, y - 1, z), has(x, y + 1, z), has(x, y, z - 1), has(x, y, z + 1)].filter(Boolean).length
  if (n >= 4 || ax.filter(Boolean).length >= 2) out.push(`x=${x} y=${y} z=${z} (${n} voisines pleines${n === 6 ? ', enfermée' : ''})`)
}
console.log(out.length ? `TROUS (${out.length}) :\n  ` + out.join('\n  ') : 'Aucun trou.')
