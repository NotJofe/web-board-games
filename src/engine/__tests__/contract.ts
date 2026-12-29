// Batería común del contrato (docs/contrato.md). Sirve para cualquier juego sin conocer su estado.
//
// Uso, en src/games/<id>/__tests__/contract.test.ts:
//
//   import { testGameContract } from '../../../engine/__tests__/contract';
//   testGameContract(entry);
//
// Cada semilla (0 a `games` - 1) juega una partida por cada número de jugadores. `semilla % 4`
// decide quién elige las jugadas: 0 azar, 1 bot normal, 2 bot fácil (el normal si no hay),
// 3 mezcla de los tres por puesto.
//
// En TODAS las partidas: termina, jugadores activos y sus jugadas, resultado, estado y jugada
// congelados en profundidad, bots devuelven una jugada válida, ida y vuelta por JSON del estado
// final y repetición con la misma semilla y jugadas (mismo estado final).
//
// Solo en la MUESTRA FIJA (semillas 0 a `deepGames` - 1, por defecto 20), en cada paso, porque
// son caras: jugadas no válidas y fuera de turno, contenido de la jugada (claves en otro orden),
// vistas (sin `rng`, independientes de `rng`, `log` que solo crece, iguales si no hay
// información oculta), `alterHidden`, ida y vuelta por JSON, bots deterministas y que
// `applyMove` acepte TODAS las jugadas de `legalMoves` de cada activo (como máximo
// `MAX_APPLIED` por jugador y paso, repartidas a lo largo de la lista).
//
// Si el juego tiene información oculta, `alterHidden` es obligatorio. La muestra fija tiene
// como mínimo una partida.
import { describe, expect, it } from 'vitest';
import { createRandom, nextNumber } from '../index';
import { canonical } from './helpers';
import type { AnyGameEntry, BaseView, GameResult, PlayerId } from '../index';

export interface ContractOptions<State extends object = object> {
  /** Partidas por cada número de jugadores. Mínimo 200. */
  games?: number;
  /** Jugadas tras las que se considera que una partida no termina. */
  maxMoves?: number;
  /** Cuántas partidas (semillas 0 a N-1) reciben las comprobaciones caras. Mínimo 1. */
  deepGames?: number;
  /** Límite de tiempo de cada prueba, en milisegundos. */
  timeout?: number;
  /**
   * Obligatorio en juegos con información oculta: devuelve el estado cambiando solo cosas que `player`
   * no puede ver (manos ajenas, orden del mazo...). Recibe una copia que puede modificar.
   * El estado devuelto debe seguir siendo válido.
   */
  alterHidden?(state: State, player: PlayerId): State;
}

export const DEFAULTS = { games: 200, maxMoves: 1000, deepGames: 20, timeout: 120_000 };

/** Jugadas de `legalMoves` que se aplican, como máximo, por jugador y paso. */
export const MAX_APPLIED = 200;

type Controller = 'random' | 'normal' | 'easy';

/** Jugadas aplicadas y estado final de una partida. */
export interface PlayedGame {
  moves: { player: PlayerId; move: object }[];
  state: object;
  result: GameResult;
  /** Veces que `alterHidden` cambió de verdad el estado. */
  altered: number;
}

function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

/** Lanza si algo no sobrevive a JSON. Un campo con `undefined` equivale a no tenerlo. */
export function checkJsonSafe(value: unknown, path = 'estado'): void {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return;
  if (typeof value === 'number') {
    check(Number.isFinite(value), `${path} es ${value}: JSON lo convierte en null`);
  } else if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) checkJsonSafe(value[i], `${path}[${i}]`);
  } else {
    check(typeof value === 'object', `${path} es ${typeof value}: no se puede guardar en JSON`);
    const prototype: unknown = Object.getPrototypeOf(value);
    check(prototype === Object.prototype || prototype === null, `${path} no es un objeto simple`);
    for (const [key, child] of Object.entries(value)) {
      if (child !== undefined) checkJsonSafe(child, `${path}.${key}`);
    }
  }
}

const frozen = new WeakSet<object>();

/** Como `deepFreeze`, pero no vuelve a recorrer lo que ya congeló. */
function freeze<T>(value: T): T {
  if (typeof value !== 'object' || value === null || frozen.has(value)) return value;
  frozen.add(value);
  // Map y Set no se pueden congelar así; `checkJsonSafe` los rechaza.
  Object.values(value).forEach(freeze);
  Object.freeze(value);
  return value;
}

const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

function reorderKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(reorderKeys);
  if (typeof value !== 'object' || value === null) return value;
  return Object.fromEntries(Object.entries(value).reverse().map(([k, v]) => [k, reorderKeys(v)]));
}

function findKey(value: unknown, key: string, path = 'vista'): string | null {
  if (typeof value !== 'object' || value === null) return null;
  for (const [name, child] of Object.entries(value)) {
    if (name === key) return `${path}.${name}`;
    const found = findKey(child, key, `${path}.${name}`);
    if (found) return found;
  }
  return null;
}

/** Variaciones de una jugada que, en general, no están en `legalMoves`. */
function forgeries(move: object): unknown[] {
  const changed = Object.fromEntries(
    Object.entries(move).map(([key, v]: [string, unknown]) => [
      key,
      typeof v === 'number' ? v + 1000 : typeof v === 'string' && key !== 'type' ? `${v}?` : v,
    ]),
  );
  return [{ type: '__no_existe__' }, {}, { ...move, sobra: 1 }, changed];
}

function throws(action: () => unknown): boolean {
  try {
    action();
    return false;
  } catch {
    return true;
  }
}

/** Comprueba quién está activo y sus jugadas. Devuelve las jugadas de cada activo. */
export function checkTurn(
  entry: AnyGameEntry,
  state: object,
  players: readonly PlayerId[],
  finished: boolean,
): Map<PlayerId, object[]> {
  const game = entry.definition;
  const active = game.activePlayers(state);
  if (finished) check(active.length === 0, `terminada, pero activePlayers da [${active.join()}]`);
  else check(active.length > 0, 'la partida sigue, pero nadie está activo');
  check(new Set(active).size === active.length, `activePlayers repetidos: [${active.join()}]`);
  for (const player of active) check(players.includes(player), `activo desconocido: ${player}`);

  const moves = new Map<PlayerId, object[]>();
  for (const player of players) {
    const legal = game.legalMoves(state, player);
    if (!active.includes(player)) {
      check(legal.length === 0, `${player} no está activo, pero tiene ${legal.length} jugadas`);
      continue;
    }
    check(legal.length > 0, `${player} está activo y no tiene ninguna jugada`);
    for (const move of legal) {
      check(typeof move === 'object' && move !== null && !Array.isArray(move), 'jugada que no es objeto');
    }
    moves.set(player, legal);
  }
  return moves;
}

export function checkResult(result: GameResult, players: readonly PlayerId[]): void {
  const { winners, scores } = result;
  check(winners.length > 0, 'winners está vacío');
  check(new Set(winners).size === winners.length, `winners repetidos: [${winners.join()}]`);
  for (const winner of winners) check(players.includes(winner), `ganador desconocido: ${winner}`);
  if (scores) {
    check(
      canonical(Object.keys(scores).sort()) === canonical([...players].sort()),
      `scores no trae exactamente a todos: [${Object.keys(scores).join()}]`,
    );
    for (const [player, score] of Object.entries(scores)) {
      check(Number.isFinite(score), `puntaje no válido de ${player}: ${score}`);
    }
  }
}

/** Vistas de todos en un estado: CLAUDE.md reglas 5 y 6, contrato.md reglas 5 a 7. */
export function checkViews(
  entry: AnyGameEntry,
  state: object,
  players: readonly PlayerId[],
  seenLogs: Map<PlayerId, string[]>,
  alterHidden?: ContractOptions['alterHidden'],
): number {
  const game = entry.definition;
  let altered = 0;
  let shared: string | undefined;
  for (const player of players) {
    const view: BaseView = game.viewFor(state, player);
    checkJsonSafe(view, `vista de ${player}`);
    const leak = findKey(view, 'rng');
    check(!leak, `la vista de ${player} contiene rng en ${leak}`);
    const text = canonical(view);
    const legal = canonical(game.legalMoves(state, player));

    if (!game.hasHiddenInfo) {
      shared ??= text;
      check(text === shared, `hasHiddenInfo es false, pero la vista de ${player} difiere de la primera`);
    }

    check(Array.isArray(view.log), `la vista de ${player} no tiene log`);
    const log = view.log.map(canonical);
    const before = seenLogs.get(player) ?? [];
    check(log.length >= before.length, `el log de ${player} encogió de ${before.length} a ${log.length}`);
    before.forEach((old, i) => {
      check(log[i] === old, `el log de ${player} cambió la entrada ${i}: ${old} -> ${log[i]}`);
    });
    seenLogs.set(player, log);

    const unchanged = (other: object, what: string) => {
      check(canonical(game.viewFor(freeze(other), player)) === text, `la vista de ${player} depende de ${what}`);
      check(canonical(game.legalMoves(other, player)) === legal, `las jugadas de ${player} dependen de ${what}`);
    };
    if ('rng' in state && typeof state.rng === 'number') {
      for (const delta of [1, 987_654_321]) unchanged({ ...state, rng: (state.rng + delta) >>> 0 }, 'rng');
    }
    if (alterHidden) {
      const other = alterHidden(copy(state), player);
      if (canonical(other) !== canonical(state)) altered++;
      unchanged(other, 'datos ocultos (alterHidden)');
    }
  }
  return altered;
}

