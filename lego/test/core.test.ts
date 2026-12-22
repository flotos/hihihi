import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Builder, BuildError, validate, toLDraw, bom, toBrickLinkXml, toPickABrickCsv, toRebrickableCsv } from '../src/index.ts'
import { loadModel } from '../src/load.ts'
import { buildSteps, placementLine } from '../src/ldraw/export.ts'
import { FORM_STEPS, buildStages, stepReport, type StepOptions } from '../src/steps.ts'
import { findPart, footprint, studCells, underCells } from '../src/catalog.ts'
import type { Model } from '../src/model.ts'
import { noticeHtml, type NoticeData } from '../src/render/notice.ts'

const codes = (issues: { code: string }[]) => issues.map((i) => i.code)

test('une pose en collision est refusée avec les coordonnées', () => {
  const b = new Builder({ name: 't' }).place('brick_2x4', 'red', [0, 0, 0])
  assert.throws(() => b.place('brick_2x2', 'blue', [3, 1, 0]), (e: Error) => e instanceof BuildError && /collision/.test(e.message) && /\[3,1,0\]/.test(e.message))
})

test('pièce ou couleur inconnue : erreur explicite', () => {
  const b = new Builder({ name: 't' })
  assert.throws(() => b.place('brick_9x9', 'red', [0, 0, 0]), /pièce inconnue/)
  assert.throws(() => b.place('brick_2x4', 'fuchsia_fluo', [0, 0, 0]), /couleur inconnue/)
  assert.throws(() => b.place('brick_2x4', 'red', [0, 0, -1]), /sous le sol/)
})

test('les numéros LDraw / BrickLink sont acceptés comme alias', () => {
  const m = new Builder({ name: 't' }).place('3001', 'Light Bluish Gray', [0, 0, 0]).build()
  assert.equal(m.placements[0].part, 'brick_2x4')
  assert.equal(m.placements[0].color, 'light_gray')
})

test('conversion LDraw : origine, hauteur et rotation', () => {
  // Brique 2×4 au coin [0,0,0] : centre de l'empreinte (40, 20) LDU, dessus à -24.
  assert.equal(placementLine({ part: 'brick_2x4', color: 'red', x: 0, y: 0, z: 0, rot: 0 }), '1 4 40 -24 20 1 0 0 0 1 0 0 0 1 3001.dat')
  // Tournée de 90° : empreinte 2×4, centre (20, 40).
  assert.equal(placementLine({ part: 'brick_2x4', color: 'red', x: 0, y: 0, z: 0, rot: 90 }), '1 4 20 -24 40 0 0 -1 0 1 0 1 0 0 3001.dat')
  // Plate posée sur une brique : z = 3 plates -> dessus à -(3+1)*8.
  assert.equal(placementLine({ part: 'plate_2x2', color: 'white', x: 2, y: 0, z: 3, rot: 0 }), '1 15 60 -32 20 1 0 0 0 1 0 0 0 1 3022.dat')
  // Pente 45° 2×2 : l'origine LDraw n'est pas au centre de l'empreinte (décalage de 10 LDU).
  assert.equal(placementLine({ part: 'slope_45_2x2', color: 'red', x: 0, y: 0, z: 0, rot: 0 }), '1 4 20 -24 30 1 0 0 0 1 0 0 0 1 3039.dat')
  assert.equal(placementLine({ part: 'slope_45_2x2', color: 'red', x: 0, y: 0, z: 0, rot: 180 }), '1 4 20 -24 10 -1 0 0 0 1 0 0 0 -1 3039.dat')
})

test('pièce flottante et assemblage détaché : erreurs', () => {
  const floating = new Builder({ name: 't' }).place('brick_2x4', 'red', [0, 0, 0]).place('brick_2x4', 'red', [0, 0, 6]).build()
  assert.deepEqual(codes(validate(floating).errors), ['floating'])
  const detached = new Builder({ name: 't' }).place('brick_2x4', 'red', [0, 0, 0]).place('brick_2x4', 'red', [6, 0, 0]).build()
  assert.deepEqual(codes(validate(detached).errors), ['detached'])
})

test('un tenon sous une tuile ne fait pas liaison ; une pente ne porte que sur ses tenons', () => {
  // Brique posée sur une tuile lisse : pas de tenon, donc flottante.
  const onTile = new Builder({ name: 't' }).place('tile_2x2', 'white', [0, 0, 0]).place('brick_2x2', 'red', [0, 0, 1]).build()
  assert.ok(codes(validate(onTile).errors).includes('floating') || codes(validate(onTile).errors).includes('detached'))
  // Pente 2×2 à rot 0 : tenons en y=1 seulement.
  const low = new Builder({ name: 't' }).place('slope_45_2x2', 'red', [0, 0, 0]).place('brick_1x2', 'red', [0, 0, 3]).build()
  assert.equal(validate(low).ok, false)
  const high = new Builder({ name: 't' }).place('slope_45_2x2', 'red', [0, 0, 0]).place('brick_1x2', 'red', [0, 1, 3]).build()
  assert.equal(validate(high).ok, true)
})

test('couleur jamais produite : erreur ; liaison par un seul tenon : avertissement', () => {
  const m = new Builder({ name: 't' }).place('slope_45_2x4', 'bright_pink', [0, 0, 0]).build()
  assert.deepEqual(codes(validate(m).errors), ['no-such-element'])
  const weak = new Builder({ name: 't' }).place('brick_2x4', 'red', [0, 0, 0]).place('brick_2x4', 'red', [3, 1, 3]).build()
  const r = validate(weak)
  assert.equal(r.ok, true)
  assert.ok(codes(r.warnings).includes('weak-link'))
})

test('fill : murs creux d\'un seul tenant, joints croisés, sans trou ni chevauchement', () => {
  const b = new Builder({ name: 't' })
  b.fill({ color: 'white', from: [0, 0, 0], size: [10, 8, 5], hollow: true, cut: [{ from: [4, 0, 0], size: [2, 1, 12] }] })
  const m = b.build()
  const r = validate(m)
  assert.equal(r.ok, true, JSON.stringify(r.errors))
  assert.equal(r.stats.assemblies, 1)
  // Volume couvert = périmètre (32 cellules) × 5 rangs − porte (2 cellules × 4 rangs).
  const cells = m.placements.reduce((s, p) => s + Number(p.part.match(/(\d+)x(\d+)/)!.slice(1).reduce((a, n) => a * Number(n), 1)), 0)
  assert.equal(cells, 32 * 5 - 2 * 4)
})

