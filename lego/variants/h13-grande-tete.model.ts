// Eurasier en croissant de lune — sculpture murale en demi-ronde-bosse.
// La chienne est sur le dos, le dos arrondi comme un berceau : la tête, tournée
// vers le spectateur, forme la corne gauche du croissant ; une patte arrière
// dressée forme la corne droite ; l'autre se lève vers le spectateur, dans le
// sens du museau, et découvre le ventre ; le panache s'enroule sous la croupe.
//
// Contrairement à un relief posé à plat, elle se monte debout, comme une
// sculpture : x court le long du mur, z monte, y est l'épaisseur (le spectateur
// est du côté -y, le mur du côté +y). On voit donc les flancs lisses des
// briques, et chaque volume (collerette, museau, pattes) avance plus ou moins
// vers le spectateur. Le dos de la sculpture est plan, contre le mur.
import { Builder } from '../src/index.ts'

type P = [number, number, number] // x, y (épaisseur), u (hauteur), en tenons
const PLATES_PER_UNIT = 2.5
const S = 1 // échelle du dessin
const YM = -1 // plan médian de la chienne ; le mur coupe un peu en arrière
const YB = 1 // dernière rangée, contre le mur
const DROP = 1.3 // le dessous du berceau est arasé d'un demi-tenon : une assise plane

// ---------------------------------------------------------------- anatomie
type Region =
  | 'muzzle' | 'head' | 'ruff' | 'trunk' | 'tail' | 'plume'
  | 'front' | 'paw' | 'frontFar' | 'pawFar' | 'hind' | 'pawHind' | 'hindFar' | 'pawHindFar'
interface Shape { region: Region; inside: (p: P) => boolean }
const shapes: Shape[] = []

/** Ellipsoïde de révolution : centre [x, u], rayon r dans le plan du mur, centre yc et rayon ry en épaisseur. */
const ball = (region: Region, [cx, cu]: [number, number], r: number, yc = YM, ry = r) =>
  shapes.push({ region, inside: ([x, y, u]) => ((x - cx) ** 2 + (u - cu) ** 2) / r ** 2 + ((y - yc) / ry) ** 2 <= 1 })

/**
 * Membre : chaîne de cônes arrondis le long de points [x, u, rayon, rayon en épaisseur] ; à défaut du
 * dernier, `flat` écrase l'épaisseur.
 * `pow` > 2 donne une section plus carrée : les bords gardent le même aplomb sur plusieurs rangées
 * de profondeur, ce qui laisse la place aux pentes inversées 2×2.
 */
const limb = (region: Region, pts: ([number, number, number] | [number, number, number, number])[], yc = YM, flat = 1, pow = 2) => {
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, au, ra, ya = ra * flat] = pts[i]
    const [bx, bu, rb, yb = rb * flat] = pts[i + 1]
    const [dx, du] = [bx - ax, bu - au]
    shapes.push({ region, inside: ([x, y, u]) => {
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (u - au) * du) / (dx * dx + du * du || 1)))
      const r = ra + t * (rb - ra)
      return (Math.hypot(x - ax - t * dx, u - au - t * du) / r) ** pow + (Math.abs(y - yc) / (ya + t * (yb - ya))) ** pow <= 1
    } })
  }
}

/** Membre qui sort du mur : chaîne de cônes arrondis le long de points [x, y, u, rayon]. */
const reach = (region: Region, pts: [number, number, number, number][]) => {
  for (let i = 0; i + 1 < pts.length; i++) {
    const [a, b] = [pts[i], pts[i + 1]]
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
    shapes.push({ region, inside: ([x, y, u]) => {
      const t = Math.max(0, Math.min(1, ((x - a[0]) * d[0] + (y - a[1]) * d[1] + (u - a[2]) * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2)))
      return Math.hypot(x - a[0] - t * d[0], y - a[1] - t * d[1], u - a[2] - t * d[2]) <= a[3] + t * (b[3] - a[3])
    } })
  }
}

// Le croissant : l'échine suit un arc de cercle, de l'épaule (à gauche) à la croupe (à droite).
const ARC_C: [number, number] = [16.2, 17.4]
const ARC_R = 11.6
/** Point de l'arc à l'angle `deg` (0° à droite, 270° en bas), au rayon r. */
const arc = (deg: number, r = ARC_R): [number, number] => [
  ARC_C[0] + r * Math.cos((deg * Math.PI) / 180),
  ARC_C[1] + r * Math.sin((deg * Math.PI) / 180),
]
const polar = (x: number, u: number) => ({
  r: Math.hypot(x - ARC_C[0], u - ARC_C[1]),
  deg: ((Math.atan2(u - ARC_C[1], x - ARC_C[0]) * 180) / Math.PI + 360) % 360,
})

