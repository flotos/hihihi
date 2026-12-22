// L'atelier du monteur d'essai : il ne voit que l'image de l'étape en cours, pose ses pièces par leurs
// coordonnées, compare à l'œil son montage à l'image, puis valide une seule fois. Le journal garde, pour
// chaque image, le résultat, le nombre d'essais et l'avis du monteur sur la lisibilité.
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { findPart, footprint, studCells, underCells, type Rot } from '../../../src/catalog.ts'
import { findColor } from '../../../src/colors.ts'
import { buildSteps } from '../../../src/steps.ts'
import type { Model, Placement } from '../../../src/model.ts'
import type { NoticeFrame } from '../../../src/render/notice.ts'

const MAX_TRIES = 8
const VIEWS = ['devant-droite', 'devant-gauche', 'dos-gauche', 'dos-droite', 'haut-droite', 'haut-gauche']
const [dir, poste, cmd, ...args] = process.argv.slice(2)
const { model, frames, stages } = JSON.parse(fs.readFileSync(path.join(dir, 'solution.json'), 'utf8')) as { model: Model; frames: NoticeFrame[]; stages?: { kind: string; before: Placement[]; source: Placement[] }[] }
const stateFile = path.join(dir, 'postes', `${poste}.json`)
const state = JSON.parse(fs.readFileSync(stateFile, 'utf8')) as { from: number; to: number; only?: string[]; done: number; tries: number; travail: string }
const save = () => fs.writeFileSync(stateFile, JSON.stringify(state))
const journal = path.join(dir, 'postes', `${poste}.journal.jsonl`)

const mine = frames.flatMap((f, i) => ((state.only ? !f.act || f.act === 'join' ? state.only.some((o: string) => o === `${f.n}` || o === `${f.n}${f.part ?? ''}`) : false : f.n >= state.from && f.n <= state.to) ? [i] : []))
const index = mine[state.done] // rang de l'image en cours dans le livret
const frame = index === undefined ? undefined : frames[index]
const label = (f: NoticeFrame) => `${f.n}${f.part ?? ''}`
/** Ce qui est monté avant l'image en cours : la solution des images précédentes (le montage est remis d'aplomb après chaque validation). */
// Par formes : seul ce qui est monté de la forme en cours est sur la table ; à l'assemblage, ce qui est déjà réuni.
const stage = stages && frame?.stage !== undefined ? stages[frame.stage] : undefined
const lower = (ps: Placement[], k: 'x' | 'y' | 'z') => Math.min(...ps.map((p) => p[k]))
/** Page d'assemblage : la forme à clipser, ramenée à l'origine, et l'endroit où elle va. */
const lot = stage?.kind === 'join' ? stages![frame!.stage! - 1].source : []
const home = lot.length ? { x: lower(lot, 'x'), y: lower(lot, 'y'), z: lower(lot, 'z') } : { x: 0, y: 0, z: 0 }
const built = !stage ? frames.slice(0, index ?? frames.length).flatMap((f) => f.placements)
  : lot.length ? stages!.slice(0, frame!.stage! - 1).flatMap((s) => s.source)
  : [...stage.before, ...frames.slice(0, index).filter((f) => f.stage === frame!.stage).flatMap((f) => f.placements)]
/** Première image d'une forme : la table est vide, les pièces se posent où l'on veut. */
const fresh = !built.length

const cellsOf = (p: Placement) => {
  const part = findPart(p.part)!
  const fp = footprint(part, p.rot)
  const out: string[] = []
  for (let dz = 0; dz < part.h; dz++) for (let dy = 0; dy < fp.d; dy++) for (let dx = 0; dx < fp.w; dx++) out.push(`${p.x + dx},${p.y + dy},${p.z + dz}`)
  return out
}
const show = (p: Placement) => `${p.part} ${p.color} ${p.x} ${p.y} ${p.z} ${p.rot}`
/** Deux poses équivalentes ont la même clé : une pièce symétrique tournée d'un demi-tour reste la même. */
const keyOf = (p: Placement) => {
  const part = findPart(p.part)!
  const plain = (part.flipped || part.studs === 'all') && part.family !== 'slope' && !part.overhang?.length
  const rot = plain ? (part.w === part.d ? 0 : p.rot % 180) : p.rot
  return `${p.part}|${p.color}|${p.x}|${p.y}|${p.z}|${rot}`
}