test('fill : un mur droit décale ses joints d\'un rang sur l\'autre', () => {
  const b = new Builder({ name: 't' })
  b.fill({ color: 'red', from: [0, 0, 0], size: [16, 1, 2] })
  const m = b.build()
  const seams = (z: number) => m.placements.filter((p) => p.z === z).map((p) => p.x).filter((x) => x > 0)
  assert.equal(seams(0).some((x) => seams(3).includes(x)), false, 'joints alignés')
  assert.equal(validate(m).stats.assemblies, 1)
})

test('fill : choisit les briques transparentes réellement produites', () => {
  const b = new Builder({ name: 't' })
  b.place('plate_2x2', 'white', [0, 0, 0]).fill({ color: 'trans_clear', from: [0, 0, 1], size: [2, 1, 1] })
  assert.equal(b.build().placements[1].part, 'brick_1x2_trans')
})

test('roof : toit valide dans les deux directions de faîte', () => {
  for (const ridge of ['x', 'y'] as const) {
    const b = new Builder({ name: 't' })
    b.fill({ family: 'plate', color: 'dark_gray', from: [0, 0, 0], size: [8, 6, 1] })
    b.roof({ color: 'red', from: [0, 0, 1], size: [8, 6], ridge })
    const r = validate(b.build())
    assert.equal(r.ok, true, `${ridge}: ${JSON.stringify(r.errors)}`)
    assert.equal(r.stats.size.plates, 1 + (ridge === 'x' ? 3 : 4) * 3)
  }
  assert.throws(() => new Builder({ name: 't' }).roof({ color: 'red', from: [0, 0, 0], size: [8, 5], ridge: 'x' }), /paire/)
})

test('exports d\'achat : identifiants de chaque système', () => {
  const m = new Builder({ name: 't' })
    .place('brick_2x4', 'red', [0, 0, 0])
    .place('brick_2x4', 'red', [0, 2, 0])
    .place('tile_1x2', 'light_gray', [0, 0, 3])
    .place('round_plate_1x1', 'trans_light_blue', [0, 2, 3])
    .build()
  const lots = bom(m)
  assert.equal(lots[0].qty, 2)
  const xml = toBrickLinkXml(lots)
  assert.match(xml, /^<INVENTORY>\n<ITEM><ITEMTYPE>P<\/ITEMTYPE><ITEMID>3001<\/ITEMID><COLOR>5<\/COLOR><MINQTY>2<\/MINQTY><\/ITEM>/)
  assert.match(xml, /<ITEMID>3069<\/ITEMID><COLOR>86<\/COLOR>/) // 3069b LDraw -> 3069 BrickLink
  assert.match(xml, /<ITEMID>4073<\/ITEMID><COLOR>15<\/COLOR>/) // 6141 LDraw -> 4073 BrickLink ; LDraw 43 -> BrickLink 15
  const csv = toRebrickableCsv(lots)
  assert.match(csv, /^Part,Color,Quantity\n3001,4,2\n/)
  assert.match(csv, /\n6141,41,1\n/) // couleur Rebrickable 41 ≠ LDraw 43
  const pab = toPickABrickCsv(lots)
  assert.match(pab.files[0], /^elementId,quantity\n300121,2\n/)
  assert.equal(pab.missing.length, 0)
  assert.match(toLDraw(m), /\n0 STEP\n/)
})

test('sculpt : briques, plates pour les détails, pentes sur les marches', () => {
  // Sur une plaque : deux rangs, 4×4 puis 2×4 en retrait, avec une plate d'une autre couleur au sommet.
  const b = new Builder({ name: 't' }).place('plate_4x4', 'red', [0, 0, 0])
  b.sculpt({
    from: [0, 0, 1], size: [4, 4, 7],
    voxel: (x, _y, z) => (z < 4 ? 'red' : z < 7 ? (x < 2 ? 'red' : null) : x < 2 ? 'white' : null),
  })
  const m = b.build()
  const r = validate(m)
  assert.equal(r.ok, true, JSON.stringify(r.errors))
  assert.ok(m.placements.some((p) => p.part.startsWith('slope_45') && p.z === 1), 'la marche du premier rang reçoit des pentes')
  assert.ok(m.placements.filter((p) => p.z === 7).every((p) => p.part.startsWith('plate_') && p.color === 'white'))
  assert.ok(m.placements.filter((p) => p.z === 4).every((p) => p.part.startsWith('brick_')))
})

test('sculpt : un surplomb en escalier est accroché à l\'appui, pas posé en colonne libre', () => {
  // Un fût de 4×6 coiffé d'un rang qui déborde d'un tenon de chaque côté.
  const b = new Builder({ name: 't' }).sculpt({
    from: [0, 0, 0], size: [6, 6, 6], smooth: false, only: ['brick_1x1', 'brick_1x2', 'brick_1x4', 'brick_2x4'],
    voxel: (x, y, z) => ((x >= 1 && x <= 4) || (z >= 3 && y >= 1 && y <= 4) ? 'dark_orange' : null),
  })
  const r = validate(b.build())
  assert.equal(r.ok, true, JSON.stringify(r.errors))
})

test('sculpt : écarte les pièces rares dans la couleur', () => {
  const m = new Builder({ name: 't' }).sculpt({ from: [0, 0, 0], size: [8, 4, 3], voxel: () => 'dark_brown', smooth: false }).build()
  const r = validate(m)
  assert.deepEqual(codes(r.warnings).filter((c) => c === 'rare' || c === 'retired'), [])
})

