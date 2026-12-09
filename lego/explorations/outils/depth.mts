// depth.mts <model.json> x0 x1 z0 z1 : carte de profondeur vue de face (y de la première cellule occupée), une ligne par plate
import { readFileSync } from 'node:fs'
import { findPart, footprint } from '/home/user/hihihi/lego/src/catalog.ts'
const [f, x0, x1, z0, z1] = process.argv.slice(2)
const m = JSON.parse(readFileSync(f!, 'utf8'))
const occ = new Map<string, string>()
for (const p of m.placements) {
  const part = findPart(p.part)!; const fp = footprint(part, p.rot)
  const h = (part as any).height ?? (part as any).h ?? 1
  for (let dx = 0; dx < fp.w; dx++) for (let dy = 0; dy < fp.d; dy++) for (let dz = 0; dz < h; dz++) occ.set(`${p.x + dx},${p.y + dy},${p.z + dz}`, p.color)
}
const C: Record<string, string> = { dark_orange: 'o', dark_brown: 'B', black: 'K', medium_nougat: 'n', tan: 't', nougat: 'g', light_gray: 'L', reddish_brown: 'r' }
const front = (x: number, z: number) => { let y = -12; while (y <= 1 && !occ.has(`${x},${y},${z}`)) y++; return y > 1 ? null : -y }
const pits: string[] = []
for (let z = +z1!; z >= +z0!; z--) for (let x = +x0!; x <= +x1!; x++) {
  const d = front(x, z); if (d === null) continue
  const [l, r, u, dn] = [front(x - 1, z), front(x + 1, z), front(x, z + 1), front(x, z - 1)]
  if ((l !== null && r !== null && d < Math.min(l, r)) || (u !== null && dn !== null && d < Math.min(u, dn))) pits.push(`x=${x} z=${z} (profondeur ${d}, voisins g/d ${l}/${r}, haut/bas ${u}/${dn})`)
}
for (let z = +z1!; z >= +z0!; z--) {
  let a = '', bcol = ''
  for (let x = +x0!; x <= +x1!; x++) {
    let y = -12; while (y <= 1 && !occ.has(`${x},${y},${z}`)) y++
    a += y > 1 ? ' .' : (' ' + (-y).toString(16))
    bcol += y > 1 ? '.' : (C[occ.get(`${x},${y},${z}`)!] ?? '?')
  }
  console.log(String(z).padStart(3), a, '  ', bcol)
}

console.log(pits.length ? `CREUX (${pits.length}) : cellules en retrait de leurs deux voisines :\n  ` + pits.join('\n  ') : 'Aucun creux.')
