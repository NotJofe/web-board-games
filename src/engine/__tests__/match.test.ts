import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createMatch,
  createRandom,
  findSeatsProblem,
  getLegalMoves,
  getNextSeat,
  getResult,
  getUnseenLog,
  getView,
  markLogSeen,
  nextNumber,
  playBotMove,
  playMove,
} from '../index';
import type { AnyGameEntry, Bot, GameDefinition, Match, Seat, Serializable } from '../index';
import { bot, createPlayer, deepFreeze, human, roundTrip } from './helpers';
import { cards, cardsGame } from './toyCards';
import type { CardState } from './toyCards';
import { GOAL, race, raceGame } from './toyRace';
import type { RaceMove, RaceState, RaceView } from './toyRace';

afterEach(() => vi.restoreAllMocks());

const roll = { type: 'roll' };
const finish = (game: AnyGameEntry, match: Match, seed: number) => {
  const step = createPlayer(game, seed);
  let current = match;
  for (let i = 0; !getResult(game, current); i++) {
    if (i > 500) throw new Error(`semilla ${seed}: la partida no termina`);
    current = step(current).match;
  }
  return current;
};

/** Juego de carrera con un bot que anota lo que recibe. */
function spyRace(consume = 1) {
  const calls: { args: unknown[]; random: number[] }[] = [];
  const spy: Bot<RaceView, RaceMove> = {
    chooseMove(...args) {
      const [, legalMoves, random] = args;
      calls.push({ args, random: Array.from({ length: consume }, random) });
      return legalMoves[0] as RaceMove;
    },
  };
  const entry: AnyGameEntry = { definition: raceGame, bots: { normal: spy } } satisfies AnyGameEntry;
  return { entry, calls };
}

describe('validación de asientos', () => {
  it.each([
    ['race, 0', race, 0, false],
    ['race, 1', race, 1, false],
    ['race, 2', race, 2, true],
    ['race, 4', race, 4, true],
    ['race, 5', race, 5, false],
    ['cards, 1', cards, 1, false],
    ['cards, 5', cards, 5, true],
    ['cards, 6', cards, 6, false],
  ] as const)('cantidad: %s jugadores', (_name, game, count, ok) => {
    const seats = Array.from({ length: count }, (_, i) => human(`p${i}`));
    expect(findSeatsProblem(game, seats) === null).toBe(ok);
    if (ok) expect(createMatch(game, seats, 1).seats).toHaveLength(count);
    else expect(() => createMatch(game, seats, 1)).toThrow();
  });

  it.each([
    ['ids repetidos', [human('p1'), human('p1')]],
    ['id repetido entre persona y bot', [human('p1'), bot('p2'), bot('p1')]],
    ['id vacío', [human(''), human('p2')]],
  ])('%s', (_name, seats) => {
    expect(findSeatsProblem(race, seats)).not.toBeNull();
    expect(() => createMatch(race, seats, 1)).toThrow();
  });

  it.each([1.5, Number.NaN, Number.POSITIVE_INFINITY, 2 ** 53])('rechaza la semilla %d', (seed) => {
    expect(() => createMatch(race, [human('a'), human('b')], seed)).toThrow();
  });

  it.each([0, -1, -987654321, 2 ** 32, Number.MAX_SAFE_INTEGER])('admite la semilla %d y la partida termina', (seed) => {
    const match = createMatch(race, [human('a'), bot('b')], seed);
    expect(match.seed).toBe(seed);
    expect(getResult(race, finish(race, match, seed)), `semilla ${seed}`).not.toBeNull();
  });

  it('la partida no queda ligada a la lista de puestos recibida', () => {
    const seats: Seat[] = [human('a'), human('b')];
    const match = createMatch(race, seats, 3);
    seats[0]!.name = 'Otro';
    seats.push(human('c'));
    expect(match.seats.map((s) => s.name)).toEqual(['Persona a', 'Persona b']);
    expect((match.state as RaceState).players).toEqual(['a', 'b']);
  });
});

