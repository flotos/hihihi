// Chaîne complète partagée par le CLI et le serveur MCP :
// modèle -> validation -> LDraw -> nomenclature -> fichiers d'achat -> rendus.
import fs from 'node:fs'
import path from 'node:path'
import { bom, bomJson, toBomMarkdown, toBrickLinkXml, toPickABrickCsv, toRebrickableCsv, type Lot } from './bom.ts'
import { toLDraw, buildSteps } from './ldraw/export.ts'
import { ldrawAvailable } from './ldraw/library.ts'
import { validate, type Report } from './validate.ts'
import type { Model } from './model.ts'

export interface BuildResult {
  report: Report
  outDir?: string
  files: string[]
  images: string[]
  notes: string[]
}

export function formatReport(report: Report): string {
  const s = report.stats
  const lines = [
    `${report.ok ? 'VALIDE' : 'INVALIDE'} — ${s.parts} pièces, ${s.lots} références, ${s.steps} étapes, ` +
      `${s.size.studs[0]}×${s.size.studs[1]} tenons × ${s.size.plates} plates ` +
      `(${s.size.cm[0]} × ${s.size.cm[1]} × ${s.size.cm[2]} cm), ${s.assemblies} assemblage(s)`,
  ]
  for (const e of report.errors) lines.push(`ERREUR [${e.code}] ${e.message}`)
  for (const w of report.warnings) lines.push(`ATTENTION [${w.code}] ${w.message}`)
  return lines.join('\n')
}

function buyGuide(model: Model, lots: Lot[], pab: { files: string[]; missing: Lot[] }): string {
  const total = lots.reduce((s, l) => s + l.qty, 0)
  const pabLots = lots.length - pab.missing.length
  return `# Acheter les pièces — ${model.name}

${total} pièces, ${lots.length} références. Trois fichiers prêts à importer ; le paiement reste à faire à la main sur le site choisi.

## Option A — BrickLink (neuf ou occasion, le plus complet)

1. Ouvrir <https://www.bricklink.com/v2/wanted/upload.page>, onglet « Upload BrickLink XML format ».
2. Coller le contenu de \`bricklink-wanted-list.xml\`, vérifier, créer la liste.
3. Sur la liste : « Buy All » → « Auto-select », en cochant l'exclusion des boutiques qui ne livrent pas en France et en limitant aux vendeurs de l'Union européenne (un colis hors UE paie TVA, droits forfaitaires et frais de dossier).
4. Valider un panier par boutique (souvent 2 à 5 boutiques pour un petit modèle).

## Option B — BrickOwl

Importer le même fichier \`bricklink-wanted-list.xml\` sur <https://www.brickowl.com/wishlist/import>, puis « Buy » sur la liste de souhaits.

## Option C — LEGO Pick a Brick (neuf, un seul colis, expédié depuis l'UE)

1. Ouvrir <https://www.lego.com/fr-fr/pick-and-build/pick-a-brick>, « Envoyer la liste ».
2. Envoyer \`${pab.files.length > 1 ? 'pick-a-brick-1.csv (puis les suivants : 200 références max. par fichier)' : 'pick-a-brick.csv'}\`.
3. Vérifier le panier : LEGO signale les éléments indisponibles (à compléter via l'option A).

${pabLots} référence(s) sur ${lots.length} ont un numéro d'élément LEGO connu.${
    pab.missing.length
      ? ` Sans élément connu (à prendre sur BrickLink) : ${pab.missing.map((l) => `${l.qty} × ${l.part.name} ${l.color.name}`).join(' ; ')}.`
      : ''
  }
Frais relevés en décembre 2026 sur lego.com/fr-fr : 6 € de frais de service sous 12 € d'achat, livraison 5,95 € sous 55 €, gratuite au-delà.

## Option D — Rebrickable (comparer les boutiques)

Importer \`rebrickable.csv\` (ou \`model.ldr\`) dans une « Part List » sur <https://rebrickable.com/>, puis « Buy Parts » pour comparer BrickLink, BrickOwl et Pick a Brick.

## Autres fichiers

- \`model.ldr\` : le modèle (LDraw), à ouvrir dans BrickLink Studio, LeoCAD ou LPub3D pour le retoucher ou éditer une notice.
- \`viewer.html\` : vue 3D et étapes de montage, à ouvrir dans un navigateur.
- \`bom.md\` / \`bom.json\` : liste des pièces avec tous les identifiants.
`
}

export interface BuildOptions {
  outDir: string
  /** Exporte même si la validation échoue (fichiers marqués comme brouillon). */
  force?: boolean
  render?: boolean
  stepImages?: boolean
}

export async function buildModel(model: Model, opts: BuildOptions): Promise<BuildResult> {
  const report = validate(model)
  const result: BuildResult = { report, files: [], images: [], notes: [] }
  if (!report.ok && !opts.force) {
    result.notes.push('Export bloqué tant que la validation échoue (corrigez le modèle, ou --force pour un brouillon).')
    return result
  }
  const out = path.resolve(opts.outDir)
  fs.mkdirSync(out, { recursive: true })
  result.outDir = out
  const write = (name: string, content: string) => {
    const file = path.join(out, name)
    fs.writeFileSync(file, content)
    result.files.push(file)
    return file
  }
  const lots = bom(model)
  write('model.ldr', toLDraw(model))
  write('model.json', JSON.stringify(model, null, 1) + '\n')
  write('bom.md', `# Pièces — ${model.name}\n\n${toBomMarkdown(lots)}`)
  write('bom.json', JSON.stringify(bomJson(lots), null, 1) + '\n')
  write('bricklink-wanted-list.xml', toBrickLinkXml(lots))
  write('rebrickable.csv', toRebrickableCsv(lots))
  const pab = toPickABrickCsv(lots)
  pab.files.forEach((csv, i) => write(pab.files.length > 1 ? `pick-a-brick-${i + 1}.csv` : 'pick-a-brick.csv', csv))
  write('ACHETER.md', buyGuide(model, lots, pab))

  if (opts.render !== false) {
    if (!ldrawAvailable()) {
      result.notes.push('Rendu 3D ignoré : bibliothèque LDraw absente (`npm run setup`).')
    } else {
      const { viewerHtml } = await import('./render/viewer.ts')
      const viewer = write('viewer.html', await viewerHtml(model))
      try {
        const { renderPng } = await import('./render/png.ts')
        const images = await renderPng(viewer, out, { steps: opts.stepImages ? buildSteps(model).length : 0 })
        result.images.push(...images)
        result.files.push(...images)
      } catch (e) {
        result.notes.push(`Rendus PNG ignorés : ${(e as Error).message}`)
      }
    }
  }
  return result
}
