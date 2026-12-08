// Petite maison : premier modèle de démonstration.
// Repère : x, y en tenons ; z en plates (1 brique = 3 plates). Façade = côté y min.
import { Builder } from '../src/index.ts'

const b = new Builder({
  name: 'Petite maison',
  description: 'Maison blanche à toit rouge sur une plaque 16×16, avec un arbre et une allée.',
})

// Terrain
b.place('plate_16x16', 'green', [0, 0, 0])
const G = 1 // dessus de la plaque

// Murs : 10 × 8 tenons, 5 rangs de briques, avec porte et fenêtres
const door = { from: [7, 4, G], size: [2, 1, 12] } as const
const windows = [
  { from: [4, 4, G + 3], size: [2, 1, 6] }, // façade gauche
  { from: [10, 4, G + 3], size: [2, 1, 6] }, // façade droite
  { from: [12, 7, G + 3], size: [1, 2, 6] }, // pignon droit
  { from: [3, 7, G + 3], size: [1, 2, 6] }, // pignon gauche
  { from: [7, 11, G + 3], size: [2, 1, 6] }, // arrière
] as const
b.fill({
  color: 'white',
  from: [3, 4, G],
  size: [10, 8, 5],
  hollow: true,
  cut: [door, ...windows].map((c) => ({ from: [...c.from], size: [...c.size] })),
})

// Vitres : briques transparentes dans les ouvertures
for (const w of windows) b.fill({ color: 'trans_light_blue', from: [...w.from], size: [w.size[0], w.size[1], 2] })

// Toit à deux pans, débord d'un tenon, pignons blancs alignés sur les murs
b.roof({ color: 'red', from: [2, 3, G + 15], size: [12, 10], ridge: 'x', gable: { color: 'white', inset: 1 } })

// Allée devant la porte
b.place('tile_2x4', 'light_gray', [7, 0, G], 90)

// Arbre
b.place('brick_2x2', 'reddish_brown', [1, 13, G])
b.place('brick_2x2', 'reddish_brown', [1, 13, G + 3])
b.place('plate_4x4', 'green', [0, 12, G + 6])
b.place('brick_2x2', 'green', [1, 13, G + 7])
b.place('plate_2x2', 'bright_green', [1, 13, G + 10])

// Fleurs
b.place('round_plate_1x1', 'red', [4, 1, G])
b.place('round_plate_1x1', 'yellow', [5, 2, G])
b.place('round_plate_1x1', 'red', [11, 1, G])
b.place('round_plate_1x1', 'yellow', [12, 2, G])
b.place('round_plate_1x1', 'bright_pink', [13, 1, G])

export default b