function parse(text: string): Placement[] {
  if (lot.length) {
    const n = text.trim().split(/\s+/).map(Number)
    if (n.length !== 3 || n.some((v) => !Number.isInteger(v))) throw new Error('assemblage : donne « x y z », le coin (x min, y min, z min) où va la forme entière')
    return lot.map((p) => ({ ...p, form: undefined, x: p.x - home.x + n[0], y: p.y - home.y + n[1], z: p.z - home.z + n[2] }))
  }
  return text.split(/[;\n]/).map((s) => s.trim()).filter(Boolean).map((s) => {
    const [part, color, x, y, z, rot = '0'] = s.split(/\s+/)
    if (!findPart(part)) throw new Error(`pièce inconnue « ${part} » (voir : atelier sac)`)
    if (!findColor(color)) throw new Error(`couleur inconnue « ${color} » (voir : atelier sac)`)
    const n = [x, y, z, rot].map(Number)
    if (n.some((v) => !Number.isInteger(v)) || ![0, 90, 180, 270].includes(n[3])) throw new Error(`pose illisible « ${s} » : attendu « pièce couleur x y z rot »`)
    return { part, color, x: n[0], y: n[1], z: n[2], rot: n[3] as Rot }
  })
}

/** Le sac : ce qui reste à poser, toutes étapes confondues. */
function bag(): Map<string, number> {
  const left = new Map<string, number>()
  for (const p of model.placements) if (p.step === undefined) left.set(`${p.part} ${p.color}`, (left.get(`${p.part} ${p.color}`) ?? 0) + 1)
  const used = stage ? [...built, ...stages!.slice(0, frame!.stage!).flatMap((s) => s.kind === 'join' || stage.kind !== 'form' ? [] : s.source)] : built
  for (const p of used) { const k = `${p.part.replace('~', '')} ${p.color}`; left.set(k, (left.get(k) ?? 0) - 1) }
  return left
}

/** Ce que les mains sentiraient : pièce absente du sac, deux pièces au même endroit, pièce qui ne tient à rien. */
function feel(trial: Placement[]): { errors: string[]; notes: string[] } {
  const errors: string[] = [], notes: string[] = []
  const left = bag()
  if (lot.length) left.clear()
  for (const p of lot.length ? [] : trial) {
    const k = `${p.part.replace('~', '')} ${p.color}`
    left.set(k, (left.get(k) ?? 0) - 1)
    if (left.get(k)! < 0) errors.push(`il ne reste pas assez de « ${k} » dans le sac`)
  }
  const taken = new Map<string, string>()
  for (const p of built) for (const c of cellsOf(p)) taken.set(c, 'une pièce déjà montée')
  for (const p of trial) {
    if (p.z < 0) errors.push(`${show(p)} : sous la table (z < 0)`)
    const hit = cellsOf(p).map((c) => taken.get(c)).find(Boolean)
    if (hit) errors.push(`${show(p)} : la place est prise par ${hit}`)
    for (const c of cellsOf(p)) taken.set(c, `« ${show(p)} »`)
  }
  // Accroche : un tenon engagé dessus ou dessous, avec le montage ou avec une autre pièce de l'essai.
  const all = [...built, ...trial]
  const studs = new Set<string>(), unders = new Set<string>()
  const st = (p: Placement) => studCells(findPart(p.part)!, p.rot).map(([a, b]) => `${p.x + a},${p.y + b},${p.z + findPart(p.part)!.h}`)
  const un = (p: Placement) => underCells(findPart(p.part)!, p.rot).map(([a, b]) => `${p.x + a},${p.y + b},${p.z}`)
  for (const p of all) { for (const c of st(p)) studs.add(c); for (const c of un(p)) unders.add(c) }
  if (lot.length && !trial.some((p) => un(p).some((c) => built.some((q) => st(q).includes(c))))) notes.push('la forme ne se clipse à rien')
  for (const p of lot.length ? [] : trial) {
    const held = un(p).some((c) => studs.has(c)) || st(p).some((c) => unders.has(c))
    if (!held) notes.push(`${show(p)} : ne tient à rien par les tenons${p.z === 0 ? ' (posée sur la table)' : ' (elle tomberait)'}`)
  }
  return { errors, notes }
}

