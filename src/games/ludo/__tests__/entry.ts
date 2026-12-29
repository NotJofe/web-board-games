import { ludoGame } from '..';
import { ludoEasyBot, ludoNormalBot } from '../bot';

export const entry = { definition: ludoGame, bots: { normal: ludoNormalBot, easy: ludoEasyBot } };
