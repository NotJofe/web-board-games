import { vitralGame } from '..';
import { vitralEasyBot, vitralNormalBot } from '../bot';

export const entry = { definition: vitralGame, bots: { normal: vitralNormalBot, easy: vitralEasyBot } };
