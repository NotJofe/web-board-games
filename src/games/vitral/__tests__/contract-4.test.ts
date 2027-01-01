// Batería común, un número de jugadores por archivo para que corran en paralelo.
import { testGameContract } from '../../../engine/__tests__/contract';
import type { VitralState } from '../types';
import { entry } from './entry';

testGameContract<VitralState>(entry, { counts: [4], parts: 10, timeout: 120_000 });