async function render(trial: Placement[], view: number, out: string, title: string) {
  const { viewerHtml } = await import('../../../src/render/viewer.ts')
  const { launchChromium } = await import('../../../src/render/png.ts')
  const bare = built.map((p) => ({ ...p, form: undefined, order: undefined, step: undefined }))
  const m: Model = { name: 'essai', placements: [...bare, ...trial.map((p) => ({ ...p, order: undefined, step: 9000 }))] }
  const first = bare.length ? buildSteps({ name: 'essai', placements: bare }).length : 0
  const tmp = fs.mkdtempSync(path.join(state.travail, '.rendu-'))
  const browser = await launchChromium()
  try {
    fs.writeFileSync(path.join(tmp, 'm.html'), await viewerHtml(m))
    const page = await browser.newPage({ viewport: { width: 1100, height: 825 }, deviceScaleFactor: 1 })
    await page.goto(`${pathToFileURL(path.join(tmp, 'm.html')).href}?shot=iso`)
    await page.waitForFunction('window.__ready || window.__error', undefined, { timeout: 120_000 })
    const mineUrl = (await page.evaluate(`window.__noticePreview(${first}, ${view})`)) as string
    const notice = `data:image/png;base64,${fs.readFileSync(path.join(dir, 'images', `${String(index! + 1).padStart(3, '0')}.png`)).toString('base64')}`
    const sheet = await browser.newPage({ viewport: { width: 1500, height: 640 }, deviceScaleFactor: 1 })
    await sheet.setContent(`<body style="margin:0;font:15px sans-serif;display:grid;grid-template-columns:1fr 1fr;gap:8px;background:#fff">
      <figure style="margin:0"><figcaption style="padding:6px;background:#1c2530;color:#fff">LA NOTICE — étape ${label(frame!)}</figcaption><img src="${notice}" style="width:100%"></figure>
      <figure style="margin:0"><figcaption style="padding:6px;background:#c8102e;color:#fff">${title}</figcaption><img src="${mineUrl}" style="width:100%;max-height:590px;object-fit:contain"></figure></body>`)
    await sheet.screenshot({ path: out })
  } finally {
    await browser.close()
    fs.rmSync(tmp, { recursive: true, force: true })
  }
}

