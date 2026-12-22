// node etapes.mts sortie.json : les étapes de la notice du croissant, morceau par morceau, pour repare.py
import fs from 'node:fs'
import { loadModel } from '../../src/load.ts'
import { buildStages } from '../../src/steps.ts'
const m = await loadModel(new URL('../../models/eurasier-lune.model.ts', import.meta.url).pathname)
fs.writeFileSync(process.argv[2], JSON.stringify(buildStages(m).map((s) => ({ kind: s.kind, form: s.form?.id ?? 0, flip: !!s.form?.flip, steps: s.source.map((l) => l.map((p) => `${p.x},${p.y},${p.z}`)) }))))
