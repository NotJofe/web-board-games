// Reglas de Vitral, escritas desde docs/juegos/vitral.md.
import { describe, expect, it } from 'vitest';
import {
  createMatch,
  findSeatsProblem,
  loadMatch,
  nextInt,
  saveMatch,
  type Seat,
} from '../../../engine';
import { deepFreeze } from '../../../engine/__tests__/helpers';
import { vitralGame } from '..';
import type { VitralMove, VitralState } from '../types';
import { entry } from './entry';
import {
  allGlass,
  colorAt,
  events,
  glass,
  makeState,
  move,
  NAMES,
  noGlass,
  ORDER,
  PENALTY,
  play,
  total,
  TRAYS,
  type BoardSetup,
} from './helpers';

const TWENTY = { amber: 20, emerald: 20, amethyst: 20, quartz: 20, pearl: 20 };
const COUNTS = [2, 3, 4];

/**
 * Cierra la ronda sin alterar los puntos de nadie: ana toma el único vidrio de la bandeja 1 y lo
 * deja en una fila vacía que no se llena (la 5).
 */
function close(boards: BoardSetup[], extra: Parameters<typeof makeState>[0] = {}) {
  const state = makeState({ ...extra, boards, trays: ['Q1'] });
  return play(state, 0, 'Q', 4);
}
const scored = (s: VitralState) => events(s.log, 'roundScored');
const tiles = (s: VitralState) => events(s.log, 'tiled');

function expectRejected(state: VitralState, player: string, bad: unknown, label: string) {
  const frozen = deepFreeze(structuredClone(state));
  expect(() => vitralGame.applyMove(frozen, player, bad as VitralMove), label).toThrow();
}

describe('preparación y componentes', () => {
  it('R1: de 2 a 4 jugadores, en el orden de la mesa', () => {
    expect([vitralGame.minPlayers, vitralGame.maxPlayers]).toEqual([2, 4]);
    const seats = (n: number): Seat[] =>
      Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `N${i}`, kind: 'human' }));
    for (const n of [1, 5]) {
      expect(findSeatsProblem(entry, seats(n)), `${n} puestos`).toBeTruthy();
      expect(() => createMatch(entry, seats(n), 1), `${n} puestos`).toThrow();
    }
    const state = vitralGame.setup(['zoe', 'ana', 'max'], 5);
    expect(state.players).toEqual(['zoe', 'ana', 'max']);
    expect(Object.keys(state.boards).sort()).toEqual(['ana', 'max', 'zoe']);
  });

  it.each(COUNTS)('R2, R3, R6: con %i jugadores, bandejas llenas, horno vacío y 20 por color', (n) => {
    for (let seed = 0; seed < 50; seed++) {
      const state = vitralGame.setup(NAMES.slice(0, n), seed);
      const context = `semilla ${seed}`;
      expect(state.trays, context).toHaveLength(TRAYS[n]!);
      expect(state.trays.map(total), context).toEqual(Array(TRAYS[n]).fill(4));
      expect(state.kiln, context).toEqual(noGlass());
      expect(total(state.bag), context).toBe(100 - 4 * TRAYS[n]!);
      expect(allGlass(state), context).toEqual(TWENTY);
    }
  });

  it('R4, R5: talleres vacíos, mesón solo con la llave y abre el primero de la mesa', () => {
    for (let seed = 0; seed < 30; seed++) {
      const state = vitralGame.setup(['beto', 'ana'], seed);
      expect([state.round, state.starter, state.current, state.keyHolder]).toEqual([1, 'beto', 'beto', null]);
      expect(state.center).toEqual(noGlass());
      expect(state.log).toEqual([]);
      expect(vitralGame.activePlayers(state)).toEqual(['beto']);
      for (const b of Object.values(state.boards)) {
        expect(b).toEqual({
          rows: Array(5).fill(null),
          wall: Array.from({ length: 5 }, () => Array(5).fill(false)),
          broken: [],
          score: 0,
        });
      }
    }
  });

  it('R5, R27: la misma semilla da la misma partida y semillas distintas, distintas', () => {
    expect(vitralGame.setup(NAMES.slice(0, 2), 9)).toEqual(vitralGame.setup(NAMES.slice(0, 2), 9));
    const deals = new Set(
      Array.from({ length: 30 }, (_, seed) => JSON.stringify(vitralGame.setup(['a', 'b'], seed).trays)),
    );
    expect(deals.size).toBe(30);
  });

  it('R7: la llave está en el mesón hasta que alguien toma de él', () => {
    const state = play(makeState({ trays: ['A2 E2', 'M4'] }), 0, 'A', 1);
    expect(state.keyHolder).toBeNull();
  });

  it('R8: la fila n admite n vidrios de un solo color', () => {
    for (let row = 0; row < 5; row++) {
      const state = play(makeState({ trays: ['A4', 'E1'] }), 0, 'A', row);
      const fits = Math.min(4, row + 1);
      expect(state.boards.ana!.rows[row], `fila ${row + 1}`).toEqual({ color: 'amber', count: fits });
      expect(state.boards.ana!.broken, `fila ${row + 1}`).toEqual(Array(4 - fits).fill('amber'));
    }
  });

  it('R9: cada fila llena monta el vidrio en la casilla de su color (las 25)', () => {
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 5; col++) {
        const color = colorAt(row, col);
        const code = { amber: 'A', emerald: 'E', amethyst: 'M', quartz: 'Q', pearl: 'P' }[color];
        const rows = Array<string>(5).fill('');
        rows[row] = `${code}${row + 1}`;
        const state = makeState({ boards: [{}, { rows }], trays: ['Q1'] });
        const next = play(state, 0, 'Q', null);
        expect(tiles(next), `F${row + 1}C${col + 1}`).toEqual([
          { type: 'tiled', player: 'beto', row, col, color, h: 1, v: 1, points: 1 },
        ]);
        expect(next.boards.beto!.wall[row]![col]).toBe(true);
      }
    }
  });

  it.each([0, 1, 2, 3, 4, 5, 6, 7])('R10: %i huecos ocupados restan lo de la tabla', (n) => {
    const state = close([{}, { broken: 'AAAAAAA'.slice(0, n), score: 20 }]);
    expect(scored(state)[1]).toMatchObject({ penalty: PENALTY[n], score: 20 - PENALTY[n]! });
  });
});

