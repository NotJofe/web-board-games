// Reglas de Ludo. Las citas (R#) son de docs/juegos/ludo.md.
import { createRandom, nextInt } from '../../engine';
import type { GameDefinition, GameResult, PlayerId } from '../../engine';
import { GOAL, HOME, SAFE_SQUARES, commonSquare } from './geometry';
import type {
  LudoColor,
  LudoEvent,
  LudoExtraTurnReason,
  LudoMove,
  LudoState,
  LudoView,
} from './types';

export const TOKENS_PER_PLAYER = 4; // R5
/** Fichas en la meta que dan la victoria (R25). */
export const TOKENS_TO_WIN = 3;
/** Número que hace falta para salir de casa y que da tiro extra (R13, R22). */
export const SIX = 6;

/** Colores según cuántos juegan, en orden de turno (R2). */
export const COLORS_BY_COUNT: Readonly<Record<number, readonly LudoColor[]>> = {
  2: ['red', 'yellow'],
  3: ['red', 'green', 'yellow'],
  4: ['red', 'green', 'yellow', 'blue'],
};

/** Progreso al que llegaría una ficha con ese dado, o `null` si no puede moverse (R13, R21). */
export function destinationOf(progress: number, die: number): number | null {
  if (progress === HOME) return die === SIX ? 0 : null;
  return progress + die <= GOAL ? progress + die : null;
}

/**
 * Fichas que se pueden elegir: una por cada progreso distinto, la de número más bajo (R14).
 * No tiene en cuenta los tres seises.
 */
export function movableTokens(progresses: readonly number[], die: number): number[] {
  return progresses.flatMap((progress, token) =>
    progresses.indexOf(progress) === token && destinationOf(progress, die) !== null ? [token] : [],
  );
}

export interface LudoCapture {
  player: PlayerId;
  token: number;
  /** Progreso que tenía la ficha comida. */
  from: number;
  square: number;
}

/**
 * Fichas rivales que comería `player` al terminar un movimiento en el progreso `to`, en orden
 * de turno y de ficha. Vacío fuera del recorrido común o en casilla segura (R17 a R19).
 * Sirve con el estado o con la vista.
 */
export function capturesAt(
  board: {
    players: readonly PlayerId[];
    colors: Readonly<Record<PlayerId, LudoColor>>;
    tokens: Readonly<Record<PlayerId, readonly number[]>>;
  },
  player: PlayerId,
  to: number,
): LudoCapture[] {
  const square = commonSquare(board.colors[player] as LudoColor, to);
  if (square === null || SAFE_SQUARES.includes(square)) return [];
  return board.players
    .filter((rival) => rival !== player)
    .flatMap((rival) =>
      (board.tokens[rival] as readonly number[]).flatMap((from, token) =>
        commonSquare(board.colors[rival] as LudoColor, from) === square
          ? [{ player: rival, token, from, square }]
          : [],
      ),
    );
}

function finishedCount(progresses: readonly number[]): number {
  return progresses.filter((progress) => progress === GOAL).length;
}

function winnerOf(state: LudoState): PlayerId | undefined {
  return state.players.find(
    (player) => finishedCount(state.tokens[player] as number[]) >= TOKENS_TO_WIN,
  );
}

function result(state: LudoState): GameResult | null {
  const winner = winnerOf(state);
  return winner === undefined ? null : { winners: [winner] }; // R26, R27
}

function activePlayers(state: LudoState): PlayerId[] {
  return winnerOf(state) === undefined ? [state.current] : [];
}

/** R12, R16, R23. */
function legalMoves(state: LudoState, player: PlayerId): LudoMove[] {
  if (!activePlayers(state).includes(player)) return []; // R28
  if (state.die === null) return [{ type: 'roll' }];
  const tokens =
    state.sixes < 3 ? movableTokens(state.tokens[player] as number[], state.die) : [];
  if (tokens.length === 0) return [{ type: 'pass' }];
  return tokens.map((token) => ({ type: 'move', token }));
}

/** R32: se compara el contenido; no se admiten campos de más. */
function isSameMove(move: LudoMove, option: LudoMove): boolean {
  const entries = Object.entries(option);
  return (
    Object.keys(move).length === entries.length &&
    entries.every(([key, value]) => (move as unknown as Record<string, unknown>)[key] === value)
  );
}

/** Lanzamiento: el único paso que consume azar (R35). */
function roll(state: LudoState): LudoState {
  const player = state.current;
  const die = nextInt(state.rng, 1, SIX);
  const sixes = die.value === SIX ? state.sixes + 1 : 0; // R23
  const events: LudoEvent[] = [{ type: 'rolled', player, value: die.value }];
  if (sixes === 3) events.push({ type: 'threeSixes', player });
  else if (movableTokens(state.tokens[player] as number[], die.value).length === 0) {
    events.push({ type: 'noMoves', player });
  }
  return {
    ...state,
    rng: die.rng,
    die: die.value,
    lastRoll: { player, value: die.value },
    sixes,
    log: state.log.concat(events),
  };
}

