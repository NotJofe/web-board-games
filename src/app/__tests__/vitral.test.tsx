// El juego real "Vitral" en la mesa. Las citas (R#) son de docs/juegos/vitral.md.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { VitralEvent, VitralState } from '../../games/vitral';
import { describeVitralEvent } from '../../games/vitral/content';
import { games } from '../../games/registry';
import { App } from '../App';
import { click, configure, fixSeeds, person, robot, summaryItems, type SeatSetup } from './toyUi';

const KEY = 'web-juegos:match:vitral';
const SEED = 2024;
vi.setConfig({ testTimeout: 60_000 });

beforeEach(() => {
  vi.useFakeTimers();
  fixSeeds(SEED);
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
const article = (name: string) => within(screen.getByRole('article', { name }));
function start(seats: SeatSetup[]) {
  render(<App />);
  fireEvent.click(article('Vitral').getByRole('button', { name: 'Nueva partida' }));
  configure(seats);
  click('Empezar partida');
}
const resume = () => fireEvent.click(article('Vitral').getByRole('button', { name: 'Continuar partida' }));
const saved = () => JSON.parse(localStorage.getItem(KEY)!) as { match: { state: VitralState } };
const state = () => saved().match.state;

// Consultas directas al DOM: `*ByRole` sobre todo el documento es muy lento en partidas enteras.
const q = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];
const pickers = () => q('button[aria-pressed][aria-disabled="false"]');
const destinations = () => q('[data-destination]');
const byText = (text: RegExp) => q('button').find((b) => text.test(b.textContent ?? '')) ?? null;
const passButton = () => byText(/mostrar mi turno$/);
const finished = () => byText(/^Revancha$/) !== null;
const turnLine = () => document.querySelector('[role="status"]')!.textContent!;

/** Una jugada de la persona: el primer vidrio y el primer destino (una fila si la hay). */
function humanMove() {
  fireEvent.click(pickers()[0]!);
  fireEvent.click(destinations()[0]!);
}

/**
 * Juega hasta el final. Las personas toman el primer vidrio; los bots, tras su pausa.
 * `each` se llama tras cada acción.
 */
function playToEnd(each: () => void = () => {}) {
  let human = 0;
  for (let i = 0; !finished(); i++) {
    expect(i, `semilla ${SEED}: la partida no terminó en la interfaz`).toBeLessThan(700);
    expect(passButton(), `semilla ${SEED}, paso ${i} (R36)`).toBeNull();
    if (pickers().length > 0) {
      wait(450); // el bloqueo de doble toque
      humanMove();
      human++;
    } else wait(1100);
    each();
  }
  return human;
}

function expectFinalScreen(names: string[]) {
  const rows = q('table tbody tr');
  expect(rows).toHaveLength(names.length);
  rows.forEach((row, i) => expect(row.textContent).toContain(names[i]));
  const scores = [...screen.getByRole('list', { name: 'Puntajes' }).querySelectorAll('li')];
  expect(scores).toHaveLength(names.length);
  for (const row of rows) {
    const total = row.querySelector('td:last-child')!.textContent;
    const name = row.querySelector('th')!.textContent!;
    expect(scores.find((li) => li.textContent!.includes(name))!.textContent).toContain(`: ${total} punto`);
  }
  expect(localStorage.getItem(KEY), 'la partida terminada se borra').toBeNull();
}

describe('en la mesa', () => {
  it(`partida completa contra un bot (semilla ${SEED})`, () => {
    start([person('Ana'), robot('Robo')]);
    expect(playToEnd()).toBeGreaterThan(10);
    expectFinalScreen(['Ana', 'Robo']);
  });

  it(`partida completa entre dos personas, sin aviso de pasar el dispositivo (semilla ${SEED}, R36)`, () => {
    start([person('Ana'), person('Beto')]);
    const turns = new Set<string>();
    const human = playToEnd(() => {
      if (localStorage.getItem(KEY)) turns.add(state().current!);
    });
    expect(human).toBeGreaterThan(20);
    expect([...turns].sort()).toEqual(['p1', 'p2']);
    expectFinalScreen(['Ana', 'Beto']);
  });

  it(`recargar a mitad conserva la partida y se sigue jugando (semilla ${SEED})`, () => {
    start([person('Ana'), robot('R1'), robot('R2', 'easy')]);
    humanMove();
    wait(1100);
    wait(1100);
    wait(450);
    humanMove();
    const text = localStorage.getItem(KEY)!;
    const before = state();
    const workshops = () =>
      q('section[aria-label^="Taller de "] button, [role="group"] button').map((b) => b.getAttribute('aria-label'));
    const shown = workshops();
    cleanup();
    render(<App />);
    resume();
    expect(state()).toEqual(before);
    expect(localStorage.getItem(KEY)).toBe(text);
    expect(passButton()).toBeNull();
    // Le toca al bot: la pantalla muestra el taller de Ana y no se puede tocar.
    expect(pickers()).toHaveLength(0);
    expect(workshops()).toEqual(shown);
    wait(1100);
    wait(1100);
    expect(state().log.filter((e) => e.type === 'took')).toHaveLength(6);
    expect(pickers().length).toBeGreaterThan(0);
  });

  it('en el turno de un bot no se puede jugar, y espera 1100 ms', () => {
    start([person('Ana'), robot('Robo')]);
    humanMove();
    const text = localStorage.getItem(KEY);
    expect(pickers()).toHaveLength(0);
    for (const button of q('button[aria-pressed]')) fireEvent.click(button);
    for (const button of q('section[aria-label="Taller de Ana"] button')) fireEvent.click(button);
    expect(localStorage.getItem(KEY)).toBe(text);
    wait(1099);
    expect(state().current).toBe('p2');
    wait(1);
    expect(state().current).toBe('p1');
  });

  it('el turno se anuncia con el nombre de quien juega', () => {
    start([person('Ana'), person('Beto')]);
    expect(turnLine()).toContain('Ana');
    humanMove();
    expect(turnLine()).toContain('Beto');
  });

  it('una partida guardada dañada se descarta sin romper la pantalla', () => {
    start([person('Ana'), person('Beto')]);
    humanMove();
    const data = saved();
    data.match.state.bag.amber += 1;
    cleanup();
    localStorage.setItem(KEY, JSON.stringify(data));
    render(<App />);
    expect(article('Vitral').queryByRole('button', { name: 'Continuar partida' })).toBeNull();
    expect(article('Vitral').getByRole('button', { name: 'Nueva partida' })).toBeTruthy();
  });

  it('cambiar de idioma a mitad traduce el tablero y conserva la partida', () => {
    start([person('Ana'), robot('Robo')]);
    humanMove();
    wait(1100);
    const text = localStorage.getItem(KEY);
    fireEvent.click(screen.getByRole('switch'));
    expect(screen.getByRole('region', { name: "Ana's workshop" })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Center table' })).toBeTruthy();
    expect(localStorage.getItem(KEY)).toBe(text);
  });
});

describe('lo que narra la mesa (isToldByTable)', () => {
  const TOLD = ['took', 'roundStarted', 'gameEnded'];
  const seats = [
    { id: 'p1', name: 'Ana', kind: 'human' as const },
    { id: 'p2', name: 'Robo', kind: 'bot' as const, level: 'normal' as const },
  ];
  const sentence = (event: VitralEvent) => describeVitralEvent(event, seats, 'es');
  const line = () =>
    document.querySelector('header p[aria-live="polite"]:not([role="status"])')!.textContent!;

  it('solo la jugada, el inicio de ronda y el fin de partida', () => {
    const vitral = games.find((game) => game.entry.definition.id === 'vitral')!;
    const all = ['took', 'tiled', 'roundScored', 'roundStarted', 'bonus', 'gameEnded'];
    expect(all.filter((type) => vitral.isToldByTable!({ type } as never))).toEqual(TOLD);
  });

  it(`al cerrar una ronda no repite lo que muestra el resumen (semilla ${SEED})`, () => {
    start([person('Ana'), robot('Robo')]);
    // Lo nuevo para Ana empieza en su última jugada.
    let from = 0;
    for (let i = 0; i < 100; i++) {
      if (pickers().length > 0) {
        const log = state().log;
        if (log.some((e) => e.type === 'roundStarted')) break;
        wait(450);
        from = log.length;
        humanMove();
      } else wait(1100);
    }
    const unseen = state().log.slice(from);
    expect(unseen.map((e) => e.type)).toContain('roundScored');
    expect(summaryItems()).toEqual(unseen.filter((e) => TOLD.includes(e.type)).map(sentence));
    const lastTake = state().log.map((e) => e.type).lastIndexOf('took');
    const last = state().log.slice(lastTake).filter((e) => TOLD.includes(e.type));
    expect(line().endsWith(last.map(sentence).join(' ')), line()).toBe(true);
    expect(line()).not.toMatch(/montó|cierra la ronda/);
  });
});

describe('catálogo y manual', () => {
  it('Vitral está activo y sin aviso de relevo', () => {
    render(<App />);
    expect(screen.getAllByRole('article', { name: 'Vitral' })).toHaveLength(1);
    expect(screen.getByRole('article', { name: 'Vitral' }).textContent).not.toContain('Próximamente');
    expect(article('Vitral').getByText('De 2 a 4 jugadores')).toBeTruthy();
  });

  it('el manual dibuja la llave y los ejemplos con el nombre de cada vidrio', () => {
    render(<App />);
    fireEvent.click(article('Vitral').getByRole('button', { name: 'Cómo se juega' }));
    const main = document.querySelector('main')!;
    const drawn = new Set([...main.querySelectorAll('[data-glass]')].map((n) => n.getAttribute('data-glass')));
    expect([...drawn].sort()).toEqual(['amber', 'amethyst', 'emerald', 'key', 'pearl', 'quartz']);
    // Lo que oye un lector de pantalla: el texto fuera de lo marcado como oculto.
    const heard = [...main.querySelectorAll('li p')].map((p) => {
      const copy = p.cloneNode(true) as Element;
      copy.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove());
      return copy.textContent;
    });
    expect(heard).toContain('Ejemplo: 1 Amatista + 1 Cuarzo + 1 Perla = 3 puntos');
  });
});