describe('turno', () => {
  it('R11, R12, R13, ejemplo del apartado 3: toma todas las amatistas y las sobras van al mesón', () => {
    const state = makeState({ trays: ['A2', 'M2 A1 Q1', 'E4'], center: 'P1', keyHolder: 'beto' });
    const next = play(state, 1, 'M', 2);
    expect(next.boards.ana!.rows[2]).toEqual({ color: 'amethyst', count: 2 });
    expect(next.trays[1]).toEqual(noGlass());
    expect(next.center).toEqual(glass('P1 A1 Q1'));
    expect([next.trays[0], next.trays[2]]).toEqual([glass('A2'), glass('E4')]);
    expect(next.boards.ana!.broken).toEqual([]);
  });

  it('R14: desde el mesón los demás colores se quedan', () => {
    const state = makeState({ trays: ['A4'], center: 'E3 M2', keyHolder: 'beto' });
    const next = play(state, 'center', 'E', 4);
    expect(next.center).toEqual(glass('M2'));
    expect(next.boards.ana!.broken).toEqual([]);
    expect(next.keyHolder).toBe('beto');
  });

  it('R14: la llave es del primero que toma del mesón y ocupa hueco antes que las sobras', () => {
    let state = makeState({ trays: ['A4'], center: 'E3 M2' });
    state = play(state, 'center', 'E', 0);
    expect(state.keyHolder).toBe('ana');
    expect(state.boards.ana!.broken).toEqual(['key', 'emerald', 'emerald']);
    state = play(state, 'center', 'M', null);
    expect(state.keyHolder).toBe('ana');
    expect(state.boards.beto!.broken).toEqual(['amethyst', 'amethyst']);
  });

  it('R14: con el cajón lleno recibe la llave igual, sin hueco ni resta', () => {
    const state = makeState({
      trays: ['A4'],
      center: 'E2',
      boards: [{ broken: 'QQQQQQQ', score: 30 }],
    });
    const next = play(state, 'center', 'E', null);
    expect(next.keyHolder).toBe('ana');
    expect(next.boards.ana!.broken).toEqual(Array(7).fill('quartz'));
    expect(events(next.log, 'took')[0]).toMatchObject({ key: true, broken: 0, discarded: 2 });
  });

  it('R15: vacía o del mismo color, no llena y sin ese color en el ventanal', () => {
    const state = makeState({
      trays: ['A2'],
      // 1: llena de ámbar; 2: con hueco del mismo color; 3: otro color; 4: ventanal ya tiene ámbar.
      boards: [{ rows: ['A1', 'A1', 'E1'], wall: 'F4C5' }],
    });
    expect(colorAt(3, 4)).toBe('amber');
    expect(vitralGame.legalMoves(state, 'ana').map((m) => m.row)).toEqual([1, 4, null]);
    for (const row of [0, 2, 3]) {
      expectRejected(state, 'ana', move(0, 'A', row), `R15, fila ${row + 1}`);
    }
  });

  it('R16: entran todos los que quepan y el resto va al cajón', () => {
    const next = play(makeState({ trays: ['A3', 'E1'], boards: [{ rows: ['', 'A1'] }] }), 0, 'A', 1);
    expect(next.boards.ana!.rows[1]).toEqual({ color: 'amber', count: 2 });
    expect(next.boards.ana!.broken).toEqual(['amber', 'amber']);
  });

  it('R17, P1: se puede mandar al cajón habiendo filas permitidas', () => {
    const next = play(makeState({ trays: ['A3', 'E1'] }), 0, 'A', null);
    expect(next.boards.ana!.rows).toEqual(Array(5).fill(null));
    expect(next.boards.ana!.broken).toEqual(['amber', 'amber', 'amber']);
  });

  it('R17: sin ninguna fila permitida, el cajón es la única opción', () => {
    const state = makeState({ trays: ['A3'], boards: [{ rows: ['E1', 'M1', 'Q1', 'P1', 'E1'] }] });
    expect(vitralGame.legalMoves(state, 'ana')).toEqual([move(0, 'A', null)]);
  });

  it('R18: lo que no cabe en los 7 huecos va al horno y no resta', () => {
    const state = makeState({
      trays: ['E4', 'A1'],
      boards: [{ broken: 'QQQQQQ' }],
    });
    const next = play(state, 0, 'E', null);
    expect(next.boards.ana!.broken).toHaveLength(7);
    expect(next.kiln.emerald - state.kiln.emerald).toBe(3);
  });

  it('R19: orden de legalMoves (bandejas, mesón; colores; filas y al final null)', () => {
    const state = makeState({
      trays: ['P1 A1', '', 'E2', 'E2'],
      center: 'Q1 M1',
      boards: [{ rows: ['', '', 'A1', 'E1', 'M1'] }],
    });
    const list = (source: number | 'center', code: string, rows: (number | null)[]) =>
      rows.map((row) => move(source, code, row));
    expect(vitralGame.legalMoves(state, 'ana')).toEqual([
      ...list(0, 'A', [0, 1, 2, null]),
      ...list(0, 'P', [0, 1, null]),
      ...list(2, 'E', [0, 1, 3, null]),
      ...list(3, 'E', [0, 1, 3, null]),
      ...list('center', 'M', [0, 1, 4, null]),
      ...list('center', 'Q', [0, 1, null]),
    ]);
    expect(vitralGame.legalMoves(state, 'beto')).toEqual([]);
  });

  it('R20: con un vidrio siempre hay jugada, no existe pasar y hay un solo activo', () => {
    const state = makeState({
      center: 'A1',
      keyHolder: 'beto',
      boards: [{ rows: ['E1', 'M1', 'Q1', 'P1', 'E1'], broken: 'QQQQQQQ' }],
    });
    expect(vitralGame.activePlayers(state)).toEqual(['ana']);
    expect(vitralGame.legalMoves(state, 'ana')).toEqual([move('center', 'A', null)]);
  });

  it.each(COUNTS)('R21: con %i jugadores el turno sigue la mesa y vuelve al primero', (n) => {
    let state = makeState({ players: n, trays: ['A1', 'A1', 'A1', 'A1', 'A1'] });
    const order: string[] = [];
    for (let i = 0; i < 4; i++) {
      order.push(state.current!);
      state = play(state, i, 'A', null);
    }
    expect(order).toEqual([0, 1, 2, 3].map((i) => NAMES[i % n]));
  });

  it('R21: el último vidrio resuelve la ronda en el mismo applyMove', () => {
    const next = play(makeState({ trays: ['A1'] }), 0, 'A', 0);
    expect(next.round).toBe(2);
    expect(next.boards.ana!.wall[0]![0]).toBe(true);
    expect(next.trays.map(total)).toEqual([4, 4, 4, 4, 4]);
    expect(next.log.map((e) => e.type)).toEqual(['took', 'tiled', 'roundScored', 'roundScored', 'roundStarted']);
  });

  it('R21: quedando vidrios solo en el mesón, la ronda sigue', () => {
    const next = play(makeState({ trays: ['A1 E1'] }), 0, 'A', 0);
    expect([next.round, next.current]).toEqual([1, 'beto']);
    expect(next.boards.ana!.wall[0]![0]).toBe(false);
  });
});

