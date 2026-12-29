// Bot de Escaleras y serpientes: no hay decisiones, así que hace la única jugada (R9).
import type { Bot } from '../../engine';
import type { LaddersMove, LaddersView } from './types';

export const laddersBot: Bot<LaddersView, LaddersMove> = {
  chooseMove(_view, legalMoves) {
    const move = legalMoves[0];
    if (!move) throw new Error('El bot de Escaleras no recibió ninguna jugada válida');
    return move;
  },
};