describe('orden de turnos (contrato.md decisión 5)', () => {
  it('con varios activos juegan primero los bots, en el orden de activePlayers', () => {
    const seats = [human('h1'), bot('b1'), human('h2'), bot('b2')];
    let match = createMatch(cards, seats, 11);
    // Ronda 0: h1, b1, h2, b2. Ronda 1 rotada: b1, h2, b2, h1. Ronda 2: h2, b2, h1, b1.
    const expected = [
      ['b1', 'b2', 'h1', 'h2'],
      ['b1', 'b2', 'h2', 'h1'],
      ['b2', 'b1', 'h2', 'h1'],
    ];
    const step = createPlayer(cards, 11);
    for (const [round, order] of expected.entries()) {
      for (const id of order) {
        expect(getNextSeat(cards, match)?.id, `semilla 11, ronda ${round}`).toBe(id);
        match = step(match).match;
      }
    }
  });

  it('playBotMove juega un solo turno aunque queden más bots', () => {
    const match = createMatch(cards, [bot('b1'), bot('b2'), bot('b3')], 4);
    const next = playBotMove(cards, match);
    const state = next.state as CardState;
    expect(state.choices, 'semilla 4').toMatchObject({ b2: null, b3: null });
    expect(state.choices.b1).not.toBeNull();
    expect(state.log.filter((e) => e.type === 'chose')).toHaveLength(1);
    expect(getNextSeat(cards, next)?.id).toBe('b2');
  });

  it('getNextSeat falla si la partida sigue y nadie puede jugar (CLAUDE.md regla 7)', () => {
    const stuck: AnyGameEntry = { ...race, definition: { ...raceGame, activePlayers: () => [] } } as AnyGameEntry;
    const match = createMatch(stuck, [human('a'), human('b')], 1);
    expect(() => getNextSeat(stuck, match)).toThrow();
  });
});

describe('jugadas rechazadas', () => {
  const twoHumans = () => deepFreeze(createMatch(race, [human('a'), human('b')], 8));

  it.each([{ type: 'fly' }, {}, { type: 'roll', steps: 6 }])('jugada no válida %j (contrato regla 2)', (move) => {
    const match = twoHumans();
    const before = JSON.stringify(match);
    expect(() => playMove(race, match, 'a', move)).toThrow();
    expect(JSON.stringify(match)).toBe(before);
  });

  it('carta que no está en la mano', () => {
    const match = createMatch(cards, [human('a'), human('b')], 8);
    const theirs = (match.state as CardState).hands.b![0]!;
    expect(() => playMove(cards, match, 'a', { type: 'choose', card: theirs })).toThrow();
  });

  it('fuera de turno, jugador desconocido y elegir dos veces', () => {
    expect(() => playMove(race, twoHumans(), 'b', roll)).toThrow();
    expect(() => playMove(race, twoHumans(), 'zz', roll)).toThrow();
    const match = createMatch(cards, [human('a'), human('b'), human('c')], 8);
    const moves = getLegalMoves(cards, match, 'a');
    const next = playMove(cards, match, 'a', moves[0]!);
    expect(() => playMove(cards, next, 'a', moves[1]!)).toThrow();
    expect(getLegalMoves(cards, next, 'a')).toEqual([]);
  });

  it('una persona no puede jugar por un bot, ni playBotMove por una persona', () => {
    const match = createMatch(race, [bot('b'), human('a')], 8);
    expect(() => playMove(race, match, 'b', roll)).toThrow();
    const after = playBotMove(race, match);
    expect(() => playBotMove(race, after)).toThrow();
  });

  it('una persona no puede adelantarse a un bot pendiente', () => {
    const match = createMatch(cards, [human('a'), bot('b')], 8);
    const move = getLegalMoves(cards, match, 'a')[0]!;
    expect(() => playMove(cards, match, 'a', move)).toThrow();
    expect(() => playMove(cards, playBotMove(cards, match), 'a', move)).not.toThrow();
  });

  it.each([
    ['race', race, [human('a'), bot('b')]],
    ['cards', cards, [human('a'), bot('b')]],
  ] as const)('tras el final en %s no se puede jugar (semilla 21)', (_name, game, seats) => {
    const end = finish(game, createMatch(game, seats, 21), 21);
    expect(getNextSeat(game, end)).toBeNull();
    expect(() => playMove(game, end, 'a', roll)).toThrow();
    expect(() => playBotMove(game, end)).toThrow();
    for (const { id } of seats) expect(getLegalMoves(game, end, id)).toEqual([]);
    expect(game.definition.activePlayers(end.state as never)).toEqual([]);
  });

  it('getLegalMoves da vacío tras el final aunque las reglas ofrezcan jugadas', () => {
    const sloppy = { ...race, definition: { ...raceGame, legalMoves: () => [{ type: 'roll' }] } } as AnyGameEntry;
    const end = finish(race, createMatch(race, [human('a'), human('b')], 2), 2);
    expect(getLegalMoves(sloppy, end, 'a')).toEqual([]);
  });

  it('getLegalMoves y getView rechazan a quien no está en la partida', () => {
    expect(() => getLegalMoves(race, twoHumans(), 'zz')).toThrow();
    expect(() => getView(race, twoHumans(), 'zz')).toThrow();
  });

  it.each([
    ['getResult', (m: Match) => getResult(cards, m)],
    ['getNextSeat', (m: Match) => getNextSeat(cards, m)],
    ['getView', (m: Match) => getView(cards, m, 'a')],
    ['getLegalMoves', (m: Match) => getLegalMoves(cards, m, 'a')],
    ['playMove', (m: Match) => playMove(cards, m, 'a', roll)],
    ['playBotMove', (m: Match) => playBotMove(cards, m)],
    ['getUnseenLog', (m: Match) => getUnseenLog(cards, m, 'a')],
    ['markLogSeen', (m: Match) => markLogSeen(cards, m, 'a')],
  ])('%s rechaza una partida de otro juego', (_name, call) => {
    expect(() => call(createMatch(race, [human('a'), bot('b')], 1))).toThrow(/toy-race/);
  });
});