// L'ordre compte : la première forme qui contient un point lui donne sa région.
// Tête, corne gauche : sur le dos, elle tourne la tête vers le spectateur. On
// la voit donc de face, droite, le museau en avant du mur.
const HEAD: P = [6, -2.4, 22.4]
shapes.push({ region: 'head', inside: ([x, y, u]) => ((x - HEAD[0]) / 7.2) ** 2 + ((y - HEAD[1]) / 4.6) ** 2 + ((u - HEAD[2]) / 4.6) ** 2 <= 1 })
// Joues : le poil des bajoues élargit la face dès les yeux et la fond dans la collerette. L'ellipsoïde
// est assez haut et assez profond pour s'évaser sur quatre rangs : plus court, il ne dépassait que d'un
// tenon sur deux rangs et faisait deux « boulons » de chaque côté du museau.
shapes.push({ region: 'head', inside: ([x, y, u]) => ((x - HEAD[0]) / 8.3) ** 2 + ((y + 2.0) / 5.0) ** 2 + ((u - (HEAD[2] - 5.0)) / 6.0) ** 2 <= 1 })
// Les pattes avant et la patte arrière du premier plan sont posées à la main plus bas.
// L'autre patte arrière, dressée : c'est la corne droite du croissant. La cuisse ici ; le jarret et
// le pied sont posés à la main plus bas.
limb('hindFar', [[25.8, 13.0, 2.9], [26.8, 15.4, 2.1]], -0.6)
// Corps : collerette fournie, tronc en berceau, queue repliée et panache couché le long du dos.
ball('ruff', [6.2, 16.4], 5.2, YM, 4.4)
// Crinière : un large col de poil sous les joues, plus large que le crâne, qui noie le cou.
shapes.push({ region: 'ruff', inside: ([x, y, u]) => ((x - 6.0) / 8.4) ** 2 + ((y + 1.2) / 4.6) ** 2 + ((u - 14.2) / 5.0) ** 2 <= 1 })
// Panache en goutte : racine étroite sur la croupe, ventre large, pointe effilée vers l'avant.
limb('tail', [[30.0, 10.6, 1.7], [30.2, 8.6, 2.2]], YM, 0.9)
limb('plume', [[29.8, 6.8, 2.9], [27.2, 3.9, 2.3], [23.6, 2.4, 1.1]], YM, 0.95)
/** L'échine : la ligne médiane du tronc, de l'épaule à la croupe, [x, u, rayon]. Le milieu est le plus épais. */
// [angle, épaisseur vers le creux, épaisseur vers le dehors, rayon en profondeur] : la poitrine est
// profonde et avance vers le spectateur, la taille se creuse vers l'aine.
const SPINE_T = [[192, 3.2, 3.0, 3.4], [210, 4.4, 4.0, 4.4], [230, 5.4, 4.4, 5.2], [250, 5.3, 4.5, 5.2], [270, 4.7, 4.5, 4.7], [290, 4.3, 4.5, 4.3], [310, 4.3, 4.4, 4.3], [328, 4.3, 4.3, 4.0]]
/** Section du tronc à l'angle `deg` : [épaisseur vers le creux, vers le dehors, en profondeur], interpolées. */
const section = (deg: number) => {
  const i = Math.max(1, SPINE_T.findIndex((s) => s[0] >= deg) === -1 ? SPINE_T.length - 1 : SPINE_T.findIndex((s) => s[0] >= deg))
  const [a, b] = [SPINE_T[i - 1], SPINE_T[i]]
  const t = Math.max(0, Math.min(1, (deg - a[0]) / (b[0] - a[0])))
  return [1, 2, 3].map((k) => a[k] + t * (b[k] - a[k]))
}
const SPINE = SPINE_T
  .map(([deg, inn, out, ry]) => [...arc(deg, ARC_R + (out - inn) / 2), (inn + out) / 2, ry] as [number, number, number, number])
limb('trunk', SPINE, YM, 1, 2.5)

const region = (p: P): Region | null => (p[1] > YB + 0.5 ? null : shapes.find((s) => s.inside(p))?.region ?? null)

// ------------------------------------------------------------ voxelisation
const X0 = -5, X1 = Math.ceil(35 * S), Y0 = -Math.ceil(9 * S) - 1, COURSES = Math.ceil((29 * S * PLATES_PER_UNIT) / 3)
const W = X1 - X0 + 1
const D = YB - Y0 + 1
const idx = (x: number, y: number, c: number) => (c * D + (y - Y0)) * W + (x - X0)
const inBox = (x: number, y: number, c: number) => x >= X0 && x <= X1 && y >= Y0 && y <= YB && c >= 0 && c < COURSES
/** Centre d'une cellule, ramené aux unités du dessin. */
const center = (x: number, y: number, c: number): P => [x / S, y / S, (c * 3 + 1.5) / PLATES_PER_UNIT / S + DROP]
const grid: (Region | null)[] = new Array(W * D * COURSES).fill(null)
for (let c = 0; c < COURSES; c++)
  for (let y = Y0; y <= YB; y++) for (let x = X0; x <= X1; x++) grid[idx(x, y, c)] = region(center(x, y, c))
