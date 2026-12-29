// Pruebas escritas desde docs/juegos/ludo.md. Los valores de las tablas se copian a mano:
// así no se comparan las reglas contra sus propios datos.
import { describe, expect, it } from 'vitest';
import { createRandom, nextInt, type PlayerId } from '../../../engine';
import { deepFreeze } from '../../../engine/__tests__/helpers';
import { cellOf, commonSquare, ludoGame, type LudoEvent, type LudoMove, type LudoState } from '..';

const PLAYERS = ['ana', 'beto', 'caro', 'dani'];
const seats = (n: number) => PLAYERS.slice(0, n);
const ROLL: LudoMove = { type: 'roll' };
const PASS: LudoMove = { type: 'pass' };
const mv = (token: number): LudoMove => ({ type: 'move', token });
const HOME4 = [-1, -1, -1, -1];
const SAFE = [0, 8, 13, 21, 26, 34, 39, 47];

/** Posición del generador cuyas próximas tiradas son exactamente `dice`. */
function rngFor(...dice: number[]): number {
  for (let start = 0; start < 2_000_000; start++) {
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

/** Estado con el turno de Ana sin lanzar. Las fichas no mencionadas están en casa. */
function board(
  tokens: Partial<Record<string, number[]>>,
  extra: { players?: number; sixes?: number; current?: PlayerId } = {},
): LudoState {
  const players = seats(extra.players ?? 2);
  const state = ludoGame.setup(players, 1);
  return {
    ...state,
    tokens: Object.fromEntries(
      players.map((p) => [p, HOME4.map((home, i) => tokens[p]?.[i] ?? home)]),
    ),
    current: extra.current ?? 'ana',
    sixes: extra.sixes ?? 0,
  };
}

const apply = (state: LudoState, move: LudoMove, player: PlayerId = state.current) =>
  ludoGame.applyMove(deepFreeze(state), player, deepFreeze({ ...move }));

/** Lanza el dado pedido (se fija `rng` para que salga). */
function roll(state: LudoState, die: number): LudoState {
  const next = apply({ ...state, rng: DIE_RNG[die - 1]! }, ROLL);
  expect(next.die, `rng ${DIE_RNG[die - 1]}`).toBe(die);
  return next;
}

const offered = (state: LudoState) => ludoGame.legalMoves(state, state.current);

const rolled = (value: number, player = 'ana'): LudoEvent => ({ type: 'rolled', player, value });
const moved = (token: number, from: number, to: number, player = 'ana'): LudoEvent => ({
  type: 'moved', player, token, from, to,
});
const captured = (player: string, token: number, from: number, square: number): LudoEvent => ({
  type: 'captured', player, token, from, by: 'ana', square,
});
const extraTurn = (...reasons: ('six' | 'capture' | 'goal')[]): LudoEvent => ({
  type: 'extraTurn', player: 'ana', reasons,
});
const ev = (type: 'noMoves' | 'threeSixes' | 'passed' | 'won', player = 'ana') =>
  ({ type, player }) as LudoEvent;
const finished = (token: number): LudoEvent => ({ type: 'finished', player: 'ana', token });

describe('preparación y componentes', () => {
  it('R1: de 2 a 4 jugadores', () => {
    expect([ludoGame.id, ludoGame.minPlayers, ludoGame.maxPlayers]).toEqual(['ludo', 2, 4]);
    for (const n of [1, 5]) {
      const players = Array.from({ length: n }, (_, i) => `p${i}`);
      expect(() => ludoGame.setup(players, 1), `${n} jugadores`).toThrow();
    }
  });

  it.each([
    [2, ['red', 'yellow']],
    [3, ['red', 'green', 'yellow']],
    [4, ['red', 'green', 'yellow', 'blue']],
  ] as const)('R2, R3, R4, R5: preparación con %i jugadores', (n, colors) => {
    // Orden invertido: el color lo da el puesto, no el nombre.
    const players = [...seats(n)].reverse();
    for (const seed of [0, 1, 42, 4294967295]) {
      const state = ludoGame.setup(deepFreeze([...players]), seed);
      expect(state.players, `semilla ${seed}`).toEqual(players);
      expect(state.colors).toEqual(Object.fromEntries(players.map((p, i) => [p, colors[i]])));
      expect(state.tokens).toEqual(Object.fromEntries(players.map((p) => [p, [0, -1, -1, -1]])));
      expect(state.current).toBe(players[0]);
      expect([state.die, state.lastRoll, state.sixes]).toEqual([null, null, 0]);
      expect(state.log).toEqual([]);
      expect(ludoGame.activePlayers(state)).toEqual([players[0]]);
      expect(ludoGame.result(state)).toBeNull();
      expect(ludoGame.viewFor(state, players[0]!).phase).toBe('roll');
    }
  });

  it('R3: las fichas de una partida no comparten lista entre jugadores', () => {
    const state = ludoGame.setup(seats(4), 1);
    expect(new Set(Object.values(state.tokens)).size).toBe(4);
  });

  it('R3, R11: las casillas de un color sin fichas siguen siendo seguras', () => {
    // La 13 es la salida verde y con 2 jugadores no hay verde.
    const next = apply(roll(board({ ana: [10], beto: [39] }), 3), mv(0));
    expect(next.tokens).toEqual({ ana: [13, -1, -1, -1], beto: [39, -1, -1, -1] });
  });

  it('R5: el dado da los seis valores y ninguno más', () => {
    let state = ludoGame.setup(seats(2), 5);
    const seen = new Set<number>();
    for (let i = 0; i < 200; i++) {
      state = apply({ ...state, die: null, sixes: 0, log: [] }, ROLL);
      seen.add(state.die!);
    }
    expect([...seen].sort()).toEqual([1, 2, 3, 4, 5, 6]);
  });
});

describe('turno y movimiento', () => {
  it('R12: antes de lanzar solo "roll", y solo para quien tiene el turno', () => {
    const state = ludoGame.setup(seats(4), 3);
    expect(offered(state)).toEqual([ROLL]);
    for (const other of ['beto', 'caro', 'dani', 'intruso', '']) {
      expect(ludoGame.legalMoves(state, other), other).toEqual([]);
    }
  });

  it('R12: con el dado a la vista no se puede volver a lanzar', () => {
    const state = roll(board({ ana: [10, 20, 30, 40] }), 2);
    expect(offered(state)).toEqual([mv(0), mv(1), mv(2), mv(3)]);
    expect(state.current).toBe('ana');
    expect(ludoGame.activePlayers(state)).toEqual(['ana']);
    expect(ludoGame.legalMoves(state, 'beto')).toEqual([]);
    for (const player of seats(2)) {
      expect(ludoGame.viewFor(state, player)).toMatchObject({
        phase: 'move', die: 2, current: 'ana', lastRoll: { player: 'ana', value: 2 },
      });
    }
  });

  it('R13, R16, R21: cada progreso con cada dado', () => {
    for (let progress = -1; progress <= 56; progress++) {
      for (let die = 1; die <= 6; die++) {
        const state = roll(board({ ana: [progress, 56, -1, -1] }), die);
        const want: LudoMove[] = [];
        const to = progress === -1 ? (die === 6 ? 0 : null) : progress + die <= 56 ? progress + die : null;
        if (to !== null) want.push(mv(0));
        // Las fichas 2 y 3 están en casa: salen con 6; si la 0 también, es la misma jugada.
        if (die === 6 && progress !== -1) want.push(mv(2));
        const context = `progreso ${progress}, dado ${die}`;
        expect(offered(state), context).toEqual(want.length ? want : [PASS]);
        if (to !== null) expect(apply(state, mv(0)).tokens.ana![0], context).toBe(to);
      }
    }
  });

  it('R14: fichas en el mismo progreso se ofrecen una vez, con el token más bajo', () => {
    expect(offered(roll(board({ ana: [-1, 7, -1, 7] }), 6))).toEqual([mv(0), mv(1)]);
    expect(offered(roll(board({ ana: [3, 9, 3, 9] }), 1))).toEqual([mv(0), mv(1)]);
    expect(offered(roll(board({ ana: [30, -1, -1, -1] }), 6))).toEqual([mv(0), mv(1)]);
  });

  it('R14, R32: el token repetido del grupo se rechaza', () => {
    const state = roll(board({ ana: [20, -1, 20, -1] }), 6);
    for (const token of [2, 3]) expect(() => apply(state, mv(token)), `token ${token}`).toThrow();
  });

  it('R15: con una sola opción las reglas no mueven solas', () => {
    const state = roll(board({ ana: [10] }), 4);
    expect(state.tokens.ana).toEqual([10, -1, -1, -1]);
    expect(offered(state)).toEqual([mv(0)]);
  });

  it('R16, R32: no se puede pasar por gusto', () => {
    expect(() => apply(roll(board({ ana: [10] }), 4), PASS)).toThrow();
    expect(() => apply(board({ ana: [10] }), PASS)).toThrow();
  });

  it.each([
    [1, 'red', 'ana'], [2, 'green', 'beto'], [3, 'yellow', 'caro'], [4, 'blue', 'dani'],
  ])('R17: salir (%i.º puesto, %s) no captura a los rivales en la salida', (_n, color, player) => {
    const start: Record<string, number> = { red: 0, green: 13, yellow: 26, blue: 39 };
    const rivals = seats(4).filter((p) => p !== player);
    const colorOf = ['red', 'green', 'yellow', 'blue'];
    const tokens = Object.fromEntries(
      rivals.map((p) => [p, [(start[color]! - start[colorOf[PLAYERS.indexOf(p)]!]! + 52) % 52]]),
    );
    const state = board(tokens, { players: 4, current: player });
    const next = apply(roll(state, 6), mv(0));
    for (const rival of rivals) expect(next.tokens[rival]).toEqual(state.tokens[rival]);
    expect(next.tokens[player]).toEqual([0, -1, -1, -1]);
    expect(next.log.some((e) => e.type === 'captured')).toBe(false);
  });

  it('R17: salir gasta todo el dado', () => {
    expect(apply(roll(board({}), 6), mv(0)).tokens.ana).toEqual([0, -1, -1, -1]);
  });

  it('R18, R19: en cada casilla común alcanzable se captura si y solo si no es segura', () => {
    for (let square = 1; square <= 50; square++) {
      const prey = (square - 26 + 52) % 52;
      if (prey > 50) continue; // La 25 no la pisa el amarillo (R9).
      const die = square >= 3 ? 3 : 1;
      const next = apply(roll(board({ ana: [square - die], beto: [prey] }), die), mv(0));
      const safe = SAFE.includes(square);
      expect(next.tokens.beto![0], `casilla ${square}`).toBe(safe ? prey : -1);
      expect(next.current, `casilla ${square}`).toBe(safe ? 'beto' : 'ana');
    }
  });

  it('R18: pasar por encima de rivales, incluso apilados, no captura', () => {
    const next = apply(roll(board({ ana: [10], beto: [38, 38, 39] }), 6), mv(0));
    expect(next.tokens.beto).toEqual([38, 38, 39, -1]);
  });

  // Todos en la casilla 14: verde progreso 1, amarillo 40, azul 27.
  const manyPrey = () =>
    roll(
      board(
        { ana: [10], beto: [1, -1, 1], caro: [-1, 40], dani: [-1, -1, -1, 27] },
        { players: 4 },
      ),
      4,
    );

  it('R18, R22: captura a la vez fichas de varios rivales, con un solo tiro extra', () => {
    const next = apply(manyPrey(), mv(0));
    expect(next.tokens).toEqual({ ana: [14, -1, -1, -1], beto: HOME4, caro: HOME4, dani: HOME4 });
    const eaten = next.log.filter((e) => e.type === 'captured');
    expect(eaten.map((e) => `${e.player}:${e.token}`).sort()).toEqual(
      ['beto:0', 'beto:2', 'caro:1', 'dani:3'],
    );
    expect(next.log.filter((e) => e.type === 'extraTurn')).toEqual([extraTurn('capture')]);
    expect(next.current).toBe('ana');
  });

  it('R36: las capturas van por jugador en orden de turno y, dentro, por token', () => {
    // Decisión del coordinador: manda este orden (el caso no se da en partidas reales).
    const eaten = apply(manyPrey(), mv(0)).log.filter((e) => e.type === 'captured');
    expect(eaten.map((e) => e.token)).toEqual([0, 2, 1, 3]);
    expect(eaten.map((e) => e.player)).toEqual(['beto', 'beto', 'caro', 'dani']);
  });

  it('R19: en una casilla segura conviven varios colores', () => {
    // Casilla 8: verde progreso 47, amarillo 34, azul 21.
    const state = board({ ana: [5], beto: [47], caro: [34], dani: [21] }, { players: 4 });
    const next = apply(roll(state, 3), mv(0));
    expect([next.tokens.beto![0], next.tokens.caro![0], next.tokens.dani![0]]).toEqual([47, 34, 21]);
    expect(next.current).toBe('beto');
  });

  it('R20: las fichas propias comparten casilla y no forman barrera', () => {
    const joined = apply(roll(board({ ana: [10, 13] }), 3), mv(0));
    expect(joined.tokens.ana).toEqual([13, 13, -1, -1]);
    // Dos amarillas en la casilla 14: la roja pasa por encima.
    const past = apply(roll(board({ ana: [12], beto: [40, 40] }), 5), mv(0));
    expect(past.tokens).toEqual({ ana: [17, -1, -1, -1], beto: [40, 40, -1, -1] });
  });

  it('R21: el pasillo se recorre y la meta exige el número justo', () => {
    expect(offered(roll(board({ ana: [51] }), 5))).toEqual([mv(0)]);
    expect(offered(roll(board({ ana: [51] }), 6))).toEqual([mv(1)]);
    expect(offered(roll(board({ ana: [55, 56, 56, 53] }), 4))).toEqual([PASS]);
  });
});

describe('tiro extra, tres seises y cambio de turno', () => {
  it('R22: seis y captura y meta nunca dan más de un tiro extra', () => {
    const goal = apply(roll(board({ ana: [50, 10] }), 6), mv(0));
    expect(goal.log.slice(1)).toEqual([moved(0, 50, 56), finished(0), extraTurn('six', 'goal')]);
    expect([goal.current, goal.die, goal.sixes]).toEqual(['ana', null, 1]);
    // Usado el tiro extra sin motivo nuevo, el turno cambia.
    expect(apply(roll(goal, 2), mv(1)).current).toBe('beto');
  });

  it('R23: un número distinto de 6 reinicia la cuenta, aunque haya tiro extra', () => {
    const next = apply(roll(board({ ana: [10], beto: [40] }, { sixes: 2 }), 4), mv(0));
    expect([next.current, next.sixes]).toEqual(['ana', 0]);
    expect(apply(roll(next, 6), mv(0))).toMatchObject({ current: 'ana', sixes: 1 });
  });

  it('R23: tres seises reales; lo hecho con los dos primeros se queda', () => {
    const rng = rngFor(6, 6, 6);
    let state: LudoState = { ...ludoGame.setup(seats(2), 1), rng };
    state = apply(apply(state, ROLL), mv(0));
    state = apply(apply(state, ROLL), mv(0));
    state = apply(state, ROLL);
    expect(offered(state), `rng ${rng}`).toEqual([PASS]);
    expect(state.log.slice(-2)).toEqual([rolled(6), ev('threeSixes')]);
    expect(() => apply(state, mv(0))).toThrow();
    const after = apply(state, PASS);
    expect(after.log.slice(-1)).toEqual([ev('passed')]);
    expect(after.tokens.ana).toEqual([12, -1, -1, -1]);
    expect([after.current, after.sixes, after.die]).toEqual(['beto', 0, null]);
  });

  it('R22.1, R23: los seises sin jugadas también cuentan para los tres', () => {
    const rng = rngFor(6, 6, 6);
    let state: LudoState = { ...board({ ana: [55, 56, 56, 54] }), rng };
    for (let i = 0; i < 2; i++) state = apply(apply(state, ROLL), PASS);
    expect([state.current, state.sixes], `rng ${rng}`).toEqual(['ana', 2]);
    state = apply(state, ROLL);
    expect(state.log.slice(-2)).toEqual([rolled(6), ev('threeSixes')]);
    expect(apply(state, PASS).current).toBe('beto');
  });

  it('R23: el tercer 6 no captura ni gana', () => {
    for (const tokens of [{ ana: [3], beto: [35] }, { ana: [56, 56, 50] }]) {
      const state = roll(board(tokens, { sixes: 2 }), 6);
      expect(offered(state)).toEqual([PASS]);
      expect(ludoGame.result(state)).toBeNull();
      const after = apply(state, PASS);
      expect(after.tokens).toEqual(state.tokens);
      expect(after.current).toBe('beto');
    }
  });

  it('R23: el cambio de turno reinicia la cuenta', () => {
    const next = apply(roll(board({ ana: [10] }, { sixes: 1 }), 3), mv(0));
    expect([next.current, next.sixes]).toEqual(['beto', 0]);
  });

  it.each([2, 3, 4])('R4, R24: con %i jugadores el turno da la vuelta a la mesa', (n) => {
    let state = ludoGame.setup(seats(n), 1);
    for (let turn = 0; turn < n * 2; turn++) {
      expect(state.current).toBe(seats(n)[turn % n]);
      const rolledState = roll(state, 1);
      state = apply(rolledState, offered(rolledState)[0]!);
    }
  });
});

describe('final', () => {
  it.each([-1, 0, 30, 53])('R25, R26, R27: gana con 3 en la meta y la cuarta en %i', (fourth) => {
    const next = apply(roll(board({ ana: [56, 53, 56, fourth] }), 3), mv(1));
    expect(ludoGame.result(next)).toEqual({ winners: ['ana'] });
    expect(next.log.slice(1)).toEqual([moved(1, 53, 56), finished(1), ev('won')]);
  });

  it('R25, R31: ganar con un 6 y la tercera ficha no da tiro extra', () => {
    const next = apply(roll(board({ ana: [50, 56, 56] }), 6), mv(0));
    expect(next.log.slice(1)).toEqual([moved(0, 50, 56), finished(0), ev('won')]);
    for (const player of seats(2)) {
      expect(ludoGame.viewFor(next, player)).toMatchObject({
        current: null, phase: 'roll', die: null, sixes: 0, lastRoll: { player: 'ana', value: 6 },
      });
    }
  });

  it('R25: con 2 en la meta la partida sigue', () => {
    const next = apply(roll(board({ ana: [56, 53] }), 3), mv(1));
    expect(ludoGame.result(next)).toBeNull();
    expect(next.current).toBe('ana');
  });

  it('R28, R32: terminada la partida nadie tiene jugadas y todo se rechaza', () => {
    const done = apply(roll(board({ ana: [56, 56, 53] }, { players: 4 }), 3), mv(2));
    expect(ludoGame.activePlayers(done)).toEqual([]);
    for (const player of seats(4)) {
      expect(ludoGame.legalMoves(done, player)).toEqual([]);
      for (const move of [ROLL, PASS, mv(0), mv(3)]) {
        expect(() => apply(done, move, player), `${player} ${move.type}`).toThrow();
      }
    }
  });
});

describe('R32: jugadas no válidas en cada fase', () => {
  const junk: unknown[] = [
    {}, null, undefined, 'roll', { type: 'walk' }, { type: 'ROLL' },
    { type: 'roll', value: 6 }, { type: 'pass', extra: 1 }, { type: 'move' },
    { type: 'move', token: -1 }, { type: 'move', token: 4 }, { type: 'move', token: '0' },
    { type: 'move', token: 0.5 }, { type: 'move', token: 0, to: 56 },
  ];
  const phases: [string, () => LudoState, LudoMove[]][] = [
    ['antes de lanzar', () => board({ ana: [10] }), [PASS, mv(0)]],
    ['eligiendo ficha', () => roll(board({ ana: [10] }), 3), [ROLL, PASS, mv(1), mv(2)]],
    ['obligado a pasar', () => roll(board({}), 3), [ROLL, mv(0)]],
    ['tercer 6', () => roll(board({ ana: [10] }, { sixes: 2 }), 6), [ROLL, mv(0), mv(1)]],
  ];

  it.each(phases)('%s', (_name, make, wrong) => {
    const state = deepFreeze(make());
    for (const move of [...wrong, ...junk]) {
      expect(
        () => ludoGame.applyMove(state, 'ana', move as LudoMove),
        JSON.stringify(move),
      ).toThrow();
    }
    for (const player of ['beto', 'intruso', '', 'toString', '__proto__']) {
      expect(ludoGame.legalMoves(state, player), player).toEqual([]);
      for (const move of offered(state)) {
        expect(() => ludoGame.applyMove(state, player, move), player).toThrow();
      }
    }
  });
});

describe('R36 y apartado 8: ejemplos resueltos', () => {
  interface Case {
    name: string;
    ana: number[];
    beto?: number[];
    sixes?: number;
    die: number;
    moves: LudoMove[];
    pick: LudoMove;
    end: { ana: number[]; beto?: number[] };
    next: string | null;
    log: LudoEvent[];
  }
  const out = (...first: number[]) => [...first, -1, -1, -1, -1].slice(0, 4);
  const cases: Case[] = [
    { name: 'E1. Salir', ana: out(0), die: 6, moves: [mv(0), mv(1)], pick: mv(1),
      end: { ana: out(0, 0) }, next: 'ana', log: [rolled(6), moved(1, -1, 0), extraTurn('six')] },
    { name: 'E2. Sin jugadas', ana: HOME4, die: 3, moves: [PASS], pick: PASS,
      end: { ana: HOME4 }, next: 'beto', log: [rolled(3), ev('noMoves'), ev('passed')] },
    { name: 'E3. Captura', ana: out(10), beto: out(40), die: 4, moves: [mv(0)], pick: mv(0),
      end: { ana: out(14), beto: HOME4 }, next: 'ana',
      log: [rolled(4), moved(0, 10, 14), captured('beto', 0, 40, 14), extraTurn('capture')] },
    { name: 'E4. Captura con 6', ana: out(3), beto: out(35), die: 6, moves: [mv(0), mv(1)], pick: mv(0),
      end: { ana: out(9), beto: HOME4 }, next: 'ana',
      log: [rolled(6), moved(0, 3, 9), captured('beto', 0, 35, 9), extraTurn('six', 'capture')] },
    { name: 'E5. Casilla segura', ana: out(5), beto: out(34), die: 3, moves: [mv(0)], pick: mv(0),
      end: { ana: out(8), beto: out(34) }, next: 'beto', log: [rolled(3), moved(0, 5, 8)] },
    { name: 'E6. Salida ocupada', ana: HOME4, beto: out(26), die: 6, moves: [mv(0)], pick: mv(0),
      end: { ana: out(0), beto: out(26) }, next: 'ana',
      log: [rolled(6), moved(0, -1, 0), extraTurn('six')] },
    { name: 'E7. Comer dos', ana: out(10), beto: [40, -1, 40, -1], die: 4, moves: [mv(0)], pick: mv(0),
      end: { ana: out(14), beto: HOME4 }, next: 'ana',
      log: [rolled(4), moved(0, 10, 14), captured('beto', 0, 40, 14), captured('beto', 2, 40, 14),
        extraTurn('capture')] },
    { name: 'E8. Pasar por encima', ana: out(10), beto: out(38), die: 5, moves: [mv(0)], pick: mv(0),
      end: { ana: out(15), beto: out(38) }, next: 'beto', log: [rolled(5), moved(0, 10, 15)] },
    { name: 'E9. Pasillo', ana: out(48), die: 4, moves: [mv(0)], pick: mv(0),
      end: { ana: out(52) }, next: 'beto', log: [rolled(4), moved(0, 48, 52)] },
    { name: 'E10. Meta', ana: out(53), die: 3, moves: [mv(0)], pick: mv(0),
      end: { ana: out(56) }, next: 'ana',
      log: [rolled(3), moved(0, 53, 56), finished(0), extraTurn('goal')] },
    { name: 'E11. Número que sobra', ana: out(53), die: 4, moves: [PASS], pick: PASS,
      end: { ana: out(53) }, next: 'beto', log: [rolled(4), ev('noMoves'), ev('passed')] },
    { name: 'E12. Tres seises', ana: out(12), sixes: 2, die: 6, moves: [PASS], pick: PASS,
      end: { ana: out(12) }, next: 'beto', log: [rolled(6), ev('threeSixes'), ev('passed')] },
    { name: 'E13. 6 sin jugadas', ana: [55, 56, 56, 54], die: 6, moves: [PASS], pick: PASS,
      end: { ana: [55, 56, 56, 54] }, next: 'ana',
      log: [rolled(6), ev('noMoves'), ev('passed'), extraTurn('six')] },
    { name: 'E14. Fichas juntas (ficha 0)', ana: [20, -1, 20, -1], die: 6, moves: [mv(0), mv(1)],
      pick: mv(0), end: { ana: [26, -1, 20, -1] }, next: 'ana',
      log: [rolled(6), moved(0, 20, 26), extraTurn('six')] },
    { name: 'E14. Fichas juntas (ficha 1)', ana: [20, -1, 20, -1], die: 6, moves: [mv(0), mv(1)],
      pick: mv(1), end: { ana: [20, 0, 20, -1] }, next: 'ana',
      log: [rolled(6), moved(1, -1, 0), extraTurn('six')] },
    { name: 'E15. Victoria', ana: [56, 56, 50, -1], die: 6, moves: [mv(2), mv(3)], pick: mv(2),
      end: { ana: [56, 56, 56, -1] }, next: null,
      log: [rolled(6), moved(2, 50, 56), finished(2), ev('won')] },
    { name: 'E17. Primer turno', ana: out(0), beto: out(0), die: 3, moves: [mv(0)], pick: mv(0),
      end: { ana: out(3), beto: out(0) }, next: 'beto', log: [rolled(3), moved(0, 0, 3)] },
  ];

  it.each(cases)('$name', (c) => {
    const start = board({ ana: c.ana, beto: c.beto ?? HOME4 }, { sixes: c.sixes ?? 0 });
    const thrown = roll(start, c.die);
    expect(offered(thrown)).toEqual(c.moves);
    const end = apply(thrown, c.pick);
    expect(end.tokens).toEqual({ ana: c.end.ana, beto: c.end.beto ?? HOME4 });
    expect(end.log).toEqual(c.log);
    expect(ludoGame.activePlayers(end)).toEqual(c.next ? [c.next] : []);
    expect(ludoGame.result(end)).toEqual(c.next ? null : { winners: ['ana'] });
  });

  it('E9: el progreso 52 rojo está en (2,7)', () => {
    expect(cellOf('red', 52, 0)).toEqual({ column: 2, row: 7 });
  });

  it('E16: amarilla con progreso 30 está en la casilla 4, celda (5,6)', () => {
    expect(commonSquare('yellow', 30)).toBe(4);
    expect(cellOf('yellow', 30, 0)).toEqual({ column: 5, row: 6 });
  });
});

describe('información, azar e inmutabilidad', () => {
  /** Estado con todo lleno: captura, `reasons`, `lastRoll` y dado consumido. */
  const rich = () => apply(roll(board({ ana: [3], beto: [35] }), 6), mv(0));

  it('R34: sin información oculta, todos ven lo mismo', () => {
    expect(ludoGame.hasHiddenInfo).toBe(false);
    const state = rich();
    const views = seats(2).map((p) => ludoGame.viewFor(state, p));
    expect(views[1]).toEqual(views[0]);
    expect(views[0]).toEqual({
      players: state.players, colors: state.colors, tokens: state.tokens, current: 'ana',
      phase: 'roll', die: null, lastRoll: { player: 'ana', value: 6 }, sixes: 1, log: state.log,
    });
  });

  it('R34, R35: la vista no trae rng ni cambia con él', () => {
    const state = rich();
    const view = ludoGame.viewFor(state, 'ana');
    expect(JSON.stringify(view)).not.toContain('"rng"');
    expect(ludoGame.viewFor({ ...state, rng: state.rng + 1 }, 'ana')).toEqual(view);
  });

  it('R34: modificar la vista, incluida la lista reasons, no toca el estado', () => {
    const state = rich();
    const before = JSON.stringify(state);
    const view = ludoGame.viewFor(state, 'ana');
    view.players.push('x');
    view.colors.ana = 'blue';
    view.tokens.ana![0] = 55;
    view.tokens.beto!.push(1);
    view.lastRoll!.value = 1;
    for (const entry of view.log) {
      if (entry.type === 'extraTurn') entry.reasons.push('goal');
      entry.player = 'x';
    }
    view.log.length = 0;
    expect(JSON.stringify(state)).toBe(before);
  });

  it('R32: modificar lo que devuelve legalMoves no cambia las jugadas', () => {
    const state = roll(board({ ana: [10] }), 3);
    const moves = offered(state);
    Object.assign(moves[0]!, { token: 3 });
    moves.push(PASS);
    expect(offered(state)).toEqual([mv(0)]);
    const start = ludoGame.setup(seats(2), 1);
    Object.assign(offered(start)[0]!, { type: 'pass' });
    expect(offered(start)).toEqual([ROLL]);
  });

  it('R35: roll consume un nextInt(rng, 1, 6); move y pass, ninguno', () => {
    let state = ludoGame.setup(seats(3), 1234);
    for (let i = 0; i < 300 && !ludoGame.result(state); i++) {
      const move = offered(state)[0]!;
      const next = apply(state, move);
      if (move.type === 'roll') {
        const die = nextInt(state.rng, 1, 6);
        expect([next.rng, next.die], `semilla 1234, jugada ${i}`).toEqual([die.rng, die.value]);
      } else expect(next.rng, `semilla 1234, jugada ${i}`).toBe(state.rng);
      state = next;
    }
  });

  it('R35: la semilla decide el azar', () => {
    expect(ludoGame.setup(seats(2), 7)).toEqual(ludoGame.setup(seats(2), 7));
    expect(ludoGame.setup(seats(2), 7).rng).not.toBe(ludoGame.setup(seats(2), 8).rng);
    expect(createRandom(7)).not.toBe(createRandom(8));
  });
});
