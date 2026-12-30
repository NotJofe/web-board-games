// El tablero que se sortea en cada partida (R7, R8). El tablero original y la base del sorteo
// se copian de la especificación a mano.
import { describe, expect, it } from 'vitest';
import { createMatch, getView, loadMatch, playBotMove, saveMatch, type Seat } from '../../../engine';
import { LADDERS, SETUP_LADDERS, SETUP_SNAKES, SNAKES, laddersGame, type Jump, type LaddersState } from '..';
import { entry } from './entry';

const pairs = (list: [number, number][]) => list.map(([from, to]) => ({ from, to }));
const UP = pairs([
  [4, 25], [9, 31], [18, 39], [28, 55], [36, 52], [42, 63], [51, 72], [66, 87], [74, 92],
]);
const DOWN = pairs([
  [23, 5], [34, 12], [47, 26], [57, 38], [64, 45], [69, 48], [83, 61], [90, 70], [97, 76],
]);
/** Base del sorteo (R7). */
const SETUP_UP = pairs([
  [4, 24], [9, 33], [18, 39], [29, 51], [36, 54], [41, 63], [52, 72], [66, 87], [73, 92],
]);
const SETUP_DOWN = pairs([
  [25, 5], [31, 11], [47, 26], [58, 38], [64, 45], [68, 48], [83, 61], [90, 70], [97, 76],
]);
const SEEDS = 1000;
const row = (n: number) => Math.floor((n - 1) / 10);
const boards = Array.from({ length: SEEDS }, (_, seed) => laddersGame.setup(['a', 'b'], seed));

/** R8.6, calculado aparte: desde toda casilla alcanzable se llega a la 100. */
function deadEnds(ladders: Jump[], snakes: Jump[]): number[] {
  const jumps = new Map([...ladders, ...snakes].map((j) => [j.from, j.to]));
  const next = (from: number) =>
    [1, 2, 3, 4, 5, 6].map((die) => {
      const landed = from + die > 100 ? 200 - from - die : from + die;
      return jumps.get(landed) ?? landed;
    });
  const reachable = new Set([0]);
  for (const square of reachable) if (square !== 100) next(square).forEach((s) => reachable.add(s));
  const winning = new Set([100]);
  for (let grew = true; grew; ) {
    grew = false;
    for (const square of reachable) {
      if (!winning.has(square) && next(square).some((s) => winning.has(s))) {
        winning.add(square);
        grew = true;
      }
    }
  }
  return [...reachable].filter((s) => !winning.has(s));
}

