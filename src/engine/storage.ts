import { findSeatsProblem, getLegalMoves, getNextSeat, getView } from './match';
import type { Match, Seat } from './match';
import type { AnyGameEntry } from './types';

/** La parte de `localStorage` que se usa. Las pruebas pueden pasar otra. */
export type MatchStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** Se aumenta al cambiar la forma de `Match`. El estado de cada juego usa `stateVersion`. */
const FORMAT_VERSION = 1;

const keyFor = (gameId: string) => `web-juegos:match:${gameId}`;

/** `null` si el navegador no tiene almacenamiento o no permite usarlo. */
function browserStorage(): MatchStorage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/** Guarda la partida, una por juego. Devuelve `false` si no se pudo. */
export function saveMatch(match: Match, storage = browserStorage()): boolean {
  if (!storage) return false;
  try {
    storage.setItem(keyFor(match.gameId), JSON.stringify({ format: FORMAT_VERSION, match }));
    return true;
  } catch {
    return false;
  }
}

/** Recupera la partida de ese juego. Si no se puede usar, la borra y devuelve `null`. */
export function loadMatch(game: AnyGameEntry, storage = browserStorage()): Match | null {
  if (!storage) return null;
  let text: string | null;
  try {
    text = storage.getItem(keyFor(game.definition.id));
  } catch {
    return null;
  }
  if (text === null) return null;
  const match = parseMatch(game, text);
  if (!match) deleteMatch(game.definition.id, storage);
  return match;
}

/** Borra la partida guardada de ese juego, si existe. */
export function deleteMatch(gameId: string, storage = browserStorage()): void {
  try {
    storage?.removeItem(keyFor(gameId));
  } catch {
    // Sin acceso al almacenamiento no hay nada que borrar.
  }
}

function parseMatch(game: AnyGameEntry, text: string): Match | null {
  try {
    const saved: unknown = JSON.parse(text);
    if (!isRecord(saved) || saved.format !== FORMAT_VERSION) return null;
    const { match } = saved;
    return isMatch(match) && isUsable(game, match) ? match : null;
  } catch {
    // JSON dañado, o un estado que las reglas del juego no entienden.
    return null;
  }
}

function isMatch(value: unknown): value is Match {
  return (
    isRecord(value) &&
    typeof value.gameId === 'string' &&
    typeof value.stateVersion === 'number' &&
    Array.isArray(value.seats) &&
    value.seats.every(isSeat) &&
    Number.isSafeInteger(value.seed) &&
    isCount(value.botRng) &&
    isRecord(value.seen) &&
    isRecord(value.state)
  );
}

function isSeat(value: unknown): value is Seat {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    (value.kind === 'human' ||
      (value.kind === 'bot' && (value.level === 'easy' || value.level === 'normal')))
  );
}

/**
 * El motor no conoce la forma del estado, así que prueba a usarlo: si las reglas fallan
 * al leerlo, la partida no sirve.
 */
function isUsable(game: AnyGameEntry, match: Match): boolean {
  const { id, stateVersion } = game.definition;
  if (match.gameId !== id || match.stateVersion !== stateVersion) return false;
  if (findSeatsProblem(game, match.seats)) return false;
  // Con el bucle siguiente, asegura que `seen` tenga justo los ids de los puestos.
  if (Object.keys(match.seen).length !== match.seats.length) return false;

  for (const seat of match.seats) {
    const { log } = getView(game, match, seat.id);
    const seen = match.seen[seat.id];
    if (!Array.isArray(log) || !isCount(seen) || seen > log.length) return false;
  }
  const next = getNextSeat(game, match);
  return next === null || getLegalMoves(game, match, next.id).length > 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isCount(value: unknown): value is number {
  return Number.isSafeInteger(value) && (value as number) >= 0;
}
