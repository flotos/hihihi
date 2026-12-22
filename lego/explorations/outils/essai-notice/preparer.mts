// Essai de lisibilité d'une notice : prépare les coulisses (livret, images d'étape, solution) puis des postes
// de montage. Un poste ne contient que la commande `atelier` ; la solution reste dans les coulisses.
//
//   node preparer.mts coulisses <modèle> <dossier coulisses>
//   node preparer.mts poste <dossier coulisses> <dossier du poste> <première étape> <dernière étape>
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadModel } from '../../../src/load.ts'
import { buildStages } from '../../../src/steps.ts'
import { buildNotice, type NoticeFrame } from '../../../src/render/notice.ts'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const [cmd, ...args] = process.argv.slice(2)

if (cmd === 'coulisses') {
  const [modelFile, dir] = args
  const model = await loadModel(path.resolve(modelFile))
  let frames: NoticeFrame[] = []
  // Une image par bloc du livret : exactement ce que voit le lecteur (numéro, vignette, encadré, notes, image).
  await buildNotice(model, dir, { secret: true, onFrames: (f) => (frames = f), frameDir: path.join(dir, 'images') })
  fs.writeFileSync(path.join(dir, 'solution.json'), JSON.stringify({ model: { ...model, name: 'essai' }, frames, stages: model.forms?.length ? buildStages(model).map((s) => ({ kind: s.kind, before: s.before ?? [], source: s.source.flat() })) : undefined }))
  fs.mkdirSync(path.join(dir, 'postes'), { recursive: true })
  console.log(`${frames.length} images d'étape (${new Set(frames.map((f) => f.n)).size} étapes) dans ${dir}`)
} else if (cmd === 'poste') {
  const [dir, poste, from, to] = args
  const only = from.includes(',') ? from.split(',') : undefined // étapes ou images choisies : « 9,12b,24 »
  const name = path.basename(poste)
  fs.mkdirSync(path.join(poste, 'travail'), { recursive: true })
  fs.writeFileSync(path.join(path.resolve(dir), 'postes', `${name}.json`), JSON.stringify({ ...(only ? { only } : { from: Number(from), to: Number(to) }), done: 0, tries: 0, travail: path.resolve(poste, 'travail') }))
  const sh = `#!/bin/bash\nexec node "${path.join(HERE, 'atelier.mts')}" "${path.resolve(dir)}" "${name}" "$@"\n`
  fs.writeFileSync(path.join(poste, 'atelier'), sh, { mode: 0o755 })
  console.log(only ? `poste ${name} : ${from}` : `poste ${name} : étapes ${from} à ${to}`)
} else {
  console.error('usage : preparer.mts coulisses <modèle> <dossier> | poste <coulisses> <poste> <de> <à> (ou une liste : 9,12b,24)')
  process.exit(1)
}
