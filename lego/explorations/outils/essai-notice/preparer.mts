// Essai de lisibilité d'une notice : prépare les coulisses (livret, images d'étape, solution) puis des postes
// de montage. Un poste ne contient que la commande `atelier` ; la solution reste dans les coulisses.
//
//   node preparer.mts coulisses <modèle> <dossier coulisses>
//   node preparer.mts poste <dossier coulisses> <dossier du poste> <première étape> <dernière étape>
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { loadModel } from '../../../src/load.ts'
import { buildNotice, type NoticeFrame } from '../../../src/render/notice.ts'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const [cmd, ...args] = process.argv.slice(2)

if (cmd === 'coulisses') {
  const [modelFile, dir] = args
  const model = await loadModel(path.resolve(modelFile))
  fs.mkdirSync(path.join(dir, 'images'), { recursive: true })
  let frames: NoticeFrame[] = []
  await buildNotice(model, dir, { secret: true, onFrames: (f) => (frames = f) })
  // Une image par demi-page du livret : exactement ce que voit le lecteur (encadré des pièces, notes, image).
  execFileSync('pdftoppm', ['-r', '100', '-f', '3', '-l', String(2 + Math.ceil(frames.length / 2)), '-png', path.join(dir, 'notice.pdf'), path.join(dir, 'images', 'page')], { stdio: 'ignore' })
  const pages = fs.readdirSync(path.join(dir, 'images')).filter((f) => f.startsWith('page')).sort()
  const cut = `
from PIL import Image
import sys
src, top, out = sys.argv[1], sys.argv[2] == '0', sys.argv[3]
im = Image.open(src); w, h = im.size
box = (0, 0, w, round(h * 0.478)) if top else (0, round(h * 0.478), w, round(h * 0.925))
im.crop(box).save(out)
`
  frames.forEach((f, i) => {
    const out = path.join(dir, 'images', `${String(i + 1).padStart(3, '0')}.png`)
    execFileSync('python3', ['-c', cut, path.join(dir, 'images', pages[Math.floor(i / 2)]), String(i % 2), out])
  })
  for (const p of pages) fs.rmSync(path.join(dir, 'images', p))
  fs.writeFileSync(path.join(dir, 'solution.json'), JSON.stringify({ model: { ...model, name: 'essai' }, frames }))
  fs.mkdirSync(path.join(dir, 'postes'), { recursive: true })
  console.log(`${frames.length} images d'étape (${new Set(frames.map((f) => f.n)).size} étapes) dans ${dir}`)
} else if (cmd === 'poste') {
  const [dir, poste, from, to] = args
  const name = path.basename(poste)
  fs.mkdirSync(path.join(poste, 'travail'), { recursive: true })
  fs.writeFileSync(path.join(path.resolve(dir), 'postes', `${name}.json`), JSON.stringify({ from: Number(from), to: Number(to), done: 0, tries: 0, travail: path.resolve(poste, 'travail') }))
  const sh = `#!/bin/bash\nexec node "${path.join(HERE, 'atelier.mts')}" "${path.resolve(dir)}" "${name}" "$@"\n`
  fs.writeFileSync(path.join(poste, 'atelier'), sh, { mode: 0o755 })
  console.log(`poste ${name} : étapes ${from} à ${to}`)
} else {
  console.error('usage : preparer.mts coulisses <modèle> <dossier> | poste <coulisses> <poste> <de> <à>')
  process.exit(1)
}
