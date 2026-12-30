// Pruebas escritas desde docs/juegos/escaleras.md. La tabla se copia de R7 a mano:
// así no se comparan las reglas contra sus propios datos.
import { describe, expect, it } from 'vitest';
import { createRandom, nextInt, type PlayerId } from '../../../engine';
import { deepFreeze } from '../../../engine/__tests__/helpers';
import { GOAL, LADDERS, SNAKES, laddersGame, type LaddersMove, type LaddersState } from '..';

const UP: [number, number][] = [
  [4, 25], [9, 31], [18, 39], [28, 55], [36, 52], [42, 63], [51, 72], [66, 87], [74, 92],
];
const DOWN: [number, number][] = [
  [23, 5], [34, 12], [47, 26], [57, 38], [64, 45], [69, 48], [83, 61], [90, 70], [97, 76],
];
const ladder = new Map(UP);
const snake = new Map(DOWN);

const ROLL: LaddersMove = { type: 'roll' };
const PLAYERS = ['ana', 'beto', 'caro', 'dani', 'eli', 'fede'];
const seats = (n: number) => PLAYERS.slice(0, n);

/** Posiciones del generador cuyas próximas tiradas son exactamente `dice`. */
function rngFor(...dice: number[]): number {
  for (let start = 0; start < 1_000_000; start++) {
    let rng = start;
    const hit = dice.every((die) => {
      const next = nextInt(rng, 1, 6);
      rng = next.rng;
      return next.value === die;
    });
    if (hit) return start;
  }
  throw new Error(`no hay rng para ${dice.join()}`);
}

const DIE_RNG = [1, 2, 3, 4, 5, 6].map((die) => rngFor(die));

const jumps = (pairs: [number, number][]) => pairs.map(([from, to]) => ({ from, to }));
/** El tablero base de R7, sobre el que se resuelven los ejemplos. */
const base = () => ({ ladders: jumps(UP), snakes: jumps(DOWN) });

/** Partida de Ana y Beto con Ana en `from` y el próximo dado fijado. */
function at(from: number, die: number, players = ['ana', 'beto']): LaddersState {
  const state = laddersGame.setup(players, 1);
  return {
    ...state,
    ...base(),
    rng: DIE_RNG[die - 1]!,
    positions: { ...state.positions, ana: from },
    current: 'ana',
  };
}

/** Lo que la especificación dice que pasa al tirar `die` desde `from`. */
function expected(
  player: PlayerId,
  from: number,
  die: number,
  up_: Map<number, number> = ladder,
  down_: Map<number, number> = snake,
) {
  const log: object[] = [{ type: 'rolled', player, value: die }];
  const reached = Math.min(from + die, 100);
  log.push({ type: 'moved', player, from, to: reached });
  let square = reached;
  if (from + die > 100) {
    square = 200 - from - die;
    log.push({ type: 'bounced', player, from: 100, to: square });
  }
  const up = up_.get(square);
  const down = down_.get(square);
  if (up !== undefined) log.push({ type: 'climbed', player, from: square, to: up });
  if (down !== undefined) log.push({ type: 'slid', player, from: square, to: down });
  square = up ?? down ?? square;
  if (square === 100) log.push({ type: 'won', player });
  else if (die === 6) log.push({ type: 'extraTurn', player });
  return { square, log, won: square === 100, again: die === 6 && square !== 100 };
}

const roll = (state: LaddersState, player = 'ana') => laddersGame.applyMove(state, player, ROLL);