describe('fin de ronda', () => {
  it('R22: en orden de la mesa y filas de arriba abajo', () => {
    const rows = ['A1', 'M2', 'P3'];
    const next = close([{ rows }, { rows }, { rows }], { starter: 'carla' });
    expect(tiles(next).map((t) => `${t.player}:${t.row}`)).toEqual(
      ['ana', 'beto', 'carla'].flatMap((p) => [0, 1, 2].map((r) => `${p}:${r}`)),
    );
    expect(next.log.map((e) => e.type)).toEqual([
      'took',
      ...Array(3).fill(['tiled', 'tiled', 'tiled', 'roundScored']).flat(),
      'roundStarted',
    ]);
  });

  it('R23: de una fila llena sube uno y el resto va al horno; las incompletas se conservan', () => {
    const state = makeState({ boards: [{}, { rows: ['', 'A1', '', 'E4', 'M4'] }], trays: ['Q1'] });
    const next = play(state, 0, 'Q', null);
    expect(next.boards.beto!.rows).toEqual([null, { color: 'amber', count: 1 }, null, null, { color: 'amethyst', count: 4 }]);
    // 3 esmeraldas de la fila 4, más lo que haya vuelto al saco al llenar las bandejas.
    const out = (s: VitralState) => s.kiln.emerald + s.bag.emerald + s.trays.reduce((n, t) => n + t.emerald, 0);
    expect(out(next) - out(state)).toBe(3);
    expect(allGlass(next)).toEqual(TWENTY);
  });

  const E: [string, string, string, number, number, number, number][] = [
    // caso, ventanal, filas, fila, h, v, puntos
    ['E1 aislado (la diagonal no cuenta)', 'F2C2', '||E3', 2, 1, 1, 1],
    ['E2 fila', 'F2C1 F2C2', '|P2', 1, 3, 1, 3],
    ['E3 columna', 'F1C4', '|A2', 1, 1, 2, 2],
    ['E4 fila y columna', 'F3C1 F3C2 F1C3 F2C3', '||E3', 2, 3, 3, 6],
  ];
  it.each(E)('R24, %s', (_case, wall, rows, row, h, v, points) => {
    const next = close([{}, { wall, rows: rows.split('|') }]);
    expect(tiles(next)).toMatchObject([{ player: 'beto', row, col: row === 2 ? 2 : row === 1 && h === 1 ? 3 : 2, h, v, points }]);
    expect(next.boards.beto!.score).toBe(points);
  });

  it('R24: un hueco corta la tira', () => {
    const next = close([{}, { wall: 'F1C1 F1C2 F1C5', rows: ['', '', '', '', ''] }]);
    expect(next.boards.beto!.score).toBe(0);
    // F1C4 (cuarzo): toca solo F1C5.
    const other = close([{}, { wall: 'F1C1 F1C2 F1C5', rows: ['Q1'] }]);
    expect(tiles(other)).toMatchObject([{ col: 3, h: 2, v: 1, points: 2 }]);
  });

  it('E5: une dos tramos, 5 puntos, y la partida termina al acabar la ronda', () => {
    const state = makeState({
      boards: [{ wall: 'F4C1 F4C2 F4C4 F4C5', rows: ['', '', '', 'Q4'] }],
      trays: ['A1', 'A1'],
    });
    const mid = play(state, 0, 'A', null);
    expect(vitralGame.result(mid), 'R29: no corta la ronda').toBeNull();
    const end = play(mid, 1, 'A', null);
    expect(tiles(end)).toMatchObject([{ row: 3, col: 2, h: 5, v: 1, points: 5 }]);
    expect(events(end.log, 'gameEnded')).toEqual([{ type: 'gameEnded', reason: 'row' }]);
    expect(vitralGame.activePlayers(end)).toEqual([]);
  });

  it('E6: varias filas en orden suman 6 y 3 vidrios van al horno', () => {
    const state = makeState({ boards: [{}, { rows: ['M1', 'P2', 'E3'] }], trays: ['Q1'], round: 10 });
    const next = play(state, 0, 'Q', null);
    expect(tiles(next).map((t) => [t.col, t.points])).toEqual([[2, 1], [2, 2], [2, 3]]);
    expect(next.boards.beto!.score).toBe(6);
    // 3 de las filas y 1 cuarzo del cajón de ana.
    expect(total(next.kiln) - total(state.kiln)).toBe(4);
  });

  it('E7, R25: 4 + 6 - 6 = 4 con la llave en el cajón', () => {
    const next = close([{}, { rows: ['M1', 'P2', 'E3'], broken: 'KAAA', score: 4 }], { keyHolder: 'beto' });
    expect(scored(next)[1]).toMatchObject({ gained: 6, penalty: 6, score: 4 });
    expect(next.boards.beto!.broken).toEqual([]);
  });

  it('E8, R25: el mínimo 0 se aplica una sola vez, al final', () => {
    const next = close([{}, { rows: ['A1'], broken: 'EEEEE', score: 3 }]);
    expect(scored(next)[1]).toMatchObject({ gained: 1, penalty: 8, score: 0 });
    // Restar antes de montar daría 1.
  });

  it('E9: a la fila 3 con 2 amatistas entra 1 de 3 y 2 se rompen', () => {
    const state = makeState({ boards: [{ rows: ['', '', 'M2'] }], trays: ['M3', 'A1'] });
    const next = play(state, 0, 'M', 2);
    expect(next.boards.ana!.rows[2]).toEqual({ color: 'amethyst', count: 3 });
    expect(next.boards.ana!.broken).toEqual(['amethyst', 'amethyst']);
  });

  it('E10: con 5 huecos ocupados entran 2 de 4, 2 al horno y la resta es 14', () => {
    const state = makeState({ boards: [{}, { broken: 'AAAAA', score: 20 }], trays: ['E4'], current: 'beto' });
    const next = play(state, 0, 'E', null);
    expect(events(next.log, 'took')[0]).toMatchObject({ broken: 2, discarded: 2 });
    expect(scored(next)[1]).toMatchObject({ penalty: 14, score: 6 });
  });

  it('E11: la llave ocupa el hueco 2, entran 2 y 1 va al hueco 3', () => {
    const state = makeState({ boards: [{ broken: 'A' }], trays: ['A1'], center: 'E3' });
    const next = play(state, 'center', 'E', 1);
    expect(next.boards.ana!.broken).toEqual(['amber', 'key', 'emerald']);
    expect(next.boards.ana!.rows[1]).toEqual({ color: 'emerald', count: 2 });
  });

  it('E12: la llave ocupa el hueco 7 y los 3 vidrios van al horno', () => {
    const state = makeState({ boards: [{ broken: 'AAAAAA' }], trays: ['A1'], center: 'E3' });
    const next = play(state, 'center', 'E', null);
    expect(next.boards.ana!.broken).toEqual([...Array<string>(6).fill('amber'), 'key']);
    expect(next.kiln.emerald - state.kiln.emerald).toBe(3);
  });

  it('R26: abre quien tiene la llave, y la llave vuelve al mesón', () => {
    const next = close([{}, {}, {}], { keyHolder: 'carla' });
    expect([next.starter, next.current, next.keyHolder]).toEqual(['carla', 'carla', null]);
    expect(events(next.log, 'roundStarted')[0]).toMatchObject({ round: 2, starter: 'carla' });
  });

  it('R26, R33: si nadie tomó del mesón, abre quien abrió esta ronda', () => {
    let state = makeState({ players: 3, trays: ['A4', 'E4'], starter: 'beto', current: 'beto' });
    state = play(state, 0, 'A', 3);
    state = play(state, 1, 'E', 3);
    expect([state.round, state.starter, state.current, state.keyHolder]).toEqual([2, 'beto', 'beto', null]);
    for (const b of Object.values(state.boards)) expect(b.broken).toEqual([]);
  });

  it('R34: fuente, sobras al mesón, llave, fila, cajón, horno y turno en una jugada', () => {
    const state = makeState({ boards: [{ broken: 'QQQQQ' }], trays: ['A4', 'E1'], center: 'M1' });
    const next = play(state, 0, 'A', 0);
    expect(events(next.log, 'took')[0]).toMatchObject({
      count: 4, placed: 1, broken: 2, discarded: 1, key: false, leftovers: noGlass(),
    });
    const fromCenter = makeState({ boards: [{ broken: 'QQQQQ' }], center: 'A4', trays: ['E1'] });
    expect(events(play(fromCenter, 'center', 'A', 0).log, 'took')[0]).toMatchObject({
      placed: 1, broken: 1, discarded: 2, key: true,
    });
  });
});

