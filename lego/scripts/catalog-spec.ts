// Liste des pièces supportées. La géométrie (dimensions, tenons, origine) est
// dérivée automatiquement de la bibliothèque LDraw par build-data.ts : pour
// ajouter une pièce à empreinte rectangulaire, il suffit d'une ligne ici.

export type Family = 'brick' | 'plate' | 'tile' | 'slope' | 'round' | 'technic'

export interface PartSpec {
  /** Identifiant lisible utilisé dans les modèles. */
  id: string
  /** Fichier LDraw (sans .dat). */
  ldraw: string
  family: Family
  /** Numéro BrickLink s'il diffère du numéro LDraw. */
  bricklink?: string
  /** Numéro Rebrickable s'il diffère du numéro LDraw. */
  rebrickable?: string
  /** Cellules [i, j] de l'empreinte en porte-à-faux : rien ne s'y accroche par-dessous (pentes inversées). */
  overhang?: [number, number][]
  /** Emprise horizontale [x min, z min, x max, z max] en LDU, quand la pièce déborde de la grille (dents). */
  extent?: [number, number, number, number]
}

const p = (id: string, ldraw: string, family: Family, extra: Partial<PartSpec> = {}): PartSpec => ({
  id, ldraw, family, ...extra,
})

export const PART_SPECS: PartSpec[] = [
  // Briques (hauteur 3 plates)
  p('brick_1x1', '3005', 'brick'),
  p('brick_1x2', '3004', 'brick'),
  p('brick_1x3', '3622', 'brick'),
  p('brick_1x4', '3010', 'brick'),
  p('brick_1x6', '3009', 'brick'),
  p('brick_1x8', '3008', 'brick'),
  p('brick_2x2', '3003', 'brick'),
  p('brick_2x3', '3002', 'brick'),
  p('brick_2x4', '3001', 'brick'),
  p('brick_2x6', '2456', 'brick'),
  p('brick_2x8', '3007', 'brick'),
  // Variantes sans tube : c'est sous ces numéros que LEGO produit les 1×2 / 1×4 transparentes
  p('brick_1x2_trans', '3065', 'brick'),
  p('brick_1x4_trans', '3066', 'brick'),
  // Plates
  p('plate_1x1', '3024', 'plate'),
  p('plate_1x2', '3023b', 'plate', { rebrickable: '3023' }),
  p('plate_1x3', '3623', 'plate'),
  p('plate_1x4', '3710', 'plate'),
  p('plate_1x6', '3666', 'plate'),
  p('plate_1x8', '3460', 'plate'),
  p('plate_2x2', '3022', 'plate'),
  p('plate_2x3', '3021', 'plate'),
  p('plate_2x4', '3020', 'plate'),
  p('plate_2x6', '3795', 'plate'),
  p('plate_2x8', '3034', 'plate'),
  p('plate_2x10', '3832', 'plate'),
  p('plate_4x4', '3031', 'plate'),
  p('plate_4x6', '3032', 'plate'),
  p('plate_4x8', '3035', 'plate'),
  p('plate_4x10', '3030', 'plate'),
  p('plate_6x6', '3958', 'plate'),
  p('plate_6x8', '3036', 'plate'),
  p('plate_6x10', '3033', 'plate'),
  p('plate_6x12', '3028', 'plate'),
  p('plate_8x8', '41539', 'plate'),
  p('plate_8x16', '92438', 'plate'),
  p('plate_16x16', '91405', 'plate'),
  // Tuiles lisses (pas de tenons)
  p('tile_1x1', '3070b', 'tile'),
  p('tile_1x2', '3069b', 'tile'),
  p('tile_1x3', '63864', 'tile'),
  p('tile_1x4', '2431', 'tile'),
  p('tile_1x6', '6636', 'tile'),
  p('tile_1x8', '4162', 'tile'),
  p('tile_2x2', '3068b', 'tile'),
  p('tile_2x4', '87079', 'tile'),
  // Pentes (toits)
  p('slope_45_2x1', '3040b', 'slope', { bricklink: '3040' }),
  p('slope_45_2x2', '3039', 'slope'),
  p('slope_45_2x3', '3038', 'slope'),
  p('slope_45_2x4', '3037', 'slope'),
  p('slope_33_3x1', '4286', 'slope'),
  p('slope_33_3x2', '3298', 'slope'),
  p('slope_33_3x4', '3297', 'slope'),
  p('slope_45_2x1_double', '3044b', 'slope'),
  p('slope_45_2x2_double', '3043', 'slope'),
  // Pentes inversées : le dessous ne s'accroche que sur la rangée pleine, l'autre rangée est en porte-à-faux
  p('slope_45_2x1_inv', '3665b', 'slope', { rebrickable: '3665', overhang: [[0, 0]] }),
  p('slope_45_2x2_inv', '3660b', 'slope', { rebrickable: '3660', overhang: [[0, 0], [1, 0]] }),
  // Pentes courbes et petites pentes : pour arrondir un membre, une patte, un bout de queue (tout reste sur la grille, tenons vers le haut)
  p('curved_2x1', '11477', 'slope'),
  p('curved_2x2', '15068', 'slope'),
  p('curved_3x1', '50950', 'slope'),
  p('curved_4x1', '61678', 'slope'),
  p('curved_1x1', '49307', 'slope'),
  p('cheese_1x1', '54200', 'slope'),
  p('cheese_1x2', '85984', 'slope'),
  // Griffes : plate 1×2 dont trois dents débordent d'un demi-tenon ; la rangée des dents est réservée, sans accroche
  p('plate_1x2_teeth', '15208', 'plate', { extent: [-20, -30, 20, 10], overhang: [[0, 0], [1, 0]] }),
  // Rondes
  p('round_brick_1x1', '3062b', 'round'),
  p('round_plate_1x1', '6141', 'round', { bricklink: '4073' }),
  p('round_brick_2x2', '3941', 'round'),
  p('round_plate_2x2', '4032a', 'round', { bricklink: '4032' }),
  p('round_tile_1x1', '98138', 'round'),
  // Briques à trou : pour passer une cordelette ou un axe (suspension, articulation)
  p('technic_brick_1x2', '3700', 'technic'),
]
