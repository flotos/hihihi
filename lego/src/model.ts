// Format de modèle : une grille entière.
//   x, y : tenons (horizontal)   z : plates (vertical, 0 = sol)
//   1 brique = 3 plates de haut. 1 tenon = 8 mm, 1 plate = 3,2 mm.
// `at` désigne toujours le coin (x min, y min, z bas) de la pièce après rotation.
import type { Rot, Family } from './catalog.ts'

export interface Placement {
  part: string
  color: string
  x: number
  y: number
  z: number
  rot: Rot
  /** Étape de montage imposée : la pièce vient après toutes celles qui n'en ont pas, par valeur croissante (accessoire suspendu). */
  step?: number
  /**
   * Partie du modèle (une patte, la tête…) : la notice finit une partie avant d'entamer la suivante, par numéro
   * croissant. Une pièce sans partie suit celles sur lesquelles elle repose.
   */
  group?: number
}

export interface Model {
  name: string
  description?: string
  author?: string
  placements: Placement[]
}

export type Vec3 = [number, number, number]

/** Boîte en coordonnées de grille : coin `from`, taille [w, d, h] en tenons/tenons/plates. */
export interface Box {
  from: Vec3
  size: Vec3
}

export interface PlaceOp {
  op: 'place'
  part: string
  color: string
  at: Vec3
  rot?: Rot
  step?: number
}

export interface FillOp {
  op: 'fill'
  /** Famille de pièces utilisée pour remplir (défaut : brick). */
  family?: Extract<Family, 'brick' | 'plate' | 'tile'>
  color: string
  from: Vec3
  /** [largeur x, profondeur y, nombre de rangs]. Un rang = 3 plates (brick) ou 1 plate. */
  size: Vec3
  /** Ne garde que le pourtour (murs d'un tenon d'épaisseur). */
  hollow?: boolean
  /** Volumes retirés (portes, fenêtres) en coordonnées absolues. */
  cut?: Box[]
  /** Restreint les pièces utilisées (ids du catalogue). */
  only?: string[]
  /** Longueur maximale des pièces (défaut 8). */
  maxLength?: number
}

export interface RoofOp {
  op: 'roof'
  color: string
  /** Coin bas du toit ; z = dessus des murs. */
  from: Vec3
  /** [largeur x, profondeur y]. La dimension perpendiculaire au faîte doit être paire. */
  size: [number, number]
  /** Direction du faîte (défaut : la plus grande dimension). */
  ridge?: 'x' | 'y'
  /** Couleur de la faîtière (pentes doubles), si elle n'existe pas dans la couleur du toit. */
  ridgeColor?: string
  /** Pignons : remplit les triangles aux deux bouts, en retrait de `inset` tenons. */
  gable?: { color: string; inset?: number }
}

export type Op = PlaceOp | FillOp | RoofOp

/** Modèle déclaratif (JSON) : une liste d'opérations exécutées dans l'ordre. */
export interface ModelSpec {
  name: string
  description?: string
  author?: string
  ops: Op[]
}
