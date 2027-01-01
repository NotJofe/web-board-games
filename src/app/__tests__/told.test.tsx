// `isToldByTable`: lo que la mesa cuenta en "Última jugada" y "Desde el último turno".
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CardLog } from '../../engine/__tests__/toyCards';
import type { RaceLog } from '../../engine/__tests__/toyRace';
import type { AnyGameModule } from '../../games/registry';
import {
  appOf,
  cardsModule,
  fixSeeds,
  moveButtons,
  person,
  raceModule,
  robot,
  startGame,
  step,
  summaryItems,
  tick,
} from './toyUi';

beforeEach(() => {
  vi.useFakeTimers();
  fixSeeds(31);
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const lastLine = () =>
  document.querySelector('header p[aria-live="polite"]:not([role="status"])')!.textContent!;
const walk = () => fireEvent.click(moveButtons().find((b) => b.textContent === 'walk')!);

/** Ana y dos bots (p2 = Uno, p3 = Dos). */
function race(isToldByTable?: AnyGameModule['isToldByTable']) {
  const { module } = raceModule();
  render(appOf([{ ...module, ...(isToldByTable && { isToldByTable }) }]));
  startGame([person('Ana'), robot('Uno'), robot('Dos')]);
  walk();
}
const about = (name: string) => summaryItems().filter((item) => item!.startsWith(name));

describe('sin isToldByTable', () => {
  it('la mesa cuenta todas las entradas', () => {
    race();
    tick();
    expect(lastLine()).toContain('Uno avanzó');
    tick();
    expect(lastLine()).toContain('Dos avanzó');
    expect(summaryItems()).toHaveLength(3);
  });
});

describe('con isToldByTable', () => {
  it('las filtradas no salen en ninguno de los dos textos y las demás sí', () => {
    race((event) => (event as RaceLog).player !== 'p2');
    tick();
    expect(lastLine()).toBe('');
    tick();
    expect(lastLine()).toContain('Dos avanzó');
    expect(summaryItems()).toHaveLength(2);
    expect(about('Uno')).toHaveLength(0);
    expect(about('Dos')).toHaveLength(1);
    expect(about('Ana')).toHaveLength(1);
  });

  it('si se filtran todas, no hay última jugada ni entradas nuevas', () => {
    race(() => false);
    tick();
    tick();
    expect(lastLine()).toBe('');
    expect(summaryItems()).toHaveLength(0);
    expect(document.body.textContent).not.toContain('avanzó');
  });

  it.each([
    ['sin el método', undefined, true],
    ['filtrando todo', () => false, false],
  ] as const)('espera de un bot con información oculta, %s', (_name, isToldByTable, told) => {
    const { module } = cardsModule();
    render(appOf([{ ...module, ...(isToldByTable && { isToldByTable }) }]));
    startGame([person('Ana'), robot('Robo'), person('Beto')]);
    // La espera: sin tablero a la vista mientras juega el bot, tras la jugada de una persona.
    const waiting: string[] = [];
    for (let i = 0; i < 12; i++) {
      step();
      if (!document.querySelector('section[aria-label="Tablero"]')) waiting.push(lastLine());
    }
    expect(waiting.length).toBeGreaterThan(0);
    expect(waiting.some((line) => line !== '')).toBe(told);
  });

  it('el filtro recibe las entradas de la vista', () => {
    const types = new Set<string>();
    const { module } = cardsModule();
    render(
      appOf([{ ...module, isToldByTable: (event) => (types.add((event as CardLog).type), true) }]),
    );
    startGame([person('Ana'), robot('Robo')]);
    for (let i = 0; i < 3; i++) step();
    expect(types.size).toBeGreaterThan(0);
  });
});