describe('reposición (R27, R28)', () => {
  /** Saca `n` vidrios con el sorteo de la especificación. */
  function draws(rng: number, bag: ReturnType<typeof glass>, n: number) {
    const got = noGlass();
    for (let i = 0; i < n; i++) {
      const roll = nextInt(rng, 1, total(bag));
      rng = roll.rng;
      let sum = 0;
      const color = ORDER.find((c) => (sum += bag[c]) >= roll.value)!;
      bag[color]--;
      got[color]++;
    }
    return { got, rng, bag };
  }

  it('R27: un número por vidrio, recorriendo los colores en orden', () => {
    const state = makeState({ trays: ['Q1'] });
    const next = play(state, 0, 'Q', null);
    let rng = state.rng;
    const bag = { ...state.bag };
    for (const tray of next.trays) {
      const drawn = draws(rng, bag, 4);
      expect(tray).toEqual(drawn.got);
      rng = drawn.rng;
    }
    expect([next.rng, next.bag]).toEqual([rng, bag]);
  });

  it('R27: usa lo que queda del saco antes de vaciar el horno', () => {
    const state = makeState({ trays: ['Q1'], bag: 'A3 P3' });
    const next = play(state, 0, 'Q', null);
    expect(next.trays[0]!.amber + next.trays[1]!.amber).toBeGreaterThanOrEqual(3);
    expect(next.trays[0]!.pearl + next.trays[1]!.pearl).toBeGreaterThanOrEqual(3);
    expect(events(next.log, 'roundStarted')[0]).toMatchObject({ refilled: true });
    expect(total(next.kiln)).toBe(0);
    expect(next.trays.map(total)).toEqual([4, 4, 4, 4, 4]);
    expect(total(next.bag)).toBe(total(state.bag) + total(state.kiln) + 1 - 20);
    expect(allGlass(next)).toEqual(TWENTY);
  });

  it('R27: si el saco alcanza, el horno no se toca', () => {
    const state = makeState({ trays: ['Q1'], kiln: 'E2' });
    const next = play(state, 0, 'Q', null);
    expect(events(next.log, 'roundStarted')[0]).toMatchObject({ refilled: false });
    expect(next.kiln).toEqual(glass('E2 Q1'));
  });

  it.each([
    [1, [1, 0, 0, 0, 0]],
    [6, [4, 2, 0, 0, 0]],
    [20, [4, 4, 4, 4, 4]],
    [19, [4, 4, 4, 4, 3]],
  ])('R28: con %i vidrios entre saco y horno, las bandejas quedan %j', (left, want) => {
    // Los vidrios restantes se "esconden" en ventanales y bancos para dejar justo `left`.
    const state = endOfGlass(left);
    const next = play(state, 'center', 'P', 4);
    expect(vitralGame.result(next)).toBeNull();
    expect(next.trays.map(total)).toEqual(want.concat(Array(next.trays.length - 5).fill(0)));
    expect([total(next.bag), total(next.kiln)]).toEqual([0, 0]);
    expect(allGlass(next)).toEqual(TWENTY);
  });
});


