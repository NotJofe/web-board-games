// El tablero de Ludo: dentro de la App real con el registro real y, para las etiquetas y la
// animación, solo. Las partidas se construyen con un estado guardado y los temporizadores son
// falsos. Las citas (R#) son de docs/juegos/ludo.md.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../../app/App';
import { click, configure, fixSeeds, person, robot, type SeatSetup } from '../../../app/__tests__/toyUi';
import { createMatch, nextInt, saveMatch, type Seat } from '../../../engine';
import { games } from '../../registry';
import { ludoGame, type LudoMove, type LudoState } from '..';
import { framesFor } from '../ui/animation';
import { LudoBoard } from '../ui/LudoBoard';

const KEY = 'web-juegos:match:ludo';
const SEED = 2024;
const ludo = games.find((game) => game.entry.definition.id === 'ludo')!;
let reduced = false;
// Margen para un equipo cargado.
vi.setConfig({ testTimeout: 200_000 });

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

// --- utilidades ---

/** De 10 en 10: cada paso de la animación programa el siguiente al dibujarse. */
const wait = (ms: number) => {
  for (let elapsed = 0; elapsed < ms; elapsed += 10) act(() => void vi.advanceTimersByTime(10));
};

function rngFor(die: number): number {
  for (let rng = 0; ; rng++) if (nextInt(rng, 1, 6).value === die) return rng;
}

const ana: Seat = { id: 'p1', name: 'Ana', kind: 'human' };
const beto: Seat = { id: 'p2', name: 'Beto', kind: 'human' };
const robo: Seat = { id: 'p2', name: 'Robo', kind: 'bot', level: 'normal' };

interface Setting {
  p1?: number[];
  p2?: number[];
  die?: number | null;
  /** Número que saldrá en el próximo lanzamiento. */
  next?: number;
  sixes?: number;
  current?: 'p1' | 'p2';
}
const four = (tokens: number[] = []) => [0, 1, 2, 3].map((i) => tokens[i] ?? -1);

function makeState(setting: Setting): LudoState {
  const die = setting.die ?? null;
  const current = setting.current ?? 'p1';
  return {
    ...ludoGame.setup(['p1', 'p2'], SEED),
    tokens: { p1: four(setting.p1), p2: four(setting.p2) },
    current,
    die,
    lastRoll: die === null ? null : { player: current, value: die },
    sixes: setting.sixes ?? (die === 6 ? 1 : 0),
    ...(setting.next !== undefined && { rng: rngFor(setting.next) }),
  };
}

const appNode = (strict = false) =>
  strict ? (
    <StrictMode>
      <App />
    </StrictMode>
  ) : (
    <App />
  );

const card = () => within(screen.getByRole('article', { name: 'Ludo' }));
const resume = () => fireEvent.click(card().getByRole('button', { name: 'Continuar partida' }));

/** Abre una partida guardada con ese estado. */
function open(setting: Setting, seats: Seat[] = [ana, beto], strict = false) {
  const match = createMatch(ludo.entry, seats, SEED);
  expect(saveMatch({ ...match, state: makeState(setting) })).toBe(true);
  const view = render(appNode(strict));
  resume();
  return view;
}

function start(seats: SeatSetup[]) {
  const view = render(appNode());
  fireEvent.click(card().getByRole('button', { name: 'Nueva partida' }));
  configure(seats);
  click('Empezar partida');
  return view;
}

const saved = () => {
  const text = localStorage.getItem(KEY);
  return text ? (JSON.parse(text) as { match: { state: LudoState } }).match.state : null;
};
const moves = () => saved()!.log.filter((e) => e.type === 'moved' || e.type === 'passed').length;
const rolls = () => saved()!.log.filter((e) => e.type === 'rolled').length;

const button = (text: string) =>
  [...document.querySelectorAll('button')].find((b) => b.textContent === text);
const roll = () => button('Lanzar')!;
const canRoll = () => roll().getAttribute('aria-disabled') !== 'true';
const group = () => document.querySelector('[role="group"][aria-label="Opciones de jugada"]')!;
const options = () => [...group().querySelectorAll('button')];
const labels = () => options().map((b) => b.textContent);
const hint = () => group().parentElement!.querySelector('p[aria-live]')!.textContent;
const svg = () => document.querySelector<SVGSVGElement>('svg[aria-label="Tablero de Ludo"]')!;
const piece = (player: string, token: number) =>
  svg().querySelector<SVGGElement>(`g[data-player="${player}"][data-token="${token}"]`)!;