const RULES = `ATELIER DE MONTAGE — RÈGLES

Tu montes un modèle en briques en suivant une notice, image par image. Tu ne sais pas ce que c'est.
À chaque image : regarde-la, pose les pièces demandées, valide. Une seule validation par image.

Commandes (toutes commencent par ./atelier) :
  regles                 ce texte
  etape                  l'image de la notice pour l'étape en cours (un fichier PNG à lire)
  sac                    les pièces qui restent dans le sac (identifiant, couleur, nombre) et leurs dimensions
  plan [zmin zmax]       ton montage actuel, niveau par niveau, avec les coordonnées
  bloc                   (assemblage) les pièces du bloc entier à clipser
  pieces [zmin zmax]     la liste des pièces de ton montage actuel (identifiant couleur x y z rot)
  essai "<poses>" [vue]  pose provisoire : rend ton montage avec ces pièces entourées de rouge, à côté de
                         l'image de la notice, sous le même angle (ou sous la vue demandée). ${MAX_TRIES} essais au plus par image.
  valider "<poses>" <clarté 1-5> "<avis>"
                         pose définitive. clarté : 5 = limpide, 1 = incompréhensible. avis : ce qui était clair
                         ou pas sur CETTE image (quelle pièce, quel endroit, pourquoi). Le verdict s'affiche, le
                         montage est remis d'aplomb si tu t'es trompé, et l'on passe à l'image suivante.
  retour "<texte>"       après le verdict : ce qui t'a trompé, ce qui aurait aidé (ajouté au dernier avis)

Une pose s'écrit « pièce couleur x y z rot », plusieurs poses séparées par « ; ». Exemple :
  ./atelier essai "brick_2x4 red 3 0 0 0; plate_1x2 tan 3 -1 3 90"

La grille
  x : en tenons, vers la droite quand on regarde le modèle de devant.
  y : en tenons, la profondeur. y petit = devant (vers toi), y grand = au fond.
  z : la hauteur, en plates. Une brique fait 3 plates de haut, une plate ou une tuile 1. La table est à z = 0.
  Une pièce se repère par son coin (x le plus petit, y le plus petit) et par le z de son dessous.
  rot 0 : la pièce est couchée le long de x (brick_2x4 : 4 tenons en x, 2 en y). rot 90 : le long de y
  (2 en x, 4 en y). rot 180 et 270 : pareil, tournée d'un demi-tour (ne compte que pour les pièces en biais).
  Une pièce tenue à l'envers (tenons vers la table) s'écrit avec un ~ : brick_2x4~, slope_45_2x2~. Son x, y, z restent
  ceux du coin de la place qu'elle occupe. Une pente ~ est pleine en haut, et son pan regarde la table. Sa partie qui
  descend jusqu'en bas est, à rot 0, devant (y petit) ; rot 90 : à droite ; rot 180 : au fond ; rot 270 : à gauche.
  Pentes (slope_…, cheese_…, curved_…) : à rot 0 le côté haut est au fond (y grand) et la pente descend
  vers l'avant ; rot 90 : côté haut à gauche (x petit) ; rot 180 : côté haut devant ; rot 270 : côté haut à
  droite. slope_45_2x1 à rot 0 fait 1 tenon en x et 2 en y. Une pente inversée (…_inv) est pleine en haut et
  son porte-à-faux est du côté opposé à son côté « haut ».

Les vues
  devant-droite : on voit la face avant (y petit) et le côté droit (x grand).   devant-gauche : face avant et côté gauche.
  dos-gauche : on voit l'arrière (y grand) et le côté des x grands, qui paraît à gauche.   dos-droite : arrière et côté des x petits.
  haut-droite, haut-gauche : comme devant-droite et devant-gauche, de plus haut.

Interdits
  Lire autre chose que ce que ./atelier affiche ou écrit dans travail/. Écrire un script ou une boucle qui
  essaie des positions en série : chaque essai doit être une pose que tu crois juste d'après l'image.
  Passer une image : il faut valider, même sans être sûr (dis-le dans l'avis).`

const levels = (a?: string, b?: string) => [a === undefined ? -Infinity : Number(a), b === undefined ? (a === undefined ? Infinity : Number(a)) : Number(b)]

