// Table de couleurs : une seule source pour LDraw, BrickLink, Rebrickable et LEGO.
// Chaque ligne est vérifiée contre color_mappings.csv de Rebrickable par
// scripts/build-data.ts (qui échoue en cas d'écart). L'id Rebrickable est le
// code LDraw sauf mention contraire (ex. Trans-Light Blue : LDraw 43, Rebrickable 41).

export interface Color {
  /** Identifiant utilisé dans les modèles. */
  id: string
  /** Nom BrickLink / Rebrickable. */
  name: string
  /** Code couleur LDraw. */
  ldraw: number
  /** Id couleur Rebrickable. */
  rebrickable: number
  /** Id couleur BrickLink (liste d'achat XML). */
  bricklink: number
  /** Id couleur LEGO (Pick a Brick). */
  lego: number
  hex: string
  transparent?: boolean
}

const c = (
  id: string, name: string, ldraw: number, bricklink: number, lego: number, hex: string, transparent = false,
  rebrickable = ldraw,
): Color => ({ id, name, ldraw, rebrickable, bricklink, lego, hex, ...(transparent ? { transparent } : {}) })

export const COLORS: Color[] = [
  c('black', 'Black', 0, 11, 26, '#1B2A34'),
  c('white', 'White', 15, 1, 1, '#F4F4F4'),
  c('light_gray', 'Light Bluish Gray', 71, 86, 194, '#969696'),
  c('dark_gray', 'Dark Bluish Gray', 72, 85, 199, '#646464'),
  c('red', 'Red', 4, 5, 21, '#B40000'),
  c('dark_red', 'Dark Red', 320, 59, 154, '#720012'),
  c('blue', 'Blue', 1, 7, 23, '#1E5AA8'),
  c('dark_blue', 'Dark Blue', 272, 63, 140, '#19325A'),
  c('medium_blue', 'Medium Blue', 73, 42, 102, '#7396C8'),
  c('medium_azure', 'Medium Azure', 322, 156, 322, '#68C3E2'),
  c('dark_azure', 'Dark Azure', 321, 153, 321, '#469BC3'),
  c('yellow', 'Yellow', 14, 3, 24, '#FAC80A'),
  c('bright_light_orange', 'Bright Light Orange', 191, 110, 191, '#FCAC00'),
  c('orange', 'Orange', 25, 4, 106, '#D67923'),
  c('dark_orange', 'Dark Orange', 484, 68, 38, '#91501C'),
  c('green', 'Green', 2, 6, 28, '#00852B'),
  c('dark_green', 'Dark Green', 288, 80, 141, '#00451A'),
  c('bright_green', 'Bright Green', 10, 36, 37, '#58AB41'),
  c('lime', 'Lime', 27, 34, 119, '#A5CA18'),
  c('sand_green', 'Sand Green', 378, 48, 151, '#708E7C'),
  c('tan', 'Tan', 19, 2, 5, '#D7BA8C'),
  c('dark_tan', 'Dark Tan', 28, 69, 138, '#897D62'),
  c('reddish_brown', 'Reddish Brown', 70, 88, 192, '#5F3109'),
  c('dark_brown', 'Dark Brown', 308, 120, 308, '#372100'),
  c('medium_nougat', 'Medium Nougat', 84, 150, 312, '#AA7D55'),
  c('bright_pink', 'Bright Pink', 29, 104, 222, '#FF9ECD'),
  c('dark_pink', 'Dark Pink', 5, 47, 221, '#D3359D'),
  c('magenta', 'Magenta', 26, 71, 124, '#901F76'),
  c('dark_purple', 'Dark Purple', 85, 89, 268, '#441A91'),
  c('medium_lavender', 'Medium Lavender', 30, 157, 324, '#A06EB9'),
  c('trans_clear', 'Trans-Clear', 47, 12, 40, '#FCFCFC', true),
  c('trans_light_blue', 'Trans-Light Blue', 43, 15, 42, '#AEE9EF', true, 41),
  c('trans_red', 'Trans-Red', 36, 17, 41, '#C91A09', true),
  c('trans_yellow', 'Trans-Yellow', 46, 19, 44, '#F5CD2F', true),
  c('trans_green', 'Trans-Green', 34, 20, 48, '#237841', true),
]

const byId = new Map(COLORS.map((col) => [col.id, col]))
const byLdraw = new Map(COLORS.map((col) => [col.ldraw, col]))
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')
const byName = new Map(COLORS.map((col) => [norm(col.name), col]))

/** Accepte l'id (`light_gray`), le nom BrickLink (`Light Bluish Gray`) ou le code LDraw (71). */
export function findColor(ref: string | number): Color | undefined {
  if (typeof ref === 'number') return byLdraw.get(ref)
  const key = norm(ref)
  return byId.get(key) ?? byName.get(key) ?? (/^\d+$/.test(ref) ? byLdraw.get(Number(ref)) : undefined)
}