const get = (x: number, y: number, c: number) => (inBox(x, y, c) ? grid[idx(x, y, c)] : null)

const courseAt = (u: number) => Math.floor(((u - DROP) * S * PLATES_PER_UNIT) / 3)
const put = (r: Region | null, x: number, y: number, c: number) => { grid[idx(x, y, c)] = r }

// Pattes avant, posées à la main : tendues en biais vers l'intérieur du croissant, sans poignet cassé.
// Elles sortent de l'épaule, large de quatre tenons et profonde de trois, qui descend jusqu'au corps,
// puis montent d'un tenon par rang (encorbellement à 45°) jusqu'au bout de patte, griffes en avant.
// Celle du fond part trois tenons plus loin et un rang plus haut : ses doigts dépassent derrière l'autre.
const flat = new Set<string>() // cellules "x,y,c" qui portent une pièce posée à la main : briques pleines, pas de pente
const claws: { at: [number, number, number]; rot: 0 | 90 | 180 | 270 }[] = []
const LEGS = [
  // y0 : rangée de face de l'avant-bras ; ys : celle de l'épaule ; rows : [rang, x min, x max], de l'épaule au bout de patte
  { leg: 'front', paw: 'paw', y0: -5, ys: -5, rows: [[9, 12, 15], [10, 13, 16], [11, 14, 16], [12, 15, 17], [13, 16, 18]] },
  { leg: 'frontFar', paw: 'pawFar', y0: 0, ys: -1, rows: [[10, 15, 18], [11, 16, 19], [12, 17, 19], [13, 18, 20], [14, 19, 21]] },
] as const
for (const { leg, paw, y0, ys, rows } of LEGS) {
  rows.forEach(([c, xa, xb], i) => {
    const tip = i === rows.length - 1
    const ya = i < 2 ? ys : y0, yb = i < 2 ? ys + 2 : y0 + 1
    for (let y = ya; y <= yb; y++)
      for (let x = xa; x <= xb; x++) {
        put(tip && x > xa ? paw : leg, x, y, c)
        if (tip) flat.add(`${x},${y},${c}`)
        if (i === 0) for (let cc = c - 1; cc >= 0 && !get(x, y, cc); cc--) put(leg, x, y, cc)
      }
  })
  const [c, , xb] = rows[rows.length - 1]
  claws.push({ at: [xb, y0, c * 3 - 1], rot: 90 }) // sous le bout des doigts, pointes en avant
}

// Patte arrière du premier plan, posée à la main : la chienne est sur le dos, la patte part de la
// hanche droit vers le spectateur, comme le museau. Elle avance de deux tenons par rang (chaque rang
// recouvre le précédent de deux tenons) : la cuisse, large de quatre, le canon, de trois, puis le pied,
// long de quatre tenons et large de deux.
const HIND_C = 8 // rang de la hanche
const HIND: [number, number, number, number][] = [[0, 22, 25, -6], [1, 23, 25, -8], [2, 23, 24, -10]] // [rang, x min, x max, y de face]
for (const [k, xa, xb, yf] of HIND)
  for (let x = xa; x <= xb; x++) for (let y = yf; y <= yf + 3; y++) put(k === HIND.length - 1 ? 'pawHind' : 'hind', x, y, HIND_C + k)

// Jarret et pied de la patte dressée, posés à la main : [rang, x min, x max]. Le canon repart vers
// l'intérieur au-dessus du talon, qui pointe à droite.
const cut = courseAt(16.4)
for (let c = cut; c < COURSES; c++)
  for (let y = Y0; y <= YB; y++) for (let x = 20; x <= X1; x++) if (get(x, y, c) === 'hindFar') put(null, x, y, c)
const HOCK: [number, number, number, Region][] = [
  [cut, 25, 28, 'hindFar'],
  [cut + 1, 26, 29, 'hindFar'], [cut + 2, 26, 29, 'hindFar'], // le jarret : le talon pointe vers l'extérieur, le canon repart d'un tenon en retrait
  // Le canon puis le pied : le bord intérieur reste d'aplomb, l'extérieur rentre en pente jusqu'à la pointe.
  [cut + 3, 26, 28, 'hindFar'], [cut + 4, 26, 28, 'hindFar'], [cut + 5, 26, 27, 'hindFar'], [cut + 6, 26, 27, 'pawHindFar'], [cut + 7, 26, 27, 'pawHindFar'],
]
// Le talon (x = 29) n'a que deux tenons de profondeur : une pente inversée 2×2 le porte sans laisser d'encoche.
for (const [c, xa, xb, r] of HOCK) for (let x = xa; x <= xb; x++) for (const y of [-2, -1, 0]) if (x < 29 || y < 0) put(r, x, y, c)