test('sculpt smoothUnder : une pente inversée sous un surplomb d\'un tenon', () => {
  // Deux rangs : le second déborde d'un tenon vers -y sur toute la largeur.
  const shape = (x: number, y: number, z: number) => (z < 3 ? (y >= 1 ? 'tan' : null) : 'tan')
  const plain = new Builder({ name: 't' }).sculpt({ from: [0, 0, 0], size: [4, 3, 6], smooth: false, voxel: shape }).build()
  assert.ok(!plain.placements.some((p) => p.part.endsWith('_inv')))
  const m = new Builder({ name: 't' }).sculpt({ from: [0, 0, 0], size: [4, 3, 6], smooth: false, smoothUnder: true, voxel: shape }).build()
  const inv = m.placements.filter((p) => p.part.endsWith('_inv'))
  assert.equal(inv.length, 2)
  assert.ok(inv.every((p) => p.part === 'slope_45_2x2_inv' && p.rot === 0 && p.y === 0 && p.z === 3))
  const r = validate(m)
  assert.deepEqual(r.errors, [])
  assert.ok(!r.warnings.some((i) => i.code === 'hanging'))
})

test('tileStuds : des tuiles sur les tenons restés libres, dans la couleur de la pièce qui les porte', () => {
  // Une 2×4 rouge, une 1×2 bleue posée dessus : six tenons rouges restent libres, deux bleus.
  const b = new Builder({ name: 't' }).place('brick_2x4', 'red', [0, 0, 0]).place('brick_1x2', 'blue', [0, 0, 3])
  const m = b.tileStuds((x) => x < 3).build() // la dernière colonne garde ses tenons
  const tiles = m.placements.filter((p) => p.part.startsWith('tile_'))
  const cells = (color: string, z: number) => tiles.filter((p) => p.color === color && p.z === z).reduce((n, p) => n + Number(p.part.match(/(\d)x(\d)/)![1]) * Number(p.part.match(/(\d)x(\d)/)![2]), 0)
  assert.equal(cells('red', 3), 4)
  assert.equal(cells('blue', 6), 2)
  assert.equal(tiles.length, m.placements.length - 2)
  assert.deepEqual(validate(m).errors, [])
})

test('sculpt prune : une cellule qu\'aucune brique ne peut accrocher est retirée', () => {
  // Un fût de 2×2 ; au second rang, une cellule isolée à quatre tenons de là, au-dessus du vide.
  const shape = (x: number, y: number, z: number) => ((x < 2 && y < 2) || (z >= 3 && x === 6 && y === 0) ? 'red' : null)
  const loose = new Builder({ name: 't' }).sculpt({ from: [0, 0, 0], size: [8, 2, 6], smooth: false, voxel: shape })
  assert.ok(codes(validate(loose.build()).errors).includes('floating'))
  const b = new Builder({ name: 't' }).sculpt({ from: [0, 0, 0], size: [8, 2, 6], smooth: false, prune: true, voxel: shape })
  assert.deepEqual(b.pruned, [[6, 0, 3]])
  assert.equal(validate(b.build()).ok, true)
})

test('étapes : une pièce accrochée par-dessous attend la pièce qui la tient', () => {
  // Une plate pendue sous le porte-à-faux d'une brique 1×4 : seule à son niveau, elle flotterait.
  const m = new Builder({ name: 't' })
    .place('brick_1x1', 'red', [0, 0, 0])
    .place('plate_1x2', 'blue', [2, 0, 2])
    .place('brick_1x4', 'red', [0, 0, 3])
    .build()
  const steps = checkSteps(m)
  assert.deepEqual(steps.map((s) => s.map((p) => p.part)), [['brick_1x1'], ['plate_1x2', 'brick_1x4']])
  const r = validate(m)
  assert.equal(r.stats.steps, 2)
  assert.deepEqual(codes(r.warnings).filter((c) => c === 'hanging'), ['hanging'])
})

test('étapes : une étape n\'est pas une couche, mais une poignée de pièces voisines bien tenues', () => {
  // Deux rangs de 24 briques 1×1 : 48 pièces, toutes tenues par le rang du dessous.
  const b = new Builder({ name: 't' }).place('plate_8x16', 'green', [0, 0, 0], 90)
  for (let x = 0; x < 8; x++) for (let y = 0; y < 3; y++) b.place('brick_1x1', x % 2 ? 'red' : 'blue', [x, y, 1])
  for (let x = 0; x < 8; x++) for (let y = 0; y < 3; y++) b.place('brick_1x1', 'red', [x, y, 4])
  const m = b.build()
  const steps = checkSteps(m) // plafonds, accroche, rien d'empilé dans une même étape
  assert.ok(steps.length > 3, `${steps.length} étapes`)
  assert.ok(steps.every((step) => step.length > 2 && new Set(step.map((p) => p.z)).size > 1 ? Math.min(...[...new Set(step.map((p) => p.z))].map((z) => step.filter((p) => p.z === z).length)) <= 2 : true), 'un niveau par étape, à une ou deux pièces près')
  for (const step of steps) {
    const xs = step.map((p) => p.x)
    assert.ok(Math.max(...xs) - Math.min(...xs) <= 6, 'étape groupée') // pas d'un bout à l'autre du modèle
  }
  // Sans plafond, chaque étape prend tout ce que l'étape précédente a rendu posable.
  const open = { maxParts: Infinity, maxKinds: Infinity, maxGap: Infinity }
  assert.deepEqual(checkSteps(m, open).map((s) => s.length), [1, 24, 24])
  // Les plafonds sont des paramètres.
  assert.ok(checkSteps(m, { maxParts: 4, maxKinds: 1 }).every((s) => s.length <= 4))
})

