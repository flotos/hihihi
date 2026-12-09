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
    c.visible = alone ? acc : c.userData.buildingStep < step
  })
  const ui = document.getElementById('step')
  if (ui) {
    ui.value = step
    document.getElementById('stepLabel').textContent = `Étape ${step} / ${total}`
    document.getElementById('stepParts').innerHTML = meta.steps[step - 1]
      .map((l) => `<li><span class="sw" style="background:${l.hex}"></span>${l.qty} × ${l.name} <em>${l.colorName}</em></li>`)
      .join('')
  }
}

/** Cadre la vue sur l'objet donné (le modèle entier, ou l'accessoire seul). */
function frame(object) {
  const box = new THREE.Box3().setFromObject(object)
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

window.__view = (name) => { resize(); setView(name); renderer.render(scene, camera) }
window.__step = (n) => { setStep(n); renderer.render(scene, camera) }
window.__accessory = (mode) => { setAccessory(ACC_MODES.indexOf(mode)); renderer.render(scene, camera) }
main().catch((e) => {
  window.__error = String(e?.stack ?? e)
  document.getElementById('error').textContent = window.__error
})