// Pas de créneaux sur le corps : une cellule seule sur son rang (ni voisine à gauche ni à droite) et
// sans rien dessus ferait une dent d'un tenon sur la ligne du ventre ou du dos.
for (let pass = 0; pass < 2; pass++)
  for (let c = COURSES - 1; c >= 1; c--)
    for (let y = Y0; y <= YB; y++)
      for (let x = X0; x <= X1; x++) {
        const r = get(x, y, c)
        if ((r === 'trunk' || r === 'ruff') && !get(x - 1, y, c) && !get(x + 1, y, c) && !get(x, y, c + 1)) put(null, x, y, c)
      }

// Museau, posé à la main : mâchoire du haut sur deux rangs (le chanfrein descend en pente vers la
// truffe), mâchoire du bas un rang dessous, plus courte de deux tenons. Trois tenons de large, pris
// dans la tête jusqu'au plan médian.
const HEAD_C = courseAt(HEAD[2]) // rang du centre de la tête
const EYE_C = HEAD_C
const NOSE_C = HEAD_C - 3 // rang de la truffe, le bas de la mâchoire du haut
const NOSE_Y = -9 // bout de la truffe, trois tenons en avant de la face
for (const x of [HEAD[0] - 1, HEAD[0], HEAD[0] + 1]) {
  for (let y = NOSE_Y; y <= -3; y++) grid[idx(x, y, NOSE_C)] = 'muzzle'
  // Le chanfrein remonte en deux pentes, d'un tenon par rang, jusqu'entre les yeux.
  for (let y = NOSE_Y + 1; y <= -3; y++) grid[idx(x, y, NOSE_C + 1)] = 'muzzle'
  for (let y = NOSE_Y + 2; y <= -3; y++) grid[idx(x, y, NOSE_C + 2)] = 'muzzle'
  // La mâchoire du bas, gueule fermée : un rang sous celle du haut, plus courte d'un tenon.
  for (let y = NOSE_Y + 1; y <= -3; y++) grid[idx(x, y, NOSE_C - 1)] = 'muzzle'
}
// Touffe du menton : elle porte le bout brun de la mâchoire du bas.
for (const x of [HEAD[0] - 1, HEAD[0], HEAD[0] + 1]) for (const y of [NOSE_Y + 2, NOSE_Y + 3, NOSE_Y + 4]) grid[idx(x, y, NOSE_C - 2)] ??= 'ruff'
// Le stop : entre les yeux, le front avance d'un tenon et prolonge la pente du chanfrein.
if (NOSE_Y + 3 < -5) for (const x of [HEAD[0] - 1, HEAD[0], HEAD[0] + 1]) put('head', x, NOSE_Y + 3, EYE_C)
// Babines : un tenon en avant de la face de chaque côté de la truffe, le museau s'évase vers sa base.
for (const x of [HEAD[0] - 2, HEAD[0] + 2]) for (const c of [NOSE_C, NOSE_C + 1]) for (const y of [-7, -6]) put('head', x, y, c)
for (const x of [HEAD[0] - 2, HEAD[0] + 2]) for (const y of [-7, -6]) put('head', x, y, NOSE_C - 1)
// La face est plane autour du museau et des yeux : rien n'y est en porte-à-faux.
const FACE_Y = -6
for (let c = NOSE_C - 1; c <= EYE_C + 1; c++)
  for (let x = HEAD[0] - 4; x <= HEAD[0] + 4; x++)
    for (let y = FACE_Y; y <= -3; y++) grid[idx(x, y, c)] ??= 'head'

// Sommet du crâne : une houppe de trois tenons entre les oreilles ; les oreilles, larges de trois
// tenons, sortent des épaules du crâne, un rang plus bas, et dépassent la houppe d'un rang.
const CROWN_C = HEAD_C + 4
const EAR_Y = Math.round(HEAD[1])
for (let y = Y0; y <= YB; y++)
  for (let x = X0; x <= X1; x++) {
    for (let c = CROWN_C; c < COURSES; c++) if (get(x, y, c) === 'head') put(null, x, y, c)
    if (Math.abs(x - HEAD[0]) <= 2 && y >= -4 && y <= 0) put('head', x, y, CROWN_C)
    if (y <= -6 && get(x, y, CROWN_C - 1) === 'head') put(null, x, y, CROWN_C - 1)
  }
