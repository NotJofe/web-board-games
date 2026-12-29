// Punto de entrada del motor: el resto de la web importa solo desde aquí.
export type * from './types';
export { createRandom, newSeed, nextInt, nextNumber, shuffle } from './random';
export type { RandomResult } from './random';
export {
  createMatch,
  findSeatsProblem,
  getLegalMoves,
  getNextSeat,
  getResult,
  getUnseenLog,
  getView,
  markLogSeen,
  playBotMove,
  playMove,
} from './match';
export type { BotLevel, Match, Seat } from './match';
export { deleteMatch, loadMatch, saveMatch } from './storage';
export type { MatchStorage } from './storage';
