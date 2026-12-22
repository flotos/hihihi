// Visionneuse 3D autonome : un seul fichier HTML (three.js + modèle + pièces
// embarqués) avec curseur d'étapes de montage. Sert aussi de source aux rendus PNG.
import fs from 'node:fs'
import path from 'node:path'
import { CACHE_DIR, LDRAW_DIR, ROOT } from '../paths.ts'
import { ldrawAvailable, packModel } from '../ldraw/library.ts'
import { buildSteps, toLDraw } from '../ldraw/export.ts'
import { bom } from '../bom.ts'
import { buildStages } from '../steps.ts'
import type { Model, Placement } from '../model.ts'

async function clientBundle(): Promise<string> {
  const entry = path.join(ROOT, 'src/render/viewer-client.js')
  const version = JSON.parse(fs.readFileSync(path.join(ROOT, 'node_modules/three/package.json'), 'utf8')).version
  const stamp = `${version}-${Math.round(fs.statSync(entry).mtimeMs)}`
  const out = path.join(CACHE_DIR, `viewer.bundle.${stamp}.js`)
  if (!fs.existsSync(out)) {
    const esbuild = await import('esbuild')
    fs.mkdirSync(CACHE_DIR, { recursive: true })
    await esbuild.build({
      entryPoints: [entry], bundle: true, format: 'iife', minify: true, outfile: out,
      legalComments: 'none', logLevel: 'silent',
    })
  }
  return fs.readFileSync(out, 'utf8')
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
/** Empêche une fermeture prématurée de <script> par le contenu embarqué. */
const inline = (s: string) => s.replace(/<\/(script)/gi, '<\\/$1')

/** `lots` : un autre découpage que celui de la notice (des formes entières). */
export async function viewerHtml(model: Model, lots?: Placement[][]): Promise<string> {
  if (!ldrawAvailable())
    throw new Error('Bibliothèque LDraw absente : lancez `npm run setup` (≈140 Mo) pour activer le rendu 3D.')
  const built = lots ?? buildSteps(model)
  const packed = packModel(toLDraw(model, built))
  const ldconfig = fs
    .readFileSync(path.join(LDRAW_DIR, 'LDConfig.ldr'), 'utf8')
    .split(/\r?\n/)
    .filter((l) => l.startsWith('0 !COLOUR'))
    .join('\n')
  const steps = built.map((placements) =>
    bom({ ...model, placements }).map((l) => ({ qty: l.qty, name: l.part.name, colorName: l.color.name, hex: l.color.hex })),
  )
  // Accessoire amovible : les étapes faites de pièces suspendues sous le modèle (z < 0, étape imposée).
  const accessory = built.flatMap((placements, i) => (placements.length && placements.every((p) => p.step !== undefined && p.z < 0) ? [i] : []))
  const refs = bom(model)
  const total = refs.reduce((s, l) => s + l.qty, 0)
  // Rang de chaque étape qui pose des pièces, et morceau (forme, assemblage, fin) de chaque étape.
  const at = built.flatMap((s, i) => (s.length ? [i] : []))
  let n = 0
  const stages = lots || !model.forms?.length ? undefined : buildStages(model).flatMap((s) => {
    const from = n + 1
    n += s.steps.length
    return s.steps.map(() => ({ name: s.kind === 'form' ? s.form!.name : s.kind === 'join' ? `Assemblage : ${s.form!.name}` : s.form?.name ?? 'À part', flip: s.kind === 'form' && s.form!.flip, from: s.kind === 'form' ? from : undefined, to: n }))
  })
  const meta = { name: model.name, steps, accessory, at, stages }
  const rows = refs
    .map(
      (l) =>
        `<tr><td>${l.qty}</td><td><span class="sw" style="background:${l.color.hex}"></span>${esc(l.part.name)}</td><td>${esc(l.color.name)}</td></tr>`,
    )
    .join('')
  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(model.name)}</title>
<style>
  :root { color-scheme: light; --ink: #1c2530; --muted: #5b6876; --line: #d5dbe3; --panel: #ffffffee; --accent: #c8102e; }
  * { box-sizing: border-box; }
  html, body { height: 100%; margin: 0; background: #eef1f5; font: 14px/1.45 system-ui, -apple-system, "Segoe UI", sans-serif; color: var(--ink); }
  #view { position: fixed; inset: 0 0 96px 0; width: 100%; height: calc(100% - 96px); display: block; touch-action: none; }
  body.shot #view { inset: 0; height: 100%; }
  .panel { position: fixed; background: var(--panel); border: 1px solid var(--line); border-radius: 10px; padding: 12px 14px; backdrop-filter: blur(6px); }
  #info { top: 12px; left: 12px; max-width: min(420px, calc(100vw - 136px)); } /* laisse la colonne des outils de dessin, à droite */
  #info:has(details[open]) { width: min(420px, calc(100vw - 24px)); }
  #info h1 { font-size: 17px; margin: 0 0 2px; }
  #info p { margin: 0; color: var(--muted); }
  #steps { bottom: 12px; left: 12px; right: 12px; display: grid; gap: 8px; max-height: 40vh; overflow: auto; }
  #steps .bar { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
  #steps input[type=range] { flex: 1 1 160px; accent-color: var(--accent); }
  button { font: inherit; padding: 5px 10px; border: 1px solid var(--line); border-radius: 7px; background: #fff; color: var(--ink); cursor: pointer; }
  button:hover { border-color: var(--muted); }
  #stepLabel { font-variant-numeric: tabular-nums; min-width: 96px; font-weight: 600; }
  #stepParts { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 4px 16px; color: var(--muted); }
  #stepParts em { font-style: normal; color: var(--ink); }
  .sw { display: inline-block; width: 11px; height: 11px; border-radius: 3px; border: 1px solid #0003; margin-right: 6px; vertical-align: -1px; }
  details { margin-top: 8px; }
  summary { cursor: pointer; color: var(--muted); }
  .bom { max-height: 45vh; overflow: auto; margin-top: 6px; }
  table { border-collapse: collapse; width: 100%; font-variant-numeric: tabular-nums; }
  td, th { text-align: left; padding: 3px 8px 3px 0; border-bottom: 1px solid var(--line); white-space: nowrap; }
  #error { position: fixed; top: 50%; left: 12px; right: 12px; color: #a00; white-space: pre-wrap; text-align: center; }
  [hidden] { display: none !important; }
  /* Annotations : une feuille transparente par-dessus la vue, pour dessiner des traits de retour. */
  #ink { position: fixed; inset: 0 0 96px 0; width: 100%; height: calc(100% - 96px); display: block; pointer-events: none; touch-action: none; }
  body.drawing #ink { pointer-events: auto; cursor: crosshair; }
  #draw { top: 12px; right: 12px; z-index: 2; padding: 8px; display: grid; gap: 6px; justify-items: stretch; }
  #drawTools { display: grid; gap: 6px; }
  #pen[aria-pressed=true] { background: var(--accent); border-color: var(--accent); color: #fff; }
  #inks { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px; justify-items: center; }
  #inks button { width: 28px; height: 28px; padding: 0; border-radius: 50%; border: 2px solid #fff; box-shadow: 0 0 0 1px var(--line); }
  #inks button[aria-pressed=true] { box-shadow: 0 0 0 3px var(--ink); }
  #drawInfo { font-size: 11px; color: var(--muted); text-align: center; font-variant-numeric: tabular-nums; white-space: pre-line; }
  #shotBox { position: fixed; inset: 0; z-index: 10; background: #000c; display: grid; place-items: center; align-content: center; gap: 10px; padding: 16px; color: #fff; text-align: center; }
  #shotBox img { max-width: 100%; max-height: 70vh; border-radius: 8px; background: #fff; }
  #shotBox .bar { display: flex; gap: 8px; justify-content: center; }
  #shotBox a { font: inherit; padding: 5px 10px; border-radius: 7px; background: #fff; color: var(--ink); text-decoration: none; }
  body.shot .panel, body.shot #ink { display: none !important; }
  body.shot { background: #fff; }
</style>
</head>
<body>
<canvas id="view"></canvas>
<canvas id="ink"></canvas>
<div id="draw" class="panel">
  <button id="pen" aria-pressed="false" title="Dessiner des traits sur la vue (la vue ne tourne plus pendant ce temps)">Dessiner</button>
  <div id="drawTools" hidden>
    <div id="inks" role="group" aria-label="Couleur du trait"></div>
    <button id="undo" title="Retirer le dernier trait">Annuler</button>
    <button id="wipe" title="Retirer tous les traits">Effacer</button>
    <button id="save" title="Faire une image de la vue avec les traits">Image</button>
    <div id="drawInfo"></div>
  </div>
</div>
<div id="shotBox" hidden>
  <img alt="La vue annotée">
  <p>Appui long (ou clic droit) sur l'image pour l'enregistrer ou la copier, puis joignez-la à votre message.</p>
  <div class="bar"><a id="shotLink" download>Télécharger</a><button id="shotClose">Fermer</button></div>
</div>
<div id="info" class="panel">
  <h1>${esc(model.name)}</h1>
  <p>${total} pièces · ${refs.length} références · ${steps.length} étapes</p>
  <details><summary>Liste des pièces</summary><div class="bom"><table>
    <tr><th>Qté</th><th>Pièce</th><th>Couleur</th></tr>${rows}
  </table></div></details>
</div>
<div id="steps" class="panel">
  <div class="bar">
    <button id="prev" aria-label="Étape précédente">◀</button>
    <span id="stepLabel"></span>
    <button id="next" aria-label="Étape suivante">▶</button>
    <input id="step" type="range" min="1" max="1" value="1" aria-label="Étape de montage">
    <button data-view="iso">Face</button><button data-view="back">Dos</button><button data-view="top">Dessus</button>
    <button id="acc" hidden title="Voir l'accessoire amovible attaché, détaché ou seul">Accessoire : attaché</button>
  </div>
  <ul id="stepParts"></ul>
</div>
<div id="error"></div>
<script type="application/json" id="meta">${inline(JSON.stringify(meta))}</script>
<script type="text/plain" id="ldconfig">${inline(ldconfig)}</script>
<script type="text/plain" id="model">${inline(packed)}</script>
<script>${inline(await clientBundle())}</script>
</body>
</html>
`
}
