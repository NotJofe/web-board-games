import { testGameContract } from '../../../engine/__tests__/contract';
import { entry } from './entry';

testGameContract(entry, { counts: [2, 5] });