test('étapes : un seul bloc à chaque étape, rien ne s\'empile sans raison', () => {
  // Un mur sans plaque de base : une seule brique posée libre, puis chaque brique du premier rang
  // arrive avec la brique du second rang qui la relie au reste (checkSteps vérifie le bloc unique).
  const wall = new Builder({ name: 't' }).fill({ color: 'red', from: [0, 0, 0], size: [16, 2, 3], maxLength: 4 }).build()
  const steps = checkSteps(wall)
  assert.ok(steps[0].length <= 3 && steps[0].every((p) => p.z === 0), 'fondation : trois pièces au sol au plus')
  assert.ok(wall.placements.filter((p) => p.z === 0).length > 3)
  assert.equal(stepReport(wall).loose, steps[0].length, 'seule la fondation est posée libre')
  assert.ok(steps.slice(1).every((step) => !step.every((p) => p.z === 0)), 'aucune étape ne pose que des pièces libres au sol')
  // Une colonne étroite monte par petits lots de trois couches au plus, après la fondation ; avec maxStack 1,
  // d'une pièce par étape, chaque brique pressée sur la précédente déjà posée.
  const tower = new Builder({ name: 't' })
  for (let k = 0; k < 5; k++) tower.place('brick_2x2', 'blue', [0, 0, 3 * k])
  assert.deepEqual(checkSteps(tower.build()).map((s) => s.map((p) => p.z)), [[0], [3, 6, 9], [12]])
  assert.deepEqual(checkSteps(tower.build(), { maxStack: 1 }).map((s) => s.map((p) => p.z)), [[0], [3], [6], [9], [12]])
  // Trois piles de trois plates 1×1 côte à côte : neuf pièces sur trois couches, mais une seule étape.
  const piles = new Builder({ name: 't' }).place('brick_2x4', 'red', [0, 0, 0])
  for (let x = 0; x < 3; x++) for (let k = 0; k < 3; k++) piles.place('plate_1x1', k === 1 ? 'white' : 'black', [x, 0, 3 + k])
  assert.deepEqual(checkSteps(piles.build()).map((s) => s.length), [1, 9])
})

test('étapes : une partie du modèle est finie avant d\'entamer la suivante', () => {
  // Deux tours sur une plaque : sans parties, le montage alterne ; avec, la tour de droite (partie 1) monte d'abord.
  const towers = (grouped: boolean) => {
    const b = new Builder({ name: 't' }).place('plate_2x8', 'green', [0, 0, 0])
    for (let k = 0; k < 6; k++) for (const x of [0, 6]) b.place('brick_2x2', x ? 'red' : 'blue', [x, 0, 1 + 3 * k])
    b.place('brick_1x2', 'white', [6, 0, 19]) // sans partie : suit la tour qui la porte
    if (grouped) b.chapters((p) => (p.z === 0 ? 0 : p.color === 'white' ? undefined : p.x === 6 ? 1 : 2))
    return b.build()
  }
  const order = (m: Model) => checkSteps(m).flat().filter((p) => p.z > 0).map((p) => p.color)
  const plain = order(towers(false)), grouped = order(towers(true))
  assert.ok(plain.indexOf('blue') < plain.lastIndexOf('red') && plain.indexOf('red') < plain.lastIndexOf('blue'), 'sans parties, les deux tours montent ensemble')
  assert.deepEqual(grouped, [...Array(6).fill('red'), 'white', ...Array(6).fill('blue')])
  assert.ok(checkSteps(towers(true)).every((s) => new Set(s.filter((p) => p.z > 0).map((p) => p.x >= 6)).size <= 1), 'une étape ne mêle pas deux parties')
})

test('stepReport : taille des étapes, pièces libres, tenues par un seul tenon, accrochées par-dessous', () => {
  const m = new Builder({ name: 't' })
    .place('brick_2x4', 'red', [0, 0, 0])
    .place('brick_2x4', 'red', [4, 0, 0]) // au sol, à côté : libre tant que rien ne la relie
    .place('brick_2x4', 'blue', [2, 0, 3]) // à cheval sur les deux : quatre tenons de chaque côté
    .place('brick_1x4', 'blue', [7, 0, 3]) // ne mord que sur un tenon de la seconde
    .place('plate_1x2', 'black', [9, 0, 2]) // pendue sous le porte-à-faux de la 1×4
    .build()
  // La seconde brique au sol, flanc contre flanc avec la première, fait partie de la fondation ; la brique à cheval les relie.
  // (maxStack 1 : sans regroupement des petits lots empilés, pour lire les étapes une à une.)
  const one = { maxStack: 1 }
  assert.deepEqual(checkSteps(m, one).map((s) => s.map((p) => p.part)), [['brick_2x4', 'brick_2x4'], ['brick_2x4'], ['plate_1x2', 'brick_1x4']])
  assert.deepEqual(checkSteps(m).map((s) => s.length), [2, 1, 2], 'l\'étape qui relie la fondation reste seule')
  const r = stepReport(m, one)
  assert.deepEqual([r.steps, r.parts, r.mean, r.max, r.first], [3, 5, 1.7, 2, 2])
  assert.deepEqual([r.loose, r.singleStud, r.forced], [2, 1, 0])
  assert.ok(r.looseParts.every((n) => n.step === 1 && n.placement.z === r.ground))
  assert.deepEqual(r.singleStudParts.map((n) => [n.step, n.placement.part]), [[3, 'brick_1x4']])
  assert.deepEqual(r.hanging.map((p) => p.part), ['plate_1x2'])
  // Un modèle invalide (pièce en l'air) donne quand même des étapes : la pièce part à la fin, signalée.
  const floating = new Builder({ name: 't' }).place('brick_2x4', 'red', [0, 0, 0]).place('brick_2x4', 'red', [0, 0, 6]).build()
  assert.deepEqual(buildSteps(floating).map((s) => s.map((p) => p.z)), [[0], [6]])
  assert.equal(stepReport(floating).forced, 1)
})

/**
 * Rejoue la notice et vérifie ses règles, sur un graphe des tenons recalculé ici :
 * chaque pièce posée une fois, plafonds tenus, première étape de trois pièces au plus, étape groupée ;
 * le montage reste d'un seul bloc à chaque étape ; une pièce accrochée par-dessous n'arrive jamais avant
 * celle qui la tient ; rien ne se pose avant une pièce située plus bas dans sa colonne, ni avec elle
 * sauf une pièce à cheval qui l'amène ; les pièces à étape imposée viennent après toutes les autres.
 */