const EAR_DX = [6, 5, 4] // du bord extérieur vers l'intérieur
// Épaule du crâne : un tenon de plus de chaque côté, un rang sous l'oreille (une pente y tombe vers la joue).
for (const side of [-1, 1]) for (const d of EAR_DX) for (const y of [EAR_Y, EAR_Y + 1])
  for (let c = CROWN_C - 1; c >= 0 && !get(HEAD[0] + side * d, y, c); c--) put('head', HEAD[0] + side * d, y, c)

/** Visible : un des 26 voisins est vide. Le mur (y > YB) compte comme plein. */
const isSurface = (x: number, y: number, c: number) => {
  for (let dc = -1; dc <= 1; dc++)
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) if (y + dy <= YB && !get(x + dx, y + dy, c + dc)) return true
  return false
}
/** Cachée : ni en surface ni voisine d'une cellule de surface (peau de deux tenons). */
const isHidden = (x: number, y: number, c: number) => {
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) if (y + dy <= YB && isSurface(x + dx, y + dy, c)) return false
  return true
}

// ---------------------------------------------------------------- couleurs
const COAT = 'dark_orange' // robe fauve-roux
const LIGHT = 'medium_nougat' // ventre, plastron, culottes, bas des pattes, trait du flanc
const CREAM = 'tan' // panache
const MASK = 'dark_brown' // masque autour du museau, pointe des oreilles
const HIDDEN = 'tan' // briques intérieures : couleur courante

/**
 * Ventre : la face du corps tournée vers le creux du croissant, des pattes avant à l'aine. La valeur
 * va de 0 sur l'échine à 1 sur la ligne du ventre. Elle ne dépend pas de la profondeur : sur un même
 * rang, la cellule du bord et sa voisine ont la même couleur, et une pente peut les couvrir toutes deux.
 */
const bellyDepth = (x: number, u: number) => {
  const { r, deg } = polar(x, u)
  return deg < 222 ? -1 : (ARC_R - r) / section(deg)[0]
}
/**
 * Trait plus clair du flanc (la marque « de harnais » des spitz), en arrière des pattes avant : large
 * de trois tenons sous le ventre, il s'effile en biais vers le dos et s'arrête avant la quille.
 */
const STRIPE: Record<number, number[]> = { 8: [14, 15], 7: [14, 15], 6: [13, 14], 5: [13, 14], 4: [12, 13, 14], 3: [12, 13] }
const stripe = (x: number, u: number) => STRIPE[courseAt(u)]?.includes(Math.round(x)) ?? false

function coat(r: Region, [x, y, u]: P): string {
  switch (r) {
    case 'muzzle': return 'black'
    case 'head': case 'ruff': {
      // Un croissant plus clair épouse le masque : sous les yeux, le long des babines, puis sous le menton.
      const dx = Math.abs(x - HEAD[0]), c = courseAt(u)
      // Crinière : seules les mèches basses et extérieures s'éclaircissent.
      if (r === 'ruff' && c <= courseAt(12.4) && dx >= 5.5) return LIGHT
      return COAT
    }
    case 'trunk':
      if (stripe(x, u)) return CREAM
      if (bellyDepth(x, u) > 0.15) {
        // Le bidou crème, au milieu du ventre, toujours bordé de clair.
        const { deg } = polar(x, u)
        return deg > 262 && deg < 312 && bellyDepth(x, u) > 0.6 ? CREAM : LIGHT
      }
      return COAT
    case 'tail': return COAT
    case 'plume': return polar(x, u).r < ARC_R + 5.4 ? LIGHT : CREAM // un liseré clair contre le dos
    case 'front': case 'frontFar': return COAT
    case 'hind': return COAT
    case 'hindFar': return COAT
    case 'paw': case 'pawFar': case 'pawHind': case 'pawHindFar': return LIGHT // les doigts, à peine plus clairs que le pelage
  }
}

const colors = new Map<string, string>() // "x,y,c" -> couleur
for (let c = 0; c < COURSES; c++)
  for (let y = Y0; y <= YB; y++)
    for (let x = X0; x <= X1; x++) {
      const r = get(x, y, c)
      // Le museau et la patte levée gardent leur couleur à cœur : de longues briques les prennent dans la masse.
      if (r) colors.set(`${x},${y},${c}`, r !== 'muzzle' && r !== 'hind' && r !== 'pawHind' && isHidden(x, y, c) ? HIDDEN : coat(r, center(x, y, c)))
    }

// Pas de brique seule de sa couleur sous la quille : elle ne tiendrait que par un tenon.
for (let y = Y0; y <= YB; y++)
  for (let x = X0; x <= X1; x++) {
    const k = colors.get(`${x},${y},0`)
    if (k && ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => colors.get(`${x + dx},${y + dy},0`) === k)) { colors.delete(`${x},${y},0`); put(null, x, y, 0) }
  }

