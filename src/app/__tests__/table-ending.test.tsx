// La pausa antes del resultado cuando el tablero está a la vista, y prefers-reduced-motion.
import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  actOnce,
  appOf,
  board,
  CARDS_KEY,
  cardsModule,
  click,
  finished,
  fixSeeds,
  gameOver,
  heading,
  moveButtons,
  person,
  RACE_KEY,
  raceModule,
  robot,
  startGame,
  tick,
  turnText,
  type SeatSetup,
} from './toyUi';

const SEED = 31;
let reduced = false;

beforeEach(() => {
  vi.useFakeTimers();
  fixSeeds(SEED);
  reduced = false;
  vi.stubGlobal('matchMedia', () => ({ matches: reduced }));
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const walk = (buttons: HTMLElement[]) =>
  buttons.find((b) => b.textContent === 'walk') ?? buttons[0]!;

/** Juega hasta la jugada que termina la partida, sin avanzar la pausa posterior. */
function toLastMove() {
  for (let i = 0; !gameOver(); i++) {
    expect(i, 'la partida no termina').toBeLessThan(200);
    actOnce(walk);
  }
}

const result = () => heading(/^(Ganó|Empate)/);

type Case = [string, typeof raceModule | typeof cardsModule, string, SeatSetup[], 'human' | 'bot'];

const visibleBoard: Case[] = [
  ['dos personas, termina una persona', raceModule, RACE_KEY, [person('Ana'), person('Beto')], 'human'],
  ['termina un bot', raceModule, RACE_KEY, [person('Ana'), robot('Robo')], 'bot'],
  ['con información oculta y una sola persona', cardsModule, CARDS_KEY, [person('Ana'), robot('Robo')], 'human'],
];

describe.each([
  [false, 1100],
  [true, 500],
])('resultado con el tablero a la vista (movimiento reducido: %s, %i ms)', (less, ms) => {
  it.each(visibleBoard)(`%s (semilla ${SEED})`, (_label, make, key, seats, last) => {
    reduced = less;
    const { module, probe } = make();
    render(appOf([module]));
    startGame(seats);
    toLastMove();
    const applied = probe.applied.length;
    const mover = seats[Number(probe.applied.at(-1)!.player.slice(1)) - 1]!;
    expect(mover.kind).toBe(last);
    // El guardado se borra al momento, no al acabar la pausa.
    expect(localStorage.getItem(key)).toBeNull();
    const focus = vi.spyOn(HTMLElement.prototype, 'focus');

    const waiting = () => {
      expect(result()).toBeNull();
      expect(finished()).toBe(false);
      expect(screen.queryByRole('list', { name: 'Puntajes' })).toBeNull();
      expect(turnText()).toBe(`Turno de ${mover.name}${mover.kind === 'bot' ? ' (bot)' : ''}`);
      expect(board()).not.toBeNull();
      expect(moveButtons()).toHaveLength(0);
      const props = probe.props.at(-1)!;
      expect(props.legalMoves).toEqual([]);
      act(() => (props.onMove as (move: object) => void)({ type: 'walk' }));
      expect(probe.applied).toHaveLength(applied);
      expect(heading('Algo salió mal')).toBeNull();
      // Solo se admite recuperar el foco perdido; el salto al resultado espera.
      for (const call of focus.mock.calls) expect(call).toEqual([{ preventScroll: true }]);
    };
    waiting();
    tick(ms - 1);
    waiting();
    focus.mockClear();
    tick(1);
    expect(result()).not.toBeNull();
    expect(finished()).toBe(true);
    expect(turnText()).toBe('Partida terminada');
    expect(document.activeElement).toBe(screen.getByRole('status'));
    expect(focus.mock.calls).toEqual([[]]);
    expect(probe.applied).toHaveLength(applied);
  });
});

describe('salir durante la pausa', () => {
  it.each(['desmontar', 'volver al catálogo'])('%s no da errores ni deja continuar', (how) => {
    const errors = vi.spyOn(console, 'error');
    const { module, probe } = raceModule();
    const view = render(appOf([module], true));
    startGame([person('Ana'), person('Beto')]);
    toLastMove();
    const applied = probe.applied.length;
    tick(300);
    if (how === 'desmontar') view.unmount();
    else click('Volver al catálogo');
    tick(5000);
    expect(errors).not.toHaveBeenCalled();
    expect(probe.applied).toHaveLength(applied);
    expect(localStorage.getItem(RACE_KEY)).toBeNull();
    if (how === 'desmontar') render(appOf([module]));
    expect(heading('Juegos de mesa')).not.toBeNull();
    expect(screen.queryByRole('button', { name: 'Continuar partida' })).toBeNull();
    expect(result()).toBeNull();
  });
});

describe('con información oculta y varias personas es inmediato', () => {
  it.each<[string, () => ReturnType<typeof raceModule>, SeatSetup[]]>([
    ['cartas, dos personas', () => cardsModule(), [person('Ana'), person('Beto')]],
    [
      'termina un bot',
      () => raceModule(undefined, undefined, true),
      [person('Ana'), person('Beto'), robot('Robo')],
    ],
  ])('%s', (_label, make, seats) => {
    const { module } = make();
    render(appOf([module]));
    startGame(seats);
    toLastMove();
    // Sin avanzar el reloj.
    expect(result()).not.toBeNull();
    expect(finished()).toBe(true);
    expect(turnText()).toBe('Partida terminada');
    expect(board()).toBeNull();
  });
});

describe('cambiar prefers-reduced-motion a mitad de partida', () => {
  it('cada turno de bot usa la preferencia vigente al programarse', () => {
    const { module, probe } = raceModule();
    render(appOf([module]));
    startGame([robot('Robo'), person('Ana')]);
    const botTakes = (ms: number) => {
      const applied = probe.applied.length;
      tick(ms - 1);
      expect(probe.applied, `antes de ${ms} ms`).toHaveLength(applied);
      tick(1);
      expect(probe.applied, `a los ${ms} ms`).toHaveLength(applied + 1);
    };
    botTakes(1100);
    for (const [less, ms] of [[true, 500], [false, 1100], [true, 500]] as const) {
      reduced = less;
      actOnce(walk); // La persona juega y se programa el turno del bot.
      botTakes(ms);
    }
  });

  it('la pausa del resultado también', () => {
    const { module } = raceModule();
    render(appOf([module]));
    startGame([person('Ana'), person('Beto')]);
    for (let turn = 0; turn < 11; turn++) actOnce(walk);
    expect(gameOver()).toBe(false);
    reduced = true;
    actOnce(walk);
    expect(gameOver()).toBe(true);
    tick(499);
    expect(result()).toBeNull();
    tick(1);
    expect(result()).not.toBeNull();
  });
});
