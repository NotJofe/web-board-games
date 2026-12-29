// Batería común del contrato. Los números de jugadores se reparten entre tres archivos para
// que Vitest los ejecute en paralelo: aquí van el resto de comprobaciones y el de 6.
import { testGameContract } from '../../../engine/__tests__/contract';
import { entry } from './entry';

testGameContract(entry, { counts: [6] });