/**
 * 4 jugadores con los 100 vidrios en ventanales y bancos, salvo `left` que quedan en el saco.
 * Falta solo la perla del mesón, que ana pone en su fila 5 sin llenarla (4 de 5).
 * Cada ventanal tiene como mucho 20 casillas (sin filas, columnas ni colores completos).
 */
function endOfGlass(left: number): VitralState {
  const boards: BoardSetup[] = [0, 1, 2, 3].map((p) => {
    const wall: string[] = [];
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        if (colorAt(r, c) !== ORDER[(r + p) % 5]) wall.push(`F${r + 1}C${c + 1}`);
      }
    }
    return { wall: wall.join(' '), rows: ['', '', '', '', ''] };
  });
  // 4 vidrios de cada color en las filas (sin llenar) que admiten ese color.
  ['A', 'E', 'M', 'Q', 'P'].forEach((code, k) => {
    let need = 4;
    for (let p = 0; p < 4; p++) {
      const row = (k - p + 5) % 5;
      const n = Math.min(need, row);
      if (n > 0) boards[p]!.rows![row] = `${code}${n}`;
      need -= n;
    }
    if (need) throw new Error('reparto imposible');
  });
  // La perla que se toma del mesón sale de la fila 5 de ana.
  expect(boards[0]!.rows![4]).toBe('P4');
  boards[0]!.rows![4] = 'P3';
  const state = makeState({ boards, players: 4, keyHolder: 'beto' });
  state.bag = noGlass();
  state.center = glass('P1');
  // Para dejar `left` vidrios fuera, se quitan casillas de los ventanales.
  let extra = left;
  for (const id of [...state.players].reverse()) {
    state.boards[id]!.wall.forEach((cells, r) =>
      cells.forEach((lit, c) => {
        if (lit && extra > 0) {
          cells[c] = false;
          state.bag[colorAt(r, c)]++;
          extra--;
        }
      }),
    );
  }
  expect(allGlass(state)).toEqual(TWENTY);
  return state;
}


