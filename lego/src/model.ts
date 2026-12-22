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
  /** Forme à laquelle la pièce appartient (`Model.forms`) ; sans forme, elle se pose à la fin, sur le tout assemblé. */
  form?: number
  /**
   * Rang de l'étape dans sa forme, calculé ailleurs (scripts/solidite/repare.py) : si toutes les pièces d'une forme en
   * ont un, la notice suit cet ordre au lieu de le chercher.
   */
  order?: number
}

/**
 * Un sous-ensemble monté à part, à plat sur la table, puis clipsé d'un bloc sur ceux qui le précèdent. `flip` : il se
 * monte à l'envers (une coque qui s'évase vers le haut devient une pyramide : plus rien n'est en porte-à-faux).
 */
export interface Form {
  id: number
  name: string
  flip?: boolean
  /** Pas un sous-ensemble : ses pièces se posent une à une sur ce qui est assemblé à ce moment-là. */
  onto?: boolean
}

export interface Model {
  name: string
  description?: string
  author?: string
  /** Formes, dans l'ordre où elles se montent et s'assemblent. */
  forms?: Form[]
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
