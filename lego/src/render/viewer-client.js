// Code client de la visionneuse 3D (empaqueté par esbuild dans viewer.html).
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { LDrawLoader } from 'three/addons/loaders/LDrawLoader.js'
import { LDrawConditionalLineMaterial } from 'three/addons/materials/LDrawConditionalLineMaterial.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

const text = (id) => document.getElementById(id).textContent
const meta = JSON.parse(text('meta'))
const params = new URLSearchParams(location.search)
const shot = params.has('shot')
if (shot) document.body.classList.add('shot')

const canvas = document.getElementById('view')
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true })
renderer.setPixelRatio(shot ? 1 : Math.min(devicePixelRatio, 2))
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.05

const scene = new THREE.Scene()
scene.background = new THREE.Color(shot ? 0xffffff : 0xeef1f5)
const pmrem = new THREE.PMREMGenerator(renderer)
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
const sun = new THREE.DirectionalLight(0xffffff, 1.6)
scene.add(sun)
// Lumière d'appoint venue du sol : sans elle, le dessous des surplombs et des pentes inversées est presque noir.
const ambient = new THREE.HemisphereLight(0xffffff, 0xf0f0f0, 1.1)
scene.add(ambient)

const camera = new THREE.PerspectiveCamera(28, 1, 1, 100000)
const controls = new OrbitControls(camera, canvas)
controls.enableDamping = true

let model = null
let radius = 100
const center = new THREE.Vector3()
let viewName = 'iso'
// Accessoire amovible (pièces à étape imposée, sous le modèle) : attaché, détaché ou montré seul.
const ACC_MODES = ['attaché', 'détaché', 'seul']
const accSteps = new Set(meta.accessory ?? [])
let accessory = null // groupe des pièces de l'accessoire
let accMode = 0
let shownStep = 1
let focused = 0

const VIEWS = { iso: [35, 28], back: [215, 28], left: [-55, 28], top: [0.01, 89.9], front: [0, 8], side: [90, 8] }
function setView(name) {
  // Un nom de vue, ou un angle libre « azimut_élévation » en degrés (ex. 130_20) pour inspecter un détail.
  const free = /^(-?\d+(?:\.\d+)?)_(-?\d+(?:\.\d+)?)$/.exec(name)
  viewName = free || VIEWS[name] ? name : 'iso'
  const [az, el] = free ? [Number(free[1]), Number(free[2])] : VIEWS[viewName]
  const a = THREE.MathUtils.degToRad(az)
  const e = THREE.MathUtils.degToRad(el)
  const dist = (radius / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2))) * 1.08
  camera.position.set(
    center.x + dist * Math.cos(e) * Math.sin(a),
    center.y + dist * Math.sin(e),
    center.z + dist * Math.cos(e) * Math.cos(a),
  )
  camera.near = dist / 100
  camera.far = dist * 10
  camera.updateProjectionMatrix()
  controls.target.copy(center)
  controls.update()
  if (el > 60) {
    // Vue de dessus : lumière rasante venue du haut de l'image, reflets du décor atténués,
    // sinon le dessus brillant des pièces renvoie tout vers l'objectif et délave les couleurs.
    sun.position.set(center.x - dist * 0.55, center.y + dist * 0.6, center.z - dist * 0.6)
    scene.environmentIntensity = 0.38
    sun.intensity = 1.6
    ambient.intensity = 1.1
  } else {
    // Reflets du décor atténués ici aussi : une pente à 45° vue de face renvoie le plafond lumineux
    // vers l'objectif et paraît presque blanche, ce qui fausse la lecture des couleurs.
    sun.position.copy(camera.position).add(new THREE.Vector3(radius, radius * 2, 0))
    // Beaucoup de lumière diffuse, peu de soleil : une pente inversée reste de la couleur des briques
    // voisines au lieu de virer au brun, ce qui se lisait à tort comme des taches.
    scene.environmentIntensity = 0.5
    sun.intensity = 0.8
    ambient.intensity = 1.6
  }
  if (notice) {
    // Notice : presque plus de reflets, les couleurs doivent se reconnaître d'une image à l'autre.
    scene.environmentIntensity = 0.2
    ambient.intensity = 1.9
  }
}

function setStep(n) {
  if (!model) return
  const total = meta.steps.length
  const step = Math.max(1, Math.min(total, n))
  shownStep = step
  const alone = ACC_MODES[accMode] === 'seul'
  model.traverse((c) => {
    if (c === model || !c.isGroup || c.userData.buildingStep === undefined) return
    const acc = accSteps.has(c.userData.buildingStep)
    // Seul, l'accessoire se montre entier ; sinon chaque pièce apparaît à son étape.
    // Par formes : pendant qu'une forme se monte, on ne voit qu'elle ; à l'assemblage, tout ce qui est réuni.
    const at = c.userData.buildingStep, stage = meta.stages?.[step - 1]
    c.visible = alone ? acc : at < step && (!stage || (stage.from !== undefined ? at >= stage.from - 1 : true))
  })
  // Une forme se cadre seule ; montée à l'envers, elle se retourne pendant ses étapes, comme dans les mains.
  const now = meta.stages?.[step - 1], focus = !alone && now?.from !== undefined ? now.from : 0
  if (focus !== focused) {
    focused = focus
    model.rotation.x = focus && now.flip ? 0 : Math.PI
    model.updateMatrixWorld(true)
    frame(model, focus ? (at) => at >= now.from - 1 && at < now.to : null)
    setView(viewName)
  }
  const ui = document.getElementById('step')
  if (ui) {
    ui.value = step
    document.getElementById('stepLabel').textContent = `Étape ${step} / ${total}${meta.stages ? ` · ${meta.stages[step - 1].name}` : ''}`
    document.getElementById('stepParts').innerHTML = meta.steps[step - 1]
      .map((l) => `<li><span class="sw" style="background:${l.hex}"></span>${l.qty} × ${l.name} <em>${l.colorName}</em></li>`)
      .join('')
  }
}

/** Cadre la vue sur l'objet donné (le modèle entier, ou l'accessoire seul). */
function frame(object, only) {
  const box = new THREE.Box3()
  if (!only) box.setFromObject(object)
  else object.traverse((c) => { if (c !== object && c.isGroup && c.userData.buildingStep !== undefined && only(c.userData.buildingStep)) box.expandByObject(c) })
  box.getCenter(center)
  radius = box.getSize(new THREE.Vector3()).length() / 2
}

function setAccessory(mode) {
  if (!accessory) return
  accMode = ((mode % ACC_MODES.length) + ACC_MODES.length) % ACC_MODES.length
  const name = ACC_MODES[accMode]
  // Détaché : l'accessoire descend de quatre briques sous son point d'accroche (LDraw : +Y vers le bas).
  accessory.position.y = name === 'détaché' ? 96 : 0
  accessory.updateMatrixWorld(true)
  setStep(name === 'attaché' ? shownStep : meta.steps.length)
  frame(name === 'seul' ? accessory : model)
  setView(viewName)
  const ui = document.getElementById('acc')
  if (ui) ui.textContent = `Accessoire : ${name}`
}

// ------------------------------------------------------------------ annotations
// Des traits à main levée par-dessus la vue, pour montrer un endroit du modèle. Ils appartiennent au point de
// vue où ils ont été tracés : la vue est figée pendant qu'on dessine, et ils s'effacent dès qu'on la retourne.
// L'image exportée porte l'angle de vue et l'étape, pour retrouver exactement le même cadrage (?shot=az_el).
const ink = document.getElementById('ink')
const INKS = ['#e4002b', '#0057ff', '#111111', '#ffffff']
const strokes = [] // { color, pts: [[u, v], ...] }, en fractions de la largeur et de la hauteur de la vue
let inkColor = INKS[0]
let stroke = null // le trait en cours
let drawing = false

function viewAngles() {
  const d = camera.position.clone().sub(controls.target)
  const deg = (r) => Math.round(THREE.MathUtils.radToDeg(r))
  return [deg(Math.atan2(d.x, d.z)), deg(Math.asin(d.y / d.length()))]
}
const caption = () => `vue ${viewAngles().join('_')} · étape ${shownStep}/${meta.steps.length}`

