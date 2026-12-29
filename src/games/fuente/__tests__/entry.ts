import { fuenteGame } from '..';
import { fuenteEasyBot, fuenteNormalBot } from '../bot';

export const entry = { definition: fuenteGame, bots: { normal: fuenteNormalBot, easy: fuenteEasyBot } };
