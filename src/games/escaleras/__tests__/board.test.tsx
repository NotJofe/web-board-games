// El tablero de Escaleras dentro de la App real, con el registro real.
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextInt } from '../../../engine';
import { App } from '../../../app/App';
import {
  click,
  configure,
  finished,
  fixSeeds,
  heading,
  person,
  robot,
  turnText,
  type SeatSetup,
} from '../../../app/__tests__/toyUi';
import { LADDERS, laddersGame, type LaddersState } from '..';

const KEY = 'web-juegos:match:escaleras';
const SEED = 2024;

beforeEach(() => {
  vi.useFakeTimers();
  fixSeeds(SEED);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/**
 * Avanza el reloj de 10 en 10: cada paso de la animación programa el siguiente al dibujarse,
 * y eso solo ocurre al salir de `act`.
 */
const wait = (ms: number) => {
  for (let elapsed = 0; elapsed < ms; elapsed += 10) act(() => void vi.advanceTimersByTime(10));
};

/** El catálogo tiene varios juegos: se abre el de Escaleras. */
function startGame(seats: SeatSetup[]) {
  const card = within(screen.getByRole('article', { name: 'Escaleras y serpientes' }));
  fireEvent.click(card.getByRole('button', { name: 'Nueva partida' }));
  configure(seats);
  click('Empezar partida');
}

const svg = () => document.querySelector('svg[role="img"][aria-label="Tablero de 100 casillas"]')!;
const roll = () => screen.getByRole('button', { name: 'Lanzar' });
const rollButton = () =>
  [...document.querySelectorAll('button')].find((b) => b.textContent === 'Lanzar')!;
const canRoll = () => rollButton().getAttribute('aria-disabled') !== 'true';
const die = () => document.querySelector('[role="img"][aria-label^="Dado"]')!.getAttribute('aria-label');
const tokens = () => [...document.querySelectorAll<SVGGElement>('[data-player]')];
const drawn = () =>
  Object.fromEntries(tokens().map((t) => [t.dataset.player!, Number(t.dataset.square)]));
const description = () =>
  document.getElementById(svg().getAttribute('aria-describedby')!)!.textContent!;

/** Posiciones que dice la descripción accesible, por nombre de puesto. */
function described(seats: SeatSetup[]) {
  const text = /Posiciones:\s*(.*?)\./.exec(description())![1]!;
  return Object.fromEntries(
    text.split('; ').map((part) => {
      const match = /^(.*) en (?:la salida|la casilla (\d+))$/.exec(part)!;
      const index = seats.findIndex((seat) => seat.name === match[1]);
      return [`p${index + 1}`, Number(match[2] ?? 0)];
    }),
  );
}

const saved = () => {
  const text = localStorage.getItem(KEY);
  return text ? (JSON.parse(text) as { match: { state: LaddersState } }).match.state : null;
};
const rolls = () => saved()!.log.filter((event) => event.type === 'rolled').length;

/** Ya terminada la animación: fichas, descripción, dado y guardado coinciden. */
function checkSettled(seats: SeatSetup[], context: string) {
  expect(drawn(), context).toEqual(described(seats));
  const state = saved();
  if (!state) return;
  expect(drawn(), context).toEqual(state.positions);
  const last = [...state.log].reverse().find((event) => event.type === 'rolled');
  expect(die(), context).toBe(last?.type === 'rolled' ? `Dado: ${last.value}` : 'Dado sin lanzar');
}

/** Juega hasta el final. La animación dura menos que la pausa del bot (1100 ms). */
function playOut(seats: SeatSetup[], afterStep: () => void = () => {}) {
  let winningMoves = 0;
  for (let i = 0; !finished(); i++) {
    expect(i, `semilla ${SEED}: la partida no termina`).toBeLessThan(600);
    const isHuman = seats.some((seat) => seat.kind === 'human' && turnText() === `Turno de ${seat.name}`);
    expect(canRoll(), `semilla ${SEED}, paso ${i}, ${turnText()}`).toBe(isHuman);
    if (canRoll()) fireEvent.click(rollButton());
    wait(1090);
    checkSettled(seats, `semilla ${SEED}, paso ${i}`);
    if (!saved()) {
      // Jugada ganadora: la ficha ya llegó a la 100 y el resultado todavía espera.
      expect(Object.values(drawn())).toContain(100);
      expect(heading(/^Ganó /)).toBeNull();
      winningMoves++;
    }
    wait(10);
    afterStep();
  }
  expect(winningMoves, 'no se vio la pausa antes del resultado').toBe(1);
  wait(1100);
}

function expectWinner(seats: SeatSetup[]) {
  const squares = drawn();
  const winners = Object.keys(squares).filter((id) => squares[id] === 100);
  expect(winners).toHaveLength(1);
  const name = seats[Number(winners[0]!.slice(1)) - 1]!.name;
  expect(heading(`Ganó ${name}`)).not.toBeNull();
  expect(squares).toEqual(described(seats));
  expect(canRoll()).toBe(false);
  expect(localStorage.getItem(KEY)).toBeNull();
}

const open = (strict = false) =>
  render(
    strict ? (
      <StrictMode>
        <App />
      </StrictMode>
    ) : (
      <App />
    ),
  );

const two = [person('Ana'), person('Beto')];

describe('partidas completas', () => {
  it.each([false, true])(
    `contra tres bots hasta el final (StrictMode: %s, semilla ${SEED})`,
    (strict) => {
      const seats = [person('Ana'), robot('R1'), robot('R2'), robot('R3')];
      open(strict);
      startGame(seats);
      expect(die()).toBe('Dado sin lanzar');
      playOut(seats);
      expectWinner(seats);
    },
    60_000,
  );

  it(`entre tres personas hasta el final, sin aviso de relevo (R24, semilla ${SEED})`, () => {
    const seats = [person('Ana'), person('Beto'), person('Caro')];
    open();
    startGame(seats);
    playOut(seats, () => expect(heading(/^Pasa el dispositivo/)).toBeNull());
    expectWinner(seats);
  }, 60_000);

  it('recargar a mitad continúa la misma partida, sin repetir la animación', () => {
    open().unmount();
    const run = (reloadAt: number) => {
      vi.restoreAllMocks();
      localStorage.clear();
      fixSeeds(SEED);
      let view = open();
      startGame(two);
      let steps = 0;
      playOut(two, () => {
        if (++steps !== reloadAt || finished()) return;
        const before = drawn();
        const face = die();
        view.unmount();
        view = open();
        click('Continuar partida');
        // Sin avanzar el reloj, y tampoco al avanzarlo: nada del historial se anima.
        for (let t = 0; t <= 1000; t += 10) {
          expect(drawn(), `a los ${t} ms de continuar`).toEqual(before);
          wait(10);
        }
        expect(die()).toBe(face);
      });
      const result = { squares: drawn(), title: heading(/^Ganó /)!.textContent };
      view.unmount();
      return result;
    };
    const straight = run(-1);
    expect(run(9)).toEqual(straight);
  }, 60_000);
});

describe('turno extra (R15)', () => {
  const seedFor = (six: boolean) => {
    for (let seed = 1; seed < 1000; seed++) {
      const { rng } = laddersGame.setup(['p1', 'p2'], seed);
      if ((nextInt(rng, 1, 6).value === 6) === six) return seed;
    }
    throw new Error('no hay semilla');
  };

  it.each([true, false])('sacar un 6 (%s) decide si sigue la misma persona', (six) => {
    const seed = seedFor(six);
    vi.restoreAllMocks();
    fixSeeds(seed);
    open();
    startGame(two);
    fireEvent.click(roll());
    wait(1100);
    expect(turnText(), `semilla ${seed}`).toBe(`Turno de ${six ? 'Ana' : 'Beto'}`);
    expect(canRoll()).toBe(true);
    fireEvent.click(roll());
    expect(saved()!.log.filter((e) => e.type === 'rolled').map((e) => e.player)).toEqual([
      'p1',
      six ? 'p1' : 'p2',
    ]);
  });
});

describe('animación', () => {
  it('recorre casillas intermedias y termina en la posición de la vista', () => {
    open();
    startGame(two);
    fireEvent.click(roll());
    const final = saved()!.positions.p1!;
    const visited = new Set<number>();
    for (let t = 0; t < 1100; t += 10) {
      visited.add(drawn().p1!);
      wait(10);
    }
    expect(visited.size, `semilla ${SEED}`).toBeGreaterThan(1);
    expect(drawn().p1).toBe(final);
  });

  it(`si llega otra jugada antes de acabar, cada ficha termina bien (semilla ${SEED})`, () => {
    open();
    startGame(two);
    let interrupted = 0;
    for (let i = 0; !finished(); i++) {
      expect(i).toBeLessThan(600);
      const behind = saved() && JSON.stringify(drawn()) !== JSON.stringify(saved()!.positions);
      fireEvent.click(roll());
      const state = saved();
      if (state) {
        if (behind) interrupted++;
        // Quien no acaba de tirar ya está en su casilla real.
        const mover = [...state.log].reverse().find((e) => e.type === 'rolled')!.player;
        for (const [player, square] of Object.entries(state.positions)) {
          if (player !== mover) expect(drawn()[player], `tirada ${i}, ${player}`).toBe(square);
        }
      }
      wait(400);
    }
    expect(interrupted).toBeGreaterThan(0);
    wait(1100);
    expectWinner(two);
  }, 60_000);

  it('con prefers-reduced-motion la ficha va directa', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    open();
    startGame(two);
    for (let i = 0; i < 12; i++) {
      fireEvent.click(roll());
      expect(drawn(), `semilla ${SEED}, tirada ${i}`).toEqual(saved()!.positions);
      wait(400);
      expect(drawn()).toEqual(saved()!.positions);
    }
  });
});

describe('botón Lanzar', () => {
  it('una pulsación doble lanza una sola vez', () => {
    open();
    startGame(two);
    fireEvent.click(roll());
    fireEvent.click(roll());
    wait(390);
    fireEvent.click(roll());
    expect(rolls()).toBe(1);
    wait(10);
    fireEvent.click(roll());
    expect(rolls()).toBe(2);
  });

  it('dejar Enter apretado lanza una sola vez', () => {
    open();
    startGame(two);
    // Como el navegador: cada keydown no cancelado sobre un botón produce un click.
    const enter = (repeat: boolean) => {
      if (fireEvent.keyDown(roll(), { key: 'Enter', repeat })) fireEvent.click(roll());
    };
    enter(false);
    for (let i = 0; i < 60; i++) {
      wait(30);
      enter(true);
    }
    expect(rolls()).toBe(1);
    enter(false);
    expect(rolls()).toBe(2);
  });

  it.each([
    ['entre personas', two],
    ['contra un bot', [person('Ana'), robot('Robo')]],
  ])('el foco sigue en "Lanzar" entre turnos, %s', (_label, seats) => {
    open();
    startGame(seats);
    const button = roll();
    button.focus();
    for (let i = 0; i < 12 && !finished(); i++) {
      if (canRoll()) fireEvent.click(button);
      wait(1100);
      expect(document.activeElement, `semilla ${SEED}, paso ${i}`).toBe(button);
      expect(button.hasAttribute('disabled')).toBe(false);
    }
  });

  it('en el turno del bot, pulsar no hace nada', () => {
    open();
    startGame([robot('Robo'), person('Ana')]);
    expect(roll().getAttribute('aria-disabled')).toBe('true');
    const state = saved();
    fireEvent.click(roll());
    fireEvent.click(roll());
    expect(saved()).toEqual(state);
    expect(turnText()).toContain('Robo');
    expect(heading('Algo salió mal')).toBeNull();
    // La pulsación ignorada tampoco bloquea el botón para después.
    wait(1100);
    expect(rolls()).toBeGreaterThan(0);
  });
});

describe('dibujo', () => {
  it('R6: las casillas se numeran en zigzag desde abajo a la izquierda', () => {
    open();
    startGame(two);
    const cells = [...svg().querySelectorAll('text')]
      .filter((t) => /^\d+$/.test(t.textContent!))
      .map((t) => ({ n: Number(t.textContent), x: Number(t.getAttribute('x')), y: Number(t.getAttribute('y')) }))
      .sort((a, b) => a.y - b.y || a.x - b.x);
    const fromTop = Array.from({ length: 10 }, (_, i) => {
      const row = 10 - i;
      const numbers = Array.from({ length: 10 }, (_, k) => (row - 1) * 10 + k + 1);
      return row % 2 === 1 ? numbers : numbers.reverse();
    }).flat();
    expect(cells.map((c) => c.n)).toEqual(fromTop);
  });

  it('R7: la descripción accesible dice las escaleras y serpientes de la partida', () => {
    open();
    startGame(two);
    const pairs = (title: string) => {
      const sentence = new RegExp(`${title}: (.*?)\\.`).exec(description())![1]!;
      return [...sentence.matchAll(/de la (\d+) a la (\d+)/g)].map((m) => ({
        from: Number(m[1]),
        to: Number(m[2]),
      }));
    };
    // El tablero de esta partida, no las constantes.
    expect(pairs('Escaleras')).toEqual(saved()!.ladders);
    expect(pairs('Serpientes')).toEqual(saved()!.snakes);
    expect(saved()!.ladders).not.toEqual(LADDERS);
  });

  const spots = () =>
    tokens().map((token) => {
      const [, x, y] = /translate\(([\d.]+)px, ([\d.]+)px\)/.exec(token.style.transform)!;
      return { x: Number(x), y: Number(y) };
    });
  const six = ['Ana', 'Beto', 'Caro', 'Dani', 'Eli', 'Fede'].map(person);
  const distinct = () => new Set(spots().map((s) => `${s.x},${s.y}`)).size;

  it('en la salida, 6 fichas quedan en 6 sitios distintos', () => {
    open();
    startGame(six);
    expect(distinct()).toBe(6);
  });

  it('R12: 6 fichas en una casilla quedan en 6 sitios distintos dentro de ella', () => {
    const view = open();
    startGame(six);
    const data = JSON.parse(localStorage.getItem(KEY)!) as { match: { state: LaddersState } };
    for (const id of Object.keys(data.match.state.positions)) data.match.state.positions[id] = 16;
    view.unmount();
    localStorage.setItem(KEY, JSON.stringify(data));
    open();
    click('Continuar partida');
    expect(Object.values(drawn())).toEqual(Array(6).fill(16));
    expect(distinct()).toBe(6);
    // La 16 está en la segunda fila desde abajo (derecha a izquierda), quinta columna.
    for (const { x, y } of spots()) {
      expect(x).toBeGreaterThan(400);
      expect(x).toBeLessThan(500);
      expect(y).toBeGreaterThan(800);
      expect(y).toBeLessThan(900);
    }
  });
});
