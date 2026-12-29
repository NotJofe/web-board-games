// Reglas de Escaleras y serpientes. Las citas (R#) son de docs/juegos/escaleras.md.
import { createRandom, nextInt } from '../../engine';
import type { GameDefinition, GameResult, PlayerId } from '../../engine';
import type { Jump, LaddersEvent, LaddersMove, LaddersState, LaddersView } from './types';

/** Casilla de llegada (R6, R16). */
export const GOAL = 100;

/** R7. */
export const LADDERS: readonly Readonly<Jump>[] = [
  { from: 4, to: 25 },
  { from: 9, to: 31 },
  { from: 18, to: 39 },
  { from: 28, to: 55 },
  { from: 36, to: 52 },
  { from: 42, to: 63 },
  { from: 51, to: 72 },
  { from: 66, to: 87 },
  { from: 74, to: 92 },
];

/** R7. `from` es la cabeza y `to` la cola. */
export const SNAKES: readonly Readonly<Jump>[] = [
  { from: 23, to: 5 },
  { from: 34, to: 12 },
  { from: 47, to: 26 },
  { from: 57, to: 38 },
  { from: 64, to: 45 },
  { from: 69, to: 48 },
  { from: 83, to: 61 },
  { from: 90, to: 70 },
  { from: 97, to: 76 },
];

function winnerOf(state: LaddersState): PlayerId | undefined {
  return state.players.find((player) => state.positions[player] === GOAL);
}

function result(state: LaddersState): GameResult | null {
  const winner = winnerOf(state);
  return winner === undefined ? null : { winners: [winner] }; // R17, R18
}

function activePlayers(state: LaddersState): PlayerId[] {
  return winnerOf(state) === undefined ? [state.current] : [];
}

function legalMoves(state: LaddersState, player: PlayerId): LaddersMove[] {
  return activePlayers(state).includes(player) ? [{ type: 'roll' }] : []; // R9, R19
}

/** R23: se compara el contenido; no se admiten campos de más. */
function isRoll(move: LaddersMove): boolean {
  return Object.keys(move).length === 1 && move.type === 'roll';
}

interface Walk {
  square: number;
  events: LaddersEvent[];
}

/** Avance con rebote en la meta (R10, R13). */
function advance(player: PlayerId, from: number, die: number): Walk {
  const target = from + die;
  const reached = Math.min(target, GOAL);
  const events: LaddersEvent[] = [{ type: 'moved', player, from, to: reached }];
  if (target <= GOAL) return { square: target, events };
  const square = 2 * GOAL - target;
  events.push({ type: 'bounced', player, from: GOAL, to: square });
  return { square, events };
}

/** Escalera o serpiente donde termina el movimiento, como máximo una (R11, R21). */
function applyJump(player: PlayerId, from: number): Walk {
  const ladder = LADDERS.find((jump) => jump.from === from);
  const jump = ladder ?? SNAKES.find((snake) => snake.from === from);
  if (!jump) return { square: from, events: [] };
  const type = ladder ? 'climbed' : 'slid';
  return { square: jump.to, events: [{ type, player, from, to: jump.to }] };
}

function nextPlayer(players: readonly PlayerId[], player: PlayerId): PlayerId {
  return players[(players.indexOf(player) + 1) % players.length] as PlayerId;
}

function applyMove(state: LaddersState, player: PlayerId, move: LaddersMove): LaddersState {
  if (legalMoves(state, player).length === 0 || !isRoll(move)) {
    throw new Error('Jugada no válida');
  }
  const die = nextInt(state.rng, 1, 6); // R25
  const walk = advance(player, state.positions[player] as number, die.value);
  const jump = applyJump(player, walk.square);
  const won = jump.square === GOAL; // R16
  const again = !won && die.value === 6; // R15

  const events: LaddersEvent[] = [
    { type: 'rolled', player, value: die.value },
    ...walk.events,
    ...jump.events,
  ];
  if (again) events.push({ type: 'extraTurn', player });
  if (won) events.push({ type: 'won', player });

  return {
    rng: die.rng,
    players: [...state.players],
    positions: { ...state.positions, [player]: jump.square },
    current: won || again ? player : nextPlayer(state.players, player),
    log: [...state.log, ...events],
  };
}

export const laddersGame: GameDefinition<LaddersState, LaddersMove, LaddersView> = {
  id: 'escaleras',
  stateVersion: 1,
  minPlayers: 2, // R1
  maxPlayers: 6,
  hasHiddenInfo: false, // R24
  setup(players, seed) {
    return {
      rng: createRandom(seed),
      players: [...players],
      positions: Object.fromEntries(players.map((player) => [player, 0])), // R2
      current: players[0] as PlayerId, // R3
      log: [],
    };
  },
  activePlayers,
  legalMoves,
  applyMove,
  viewFor(state) {
    return {
      players: [...state.players],
      positions: { ...state.positions },
      current: activePlayers(state)[0] ?? null,
      log: state.log.map((event) => ({ ...event })),
    };
  },
  result,
};
