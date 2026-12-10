// equilibre.mts <modèle.model.ts> : le modèle tient-il debout tout seul pendant le montage ?
// Après chaque étape : centre de gravité (au volume) du bloc principal, et sa marge par rapport à l'appui sur la table.
import { pathToFileURL } from 'node:url'
import path from 'node:path'
import { findPart, footprint } from '/home/user/hihihi/lego/src/catalog.ts'
import { buildSteps } from '/home/user/hihihi/lego/src/steps.ts'
const mod = await import(pathToFileURL(path.resolve(process.argv[2]!)).href)
const model = mod.default?.build ? mod.default.build() : mod.default ?? mod.model
const steps = buildSteps(model)
let n = 0, sx = 0, sy = 0
const base: [number, number][] = [] // coins des cellules posées sur la table (z = 0)
const hull = (pts: [number, number][]) => { const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o: number[], a: number[], b: number[]) => (a[0]! - o[0]!) * (b[1]! - o[1]!) - (a[1]! - o[1]!) * (b[0]! - o[0]!)
  const lo: [number, number][] = [], up: [number, number][] = []
  for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2]!, lo[lo.length - 1]!, q) <= 0) lo.pop(); lo.push(q) }
  for (const q of p.reverse()) { while (up.length >= 2 && cr(up[up.length - 2]!, up[up.length - 1]!, q) <= 0) up.pop(); up.push(q) }
  return lo.slice(0, -1).concat(up.slice(0, -1)) }
// marge = distance signée du point au bord de l'enveloppe (positive à l'intérieur), en tenons
const margin = (h: [number, number][], x: number, y: number) => { let m = Infinity
  for (let i = 0; i < h.length; i++) { const a = h[i]!, b = h[(i + 1) % h.length]!; const dx = b[0] - a[0], dy = b[1] - a[1]; const d = (dx * (y - a[1]) - dy * (x - a[0])) / Math.hypot(dx, dy); m = Math.min(m, d) }
  return m }
let worst = Infinity, worstStep = 0, firstOut = 0
const rows: string[] = []
steps.forEach((ps: any[], s: number) => {
  if (ps.every((p) => p.z < 0)) return // l'aileron, monté à part
  for (const p of ps) { const part = findPart(p.part)!; const fp = footprint(part, p.rot); const h = (part as any).h
    for (let i = 0; i < fp.w; i++) for (let j = 0; j < fp.d; j++) { n += h; sx += (p.x + i + 0.5) * h; sy += (p.y + j + 0.5) * h
      if (p.z === 0) base.push([p.x + i, p.y + j], [p.x + i + 1, p.y + j], [p.x + i, p.y + j + 1], [p.x + i + 1, p.y + j + 1]) } }
  const h = hull(base); const cx = sx / n, cy = sy / n; const m = margin(h, cx, cy)
  if (m < worst) { worst = m; worstStep = s + 1 }
  if (m < 0 && !firstOut) firstOut = s + 1
  if ((s + 1) % 10 === 0 || s + 1 === steps.length - 1) rows.push(`étape ${String(s + 1).padStart(3)} : centre de gravité x=${cx.toFixed(1)} y=${cy.toFixed(2)}, marge ${m.toFixed(1)} tenon(s)`)
})
const h = hull(base)
console.log(`appui sur la table : x ${Math.min(...h.map((p) => p[0]))}..${Math.max(...h.map((p) => p[0]))}, y ${Math.min(...h.map((p) => p[1]))}..${Math.max(...h.map((p) => p[1]))}`)
console.log(rows.join('\n'))
console.log(firstOut ? `Le centre de gravité sort de l'appui à l'étape ${firstOut} ; pire marge ${worst.toFixed(1)} à l'étape ${worstStep}.` : `Le centre de gravité reste au-dessus de l'appui ; plus petite marge ${worst.toFixed(1)} tenon(s) à l'étape ${worstStep}.`)