describe('final y puntaje', () => {
  it('R29.1: fila completa; no corta la ronda y se comprueba tras puntuar a todos', () => {
    const next = close([{ wall: 'F1C2 F1C3 F1C4 F1C5', rows: ['A1'] }, { rows: ['', 'M2'] }]);
    expect(events(next.log, 'gameEnded')).toEqual([{ type: 'gameEnded', reason: 'row' }]);
    expect(scored(next).map((e) => e.player)).toEqual(['ana', 'beto']);
    expect(next.boards.beto!.score).toBe(1);
    expect([next.current, next.round]).toEqual([null, 1]);
    expect(events(next.log, 'roundStarted')).toEqual([]);
  });

  it('R29.2, P2: la ronda 9 sigue y la 10 termina', () => {
    expect(vitralGame.result(close([{}, {}], { round: 9 }))).toBeNull();
    const end = close([{}, {}], { round: 10 });
    expect(events(end.log, 'gameEnded')).toEqual([{ type: 'gameEnded', reason: 'roundLimit' }]);
    expect([end.round, end.current]).toEqual([10, null]);
    expect(end.trays.map(total)).toEqual([0, 0, 0, 0, 0]);
  });

  it('R29.3: sin vidrios en saco ni horno la partida termina', () => {
    const state = endOfGlass(0);
    const next = play(state, 'center', 'P', 4);
    expect(events(next.log, 'gameEnded')).toEqual([{ type: 'gameEnded', reason: 'noGlass' }]);
    expect([next.round, next.current]).toEqual([1, null]);
    expect(events(next.log, 'roundStarted')).toEqual([]);
    expect(events(next.log, 'bonus')).toHaveLength(4);
    expect(vitralGame.result(next)).not.toBeNull();
    expect(allGlass(next)).toEqual(TWENTY);
    expect(() => vitralGame.viewFor(next, 'ana')).not.toThrow();
  });

  it('R39: si se cumplen varias causas, gana la primera de la lista', () => {
    const next = close([{ wall: 'F1C2 F1C3 F1C4 F1C5', rows: ['A1'] }, {}], { round: 10 });
    expect(events(next.log, 'gameEnded')[0]!.reason).toBe('row');
  });

  it('E13, R30: 40 + 2 + 7 + 10 = 59', () => {
    const wall = 'F1C1 F1C2 F1C3 F1C4 F1C5 F2C1 F3C1 F4C1 F5C1 F2C4 F3C2 F4C5 F5C3';
    const end = close([{ wall, score: 40 }, {}], { round: 10, current: 'beto' });
    expect(events(end.log, 'bonus')).toEqual([
      { type: 'bonus', player: 'ana', rows: 1, columns: 1, colors: 1, points: 19, score: 59 },
      { type: 'bonus', player: 'beto', rows: 0, columns: 0, colors: 0, points: 0, score: 0 },
    ]);
    expect(vitralGame.result(end)).toEqual({ winners: ['ana'], scores: { ana: 59, beto: 0 } });
  });

  it('R30: las bonificaciones se suman después del mínimo 0 y las filas del banco no valen', () => {
    const end = close([{}, { wall: 'F1C1 F2C1 F3C1 F4C1 F5C1', broken: 'AAAAAAA', rows: ['', 'M1'], score: 5 }], { round: 10 });
    expect(end.boards.beto!.score).toBe(7);
  });

  it.each<[string, string, string, string[]]>([
    ['gana quien tiene más filas', 'F1C1 F1C2 F1C3 F1C4 F1C5 F2C1 F2C2 F2C3 F2C4 F2C5', 'F1C1 F1C2 F1C3 F1C4 F1C5', ['ana']],
    ['con las mismas filas comparten, en orden de la mesa', 'F1C1 F1C2 F1C3 F1C4 F1C5', 'F2C1 F2C2 F2C3 F2C4 F2C5', ['ana', 'beto']],
  ])('E14, R31: empate a puntos, %s', (_case, wallA, wallB, winners) => {
    const bonus = (wall: string) => (wall.split(' ').length / 5) * 2;
    const end = close([
      { wall: wallA, score: 59 - bonus(wallA) },
      { wall: wallB, score: 59 - bonus(wallB) },
    ]);
    expect(vitralGame.result(end)).toEqual({ winners, scores: { ana: 59, beto: 59 } });
  });

  it('R31: gana quien tiene más puntos aunque tenga menos filas', () => {
    const end = close([{ wall: 'F1C1 F1C2 F1C3 F1C4 F1C5' }, { score: 3 }]);
    expect(vitralGame.result(end)!.winners).toEqual(['beto']);
  });

  it('R32: null hasta el final, aunque haya una fila ya montada a media ronda', () => {
    expect(vitralGame.result(vitralGame.setup(['a', 'b'], 1))).toBeNull();
    const mid = play(makeState({ trays: ['A1', 'A1'] }), 0, 'A', 0);
    expect(vitralGame.result(mid)).toBeNull();
  });
});