describe('bots (contrato.md decisión 5)', () => {
  it('recibe exactamente su vista, sus jugadas y random; nunca estado ni semilla', () => {
    const { entry, calls } = spyRace();
    const match = createMatch(entry, [bot('b'), human('a')], 77);
    playBotMove(entry, match);
    expect(calls).toHaveLength(1);
    const [view, moves, random] = calls[0]!.args;
    expect(calls[0]!.args).toHaveLength(3);
    expect(view).toEqual(getView(entry, match, 'b'));
    expect(moves).toEqual(getLegalMoves(entry, match, 'b'));
    expect(typeof random).toBe('function');
  });

  it('su azar es distinto del azar del juego y se guarda en botRng', () => {
    const seeds = [0, 1, -1, 42, 2 ** 40];
    for (const seed of seeds) {
      const { entry, calls } = spyRace(5);
      let match = createMatch(entry, [bot('b'), human('a')], seed);
      expect(match.botRng, `semilla ${seed}`).not.toBe((match.state as RaceState).rng);
      let gameRng = createRandom(seed);
      const gameValues = Array.from({ length: 5 }, () => {
        const next = nextNumber(gameRng);
        gameRng = next.rng;
        return next.value;
      });
      const before = match.botRng;
      match = playBotMove(entry, match);
      expect(match.botRng, `semilla ${seed}`).not.toBe(before);
      expect(calls[0]!.random, `semilla ${seed}`).not.toEqual(gameValues);
      expect(new Set(calls[0]!.random).size, `semilla ${seed}`).toBe(5);
    }
  });

  it('cuánto azar gaste el bot no cambia la partida', () => {
    const run = (consume: number) => {
      const { entry } = spyRace(consume);
      return finish(entry, createMatch(entry, [bot('b'), human('a')], 13), 13);
    };
    const few = run(0);
    const many = run(20);
    expect(many.state, 'semilla 13').toEqual(few.state);
    expect(many.botRng).not.toBe(few.botRng);
  });

  it('la jugada de una persona no gasta azar de bots', () => {
    const match = createMatch(race, [human('a'), bot('b')], 6);
    expect(playMove(race, match, 'a', roll).botRng).toBe(match.botRng);
  });

  it('no usa Math.random en una partida completa', () => {
    const spy = vi.spyOn(Math, 'random');
    finish(cards, createMatch(cards, [bot('a'), bot('b'), human('c')], 5), 5);
    expect(spy).not.toHaveBeenCalled();
  });

  it('usa el bot easy si existe y el normal si falta', () => {
    const easy = vi.spyOn(race.bots.easy!, 'chooseMove');
    const normal = vi.spyOn(race.bots.normal, 'chooseMove');
    playBotMove(race, createMatch(race, [bot('b', 'easy'), human('a')], 1));
    expect(easy).toHaveBeenCalledTimes(1);
    expect(normal).not.toHaveBeenCalled();
    playBotMove(race, createMatch(race, [bot('b', 'normal'), human('a')], 1));
    expect(normal).toHaveBeenCalledTimes(1);

    const fallback = vi.spyOn(cards.bots.normal, 'chooseMove');
    playBotMove(cards, createMatch(cards, [bot('b', 'easy'), human('a')], 1));
    expect(fallback).toHaveBeenCalledTimes(1);
  });

  it('si el bot devuelve una jugada no válida, se lanza error y no cambia la partida', () => {
    const bad = { definition: raceGame, bots: { normal: { chooseMove: () => ({ type: 'fly' }) } } } as unknown as AnyGameEntry;
    const match = deepFreeze(createMatch(bad, [bot('b'), human('a')], 1));
    expect(() => playBotMove(bad, match)).toThrow();
  });
});

