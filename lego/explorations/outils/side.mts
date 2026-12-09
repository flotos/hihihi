// side.mts <model.json> y0 y1 z0 z1 : carte vue de la droite (x de la cellule la plus à droite), une ligne par plate ; colonnes : y de y0 (spectateur) à y1 (mur)
import { readFileSync } from 'node:fs'
import { findPart, footprint } from '/home/user/hihihi/lego/src/catalog.ts'
const [f, y0, y1, z0, z1] = process.argv.slice(2)
const m = JSON.parse(readFileSync(f!, 'utf8'))
const occ = new Map<string, string>()
for (const p of m.placements) {
  const part = findPart(p.part)!; const fp = footprint(part, p.rot)
  for (let dx = 0; dx < fp.w; dx++) for (let dy = 0; dy < fp.d; dy++) for (let dz = 0; dz < (part as any).h; dz++) occ.set(`${p.x + dx},${p.y + dy},${p.z + dz}`, p.color)
}
const C: Record<string, string> = { dark_orange: 'o', dark_brown: 'B', black: 'K', medium_nougat: 'n', tan: 't', nougat: 'g', light_gray: 'L', reddish_brown: 'r' }
for (let z = +z1!; z >= +z0!; z--) {
  let a = '', bcol = ''
  for (let y = +y0!; y <= +y1!; y++) {
    let x = 34; while (x >= 15 && !occ.has(`${x},${y},${z}`)) x--
    a += x < 15 ? '  .' : (' ' + String(x).padStart(2))
    bcol += x < 15 ? '.' : (C[occ.get(`${x},${y},${z}`)!] ?? '?')
  }
  console.log(String(z).padStart(3), a, '  ', bcol)
}