function checkSteps(m: Model, opts: StepOptions = {}, table = false) {
  if (m.forms?.length) {
    // Par formes : chacune suit les règles pour elle-même ; ensemble, elles posent chaque pièce une fois.
    const stages = buildStages(m, opts)
    for (const s of stages) if (s.kind === 'form') checkSteps(s.model!, { ...FORM_STEPS, ...opts }, true)
    const all = stages.flatMap((s) => s.source.flat())
    assert.equal(all.length, m.placements.length, 'pièce oubliée ou posée deux fois')
    assert.equal(new Set(all).size, all.length, 'pièce posée deux fois')
    const steps = buildSteps(m, opts)
    assert.deepEqual(steps, stages.flatMap((s) => s.source))
    return steps
  }
  const { maxParts = 10, maxKinds = 5, maxGap = 3, maxStack = 3, maxStackParts = 6 } = opts
  const P = m.placements
  const key = (x: number, y: number, z: number) => `${x},${y},${z}`
  const studs = new Map<string, number>()
  P.forEach((p, i) => {
    const part = findPart(p.part)!
    for (const [a, b] of studCells(part, p.rot)) studs.set(key(p.x + a, p.y + b, p.z + part.h), i)
  })
  const lower: Set<number>[] = P.map(() => new Set())
  const adj: Set<number>[] = P.map(() => new Set())
  P.forEach((p, i) => {
    for (const [dx, dy] of underCells(findPart(p.part)!, p.rot)) {
      const u = studs.get(key(p.x + dx, p.y + dy, p.z))
      if (u !== undefined && u !== i) { lower[i].add(u); adj[u].add(i); adj[i].add(u) }
    }
  })
  const box = P.map((p) => {
    const fp = footprint(findPart(p.part)!, p.rot)
    return [p.x, p.y, p.x + fp.w - 1, p.y + fp.d - 1]
  })
  const overlap = (a: number[], b: number[]) => a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3]
  const gap = (a: number[], b: number[]) => Math.max(a[0] - b[2], b[0] - a[2], a[1] - b[3], b[1] - a[3], 0)
  const ground = Math.min(...P.filter((p) => p.z >= 0).map((p) => p.z)) // hors pièces suspendues (z < 0)
  const free = (i: number) => P[i].step === undefined
  const hangs = (i: number) => free(i) && P[i].z !== ground && lower[i].size === 0
  const name = (i: number) => `${P[i].part} en [${P[i].x},${P[i].y},${P[i].z}]`

  // Ordre écrit dans le modèle : tout tient d'un bloc dès la première étape, et une pile de même emprise compte pour une pièce.
  const imposed = P.every((p) => p.order !== undefined)
  const size = (step: Model['placements']) => (imposed ? new Set(step.map((p) => box[index.get(p)!].join())).size : step.length)

  const steps = buildSteps(m, opts)
  const index = new Map(P.map((p, i) => [p, i]))
  const at = P.map(() => -1)
  steps.forEach((step, s) => {
    for (const p of step) {
      assert.equal(at[index.get(p)!], -1, `${name(index.get(p)!)} posée deux fois`)
      at[index.get(p)!] = s
    }
    assert.ok(size(step) <= (s ? maxParts : imposed ? 5 : Math.min(3, maxParts)), `étape ${s + 1} : ${step.length} pièces`)
    // Le montage reste d'un seul bloc : tout ce qui est posé se tient par les tenons.
    const built = P.flatMap((_, i) => (free(i) && at[i] >= 0 ? [i] : []))
    const seen = new Set(built.slice(0, 1))
    const todo = [...seen]
    while (todo.length) for (const n of adj[todo.pop()!]) if (at[n] >= 0 && free(n) && !seen.has(n)) { seen.add(n); todo.push(n) }
    // Une forme se monte à plat : ce qui n'est pas encore relié attend posé sur la table, et le lot est entier à la fin.
    if (table && !imposed && s < steps.length - 1) for (const i of built) if (!seen.has(i) && P[i].z === ground) {
      seen.add(i)
      for (const near = [i]; near.length;) for (const n of adj[near.pop()!]) if (at[n] >= 0 && !seen.has(n)) { seen.add(n); near.push(n) }
    }
    // La fondation fait exception : jusqu'à trois pièces au sol, flanc contre flanc, que l'étape 2 relie.
    // … ou bien elles s'emboîtent déjà entre elles.
    const linked = (ids: number[]) => { const seen = new Set([ids[0]]); for (const i of seen) for (const n of adj[i]) if (ids.includes(n)) seen.add(n); return seen.size === ids.length }
    if (s === 0 && step.length > 1 && linked(step.map((p) => index.get(p)!))) assert.ok(step.length <= (imposed ? 5 : 3))
    else if (s === 0 && step.length > 1) {
      const ids = step.map((p) => index.get(p)!)
      assert.ok(ids.every((i) => P[i].z === ground), 'fondation : des pièces au sol')
      const side = (a: number[], b: number[]) => { const dx = Math.max(a[0] - b[2], b[0] - a[2]), dy = Math.max(a[1] - b[3], b[1] - a[3]); return (dx === 1 && dy <= 0) || (dy === 1 && dx <= 0) }
      assert.ok(ids.every((i) => ids.some((n) => n !== i && side(box[i], box[n]))), 'fondation : pièces flanc contre flanc')
    } else if (free(index.get(step[0])!)) assert.equal(seen.size, built.length, `étape ${s + 1} : le montage est en ${built.length - seen.size + 1} morceaux au moins`)
    assert.ok(new Set(step.map((p) => `${p.part}|${p.color}`)).size <= maxKinds, `étape ${s + 1} : trop de références`)
    for (const p of step) {
      const rest = step.filter((q) => q !== p).map((q) => box[index.get(q)!])
      if (!rest.length) continue
      const around = [Math.min(...rest.map((r) => r[0])), Math.min(...rest.map((r) => r[1])), Math.max(...rest.map((r) => r[2])), Math.max(...rest.map((r) => r[3]))]
      assert.ok(gap(box[index.get(p)!], around) <= maxGap, `étape ${s + 1} : ${name(index.get(p)!)} à l'écart`)
    }
  })
  assert.ok(at.every((s) => s >= 0), 'pièce oubliée')
  const lastFree = Math.max(-1, ...P.flatMap((_, i) => (free(i) ? [at[i]] : [])))
  P.forEach((p, i) => {
    const where = `étape ${at[i] + 1}, ${name(i)}`
    if (!free(i)) {
      assert.ok(at[i] > lastFree, `${where} : étape imposée, mais posée avant la fin du reste`)
      assert.ok([...adj[i]].some((n) => at[n] <= at[i]), `${where} : rien ne la tient`)
      return
    }
    if (hangs(i)) assert.ok([...adj[i]].some((n) => at[n] <= at[i]), `${where} : accrochée par-dessous, posée avant la pièce qui la tient`)
    else assert.ok(at[i] === 0 || [...adj[i]].some((n) => at[n] <= at[i]), `${where} : rien ne la tient`)
    // Rien ne se glisse sous une pièce déjà posée. Une pièce n'arrive avec ce qu'elle couvre que si elle
    // est à cheval : ce qu'elle amène dessous ne tenait à rien de déjà monté.
    P.forEach((q, j) => {
      if (!(free(j) && !hangs(j) && q.z < p.z && overlap(box[i], box[j]))) return
      assert.ok(at[j] <= at[i], `${where} : posée avant ${name(j)}, qui est dessous`)
      if (at[j] === at[i]) {
        const alone = [...lower[j]].some((n) => at[n] < at[j]) && P.every((r, k) => !(free(k) && !hangs(k) && r.z < q.z && overlap(box[j], box[k])) || at[k] < at[j])
        // … ou si l'étape est un petit lot empilé (une colonne étroite qui monte) : peu de pièces, peu de couches.
        // … ou si le lot est au même niveau à une ou deux pièces près.
        const mates = P.flatMap((_, k) => (at[k] === at[i] && !hangs(k) ? [k] : []))
        const perLevel = new Map<number, number>()
        for (const k of mates) perLevel.set(P[k].z, (perLevel.get(P[k].z) ?? 0) + 1)
        // … ou si la pièce est une plate en pile sur une plate de même emprise.
        const pile = findPart(p.part)!.h === 1 && findPart(q.part)!.h === 1 && box[i].every((v, k) => v === box[j][k])
        const small = maxStack > 1 && (mates.length <= maxStackParts || mates.length - Math.max(...perLevel.values()) <= 2 || pile)
        assert.ok(!alone || small, `${where} : empilée dans la même étape sur ${name(j)}, qui se posait seule`)
      }
    })
  })
  return steps
}