describe('jugadas no válidas (R35)', () => {
  const state = makeState({ trays: ['A2 E2', '', 'M4'], center: 'Q1', boards: [{ rows: ['E1'] }] });
  it.each<[string, unknown]>([
    ['fila no permitida', move(0, 'A', 0)],
    ['fuente vacía', move(1, 'A', null)],
    ['color ausente', move(0, 'M', null)],
    ['color ausente en el mesón', move('center', 'A', null)],
    ['bandeja inexistente', move(5, 'A', null)],
    ['bandeja negativa', move(-1, 'A', null)],
    ['bandeja como texto', { type: 'take', source: '0', color: 'amber', row: null }],
    ['fila 5', move(0, 'A', 5)],
    ['fila -1', move(0, 'A', -1)],
    ['fila decimal', move(0, 'A', 1.5)],
    ['fila como texto', { type: 'take', source: 0, color: 'amber', row: '1' }],
    ['sin fila', { type: 'take', source: 0, color: 'amber' }],
    ['tipo ajeno', { type: 'pass' }],
    ['color inventado', { type: 'take', source: 0, color: 'ruby', row: null }],
    ['campos de más', { ...move(0, 'A', 1), extra: 1 }],
  ])('rechaza %s', (label, bad) => {
    expectRejected(state, 'ana', bad, label);
  });

  it('rechaza fuera de turno, jugadores ajenos y partida terminada', () => {
    expectRejected(state, 'beto', move(0, 'A', 1), 'fuera de turno');
    expectRejected(state, 'zoe', move(0, 'A', 1), 'ajeno');
    expect(vitralGame.legalMoves(state, 'zoe')).toEqual([]);
    const end = close([{}, {}], { round: 10 });
    for (const p of end.players) {
      expect(vitralGame.legalMoves(end, p)).toEqual([]);
      expectRejected(end, p, move(0, 'A', null), 'después del final');
    }
    expect(vitralGame.activePlayers(end)).toEqual([]);
  });

  it('acepta las claves de la jugada en otro orden', () => {
    const next = vitralGame.applyMove(state, 'ana', { row: 1, color: 'amber', source: 0, type: 'take' });
    expect(next.boards.ana!.rows[1]).toEqual({ color: 'amber', count: 2 });
  });
});

