#!/usr/bin/env node
// Serveur MCP (stdio) : expose la même chaîne que le CLI à un client MCP
// (Claude Code, Claude Desktop…). Rien ne doit être écrit sur stdout hors protocole.
import fs from 'node:fs'
import path from 'node:path'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { z } from 'zod'
import { PARTS, availableColors, findPart, AVAILABILITY_DATE } from './catalog.ts'
import { COLORS } from './colors.ts'
import { BuildError } from './builder.ts'
import { fromUnknown, loadModel, slugify } from './load.ts'
import { buildModel, formatReport } from './pipeline.ts'
import { layerView, validate } from './validate.ts'
import { ROOT } from './paths.ts'
import type { Model } from './model.ts'

const server = new McpServer({ name: 'brickforge', version: '0.1.0' })

const modelInput = {
  model: z
    .object({ name: z.string(), description: z.string().optional(), ops: z.array(z.record(z.unknown())) })
    .optional()
    .describe('Modèle déclaratif { name, ops: [...] } — voir l\'outil lego_guide pour le format des opérations.'),
  file: z.string().optional().describe('Ou chemin d\'un fichier modèle (.json, .ts, .mjs).'),
}

async function resolveModel(args: { model?: unknown; file?: string }): Promise<Model> {
  if (args.model) return fromUnknown(args.model)
  if (args.file) return loadModel(args.file)
  throw new BuildError('Fournir `model` ou `file`.')
}

type Content = { type: 'text'; text: string } | { type: 'image'; data: string; mimeType: string }
const text = (t: string): Content => ({ type: 'text', text: t })
const guarded = async (fn: () => Promise<Content[]>) => {
  try {
    return { content: await fn() }
  } catch (e) {
    if (e instanceof BuildError) return { content: [text(`ERREUR ${e.message}`)], isError: true }
    throw e
  }
}

server.registerTool(
  'lego_guide',
  {
    title: 'Guide de modélisation',
    description: 'À lire avant de créer un modèle : repère (tenons/plates), opérations place / fill / roof, bonnes pratiques.',
    inputSchema: {},
  },
  async () => ({ content: [text(fs.readFileSync(path.join(ROOT, 'docs/guide-modelisation.md'), 'utf8'))] }),
)

server.registerTool(
  'lego_parts',
  {
    title: 'Catalogue de pièces',
    description:
      'Sans argument ou avec un filtre : liste les pièces utilisables. Avec un id exact (ex. brick_2x4) : détail et couleurs réellement produites.',
    inputSchema: { query: z.string().optional() },
  },
  async ({ query }) => {
    const exact = query ? findPart(query) : undefined
    if (exact) {
      const colors = availableColors(exact.id)
      const rows = COLORS.map((c) => ({ c, a: colors[String(c.rebrickable)] }))
        .filter((r) => r.a && r.a.sets > 0)
        .sort((x, y) => y.a.to - x.a.to || y.a.sets - x.a.sets)
        .map(({ c, a }) => `${c.id} (${a.sets} sets, ${a.from}–${a.to})`)
      return {
        content: [
          text(
            `${exact.id} — ${exact.name} — ${exact.w}×${exact.d} tenons, ${exact.h} plate(s)\n` +
              `Tenons du dessus : ${exact.studs === 'all' ? 'tous' : JSON.stringify(exact.studs)}\n` +
              `Couleurs produites (${AVAILABILITY_DATE}) : ${rows.join(', ')}`,
          ),
        ],
      }
    }
    const f = query?.toLowerCase()
    const list = PARTS.filter((p) => !f || p.id.includes(f) || p.family === f || p.name.toLowerCase().includes(f))
    return {
      content: [
        text(
          list.map((p) => `${p.id} ${p.w}×${p.d}×${p.h} ${p.family} — ${p.name}`).join('\n') +
            `\n\n${list.length} pièce(s) ; dimensions = tenons x × tenons y × plates.`,
        ),
      ],
    }
  },
)

server.registerTool(
  'lego_colors',
  { title: 'Couleurs', description: 'Liste les couleurs utilisables (id à employer dans les modèles).', inputSchema: {} },
  async () => ({ content: [text(COLORS.map((c) => `${c.id} — ${c.name}`).join('\n'))] }),
)

server.registerTool(
  'lego_check',
  {
    title: 'Valider un modèle',
    description:
      'Construit le modèle en mémoire et le valide : collisions, pièces flottantes, liaisons fragiles, couleurs inexistantes. Renvoie le rapport et, sur demande, la vue texte niveau par niveau.',
    inputSchema: { ...modelInput, layers: z.boolean().optional() },
  },
  async (args) =>
    guarded(async () => {
      const model = await resolveModel(args)
      const report = validate(model)
      return [text(formatReport(report) + (args.layers ? '\n\n' + layerView(model) : ''))]
    }),
)

server.registerTool(
  'lego_build',
  {
    title: 'Construire et exporter un set',
    description:
      'Valide puis exporte dans un dossier : model.ldr, liste de pièces, fichiers d\'achat (BrickLink XML, Pick a Brick CSV, Rebrickable CSV), ACHETER.md, viewer.html et rendus PNG. L\'export est bloqué si la validation échoue.',
    inputSchema: {
      ...modelInput,
      out: z.string().optional().describe('Dossier de sortie (défaut : lego/out/<nom>).'),
      render: z.boolean().optional().describe('Générer la vue 3D et les PNG (défaut : oui).'),
    },
  },
  async (args) =>
    guarded(async () => {
      const model = await resolveModel(args)
      const outDir = args.out ?? path.join(ROOT, 'out', slugify(model.name))
      const result = await buildModel(model, { outDir, render: args.render })
      const lines = [formatReport(result.report), ...result.notes.map((n) => `NOTE ${n}`)]
      if (result.outDir) lines.push('', `Fichiers dans ${result.outDir} :`, ...result.files.map((f) => `  ${path.basename(f)}`))
      const content: Content[] = [text(lines.join('\n'))]
      const main = result.images.find((f) => path.basename(f) === 'render.png')
      if (main) content.push({ type: 'image', data: fs.readFileSync(main).toString('base64'), mimeType: 'image/png' })
      return content
    }),
)

server.registerTool(
  'lego_notice',
  {
    title: 'Notice de montage en PDF',
    description:
      'Valide le modèle puis écrit notice.pdf : une image par étape (pièces neuves entourées), l\'encadré des pièces à prendre, le résultat et l\'inventaire à la fin. Avec secret, rien ne montre ni ne nomme le modèle fini avant la dernière page. Demande la bibliothèque LDraw, Playwright et Chromium.',
    inputSchema: {
      ...modelInput,
      out: z.string().optional().describe('Dossier de sortie (défaut : lego/out/<nom>).'),
      secret: z.boolean().optional().describe('Ne pas dévoiler le résultat avant la fin (cadeau, surprise).'),
    },
  },
  async (args) =>
    guarded(async () => {
      const model = await resolveModel(args)
      const report = validate(model)
      if (!report.ok) return [text(formatReport(report) + '\n\nModèle invalide : pas de notice.')]
      const { buildNotice } = await import('./render/notice.ts')
      const { file, hiddenSteps } = await buildNotice(model, args.out ?? path.join(ROOT, 'out', slugify(model.name)), { secret: args.secret })
      return [text(`Notice : ${file}` + (hiddenSteps.length ? `\nÉtapes où l'image ne montre pas toutes les pièces neuves : ${hiddenSteps.join(', ')}.` : ''))]
    }),
)

await server.connect(new StdioServerTransport())
