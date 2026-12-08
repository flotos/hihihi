// Étude B — en marche : pattes en diagonale, tête portée en avant, langue sortie.
import { eurasierDebout } from '../eurasier-debout.ts'

export default eurasierDebout({
  name: 'Eurasier debout B - en marche',
  description: 'Étude de pose : au pas, pattes en diagonale, encolure tendue, langue sortie.',
  head: { dy: -1.4, dh: -2.2 },
  legs: { frontLeft: -3, frontRight: 2.4, hindLeft: 2.4, hindRight: -3 },
  tongue: true,
})
