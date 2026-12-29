// El botón "Lanzar" lleva el color y la forma del puesto en turno (Escaleras y Ludo).
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
// @ts-expect-error El proyecto no incluye los tipos de Node; Vitest sí corre sobre Node.
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MARKERS } from '../../components/markers';
import { createMatch, saveMatch, type Seat } from '../../engine';
import { laddersGame } from '../../games/escaleras';
import { LaddersBoard } from '../../games/escaleras/ui/LaddersBoard';
import { ludoGame, type LudoState } from '../../games/ludo';
import { LudoBoard } from '../../games/ludo/ui/LudoBoard';
import { games } from '../../games/registry';
import { App } from '../App';
import { click, configure, fixSeeds, person, robot, turnText, type SeatSetup } from './toyUi';

const SEED = 2024;

beforeEach(() => {
  vi.useFakeTimers();
  fixSeeds(SEED);
  // Movimiento reducido: las partidas completas avanzan antes.
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const rollButton = (name = 'Lanzar') =>
  [...document.querySelectorAll('button')].find((b) => b.textContent === name)!;
const finished = () =>
  [...document.querySelectorAll('button')].some((b) => b.textContent === 'Revancha');

/** El botón tiene el color, el color de texto y la forma del puesto `seat`. */
function expectSeat(button: HTMLElement, seat: number, context: string) {
  expect(button.getAttribute('data-seat'), context).toBe(String(seat));
  expect(button.style.getPropertyValue('--seat'), context).toBe(`var(--color-player-${seat + 1})`);
  expect(button.style.getPropertyValue('--on-seat'), context).toBe(
    `var(--color-on-player-${seat + 1})`,
  );
  const shapes = button.querySelectorAll('svg');
  expect(shapes, context).toHaveLength(1);
  expect(shapes[0]!.getAttribute('aria-hidden'), context).toBe('true');
  expect(shapes[0]!.querySelector('path')!.getAttribute('d'), context).toBe(MARKERS[seat]!.path);
}

function expectNoSeat(button: HTMLElement, context: string) {
  expect(button.hasAttribute('data-seat'), context).toBe(false);
  expect(button.style.getPropertyValue('--seat'), context).toBe('');
  expect(button.style.getPropertyValue('--on-seat'), context).toBe('');
  expect(button.querySelector('svg'), context).toBeNull();
}

function start(gameName: string, seats: SeatSetup[]) {
  const view = render(<App />);
  const card = within(screen.getByRole('article', { name: gameName }));
  fireEvent.click(card.getByRole('button', { name: 'Nueva partida' }));
  configure(seats);
  click('Empezar partida');
  return view;
}

/** Puesto que anuncia la mesa: "Turno de X" o "Turno de X (bot)". */
function announced(seats: SeatSetup[]) {
  const text = turnText()!;
  return seats.findIndex((s) => text.includes(`Turno de ${s.name}`));
}

/** Juega la partida entera comprobando el botón en cada paso. */
function playChecking(id: string, seats: SeatSetup[], limit: number) {
  const seen = new Set<number>();
  const botSeen = new Set<number>();
  for (let i = 0; !finished(); i++) {
    const context = `semilla ${SEED}, paso ${i}, ${turnText()}`;
    expect(i, `${context}: no termina`).toBeLessThan(limit);
    const seat = announced(seats);
    const button = rollButton();
    // La partida guardada se borra al terminar. En la pausa anterior al resultado la mesa
    // todavía anuncia al ganador, pero ya no hay turno.
    const over = localStorage.getItem(`web-juegos:match:${id}`) === null;
    if (seat >= 0 && !over) {
      expectSeat(button, seat, context);
      seen.add(seat);
      if (seats[seat]!.kind === 'bot') {
        botSeen.add(seat);
        expect(button.getAttribute('aria-disabled'), context).toBe('true');
      }
    } else {
      expectNoSeat(button, context);
    }
    const option = document.querySelector<HTMLElement>(
      '[role="group"][aria-label="Opciones de jugada"] button',
    );
    const human = !over && seat >= 0 && seats[seat]!.kind === 'human';
    if (human && button.getAttribute('aria-disabled') !== 'true') fireEvent.click(button);
    else if (human && option) fireEvent.click(option);
    for (let j = 0; j < 3; j++) act(() => void vi.advanceTimersByTime(400));
  }
  expectNoSeat(rollButton(), `semilla ${SEED}: partida terminada`);
  expect(rollButton().textContent).toBe('Lanzar');
  expect([...seen].sort(), 'puestos que tuvieron turno').toEqual(seats.map((_, i) => i));
  expect([...botSeen].sort()).toEqual(seats.flatMap((s, i) => (s.kind === 'bot' ? [i] : [])));
}

describe('partidas completas en pantalla', () => {
  it(`escaleras con 6 puestos, personas y bots (semilla ${SEED})`, () => {
    const seats = [
      person('Ana'),
      robot('Bea'),
      person('Caro'),
      robot('Dani'),
      person('Eli'),
      robot('Fede'),
    ];
    start('Escaleras y serpientes', seats);
    playChecking('escaleras', seats, 600);
  }, 200_000);

  it(`ludo con 4 puestos, personas y bots (semilla ${SEED})`, () => {
    const seats = [person('Ana'), robot('Bea'), person('Caro'), robot('Dani')];
    start('Ludo', seats);
    playChecking('ludo', seats, 4000);
  }, 400_000);
});

describe('nombre accesible y recarga', () => {
  it.each([
    ['escaleras', 'Escaleras y serpientes'],
    ['ludo', 'Ludo'],
  ])('%s: "Lanzar" y "Roll" exactos, y conserva el color al recargar', (id, es) => {
    const seats = [person('Ana'), person('Beto')];
    const first = start(es, seats);
    expectSeat(screen.getByRole('button', { name: 'Lanzar' }), 0, id);
    first.unmount();

    render(<App />);
    fireEvent.click(
      within(screen.getByRole('article', { name: es })).getByRole('button', {
        name: 'Continuar partida',
      }),
    );
    expectSeat(screen.getByRole('button', { name: 'Lanzar' }), 0, `${id} tras recargar`);
    fireEvent.click(screen.getByRole('switch'));
    expectSeat(screen.getByRole('button', { name: 'Roll' }), 0, `${id} en inglés`);
  });
});

describe('durante el turno (ludo, al elegir ficha)', () => {
  const seats: Seat[] = [
    { id: 'p1', name: 'Ana', kind: 'human' },
    { id: 'p2', name: 'Beto', kind: 'human' },
  ];

  it.each([0, 1])('puesto %i: mantiene su color y queda con aria-disabled', (index) => {
    const ludo = games.find((g) => g.entry.definition.id === 'ludo')!;
    const player = `p${index + 1}`;
    const state: LudoState = {
      ...ludoGame.setup(['p1', 'p2'], SEED),
      tokens: { p1: [0, 10, -1, -1], p2: [0, 10, -1, -1] },
      current: player,
      die: 3,
      lastRoll: { player, value: 3 },
    };
    const match = createMatch(ludo.entry, seats, SEED);
    expect(saveMatch({ ...match, state })).toBe(true);
    render(<App />);
    fireEvent.click(
      within(screen.getByRole('article', { name: 'Ludo' })).getByRole('button', {
        name: 'Continuar partida',
      }),
    );
    const options = screen.getByRole('group', { name: 'Opciones de jugada' });
    expect(within(options).getAllByRole('button').length).toBeGreaterThan(1);
    const button = screen.getByRole('button', { name: 'Lanzar' });
    expect(button.getAttribute('aria-disabled')).toBe('true');
    expectSeat(button, index, `semilla ${SEED}`);
  });
});

describe('el color sale del puesto en `seats`, no de view.players ni del corral', () => {
  const seatsOf = (ids: string[]): Seat[] => ids.map((id) => ({ id, name: id, kind: 'human' }));

  it.each([
    [['p3', 'p1', 'p2'], ['p1', 'p2', 'p3'], 2],
    [['p1', 'p2'], ['p2', 'p1'], 1],
    [['p6', 'p1', 'p2', 'p3', 'p4', 'p5'], ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'], 5],
  ])('escaleras: turnos %j, puestos %j', (players, order, expected) => {
    const view = laddersGame.viewFor(laddersGame.setup(players, SEED), players[0]!);
    render(
      <LaddersBoard
        view={view}
        viewer={players[0]!}
        seats={seatsOf(order)}
        legalMoves={[]}
        onMove={() => {}}
      />,
    );
    expectSeat(screen.getByRole('button', { name: 'Lanzar' }), expected, String(order));
  });

  it.each([
    [['p1', 'p2'], ['p2', 'p1'], 1],
    [['p3', 'p1', 'p2'], ['p1', 'p2', 'p3'], 2],
    [['p4', 'p1', 'p2', 'p3'], ['p1', 'p2', 'p3', 'p4'], 3],
  ])('ludo: turnos %j, puestos %j (la primera juega en el corral rojo)', (players, order, expected) => {
    const view = ludoGame.viewFor(ludoGame.setup(players, SEED), players[0]!);
    expect(view.colors[players[0]!]).toBe('red');
    render(
      <LudoBoard
        view={view}
        viewer={players[0]!}
        seats={seatsOf(order)}
        legalMoves={[]}
        onMove={() => {}}
      />,
    );
    expectSeat(screen.getByRole('button', { name: 'Lanzar' }), expected, String(order));
    cleanup();
  });

  it.each(['escaleras', 'ludo'])('%s sin turno: sin data-seat, color ni forma', (id) => {
    const players = ['p1', 'p2'];
    const props = { viewer: 'p1', seats: seatsOf(players), legalMoves: [], onMove: () => {} };
    render(
      id === 'ludo' ? (
        <LudoBoard
          {...props}
          view={{ ...ludoGame.viewFor(ludoGame.setup(players, SEED), 'p1'), current: null }}
        />
      ) : (
        <LaddersBoard
          {...props}
          view={{ ...laddersGame.viewFor(laddersGame.setup(players, SEED), 'p1'), current: null }}
        />
      ),
    );
    expectNoSeat(screen.getByRole('button', { name: 'Lanzar' }), id);
  });
});

// jsdom no aplica los CSS Modules: se comprueban las hojas de estilo como texto.
describe('colores de los puestos', () => {
  const css = (path: string) => readFileSync(`src/${path}`, 'utf8');
  const theme = css('app/theme.css');
  const value = (name: string): string => {
    const found = new RegExp(`${name}:\\s*([^;]+);`).exec(theme)?.[1]?.trim();
    expect(found, `falta ${name} en theme.css`).toBeDefined();
    const reference = /^var\((--[\w-]+)\)$/.exec(found!);
    if (reference) return value(reference[1]!);
    return found === 'white' ? '#ffffff' : found!;
  };
  const luminance = (hex: string) => {
    expect(hex).toMatch(/^#[0-9a-f]{6}$/i);
    const [r, g, b] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  };

  it.each([1, 2, 3, 4, 5, 6])('puesto %i: contraste entre texto y fondo de 4,5 o más', (seat) => {
    const [a, b] = [
      luminance(value(`--color-player-${seat}`)),
      luminance(value(`--color-on-player-${seat}`)),
    ].sort((x, y) => y - x);
    expect((a! + 0.05) / (b! + 0.05)).toBeGreaterThanOrEqual(4.5);
  });

  it('la hoja del botón usa --seat de fondo y --on-seat de texto sin reemplazarlos al esperar', () => {
    const sheet = css('components/TurnButton.module.css');
    expect(sheet).toMatch(/button\.turn\[data-seat\]\s*{[^}]*background:\s*var\(--seat\);/);
    expect(sheet).toMatch(/button\.turn\[data-seat\]\s*{[^}]*\scolor:\s*var\(--on-seat\);/);
    expect(sheet.match(/^\s*(background|color):/gm)).toHaveLength(2);
    for (const board of ['escaleras/ui/LaddersBoard', 'ludo/ui/LudoBoard']) {
      const roll = /\n\.roll\s*{([^}]*)}/.exec(css(`games/${board}.module.css`))![1]!;
      expect(roll, board).not.toMatch(/background|color/);
    }
  });
});
