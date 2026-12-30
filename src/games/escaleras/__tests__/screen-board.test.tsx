// El dibujo usa el tablero de la vista y se ensancha en pantallas anchas.
import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Seat } from '../../../engine';
import { LADDERS, SNAKES, laddersGame, type LaddersView } from '..';
import { WIDE_CELL } from '../ui/geometry';
import { LaddersBoard } from '../ui/LaddersBoard';

const SEED = 77;
const PLAYERS = ['a', 'b', 'c', 'd', 'e', 'f'];
const seats: Seat[] = PLAYERS.map((id) => ({ id, name: id.toUpperCase(), kind: 'human' }));
const viewOf = (seed = SEED, players = PLAYERS) =>
  laddersGame.viewFor(laddersGame.setup(players, seed), players[0]!);
const node = (view: LaddersView) => (
  <LaddersBoard view={view} viewer="a" seats={seats} legalMoves={[]} onMove={() => {}} />
);
afterEach(() => vi.unstubAllGlobals());

/** `matchMedia` que se puede cambiar de tamaño. */
function media(initial: boolean) {
  let wide = initial;
  const listeners = new Set<() => void>();
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() {
      return query.includes('min-width') && wide;
    },
    addEventListener: (_: string, fn: () => void) => listeners.add(fn),
    removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
  }));
  return {
    resize: (value: boolean) =>
      act(() => {
        wide = value;
        listeners.forEach((fn) => fn());
      }),
    listeners,
  };
}

const svg = () => document.querySelector('svg[role="img"][aria-label="Tablero de 100 casillas"]')!;
const cells = () => [...svg().querySelectorAll('rect[class*="cell"]')];

function cornerOf(square: number, width: number) {
  const r = Math.floor((square - 1) / 10);
  const step = (square - 1) % 10;
  return { x: (r % 2 === 0 ? step : 9 - step) * width, y: (9 - r) * 100 };
}

/** Las marcas de inicio de cada salto y la descripción dicen el tablero de la vista. */
function expectBoard(view: LaddersView, width: number) {
  const marks = [...svg().querySelectorAll('path[class*="jumpMark"]')].map((path) => {
    const [, x, y] = /translate\(([\d.-]+) ([\d.-]+)\)/.exec(path.getAttribute('transform')!)!;
    return `${x},${y},${path.getAttribute('d')!.startsWith('M0 16') ? 'sube' : 'baja'}`;
  });
  const want = [...view.ladders, ...view.snakes].map((j) => {
    const c = cornerOf(j.from, width);
    return `${c.x + width - 26},${c.y + 8},${j.to > j.from ? 'sube' : 'baja'}`;
  });
  expect(marks.sort()).toEqual(want.sort());

  const description = document.getElementById(svg().getAttribute('aria-describedby')!)!.textContent!;
  for (const [title, list] of [['Escaleras', view.ladders], ['Serpientes', view.snakes]] as const) {
    const sentence = new RegExp(`${title}: (.*?)\\.`).exec(description)![1]!;
    expect(
      [...sentence.matchAll(/de la (\d+) a la (\d+)/g)].map((m) => ({ from: +m[1]!, to: +m[2]! })),
    ).toEqual(list);
  }
  // La punta de cada cola (R7: baja hasta ahí).
  const tails = [...svg().querySelectorAll('circle[class*="snakeBody"]')].map(
    (c) => `${c.getAttribute('cx')},${c.getAttribute('cy')}`,
  );
  expect(tails.sort()).toEqual(
    view.snakes
      .map((j) => `${cornerOf(j.to, width).x + width / 2},${cornerOf(j.to, width).y + 62}`)
      .sort(),
  );
}

function expectCells(width: number) {
  expect(svg().getAttribute('viewBox')).toBe(`0 0 ${10 * width} 1090`);
  expect(cells()).toHaveLength(100);
  cells().forEach((cell, i) => {
    expect(cell.getAttribute('width')).toBe(String(width));
    expect(cell.getAttribute('height')).toBe('100');
    expect(+cell.getAttribute('x')!).toBe(cornerOf(i + 1, width).x);
    expect(+cell.getAttribute('y')!).toBe(cornerOf(i + 1, width).y);
  });
}

describe('tablero de la vista y ancho de casilla', () => {
  it('sin matchMedia, casillas cuadradas', () => {
    vi.stubGlobal('matchMedia', undefined);
    const view = viewOf();
    expect([view.ladders, view.snakes]).not.toEqual([LADDERS, SNAKES]);
    render(node(view));
    expectCells(100);
    expectBoard(view, 100);
  });

  it('en pantalla ancha, casillas más anchas que altas; al cambiar de tamaño se redibuja', () => {
    expect(WIDE_CELL).toBeGreaterThan(100);
    const screenSize = media(true);
    const view = viewOf();
    const rendered = render(node(view));
    expectCells(WIDE_CELL);
    expectBoard(view, WIDE_CELL);
    screenSize.resize(false);
    expectCells(100);
    expectBoard(view, 100);
    screenSize.resize(true);
    expectCells(WIDE_CELL);
    rendered.unmount();
    expect(screenSize.listeners.size).toBe(0);
  });

  it('otra partida con otro tablero se vuelve a dibujar; la base, con las constantes', () => {
    const rendered = render(node(viewOf(1)));
    for (const seed of [2, 3, 4]) {
      rendered.rerender(node(viewOf(seed)));
      expectBoard(viewOf(seed), 100);
    }
    const state = laddersGame.setup(PLAYERS, SEED);
    delete state.ladders;
    delete state.snakes;
    const old = laddersGame.viewFor(state, 'a');
    rendered.rerender(node(old));
    expectBoard(old, 100);
    expect(screen.getByRole('img', { name: 'Tablero de 100 casillas' })).toBeTruthy();
  });

  it.each([false, true])('ancha %s: las fichas que comparten casilla quedan dentro', (wide) => {
    media(wide);
    const width = wide ? WIDE_CELL : 100;
    const rendered = render(node(viewOf()));
    for (const square of [1, 10, 11, 16, 55, 91, 100]) {
      for (let count = 1; count <= 6; count++) {
        const players = PLAYERS.slice(0, Math.max(2, count));
        const view = viewOf(SEED, players);
        players.slice(0, count).forEach((id) => (view.positions[id] = square));
        rendered.rerender(node(view));
        const spots = [...svg().querySelectorAll<SVGElement>(`[data-square="${square}"]`)].map((token) => {
          const [, x, y] = /translate\(([\d.]+)px, ([\d.]+)px\)/.exec(token.style.transform)!;
          return { x: Number(x), y: Number(y) };
        });
        const c = cornerOf(square, width);
        const context = `casilla ${square}, ${count} fichas, ancho ${width}`;
        expect(spots, context).toHaveLength(count);
        expect(new Set(spots.map((s) => `${s.x},${s.y}`)).size, context).toBe(count);
        for (const { x, y } of spots) {
          expect(x, context).toBeGreaterThan(c.x);
          expect(x, context).toBeLessThan(c.x + width);
          expect(y, context).toBeGreaterThan(c.y);
          expect(y, context).toBeLessThan(c.y + 100);
        }
      }
    }
  });
});
