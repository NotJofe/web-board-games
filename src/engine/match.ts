import { createRandom, nextNumber } from './random';
import type { AnyGameEntry, BaseView, GameResult, PlayerId, RandomState } from './types';

export type BotLevel = keyof AnyGameEntry['bots'];

/** Un puesto en la mesa. El orden de la lista es el orden de juego. */
export type Seat =
  | { id: PlayerId; name: string; kind: 'human' }
  | { id: PlayerId; name: string; kind: 'bot'; level: BotLevel };

/**
 * Partida completa, lista para guardar. La pantalla la conserva y la devuelve al motor,
 * pero no lee `state`: usa `getView` y `getLegalMoves`.
 */
export interface Match {
  gameId: string;
  stateVersion: number;
  seats: Seat[];
  seed: number;
  /** Azar de los bots, separado del que use el juego. */
  botRng: RandomState;
  /** Cuántas entradas de `log` ha visto cada jugador. */
  seen: Record<PlayerId, number>;
  state: object;
}

const BOT_STREAM = 1;

/** Explica por qué esos puestos no sirven para el juego, o devuelve `null` si sirven. */
export function findSeatsProblem(game: AnyGameEntry, seats: readonly Seat[]): string | null {
  const { minPlayers, maxPlayers } = game.definition;
  if (seats.length < minPlayers || seats.length > maxPlayers) {
    return `Se necesitan entre ${minPlayers} y ${maxPlayers} jugadores`;
  }
  if (seats.some((seat) => seat.id === '')) return 'Hay un jugador sin identificador';
  if (new Set(seats.map((seat) => seat.id)).size !== seats.length) {
    return 'Hay identificadores de jugador repetidos';
  }
  return null;
}

/** Empieza una partida. Lanza un error si los puestos o la semilla no son válidos. */
export function createMatch(game: AnyGameEntry, seats: readonly Seat[], seed: number): Match {
  const problem = findSeatsProblem(game, seats);
  if (problem) throw new Error(problem);
  if (!Number.isSafeInteger(seed)) throw new Error('La semilla debe ser un número entero');

  const { id, stateVersion } = game.definition;
  const players = seats.map((seat) => seat.id);
  return {
    gameId: id,
    stateVersion,
    seats: seats.map((seat) => ({ ...seat })),
    seed,
    botRng: createRandom(seed, BOT_STREAM),
    seen: Object.fromEntries(players.map((player) => [player, 0])),
    state: game.definition.setup(players, seed),
  };
}

/** Resultado final, o `null` si la partida continúa. */
export function getResult(game: AnyGameEntry, match: Match): GameResult | null {
  assertSameGame(game, match);
  return game.definition.result(match.state);
}

/** Quién actúa ahora: primero los bots, luego las personas. `null` si la partida terminó. */
export function getNextSeat(game: AnyGameEntry, match: Match): Seat | null {
  if (getResult(game, match)) return null;
  const active = game.definition.activePlayers(match.state).map((id) => findSeat(match, id));
  const next = active.find((seat) => seat.kind === 'bot') ?? active[0];
  if (!next) throw new Error('La partida continúa, pero nadie puede jugar');
  return next;
}

/** Lo que ese jugador puede ver. */
export function getView(game: AnyGameEntry, match: Match, player: PlayerId): BaseView {
  assertSameGame(game, match);
  return game.definition.viewFor(match.state, findSeat(match, player).id);
}

/** Lo que ese jugador puede hacer ahora. Vacío si no le toca o la partida terminó. */
export function getLegalMoves(game: AnyGameEntry, match: Match, player: PlayerId): object[] {
  const seat = findSeat(match, player);
  return getResult(game, match) ? [] : game.definition.legalMoves(match.state, seat.id);
}

/** Aplica la jugada de una persona. Lanza un error si no le toca o no es válida. */
export function playMove(game: AnyGameEntry, match: Match, player: PlayerId, move: object): Match {
  const next = getNextSeat(game, match);
  if (!next) throw new Error('La partida ya terminó');
  if (findSeat(match, player).kind === 'bot') throw new Error('Ese puesto lo juega un bot');
  // Este orden fijo hace que la partida se pueda repetir.
  if (next.kind === 'bot') throw new Error('Antes debe jugar un bot');
  if (!game.definition.activePlayers(match.state).includes(player)) {
    throw new Error('No es el turno de ese jugador');
  }
  return { ...match, state: game.definition.applyMove(match.state, player, move) };
}

/** Juega un solo turno de bot. Lanza un error si `getNextSeat` no da un bot. */
export function playBotMove(game: AnyGameEntry, match: Match): Match {
  const seat = getNextSeat(game, match);
  if (seat?.kind !== 'bot') throw new Error('No es el turno de un bot');

  const bot = game.bots[seat.level] ?? game.bots.normal;
  let botRng = match.botRng;
  const random = () => {
    const next = nextNumber(botRng);
    botRng = next.rng;
    return next.value;
  };
  const { definition } = game;
  const move = bot.chooseMove(
    definition.viewFor(match.state, seat.id),
    definition.legalMoves(match.state, seat.id),
    random,
  );
  const state = definition.applyMove(match.state, seat.id, move);
  return { ...match, state, botRng };
}

/** Entradas de `log` que ese jugador aún no ha visto. */
export function getUnseenLog(game: AnyGameEntry, match: Match, player: PlayerId): readonly object[] {
  return getView(game, match, player).log.slice(match.seen[player] ?? 0);
}

/** Anota que ese jugador ya vio todo su `log` actual. */
export function markLogSeen(game: AnyGameEntry, match: Match, player: PlayerId): Match {
  const { length } = getView(game, match, player).log;
  return { ...match, seen: { ...match.seen, [player]: length } };
}

function findSeat(match: Match, player: PlayerId): Seat {
  const seat = match.seats.find(({ id }) => id === player);
  if (!seat) throw new Error(`El jugador "${player}" no está en la partida`);
  return seat;
}

function assertSameGame(game: AnyGameEntry, match: Match): void {
  if (game.definition.id !== match.gameId) {
    throw new Error(`La partida es de "${match.gameId}", no de "${game.definition.id}"`);
  }
}