/** Trace les traits dans un contexte 2D de w × h pixels ; k = pixels par pixel CSS. */
function paintStrokes(ctx, w, h, k) {
  ctx.lineCap = ctx.lineJoin = 'round'
  for (const s of strokes) {
    // Un liseré de l'autre valeur sous le trait : il reste lisible sur le clair comme sur le sombre.
    for (const [width, color] of [[7 * k, s.color === '#ffffff' ? '#111111' : '#ffffff'], [4 * k, s.color]]) {
      ctx.strokeStyle = ctx.fillStyle = color
      ctx.lineWidth = width
      ctx.beginPath()
      if (s.pts.length === 1) ctx.arc(s.pts[0][0] * w, s.pts[0][1] * h, width / 2, 0, Math.PI * 2), ctx.fill()
      else {
        s.pts.forEach(([u, v], i) => (i ? ctx.lineTo(u * w, v * h) : ctx.moveTo(u * w, v * h)))
        ctx.stroke()
      }
    }
  }
}
function paintInk() {
  if (!ink) return
  const k = Math.min(devicePixelRatio, 2)
  const w = Math.round(ink.clientWidth * k)
  const h = Math.round(ink.clientHeight * k)
  if (ink.width !== w || ink.height !== h) { ink.width = w; ink.height = h }
  const ctx = ink.getContext('2d')
  ctx.clearRect(0, 0, w, h)
  paintStrokes(ctx, w, h, k)
}
function setDrawing(on) {
  drawing = on
  controls.enabled = !on
  document.body.classList.toggle('drawing', on)
  document.getElementById('pen').setAttribute('aria-pressed', String(on))
  document.getElementById('pen').textContent = on ? 'Tourner' : 'Dessiner'
  document.getElementById('drawTools').hidden = !on && !strokes.length
}
function clearInk() {
  strokes.length = 0
  stroke = null
  paintInk()
  if (!drawing) document.getElementById('drawTools').hidden = true
}
/** L'image de la vue avec ses traits, et une légende en bas : angle de vue et étape. */
async function inkImage() {
  renderer.render(scene, camera)
  const w = canvas.width
  const h = canvas.height
  const k = w / canvas.clientWidth
  const band = Math.round(26 * k)
  const out = document.createElement('canvas')
  out.width = w
  out.height = h + band
  const ctx = out.getContext('2d')
  ctx.drawImage(canvas, 0, 0)
  paintStrokes(ctx, w, h, k)
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, h, w, band)
  ctx.fillStyle = '#1c2530'
  ctx.font = `${Math.round(14 * k)}px system-ui, sans-serif`
  ctx.textBaseline = 'middle'
  ctx.fillText(`${meta.name} — ${caption()}`, 10 * k, h + band / 2)
  return new Promise((resolve) => out.toBlob(resolve, 'image/png'))
}
async function saveInk() {
  const blob = await inkImage()
  const name = `annotation-${viewAngles().join('_')}.png`
  const file = new File([blob], name, { type: 'image/png' })
  // Sur téléphone, la feuille de partage permet d'enregistrer l'image ou de l'envoyer directement.
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return } catch (e) { if (e?.name === 'AbortError') return }
  }
  const box = document.getElementById('shotBox')
  const url = URL.createObjectURL(blob)
  box.querySelector('img').src = url
  const link = document.getElementById('shotLink')
  link.href = url
  link.download = name
  box.hidden = false
}
function setupInk() {
  const inks = document.getElementById('inks')
  for (const c of INKS) {
    const b = document.createElement('button')
    b.style.background = c
    b.title = 'Couleur du trait'
    b.setAttribute('aria-pressed', String(c === inkColor))
    b.onclick = () => { inkColor = c; for (const o of inks.children) o.setAttribute('aria-pressed', String(o === b)) }
    inks.append(b)
  }
  const at = (e) => { const r = ink.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height] }
  ink.addEventListener('pointerdown', (e) => {
    if (!drawing || stroke) return
    ink.setPointerCapture(e.pointerId)
    stroke = { color: inkColor, pts: [at(e)], id: e.pointerId }
    strokes.push(stroke)
    paintInk()
  })
  ink.addEventListener('pointermove', (e) => {
    if (!stroke || e.pointerId !== stroke.id) return
    for (const c of e.getCoalescedEvents?.() ?? [e]) stroke.pts.push(at(c))
    paintInk()
  })
  const end = (e) => { if (stroke && e.pointerId === stroke.id) stroke = null }
  ink.addEventListener('pointerup', end)
  ink.addEventListener('pointercancel', end)
  document.getElementById('pen').onclick = () => setDrawing(!drawing)
  document.getElementById('undo').onclick = () => { strokes.pop(); stroke = null; paintInk() }
  document.getElementById('wipe').onclick = clearInk
  document.getElementById('save').onclick = saveInk
  document.getElementById('shotClose').onclick = () => {
    const box = document.getElementById('shotBox')
    URL.revokeObjectURL(box.querySelector('img').src)
    box.hidden = true
  }
  // Retourner la vue rend les traits faux : ils partent avec.
  controls.addEventListener('start', () => { if (strokes.length) clearInk() })
}

function resize() {
  const w = canvas.clientWidth
  const h = canvas.clientHeight
  if (ink && strokes.length && Math.round(ink.clientWidth * Math.min(devicePixelRatio, 2)) !== ink.width) paintInk() // la fenêtre a changé de taille
  if (canvas.width !== w || canvas.height !== h) {
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  }
}

async function main() {
  const loader = new LDrawLoader()
  loader.setConditionalLineMaterial(LDrawConditionalLineMaterial)
  loader.smoothNormals = true
  // Les couleurs sont dans la page : on les sert au chargeur sans requête réseau.
  // (Certains aperçus intégrés interceptent fetch et refusent les URL blob.)
  const realFetch = globalThis.fetch
  globalThis.fetch = async () => new Response(text('ldconfig'), { status: 200 })
  try {
    await loader.preloadMaterials('https://brickforge.invalid/ldconfig.ldr') // adresse factice, jamais appelée
  } finally {
    globalThis.fetch = realFetch
  }
  model = await new Promise((resolve, reject) => loader.parse(text('model'), resolve, reject))
  model.rotation.x = Math.PI // LDraw : -Y vers le haut
  // Les étapes sans pièce (l'assemblage d'une forme) n'existent pas dans le fichier LDraw : on rend à chaque pièce son vrai rang.
  if (meta.at) model.traverse((c) => { if (c.isGroup && c.userData.buildingStep !== undefined) c.userData.buildingStep = meta.at[c.userData.buildingStep] ?? c.userData.buildingStep })
  scene.add(model)
  model.updateMatrixWorld(true)
  if (accSteps.size) {
    const parts = []
    model.traverse((c) => { if (c !== model && c.isGroup && accSteps.has(c.userData.buildingStep)) parts.push(c) })
    accessory = new THREE.Group()
    model.add(accessory)
    for (const c of parts) accessory.attach(c)
  }
  frame(model)

  // UI
  const total = meta.steps.length
  const slider = document.getElementById('step')
  slider.max = total
  slider.addEventListener('input', () => setStep(Number(slider.value)))
  document.getElementById('prev').onclick = () => setStep(Number(slider.value) - 1)
  document.getElementById('next').onclick = () => setStep(Number(slider.value) + 1)
  for (const b of document.querySelectorAll('[data-view]')) b.onclick = () => { if (strokes.length) clearInk(); setView(b.dataset.view) }
  const acc = document.getElementById('acc')
  if (accessory) {
    acc.hidden = false
    acc.onclick = () => setAccessory(accMode + 1)
  }

  if (!shot) setupInk()

  resize()
  setView(params.get('shot') || 'iso')
  setStep(params.has('step') ? Number(params.get('step')) : total)
  renderer.setAnimationLoop(() => {
    resize()
    controls.update()
    renderer.render(scene, camera)
    if (drawing) {
      const info = document.getElementById('drawInfo')
      const label = caption().replace(' · ', '\n')
      if (info.textContent !== label) info.textContent = label
    }
  })
  // Deux images pour laisser les shaders se compiler avant une capture.
  requestAnimationFrame(() => requestAnimationFrame(() => (window.__ready = true)))
}