const progress = (player: string) =>
  [0, 1, 2, 3].map((token) => Number(piece(player, token).dataset.progress));
const hit = (player: string, token: number) =>
  svg().querySelector(`g[data-hit="${player}:${token}"]`);
const description = () =>
  [...document.getElementById(svg().getAttribute('aria-describedby')!)!.querySelectorAll('p')].map(
    (p) => p.textContent,
  );
/** La parte de la descripción que cuenta fichas, sin el detalle de cada una. */
const counts = () => description().map((text) => text!.replace(/(en la meta\.).*$/, '$1'));
const die = () => document.querySelector('[role="img"][aria-label^="Dado"]')!.getAttribute('aria-label');
const finished = () => button('Revancha') !== undefined;

/** La descripción que corresponde a unas fichas. */
function describes(name: string, tokens: number[]) {
  const n = (test: (v: number) => boolean) => tokens.filter(test).length;
  return `${name}: ${n((v) => v === -1)} en casa, ${n((v) => v >= 0 && v <= 50)} en juego, ${n(
    (v) => v > 50 && v < 56,
  )} en el pasillo, ${n((v) => v === 56)} en la meta.`;
}

// --- partidas completas ---

/** Persona: pulsa "Lanzar" y, si hay que elegir, la primera opción. Lo demás corre solo. */
function playOut(names: string[], context: string, press = fireEvent.click as (b: Element) => void) {
  for (let i = 0; !finished(); i++) {
    expect(i, `${context}: no termina`).toBeLessThan(6000);
    const choices = options();
    if (canRoll() || choices.length > 1) {
      const state = saved()!;
      if (state.current === 'p1' || state.current === 'p2') {
        expect(counts(), context).toEqual(
          names.map((name, seat) => describes(name, state.tokens[`p${seat + 1}`]!)),
        );
      }
      press(choices.length > 1 ? choices[0]! : roll());
      act(() => void vi.advanceTimersByTime(400));
    } else {
      expect(vi.getTimerCount(), `${context}: paso ${i}, nada puede avanzar`).toBeGreaterThan(0);
      act(() => void vi.advanceTimersToNextTimer());
    }
    expect(document.body.textContent, context).not.toContain('Pasa el dispositivo');
    expect(document.body.textContent, context).not.toContain('Algo salió mal');
  }
}

function expectFinal(names: string[]) {
  const winner = names.find((name) => screen.queryByRole('heading', { name: `Ganó ${name}` }));
  expect(winner).toBeDefined();
  const seat = names.indexOf(winner!) + 1;
  expect(progress(`p${seat}`).filter((v) => v === 56)).toHaveLength(3);
  expect(hint()).toBe('Partida terminada');
  expect(options()).toHaveLength(0);
  expect(canRoll()).toBe(false);
  expect(localStorage.getItem(KEY)).toBeNull();
}

describe('partidas completas', () => {
  it(`contra un bot, con animación (semilla ${SEED})`, () => {
    start([person('Ana'), robot('Robo')]);
    playOut(['Ana', 'Robo'], `semilla ${SEED}`);
    expectFinal(['Ana', 'Robo']);
  });

  it(`entre dos personas, sin aviso de relevo (R34, semilla ${SEED})`, () => {
    reduced = true;
    start([person('Ana'), person('Beto')]);
    playOut(['Ana', 'Beto'], `semilla ${SEED}`);
    expectFinal(['Ana', 'Beto']);
  });

  it(`con el teclado, sin perder el foco (semilla ${SEED})`, () => {
    reduced = true;
    start([person('Ana'), robot('Robo')]);
    roll().focus();
    playOut(['Ana', 'Robo'], `semilla ${SEED}`, (target) => {
      // El control que se necesita es el que tiene el foco, o se llega con Tab dentro del grupo.
      const controls = group().parentElement!;
      expect(controls.contains(document.activeElement), `semilla ${SEED}: foco perdido`).toBe(true);
      expect(document.activeElement).toBe(target);
      // Como el navegador: Enter sobre un botón produce un click si no se cancela.
      if (fireEvent.keyDown(target, { key: 'Enter' })) fireEvent.click(target);
    });
    expectFinal(['Ana', 'Robo']);
  });
});