test('pente inversée : seule la rangée pleine s\'accroche, un tenon sous le porte-à-faux est une collision', () => {
  const ok = new Builder({ name: 't' })
    .place('brick_2x2', 'red', [1, 0, 0])
    .place('slope_45_2x2_inv', 'red', [0, 0, 3], 270) // porte-à-faux en x = 0, rangée pleine en x = 1
    .place('brick_2x4', 'red', [0, 0, 6])
  const r = validate(ok.build())
  assert.equal(r.ok, true, JSON.stringify(r.errors))
  const ko = new Builder({ name: 't' })
    .place('brick_2x4', 'red', [0, 0, 0])
    .place('slope_45_2x2_inv', 'red', [0, 0, 3], 270)
  assert.deepEqual(codes(validate(ko.build()).errors), ['collision', 'collision'])
})

test('pièces suspendues sous le sol : étape imposée, posées en dernier, signalées', () => {
  assert.throws(() => new Builder({ name: 't' }).place('brick_2x2', 'red', [0, 0, -3]), /sous le sol/)
  const m = new Builder({ name: 't' })
    .place('brick_2x4', 'red', [0, 0, 0])
    .place('brick_2x4', 'red', [0, 0, 3])
    .place('brick_2x2', 'dark_gray', [1, 0, -3], 0, 99)
    .place('brick_2x2', 'dark_gray', [1, 0, -6], 0, 99)
    .build()
  const r = validate(m)
  assert.equal(r.ok, true, JSON.stringify(r.errors))
  assert.deepEqual(codes(r.warnings), ['suspended'])
  // L'accessoire vient après tout le reste, d'un bloc : c'est un sous-ensemble que l'on clipse dessous.
  const steps = checkSteps(m)
  assert.deepEqual(steps.map((s) => s.map((p) => p.z)), [[0], [3], [-6, -3]])
  assert.ok(steps.at(-1)!.every((p) => p.step === 99))
  assert.equal(stepReport(m).loose, 1)
  const noStep = { ...m, placements: m.placements.map(({ step: _s, ...p }) => p) }
  assert.deepEqual(codes(validate(noStep).errors), ['below-ground', 'below-ground'])
})

test('les modèles d\'exemple sont valides', async () => {
  for (const file of ['models/petite-maison.model.ts', 'models/exemple-tour.json', 'models/eurasier.model.ts', 'models/eurasier-lune.model.ts']) {
    const r = validate(await loadModel(new URL(`../${file}`, import.meta.url).pathname))
    assert.equal(r.ok, true, `${file}: ${JSON.stringify(r.errors)}`)
    const m = await loadModel(new URL(`../${file}`, import.meta.url).pathname)
    checkSteps(m) // une étape ne pose rien que le montage ne tienne déjà
    assert.equal(stepReport(m).forced, 0, `${file} : aucun ordre de montage propre`)
    // Seuls de petits détails s'accrochent par-dessous (une langue, des griffes) : des plates ou une 1×1, trois au plus.
    const hanging = (r.warnings.find((w) => w.code === 'hanging')?.parts ?? []).map((i) => m.placements[i].part)
    assert.ok(hanging.length <= 3 && hanging.every((part) => part.startsWith('plate_') || part === 'brick_1x1'), `${file} : pièces accrochées par-dessous : ${hanging.join(', ')}`)
  }
})