try {
  if (cmd === 'regles' || !cmd) console.log(RULES)
  else if (!frame && cmd !== 'bilan') console.log('Terminé : toutes les images de ce poste sont validées. Merci.')
  else if (cmd === 'etape') {
    const out = path.join(state.travail, `etape-${label(frame!)}.png`)
    fs.copyFileSync(path.join(dir, 'images', `${String(index! + 1).padStart(3, '0')}.png`), out)
    console.log(`Étape ${label(frame!)} (image ${state.done + 1} sur ${mine.length} de ce poste). Lis l'image : ${out}`)
    console.log(`Essais restants pour cette image : ${MAX_TRIES - state.tries}. Montage actuel : ${built.length} pièces.`)
    if (frame!.act === 'flip') console.log('Cette image ne pose aucune pièce. Dis dans l\'avis ce qu\'elle te demande de faire : ./atelier valider "" <clarté> "<avis>"')
    if (lot.length) console.log(`Cette image assemble un bloc entier (${lot.length} pièces : ./atelier bloc) sur ce qui est déjà réuni (./atelier plan). Réponds par « x y z », le coin (x min, y min, z min) où va le bloc : ./atelier essai "x y z", puis valider "x y z" <clarté> "<avis>".`)
    else if (fresh && frame!.act !== 'flip') console.log('La table est vide : pose ces premières pièces où tu veux, à z = 0 (seule leur disposition entre elles compte).')
  } else if (cmd === 'sac') {
    const left = [...bag()].filter(([, n]) => n > 0).sort()
    console.log('Dans le sac (identifiant couleur : nombre — taille à rot 0 en tenons x×y, hauteur en plates) :')
    for (const [k, n] of left) {
      const part = findPart(k.split(' ')[0])!
      console.log(`  ${k} : ${n} — ${part.w}×${part.d}, h ${part.h}${part.studs === 'all' ? '' : `, tenons seulement en ${JSON.stringify(part.studs)}`}`)
    }
  } else if (cmd === 'bloc') {
    if (!lot.length) throw new Error('pas de bloc à assembler sur cette image')
    const under = lot.filter((p) => p.z === home.z)
    console.log(`Le bloc, coin ramené à 0 0 0 (dessous d'abord). Taille : ${['x', 'y', 'z'].map((k) => Math.max(...lot.flatMap((p) => cellsOf(p).map((c) => Number(c.split(',')['xyz'.indexOf(k)])))) - home[k as 'x'] + 1).join(' × ')}.`)
    console.log([...under, ...lot.filter((p) => p.z !== home.z)].map((p) => show({ ...p, x: p.x - home.x, y: p.y - home.y, z: p.z - home.z })).join('\n'))
  } else if (cmd === 'pieces') {
    const [z0, z1] = levels(args[0], args[1])
    const list = built.filter((p) => p.z >= z0 && p.z <= z1).sort((a, b) => a.z - b.z || a.y - b.y || a.x - b.x)
    console.log(list.length ? list.map(show).join('\n') : '(aucune pièce à ces niveaux)')
  } else if (cmd === 'plan') {
    if (!built.length) console.log('(rien de monté pour l\'instant)')
    else {
      const [z0, z1] = levels(args[0], args[1])
      const letters = new Map<string, string>()
      const cells = new Map<string, string>()
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
      const starts = new Set<number>()
      for (const p of built) {
        if (!letters.has(p.color)) letters.set(p.color, 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[letters.size])
        const part = findPart(p.part)!, fp = footprint(part, p.rot)
        starts.add(p.z)
        x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x + fp.w - 1); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y + fp.d - 1)
        for (let dz = 0; dz < part.h; dz++) for (let dy = 0; dy < fp.d; dy++) for (let dx = 0; dx < fp.w; dx++)
          cells.set(`${p.x + dx},${p.y + dy},${p.z + dz}`, dz === 0 ? letters.get(p.color)! : letters.get(p.color)!.toLowerCase())
      }
      console.log(`Couleurs : ${[...letters].map(([c, l]) => `${l}=${c}`).join(' ')}. Majuscule = dessous d'une pièce à ce niveau, minuscule = pièce qui continue, . = vide.`)
      console.log(`Chaque ligne est un y (le fond en haut, le devant en bas) ; les colonnes sont les x de ${x0} à ${x1}.`)
      const head = (f: (x: number) => string) => { let s = ''; for (let x = x0; x <= x1; x++) s += f(x); return s }
      for (const z of [...starts].sort((a, b) => a - b).filter((z) => z >= z0 && z <= z1)) {
        console.log(`\nz = ${z}`)
        console.log(`        x ${head((x) => (x % 5 === 0 ? String(Math.abs(x) % 100).padStart(2, ' ').slice(-2, -1) || ' ' : ' '))}`)
        console.log(`          ${head((x) => String(Math.abs(x) % 10))}`)
        for (let y = y1; y >= y0; y--) console.log(`  y ${String(y).padStart(3)}   ${head((x) => cells.get(`${x},${y},${z}`) ?? '.')}`)
      }
    }
  } else if (cmd === 'essai') {
    if (state.tries >= MAX_TRIES) throw new Error(`plus d'essai pour cette image (${MAX_TRIES} faits) : il faut valider`)
    const trial = parse(args[0] ?? '')
    const view = args[1] ? VIEWS.indexOf(args[1]) : frame!.view
    if (view < 0) throw new Error(`vue inconnue « ${args[1]} » : ${VIEWS.join(', ')}`)
    const { errors, notes } = feel(trial)
    if (errors.length) throw new Error(`impossible :\n  ${errors.join('\n  ')}\n(cet essai n'est pas compté)`)
    state.tries++
    save()
    const out = path.join(state.travail, `essai-${label(frame!)}-${state.tries}.png`)
    await render(trial, view, out, `TON MONTAGE — essai ${state.tries}, vue ${VIEWS[view]}`)
    for (const n of notes) console.log(`À noter : ${n}`)
    console.log(`Essai ${state.tries} sur ${MAX_TRIES}. Compare à l'œil la notice (à gauche) et ton montage (à droite) : ${out}`)
  } else if (cmd === 'valider') {
    const trial = parse(args[0] ?? '')
    const clarity = Number(args[1])
    const note = args[2] ?? ''
    if (![1, 2, 3, 4, 5].includes(clarity) || !note.trim()) throw new Error('usage : valider "<poses>" <clarté 1-5> "<avis>"')
    const { errors } = feel(trial)
    if (errors.length) throw new Error(`impossible :\n  ${errors.join('\n  ')}\n(rien n'est validé : corrige et recommence)`)
    // Les premières pièces se posent où l'on veut sur la table : on ramène le lot, d'un bloc, à l'endroit de la solution.
    if (fresh && trial.length) {
      const low = (ps: Placement[], k: 'x' | 'y' | 'z') => Math.min(...ps.map((p) => p[k]))
      const dx = low(frame!.placements, 'x') - low(trial, 'x'), dy = low(frame!.placements, 'y') - low(trial, 'y'), dz = low(frame!.placements, 'z') - low(trial, 'z')
      for (const p of trial) { p.x += dx; p.y += dy; p.z += dz }
    }
    const want = lot.length ? lot : frame!.placements
    const wanted = new Map<string, number>()
    for (const p of want) wanted.set(keyOf(p), (wanted.get(keyOf(p)) ?? 0) + 1)
    const wrong: Placement[] = []
    let right = 0
    for (const p of trial) {
      const k = keyOf(p)
      if (wanted.get(k)) { wanted.set(k, wanted.get(k)! - 1); right++ } else wrong.push(p)
    }
    const missed = want.filter((p) => { const k = keyOf(p); if (wanted.get(k)) { wanted.set(k, wanted.get(k)! - 1); return true } return false })
    const ok = !wrong.length && !missed.length
    fs.appendFileSync(journal, JSON.stringify({ step: frame!.n, part: frame!.part, ok, right, total: want.length, tries: state.tries, clarity, note, given: trial.map(show), wrong: wrong.map(show), missed: missed.map(show) }) + '\n')
    state.done++
    state.tries = 0
    save()
    if (ok) console.log(`JUSTE : les ${want.length} pièces de l'étape ${label(frame!)} sont à leur place.`)
    else {
      console.log(`FAUX : ${right} pièce(s) sur ${want.length} à leur place.`)
      if (wrong.length) console.log(`  Mal posées :\n    ${wrong.map(show).join('\n    ')}`)
      if (missed.length) console.log(`  Il fallait :\n    ${missed.map(show).join('\n    ')}`)
      console.log('Le montage a été remis d\'aplomb. Dis ce qui t\'a trompé : ./atelier retour "…"')
    }
    console.log(state.done < mine.length ? 'Image suivante : ./atelier etape' : 'C\'était la dernière image de ce poste.')
  } else if (cmd === 'retour') {
    const lines = fs.existsSync(journal) ? fs.readFileSync(journal, 'utf8').trim().split('\n') : []
    if (!lines.length) throw new Error('rien n\'a encore été validé')
    const last = JSON.parse(lines.pop()!)
    last.after = [last.after, args[0]].filter(Boolean).join(' / ')
    fs.writeFileSync(journal, [...lines, JSON.stringify(last)].join('\n') + '\n')
    console.log('Noté.')
  } else throw new Error(`commande inconnue « ${cmd} » : voir ./atelier regles`)
} catch (e) {
  console.log(`ERREUR : ${(e as Error).message}`)
  process.exitCode = 1
}
