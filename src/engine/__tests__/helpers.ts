import { getLegalMoves, getNextSeat, playBotMove, playMove, createRandom, nextInt } from '../index';
import type { AnyGameEntry, Match, MatchStorage, PlayerId, Seat } from '../index';

export const human = (id: PlayerId): Seat => ({ id, name: `Persona ${id}`, kind: 'human' });
export const bot = (id: PlayerId, level: 'easy' | 'normal' = 'normal'): Seat => ({
  id,
  name: `Bot ${id}`,
  kind: 'bot',
  level,
});

/** Congela en profundidad: cualquier intento de modificar lanza un TypeError. */
export function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null) {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
}

/** Texto con las claves ordenadas: el mismo contenido da el mismo texto. */
export function canonical(value: unknown): string {
  return JSON.stringify(value, (_key, child: unknown) =>
    typeof child === 'object' && child !== null && !Array.isArray(child)
      ? Object.fromEntries(Object.entries(child).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
      : child,
  );
}

export const roundTrip = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

export function memoryStorage() {
  const data = new Map<string, string>();
  const storage: MatchStorage = {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
  return { data, storage };
}

export interface Step {
  player: PlayerId;
  move: object;
  match: Match;
}

/** Juega un turno: los bots con el motor; las personas, con azar propio de la prueba. */
export function createPlayer(game: AnyGameEntry, seed: number) {
  let rng = createRandom(seed, 99);
  return (match: Match): Step => {
    const seat = getNextSeat(game, match);
    if (!seat) throw new Error(`semilla ${seed}: no queda nadie por jugar`);
    const moves = getLegalMoves(game, match, seat.id);
    if (moves.length === 0) throw new Error(`semilla ${seed}: ${seat.id} sin jugadas válidas`);
    if (seat.kind === 'bot') {
      const next = playBotMove(game, match);
      // La jugada del bot se deduce de la entrada que dejó en el estado.
      const { log } = next.state as { log: { type: string; player?: PlayerId; card?: number; steps?: number }[] };
      const own = [...log].reverse().find((entry) => entry.player === seat.id);
      const move =
        own?.type === 'chose'
          ? { type: 'choose', card: own.card }
          : moves.find((m) =>
              JSON.stringify(game.definition.applyMove(match.state, seat.id, m)) === JSON.stringify(next.state),
            );
      if (!move) throw new Error(`semilla ${seed}: el bot ${seat.id} no hizo una jugada válida`);
      return { player: seat.id, move, match: next };
    }
    const pick = nextInt(rng, 0, moves.length - 1);
    rng = pick.rng;
    const move = moves[pick.value] as object;
    return { player: seat.id, move, match: playMove(game, match, seat.id, move) };
  };
}