/** Jugadas que `applyMove` debe rechazar en este estado. */
function checkRejections(
  entry: AnyGameEntry,
  state: object,
  players: readonly PlayerId[],
  legal: Map<PlayerId, object[]>,
  previous: PlayedGame['moves'],
): void {
  const game = entry.definition;
  const stale = previous.slice(-players.length * 2).map(({ move }) => move);
  const sample = [...legal.values()].flatMap((moves) => moves.slice(0, 3));

  for (const player of [...players, 'intruso']) {
    const own = legal.get(player) ?? [];
    const allowed = new Set(own.map(canonical));
    // A quien no está activo se le prueban además jugadas válidas de otros.
    const attempts = own.length
      ? [...forgeries(own[0] as object), ...stale, ...sample]
      : [...sample, ...stale, {}];
    for (const move of attempts) {
      if (allowed.has(canonical(move))) continue;
      check(
        throws(() => game.applyMove(state, player, freeze(copy(move) as object))),
        `applyMove aceptó una jugada no válida de ${player}: ${JSON.stringify(move)}`,
      );
    }
  }
}

/** Toda jugada ofrecida en `legalMoves` debe poder aplicarse, se elija o no. */
function checkAcceptance(entry: AnyGameEntry, state: object, legal: Map<PlayerId, object[]>): void {
  for (const [player, moves] of legal) {
    const stride = Math.max(1, moves.length / MAX_APPLIED);
    for (let i = 0; i < moves.length; i += stride) {
      const move = moves[Math.floor(i)] as object;
      try {
        entry.definition.applyMove(state, player, freeze(copy(move)));
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        throw new Error(
          `applyMove rechazó una jugada de legalMoves de ${player}: ${JSON.stringify(move)} (${reason})`,
          { cause: error },
        );
      }
    }
  }
}

/** Juega una partida completa con las comprobaciones. Lanza en el primer fallo. */
export function playContractGame<State extends object = object>(
  entry: AnyGameEntry,
  count: number,
  seed: number,
  options: ContractOptions<State> = {},
): PlayedGame {
  const { maxMoves = DEFAULTS.maxMoves } = options;
  const deepGames = Math.max(options.deepGames ?? DEFAULTS.deepGames, 1);
  const alterHidden = (options as ContractOptions).alterHidden?.bind(options);
  const game = entry.definition;
  const deep = seed < deepGames;
  const players = Array.from({ length: count }, (_, i) => `p${i + 1}`);
  let step = 0;

  let pickRng = createRandom(seed, 1001);
  let botRng = createRandom(seed, 1002);
  const pick = <T>(items: readonly T[]): T => {
    const next = nextNumber(pickRng);
    pickRng = next.rng;
    return items[Math.floor(next.value * items.length)] as T;
  };
  const controllers = new Map<PlayerId, Controller>(
    players.map((player) => [
      player,
      (['random', 'normal', 'easy'] as const)[seed % 4 === 3 ? pick([0, 1, 2]) : seed % 4] as Controller,
    ]),
  );

  try {
    let state = freeze(game.setup(freeze([...players]), seed));
    check(
      canonical(game.setup([...players], seed)) === canonical(state),
      'setup con la misma semilla da estados distintos',
    );
    const moves: PlayedGame['moves'] = [];
    const states: string[] = [];
    const seenLogs = new Map<PlayerId, string[]>();
    let altered = 0;

    for (;;) {
      const result = game.result(state);
      const legal = checkTurn(entry, state, players, result !== null);
      if (deep) {
        checkJsonSafe(state);
        altered += checkViews(entry, state, players, seenLogs, alterHidden);
        checkRejections(entry, state, players, legal, moves);
        checkAcceptance(entry, state, legal);
        states.push(canonical(state));
      }
      if (result) {
        checkResult(result, players);
        checkJsonSafe(state);
        check(canonical(copy(state)) === canonical(state), 'el estado final cambia al pasar por JSON');
        replay(entry, players, seed, moves, state, states);
        return { moves, state, result, altered };
      }
      check(step < maxMoves, `no termina en ${maxMoves} jugadas`);

      const player = pick([...legal.keys()]);
      const choices = legal.get(player) as object[];
      const controller = controllers.get(player) as Controller;
      let move: object;
      if (controller === 'random') {
        move = pick(choices);
      } else {
        const bot = entry.bots[controller] ?? entry.bots.normal;
        const view = game.viewFor(state, player);
        const start = botRng;
        const choose = () => {
          let rng = start;
          const chosen = bot.chooseMove(view, game.legalMoves(state, player), () => {
            const next = nextNumber(rng);
            rng = next.rng;
            return next.value;
          });
          return { chosen, rng };
        };
        const first = choose();
        botRng = first.rng;
        move = first.chosen;
        check(
          choices.some((option) => canonical(option) === canonical(move)),
          `el bot ${controller} de ${player} devolvió una jugada no válida: ${JSON.stringify(move)}`,
        );
        if (deep) {
          check(
            canonical(choose().chosen) === canonical(move),
            `el bot ${controller} de ${player} no decide igual con la misma vista y el mismo azar`,
          );
        }
        // El generador del bot avanza aunque este no lo use.
        botRng = nextNumber(botRng).rng;
      }

      const next = freeze(game.applyMove(state, player, freeze(move)));
      if (deep) {
        const again = game.applyMove(freeze(copy(state)), player, freeze(reorderKeys(move) as object));
        check(
          canonical(again) === canonical(next),
          'el estado recuperado de JSON, con la misma jugada (claves en otro orden), da otro resultado',
        );
      }
      moves.push({ player, move });
      state = next;
      step++;
    }
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`[${game.id}] semilla ${seed}, ${count} jugadores, paso ${step}: ${reason}`, {
      cause: error,
    });
  }
}