describe('preparación y componentes', () => {
  it('R1: admite de 2 a 6 jugadores', () => {
    expect([laddersGame.minPlayers, laddersGame.maxPlayers]).toEqual([2, 6]);
    expect(laddersGame.id).toBe('escaleras');
  });

  it.each([2, 3, 4, 5, 6])('R2, R3, R4, R26: con %i jugadores todos en la 0 y empieza el primero', (n) => {
    const players = [...seats(n)].reverse();
    for (const seed of [0, 1, 42, 4294967295]) {
      const state = laddersGame.setup(players, seed);
      expect(state.players, `semilla ${seed}`).toEqual(players);
      expect(state.positions).toEqual(Object.fromEntries(players.map((p) => [p, 0])));
      expect(state.current).toBe(players[0]);
      expect(state.log).toEqual([]);
      expect(laddersGame.activePlayers(state)).toEqual([players[0]]);
      expect(laddersGame.result(state)).toBeNull();
    }
  });

  it('R3: setup no modifica ni comparte la lista de jugadores', () => {
    const players = deepFreeze(seats(3));
    expect(laddersGame.setup(players, 1).players).not.toBe(players);
  });

  it('R5: el dado da los seis valores y ninguno más', () => {
    let state = laddersGame.setup(seats(2), 5);
    const seen = new Set<number>();
    for (let i = 0; i < 300; i++) {
      state = { ...state, positions: { ana: 0, beto: 0 }, log: [] };
      state = roll(state, state.current);
      seen.add((state.log[0] as { value: number }).value);
    }
    expect([...seen].sort()).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('R7: el tablero base es el de la tabla', () => {
    const pairs = (jumps: readonly { from: number; to: number }[]) =>
      jumps.map((j) => [j.from, j.to]).sort((a, b) => a[0]! - b[0]!);
    expect(pairs(LADDERS)).toEqual(UP);
    expect(pairs(SNAKES)).toEqual(DOWN);
    expect(GOAL).toBe(100);
  });

  const row = (n: number) => Math.floor((n - 1) / 10);

  it('R8.1: 9 escaleras que suben y 9 serpientes que bajan', () => {
    expect([LADDERS.length, SNAKES.length]).toEqual([9, 9]);
    for (const j of LADDERS) expect(j.to).toBeGreaterThan(j.from);
    for (const j of SNAKES) expect(j.to).toBeLessThan(j.from);
  });

  it('R8.2 y R8.3: 36 números distintos, sin la 1 ni la 100', () => {
    const all = [...LADDERS, ...SNAKES].flatMap((j) => [j.from, j.to]);
    expect(new Set(all).size).toBe(36);
    expect(all).not.toContain(1);
    expect(all).not.toContain(100);
  });

  it('R8.4: ninguna empieza y termina en la misma fila', () => {
    for (const j of [...LADDERS, ...SNAKES]) expect(row(j.to), `${j.from}`).not.toBe(row(j.from));
  });

  it('R8.5: no hay dos cabezas de serpiente seguidas', () => {
    const heads = new Set(SNAKES.map((j) => j.from));
    for (const head of heads) expect(heads.has(head + 1), `${head}`).toBe(false);
  });

  it('R8.6: desde toda casilla alcanzable se puede llegar a la 100', () => {
    const next = new Map<number, number[]>();
    for (let from = 0; from < 100; from++) {
      next.set(from, [1, 2, 3, 4, 5, 6].map((die) => roll(at(from, die)).positions.ana!));
    }
    const reachable = new Set([0]);
    for (const square of reachable) next.get(square)?.forEach((to) => reachable.add(to));
    const winning = new Set([100]);
    for (let grew = true; grew; ) {
      grew = false;
      for (const [from, targets] of next) {
        if (!winning.has(from) && targets.some((to) => winning.has(to))) {
          winning.add(from);
          grew = true;
        }
      }
    }
    expect([...reachable].filter((square) => !winning.has(square))).toEqual([]);
  });
});

describe('turno y efectos', () => {
  it('R9, R20: solo quien tiene el turno tiene la jugada "lanzar"', () => {
    const state = laddersGame.setup(seats(4), 1);
    expect(laddersGame.activePlayers(state)).toEqual(['ana']);
    expect(laddersGame.legalMoves(state, 'ana')).toEqual([ROLL]);
    for (const other of ['beto', 'caro', 'dani', 'intruso']) {
      expect(laddersGame.legalMoves(state, other)).toEqual([]);
    }
  });

  it('R10, R11, R13, R15, R16, R21, R26: cada casilla y cada dado, contra la especificación', () => {
    // Incluye caer en finales de escalera y colas (R11) y combinaciones (R21).
    for (let from = 0; from < 100; from++) {
      if (ladder.has(from) || snake.has(from)) continue; // Nadie puede quedarse ahí.
      for (let die = 1; die <= 6; die++) {
        const next = roll(at(from, die));
        const want = expected('ana', from, die);
        const context = `desde ${from} con ${die} (rng ${DIE_RNG[die - 1]})`;
        expect(next.positions, context).toEqual({ ana: want.square, beto: 0 });
        expect(next.log, context).toEqual(want.log);
        expect(laddersGame.activePlayers(next), context).toEqual(
          want.won ? [] : [want.again ? 'ana' : 'beto'],
        );
        expect(laddersGame.result(next), context).toEqual(want.won ? { winners: ['ana'] } : null);
      }
    }
  });

  it('R11: pasar por encima de una escalera o una serpiente no hace nada', () => {
    expect(roll(at(2, 5)).positions.ana).toBe(7); // pasa la escalera de la 4
    expect(roll(at(20, 5)).positions.ana).toBe(25); // pasa la serpiente de la 23
  });

  it('R12: varias fichas comparten casilla sin comerse ni empujarse', () => {
    const start = at(10, 6, seats(3));
    const next = roll({ ...start, positions: { ana: 10, beto: 16, caro: 16 } });
    expect(next.positions).toEqual({ ana: 16, beto: 16, caro: 16 });
  });

  it.each([2, 3, 4, 5, 6])('R3, R15: con %i jugadores el turno da la vuelta a la mesa', (n) => {
    let state = laddersGame.setup(seats(n), 1);
    for (let turn = 0; turn < n * 2; turn++) {
      expect(state.current).toBe(seats(n)[turn % n]);
      state = roll({ ...state, rng: DIE_RNG[0]!, positions: at(0, 1, seats(n)).positions }, state.current);
    }
  });

  it('R14: el rebote a la 97 baja a la 76', () => {
    expect(roll(at(98, 5)).positions.ana).toBe(76);
  });

  it('R19, R23: terminada la partida nadie puede lanzar', () => {
    const done = roll(at(94, 6, seats(3)));
    expect(laddersGame.activePlayers(done)).toEqual([]);
    for (const player of seats(3)) {
      expect(laddersGame.legalMoves(done, player)).toEqual([]);
      expect(() => roll(done, player), player).toThrow();
    }
  });

  it('R17, R18: un solo ganador, sin puntajes, aunque otros estén cerca', () => {
    const state = at(96, 4, seats(3));
    const done = roll({ ...state, positions: { ana: 96, beto: 99, caro: 99 } });
    expect(laddersGame.result(done)).toEqual({ winners: ['ana'] });
    expect(laddersGame.result(done)).not.toHaveProperty('scores');
    expect(done.positions).toEqual({ ana: 100, beto: 99, caro: 99 });
  });

  it('R23: rechaza jugadas fuera de turno, de desconocidos y de otro tipo', () => {
    const state = deepFreeze(laddersGame.setup(seats(3), 9));
    for (const player of ['beto', 'caro', 'intruso', '']) {
      expect(() => roll(state, player), player).toThrow();
    }
    const forged: unknown[] = [
      { type: 'walk' },
      {},
      { type: 'pass' },
      { type: 'ROLL' },
      { type: 'roll', value: 6 },
      null,
      undefined,
    ];
    for (const move of forged) {
      expect(
        () => laddersGame.applyMove(state, 'ana', move as LaddersMove),
        JSON.stringify(move),
      ).toThrow();
    }
  });
});

describe('ejemplos resueltos', () => {
  // [caso, casilla, dado, queda, le toca, entradas]
  const cases: [string, number, number, number, string | null, [string, ...number[]][]][] = [
    ['E1. Salida simple', 0, 1, 1, 'beto', [['rolled', 1], ['moved', 0, 1]]],
    ['E2. Escalera', 0, 4, 25, 'beto', [['rolled', 4], ['moved', 0, 4], ['climbed', 4, 25]]],
    ['E3. Serpiente', 20, 3, 5, 'beto', [['rolled', 3], ['moved', 20, 23], ['slid', 23, 5]]],
    ['E4. Turno extra', 10, 6, 16, 'ana', [['rolled', 6], ['moved', 10, 16], ['extraTurn']]],
    ['E5. Escalera con 6', 30, 6, 52, 'ana', [['rolled', 6], ['moved', 30, 36], ['climbed', 36, 52], ['extraTurn']]],
    ['E6. Número exacto', 96, 4, 100, null, [['rolled', 4], ['moved', 96, 100], ['won']]],
    ['E7. Gana con 6', 94, 6, 100, null, [['rolled', 6], ['moved', 94, 100], ['won']]],
    ['E8. Rebote', 96, 5, 99, 'beto', [['rolled', 5], ['moved', 96, 100], ['bounced', 100, 99]]],
    ['E9. Rebote y serpiente', 98, 5, 76, 'beto', [['rolled', 5], ['moved', 98, 100], ['bounced', 100, 97], ['slid', 97, 76]]],
    ['E10. Rebote con 6', 96, 6, 98, 'ana', [['rolled', 6], ['moved', 96, 100], ['bounced', 100, 98], ['extraTurn']]],
    ['E11. Desde la 99', 99, 1, 100, null, [['rolled', 1], ['moved', 99, 100], ['won']]],
  ];

  it.each(cases)('%s', (_name, from, die, to, turn, entries) => {
    const next = roll(at(from, die));
    expect(next.positions.ana).toBe(to);
    expect(laddersGame.activePlayers(next)).toEqual(turn ? [turn] : []);
    expect(next.log).toEqual(
      entries.map(([type, ...numbers]) => ({
        type,
        player: 'ana',
        ...(type === 'rolled' && { value: numbers[0] }),
        ...(type !== 'rolled' && numbers.length > 0 && { from: numbers[0], to: numbers[1] }),
      })),
    );
    expect(laddersGame.result(next)).toEqual(turn ? null : { winners: ['ana'] });
  });

  it('E12. Tres seises seguidos: llega a la 39 y vuelve a lanzar (R15, R25)', () => {
    let state: LaddersState = { ...at(0, 6), rng: rngFor(6, 6, 6) };
    for (const square of [6, 12, 39]) {
      state = roll(state);
      expect(state.positions.ana).toBe(square);
      expect(state.current).toBe('ana');
    }
    expect(state.log.filter((e) => e.type === 'extraTurn')).toHaveLength(3);
    expect(state.log).toContainEqual({ type: 'climbed', player: 'ana', from: 18, to: 39 });
  });

  it('E13. Casilla compartida', () => {
    const state = at(10, 6);
    const next = roll({ ...state, positions: { ana: 10, beto: 16 } });
    expect(next.positions).toEqual({ ana: 16, beto: 16 });
    expect(next.log.map((e) => e.type)).toEqual(['rolled', 'moved', 'extraTurn']);
  });
});

describe('información, azar e inmutabilidad', () => {
  it('R24: sin información oculta, todos ven lo mismo', () => {
    expect(laddersGame.hasHiddenInfo).toBe(false);
    const state = roll(at(30, 6, seats(4)));
    const views = seats(4).map((p) => laddersGame.viewFor(state, p));
    for (const view of views) expect(view).toEqual(views[0]);
    expect(views[0]).toEqual({
      players: seats(4),
      positions: state.positions,
      current: 'ana',
      ...base(),
      log: state.log,
    });
  });

  it('R24: terminada la partida, la vista no da turno a nadie', () => {
    expect(laddersGame.viewFor(roll(at(96, 4)), 'beto').current).toBeNull();
  });

  it('R25: la vista no trae rng ni comparte referencias con el estado', () => {
    const state = roll(at(0, 4));
    const before = JSON.stringify(state);
    const view = laddersGame.viewFor(state, 'ana');
    expect(JSON.stringify(view)).not.toContain('"rng"');
    expect(view.players).not.toBe(state.players);
    expect(view.positions).not.toBe(state.positions);
    expect(view.log).not.toBe(state.log);
    view.log.forEach((entry, i) => expect(entry).not.toBe(state.log[i]));
    view.players.push('x');
    view.positions.ana = 99;
    Object.assign(view.log[0]!, { value: 0 });
    view.log.push({ type: 'won', player: 'x' });
    expect(JSON.stringify(state)).toBe(before);
  });

  it('R23: cambiar lo que devuelve legalMoves no cambia las jugadas siguientes', () => {
    const state = laddersGame.setup(seats(2), 1);
    const moves = laddersGame.legalMoves(state, 'ana');
    Object.assign(moves[0]!, { type: 'otra' });
    moves.push(ROLL);
    expect(laddersGame.legalMoves(state, 'ana')).toEqual([{ type: 'roll' }]);
    expect(() => roll(state)).not.toThrow();
  });

  it('R25: cada lanzamiento consume exactamente un nextInt(rng, 1, 6)', () => {
    let state = laddersGame.setup(seats(3), 1234);
    for (let i = 0; i < 60 && !laddersGame.result(state); i++) {
      const die = nextInt(state.rng, 1, 6);
      const next = roll(state, state.current);
      expect(next.rng, `semilla 1234, tirada ${i}`).toBe(die.rng);
      expect(next.log[state.log.length]).toMatchObject({ type: 'rolled', value: die.value });
      state = next;
    }
  });

  it('R25: la semilla decide el azar', () => {
    expect(laddersGame.setup(seats(2), 7)).toEqual(laddersGame.setup(seats(2), 7));
    expect(laddersGame.setup(seats(2), 7).rng).not.toBe(laddersGame.setup(seats(2), 8).rng);
    expect(createRandom(7)).not.toBe(createRandom(8));
  });

  it('applyMove no modifica el estado recibido, tampoco con rebote o al ganar', () => {
    for (const [from, die] of [[0, 4], [98, 5], [96, 4], [30, 6]] as const) {
      const state = deepFreeze(at(from, die));
      const before = JSON.stringify(state);
      expect(() => roll(state)).not.toThrow();
      expect(JSON.stringify(state)).toBe(before);
    }
  });
});

describe('partidas simuladas', () => {
  it.each([2, 3, 4, 5, 6])(
    'R12, R16, R20, R22: 200 partidas con %i jugadores, sin perder fichas ni romper reglas',
    (n) => {
      const players = seats(n);
      for (let seed = 0; seed < 200; seed++) {
        let state = laddersGame.setup(players, seed);
        const board = JSON.stringify([state.ladders, state.snakes]);
        const toMap = (list: { from: number; to: number }[]) =>
          new Map(list.map((j) => [j.from, j.to]));
        const up = toMap(state.ladders!);
        const down = toMap(state.snakes!);
        const squares: Record<string, number> = { ...state.positions };
        let checked = 0;
        let rolls = 0;
        while (!laddersGame.result(state)) {
          const context = `semilla ${seed}, ${n} jugadores, tirada ${rolls}`;
          expect(++rolls, context).toBeLessThan(1000);
          const player = state.current;
          const moves = laddersGame.legalMoves(state, player);
          if (moves.length !== 1) expect(moves, context).toEqual([ROLL]);
          const next = roll(state, player);
          const added = next.log.slice(checked);
          checked = next.log.length;
          const die = (added[0] as { value: number }).value;
          const want = expected(player, squares[player]!, die, up, down);
          squares[player] = want.square;
          expect(added, context).toEqual(want.log);
          expect(next.positions, context).toEqual(squares);
          if (!want.won) {
            const turn = players.indexOf(player) + (want.again ? 0 : 1);
            expect(next.current, context).toBe(players[turn % n]);
          }
          expect(JSON.stringify([next.ladders, next.snakes]), context).toBe(board); // R7
          state = next;
        }
        const winners = players.filter((p) => squares[p] === 100);
        expect(winners, `semilla ${seed}`).toHaveLength(1);
        expect(laddersGame.result(state)).toEqual({ winners });
      }
    },
    60_000,
  );
});