// --- recarga ---

describe('recarga', () => {
  it('entre lanzar y mover: las mismas opciones y el mismo dado', () => {
    const view = open({ p1: [10, 20], next: 6 });
    fireEvent.click(roll());
    wait(400);
    const before = { labels: labels(), die: die(), hint: hint(), state: saved() };
    expect(before.labels).toEqual([
      'Ficha 1: avanza 6',
      'Ficha 2: avanza 6 (segura)',
      'Ficha 3: sale de casa (segura)',
    ]);
    view.unmount();
    render(appNode());
    resume();
    expect({ labels: labels(), die: die(), hint: hint(), state: saved() }).toEqual(before);
    fireEvent.click(options()[1]!);
    expect(saved()!.tokens.p1).toEqual([10, 26, -1, -1]);
  });

  it('en el turno del bot: el bot juega una sola vez y lo mismo que sin recargar', () => {
    const run = (reload: boolean) => {
      cleanup();
      localStorage.clear();
      const view = open({ p2: [0], current: 'p2', next: 3 }, [ana, robo]);
      if (reload) {
        wait(400);
        view.unmount();
        expect(vi.getTimerCount()).toBe(0);
        render(appNode());
        resume();
      }
      wait(790);
      expect(rolls()).toBe(0);
      wait(10);
      expect(rolls()).toBe(1);
      wait(800);
      return saved();
    };
    const straight = run(false);
    expect(run(true)).toEqual(straight);
    expect(straight!.tokens.p2).toEqual([3, -1, -1, -1]);
  });

  it('a mitad de una animación continúa en la posición final y no repite el historial', () => {
    const view = open({ p1: [10], die: 4 }, [ana, robo]);
    wait(900);
    wait(80);
    expect(progress('p1')[0]).toBeLessThan(14);
    view.unmount();
    render(appNode());
    resume();
    for (let t = 0; t < 400; t += 10) {
      expect(progress('p1')[0], `a los ${t} ms`).toBe(14);
      wait(10);
    }
  });
});

// --- elegir ficha y pulsaciones ---

describe('elegir ficha', () => {
  it.each([
    [0, [26, -1, 20, -1]],
    [2, [26, -1, 20, -1]],
    [1, [20, 0, 20, -1]],
    [3, [20, 0, 20, -1]],
  ])('R14, E14: tocar la ficha %i del grupo equivale a la ofrecida', (token, want) => {
    open({ p1: [20, -1, 20, -1], die: 6 });
    expect(options().map((b) => b.dataset.token)).toEqual(['0', '1']);
    expect(piece('p1', token).dataset.movable).toBe('true');
    fireEvent.click(hit('p1', token)!.querySelector('circle')!);
    expect(saved()!.tokens.p1).toEqual(want);
  });

  it('cuando dos zonas se superponen gana la ficha más cercana al dedo', () => {
    open({ p1: [10, 11], die: 3 });
    vi.spyOn(svg(), 'getBoundingClientRect').mockReturnValue({
      left: 0, top: 0, width: 1500, height: 1500,
    } as DOMRect);
    const [, x, y] = /translate\((-?[\d.]+)px, (-?[\d.]+)px\)/.exec(piece('p1', 1).style.transform)!;
    fireEvent.click(hit('p1', 0)!, { detail: 1, clientX: Number(x), clientY: Number(y) });
    expect(saved()!.tokens.p1).toEqual([10, 14, -1, -1]);
  });

  it.each([0, 1])('fichas contiguas: la marcada al pasar el ratón es la que se mueve (%i)', (token) => {
    open({ p1: [10, 11], die: 3 });
    vi.spyOn(svg(), 'getBoundingClientRect').mockReturnValue({
      left: 0, top: 0, width: 1500, height: 1500,
    } as DOMRect);
    const [, x, y] = /translate\((-?[\d.]+)px, (-?[\d.]+)px\)/.exec(
      piece('p1', token).style.transform,
    )!;
    // El puntero está sobre una ficha, pero el área que lo recibe es la de la otra.
    const pointer = { detail: 1, clientX: Number(x), clientY: Number(y) };
    const area = hit('p1', 1 - token)!;
    const ring = () => document.querySelector('[data-testid="ludo-destination"] circle')!;
    const marked = () => `${ring().getAttribute('cx')},${ring().getAttribute('cy')}`;
    fireEvent.focus(options()[token]!);
    const expected = marked();
    fireEvent.blur(options()[token]!);
    fireEvent.mouseMove(area, pointer);
    expect(marked()).toBe(expected);
    fireEvent.click(area, pointer);
    expect(saved()!.tokens.p1![token]).toBe(13 + token);
    expect(saved()!.tokens.p1![1 - token]).toBe(11 - token);
  });

  it('las fichas que no se pueden mover y las rivales no tienen zona táctil', () => {
    open({ p1: [10, 55], p2: [10], die: 3 });
    const hits = [...svg().querySelectorAll('g[data-hit]')].map((g) => g.getAttribute('data-hit'));
    expect(hits).toEqual(['p1:0']);
  });

  it('una doble pulsación lanza una vez y no elige ficha durante 400 ms', () => {
    open({ p1: [10, 20], next: 2 });
    fireEvent.click(roll());
    fireEvent.click(roll());
    wait(390);
    fireEvent.click(options()[0]!);
    expect([rolls(), moves()]).toEqual([1, 0]);
    wait(10);
    fireEvent.click(options()[0]!);
    expect(moves()).toBe(1);
  });

  it('tras elegir, un segundo toque no lanza el tiro extra', () => {
    open({ p1: [10, 20], die: 6 });
    fireEvent.click(options()[0]!);
    fireEvent.click(roll());
    expect([moves(), rolls()]).toEqual([1, 0]);
    wait(400);
    fireEvent.click(roll());
    expect(rolls()).toBe(1);
  });

  it('dejar Enter apretado no elige', () => {
    open({ p1: [10, 20], die: 2 });
    for (const target of [...options(), roll()]) {
      expect(fireEvent.keyDown(target, { key: 'Enter', repeat: true })).toBe(false);
    }
  });
});