// ------------------------------------------------------------------ notice
// Images pour la notice de montage (src/render/notice.ts) : la page est pilotée de l'extérieur, la boucle
// d'animation est arrêtée. Chaque image d'étape montre ce qui est monté, cadré sur ce qui existe déjà (jamais
// sur le modèle fini), les pièces de l'étape entourées d'un liseré.
// Devant-droite, devant-gauche, les deux de dos, puis deux vues plus hautes pour les pièces posées dans un creux.
// Les vues hautes écrasent les niveaux : elles ne servent que si une pièce ne se voit nettement pas autrement.
const NOTICE_VIEWS = [[35, 30], [-35, 30], [145, 30], [-145, 30], [35, 55], [-35, 55]]
const NOTICE_PROBE = 3
const NOTICE_WEIGHTS = [1, 1, 0.6, 0.6, 0.55, 0.55]
const NOTICE_INK = [228, 0, 43]
let notice = null
function noticeSetup() {
  if (notice) return notice
  renderer.setAnimationLoop(null)
  resize()
  scene.background = new THREE.Color(0xffffff)
  const parts = [] // une entrée par pièce : son groupe, son étape, sa boîte
  model.updateMatrixWorld(true)
  model.traverse((c) => {
    if (c === model || c === accessory || !c.isGroup || c.userData.buildingStep === undefined) return
    if (c.parent !== model && c.parent !== accessory) return
    parts.push({ group: c, step: c.userData.buildingStep, box: new THREE.Box3().setFromObject(c) })
  })
  // Le noir LDraw tire sur le bleu sous une lumière forte : on le ramène à un noir neutre.
  const inks = new Set()
  model.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) inks.add(m) })
  for (const m of inks) if (String(m.userData?.code) === '0' && m.color) m.color.setHex(0x1a1a1a)
  // Pas de reflet : un pan de pente face à la lumière virait au blanc.
  for (const m of inks) if (m.roughness !== undefined) m.roughness = 1
  // Pièces sombres (noir, brun foncé) : arêtes claires, sinon ni tenon ni pan ne s'y lisent.
  for (const m of inks) {
    if (!m.color || m.color.r + m.color.g + m.color.b > 0.12) continue
    for (const e of [m.userData?.edgeMaterial, m.userData?.edgeMaterial?.userData?.conditionalEdgeMaterial]) e?.color?.setHex(0xa8a8a8)
  }
  const flat = (color) => new THREE.MeshBasicMaterial({ color, toneMapped: false })
  const tints = Array.from({ length: 12 }, (_, k) => flat(new THREE.Color().setRGB(1, 0, (k * 20) / 255, THREE.SRGBColorSpace)))
  notice = { parts, box: new THREE.Box3(), upTo: 0, view: 0, old: flat(0xffffff), red: flat(0xe4002b), tints, pale: new Map(), paleNear: new Map(), pad: document.createElement('canvas') }
  return notice
}
/** Montre les pièces des étapes < step (ou seulement celles de l'étape `only`). */
function noticeShow(step, only) {
  for (const p of notice.parts) p.group.visible = only === undefined ? p.step < step : p.step === only
}
/** Taille de l'image de travail, divisée par `k` : comparer des angles n'a pas besoin de la pleine taille. */
function noticeSize(k) {
  renderer.setSize(Math.round(canvas.clientWidth / k), Math.round(canvas.clientHeight / k), false)
}
function noticeLook([az, el]) {
  setView(`${az}_${el}`)
  renderer.render(scene, camera)
}
function noticePixels() {
  const pad = notice.pad
  pad.width = canvas.width
  pad.height = canvas.height
  const ctx = pad.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(canvas, 0, 0)
  return ctx.getImageData(0, 0, pad.width, pad.height)
}
/**
 * Les pièces neuves `fresh` (des entrées de notice.parts) sous cette vue. `label` : pour chaque pixel, le
 * rang + 1 de la pièce neuve qu'on y voit (0 = aucune) ; `solid` : la même chose sans rien autour, donc la
 * silhouette entière de chaque pièce ; `share` : la part visible de chacune.
 */
function noticeMask(fresh, view, bare = false) {
  // Chaque pièce neuve a sa teinte (le bleu porte son rang).
  const rank = new Map(fresh.map((p, k) => [p, Math.min(k, notice.tints.length - 1)]))
  const saved = []
  for (const p of notice.parts) {
    if (!p.group.visible) continue
    p.group.traverse((o) => {
      if (o.isMesh) { saved.push([o, 'material', o.material]); o.material = rank.has(p) ? notice.tints[rank.get(p)] : notice.old }
      else if (o.isLine) { saved.push([o, 'visible', o.visible]); o.visible = false }
    })
  }
  const read = (px) => {
    const label = new Uint8Array(px.width * px.height)
    const each = new Array(fresh.length).fill(0)
    for (let i = 0; i < label.length; i++) if (px.data[i * 4 + 1] < 128 && px.data[i * 4] > 128) {
      const k = Math.min(Math.round(px.data[i * 4 + 2] / 20), fresh.length - 1)
      label[i] = k + 1
      each[k]++
    }
    return { label, each }
  }
  noticeLook(view)
  const px = noticePixels()
  const seen = read(px)
  // `bare` : rien d'autre n'est affiché, la silhouette est ce qu'on voit.
  const others = bare ? [] : notice.parts.filter((p) => p.group.visible && !rank.has(p))
  for (const p of others) p.group.visible = false
  if (!bare) noticeLook(view)
  const alone = bare ? seen : read(noticePixels())
  for (const p of others) p.group.visible = true
  for (const [o, k, v] of saved) o[k] = v
  const share = seen.each.map((n, k) => (alone.each[k] ? n / alone.each[k] : 1))
  // Une vue vaut par ce qu'elle montre de CHAQUE pièce : une pièce bien visible ne compense pas une cachée.
  const total = (list) => list.reduce((a, b) => a + b, 0)
  const score = share.reduce((sum, r) => sum + Math.min(r, 0.5) * 2, 0) + 0.2 * (total(seen.each) / Math.max(1, total(alone.each)))
  return { label: seen.label, solid: alone.label, share, score, w: px.width, h: px.height, among: alone.each }
}
/** Rectangle des pixels dessinés (tout ce qui n'est pas le fond blanc), ou null si l'image est vide. */
function noticeBounds(px) {
  let x0 = px.width, y0 = px.height, x1 = -1, y1 = -1
  for (let y = 0; y < px.height; y++) for (let x = 0; x < px.width; x++) {
    const i = (y * px.width + x) * 4
    if (px.data[i] < 250 || px.data[i + 1] < 250 || px.data[i + 2] < 250) {
      if (x < x0) x0 = x
      if (x > x1) x1 = x
      if (y < y0) y0 = y
      if (y > y1) y1 = y
    }
  }
  return x1 < 0 ? null : { x0, y0, x1, y1 }
}
/** Le rectangle `b` élargi d'une marge, au moins `min` × la taille de l'image, borné à l'image. */
function noticeGrow(b, w, h, margin, min = 0) {
  const mx = Math.max((b.x1 - b.x0) * margin, 12), my = Math.max((b.y1 - b.y0) * margin, 12)
  let x0 = b.x0 - mx, x1 = b.x1 + mx, y0 = b.y0 - my, y1 = b.y1 + my
  const dx = (w * min - (x1 - x0)) / 2, dy = (h * min - (y1 - y0)) / 2
  if (dx > 0) { x0 -= dx; x1 += dx }
  if (dy > 0) { y0 -= dy; y1 += dy }
  return { x0: Math.max(0, Math.floor(x0)), y0: Math.max(0, Math.floor(y0)), x1: Math.min(w - 1, Math.ceil(x1)), y1: Math.min(h - 1, Math.ceil(y1)) }
}
/** La zone `r` de l'image de travail, en data URL. */
function noticeCut(r, type, quality) {
  const out = document.createElement('canvas')
  out.width = r.x1 - r.x0 + 1
  out.height = r.y1 - r.y0 + 1
  out.getContext('2d').drawImage(notice.pad, r.x0, r.y0, out.width, out.height, 0, 0, out.width, out.height)
  return out.toDataURL(type, quality)
}
/**
 * Un liseré fermé par pièce neuve : autour de ce qu'on en voit, et sur le joint entre deux pièces neuves qui
 * se touchent. Ce qui est déjà monté est estompé : un liseré le long d'une pièce qui passe devant ne trompe pas.
 */
