// Notice de montage en PDF : une image par étape (les pièces neuves entourées), l'encadré des pièces à
// prendre, les sous-ensembles à part, le résultat à la dernière page, puis l'inventaire.
// Avec `secret`, rien ne montre ni ne nomme le modèle fini avant la page de fin.
// Les images viennent de viewer.html ouvert dans Chromium (Playwright) ; la mise en page est du HTML imprimé.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { bom, type Lot } from '../bom.ts'
import { findPart, footprint } from '../catalog.ts'
import { buildSteps, stepReport } from '../steps.ts'
import { validate } from '../validate.ts'
import type { Model, Placement } from '../model.ts'
import { viewerHtml } from './viewer.ts'
import { launchChromium } from './png.ts'

export interface NoticeOptions {
  /** Ne montre ni ne nomme le modèle fini avant la page de fin (cadeau, surprise). */
  secret?: boolean
  /** Suivi de l'avancement (une ligne par étape rendue). */
  progress?: (done: number, total: number) => void
  /** Reçoit, dans l'ordre du livret, ce que chaque image d'étape pose et sous quelle vue (essais de lisibilité). */
  onFrames?: (frames: NoticeFrame[]) => void
}

/** Une image d'étape du livret : l'étape, sa moitié éventuelle, la vue (rang) et les pièces qu'elle pose. */
export interface NoticeFrame { n: number; part?: 'a' | 'b'; view: number; placements: Placement[] }

interface Thumb { image: string; w: number; h: number; scale: number }
interface StepLine { key: string; qty: number; label: string; colorName: string }
const FAMILY: Record<string, string> = { brick: 'brique', plate: 'plate', tile: 'tuile', slope: 'pente', round: 'ronde', technic: 'brique Technic' }
export interface NoticeStep {
  n: number
  /** Étape montrée en deux images : « a » pose les pièces que la suite va recouvrir, « b » pose le reste. */
  part?: 'a' | 'b'
  image: string
  lines: StepLine[]
  /** Vue retenue (0 devant-droite, 1 devant-gauche, 2 et 3 de dos) et si elle vient de changer. */
  view: number
  turned: boolean
  /** Une pièce de l'étape se clipse par-dessous. */
  under: boolean
  /** Pièces neuves que l'image ne montre pas (cachées par les autres). */
  hidden?: number
}
export interface NoticeData {
  name: string
  secret: boolean
  parts: number
  size: { cm: [number, number, number] }
  steps: NoticeStep[]
  /** Sous-ensemble amovible (monté à part, clipsé sous le modèle à la fin). */
  accessory?: { n: number; alone: string; attach: string; lines: StepLine[] }
  final: string
  lots: StepLine[]
  thumbs: Record<string, Thumb>
  /** Pièces du premier niveau posées sans tenon engagé. */
  loose: number
}