describe(`tableros sorteados, semillas 0 a ${SEEDS - 1}`, () => {
  it('R8.1 a R8.6: todas las condiciones', () => {
    boards.forEach(({ ladders, snakes }, seed) => {
      const context = `semilla ${seed}`;
      expect([ladders!.length, snakes!.length], context).toEqual([9, 9]);
      for (const j of ladders!) expect(j.to, context).toBeGreaterThan(j.from);
      for (const j of snakes!) expect(j.to, context).toBeLessThan(j.from);
      const ends = [...ladders!, ...snakes!].flatMap((j) => [j.from, j.to]);
      expect(new Set(ends).size, context).toBe(36);
      expect(ends.filter((n) => !Number.isInteger(n) || n <= 1 || n >= 100), context).toEqual([]);
      for (const j of [...ladders!, ...snakes!]) expect(row(j.to), context).not.toBe(row(j.from));
      const heads = new Set(snakes!.map((j) => j.from));
      expect([...heads].filter((h) => heads.has(h + 1)), context).toEqual([]);
      expect(heads.has(99), context).toBe(false);
      expect(deadEnds(ladders!, snakes!), context).toEqual([]);
    });
  });

  it('R7: cada extremo a ±2 de la base del sorteo, en su fila y en el orden de la tabla', () => {
    boards.forEach((state, seed) => {
      for (const [got, base] of [[state.ladders!, SETUP_UP], [state.snakes!, SETUP_DOWN]] as const) {
        got.forEach((jump, i) => {
          for (const end of ['from', 'to'] as const) {
            const context = `semilla ${seed}: ${base[i]![end]} quedó en ${jump[end]}`;
            expect(Math.abs(jump[end] - base[i]![end]), context).toBeLessThanOrEqual(2);
            expect(row(jump[end]), context).toBe(row(base[i]![end]));
          }
        });
      }
    });
  });

  it('variedad: casi todos distintos y cada extremo cae en 3 casillas o más', () => {
    const keys = boards.map((s) => JSON.stringify([s.ladders, s.snakes]));
    expect(new Set(keys).size).toBeGreaterThan(SEEDS * 0.95);
    for (const list of ['ladders', 'snakes'] as const) {
      for (let i = 0; i < 9; i++) {
        for (const end of ['from', 'to'] as const) {
          expect(new Set(boards.map((s) => s[list]![i]![end])).size, `${list} ${i} ${end}`).toBeGreaterThan(2);
        }
      }
    }
  });

  it('R25: la misma semilla da el mismo tablero y sobrevive a JSON', () => {
    for (let seed = 0; seed < SEEDS; seed += 37) {
      const state = laddersGame.setup(['a', 'b', 'c'], seed);
      expect(state, `semilla ${seed}`).toEqual(laddersGame.setup(['a', 'b', 'c'], seed));
      expect([state.ladders, state.snakes]).toEqual([boards[seed]!.ladders, boards[seed]!.snakes]);
      expect(JSON.parse(JSON.stringify(state))).toEqual(state);
    }
  });

  // Medida de P4 de la especificación, calculada aparte: casillas cuadradas y 1,3 veces anchas.
  it.each([1, 1.3])('R7 (ancho %s): ningún extremo tapado ni parejas pegadas', (wide) => {
    const center = (n: number) => {
      const step = (n - 1) % 10;
      return { x: (row(n) % 2 === 0 ? step : 9 - step) * wide, y: row(n) };
    };
    type P = { x: number; y: number };
    const distance = (p: P, a: P, b: P) => {
      const [dx, dy] = [b.x - a.x, b.y - a.y];
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)));
      return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
    };
    const covered: string[] = [];
    const glued: string[] = [];
    boards.forEach(({ ladders, snakes }, seed) => {
      const all = [...ladders!, ...snakes!].map((j) => ({ ...j, a: center(j.from), b: center(j.to) }));
      for (const one of all) {
        for (const two of all) {
          if (one === two) continue;
          const [d1, d2] = [distance(one.a, two.a, two.b), distance(one.b, two.a, two.b)];
          const name = `semilla ${seed}: ${one.from}-${one.to} sobre ${two.from}-${two.to}`;
          if (Math.min(d1, d2) < 0.55) covered.push(name);
          // Longitud de `one` que pasa a menos de 0,6 de `two` (100 muestras).
          const length = Math.hypot(one.b.x - one.a.x, one.b.y - one.a.y);
          let near = 0;
          for (let i = 0; i < 100; i++) {
            const t = (i + 0.5) / 100;
            const point = { x: one.a.x + (one.b.x - one.a.x) * t, y: one.a.y + (one.b.y - one.a.y) * t };
            if (distance(point, two.a, two.b) < 0.6) near += length / 100;
          }
          if (near > 1) glued.push(`${name}: ${near.toFixed(2)}`);
        }
      }
    });
    expect(covered.slice(0, 5), `${covered.length} extremos tapados`).toEqual([]);
    expect(glued.slice(0, 5), `${glued.length} tramos pegados`).toEqual([]);
  }, 120_000);

  it('las constantes exportadas siguen siendo el base tras sortear', () => {
    expect(LADDERS).toEqual(UP);
    expect(SNAKES).toEqual(DOWN);
    expect([SETUP_LADDERS, SETUP_SNAKES]).toEqual([SETUP_UP, SETUP_DOWN]);
    expect(deadEnds(SETUP_UP, SETUP_DOWN)).toEqual([]);
  });
});