function nextPlayer(players: readonly PlayerId[], player: PlayerId): PlayerId {
  return players[(players.indexOf(player) + 1) % players.length] as PlayerId;
}

/** Cierra la jugada: repite la misma persona o pasa a la siguiente (R22, R24). */
function endStep(state: LudoState, events: LudoEvent[], again: boolean): LudoState {
  return {
    ...state,
    die: null,
    current: again ? state.current : nextPlayer(state.players, state.current),
    sixes: again ? state.sixes : 0,
    log: state.log.concat(events),
  };
}

function pass(state: LudoState): LudoState {
  const player = state.current;
  const again = state.die === SIX && state.sixes < 3; // R22, R23
  const events: LudoEvent[] = [{ type: 'passed', player }];
  if (again) events.push({ type: 'extraTurn', player, reasons: ['six'] });
  return endStep(state, events, again);
}

/** Tokens de todos después de mover una ficha y devolver a casa las comidas. */
function moveOnBoard(
  state: LudoState,
  token: number,
  to: number,
  captures: readonly LudoCapture[],
): Record<PlayerId, number[]> {
  const tokens = { ...state.tokens };
  const change = (player: PlayerId, index: number, progress: number) => {
    tokens[player] = (tokens[player] as number[]).map((old, i) => (i === index ? progress : old));
  };
  change(state.current, token, to);
  for (const capture of captures) change(capture.player, capture.token, HOME); // R18
  return tokens;
}

function extraTurnReasons(die: number, captured: boolean, arrived: boolean): LudoExtraTurnReason[] {
  const reasons: LudoExtraTurnReason[] = [];
  if (die === SIX) reasons.push('six');
  if (captured) reasons.push('capture');
  if (arrived) reasons.push('goal');
  return reasons;
}

/** R31: mover, capturar, llegar a la meta, comprobar victoria y, si no, tiro extra. */
function moveToken(state: LudoState, token: number): LudoState {
  const player = state.current;
  const die = state.die as number;
  const from = (state.tokens[player] as number[])[token] as number;
  const to = destinationOf(from, die) as number;
  const captures = capturesAt(state, player, to);
  const tokens = moveOnBoard(state, token, to, captures);
  const arrived = to === GOAL;
  const moved: LudoState = { ...state, tokens };

  const events: LudoEvent[] = [{ type: 'moved', player, token, from, to }];
  for (const capture of captures) events.push({ type: 'captured', ...capture, by: player });
  if (arrived) events.push({ type: 'finished', player, token });

  if (winnerOf(moved) !== undefined) {
    events.push({ type: 'won', player }); // R25
    return { ...moved, die: null, sixes: 0, log: state.log.concat(events) };
  }
  const reasons = extraTurnReasons(die, captures.length > 0, arrived);
  if (reasons.length > 0) events.push({ type: 'extraTurn', player, reasons });
  return endStep(moved, events, reasons.length > 0);
}

function applyMove(state: LudoState, player: PlayerId, move: LudoMove): LudoState {
  if (!legalMoves(state, player).some((option) => isSameMove(move, option))) {
    throw new Error('Jugada no válida');
  }
  switch (move.type) {
    case 'roll':
      return roll(state);
    case 'pass':
      return pass(state);
    case 'move':
      return moveToken(state, move.token);
  }
}

/** Copia una entrada sin compartir nada con el estado. */
function copyEvent(event: LudoEvent): LudoEvent {
  return event.type === 'extraTurn' ? { ...event, reasons: [...event.reasons] } : { ...event };
}

function viewFor(state: LudoState): LudoView {
  return {
    players: [...state.players],
    colors: { ...state.colors },
    tokens: Object.fromEntries(
      state.players.map((player) => [player, [...(state.tokens[player] as number[])]]),
    ),
    current: activePlayers(state)[0] ?? null,
    phase: state.die === null ? 'roll' : 'move',
    die: state.die,
    lastRoll: state.lastRoll === null ? null : { ...state.lastRoll },
    sixes: state.sixes,
    log: state.log.map(copyEvent),
  };
}

export const ludoGame: GameDefinition<LudoState, LudoMove, LudoView> = {
  id: 'ludo',
  stateVersion: 1,
  minPlayers: 2, // R1
  maxPlayers: 4,
  hasHiddenInfo: false, // R34
  setup(players, seed) {
    const colors = COLORS_BY_COUNT[players.length];
    if (!colors) throw new Error('Ludo es para 2 a 4 jugadores');
    return {
      rng: createRandom(seed),
      players: [...players],
      colors: Object.fromEntries(players.map((player, i) => [player, colors[i] as LudoColor])),
      // R3: la ficha 0 empieza en su salida y las otras tres en casa.
      tokens: Object.fromEntries(
        players.map((player) => [
          player,
          Array.from({ length: TOKENS_PER_PLAYER }, (_, token) => (token === 0 ? 0 : HOME)),
        ]),
      ),
      current: players[0] as PlayerId, // R4
      die: null,
      lastRoll: null,
      sixes: 0,
      log: [],
    };
  },
  activePlayers,
  legalMoves,
  applyMove,
  viewFor,
  result,
};