// --- jugada automática ---

describe('jugada automática', () => {
  const single: [string, Setting, number[]][] = [
    ['una sola ficha', { p1: [10], die: 3 }, [13, -1, -1, -1]],
    ['solo pasar', { die: 3 }, [-1, -1, -1, -1]],
  ];

  describe.each([false, true])('StrictMode: %s', (strict) => {
    it.each(single)('%s: se juega a los 900 ms, una sola vez', (_case, setting, want) => {
      open(setting, [ana, beto], strict);
      wait(890);
      expect(moves()).toBe(0);
      wait(10);
      expect(moves()).toBe(1);
      wait(3000);
      expect([moves(), rolls()]).toEqual([1, 0]);
      expect(saved()!.tokens.p1).toEqual(want);
    });

    it('si se pulsa antes, no se vuelve a jugar', () => {
      open({ p1: [10], die: 3 }, [ana, beto], strict);
      wait(300);
      fireEvent.click(options()[0]!);
      wait(3000);
      expect(moves()).toBe(1);
      expect(saved()!.tokens.p1![0]).toBe(13);
    });

    it('si se sale de la mesa antes, no se juega', () => {
      open({ p1: [10], die: 3 }, [ana, beto], strict);
      wait(500);
      click('Volver al catálogo');
      wait(3000);
      expect(moves()).toBe(0);
    });
  });

  it('con movimiento reducido tarda 500 ms', () => {
    reduced = true;
    open({ p1: [10], die: 3 });
    wait(490);
    expect(moves()).toBe(0);
    wait(10);
    expect(moves()).toBe(1);
  });

  it('"Lanzar" nunca se pulsa solo', () => {
    open({ p1: [10] });
    wait(5000);
    expect(rolls()).toBe(0);
  });
});

// --- tablero suelto ---

function boardOf(setting: Setting, mine = true, strict = false) {
  const state = makeState(setting);
  const onMove = vi.fn<(move: LudoMove) => void>();
  const node = (current: LudoState) => {
    const element = (
      <LudoBoard
        view={ludoGame.viewFor(current, 'p1')}
        viewer="p1"
        seats={[ana, beto]}
        legalMoves={mine ? ludoGame.legalMoves(current, current.current) : []}
        onMove={onMove}
      />
    );
    return strict ? <StrictMode>{element}</StrictMode> : element;
  };
  const view = render(node(state));
  return { state, onMove, node, ...view };
}