test('notice secrète : ni le nom ni l\'image du résultat avant la page de fin', () => {
  const line = { key: 'brick_2x4|red', qty: 2, label: '2×4', colorName: 'Red' }
  const data: NoticeData = {
    name: 'Chien mystère', secret: true, parts: 4, size: { cm: [3, 2, 2] }, final: 'data:image/jpeg;base64,FINAL',
    steps: [1, 2, 3].map((n) => ({ n, image: `data:image/jpeg;base64,STEP${n}`, lines: [line], view: 0, turned: false, under: n === 3 })),
    lots: [line], thumbs: { [line.key]: { image: 'data:image/png;base64,THUMB', w: 40, h: 30, scale: 1 } },
  }
  const html = noticeHtml(data)
  const last = html.indexOf('STEP3')
  assert.ok(last > 0 && html.indexOf('STEP1') < html.indexOf('STEP2') && html.indexOf('STEP2') < last, 'les étapes dans l\'ordre')
  assert.ok(html.indexOf('Chien mystère') > last, 'le nom vient après la dernière étape')
  assert.ok(html.indexOf('FINAL') > last, 'l\'image du résultat vient après la dernière étape')
  assert.ok(html.indexOf('Inventaire') > html.indexOf('FINAL'), 'l\'inventaire vient après le résultat')
  assert.equal(html.split('FINAL').length, 2, 'le résultat n\'est montré qu\'une fois')
  // Sans secret, la couverture montre et nomme le modèle.
  const open = noticeHtml({ ...data, secret: false })
  assert.ok(open.indexOf('Chien mystère') < open.indexOf('STEP1') && open.indexOf('FINAL') < open.indexOf('STEP1'))
})

test('fusion et redécoupage : même volume, moins de petites pièces, rien de défait', async () => {
  const { mergeParts, retile } = await import('../src/merge.ts')
  const cells = (ps: Model['placements']) => ps.flatMap((p) => {
    const part = findPart(p.part)!, f = footprint(part, p.rot)
    const out: string[] = []
    for (let x = p.x; x < p.x + f.w; x++) for (let y = p.y; y < p.y + f.d; y++) for (let z = p.z; z < p.z + part.h; z++) out.push(`${x},${y},${z},${p.color}`)
    return out
  }).sort().join(' ')
  // Deux 1×2 bout à bout : une 1×4. Une autre couleur ou une étape imposée ne fusionne pas.
  const row = new Builder({ name: 'rang' }).place('brick_1x2', 'red', [0, 0, 0]).place('brick_1x2', 'red', [2, 0, 0]).place('brick_1x2', 'blue', [4, 0, 0]).build()
  const merged = mergeParts(row.placements)
  assert.deepEqual(merged.placements.map((p) => p.part), ['brick_1x4', 'brick_1x2'])
  assert.equal(cells(merged.placements), cells(row.placements))
  // Une 1×1 au bout d'une 1×4 (la 1×5 n'existe pas) : redécoupées en 1×2 et 1×3, posées sur la même base.
  const b = new Builder({ name: 'bout' }).place('brick_2x6', 'red', [0, 0, 0]).place('brick_1x4', 'red', [0, 0, 3]).place('brick_1x1', 'red', [4, 0, 3])
  const model = b.build()
  const cut = retile(model.placements)
  assert.equal(cut.changed, 1)
  assert.deepEqual(cut.placements.map((p) => p.part).sort(), ['brick_1x2', 'brick_1x3', 'brick_2x6'])
  assert.equal(cells(cut.placements), cells(model.placements))
  assert.ok(validate({ ...model, placements: cut.placements }).ok)
  // Un redécoupage qui déferait une liaison est refusé : la 1×4 du haut tient seule les deux moitiés du bas.
  const bridge = new Builder({ name: 'pont' }).place('brick_1x2', 'red', [0, 0, 0]).place('brick_1x3', 'red', [2, 0, 0]).place('brick_1x4', 'red', [0, 0, 3]).place('brick_1x1', 'red', [4, 0, 3]).build()
  const kept = retile(bridge.placements)
  assert.ok(validate({ ...bridge, placements: kept.placements }).ok)
  assert.equal(validate({ ...bridge, placements: kept.placements }).stats.assemblies, 1)
})

test('évidement : seules des pièces cachées partent, le reste garde son appui et ses liaisons', async () => {
  const { hollow, visible } = await import('../src/hollow.ts')
  // Un bloc de 6×6 sur 5 rangs : un fond, trois rangs de murs autour d'un cœur posé à part, un couvercle.
  const b = new Builder({ name: 'bloc' })
  b.fill({ color: 'red', from: [0, 0, 0], size: [6, 6, 1] })
  b.fill({ color: 'red', from: [0, 0, 3], size: [6, 6, 3], hollow: true })
  b.fill({ color: 'red', from: [1, 1, 3], size: [4, 4, 3] })
  b.fill({ color: 'red', from: [0, 0, 12], size: [6, 6, 1] })
  const model = b.build()
  const seen = visible(model.placements)
  assert.ok(seen.some((v) => !v), 'le bloc a un cœur caché')
  const out = hollow(model.placements)
  assert.ok(out.removed > 0)
  // Tout ce qui se voyait est encore là, et rien de nouveau n'apparaît.
  const left = new Set(out.placements.map((p) => `${p.part}|${p.x},${p.y},${p.z}|${p.rot}`))
  model.placements.forEach((p, i) => { if (seen[i]) assert.ok(left.has(`${p.part}|${p.x},${p.y},${p.z}|${p.rot}`)) })
  assert.equal(visible(out.placements).filter(Boolean).length, seen.filter(Boolean).length)
  const light = { ...model, placements: out.placements }
  const report = validate(light)
  assert.ok(report.ok)
  assert.equal(report.stats.assemblies, 1)
  assert.deepEqual(report.warnings.map((w) => w.code).filter((c) => ['weak-link', 'hanging'].includes(c)), [])
  assert.equal(stepReport(light).forced, 0)
  // Contre un mur, le dos compte comme caché : on peut retirer davantage.
  assert.ok(visible(model.placements, { wall: '+y' }).filter(Boolean).length < seen.filter(Boolean).length)
  // `keep` protège des pièces.
  assert.equal(hollow(model.placements, { keep: () => true }).removed, 0)
})

test('rework : les pièces retravaillées sont reposées avec les garde-fous de place', () => {
  const b = new Builder({ name: 'reprise' }).place('brick_2x4', 'red', [0, 0, 0]).place('brick_1x2', 'red', [0, 0, 3]).place('brick_1x2', 'red', [2, 0, 3])
  b.rework((ps) => ps.filter((p) => p.x !== 2 || p.z === 0))
  assert.equal(b.build().placements.length, 2)
  b.place('brick_1x2', 'blue', [2, 0, 3]) // la place est libre de nouveau
  assert.throws(() => b.rework((ps) => [...ps, { part: 'brick_1x1', color: 'red', x: 0, y: 0, z: 0, rot: 0 }]), BuildError)
})