function noticeOutline(px, seen) {
  const w = px.width, h = px.height
  const label = noticeClean(seen.label, w, h)
  const k = Math.max(3, Math.round(w / 300))
  const ink = new Uint8Array(label.length)
  const joints = []
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, L = label[i]
    if (!L) continue
    for (let dy = -k; dy <= k; dy++) for (let dx = -k; dx <= k; dx++) {
      const xx = x + dx, yy = y + dy
      if (xx < 0 || yy < 0 || xx >= w || yy >= h || dx * dx + dy * dy > k * k) continue
      const j = yy * w + xx
      if (!label[j]) ink[j] = 1
    }
    // Le joint entre deux pièces neuves : aussi épais que le tour, pour que chaque pièce ait son contour fermé.
    if ((x + 1 < w && label[i + 1] && label[i + 1] !== L) || (y + 1 < h && label[i + w] && label[i + w] !== L)) joints.push(i)
  }
  const r = Math.max(1, Math.round(k / 2))
  for (const i of joints) {
    const x = i % w, y = (i - x) / w
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const xx = x + dx, yy = y + dy
      if (xx < 0 || yy < 0 || xx >= w || yy >= h || dx * dx + dy * dy > r * r) continue
      if (label[yy * w + xx]) ink[yy * w + xx] = 1
    }
  }
  // Rouge sur orange se lit mal : le joint entre deux pièces neuves est bordé de blanc.
  const halo = r + Math.max(2, Math.round(k / 2))
  for (const i of joints) {
    const x = i % w, y = (i - x) / w
    for (let dy = -halo; dy <= halo; dy++) for (let dx = -halo; dx <= halo; dx++) {
      const xx = x + dx, yy = y + dy
      if (xx < 0 || yy < 0 || xx >= w || yy >= h || dx * dx + dy * dy > halo * halo) continue
      const j = yy * w + xx
      if (label[j] && !ink[j]) ink[j] = 2
    }
  }
  for (let i = 0; i < ink.length; i++) if (ink[i]) {
    const c = ink[i] === 2 ? [255, 255, 255] : NOTICE_INK
    px.data[i * 4] = c[0]; px.data[i * 4 + 1] = c[1]; px.data[i * 4 + 2] = c[2]
  }
  notice.pad.getContext('2d').putImageData(px, 0, 0)
}
/**
 * Les étiquettes sans leurs éclats : un pixel isolé d'une autre pièce (une fente du maillage laisse voir
 * celle de derrière) prend l'étiquette de ses voisins, sinon il sème un point rouge au milieu d'une face.
 */
function noticeClean(label, w, h) {
  const out = label.slice()
  const count = new Map()
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, L = label[i]
    count.clear()
    let same = 0
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue
      const M = label[i + dy * w + dx]
      if (M === L) same++
      else count.set(M, (count.get(M) || 0) + 1)
    }
    if (same > 2) continue
    let best = L, most = 0
    for (const [M, n] of count) if (n > most) { most = n; best = M }
    if (most >= 5) out[i] = best
  }
  // Taches de quelques pixels (tenons qui affleurent sous une pièce à l'envers) : ce n'est pas une pièce.
  const seen = new Uint8Array(out.length)
  for (let i = 0; i < out.length; i++) {
    if (seen[i] || !out[i]) continue
    const L = out[i], blob = [i], near = new Map()
    seen[i] = 1
    for (let k = 0; k < blob.length; k++) for (const d of [-1, 1, -w, w]) {
      const j = blob[k] + d
      if (j < 0 || j >= out.length) continue
      if (out[j] !== L) near.set(out[j], (near.get(out[j]) ?? 0) + 1)
      else if (!seen[j]) { seen[j] = 1; blob.push(j) }
    }
    if (blob.length < 60) { const to = [...near].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0; for (const j of blob) out[j] = to }
  }
  return out
}
/**
 * Cadre la vue sur les pièces `fresh` et un peu de ce qui les entoure, sans dépasser ce qui est montré.
 * Rend vrai si le cadre est plus serré que l'ensemble (il faudra une vignette pour situer).
 */
function noticeZoom(fresh, whole) {
  const box = new THREE.Box3()
  for (const p of fresh) box.union(p.box)
  const all = whole.getSize(new THREE.Vector3()).length() / 2
  const near = Math.max(box.getSize(new THREE.Vector3()).length() / 2 * 1.3, 90)
  if (near >= all * 0.8) {
    whole.getCenter(center)
    radius = Math.max(all, 60)
    return false
  }
  box.getCenter(center)
  radius = near
  return true
}
/** Nombre de pixels de la pièce `p` vue seule, sans rien devant. */
function noticeSolo(p, view) {
  const shown = notice.parts.filter((q) => q.group.visible && q !== p)
  for (const q of shown) q.group.visible = false
  const saved = []
  p.group.traverse((o) => {
    if (o.isMesh) { saved.push([o, 'material', o.material]); o.material = notice.red }
    else if (o.isLine) { saved.push([o, 'visible', o.visible]); o.visible = false }
  })
  noticeLook(view)
  const gl = renderer.getContext()
  const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight
  const buf = new Uint8Array(w * h * 4)
  gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf)
  let n = 0
  for (let i = 0; i < buf.length; i += 4) if (buf[i + 1] < 128 && buf[i] > 128) n++
  for (const [o, k, v] of saved) o[k] = v
  for (const q of shown) q.group.visible = true
  return n
}
/**
 * Estompe tout ce qui est déjà monté : les pièces neuves gardent leur vraie couleur et se détachent, même
 * posées sur des pièces de la même teinte. Les pièces qui touchent les neuves le sont moins et gardent leurs
 * arêtes : ce sont les repères qui servent à compter les tenons (sauf `near` faux : forme en l'air). Rend de quoi tout remettre en l'état.
 */
function noticeFade(fresh, near = true) {
  const keep = new Set(fresh)
  const reach = fresh.map((p) => p.box.clone().expandByVector(new THREE.Vector3(22, 10, 22)))
  const saved = []
  const pale = (near) => (m) => {
    const cache = near ? notice.paleNear : notice.pale
    if (!cache.has(m)) {
      const line = m.isLineBasicMaterial || m.isLineMaterial
      const c = m.clone()
      if (c.color) c.color.lerp(new THREE.Color(0xffffff), near ? (line ? 0 : 0.12) : (line ? 0.5 : 0.24))
      cache.set(m, c)
    }
    return cache.get(m)
  }
  for (const p of notice.parts) {
    if (!p.group.visible || keep.has(p)) continue
    const to = pale(near && reach.some((b) => b.intersectsBox(p.box)))
    p.group.traverse((o) => {
      if (!o.material) return
      saved.push([o, o.material])
      o.material = Array.isArray(o.material) ? o.material.map(to) : to(o.material)
    })
  }
  return () => { for (const [o, m] of saved) o.material = m }
}
/**
 * Les pièces `fresh` vues de dessus, de près : la vue qui dit sur quels tenons elles se posent, au tenon près.
 * `back` : le modèle est montré de dos, le dos reste en bas de l'image. Null si le montage les cache toutes (une pièce cachée y a son
 * contour en pointillé).
 */