describe('turno ajeno y desmontaje', () => {
  it('en el turno de otro no hay opciones ni jugada automática, y pulsar no hace nada', () => {
    const { onMove } = boardOf({ p1: [10], die: 3 }, false);
    expect(options()).toHaveLength(0);
    expect(hint()).toBe('Espera: juega Ana');
    expect(svg().querySelector('[data-hit]')).toBeNull();
    fireEvent.click(roll());
    wait(5000);
    expect(onMove).not.toHaveBeenCalled();
  });

  it.each([false, true])('al desmontar no quedan temporizadores (StrictMode: %s)', (strict) => {
    const { onMove, unmount } = boardOf({ p1: [10], die: 3 }, true, strict);
    wait(100);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
    wait(2000);
    expect(onMove).not.toHaveBeenCalled();
  });

  it('en StrictMode la jugada automática llama una vez a onMove', () => {
    const { onMove } = boardOf({ p1: [10], die: 3 }, true, true);
    wait(5000);
    expect(onMove.mock.calls).toEqual([[{ type: 'move', token: 0 }]]);
  });
});

describe('textos', () => {
  it.each<[string, Setting, string[], string]>([
    ['sale y avanza', { p1: [10], die: 6 }, ['Ficha 1: avanza 6', 'Ficha 2: sale de casa (segura)'], 'Elige una ficha, Ana'],
    ['meta y pasillo', { p1: [53, 48], die: 3 },
      ['Ficha 1: llega a la meta', 'Ficha 2: avanza 3 y entra al pasillo'], 'Elige una ficha, Ana'],
    ['captura', { p1: [10], p2: [40], die: 4 }, ['Ficha 1: captura a Beto'], 'Única opción'],
    ['captura doble', { p1: [10], p2: [40, 40], die: 4 }, ['Ficha 1: captura a Beto (2 fichas)'], 'Única opción'],
    ['dentro del pasillo', { p1: [51], die: 2 }, ['Ficha 1: avanza 2 (segura)'], 'Única opción'],
    ['estrella (R11)', { p1: [5], die: 3 }, ['Ficha 1: avanza 3 (segura)'], 'Única opción'],
    ['sin jugadas', { die: 3 }, ['Pasar'], 'No puedes mover'],
    ['tres seises', { p1: [10], die: 6, sixes: 3 }, ['Pasar'], 'Tres 6 seguidos: esta tirada no vale'],
  ])('%s', (_case, setting, want, message) => {
    boardOf(setting);
    expect(labels()).toEqual(want);
    expect(hint()).toBe(message);
    for (const option of options()) {
      expect(option.hasAttribute('data-token')).toBe(option.textContent !== 'Pasar');
    }
  });

  it('antes de lanzar: "Te toca", sin opciones y con el dado sin lanzar', () => {
    boardOf({ p1: [10] });
    expect([hint(), die(), labels().length, canRoll()]).toEqual(['Te toca, Ana', 'Dado sin lanzar', 0, true]);
  });

  it('la descripción cuenta las fichas y dice dónde está cada una', () => {
    boardOf({ p1: [56, 53, 12], p2: [0, 0] });
    expect(description()).toEqual([
      'Ana: 1 en casa, 1 en juego, 1 en el pasillo, 1 en la meta. ' +
        'Ficha 2: a 3 pasos de la meta, en casilla segura. Ficha 3: a 44 pasos de la meta.',
      'Beto: 2 en casa, 2 en juego, 0 en el pasillo, 0 en la meta. ' +
        'Fichas 1 y 2: a 56 pasos de la meta, en casilla segura.',
    ]);
  });

  it('a un paso de la meta, en singular', () => {
    boardOf({ p1: [55] });
    expect(description()[0]).toContain('Ficha 1: a 1 paso de la meta, en casilla segura.');
  });

  it('pasar el ratón sobre una ficha marca el destino de la más cercana y salir lo quita', () => {
    boardOf({ p1: [10, 11], die: 3 });
    vi.spyOn(svg(), 'getBoundingClientRect').mockReturnValue({
      left: 0, top: 0, width: 1500, height: 1500,
    } as DOMRect);
    const at = (token: number) => {
      const [, x, y] = /translate\((-?[\d.]+)px, (-?[\d.]+)px\)/.exec(piece('p1', token).style.transform)!;
      return { clientX: Number(x), clientY: Number(y) };
    };
    const target = () => {
      const ring = document.querySelector('[data-testid="ludo-destination"] circle');
      return ring ? `${ring.getAttribute('cx')},${ring.getAttribute('cy')}` : undefined;
    };
    fireEvent.mouseMove(hit('p1', 0)!, at(0));
    const first = target();
    fireEvent.mouseMove(hit('p1', 0)!, at(1));
    expect(first).toBeDefined();
    expect(target()).toBeDefined();
    expect(target()).not.toBe(first);
    fireEvent.mouseLeave(svg());
    expect(target()).toBeUndefined();
  });

  it('señalar una opción marca el destino y dejar de señalarla lo quita', () => {
    boardOf({ p1: [10, 20], die: 3 });
    const target = () => document.querySelector('[data-testid="ludo-destination"]');
    expect(target()).toBeNull();
    fireEvent.focus(options()[0]!);
    expect(target()).not.toBeNull();
    fireEvent.blur(options()[0]!);
    expect(target()).toBeNull();
  });
});