/** Misma semilla y mismas jugadas, mismo resultado. */
function replay(
  entry: AnyGameEntry,
  players: readonly PlayerId[],
  seed: number,
  moves: PlayedGame['moves'],
  final: object,
  states: readonly string[],
): void {
  const game = entry.definition;
  let state = game.setup([...players], seed);
  moves.forEach(({ player, move }, i) => {
    if (states[i] !== undefined) {
      check(canonical(state) === states[i], `al repetir, el estado difiere antes de la jugada ${i}`);
    }
    state = game.applyMove(state, player, move);
  });
  check(canonical(state) === canonical(final), 'al repetir las mismas jugadas, el estado final difiere');
}

/** Todas las semillas para un número de jugadores. Lanza en el primer fallo. */
export function checkContract<State extends object = object>(
  entry: AnyGameEntry,
  count: number,
  options: ContractOptions<State> = {},
): void {
  const games = Math.max(options.games ?? DEFAULTS.games, DEFAULTS.games);
  const { id, hasHiddenInfo } = entry.definition;
  check(
    !hasHiddenInfo || (options as ContractOptions).alterHidden,
    `[${id}] tiene información oculta: falta pasar alterHidden`,
  );
  let altered = 0;
  for (let seed = 0; seed < games; seed++) {
    altered += playContractGame(entry, count, seed, options).altered;
  }
  if ((options as ContractOptions).alterHidden) {
    check(altered > 0, `[${id}] alterHidden nunca cambió nada: no comprueba nada`);
  }
}

/** Registra las pruebas del contrato para un juego. */
export function testGameContract<State extends object = object>(
  entry: AnyGameEntry,
  options: ContractOptions<State> = {},
): void {
  const { id, minPlayers, maxPlayers } = entry.definition;
  const games = Math.max(options.games ?? DEFAULTS.games, DEFAULTS.games);
  const sizes = Array.from({ length: maxPlayers - minPlayers + 1 }, (_, i) => minPlayers + i);

  describe(`contrato común: ${id}`, () => {
    it('declara un rango de jugadores válido', () => {
      expect(Number.isInteger(minPlayers) && minPlayers >= 1).toBe(true);
      expect(Number.isInteger(maxPlayers) && maxPlayers >= minPlayers).toBe(true);
    });

    it.each(sizes)(
      `%i jugadores: ${games} partidas cumplen el contrato`,
      (count) => {
        expect(() => checkContract(entry, count, options)).not.toThrow();
      },
      options.timeout ?? DEFAULTS.timeout,
    );
  });
}
