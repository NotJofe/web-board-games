// Batería común, un número de jugadores por archivo para que corran en paralelo.
import { testGameContract } from '../../../engine/__tests__/contract';
import type { FuenteState } from '../types';
import { entry } from './entry';
import { alterHidden } from './helpers';

testGameContract<FuenteState>(entry, { counts: [3], alterHidden, timeout: 300_000 });