describe('información, vista y registro', () => {
  it('R36, R37, R38: la vista es el estado sin rng, igual para todos', () => {
    expect(vitralGame.hasHiddenInfo).toBe(false);
    const state = vitralGame.setup(NAMES.slice(0, 3), 4);
    const { rng, ...open } = state;
    expect(rng).toEqual(expect.any(Number));
    for (const p of state.players) expect(vitralGame.viewFor(state, p)).toEqual(open);
    expect(vitralGame.legalMoves({ ...state, rng: rng + 12345 }, 'ana')).toEqual(vitralGame.legalMoves(state, 'ana'));
  });

  it('R39: cada entrada de took trae todos sus datos', () => {
    const state = makeState({ trays: ['A2 E1 M1'], boards: [{ rows: ['', 'A1'] }] });
    const next = play(state, 0, 'A', 1);
    expect(next.log).toStrictEqual([
      {
        type: 'took', player: 'ana', source: 0, color: 'amber', count: 2, row: 1,
        placed: 1, broken: 1, discarded: 0, key: false, leftovers: glass('E1 M1'),
      },
    ]);
  });

  it('R39: orden completo al cerrar la partida', () => {
    const end = close([{ rows: ['A1'] }, { rows: ['A1'] }], { round: 10 });
    expect(end.log.map((e) => e.type)).toEqual([
      'took', 'tiled', 'roundScored', 'tiled', 'roundScored', 'bonus', 'bonus', 'gameEnded',
    ]);
    expect(events(end.log, 'roundScored')[0]).toStrictEqual({
      type: 'roundScored', player: 'ana', round: 10, gained: 1, penalty: 0, score: 1,
    });
  });

  it('R39: roundStarted trae ronda, quién abre, bandejas y si volvió el horno', () => {
    const next = close([{}, {}]);
    expect(next.log.at(-1)).toStrictEqual({
      type: 'roundStarted', round: 2, starter: 'ana', trays: next.trays, refilled: false,
    });
  });
});

describe('partida guardada dañada', () => {
  const seats: Seat[] = [
    { id: 'p1', name: 'Ana', kind: 'human' },
    { id: 'p2', name: 'Beto', kind: 'human' },
  ];
  function saved() {
    const data = new Map<string, string>();
    const storage = {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
      removeItem: (key: string) => void data.delete(key),
    };
    const match = createMatch(entry, seats, 3);
    expect(saveMatch(match, storage)).toBe(true);
    return { data, storage, match };
  }

  it('sin daño, se carga igual', () => {
    const { storage, match } = saved();
    expect(loadMatch(entry, storage)).toEqual(match);
  });

  /* eslint-disable @typescript-eslint/no-explicit-any */
  it.each<[string, (s: any) => void]>([
    ['un color suma 21', (s) => s.bag.amber++],
    ['un color suma 19', (s) => s.bag.pearl--],
    ['cantidad negativa compensada', (s) => { s.kiln.amber = -1; s.bag.amber++; }],
    ['cantidad decimal compensada', (s) => { s.kiln.amber = 0.5; s.bag.amber -= 0.5; }],
    ['cantidad como texto', (s) => (s.kiln.amber = '0')],
    ['color que falta', (s) => delete s.center.amber],
    ['color inventado', (s) => (s.center.ruby = 1)],
    ['falta una bandeja', (s) => { s.kiln.amber += s.trays[4].amber; s.kiln.emerald += s.trays[4].emerald; s.kiln.amethyst += s.trays[4].amethyst; s.kiln.quartz += s.trays[4].quartz; s.kiln.pearl += s.trays[4].pearl; s.trays.pop(); }],
    ['sobra una bandeja', (s) => s.trays.push({ amber: 0, emerald: 0, amethyst: 0, quartz: 0, pearl: 0 })],
    ['bandeja de 5', (s) => { const c = ORDER.find((k) => s.bag[k] > 0)!; s.bag[c]--; s.trays[0][c]++; }],
    ['4 filas de banco', (s) => s.boards.p1.rows.pop()],
    ['fila con color inventado', (s) => (s.boards.p1.rows[0] = { color: 'ruby', count: 1 })],
    ['fila que excede su capacidad', (s) => { s.boards.p1.rows[0] = { color: 'amber', count: 2 }; s.bag.amber -= 2; }],
    ['fila de 0 vidrios', (s) => (s.boards.p1.rows[0] = { color: 'amber', count: 0 })],
    ['ventanal de 4 filas', (s) => s.boards.p1.wall.pop()],
    ['fila de ventanal corta', (s) => s.boards.p1.wall[0].pop()],
    ['casilla que no es booleana', (s) => (s.boards.p1.wall[0][0] = 'no')],
    ['cajón de 8', (s) => { s.boards.p1.broken = Array(8).fill('key'); }],
    ['cajón con color inventado', (s) => (s.boards.p1.broken = ['ruby'])],
    ['falta un taller', (s) => delete s.boards.p2],
    ['sin registro', (s) => delete s.log],
    ['puntaje que no es número', (s) => (s.boards.p1.score = 'mucho')],
    ['sin turno con vidrios por tomar', (s) => (s.current = null)],
    ['turno sin ningún vidrio por tomar', (s) => { for (const t of [...s.trays, s.center]) for (const c of ORDER) { s.bag[c] += t[c]; t[c] = 0; } }],
    ['turno de un desconocido', (s) => (s.current = 'zoe')],
  ])('%s: loadMatch devuelve null', (_name, damage) => {
    const { data, storage } = saved();
    const [key, text] = [...data][0]!;
    const json = JSON.parse(text);
    damage(json.match.state);
    storage.setItem(key, JSON.stringify(json));
    expect(loadMatch(entry, storage)).toBeNull();
  });
});
