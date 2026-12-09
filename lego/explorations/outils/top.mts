// top.mts <model.json> x0 x1 y0 y1 : carte vue de dessus (z max par x,y), y de face en bas
import { readFileSync } from 'node:fs'
import { findPart, footprint } from '/home/user/hihihi/lego/src/catalog.ts'
const [f, ...r] = process.argv.slice(2); const [x0, x1, y0, y1, zmax = 999] = r.map(Number)
const m = JSON.parse(readFileSync(f!, 'utf8')); const top = new Map<string, [number, string]>()
for (const p of m.placements) { const part = findPart(p.part)!; const fp = footprint(part, p.rot)
  for (let dx = 0; dx < fp.w; dx++) for (let dy = 0; dy < fp.d; dy++) { const k = `${p.x + dx},${p.y + dy}`; const z = p.z + (part as any).h - 1
    if (z <= zmax! && (!top.has(k) || top.get(k)![0] < z)) top.set(k, [z, p.part.startsWith('slope') || p.part.startsWith('curved') ? '/' : p.part.startsWith('tile') ? '_' : 'o']) } }
for (let y = y1!; y >= y0!; y--) { let s = String(y).padStart(3) + ' '
  for (let x = x0!; x <= x1!; x++) { const t = top.get(`${x},${y}`); s += t ? String(t[0]).padStart(3) + t[1] : '   .' } console.log(s) }
console.log('    ' + Array.from({ length: x1! - x0! + 1 }, (_, i) => String(x0! + i).padStart(3) + ' ').join(''))
