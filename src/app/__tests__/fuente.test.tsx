// El juego real "Pasa la fuente" en la mesa. Las citas (R#) son de docs/juegos/fuente.md.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Card, FuenteState } from '../../games/fuente';
import { cardTexts } from '../../games/fuente/content';
import { App } from '../App';
import { click, configure, fixSeeds, person, robot, type SeatSetup } from './toyUi';

const KEY = 'web-juegos:match:fuente';
const SEED = 5150;
vi.setConfig({ testTimeout: 200_000 });

beforeEach(() => {
  vi.useFakeTimers();
  fixSeeds(SEED);
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
const article = (name: string) => within(screen.getByRole('article', { name }));
function start(seats: SeatSetup[]) {
  fireEvent.click(article('Pasa la fuente').getByRole('button', { name: 'Nueva partida' }));
  configure(seats);
  click('Empezar partida');
}
const resume = () =>
  fireEvent.click(article('Pasa la fuente').getByRole('button', { name: 'Continuar partida' }));
const saved = () => JSON.parse(localStorage.getItem(KEY)!) as { match: { state: FuenteState } };
const state = () => saved().match.state;

const buttons = () => [...document.querySelectorAll('button')];
const byText = (text: RegExp) => buttons().find((b) => text.test(b.textContent ?? '')) ?? null;
const passButton = () => byText(/^Soy .*, mostrar mi turno$/);
const passName = () => passButton()!.textContent!.replace(/^Soy (.*), mostrar mi turno$/, '$1');
const handButtons = () => [...document.querySelectorAll<HTMLElement>('section[aria-label="Tu fuente"] button')];
const takeButton = () => byText(/^Tomar /);
const finished = () => byText(/^Revancha$/) !== null;
const lastMove = () => screen.queryByText(/^Última jugada/)?.textContent ?? null;
const boardShown = () => document.querySelector('section[aria-label="Tablero"]') !== null;
/** Platos dibujados en la mesa de juego, sin las fichas genéricas de "Cómo se juega". */
const dishes = () =>
  [...document.querySelectorAll('main [data-dish]')].filter(
    (node) =>
      node.closest('details')?.querySelector(':scope > summary')?.textContent !== 'Cómo se juega',
  ).length;
const names = (cards: Card[]) => cards.map((c) => cardTexts.es[c.kind].name);

function pick(index = 0) {
  fireEvent.click(handButtons()[index]!);
  fireEvent.click(takeButton()!);
}

/** Una acción: cerrar el resumen, confirmar el relevo, tomar un plato o esperar al bot. */
function act1() {
  const proceed = byText(/^Seguir$/);
  if (proceed) {
    wait(400);
    fireEvent.click(proceed);
    wait(400);
  } else if (passButton()) fireEvent.click(passButton()!);
  else if (takeButton() && !finished() && !document.body.textContent!.includes('Aún no puedes tomar')) pick();
  else wait(450);
}

/** Cambia todo lo que `viewer` no puede ver: fuentes ajenas y mazo (R31). */
function alterHidden(s: FuenteState, viewer: string | null): FuenteState {
  // En la última elección se ven las clases de la fuente que le van a pasar (R32): se quedan.
  const n = s.players.length;
  const at = viewer === null ? -1 : s.players.indexOf(viewer);
  const giver =
    at >= 0 && s.hands[viewer!]!.length === 2
      ? s.players[(at + (s.round === 2 ? 1 : -1) + n) % n]!
      : null;
  const others = s.players.filter((p) => p !== viewer && p !== giver);
  const hidden = [...s.deck, ...others.flatMap((p) => s.hands[p]!)];
  const kinds = hidden.map((c) => c.kind).reverse();
  let i = 0;
  const swap = (cards: Card[]) => cards.map((c) => ({ id: c.id, kind: kinds[i++]! }));
  return {
    ...s,
    deck: swap(s.deck),
    hands: {
      ...s.hands,
      ...Object.fromEntries(others.map((p) => [p, swap(s.hands[p]!)])),
      ...(giver && { [giver]: [...s.hands[giver]!].reverse() }),
    },
  };
}

/** HTML completo (atributos incluidos) al recargar y, si `confirm`, tras el relevo. */
function htmlAfterReload(text: string, confirm: boolean) {
  cleanup();
  localStorage.setItem(KEY, text);
  render(<App />);
  resume();
  if (confirm && passButton()) fireEvent.click(passButton()!);
  const html = document.body.innerHTML.replace(/_r_\w+_|«r\w+»|:r\w+:/g, 'ID');
  cleanup();
  return html;
}

describe('dos personas: nada de la fuente ajena', () => {
  it(`partida completa (semilla ${SEED}): fuente propia tras el relevo y nada antes (R34)`, () => {
    render(<App />);
    start([person('Ana'), person('Beto')]);
    let confirmed: string | null = null;
    let turns = 0;
    let passes = 0;
    for (let i = 0; !finished(); i++) {
      expect(i).toBeLessThan(200);
      const context = `semilla ${SEED}, paso ${i}`;
      if (passButton()) {
        confirmed = passName() === 'Ana' ? 'p1' : 'p2';
        passes++;
        expect(boardShown(), context).toBe(false);
        expect(dishes(), context).toBe(0);
        expect(lastMove(), context).toBeNull();
        expect(document.querySelectorAll('[aria-pressed]'), context).toHaveLength(0);
        // R32: sin confirmar, tampoco las dos cartas que pueden llegar.
        expect(
          [...document.querySelectorAll('main > div p')].map((node) => node.textContent).join(' '),
          context,
        ).not.toMatch(/Después te llegará sola|Si tomas /);
      } else if (handButtons().length > 0) {
        expect(handButtons().map((b) => b.textContent), context).toEqual(names(state().hands[confirmed!]!));
      }
      if (takeButton() && !passButton() && !byText(/^Seguir$/)) turns++;
      act1();
    }
    expect(turns, 'R34: 42 turnos de dispositivo').toBe(42);
    expect(passes).toBe(42);
    expect(passButton()).toBeNull();
    expect(boardShown()).toBe(false);
    expect(dishes(), 'resultado').toBe(0);
    expect(screen.getByRole('list', { name: 'Puntajes' }).querySelectorAll('li')).toHaveLength(2);
    for (const name of ['Ana', 'Beto']) {
      click(`Ver el tablero final como ${name}`);
      expect(screen.getByRole('region', { name: 'Puntuación final' })).toBeTruthy();
      expect(document.querySelector('[aria-label="Tu fuente"]')).toBeNull();
      click(`Ocultar el tablero de ${name}`);
    }
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it(`cambiar lo oculto no cambia el HTML, tampoco al recargar con una elección hecha (semilla ${SEED}, R30, R32)`, () => {
    render(<App />);
    start([person('Ana'), person('Beto')]);
    const points: string[] = [];
    let applied = 0;
    for (let i = 0; i < 60; i++) {
      if (passButton()) {
        if (applied % 3 === 0 || applied % 14 === 1) points.push(localStorage.getItem(KEY)!);
        applied++;
      }
      act1();
    }
    expect(points.some((text) => Object.values((JSON.parse(text) as ReturnType<typeof saved>).match.state.choices).some((c) => c !== null))).toBe(true);
    points.forEach((text, i) => {
      const data = JSON.parse(text) as ReturnType<typeof saved>;
      const s = data.match.state;
      const viewer = s.players.find((p) => s.choices[p] === null)!;
      for (const confirm of [false, true]) {
        const altered = JSON.stringify({ ...data, match: { ...data.match, state: alterHidden(s, confirm ? viewer : null) } });
        expect(htmlAfterReload(altered, confirm), `semilla ${SEED}, punto ${i}, relevo ${confirm}`).toBe(htmlAfterReload(text, confirm));
      }
    });
  });

  it('recargar con Ana ya elegida conserva la elección y pide relevo a Beto (R30)', () => {
    render(<App />);
    start([person('Ana'), person('Beto')]);
    fireEvent.click(passButton()!);
    const chosen = state().hands.p1![2]!;
    pick(2);
    cleanup();
    render(<App />);
    resume();
    expect(passName()).toBe('Beto');
    expect(dishes()).toBe(0);
    expect(state().choices.p1).toBe(chosen.id);
    fireEvent.click(passButton()!);
    pick(0);
    expect(state().tables.p1![0]).toEqual(chosen);
  });

  it('un doble clic en "Soy X" no destapa nada', () => {
    render(<App />);
    start([person('Ana'), person('Beto')]);
    fireEvent.click(passButton()!, { detail: 2 });
    expect(boardShown()).toBe(false);
    fireEvent.click(passButton()!, { detail: 1 });
    fireEvent.click(handButtons()[0]!);
    fireEvent.click(takeButton()!, { detail: 1 });
    // El segundo toque cae sobre el aviso de la otra persona.
    fireEvent.click(passButton()!, { detail: 2 });
    fireEvent.click(passButton()!, { detail: 3 });
    expect(passName()).toBe('Beto');
    expect(boardShown()).toBe(false);
    expect(dishes()).toBe(0);
  });

  it(`"Última jugada" no se pierde con una elección que no escribe en el registro (semilla ${SEED})`, () => {
    render(<App />);
    start([person('Ana'), person('Beto')]);
    fireEvent.click(passButton()!);
    pick();
    fireEvent.click(passButton()!);
    expect(lastMove()).toBeNull();
    pick();
    fireEvent.click(passButton()!);
    const line = lastMove();
    expect(line).toMatch(/^Última jugada: Ana: .*; Beto: .*\.$/);
    pick();
    fireEvent.click(passButton()!);
    expect(lastMove()).toBe(line);
  });
});

describe('dos personas y un bot', () => {
  it(`R34: tras elegir la última persona su fuente nueva no queda a la vista sin relevo (semilla ${SEED})`, () => {
    render(<App />);
    start([person('Ana'), person('Beto'), robot('Robo')]);
    wait(450);
    fireEvent.click(passButton()!);
    pick();
    fireEvent.click(passButton()!);
    pick();
    // Ahora elige el bot: nadie ha confirmado nada desde que Beto tomó su plato.
    expect(handButtons().map((b) => b.textContent)).toEqual([]);
  });
});

describe('resumen de ronda con un bot en la mesa', () => {
  it(`dos personas y un bot: cada persona lo ve en su turno (semilla ${SEED}, R33)`, () => {
    render(<App />);
    start([person('Ana'), person('Beto'), robot('Robo')]);
    let holder = '';
    const seen: string[] = [];
    for (let i = 0; !finished(); i++) {
      expect(i).toBeLessThan(400);
      if (passButton()) holder = passName();
      if (byText(/^Seguir$/)) {
        const title = document.querySelector('#fuente-summary')!.textContent;
        seen.push(`${holder}: ${title}`);
      }
      if (!passButton() && !boardShown() && !finished()) expect(handButtons()).toHaveLength(0);
      act1();
    }
    expect(seen).toEqual([
      'Ana: Fin de la ronda 1',
      'Beto: Fin de la ronda 1',
      'Ana: Fin de la ronda 2',
      'Beto: Fin de la ronda 2',
    ]);
  });
});

describe('contra bots', () => {
  it(`partida completa contra 4 bots sin aviso de relevo (semilla ${SEED})`, () => {
    render(<App />);
    start([person('Ana'), ...['R1', 'R2', 'R3', 'R4'].map((n) => robot(n))]);
    let summaries = 0;
    for (let i = 0; !finished(); i++) {
      expect(i).toBeLessThan(400);
      expect(passButton()).toBeNull();
      if (handButtons().length > 0) {
        expect(handButtons().map((b) => b.textContent), `paso ${i}`).toEqual(names(state().hands.p1!));
      }
      if (byText(/^Seguir$/)) summaries++;
      act1();
    }
    expect(summaries, 'resúmenes de las rondas 1 y 2').toBe(2);
    const scores = [...screen.getByRole('list', { name: 'Puntajes' }).querySelectorAll('li')];
    const rows = [...document.querySelectorAll('table tbody tr')];
    expect(scores).toHaveLength(5);
    expect(rows).toHaveLength(5);
    rows.forEach((row, i) => {
      expect(scores[i]!.textContent).toContain(`: ${row.querySelector('td:last-child')!.textContent} punto`);
    });
  });

  it('los bots eligen cada 450 ms y la "Última jugada" se conserva mientras tanto', () => {
    render(<App />);
    start([person('Ana'), robot('R1'), robot('R2')]);
    const chosen = () => Object.values(state().choices).filter((c) => c !== null).length;
    wait(449);
    expect(chosen()).toBe(0);
    wait(1);
    expect(chosen()).toBe(1);
    wait(450);
    pick();
    const line = lastMove();
    expect(line).toMatch(/^Última jugada: Ana: /);
    wait(450);
    expect(chosen()).toBe(1);
    expect(lastMove()).toBe(line);
    wait(450);
    expect(lastMove()).toBe(line);
  });

  it('cambiar de idioma a mitad traduce el tablero y conserva la partida', () => {
    render(<App />);
    start([person('Ana'), robot('R1')]);
    wait(450);
    pick();
    const before = localStorage.getItem(KEY);
    fireEvent.click(screen.getByRole('switch'));
    expect(screen.getByRole('region', { name: 'Your platter' })).toBeTruthy();
    expect(screen.getByText(/^Last move: Ana: /)).toBeTruthy();
    expect(localStorage.getItem(KEY)).toBe(before);
  });
});

describe('la mesa común', () => {
  it('el catálogo real trae fuente como juego activo y ya no bloqueado', () => {
    render(<App />);
    expect(article('Pasa la fuente').getByRole('button', { name: 'Nueva partida' })).toBeTruthy();
    expect(screen.getAllByRole('article', { name: 'Pasa la fuente' })).toHaveLength(1);
    expect(screen.getByRole('article', { name: 'Pasa la fuente' }).textContent).not.toContain('Próximamente');
  });

  it.each([
    ['Escaleras y serpientes', false],
    ['Ludo', false],
    ['Pasa la fuente', true],
  ])('%s: relevo y recorte de la "Última jugada" solo con información oculta', (name, hidden) => {
    render(<App />);
    fireEvent.click(article(name).getByRole('button', { name: 'Nueva partida' }));
    configure([person('Ana'), person('Beto')]);
    click('Empezar partida');
    const line = document.querySelector('header p[aria-live="polite"]:not([role="status"])')!;
    expect(/brief/.test(line.className)).toBe(hidden);
    expect(passButton() !== null).toBe(hidden);
  });
});
