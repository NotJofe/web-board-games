// Juego de juguete por turnos con dado, sin información oculta. Solo para pruebas.
// Se juega por rondas completas: al final de una ronda, si alguien llegó a la meta,
// ganan quienes estén más adelante (puede haber empate).
import { createRandom, nextInt } from '../index';
import { canonical } from './helpers';
import type { Bot, GameDefinition, GameEntry, PlayerId, RandomState } from '../index';

export const GOAL = 12;

export type RaceMove = { type: 'roll' } | { type: 'walk' };

export interface RaceLog {
  type: 'moved';
  player: PlayerId;
  steps: number;
}

export interface RaceState {
  rng: RandomState;
  players: PlayerId[];
  positions: Record<PlayerId, number>;
  turn: number;
  log: RaceLog[];
}

export interface RaceView {
  positions: Record<PlayerId, number>;
  current: PlayerId | null;
  log: RaceLog[];
}

function outcome(state: RaceState) {
  if (state.turn % state.players.length !== 0) return null;
  const scores: Record<PlayerId, number> = {};
  for (const player of state.players) scores[player] = state.positions[player] as number;
  const best = Math.max(...Object.values(scores));
  if (best < GOAL) return null;
  return { winners: state.players.filter((p) => scores[p] === best), scores };
}

const current = (state: RaceState) => state.players[state.turn % state.players.length] as PlayerId;

export const raceGame: GameDefinition<RaceState, RaceMove, RaceView> = {
  id: 'toy-race',
  stateVersion: 1,
  minPlayers: 2,
  maxPlayers: 4,
  hasHiddenInfo: false,
  setup(players, seed) {
    const positions: Record<PlayerId, number> = {};
    for (const player of players) positions[player] = 0;
    return { rng: createRandom(seed), players: [...players], positions, turn: 0, log: [] };
  },
  activePlayers(state) {
    return outcome(state) ? [] : [current(state)];
  },
  legalMoves(state, player) {
    return !outcome(state) && current(state) === player ? [{ type: 'roll' }, { type: 'walk' }] : [];
  },
  applyMove(state, player, move) {
    const legal = raceGame.legalMoves(state, player).map(canonical);
    if (!legal.includes(canonical(move))) throw new Error('Jugada no válida');
    let { rng } = state;
    let steps = 2;
    if (move.type === 'roll') {
      const die = nextInt(rng, 1, 6);
      rng = die.rng;
      steps = die.value;
    }
    return {
      ...state,
      rng,
      turn: state.turn + 1,
      positions: { ...state.positions, [player]: (state.positions[player] as number) + steps },
      log: [...state.log, { type: 'moved', player, steps }],
    };
  },
  viewFor(state) {
    return {
      positions: { ...state.positions },
      current: outcome(state) ? null : current(state),
      log: state.log.map((entry) => ({ ...entry })),
    };
  },
  result: outcome,
};

export const raceRandomBot: Bot<RaceView, RaceMove> = {
  chooseMove(_view, legalMoves, random) {
    return legalMoves[Math.floor(random() * legalMoves.length)] as RaceMove;
  },
};

export const raceFirstBot: Bot<RaceView, RaceMove> = {
  chooseMove(_view, legalMoves) {
    return legalMoves[0] as RaceMove;
  },
};

export const race: GameEntry<RaceState, RaceMove, RaceView> = {
  definition: raceGame,
  bots: { normal: raceRandomBot, easy: raceFirstBot },
};