describe('colores y formas según el puesto', () => {
  it('cada ficha usa el color y la forma de su puesto, no los del color del tablero', () => {
    open({ p1: [10], p2: [10] });
    const look = (player: string) =>
      [0, 1, 2, 3].map((token) => {
        const node = piece(player, token);
        const body = [...node.querySelectorAll('path')].at(-1)!;
        return `${node.dataset.shape} ${body.style.fill}`;
      });
    expect(new Set(look('p1'))).toEqual(new Set(['círculo var(--color-player-1)']));
    // Beto juega de amarillo, pero su puesto es el segundo.
    expect(new Set(look('p2'))).toEqual(new Set(['triángulo var(--color-player-2)']));
    const markers = [...screen.getByRole('list', { name: 'Jugadores' }).querySelectorAll('svg')];
    expect(markers.map((m) => m.getAttribute('data-shape'))).toEqual(['círculo', 'triángulo']);
  });

  it('R2: las fichas en casa de Beto están en la esquina de abajo a la derecha', () => {
    boardOf({});
    for (const [player, low, high] of [['p1', 0, 600], ['p2', 900, 1500]] as const) {
      for (let token = 0; token < 4; token++) {
        const match = /translate\(([\d.]+)px, ([\d.]+)px\)/.exec(piece(player, token).style.transform)!;
        for (const value of [Number(match[1]), Number(match[2])]) {
          expect(value > low && value < high, `${player}:${token} en ${match[0]}`).toBe(true);
        }
      }
    }
  });
});

// --- animación ---

/** Valores distintos de progreso dibujados, en orden, durante `ms`. */
function watch(players: [string, number][], ms: number) {
  const seen = players.map(([player, token]) => [progress(player)[token]!]);
  for (let t = 0; t < ms; t += 5) {
    act(() => void vi.advanceTimersByTime(5));
    players.forEach(([player, token], i) => {
      const value = progress(player)[token]!;
      if (value !== seen[i]!.at(-1)) seen[i]!.push(value);
    });
  }
  return seen;
}