/** `p` est posée directement sur `q` : juste au-dessus, emprises qui se recouvrent. */
function sitsOn(p: Placement, q: Placement): boolean {
  const a = findPart(p.part), b = findPart(q.part)
  if (!a || !b || p.z !== q.z + b.h) return false
  const fa = footprint(a, p.rot), fb = footprint(b, q.rot)
  return p.x < q.x + fb.w && q.x < p.x + fa.w && p.y < q.y + fb.d && q.y < p.y + fa.d
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const lotKey = (part: string, color: string) => `${part}|${color}`
/** « brick_2x4 » → « 2×4 » : la taille, pour distinguer deux pièces voisines sur l'image. */
const sizeLabel = (id: string) => (/(\d+)x(\d+)/.exec(id) ? id.replace(/^.*?(\d+)x(\d+).*$/, '$1×$2') : '')
const lines = (lots: Lot[]): StepLine[] =>
  lots.map((l) => ({ key: lotKey(l.part.id, l.color.id), qty: l.qty, label: `${FAMILY[l.part.family] ?? ''} ${sizeLabel(l.part.id)}`.trim(), colorName: l.color.name }))

const ICON_TURN = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12a7 7 0 1 1-2.6-5.4" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M17.5 2.5v5h-5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'
const ICON_UNDER = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M12 21V11m-5 5 5-5 5 5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'
const VIEW_NAMES = ['vu de devant, par la droite', 'vu de devant, par la gauche', 'vu de dos, par la gauche', 'vu de dos, par la droite', 'vu de plus haut, par la droite', 'vu de plus haut, par la gauche']
const MM_PER_LDU = 0.17 // taille des vignettes : une brique 2×4 fait environ 15 mm

function thumb(d: NoticeData, l: StepLine, k = 1): string {
  const t = d.thumbs[l.key]
  if (!t) return ''
  const w = (t.w / t.scale) * MM_PER_LDU * k
  return `<img src="${t.image}" style="width:${w.toFixed(1)}mm" alt="">`
}

/** Le livret, en HTML prêt à imprimer en A4. Fonction pure : toutes les images sont dans `d`. */
export function noticeHtml(d: NoticeData): string {
  const total = new Set(d.steps.map((s) => s.n)).size + (d.accessory ? 1 : 0)
  const partsBox = (ls: StepLine[]) =>
    `<ul class="parts">${ls.map((l) => `<li>${thumb(d, l)}<span><b>${l.qty}×</b> <i>${l.label}</i><small>${esc(l.colorName)}</small></span></li>`).join('')}</ul>`
  const stepBlock = (s: NoticeStep) => `
  <section class="step">
    <div class="side">
      <div class="num">${s.n}${s.part ? `<small>${s.part}</small>` : ''}</div>
      ${partsBox(s.lines)}
      ${s.part === 'a' ? '<p class="note">D\'abord ces pièces, à leur place.</p>' : s.part === 'b' ? '<p class="note">Puis celles-ci par-dessus : elles tiennent le tout.</p>' : ''}
      ${s.turned || (s.view >= 2 && s.view < 4) ? `<p class="note turn">${ICON_TURN}Modèle ${VIEW_NAMES[s.view]}</p>` : ''}
      ${s.hidden ? `<p class="note">${s.hidden} pièce${s.hidden > 1 ? 's' : ''} de l'encadré ${s.hidden > 1 ? 'sont cachées' : 'est cachée'} sur l'image, derrière ce qui est déjà monté.</p>` : ''}
      ${s.under ? `<p class="note">${ICON_UNDER}Une pièce se clipse par-dessous.</p>` : ''}
    </div>
    <img class="shot" src="${s.image}" alt="Étape ${s.n}">
  </section>`
  const pages: string[] = []
  // --- couverture
  pages.push(`
<div class="page cover">
  <p class="kicker">Notice de montage</p>
  ${d.secret
    ? `<h1>Modèle surprise</h1><div class="mystery" aria-hidden="true">?</div>
       <p class="lead">Le résultat n'est montré qu'à la dernière page.<br>Ne feuilletez pas jusqu'au bout !</p>`
    : `<h1>${esc(d.name)}</h1><img class="hero" src="${d.final}" alt="">`}
  <p class="facts">${d.parts} pièces · ${total} étapes</p>
</div>`)
  // --- avant de commencer
  pages.push(`
<div class="page intro">
  <h2>Avant de commencer</h2>
  <ul>
    <li><b>Une étape, un petit lot de pièces.</b> L'encadré de gauche montre les pièces à prendre, avec leur nombre et leur taille en tenons.</li>
    <li><b>Le liseré rouge</b> entoure les pièces que l'on vient de poser. Tout le reste est déjà monté.</li>
    <li>${ICON_TURN} signale que le modèle est montré sous un autre angle qu'à l'étape précédente.</li>
    <li>Chaque pièce s'emboîte sur des pièces déjà posées : rien ne se pose « en l'air ». Appuyez franchement, en soutenant par-dessous les parties en porte-à-faux.</li>
    <li>Le montage reste <b>d'un seul bloc</b> à la fin de chaque étape. Quand une pièce vient à cheval, l'étape est montrée en deux images : <b>a</b> pose les pièces du dessous à leur place (elles ne tiennent pas encore), <b>b</b> pose la pièce qui les relie au modèle.</li>
    ${d.loose > 1 ? `<li>${d.loose - 1} étape(s) commencent un nouveau morceau posé à côté du modèle : il sera relié quelques étapes plus loin.</li>` : ''}
    <li>Le modèle se monte debout et repose sur une base étroite : calez-le contre un livre ou tenez-le d'une main en appuyant.</li>
    ${d.steps.some((s) => s.under) ? `<li>${ICON_UNDER} signale une pièce qui se clipse par-dessous, sous une pièce déjà posée.</li>` : ''}
    ${d.accessory ? '<li>La dernière étape est un <b>sous-ensemble</b> : on le monte à part, puis on le clipse sous le modèle.</li>' : ''}
    <li>L'inventaire complet des pièces est à la fin du livret${d.secret ? ', après la page du résultat' : ''}.</li>
  </ul>
</div>`)
  // --- étapes, deux par page
  for (let i = 0; i < d.steps.length; i += 2) {
    const pair = d.steps.slice(i, i + 2)
    const ns = [...new Set(pair.map((s) => s.n))]
    pages.push(`<div class="page steps">${pair.map(stepBlock).join('')}<footer>Étape${ns.length > 1 ? 's' : ''} ${ns.join(' et ')} sur ${total}</footer></div>`)
  }
  // --- sous-ensemble
  if (d.accessory) {
    const a = d.accessory
    pages.push(`
<div class="page steps">
  <section class="step">
    <div class="side"><div class="num">${a.n}</div><p class="note">Sous-ensemble : montez-le à part.</p>${partsBox(a.lines)}</div>
    <img class="shot" src="${a.alone}" alt="Le sous-ensemble">
  </section>
  <section class="step">
    <div class="side"><p class="note">${ICON_UNDER}Soulevez le modèle et clipsez le sous-ensemble par-dessous.</p></div>
    <img class="shot" src="${a.attach}" alt="Le sous-ensemble sous le modèle">
  </section>
  <footer>Étape ${a.n} sur ${total}</footer>
</div>`)
  }
  // --- fin
  pages.push(`
<div class="page cover">
  <p class="kicker">Terminé !</p>
  <h1>${esc(d.name)}</h1>
  <img class="hero" src="${d.final}" alt="${esc(d.name)}">
  <p class="facts">${d.parts} pièces · ${d.size.cm[0]} × ${d.size.cm[1]} × ${d.size.cm[2]} cm</p>
</div>`)
  // --- inventaire
  const PER_PAGE = 48
  for (let i = 0; i < d.lots.length; i += PER_PAGE) {
    pages.push(`
<div class="page inventory">
  <h2>Inventaire${i ? ' (suite)' : ''}</h2>
  <ul>${d.lots.slice(i, i + PER_PAGE).map((l) => `<li><span class="pic">${thumb(d, l, 0.8)}</span><b>${l.qty}×</b><i>${l.label}</i><small>${esc(l.colorName)}</small></li>`).join('')}</ul>
</div>`)
  }
  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<title>${d.secret ? 'Notice de montage' : `Notice de montage — ${esc(d.name)}`}</title>
<style>
  @page { size: A4; margin: 0; }
  * { box-sizing: border-box; }
  html, body { margin: 0; font: 11pt/1.4 system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; color: #1c2530; }
  .page { width: 210mm; height: 297mm; padding: 12mm; position: relative; overflow: hidden; page-break-after: always; break-after: page; }
  .page:last-child { page-break-after: auto; break-after: auto; }
  h1 { font-size: 30pt; margin: 4mm 0 8mm; text-wrap: balance; }
  h2 { font-size: 18pt; margin: 0 0 8mm; }
  .cover { display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; }
  .kicker { text-transform: uppercase; letter-spacing: 0.12em; font-size: 11pt; color: #c8102e; margin: 0; font-weight: 700; }
  .lead { font-size: 13pt; color: #5b6876; }
  .facts { font-size: 12pt; color: #5b6876; font-variant-numeric: tabular-nums; }
  .hero { width: 170mm; height: 170mm; object-fit: contain; }
  .mystery { width: 90mm; height: 90mm; margin: 6mm 0 10mm; border-radius: 12mm; background: #1c2530; color: #ffd500; font-size: 200pt; font-weight: 800; line-height: 90mm; }
  .intro ul { padding-left: 6mm; max-width: 165mm; }
  .intro li { margin-bottom: 4mm; }
  .steps { display: grid; grid-template-rows: 1fr 1fr auto; gap: 5mm; }
  .step { display: grid; grid-template-columns: 46mm 1fr; gap: 5mm; align-items: start; min-height: 0; border-top: 0.4mm solid #d5dbe3; padding-top: 4mm; }
  .step:first-child { border-top: 0; padding-top: 0; }
  .num { font-size: 34pt; font-weight: 800; line-height: 1; margin-bottom: 3mm; }
  .num small { font-size: 18pt; color: #5b6876; margin-left: 0.5mm; }
  .shot { width: 100%; height: 126mm; object-fit: contain; }
  .parts { list-style: none; margin: 0; padding: 3mm; border: 0.4mm solid #9aa7b4; border-radius: 3mm; background: #fff; display: grid; gap: 2.5mm; }
  .parts li, .inventory li { display: flex; align-items: center; gap: 2mm; }
  .parts img { max-width: 18mm; max-height: 12mm; object-fit: contain; }
  .parts span { line-height: 1.2; }
  .parts i { white-space: nowrap; }
  .parts small { display: block; color: #5b6876; font-size: 8pt; }
  .parts b, .inventory b { font-size: 12pt; font-variant-numeric: tabular-nums; }
  .parts i, .inventory i { font-style: normal; color: #5b6876; font-size: 9pt; }
  .note { margin: 3mm 0 0; font-size: 9.5pt; color: #1c2530; }
  .ico { width: 1.15em; height: 1.15em; vertical-align: -0.2em; margin-right: 0.35em; }
  .note.turn { color: #c8102e; font-weight: 600; }
  footer { grid-row: 3; font-size: 9pt; color: #5b6876; text-align: center; font-variant-numeric: tabular-nums; }
  .inventory ul { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(4, 1fr); gap: 3mm 4mm; }
  .inventory li { border-bottom: 0.3mm solid #d5dbe3; padding-bottom: 2mm; min-height: 14mm; flex-wrap: wrap; }
  .inventory .pic { width: 17mm; display: flex; justify-content: center; }
  .inventory .pic img { max-width: 17mm; max-height: 12mm; object-fit: contain; }
  .inventory small { flex-basis: 100%; color: #5b6876; font-size: 8pt; }
</style>
</head>
<body>
${pages.join('\n')}
</body>
</html>
`
}

/**
 * Rend les images puis écrit `<outDir>/notice.pdf`. Demande la bibliothèque LDraw, Playwright et Chromium.
 * `hiddenSteps` : les étapes dont l'image ne montre pas toutes les pièces neuves (à relire).
 */
export async function buildNotice(model: Model, outDir: string, opts: NoticeOptions = {}): Promise<{ file: string; hiddenSteps: number[] }> {
  const built = buildSteps(model)
  const report = stepReport(model)
  const lots = bom(model)
  // Sous-ensemble amovible : les étapes faites de pièces à étape imposée sous le modèle (comme dans viewer.ts).
  const isAccessory = (ps: Placement[]) => ps.every((p) => p.step !== undefined && p.z < 0)
  const mainSteps = built.filter((ps) => !isAccessory(ps))
  const accPlacements = built.filter(isAccessory).flat()
  const hanging = new Set(report.hanging.map((p) => `${p.part}|${p.x},${p.y},${p.z}`))
  // Planche de pièces : chaque référence une fois, rangées le long de x, pour en tirer les vignettes.
  const sheet: Model = {
    name: 'pièces',
    placements: lots.map((l, i) => ({ part: l.part.id, color: l.color.id, x: i * 12, y: 0, z: 0, rot: 0 as const })),
  }
  fs.mkdirSync(outDir, { recursive: true })
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'brick-notice-'))
  const browser = await launchChromium()
  try {
    const open = async (m: Model, file: string, width: number, height: number) => {
      fs.writeFileSync(path.join(tmp, file), await viewerHtml(m))
      const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 })
      await page.goto(`${pathToFileURL(path.join(tmp, file)).href}?shot=iso`)
      await page.waitForFunction('window.__ready || window.__error', undefined, { timeout: 120_000 })
      const error = await page.evaluate('window.__error')
      if (error) throw new Error(`Rendu impossible : ${error}`)
      return page
    }
    // --- vignettes
    const thumbs: Record<string, Thumb> = {}
    const sheetPage = await open(sheet, 'pieces.html', 360, 300)
    for (let i = 0; i < lots.length; i++)
      thumbs[lotKey(lots[i].part.id, lots[i].color.id)] = (await sheetPage.evaluate(`window.__noticePart(${i + 1})`)) as Thumb
    await sheetPage.close()
    // --- étapes
    const page = await open(model, 'modele.html', 1280, 960)
    const steps: NoticeStep[] = []
    const frames: NoticeFrame[] = []
    type Shot = { image: string; view: number; turned: boolean; hidden: number[]; box: number[][] }
    for (let n = 1; n <= mainSteps.length; n++) {
      const ps = mainSteps[n - 1]
      const under = (list: Placement[]) => list.some((p) => hanging.has(`${p.part}|${p.x},${p.y},${p.z}`))
      const frame = (shot: Shot, list: Placement[], part?: 'a' | 'b'): NoticeStep => {
        frames.push({ n, part, view: shot.view, placements: list })
        return {
          n, part, image: shot.image, view: shot.view, turned: shot.turned && steps.length > 0, hidden: shot.hidden.length,
          lines: lines(bom({ ...model, placements: list })), under: under(list),
        }
      }
      // Des pièces neuves cachées par d'autres pièces de la même étape ? On les pose d'abord, sur une image à part.
      const probe = (await page.evaluate(`window.__noticeStep(${n}, { probe: true })`)) as { hidden: number[]; box: number[][] }
      // Le rang des pièces est celui du fichier LDraw (20 unités par tenon, 8 par plate) : on le vérifie.
      const sameOrder = probe.box.length === ps.length && probe.box.every((b, k) => b[0] === 20 * ps[k].x && b[1] === 8 * ps[k].z)
      // On pose aussi à part les pièces qu'une autre pièce de l'étape vient coiffer (une pièce à cheval et ce
      // qu'elle relie) : d'abord celles du dessous, puis celle qui les tient.
      const capped = ps.flatMap((q, k) => (ps.some((p) => p !== q && sitsOn(p, q)) ? [k] : []))
      const wanted = [...new Set([...capped, ...probe.hidden])].sort((a, b) => a - b)
      const first = sameOrder && wanted.length < ps.length ? wanted : []
      if (first.length) {
        const a = (await page.evaluate(`window.__noticeStep(${n}, { only: ${JSON.stringify(first)} })`)) as Shot
        steps.push(frame(a, first.map((k) => ps[k]), 'a'))
      }
      const split = steps.at(-1)?.n === n
      // Sur l'image « b », les pièces de l'image « a » sont déjà posées : elles ne sont plus entourées.
      const shot = (await page.evaluate(`window.__noticeStep(${n}, { placed: ${JSON.stringify(split ? first : [])} })`)) as Shot
      steps.push(frame(shot, split ? ps.filter((_, k) => !first.includes(k)) : ps, split ? 'b' : undefined))
      opts.progress?.(n, mainSteps.length)
    }
    opts.onFrames?.(frames)
    let accessory: NoticeData['accessory']
    if (accPlacements.length) {
      accessory = {
        n: mainSteps.length + 1,
        alone: (await page.evaluate(`window.__noticeShot([35, 22], { accessory: 'seul' })`)) as string,
        attach: (await page.evaluate(`window.__noticeShot([35, -8], { accessory: 'détaché' })`)) as string,
        lines: lines(bom({ ...model, placements: accPlacements })),
      }
      await page.evaluate(`window.__accessory('attaché')`)
    }
    const final = (await page.evaluate(`window.__noticeShot([0, 8])`)) as string
    await page.close()
    const stats = validate(model).stats
    const html = noticeHtml({
      name: model.name, secret: !!opts.secret, parts: model.placements.length, size: { cm: stats.size.cm },
      steps, accessory, final, lots: lines(lots), thumbs, loose: report.loose,
    })
    const htmlFile = path.join(tmp, 'notice.html')
    fs.writeFileSync(htmlFile, html)
    const print = await browser.newPage({ viewport: { width: 794, height: 1123 } })
    await print.goto(pathToFileURL(htmlFile).href)
    const out = path.join(outDir, 'notice.pdf')
    await print.pdf({ path: out, format: 'A4', printBackground: true, preferCSSPageSize: true })
    return { file: out, hiddenSteps: [...new Set(steps.filter((s) => s.hidden).map((s) => s.n))] }
  } finally {
    await browser.close()
    fs.rmSync(tmp, { recursive: true, force: true })
  }
}