function noticeTop(fresh, back, slopes = [], ranks = []) {
  const box = new THREE.Box3()
  for (const p of fresh) box.union(p.box)
  box.getCenter(center)
  radius = Math.max(box.getSize(new THREE.Vector3()).length() / 2 * 1.25, 75)
  const view = [back ? 180 : 0.01, 89.9]
  // Vue presque à plat (objectif très long) : les pièces hautes et basses restent sur la même grille de tenons.
  const fov = camera.fov
  const lens = (f) => { camera.fov = f; camera.updateProjectionMatrix() }
  lens(4)
  const seen = noticeMask(fresh, view)
  if (seen.share.every((share) => share < 0.5)) { lens(fov); return null }
  const restore = noticeFade(fresh)
  noticeLook(view)
  const px = noticePixels()
  restore()
  // Une flèche par pente, du haut vers le bas du pan : vue de dessus, une pente n'est qu'un rectangle.
  const middle = (p) => { // milieu de ce qu'on voit d'une pièce
    const L = Math.min(fresh.indexOf(p), notice.tints.length - 1) + 1
    let sx = 0, sy = 0, count = 0
    for (let i = 0; i < seen.label.length; i++) if (seen.label[i] === L) { sx += i % px.width; sy += (i - (i % px.width)) / px.width; count++ }
    return count ? [sx / count, sy / count] : null
  }
  const arrows = slopes.map(({ p, d, u }) => {
    const c = p.box.getCenter(new THREE.Vector3())
    const top = p.box.max.y
    const at = (t, s = 0) => {
      const v = new THREE.Vector3(c.x + d[0] * t + d[1] * s, top, c.z - d[1] * t + d[0] * s).project(camera)
      return [(v.x + 1) / 2 * px.width, (1 - v.y) / 2 * px.height]
    }
    // Sur une pente large, le numéro prend une rangée de tenons et la flèche l'autre, au milieu de ce qu'on voit.
    const seat = ranks.some((s) => s.p === p) && (d[0] ? p.box.max.z - p.box.min.z : p.box.max.x - p.box.min.x) > 36 && middle(p)
    if (seat) {
      const o = at(0), by = (q) => [seat[0] + q[0] - o[0], seat[1] + q[1] - o[1]]
      return [by(at(-10, 10)), by(at(10, 10)), by(at(0, -10)), u]
    }
    // Avec un numéro de niveau sur la pièce, la flèche se décale vers le bas du pan pour lui laisser la place.
    return ranks.some((s) => s.p === p) ? [at(-1), at(15), at(-12), u] : [at(-11), at(11), null, u]
  })
  // Le numéro de niveau de chaque pièce, au milieu de ce qu'on en voit (ou au haut du pan pour une pente).
  const badges = ranks.flatMap(({ p, n }) => {
    const sloped = arrows[slopes.findIndex((s) => s.p === p)]
    // Sous une pile, la pièce ne se voit pas : la pièce du dessus porte les numéros, « 1+2 ».
    const pile = ranks.filter((s) => noticeTwin(s.p, p)).map((s) => s.n)
    if (n < Math.max(...pile)) return []
    const text = pile.length > 1 ? `${Math.min(...pile)}${pile.length > 2 ? '…' : '+'}${n}` : n
    if (sloped) return [[sloped[2][0], sloped[2][1], text]]
    const at = middle(p)
    return at ? [[...at, text]] : []
  })
  // Ce qu'une autre pièce cache d'une pièce neuve : le bord caché, en pointillé, pour qu'on lise sa vraie longueur.
  const dashes = fresh.flatMap((p, k) => {
    if (fresh.some((q) => q !== p && noticeTwin(p, q) && q.box.max.y > p.box.max.y)) return [] // en pile : même contour
    const { min, max } = p.box, L = Math.min(k, notice.tints.length - 1) + 1
    const at = (x, z) => { const v = new THREE.Vector3(x, max.y, z).project(camera); return [(v.x + 1) / 2 * px.width, (1 - v.y) / 2 * px.height] }
    const corner = [at(min.x, min.z), at(max.x, min.z), at(max.x, max.z), at(min.x, max.z)]
    const mx = (corner[0][0] + corner[2][0]) / 2, my = (corner[0][1] + corner[2][1]) / 2
    return corner.flatMap((a, j) => {
      const b = corner[(j + 1) % 4], n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2)), runs = []
      let from = -1
      for (let i = 0; i <= n; i++) {
        const x = a[0] + (b[0] - a[0]) * i / n, y = a[1] + (b[1] - a[1]) * i / n
        // Un peu en dedans du bord : c'est là qu'on lit si la pièce se voit.
        const ix = Math.round(x + Math.sign(mx - x) * Math.min(5, Math.abs(mx - x))), iy = Math.round(y + Math.sign(my - y) * Math.min(5, Math.abs(my - y)))
        const hidden = seen.label[iy * px.width + ix] !== L
        if (hidden && from < 0) from = i
        if (from >= 0 && (!hidden || i === n)) { if (i - from > n * 0.05 + 3) runs.push([from, i]); from = -1 }
      }
      return runs.map(([u, v]) => [u, v].map((i) => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]))
    })
  })
  lens(fov)
  noticeOutline(px, seen)
  // Cadré sur les pièces neuves et deux ou trois tenons autour : les voisines servent de repère.
  let x0 = px.width, y0 = px.height, x1 = -1, y1 = -1
  for (let i = 0; i < seen.label.length; i++) if (seen.label[i]) {
    const x = i % px.width, y = (i - x) / px.width
    if (x < x0) x0 = x
    if (x > x1) x1 = x
    if (y < y0) y0 = y
    if (y > y1) y1 = y
  }
  if (x1 < 0) return null
  const size = box.getSize(new THREE.Vector3())
  const side = Math.max(x1 - x0, y1 - y0) / Math.max(size.x, size.z, 20) * 56
  const r = { x0: Math.max(0, Math.floor(x0 - side)), y0: Math.max(0, Math.floor(y0 - side)), x1: Math.min(px.width - 1, Math.ceil(x1 + side)), y1: Math.min(px.height - 1, Math.ceil(y1 + side)) }
  // Pas de vide autour : le cadre s'arrête au bord du montage.
  const full = noticeBounds(px)
  if (full) { const m = side * 0.12; r.x0 = Math.max(r.x0, Math.floor(full.x0 - m)); r.y0 = Math.max(r.y0, Math.floor(full.y0 - m)); r.x1 = Math.min(r.x1, Math.ceil(full.x1 + m)); r.y1 = Math.min(r.y1, Math.ceil(full.y1 + m)) }
  const out = document.createElement('canvas')
  const scale = Math.min(1, 660 / (r.x1 - r.x0 + 1))
  out.width = Math.round((r.x1 - r.x0 + 1) * scale)
  out.height = Math.round((r.y1 - r.y0 + 1) * scale)
  const ctx = out.getContext('2d')
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(notice.pad, r.x0, r.y0, r.x1 - r.x0 + 1, r.y1 - r.y0 + 1, 0, 0, out.width, out.height)
  for (const [width, color, dash] of [[5.5, '#ffffff', []], [2.6, '#e4002b', [7, 6]]]) for (const [a, b] of dashes) {
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'butt'; ctx.setLineDash(dash)
    ctx.beginPath(); ctx.moveTo((a[0] - r.x0) * scale, (a[1] - r.y0) * scale); ctx.lineTo((b[0] - r.x0) * scale, (b[1] - r.y0) * scale); ctx.stroke()
  }
  ctx.setLineDash([])
  for (const [a, b, , under] of arrows) {
    const [ax, ay, bx, by] = [(a[0] - r.x0) * scale, (a[1] - r.y0) * scale, (b[0] - r.x0) * scale, (b[1] - r.y0) * scale]
    const len = Math.hypot(bx - ax, by - ay) || 1, ux = (bx - ax) / len, uy = (by - ay) / len, head = len * 0.45
    const draw = (width, color) => {
      ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
      ctx.beginPath()
      ctx.moveTo(ax, ay); ctx.lineTo(bx, by)
      ctx.moveTo(bx - ux * head - uy * head * 0.7, by - uy * head + ux * head * 0.7); ctx.lineTo(bx, by); ctx.lineTo(bx - ux * head + uy * head * 0.7, by - uy * head - ux * head * 0.7)
      ctx.stroke()
    }
    draw(Math.max(5, len * 0.3), '#ffffff')
    draw(Math.max(2.5, len * 0.14), '#1c2530')
    // Pan dessous (il déborde de ce côté) : flèche creuse ; pan dessus (il descend) : flèche pleine.
    if (under) draw(Math.max(1.2, len * 0.06), '#ffffff')
  }
  const stud = Math.max(x1 - x0, y1 - y0) / Math.max(size.x, size.z, 20) * 20 * scale
  for (const [bx, by, n] of badges) {
    const cx = (bx - r.x0) * scale, cy = (by - r.y0) * scale, rad = Math.max(9, stud * 0.42)
    const wide = String(n).length > 1 ? rad * 0.75 : 0
    ctx.beginPath(); ctx.arc(cx - wide, cy, rad, Math.PI / 2, Math.PI * 1.5); ctx.arc(cx + wide, cy, rad, Math.PI * 1.5, Math.PI / 2); ctx.closePath()
    ctx.fillStyle = '#ffffff'; ctx.fill()
    ctx.strokeStyle = '#1c2530'; ctx.lineWidth = Math.max(1.5, rad * 0.16); ctx.stroke()
    ctx.fillStyle = '#1c2530'; ctx.font = `700 ${Math.round(rad * 1.35)}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText(String(n), cx, cy + rad * 0.06)
  }
  return out.toDataURL('image/jpeg', 0.8)
}
/**
 * Un petit bloc seul, sous l'angle de l'image : d'abord ses pièces écartées, avec en rouge les tenons où chacune
 * vient se poser (`joints` : [pièce du dessus, pièce du dessous, tenons]), puis le bloc clipsé, les pièces surtout cachées en pointillé.
 */
function noticeBlock(parts, view, joints = []) {
  const shown = notice.parts.filter((p) => p.group.visible)
  for (const p of shown) p.group.visible = false
  const floors = [...new Set(parts.map((p) => Math.round(p.box.min.y)))].sort((a, b) => a - b)
  const thin = parts.every((p) => p.box.max.y - p.box.min.y < 16)
  let lift = 0
  const lifts = floors.map((y, k) => {
    if (k) {
      const below = parts.filter((p) => Math.round(p.box.min.y) === floors[k - 1]), flat = below.every((p) => p.box.max.y - p.box.min.y < 16)
      // Quatre pièces ou plus dessous : on les montre en entier. Une pile haute se resserre, sinon ses pièces sont minuscules.
      lift += flat && (thin || parts.length > 5) ? 9 : below.length > 3 ? 90 : floors.length < 3 ? 52 : flat ? 24 : 36
    }
    return lift
  })
  const ups = parts.map((p) => lifts[floors.indexOf(Math.round(p.box.min.y))])
  const box = new THREE.Box3()
  const move = (k) => { parts.forEach((p, i) => { p.group.position.y -= ups[i] * k; p.box.translate(new THREE.Vector3(0, ups[i] * k, 0)) }); model.updateMatrixWorld(true) }
  move(1)
  for (const p of parts) { p.group.visible = true; box.union(p.box) }
  box.getCenter(center)
  radius = Math.max(box.getSize(new THREE.Vector3()).length() / 2, 40)
  const apart = noticeMask(parts, view, true)
  noticeLook(view)
  const px = noticePixels(), w = px.width, h = px.height
  const ctx = notice.pad.getContext('2d')
  const at = (x, y, z) => { const v = new THREE.Vector3(x, y, z).project(camera); return [((v.x + 1) / 2) * w, ((1 - v.y) / 2) * h] }
  // Les tenons pris, posés à plat sur la pièce du dessous, là où on la voit.
  const layer = document.createElement('canvas')
  layer.width = w; layer.height = h
  const ink = layer.getContext('2d', { willReadFrequently: true })
  const arrows = new Map()
  for (const [up, low, cells] of joints) {
    if (ups[up] - ups[low] < 12) continue
    const L = Math.min(low, notice.tints.length - 1) + 1
    ink.clearRect(0, 0, w, h)
    for (const [cx, cy, cz] of cells) {
      const c = [(cx + 0.5) * 20, cz * 8 + ups[low] + (parts[low].box.max.y - ups[low] > cz * 8 + 1 ? 4.5 : 0.5), -(cy + 0.5) * 20]
      for (const [r, color] of [[8, '#ffffff'], [6.3, '#e4002b']]) {
        ink.beginPath()
        for (let k = 0; k <= 24; k++) { const a = (k / 24) * Math.PI * 2, q = at(c[0] + r * Math.cos(a), c[1], c[2] + r * Math.sin(a)); k ? ink.lineTo(...q) : ink.moveTo(...q) }
        ink.fillStyle = color; ink.fill()
      }
      const sum = arrows.get(up) ?? arrows.set(up, []).get(up)
      sum.push(c)
    }
    const drawn = ink.getImageData(0, 0, w, h)
    for (let i = 0; i < apart.label.length; i++) if (drawn.data[i * 4 + 3] && apart.label[i] !== L) drawn.data[i * 4 + 3] = 0
    ink.putImageData(drawn, 0, 0)
    ctx.drawImage(layer, 0, 0)
  }
  // Une flèche par pièce qui descend, du milieu de son dessous au milieu des tenons qu'elle prend.
  for (const [up, cs] of arrows) {
    const m = [0, 1, 2].map((k) => cs.reduce((t, c) => t + c[k], 0) / cs.length)
    noticeArrow(ctx, at(m[0], parts[up].box.min.y + 2, m[2]), at(m[0], m[1] + 3, m[2]), w / 110)
  }
  const crop = (b) => { const r = b ? noticeGrow(b, w, h, 0.02) : { x0: 0, y0: 0, x1: w - 1, y1: h - 1 }, c = document.createElement('canvas'); c.width = r.x1 - r.x0 + 1; c.height = r.y1 - r.y0 + 1; c.getContext('2d').drawImage(notice.pad, r.x0, r.y0, c.width, c.height, 0, 0, c.width, c.height); return c }
  const first = crop(noticeBounds(px))
  // Le bloc clipsé, à la même échelle.
  move(-1)
  const seen = noticeMask(parts, view, true)
  for (const p of parts) p.group.visible = false
  const whole = parts.map((p) => { p.group.visible = true; const m = noticeMask([p], view, true).solid; p.group.visible = false; return m })
  for (const p of parts) p.group.visible = true
  noticeLook(view)
  const done = noticePixels(), dash = Math.max(10, w / 75), thick = Math.max(4, w / 260)
  for (const p of parts) p.group.visible = false
  ctx.fillStyle = '#e4002b'
  whole.forEach((_, k) => {
    const solid = whole[k], L = Math.min(k, notice.tints.length - 1) + 1
    let hid = 0, all = 0
    for (let i = 0; i < solid.length; i++) if (solid[i]) { all++; if (seen.label[i] !== L) hid++ }
    if (hid < all * 0.6) return
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x
      if (solid[i] && seen.label[i] && seen.label[i] !== L && !(solid[i - 1] && solid[i + 1] && solid[i - w] && solid[i + w]) && (x + 2 * y) % (2 * dash) < dash) ctx.fillRect(x - thick / 2, y - thick / 2, thick, thick)
    }
  })
  const second = crop(noticeBounds(done))
  for (const p of shown) p.group.visible = true
  // L'un au-dessus de l'autre ou côte à côte, selon ce qui remplit le mieux l'encadré ; une flèche entre les deux.
  const gap = w / 14, fits = (a, b) => Math.min(52 / a, 40 / b)
  const wide = [first.width + gap + second.width, Math.max(first.height, second.height)], tall = [Math.max(first.width, second.width), first.height + gap + second.height]
  const row = fits(...wide) > fits(...tall), size = row ? wide : tall
  const out = document.createElement('canvas')
  out.width = Math.round(size[0]); out.height = Math.round(size[1])
  const o = out.getContext('2d')
  o.fillStyle = '#ffffff'; o.fillRect(0, 0, out.width, out.height)
  if (row) {
    o.drawImage(first, 0, (size[1] - first.height) / 2); o.drawImage(second, first.width + gap, (size[1] - second.height) / 2)
    noticeArrow(o, [first.width + gap * 0.15, size[1] / 2], [first.width + gap * 0.85, size[1] / 2], w / 110)
  } else {
    o.drawImage(first, (size[0] - first.width) / 2, 0); o.drawImage(second, (size[0] - second.width) / 2, first.height + gap)
    noticeArrow(o, [size[0] / 2, first.height + gap * 0.15], [size[0] / 2, first.height + gap * 0.85], w / 110)
  }
  return out.toDataURL('image/jpeg', 0.85)
}
/** Un bout de table sous des pièces posées sans être clipsées ; rend de quoi l'enlever. */
function noticeTable(parts) {
  const mats = parts.map((p) => {
    const b = p.box, m = 26, w = b.max.x - b.min.x + 2 * m, d = b.max.z - b.min.z + 2 * m
    const mat = new THREE.Group()
    const top = new THREE.Mesh(new THREE.BoxGeometry(w, 3, d), new THREE.MeshBasicMaterial({ color: 0xc9d8e8 }))
    mat.add(top, new THREE.LineSegments(new THREE.EdgesGeometry(top.geometry), new THREE.LineBasicMaterial({ color: 0x5b7690 })))
    mat.position.set((b.min.x + b.max.x) / 2, b.min.y - 2.5, (b.min.z + b.max.z) / 2)
    scene.add(mat)
    return mat
  })
  return () => { for (const m of mats) scene.remove(m) }
}
/** Deux pièces de même emprise vues de dessus : l'une est en pile sur l'autre. */
const noticeTwin = (p, q) => ['x', 'z'].every((k) => Math.abs(p.box.min[k] - q.box.min[k]) < 1 && Math.abs(p.box.max[k] - q.box.max[k]) < 1)
/** Une flèche rouge bordée de blanc, de `a` à `b` (pixels). */
function noticeArrow(ctx, [ax, ay], [bx, by], width) {
  const len = Math.hypot(bx - ax, by - ay) || 1, ux = (bx - ax) / len, uy = (by - ay) / len, head = Math.min(len * 0.5, width * 3.2)
  for (const [w, color] of [[width * 2, '#ffffff'], [width, '#e4002b']]) {
    ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(ax, ay); ctx.lineTo(bx, by)
    ctx.moveTo(bx - ux * head - uy * head * 0.8, by - uy * head + ux * head * 0.8); ctx.lineTo(bx, by); ctx.lineTo(bx - ux * head + uy * head * 0.8, by - uy * head - ux * head * 0.8)
    ctx.stroke()
  }
}
/** Tout ce qui est montré, cadré en entier, les pièces `fresh` peintes en rouge : la vignette qui situe un gros plan. */
function noticeInset(fresh, whole, view) {
  whole.getCenter(center)
  radius = whole.getSize(new THREE.Vector3()).length() / 2
  const saved = []
  for (const p of fresh) p.group.traverse((o) => { if (o.isMesh) { saved.push([o, o.material]); o.material = notice.red } })
  noticeLook(view)
  const px = noticePixels()
  for (const [o, m] of saved) o.material = m
  const b = noticeBounds(px)
  const r = b ? noticeGrow(b, px.width, px.height, 0.03) : { x0: 0, y0: 0, x1: px.width - 1, y1: px.height - 1 }
  const out = document.createElement('canvas')
  const scale = Math.min(1, 400 / (r.x1 - r.x0 + 1))
  out.width = Math.round((r.x1 - r.x0 + 1) * scale)
  out.height = Math.round((r.y1 - r.y0 + 1) * scale)
  const ctx = out.getContext('2d')
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(notice.pad, r.x0, r.y0, r.x1 - r.x0 + 1, r.y1 - r.y0 + 1, 0, 0, out.width, out.height)
  return out.toDataURL('image/jpeg', 0.8)
}
/** Coin bas (LDraw, arrondi) de chaque pièce de l'étape n, dans l'ordre du fichier : pour vérifier le rang des pièces. */
window.__noticeBoxes = (n) => noticeSetup().parts.filter((p) => p.step === n - 1).map((p) => [p.box.min.x, p.box.min.y, p.box.min.z].map(Math.round))
/**
 * Image de l'étape n (1 = première), en gros plan sur les pièces neuves : JPEG en data URL, vignette qui situe
 * le gros plan (ou null si tout le montage est dans l'image), vue retenue, et rang des pièces neuves que l'image
 * ne montre pas. `opts.only` : ne poser que ces pièces de l'étape (par leur rang) ; `opts.placed` : ces pièces de
 * l'étape sont déjà posées.
 */
window.__noticeStep = (n, opts = {}) => {
  const N = noticeSetup()
  const all = N.parts.filter((p) => p.step === n - 1)
  const before = (opts.placed ?? []).map((k) => all[k])
  const fresh = opts.only ? opts.only.map((k) => all[k]) : all.filter((p) => !before.includes(p))
  const whole = new THREE.Box3()
  for (const p of N.parts) {
    p.group.visible = p.step < n - 1 || fresh.includes(p) || before.includes(p)
    if (p.group.visible) whole.union(p.box)
  }
  if (opts.prev !== undefined) N.view = opts.prev
  const zoomed = noticeZoom(fresh, whole)
  noticeSize(NOTICE_PROBE)
  // La vue : celle où l'on voit le mieux chaque pièce neuve. On ne tourne le modèle que si l'on y gagne
  // nettement, et l'on préfère le voir de devant, sans plonger.
  const seen = NOTICE_VIEWS.map((v) => noticeMask(fresh, v))
  const score = seen.map((m, i) => m.score * NOTICE_WEIGHTS[i] * (opts.bias?.[i] ?? 1))
  // Une pièce cachée coûte plus qu'un changement de vue : on ne garde que les vues qui en cachent le moins.
  const lost = seen.map((m) => m.share.filter((share, k) => share < 0.12 && !(opts.tucked ?? []).some((t) => all[t] === fresh[k])).length)
  const least = Math.min(...lost)
  let best = -1
  for (let i = 0; i < score.length; i++) if (lost[i] === least && (best < 0 || score[i] > score[best])) best = i
  if (lost[N.view] === least && score[N.view] >= 0.75 * score[best]) best = N.view
  // Les pièces rentrées sous une autre de leur petit bloc se lisent dans l'encadré du bloc.
  const tucked = new Set((opts.tucked ?? []).map((k) => fresh.indexOf(all[k])))
  const hidden = seen[best].share.flatMap((share, k) => (share < 0.12 && !tucked.has(k) ? [k] : []))
  const turned = best !== N.view
  N.view = best
  // Pièces neuves que d'autres pièces neuves cachent pour l'essentiel : à poser dans une image à part, avant.
  const covered = fresh.length < 2 ? [] : fresh.flatMap((p, k) => {
    const solo = noticeSolo(p, NOTICE_VIEWS[best])
    return solo && !tucked.has(k) && seen[best].among[k] / solo < 0.5 ? [k] : []
  })
  // Part visible de la pièce entière : ce que cachent les autres pièces neuves compte aussi.
  const shows = (m, v, k) => {
    let count = 0
    for (let i = 0; i < m.label.length; i++) if (m.label[i] === k + 1) count++
    return count / Math.max(1, noticeSolo(fresh[k], v))
  }
  const inPile = (p) => fresh.some((q) => q !== p && noticeTwin(p, q))
  const main = fresh.map((p, k) => shows(seen[best], NOTICE_VIEWS[best], k))
  noticeSize(1)
  const sharp = noticeMask(fresh, NOTICE_VIEWS[best])
  const restore = noticeFade(fresh)
  const table = noticeTable((opts.table ?? []).map((k) => all[k]))
  noticeLook(NOTICE_VIEWS[best])
  const px = noticePixels()
  restore()
  table()
  noticeOutline(px, sharp)
  const b = noticeBounds(px)
  const image = noticeCut(b ? noticeGrow(b, px.width, px.height, 0.03) : { x0: 0, y0: 0, x1: px.width - 1, y1: px.height - 1 }, 'image/jpeg', 0.8)
  const inset = zoomed ? noticeInset(fresh, whole, NOTICE_VIEWS[best]) : null
  // Une pièce qu'on devine à peine sous la vue choisie : une petite image de l'angle qui la montre.
  const faint = fresh.flatMap((p, k) => (main[k] < 0.3 && !inPile(p) && !tucked.has(k) ? [k] : []))
  const blind = faint.slice()
  // Dans un petit bloc aussi : l'encadré dit comment il s'assemble, pas toujours où va la pièce du dessous.
  for (const k of tucked) if (main[k] < 0.2 && !inPile(fresh[k])) faint.push(k)
  let alt = null
  if (faint.length && opts.top) {
    noticeZoom(faint.map((k) => fresh[k]), whole)
    noticeSize(NOTICE_PROBE)
    const angles = [30, 55, 72].flatMap((el) => [35, -35, 145, -145].map((az) => [az, el]))
    const tried = angles.map((v) => noticeMask(fresh, v))
    const least = tried.map((m, i) => Math.min(...faint.map((k) => shows(m, angles[i], k))))
    // La moins plongeante qui montre assez la pièce : de trop haut, on ne verrait que la vue de dessus.
    const top = [0, 4, 8].map((k) => least.indexOf(Math.max(...least.slice(k, k + 4)), k))
    const pick = top.find((i) => least[i] >= 0.4) ?? top.reduce((a, i) => (least[i] > least[a] ? i : a))
    noticeSize(1)
    if (least[pick] > 0.3) {
      const sharp = noticeMask(fresh, angles[pick])
      const undo = noticeFade(fresh)
      noticeLook(angles[pick])
      const shot = noticePixels()
      undo()
      noticeOutline(shot, sharp)
      const only = sharp.label.map((L) => (faint.includes(L - 1) ? 1 : 0))
      const box = { x0: shot.width, y0: shot.height, x1: -1, y1: -1 }
      only.forEach((v, i) => { if (!v) return; const x = i % shot.width, y = (i - x) / shot.width; box.x0 = Math.min(box.x0, x); box.x1 = Math.max(box.x1, x); box.y0 = Math.min(box.y0, y); box.y1 = Math.max(box.y1, y) })
      alt = noticeCut(noticeGrow(box, shot.width, shot.height, 0.5, 0.42), 'image/jpeg', 0.8)
    }
  }
  const top = opts.top ? noticeTop(fresh, best === 2 || best === 3, (opts.slopes ?? []).flatMap((s) => (fresh.includes(all[s.k]) ? [{ p: all[s.k], d: s.d, u: s.u }] : [])), (opts.ranks ?? []).flatMap((s) => (fresh.includes(all[s.k]) ? [{ p: all[s.k], n: s.n }] : []))) : null
  const blocks = (opts.blocks ?? []).map((b, i) => noticeBlock(b.map((k) => all[k]), NOTICE_VIEWS[best], opts.joints?.[i]))
  return { image, inset, top, alt, blocks, view: best, turned, hidden, covered, blind: alt ? [] : blind }
}
/**
 * Assemblage : les lots 1 à k-1 déjà réunis (estompés), le lot k soulevé juste au-dessus de sa place. JPEG et vue.
 */
window.__noticeJoin = (k, prev = 0, contacts = [], cells = []) => {
  const N = noticeSetup()
  const fresh = N.parts.filter((p) => p.step === k - 1)
  const lift = 96 // quatre briques : assez pour voir où il va et loger les flèches
  const whole = new THREE.Box3()
  for (const p of fresh) { p.group.position.y -= lift; p.box.translate(new THREE.Vector3(0, lift, 0)) }
  model.updateMatrixWorld(true)
  for (const p of N.parts) { p.group.visible = p.step < k; if (p.group.visible) whole.union(p.box) }
  whole.getCenter(center)
  radius = whole.getSize(new THREE.Vector3()).length() / 2
  const views = NOTICE_VIEWS.slice(0, 2).map(([az]) => [az, 16])
  const seen = views.map((v) => noticeMask(fresh, v))
  const view = seen[1 - prev % 2].score > seen[prev % 2].score * 1.15 ? 1 - prev % 2 : prev % 2
  const restore = noticeFade(fresh, false)
  noticeLook(views[view])
  const px = noticePixels()
  restore()
  noticeOutline(px, { ...seen[view], label: seen[view].label.map((v) => (v ? 1 : 0)) })
  const b = noticeBounds(px)
  // Une flèche par bout du joint : du dessous de la forme soulevée jusqu'au tenon qui la reçoit.
  const ctx = notice.pad.getContext('2d')
  const spot = ([x, y, z], up) => {
    const v = new THREE.Vector3((x + 0.5) * 20, z * 8 + up, -(y + 0.5) * 20).project(camera)
    return [((v.x + 1) / 2) * px.width, ((1 - v.y) / 2) * px.height]
  }
  for (const c of contacts) noticeArrow(ctx, spot(c, lift - 8), spot(c, 4), px.width / 110)
  const image = noticeCut(b ? noticeGrow(b, px.width, px.height, 0.03) : { x0: 0, y0: 0, x1: px.width - 1, y1: px.height - 1 }, 'image/jpeg', 0.85)
  for (const p of fresh) { p.group.position.y += lift; p.box.translate(new THREE.Vector3(0, -lift, 0)) }
  model.updateMatrixWorld(true)
  whole.makeEmpty()
  for (const p of N.parts) if (p.group.visible) whole.union(p.box)
  return { image, view, top: noticeFootprint(fresh, cells), inset: noticeInset(fresh, whole, views[view]) }
}
/**
 * Où va une forme : ce qui est déjà réuni, vu de dessus sans elle, les tenons qu'elle prend en rouge et son contour en
 * pointillé. Vue avec la forme posée, on ne verrait que son dessus, qui déborde.
 */
function noticeFootprint(fresh, cells) {
  const box = new THREE.Box3()
  for (const p of fresh) box.union(p.box)
  box.getCenter(center)
  radius = Math.max(box.getSize(new THREE.Vector3()).length() / 2 * 1.5, 130)
  const view = [0.01, 89.9], fov = camera.fov
  camera.fov = 4; camera.updateProjectionMatrix()
  const mask = noticeMask(fresh, view).solid
  for (const p of fresh) p.group.visible = false
  noticeLook(view)
  const px = noticePixels(), w = px.width, h = px.height, ctx = notice.pad.getContext('2d')
  // À peine éclairci : on compte les tenons sur les couleurs qu'on a sous les yeux.
  ctx.fillStyle = 'rgba(255,255,255,0.4)'
  ctx.fillRect(0, 0, w, h)
  for (const p of fresh) p.group.visible = true
  const at = (x, y, z) => { const v = new THREE.Vector3(x * 20, z * 8, -y * 20).project(camera); return [(v.x + 1) / 2 * w, (1 - v.y) / 2 * h] }
  let x0 = w, y0 = h, x1 = 0, y1 = 0
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) if (mask[y * w + x]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
  const unit = Math.abs(at(1, 0, 0)[0] - at(0, 0, 0)[0])
  // Contour de la forme vue de dessus, en pointillé.
  ctx.fillStyle = '#e4002b'
  const thick = Math.max(2, Math.round(unit * 0.07)), dash = Math.max(8, unit * 0.34)
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x
    if (mask[i] && (!mask[i - 1] || !mask[i + 1] || !mask[i - w] || !mask[i + w]) && (x + y) % (2 * dash) < dash) ctx.fillRect(x - thick / 2, y - thick / 2, thick, thick)
  }
  for (const [x, y, z] of cells) {
    const [ax, ay] = at(x, y, z), [bx, by] = at(x + 1, y + 1, z), cx = (ax + bx) / 2, cy = (ay + by) / 2
    ctx.beginPath(); ctx.arc(cx, cy, unit * 0.33, 0, Math.PI * 2)
    ctx.fillStyle = '#e4002b'; ctx.fill(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = unit * 0.08; ctx.stroke()
  }
  camera.fov = fov; camera.updateProjectionMatrix()
  const m = unit * 5
  return noticeCut({ x0: Math.max(0, Math.floor(x0 - m)), y0: Math.max(0, Math.floor(y0 - m)), x1: Math.min(w - 1, Math.ceil(x1 + m)), y1: Math.min(h - 1, Math.ceil(y1 + m)) }, 'image/jpeg', 0.85)
}
/**
 * Tout le modèle sous la vue `view` (rang dans NOTICE_VIEWS), les pièces des étapes ≥ `first` entourées comme
 * des pièces neuves : pour comparer un montage en cours à une image de la notice. JPEG en data URL.
 */
window.__noticePreview = (first, view) => {
  const N = noticeSetup()
  const fresh = N.parts.filter((p) => p.step >= first)
  const whole = new THREE.Box3()
  for (const p of N.parts) { p.group.visible = true; whole.union(p.box) }
  noticeZoom(fresh.length ? fresh : N.parts, whole)
  const seen = noticeMask(fresh, NOTICE_VIEWS[view])
  noticeLook(NOTICE_VIEWS[view])
  const px = noticePixels()
  noticeOutline(px, seen)
  const b = noticeBounds(px)
  return noticeCut(b ? noticeGrow(b, px.width, px.height, 0.03) : { x0: 0, y0: 0, x1: px.width - 1, y1: px.height - 1 }, 'image/jpeg', 0.88)
}
/** La n-ième pièce (1 = première, le long de x) d'un modèle « planche de pièces », recadrée : PNG en data URL. */
window.__noticePart = (n) => {
  const N = noticeSetup()
  N.row ??= [...N.parts].sort((a, b) => a.box.min.x - b.box.min.x)
  const part = N.row[n - 1]
  for (const p of N.parts) p.group.visible = p === part
  part.box.getCenter(center)
  radius = part.box.getSize(new THREE.Vector3()).length() / 2
  noticeLook([35, 32])
  const px = noticePixels()
  const r = noticeBounds(px) ?? { x0: 0, y0: 0, x1: 0, y1: 0 }
  // L'échelle (pixels par unité LDraw) permet d'afficher toutes les pièces à la même taille relative.
  const scale = canvas.height / (2 * camera.position.distanceTo(center) * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)))
  return { image: noticeCut(r, 'image/png'), w: r.x1 - r.x0 + 1, h: r.y1 - r.y0 + 1, scale }
}
/** Une vue libre de tout ou partie du modèle, pour les pages de fin : JPEG en data URL. */
window.__noticeShot = (view, opts = {}) => {
  const N = noticeSetup()
  if (opts.accessory) setAccessory(ACC_MODES.indexOf(opts.accessory))
  else { noticeShow(Infinity); frame(model) }
  if (opts.only !== undefined) {
    noticeShow(0, opts.only)
    const box = new THREE.Box3()
    for (const p of N.parts) if (p.group.visible) box.union(p.box)
    box.getCenter(center)
    radius = box.getSize(new THREE.Vector3()).length() / 2
  }
  noticeLook(view)
  const px = noticePixels()
  const b = noticeBounds(px)
  return noticeCut(b ? noticeGrow(b, px.width, px.height, 0.04) : { x0: 0, y0: 0, x1: px.width - 1, y1: px.height - 1 }, 'image/jpeg', 0.92)
}

window.__view = (name) => { resize(); setView(name); renderer.render(scene, camera) }
window.__step = (n) => { setStep(n); renderer.render(scene, camera) }
window.__accessory = (mode) => { setAccessory(ACC_MODES.indexOf(mode)); renderer.render(scene, camera) }
main().catch((e) => {
  window.__error = String(e?.stack ?? e)
  document.getElementById('error').textContent = window.__error
})