describe('la vista (R24, R25)', () => {
  it('lleva el tablero en copias', () => {
    const state = laddersGame.setup(['a', 'b'], 3);
    const before = JSON.stringify(state);
    const view = laddersGame.viewFor(state, 'a');
    expect([view.ladders, view.snakes]).toEqual([state.ladders, state.snakes]);
    view.ladders[0]!.to = 99;
    view.snakes[0]!.from = 2;
    view.ladders.pop();
    view.snakes.push({ from: 3, to: 2 });
    expect(JSON.stringify(state)).toBe(before);
  });
});

describe('partida guardada antes de que el tablero variara', () => {
  const seats: Seat[] = [
    { id: 'a', name: 'Ana', kind: 'bot', level: 'normal' },
    { id: 'b', name: 'Beto', kind: 'bot', level: 'normal' },
  ];

  it('carga por storage y sigue hasta el final con el tablero base', () => {
    for (let seed = 0; seed < 30; seed++) {
      const fresh = createMatch(entry, seats, seed);
      const old = { ...(fresh.state as LaddersState) };
      delete old.ladders;
      delete old.snakes;
      expect(saveMatch({ ...fresh, state: old })).toBe(true);
      let match = loadMatch(entry)!;
      expect(match, `semilla ${seed}`).not.toBeNull();
      const view = () => getView(entry, match, 'a') as ReturnType<typeof laddersGame.viewFor>;
      expect([view().ladders, view().snakes], `semilla ${seed}`).toEqual([UP, DOWN]);
      const jumps = new Map([...UP, ...DOWN].map((j) => [j.from, j.to]));
      for (let turn = 0; !laddersGame.result(match.state as LaddersState); turn++) {
        expect(turn).toBeLessThan(1000);
        match = playBotMove(entry, match);
        const state = match.state as LaddersState;
        expect('ladders' in state || 'snakes' in state, `semilla ${seed}`).toBe(false);
        for (const event of state.log) {
          if (event.type === 'climbed' || event.type === 'slid') {
            expect(jumps.get(event.from), `semilla ${seed}`).toBe(event.to);
          }
        }
        expect(Object.values(state.positions).filter((s) => jumps.has(s))).toEqual([]);
      }
    }
  });
});

describe('partida guardada con un tablero dañado', () => {
  const seats: Seat[] = [
    { id: 'a', name: 'Ana', kind: 'human' },
    { id: 'b', name: 'Beto', kind: 'human' },
  ];
  const KEY = 'web-juegos:match:escaleras';
  const fresh = () => createMatch(entry, seats, 5);
  const good = () => structuredClone(fresh().state) as Required<LaddersState>;
  /** Cambia el primer salto de una lista. */
  const first = (list: 'ladders' | 'snakes', jump: unknown) => {
    const state = good();
    (state[list] as unknown[])[0] = jump;
    return state as unknown;
  };

  const broken: [string, () => unknown][] = [];
  for (const list of ['ladders', 'snakes'] as const) {
    const other = list === 'ladders' ? 'snakes' : 'ladders';
    broken.push(
      [`solo ${list}`, () => ({ ...good(), [other]: undefined })],
      [`${list}: [null]`, () => ({ ...good(), [list]: [null] })],
      [`${list}: un null entre los saltos`, () => first(list, null)],
      [`${list}: {from: 4} sin to`, () => first(list, { from: 4 })],
      [`${list}: sin from`, () => first(list, { to: 40 })],
      [`${list}: no es una lista`, () => ({ ...good(), [list]: 'x' })],
    );
    for (const value of [-3, 0, 1, 100, 101, '40']) {
      broken.push(
        [`${list}: from ${JSON.stringify(value)}`, () => first(list, { from: value, to: 40 })],
        [`${list}: to ${JSON.stringify(value)}`, () => first(list, { from: 40, to: value })],
      );
    }
  }

  it.each(broken)('%s: loadMatch devuelve null y la borra', (_name, state) => {
    expect(saveMatch({ ...fresh(), state: state() as object })).toBe(true);
    expect(loadMatch(entry)).toBeNull();
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it('el tablero sano carga tal cual', () => {
    expect(saveMatch(fresh())).toBe(true);
    expect(loadMatch(entry)!.state).toEqual(fresh().state);
  });
});