test('formes : chacune à part, à l\'envers si besoin, puis clipsée ; le modèle fini ne change pas', () => {
  const b = new Builder({ name: 'coupe' })
  // Une coupe qui s'évase (3 rangs), un bloc par-dessus, une tuile à la fin.
  b.place('brick_2x2', 'red', [2, 0, 0]).place('brick_2x4', 'red', [0, 0, 3], 0).place('brick_2x2', 'red', [4, 0, 3])
    .place('brick_2x6', 'tan', [0, 0, 6]).place('slope_45_2x2_inv', 'red', [6, 0, 6])
  b.place('brick_2x4', 'blue', [0, 0, 9]).place('brick_2x2', 'blue', [4, 0, 9]).place('brick_2x4', 'blue', [1, 0, 12])
  b.place('tile_2x2', 'white', [6, 0, 9])
  const plain = b.build()
  const m = b.forms([{ id: 1, name: 'Forme A', flip: true }, { id: 2, name: 'Forme B' }], (p) => (p.color === 'blue' ? 2 : p.color === 'white' ? undefined : 1)).build()
  const stages = buildStages(m)
  assert.deepEqual(stages.map((s) => s.kind), ['form', 'form', 'join', 'finish'])
  assert.equal(stages[2].studs, 12)
  assert.deepEqual(new Set(buildSteps(m).flat()), new Set(m.placements), 'chaque pièce posée une fois')
  assert.equal(stages[0].source[0].every((p) => p.z === 6), true, 'à l\'envers : le rang du haut se pose le premier')
  const r = stepReport(m)
  assert.equal(r.forced, 0)
  assert.equal(r.steps, buildSteps(m).length)
  assert.equal(r.joins!.length, 1)
  assert.deepEqual([bom(m), validate(m).stats.parts], [bom(plain), validate(plain).stats.parts])
  // Les lignes LDraw du modèle fini sont celles du modèle d'un seul tenant.
  const lines = (model: Model) => toLDraw(model).split('\n').filter((l) => l.startsWith('1 ')).sort()
  assert.deepEqual(lines(m), lines(plain))
  assert.throws(() => buildStages({ ...m, forms: [{ id: 2, name: 'B' }, { id: 1, name: 'A' }] }), /déjà couverte/)
})

test('pièce à l\'envers : tenons et creux échangés, demi-tour autour de x dans le fichier LDraw', () => {
  const up = findPart('slope_45_2x2')!, down = findPart('slope_45_2x2~')!
  assert.equal(down.id, up.id)
  assert.equal(studCells(down, 0).length, underCells(up, 0).length)
  assert.equal(underCells(down, 0).length, studCells(up, 0).length)
  for (const rot of [0, 90, 180, 270] as const) {
    const p = { part: 'slope_45_2x2', color: 'red', x: 3, y: 1, z: 6, rot }
    const fp = footprint(up, rot)
    const q = { ...p, part: 'slope_45_2x2~', y: -p.y - fp.d, z: -p.z - up.h, rot: ((360 - rot) % 360) as typeof rot }
    const a = placementLine(p).split(' ').slice(2, 14).map(Number), c = placementLine(q).split(' ').slice(2, 14).map(Number)
    const sign = [1, -1, -1, 1, 1, 1, -1, -1, -1, -1, -1, -1]
    c.forEach((v, i) => assert.ok(Math.abs(v - sign[i] * a[i]) < 1e-6, `rot ${rot}, terme ${i}`))
    // Les tenons de l'une sont les creux de l'autre, à la même place dans l'espace.
    const cells = (list: [number, number][], y: number, m: number) => list.map(([i, j]) => `${p.x + i},${m * (y + j) - (m < 0 ? 1 : 0)}`).sort()
    assert.deepEqual(cells(studCells(up, rot), p.y, 1), cells(underCells(down, q.rot), q.y, -1))
  }
})

test('croissant de lune : rien n\'est jamais posé libre pendant le montage', async () => {
  const m = await loadModel('models/eurasier-lune.model.ts')
  for (const stage of buildStages(m)) {
    if (stage.kind !== 'form') continue
    const pieces = stage.steps.flat()
    // Qui se clipse sur qui : tenons d'une pièce sous les creux de l'autre.
    const studs = new Map<string, number>()
    pieces.forEach((p, i) => { const part = findPart(p.part)!; for (const [a, b] of studCells(part, p.rot)) studs.set(`${p.x + a},${p.y + b},${p.z + part.h}`, i) })
    const low = pieces.map((p) => new Set(underCells(findPart(p.part)!, p.rot).flatMap(([a, b]) => studs.get(`${p.x + a},${p.y + b},${p.z}`) ?? [])))
    const at = new Map(stage.steps.flatMap((step, k) => step.map((p) => [p, k] as const)))
    const step = pieces.map((p) => at.get(p)!)
    for (let k = 0; k < stage.steps.length; k++) {
      const here = pieces.flatMap((_, i) => (step[i] <= k ? [i] : []))
      const seen = new Set(here.slice(0, 1)), todo = here.slice(0, 1)
      while (todo.length) { const i = todo.pop()!; for (const j of here) if (!seen.has(j) && (low[i].has(j) || low[j].has(i))) { seen.add(j); todo.push(j) } }
      assert.equal(seen.size, here.length, `${stage.form!.name}, étape ${k + 1} : ${here.length - seen.size} pièce(s) libre(s)`)
    }
    // Une pièce sans rien dessous arrive avec celle qui la coiffe, jamais par-dessous une fois l'autre en place.
    pieces.forEach((p, i) => { if (!low[i].size && step[i] > 0) assert.ok(!pieces.some((_, j) => low[j].has(i) && step[j] < step[i]), `${stage.form!.name} : ${p.part} en ${p.x},${p.y},${p.z} se clipserait par-dessous`) })
  }
})