describe('animación', () => {
  const apply = (state: LudoState, move: LudoMove) => ludoGame.applyMove(state, state.current, move);

  it('R18: avanza casilla a casilla, come al llegar y termina en la posición de la vista', () => {
    const { state, node, rerender } = boardOf({ p1: [10], p2: [40], die: 4 });
    const next = apply(state, { type: 'move', token: 0 });
    rerender(node(next));
    const [mine, theirs] = watch([['p1', 0], ['p2', 0]], 1000);
    expect(mine).toEqual([11, 12, 13, 14]);
    expect(theirs).toEqual([40, -1]);
    expect(counts()).toEqual([describes('Ana', next.tokens.p1!), describes('Beto', next.tokens.p2!)]);
  });

  it('salir de casa es un salto', () => {
    const { state, node, rerender } = boardOf({ die: 6 });
    rerender(node(apply(state, { type: 'move', token: 0 })));
    expect(watch([['p1', 0]], 500)).toEqual([[0]]);
  });

  it('con movimiento reducido las fichas van directas, también las comidas', () => {
    reduced = true;
    const { state, node, rerender } = boardOf({ p1: [10], p2: [40], die: 4 });
    rerender(node(apply(state, { type: 'move', token: 0 })));
    expect([progress('p1')[0], progress('p2')[0]]).toEqual([14, -1]);
    expect(watch([['p1', 0], ['p2', 0]], 500)).toEqual([[14], [-1]]);
  });

  it('el historial no se anima al montar', () => {
    const state = apply(makeState({ p1: [10], die: 4 }), { type: 'move', token: 0 });
    render(
      <LudoBoard view={ludoGame.viewFor(state, 'p1')} viewer="p1" seats={[ana, beto]}
        legalMoves={[]} onMove={() => {}} />,
    );
    expect(watch([['p1', 0]], 500)).toEqual([[14]]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('lo más largo (avanzar 6 y capturar) cabe en la pausa de los bots', () => {
    const state = apply(makeState({ p1: [3], p2: [35], die: 6 }), { type: 'move', token: 0 });
    const total = framesFor(state.log).reduce((ms, frame) => ms + frame.ms, 0);
    expect(total).toBeGreaterThan(0);
    expect(ludo.botPauseMs).toBe(800);
    expect(total).toBeLessThan(ludo.botPauseMs!);
  });
});

// --- foco ---

describe('foco', () => {
  it('va de "Lanzar" a la primera opción y vuelve', () => {
    open({ p1: [10, 20], next: 2 });
    roll().focus();
    fireEvent.click(roll());
    expect(document.activeElement).toBe(options()[0]);
    wait(400);
    fireEvent.click(options()[0]!);
    expect(document.activeElement).toBe(roll());
  });

  it('con la jugada automática vuelve a "Lanzar"', () => {
    open({ p1: [10], next: 2 });
    roll().focus();
    fireEvent.click(roll());
    expect(document.activeElement).toBe(options()[0]);
    wait(900);
    expect(document.activeElement).toBe(roll());
  });

  const summary = () => document.querySelector('summary')!;

  it('no se lo quita a "Cómo se juega" con el manual abierto mientras juega el bot', () => {
    open({ p2: [0], current: 'p2' }, [ana, robo]);
    summary().closest('details')!.open = true;
    summary().focus();
    for (let i = 0; i < 20 && saved()!.current === 'p2'; i++) {
      wait(800);
      expect(document.activeElement).toBe(summary());
    }
    wait(1000);
    expect(document.activeElement).toBe(summary());
    expect(saved()!.log.length).toBeGreaterThan(0);
  });

  it('no se lo quita si la persona se fue al manual antes de la jugada automática', () => {
    open({ p1: [10], next: 2 });
    roll().focus();
    fireEvent.click(roll());
    summary().focus();
    wait(2000);
    expect(moves()).toBe(1);
    expect(document.activeElement).toBe(summary());
  });

  it('tampoco al botón "Volver al catálogo"', () => {
    open({ p1: [10], die: 2 });
    const back = button('Volver al catálogo')!;
    back.focus();
    wait(2000);
    expect(moves()).toBe(1);
    expect(document.activeElement).toBe(back);
  });
});

// --- reglas en pantalla ---

describe('capturas, tres seises y final', () => {
  it('captura contra un bot: la ficha comida vuelve a casa y sigue la misma persona', () => {
    open({ p1: [10], p2: [40], die: 4 }, [ana, robo]);
    fireEvent.click(options()[0]!);
    wait(1000);
    expect(progress('p1')).toEqual([14, -1, -1, -1]);
    expect(progress('p2')).toEqual([-1, -1, -1, -1]);
    expect(hint()).toBe('Te toca, Ana');
  });

  it('R23: el tercer 6 solo deja pasar y el turno cambia solo', () => {
    open({ p1: [12], sixes: 2, next: 6 });
    fireEvent.click(roll());
    expect(labels()).toEqual(['Pasar']);
    expect(hint()).toBe('Tres 6 seguidos: esta tirada no vale');
    wait(900);
    expect(saved()!.current).toBe('p2');
    expect(saved()!.tokens.p1).toEqual([12, -1, -1, -1]);
    expect(hint()).toBe('Te toca, Beto');
  });

  it('R25: termina con 3 fichas en la meta y ofrece la revancha', () => {
    open({ p1: [56, 56, 53], die: 3 });
    fireEvent.click(options().find((b) => b.dataset.token === '2')!);
    expect(finished()).toBe(false);
    wait(1100);
    expect(finished()).toBe(true);
    expectFinal(['Ana', 'Beto']);
    expect(progress('p1')).toEqual([56, 56, 56, -1]);
    click('Revancha');
    expect(progress('p1')).toEqual([0, -1, -1, -1]);
    expect(hint()).toBe('Te toca, Ana');
  });
});