/** Cellule la plus proche du spectateur dans une colonne, à un rang donné. */
const front = (x: number, c: number) => {
  for (let y = Y0; y <= YB; y++) if (get(x, y, c)) return y
  return null
}

// Masque : les babines brunes de chaque côté du museau noir et le chanfrein, sans toucher les yeux.
const maskCells: [number, number][] = [
  [HEAD[0] - 2, NOSE_C], [HEAD[0] + 2, NOSE_C], [HEAD[0] - 2, NOSE_C + 1], [HEAD[0] + 2, NOSE_C + 1],
]
// Le museau est brun sur ce qui dépasse de la face ; restent noirs la truffe, les lèvres du bas et le
// cœur du museau, pris dans la tête par de longues briques (le brun n'existe qu'en petites pièces).
const MUZZLE_IN = -6 // en arrière de ce plan, le museau est noyé dans la tête
for (const x of [HEAD[0] - 1, HEAD[0] + 1]) for (let y = NOSE_Y; y < MUZZLE_IN; y++) colors.set(`${x},${y},${NOSE_C}`, MASK)
for (const x of [HEAD[0] - 1, HEAD[0], HEAD[0] + 1]) {
  for (let y = NOSE_Y + 1; y < MUZZLE_IN; y++) colors.set(`${x},${y},${NOSE_C + 1}`, MASK)
  for (let y = NOSE_Y + 2; y <= MUZZLE_IN; y++) colors.set(`${x},${y},${NOSE_C + 2}`, MASK)
}
for (const x of [HEAD[0] - 1, HEAD[0], HEAD[0] + 1]) for (const y of [NOSE_Y + 1, NOSE_Y + 2]) colors.set(`${x},${y},${NOSE_C - 1}`, MASK)
for (const [x, c] of maskCells) {
  const y = front(x, c)
  if (y !== null) for (const yy of [y, y + 1]) if (get(x, yy, c) === 'head' || get(x, yy, c) === 'ruff') colors.set(`${x},${yy},${c}`, MASK)
}

// Le masque remonte entre les yeux puis en liste sur le front ; une tache crème sous chaque œil.
const paint = (x: number, c: number, k: string) => {
  const y = front(x, c)
  if (y !== null) for (const yy of [y, y + 1]) if (get(x, yy, c) === 'head' || get(x, yy, c) === 'ruff') colors.set(`${x},${yy},${c}`, k)
}
paint(HEAD[0], EYE_C, MASK)
paint(HEAD[0], EYE_C + 1, MASK)
// Masque en triangle : large au museau, il prend le coin intérieur des yeux et file en un trait fin
// sur le front ; un rang brun-roux fait la transition, de l'orange chaud sous les yeux.
const RED = 'reddish_brown', WARM = 'orange'
const MASK_ROWS: [number, number[], number[], number[]][] = [ // [rang, dx brun foncé, dx brun-roux, dx orange]
  [EYE_C + 3, [0], [], []],
  [EYE_C + 2, [0], [], []],
  [EYE_C + 1, [0], [1], []],
  [EYE_C, [0, 1], [2], []],
  [EYE_C - 1, [2], [], [3, 4]],
  [EYE_C - 2, [2], [3], []],
  [NOSE_C, [2], [3], []],
  [NOSE_C - 1, [2], [3], []],
  [NOSE_C - 2, [0, 1], [2], []],
]
for (const [c, dk, rd, or] of MASK_ROWS)
  for (const s of [-1, 1]) {
    for (const d of dk) paint(HEAD[0] + s * d, c, MASK)
    for (const d of rd) paint(HEAD[0] + s * d, c, RED)
    for (const d of or) paint(HEAD[0] + s * d, c, WARM)
  }

// Yeux mi-clos : deux plates noires sous une paupière fauve, à fleur de la tête.
const plateColors = new Map<string, string>() // "x,y,z" -> couleur, prioritaire
const eyeCourse = EYE_C
const eyes = [HEAD[0] - 4, HEAD[0] - 3, HEAD[0] + 3, HEAD[0] + 4].map((x) => ({ x, y: front(x, eyeCourse) }))
for (const e of eyes) if (e.y !== null) {
  for (const k of [0, 1]) plateColors.set(`${e.x},${e.y},${eyeCourse * 3 + k}`, 'black')
  plateColors.set(`${e.x},${e.y},${eyeCourse * 3 + 2}`, LIGHT) // paupière
}

// Le masque s'élargit en coin sous la liste : une plate sombre relie le bas des yeux au chanfrein.

