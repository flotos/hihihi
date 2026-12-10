#!/usr/bin/env node
// brick — créer des sets LEGO par code.
import fs from 'node:fs'
import path from 'node:path'
import { parseArgs } from 'node:util'
import { PARTS, availableColors, findPart, AVAILABILITY_DATE } from './catalog.ts'
import { COLORS } from './colors.ts'
import { BuildError } from './builder.ts'
import { loadModel, slugify } from './load.ts'
import { buildModel, formatReport } from './pipeline.ts'
import { layerView, validate } from './validate.ts'
import { buildSteps, formatStepReport, formatSteps, stepReport } from './steps.ts'
import { CACHE_DIR, LDRAW_DIR, ROOT } from './paths.ts'
import { ldrawAvailable } from './ldraw/library.ts'

const HELP = `brick — créer des sets LEGO par code

  brick parts [filtre]        Pièces du catalogue ; avec un id précis : couleurs réellement produites
  brick colors                Couleurs disponibles
  brick check <modèle>        Valide le modèle (collisions, pièces flottantes, couleurs inexistantes…)
        --layers              … et affiche la vue texte niveau par niveau
  brick steps <modèle>        Bilan des étapes de montage (taille des étapes, pièces libres ou tenues par un seul tenon)
        --list                … et les pièces de chaque étape, une ligne par étape
  brick build <modèle>        Valide puis exporte : LDraw, liste de pièces, fichiers d'achat, vue 3D, rendus
        -o, --out <dossier>   Dossier de sortie (défaut : out/<nom>)
        --no-render           Sans vue 3D ni PNG
        --steps               Une image par étape de montage
        --force               Exporte un brouillon même si la validation échoue
  brick notice <modèle>       Notice de montage en PDF : une image par étape, pièces neuves entourées, inventaire
        -o, --out <dossier>   Dossier de sortie (défaut : out/<nom>)
        --secret              Ne montre ni ne nomme le résultat avant la dernière page (cadeau, surprise)
  brick setup                 Télécharge la bibliothèque de pièces LDraw (≈140 Mo, pour le rendu 3D)
  brick guide                 Guide de modélisation (format, repère, opérations)

Un modèle est un fichier .json ({ name, ops }) ou un module .ts/.mjs qui exporte un Builder.`

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    out: { type: 'string', short: 'o' },
    layers: { type: 'boolean' },
    list: { type: 'boolean' },
    'no-render': { type: 'boolean' },
    steps: { type: 'boolean' },
    secret: { type: 'boolean' },
    force: { type: 'boolean' },
    json: { type: 'boolean' },
    help: { type: 'boolean', short: 'h' },
  },
})
const [command, arg] = positionals

