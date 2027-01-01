// `botPauseMs`: la pausa antes de cada jugada de bot, por juego.
import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { games } from '../../games/registry';
import { botDelay } from '../botDelay';
import { appOf, fixSeeds, raceModule, robot, person, startGame, tick } from './toyUi';

let reduced = false;

beforeEach(() => {
  vi.useFakeTimers();
  fixSeeds(31);
  reduced = false;
  vi.stubGlobal('matchMedia', () => ({ matches: reduced }));
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('botDelay', () => {
  it('sin ajuste son 1100 ms; cada juego puede cambiarla', () => {
    expect([botDelay(), botDelay(800), botDelay(300)]).toEqual([1100, 800, 300]);
  });

  it('con movimiento reducido son como mucho 500 ms', () => {
    reduced = true;
    expect([botDelay(), botDelay(800), botDelay(300)]).toEqual([500, 500, 300]);
  });

  it('en el registro solo Ludo y Pasa la fuente la acortan', () => {
    expect(Object.fromEntries(games.map((g) => [g.entry.definition.id, g.botPauseMs]))).toEqual({
      escaleras: undefined,
      ludo: 800,
      fuente: 450,
      vitral: undefined,
    });
  });
});

describe('la mesa respeta botPauseMs', () => {
  it.each([
    [undefined, false, 1100],
    [800, false, 800],
    [800, true, 500],
    [300, true, 300],
  ])('botPauseMs %s, movimiento reducido %s: el bot juega a los %i ms', (pause, less, at) => {
    reduced = less;
    const { module, probe } = raceModule();
    render(appOf([{ ...module, botPauseMs: pause }]));
    startGame([robot('Robo'), person('Ana')]);
    tick(at - 1);
    expect(probe.applied).toHaveLength(0);
    tick(1);
    expect(probe.applied).toHaveLength(1);
  });
});
