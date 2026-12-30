// Batería común con 2 jugadores; 3 y 4 van repartidos en los archivos contract-<n>-<parte>.
// R33 y el apartado 10: las partidas largas superan el límite de 1000 jugadas por defecto.
import { testGameContract } from '../../../engine/__tests__/contract';
import { entry } from './entry';

testGameContract(entry, { counts: [2], maxMoves: 3000, parts: 8, timeout: 300_000 });