async function main(): Promise<number> {
  if (!command || values.help) {
    console.log(HELP)
    return 0
  }
  switch (command) {
    case 'parts': {
      const exact = arg ? findPart(arg) : undefined
      if (exact) {
        const colors = availableColors(exact.id)
        console.log(`${exact.id} — ${exact.name} — ${exact.w}×${exact.d} tenons, ${exact.h} plate(s) de haut`)
        console.log(`LDraw ${exact.ldraw} · BrickLink ${exact.bricklink} · Rebrickable ${exact.rebrickable} · LEGO ${exact.design}`)
        if (exact.studs !== 'all')
          console.log(`Tenons sur le dessus (cellules [i,j] à rot 0) : ${exact.studs.length ? JSON.stringify(exact.studs) : 'aucun'}`)
        console.log(`\nCouleurs produites (Rebrickable, ${AVAILABILITY_DATE}) :`)
        const rows = COLORS.map((c) => ({ c, a: colors[String(c.rebrickable)] }))
          .filter((r) => r.a && (r.a.sets > 0 || r.a.elements.length))
          .sort((x, y) => y.a.to - x.a.to || y.a.sets - x.a.sets)
        for (const { c, a } of rows)
          console.log(`  ${c.id.padEnd(20)} ${String(a.sets).padStart(5)} sets  ${a.sets ? `${a.from}–${a.to}` : '    —    '}  élément ${a.elements[0] ?? '—'}`)
        return 0
      }
      const filter = arg?.toLowerCase()
      const list = PARTS.filter((p) => !filter || p.id.includes(filter) || p.family === filter || p.name.toLowerCase().includes(filter))
      if (!list.length) {
        console.error(`Aucune pièce pour « ${arg} ».`)
        return 1
      }
      for (const p of list)
        console.log(`${p.id.padEnd(22)} ${`${p.w}×${p.d}×${p.h}`.padEnd(8)} ${p.family.padEnd(6)} LDraw ${p.ldraw.padEnd(6)} ${p.name}`)
      console.log(`\n${list.length} pièce(s). Dimensions : tenons x × tenons y × plates. \`brick parts <id>\` pour les couleurs.`)
      return 0
    }
    case 'colors': {
      for (const c of COLORS)
        console.log(`${c.id.padEnd(20)} ${c.name.padEnd(22)} LDraw ${String(c.ldraw).padEnd(4)} BrickLink ${String(c.bricklink).padEnd(4)} LEGO ${c.lego}`)
      return 0
    }
    case 'guide': {
      console.log(fs.readFileSync(path.join(ROOT, 'docs/guide-modelisation.md'), 'utf8'))
      return 0
    }
    case 'check': {
      if (!arg) throw new BuildError('Usage : brick check <modèle>')
      const model = await loadModel(arg)
      const report = validate(model)
      if (values.json) console.log(JSON.stringify(report, null, 1))
      else {
        console.log(formatReport(report))
        if (values.layers) console.log('\n' + layerView(model))
      }
      return report.ok ? 0 : 1
    }
    case 'steps': {
      if (!arg) throw new BuildError('Usage : brick steps <modèle>')
      const model = await loadModel(arg)
      const report = stepReport(model)
      if (values.json) console.log(JSON.stringify(report, null, 1))
      else {
        console.log(formatStepReport(report))
        if (values.list) console.log('\n' + formatSteps(buildSteps(model)))
      }
      return report.forced ? 1 : 0
    }
    case 'build': {
      if (!arg) throw new BuildError('Usage : brick build <modèle>')
      const model = await loadModel(arg)
      const outDir = values.out ?? path.join(ROOT, 'out', slugify(model.name))
      const result = await buildModel(model, {
        outDir, force: values.force, render: !values['no-render'], stepImages: values.steps,
      })
      console.log(formatReport(result.report))
      for (const note of result.notes) console.log(`NOTE ${note}`)
      if (result.outDir) {
        console.log(`\nFichiers dans ${path.relative(process.cwd(), result.outDir) || '.'} :`)
        for (const f of result.files) console.log(`  ${path.basename(f)}`)
      }
      return result.report.ok ? 0 : 1
    }
    case 'notice': {
      if (!arg) throw new BuildError('Usage : brick notice <modèle> [--secret]')
      const model = await loadModel(arg)
      const report = validate(model)
      if (!report.ok) {
        console.log(formatReport(report))
        throw new BuildError('Modèle invalide : pas de notice. Corrigez les erreurs ci-dessus.')
      }
      const steps = stepReport(model)
      console.log(formatStepReport(steps))
      const outDir = values.out ?? path.join(ROOT, 'out', slugify(model.name))
      const { buildNotice } = await import('./render/notice.ts')
      const { file, hiddenSteps, cramped, adrift } = await buildNotice(model, outDir, {
        secret: values.secret,
        progress: (n, total) => { if (n % 10 === 0 || n === total) console.log(`  étape ${n} / ${total}`) },
      })
      if (hiddenSteps.length) console.log(`ATTENTION ${hiddenSteps.length} étape(s) où l'image ne montre pas toutes les pièces neuves : ${hiddenSteps.join(', ')}.`)
      if (adrift.length) console.log(`ATTENTION ${adrift.length} image(s) qui laissent des pièces libres sans que la suivante les relie : ${adrift.join(', ')}.`)
      if (cramped.length) console.log(`ATTENTION ${cramped.length} image(s) dont l'encadré ou les notes débordent du bloc : ${cramped.join(', ')}.`)
      console.log(`\nNotice : ${path.relative(process.cwd(), file)}`)
      return steps.forced ? 1 : 0
    }
    case 'setup': {
      if (ldrawAvailable()) {
        console.log(`Bibliothèque LDraw déjà présente : ${LDRAW_DIR}`)
        return 0
      }
      const { execFileSync } = await import('node:child_process')
      fs.mkdirSync(CACHE_DIR, { recursive: true })
      const zip = path.join(CACHE_DIR, 'complete.zip')
      console.log('Téléchargement de https://library.ldraw.org/library/updates/complete.zip (≈140 Mo)…')
      const res = await fetch('https://library.ldraw.org/library/updates/complete.zip')
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      fs.writeFileSync(zip, Buffer.from(await res.arrayBuffer()))
      console.log('Extraction…')
      if (process.platform === 'win32') execFileSync('tar', ['-xf', zip, '-C', CACHE_DIR])
      else execFileSync('unzip', ['-q', '-o', zip, '-d', CACHE_DIR])
      fs.rmSync(zip)
      console.log(ldrawAvailable() ? `OK : ${LDRAW_DIR}` : 'Extraction terminée mais dossier ldraw introuvable.')
      return ldrawAvailable() ? 0 : 1
    }
    default:
      console.error(`Commande inconnue « ${command} ».\n\n${HELP}`)
      return 1
  }
}

main().then(
  (code) => process.exit(code),
  (e) => {
    if (e instanceof BuildError) console.error(`ERREUR ${e.message}`)
    else console.error(e)
    process.exit(1)
  },
)