// Langue bleu-violacé : une plate fine pincée entre les deux mâchoires, qui dépasse d'un tenon devant
// la truffe. Rien de plus épais : la mâchoire du bas reste entière dessous.
for (let y = NOSE_Y - 1; y <= NOSE_Y + 2; y++) plateColors.set(`${HEAD[0]},${y},${NOSE_C * 3}`, 'medium_lavender')
// Liseré gris clair de la lèvre, de chaque côté de la langue, sous la truffe.
for (const x of [HEAD[0] - 1, HEAD[0] + 1]) for (const y of [NOSE_Y, NOSE_Y + 1]) plateColors.set(`${x},${y},${NOSE_C * 3}`, 'light_gray')

// Suspension : deux briques à trou noyées dans le dos de la sculpture, derrière
// la tête et derrière la cuisse. Le trou est parallèle au mur ; une encoche d'un
// tenon de chaque côté laisse passer la cordelette. Les briques posées
// par-dessus sont poussées vers le haut par la cordelette : la charge passe en
// compression dans toute la masse au lieu de tirer sur deux tenons.
const HOOK = 'reddish_brown' // couleur à part : la brique à trou ne doit fusionner avec aucune voisine
const hooks = [{ x: HEAD[0], c: courseAt(HEAD[2] - 1.7) }, { x: Math.round(25 * S), c: courseAt(12.0) }]
for (const h of hooks) {
  for (const y of [YB - 1, YB]) {
    if (!get(h.x, y, h.c) || !get(h.x, y, h.c + 1) || !get(h.x, y, h.c - 1)) throw new Error(`accroche hors de la masse en ${h.x},${y},${h.c}`)
    colors.set(`${h.x},${y},${h.c}`, HOOK)
    for (const dx of [-1, 1]) colors.delete(`${h.x + dx},${y},${h.c}`)
    // Le rang du dessus, d'une seule couleur à part : une brique 2×4 coiffe l'accroche et répartit
    // l'effort de la cordelette sur huit tenons.
    for (let x = h.x - 1; x <= h.x + 2; x++) {
      if (!get(x, y, h.c + 1) || !get(x, y, h.c + 2)) throw new Error(`renfort d'accroche à découvert en ${x},${y},${h.c + 1}`)
      colors.set(`${x},${y},${h.c + 1}`, HOOK)
    }
  }
}

// Oreilles : deux cellules au sommet de la tête, de chaque côté.
const top = (x: number, y: number) => {
  for (let c = COURSES - 1; c >= 0; c--) if (get(x, y, c)) return (c + 1) * 3
  return 0
}
const ears = [-1, 1].map((side) => ({ side, xs: EAR_DX.map((d) => HEAD[0] + side * d), y: EAR_Y, z: CROWN_C * 3 }))
const underEar = (x: number, y: number, z: number) => ears.some((e) => (y === e.y || y === e.y + 1) && e.xs.includes(x) && z === e.z - 3)

// Griffes : une plate 1×2 à trois dents sous le bout des deux pattes avant, les dents dans l'axe de
// la patte (vers la droite). Les pattes arrière restent nues.
const CLAW = 'black'
for (const k of claws) {
  const [x, y, z] = k.at
  const c = (z + 1) / 3 // rang du bout de patte, qui porte la griffe par-dessous
  for (const yy of [y, y + 1]) {
    if (!colors.has(`${x},${yy},${c}`) || colors.has(`${x},${yy},${c - 1}`)) throw new Error(`griffe mal posée en ${x},${yy},${z}`)
    if (colors.has(`${x + 1},${yy},${c - 1}`)) throw new Error(`griffe gênée en ${x + 1},${yy},${z}`)
  }
}

/** Aileron dorsal « requin » amovible, suspendu sous le dos. Mettre à false pour le croissant seul. */
const AILERON = true

// -------------------------------------------------------------- construction
const b = new Builder({
  name: 'Eurasier croissant de lune',
  description:
    'Sculpture murale : une Eurasier fauve sur le dos, arrondie en croissant de lune, la tête tournée vers vous, une patte arrière levée vers l\'avant. ' +
    'Deux briques à trou cachées au dos (derrière la tête et la cuisse) reçoivent la cordelette : l\'enfiler au moment de poser ces briques. ' +
    'Bonus : un aileron de requin gris, amovible, se clipse sous le dos.',
})

// Les joues dépassent d'un tenon de chaque côté de la tête : leurs pentes tombent sur le côté, jamais vers le spectateur.
const cheek = (x: number, y: number, z: number, dy: number) => dy !== 0 && Math.abs(x - HEAD[0]) >= 7 && get(x, y, Math.floor(z / 3)) === 'head'

