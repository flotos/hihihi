import { pathToFileURL } from 'node:url'
import path from 'node:path'
import { buildSteps, stepReport } from '/home/user/hihihi/lego/src/steps.ts'
const mod = await import(pathToFileURL(path.resolve(process.argv[2]!)).href)
const model = mod.default?.build ? mod.default.build() : mod.default ?? mod.model
const steps = buildSteps(model)
let prev: number[] | null = null; const big: string[] = []; let line = ''
steps.forEach((ps: any[], s: number) => { const c = [0, 1, 2].map((k) => ps.reduce((a, p) => a + [p.x, p.y, p.z / 3][k]!, 0) / ps.length)
  if (prev) { const d = Math.hypot(c[0]! - prev[0]!, c[1]! - prev[1]!, c[2]! - prev[2]!); if (d > 9) big.push(`étape ${s} → ${s + 1} : saut de ${d.toFixed(0)} tenons (x ${prev[0]!.toFixed(0)} → ${c[0]!.toFixed(0)}, rang ${prev[2]!.toFixed(0)} → ${c[2]!.toFixed(0)})`) }
  line += `${s + 1}:x${c[0]!.toFixed(0)}/r${c[2]!.toFixed(0)}  `; prev = c })
console.log(line); console.log(big.join('\n'))
const r: any = stepReport(model); console.log((r.singleStudParts ?? []).map((q: any) => `étape ${q.step} ${q.placement.part} ${q.placement.color} [${q.placement.x},${q.placement.y},${q.placement.z}]`).join('\n'))