describe('resultado y empates (contrato.md decisión 7)', () => {
  it('devuelve el empate tal como lo dan las reglas', () => {
    let match = createMatch(race, [human('a'), human('b')], 3);
    while (!getResult(race, match)) match = playMove(race, match, getNextSeat(race, match)!.id, { type: 'walk' });
    expect(getResult(race, match)).toEqual({ winners: ['a', 'b'], scores: { a: GOAL, b: GOAL } });
  });

  it('es null mientras la partida sigue', () => {
    expect(getResult(race, createMatch(race, [human('a'), human('b')], 3))).toBeNull();
  });
});

describe('registro no visto (contrato.md decisión 3)', () => {
  it('cada persona tiene su propia marca y solo ve lo nuevo', () => {
    let match = createMatch(race, [human('a'), human('b')], 15);
    expect(getUnseenLog(race, match, 'a')).toEqual([]);
    match = playMove(race, match, 'a', roll);
    match = playMove(race, match, 'b', roll);
    expect(getUnseenLog(race, match, 'a')).toHaveLength(2);
    match = markLogSeen(race, match, 'a');
    expect(getUnseenLog(race, match, 'a')).toEqual([]);
    expect(getUnseenLog(race, match, 'b')).toHaveLength(2);
    match = playMove(race, match, 'a', roll);
    expect(getUnseenLog(race, match, 'a')).toEqual(getView(race, match, 'a').log.slice(2));
    expect(getUnseenLog(race, match, 'b')).toHaveLength(3);
  });

  it('lo no visto se entrega según la vista de cada persona', () => {
    let match = createMatch(cards, [human('a'), human('b'), human('c')], 15);
    match = markLogSeen(cards, markLogSeen(cards, match, 'a'), 'b');
    const move = getLegalMoves(cards, match, 'a')[0] as { card: number };
    match = playMove(cards, match, 'a', move);
    expect(getUnseenLog(cards, match, 'a')).toEqual([{ type: 'chose', player: 'a', card: move.card }]);
    expect(getUnseenLog(cards, match, 'b')).toEqual([{ type: 'chose', player: 'a', card: null }]);
  });
});

describe('inmutabilidad (CLAUDE.md regla 2)', () => {
  it.each([
    ['race', race, [human('a'), bot('b'), bot('c', 'easy')]],
    ['cards', cards, [human('a'), bot('b'), human('c')]],
  ] as const)('%s: ninguna función del motor modifica la partida (semilla 17)', (_name, game, seats) => {
    const step = createPlayer(game, 17);
    let match = deepFreeze(createMatch(game, deepFreeze([...seats]), 17));
    while (!getResult(game, match)) {
      const before = JSON.stringify(match);
      for (const { id } of seats) {
        deepFreeze(getView(game, match, id));
        getLegalMoves(game, match, id);
        getUnseenLog(game, match, id);
        deepFreeze(markLogSeen(game, match, id));
      }
      const next = step(match).match;
      expect(next, 'semilla 17').not.toBe(match);
      expect(JSON.stringify(match), 'semilla 17').toBe(before);
      match = deepFreeze(next);
    }
  });

  it('applyMove de los juegos de prueba no modifica el estado', () => {
    const state = deepFreeze(cardsGame.setup(['a', 'b'], 1));
    expect(() => cardsGame.applyMove(state, 'a', cardsGame.legalMoves(state, 'a')[0]!)).not.toThrow();
  });
});

describe('Serializable (contrato.md decisión 4): se comprueba con npm run typecheck', () => {
  it('rechaza lo que JSON no conserva', () => {
    type Accepts<S extends Serializable<S>> = S;
    interface Good {
      a: number;
      b: string[] | null;
      c?: { d: boolean };
    }
    const checks: [
      Accepts<Good>?,
      // @ts-expect-error Map no se puede guardar
      Accepts<{ a: Map<string, number> }>?,
      // @ts-expect-error Set no se puede guardar
      Accepts<{ a: { b: Set<number>[] } }>?,
      // @ts-expect-error Date no se puede guardar
      Accepts<{ a: Date }>?,
      // @ts-expect-error las funciones no se pueden guardar
      Accepts<{ a: () => void }>?,
      // @ts-expect-error undefined no se puede guardar
      Accepts<{ a: number | undefined }>?,
      // @ts-expect-error bigint no se puede guardar
      Accepts<{ a: bigint }>?,
    ] = [];
    const definition: GameDefinition<RaceState, RaceMove, RaceView> = raceGame;
    expect(checks).toEqual([]);
    expect(roundTrip(definition.setup(['a', 'b'], 1))).toEqual(definition.setup(['a', 'b'], 1));
  });
});