b.sculpt({
  prune: true, // pas de brique pendue sous une autre
  from: [X0, Y0, 0],
  size: [W, D, COURSES * 3],
  voxel: (x, y, z) => plateColors.get(`${x},${y},${z}`) ?? colors.get(`${x},${y},${Math.floor(z / 3)}`) ?? null,
  // Pas de pente vers le mur (le dos reste plan), ni sous les oreilles, ni sur les bouts de pattes, ni autour des yeux.
  // Pas de pente en travers sur le museau : elle ne tomberait que d'un côté et le rendrait dissymétrique.
  smooth: (x, y, z, dx, dy) => !cheek(x, y, z, dy) && (dy !== 1 || ['hind', 'pawHind'].includes(get(x, y, Math.floor(z / 3)) ?? '')) && (z === 0 || !!get(x, y, Math.floor(z / 3) - 1)) && !(['pawHindFar', 'hindFar'].includes(get(x, y, Math.floor(z / 3)) ?? '') && Math.floor(z / 3) >= cut + 5 && dx !== 1) && !(['paw', 'pawFar'].includes(get(x, y, Math.floor(z / 3)) ?? '') && dx !== 1) && !((dx !== 0 || Math.floor(z / 3) <= NOSE_C) && get(x, y, Math.floor(z / 3)) === 'muzzle') && !underEar(x, y, z) && !flat.has(`${x},${y},${Math.floor(z / 3)}`) && !(dy === -1 && Math.floor(z / 3) <= EYE_C + 1 && Math.floor(z / 3) >= NOSE_C - 1 && Math.abs(x - HEAD[0]) === 2 && get(x, y, Math.floor(z / 3)) === 'head' && y < -5) && !(Math.floor(z / 3) >= EYE_C + 1 && get(x, y, Math.floor(z / 3)) === 'head' && dy === -1),
  // Dessous du croissant : des pentes inversées à la place des marches, sauf contre le mur et sur le museau et les bouts de pattes.
  smoothUnder: (x, y, z, dx, dy) => dy !== 1 && !!get(x, y, Math.floor(z / 3) + 1) && !cheek(x, y, z, dy) && !['muzzle', 'paw', 'pawFar'].includes(get(x, y, Math.floor(z / 3)) ?? '') && !flat.has(`${x},${y},${Math.floor(z / 3)}`),
})

for (const h of hooks) b.retype([h.x, YB, h.c * 3], 'technic_brick_1x2')

// Oreilles dressées : une brique et une pente à pointe sombre, bord extérieur vertical.
// Oreilles en triangle : bord extérieur vertical, bord intérieur en deux pentes ; l'intérieur du
// pavillon (rangée de face) est sombre, le dos et le bord extérieur sont fauves.
for (const e of ears)
  for (const y of [e.y, e.y + 1]) {
    // Triangle de trois tenons sur deux rangs : pente extérieure en bas, pente intérieure en haut.
    const [xo, xm, xi] = e.xs
    const k = y === e.y ? MASK : COAT
    const outRot = e.side === 1 ? 90 : 270, inRot = e.side === 1 ? 270 : 90
    b.place('slope_45_2x1', COAT, [Math.min(xo, xm), y, e.z], outRot)
    b.place('brick_1x1', k, [xi, y, e.z])
    b.place('slope_45_2x1', k, [Math.min(xm, xi), y, e.z + 3], inRot)
  }

// Truffe lisse : une tuile noire en travers du bout du museau.
b.place('tile_1x3', 'black', [HEAD[0] - 1, NOSE_Y, (NOSE_C + 1) * 3])

// Les griffes s'accrochent sous le bout de la patte, par leurs deux tenons.
for (const k of claws) b.place('plate_1x2_teeth', CLAW, k.at, k.rot)

// Finition : des tuiles lisses sur les tenons restés nus (le ventre, le crâne, les bouts de pattes).
b.tileStuds((x, y, z) => !(x === HEAD[0] && y === NOSE_Y - 1 && z === NOSE_C * 3 + 1)) // pas sur le bout de la langue, qui reste fine

// Bonus « requin » : un aileron dorsal gris sous le dos, pointe vers la queue. Il se clipse sous le
// ventre du croissant une fois le reste monté (étape imposée) et s'enlève d'un geste.
if (AILERON) {
  const FIN = 'dark_gray'
  const x0 = 14, y0 = YM - 1, STEP = 999
  const rear = ['brick_2x4', 'brick_2x3', 'brick_2x2', 'brick_1x2', null] as const
  rear.forEach((part, i) => {
    const z = -3 * (i + 1)
    b.place('slope_45_2x2_inv', FIN, [x0 + i, y0, z], 270, STEP) // bord d'attaque, côté tête
    if (part) b.place(part, FIN, [x0 + i + 2, y0, z], part === 'brick_1x2' ? 90 : 0, STEP)
  })
}

export default b
