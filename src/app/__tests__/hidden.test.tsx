import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  appOf,
  board,
  cardsModule,
  cardState,
  click,
  finished,
  fixSeeds,
  heading,
  passButton,
  person,
  robot,
  startGame,
  step,
  turnText,
  type SeatSetup,
} from './toyUi';

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const cardsInHtml = () =>
  [...document.documentElement.outerHTML.matchAll(/CARTA\[(\d+)\]/g)].map((m) => Number(m[1]));

const tables: [string, SeatSetup[]][] = [
  ['2 personas', [person('Ana'), person('Beto')]],
  ['3 personas', [person('Ana'), person('Beto'), person('Caro')]],
  ['2 personas y 2 bots', [person('Ana'), robot('R1'), person('Beto'), robot('R2')]],
  ['bot primero y 2 personas', [robot('R1'), person('Ana'), person('Beto')]],
  ['5 personas', ['Ana', 'Beto', 'Caro', 'Dani', 'Eli'].map(person)],
  ['1 persona y 3 bots', [person('Ana'), robot('R1'), robot('R2'), robot('R3')]],
];

describe.each(tables)('información oculta: %s', (_label, seats) => {
  it.each([7, 8, 9, 10, 11])('semilla %i: nunca hay cartas ajenas en el HTML', (seed) => {
    fixSeeds(seed);
    const { module, probe } = cardsModule();
    const view = render(appOf([module]));
    const humans = seats.filter((s) => s.kind === 'human');
    const idOf = (name: string) => `p${seats.findIndex((s) => s.name === name) + 1}`;
    let confirmed: string | null = humans.length === 1 ? idOf(humans[0]!.name) : null;
    let checks = 0;
    let shown = 0;
    let passes = 0;

    const check = (where: string) => {
      const context = `semilla ${seed}, ${where}, confirmó ${confirmed}`;
      const state = cardState(probe);
      const viewer = board()?.querySelector('[data-viewer]')?.getAttribute('data-viewer') ?? null;
      if (viewer) expect(viewer, context).toBe(confirmed);
      const own = viewer ? state.hands[viewer]! : [];
      const allowed = new Set([...own, ...state.discard]);
      const inHtml = cardsInHtml();
      expect(inHtml.filter((c) => !allowed.has(c)), context).toEqual([]);
      for (const card of own) expect(inHtml, context).toContain(card);
      shown += own.length;
      checks++;
    };

    startGame(seats);
    check('inicio');
    let interrupted = false;
    for (let i = 0; !finished(); i++) {
      expect(i).toBeLessThan(200);
      const pass = passButton();
      if (pass) {
        expect(humans.length, 'aviso con una sola persona').toBeGreaterThan(1);
        expect(board()).toBeNull();
        confirmed = idOf(pass.textContent!.replace(/^Soy (.*), mostrar mi turno$/, '$1'));
        passes++;
      }
      // Una persona distinta de la que confirmó nunca juega sin aviso.
      if (!pass && board() && humans.length > 1) {
        const name = seats.find((s) => idOf(s.name) === confirmed)!.name;
        const actor = humans.find((h) => turnText() === `Turno de ${h.name}`);
        if (actor) expect(actor.name).toBe(name);
      }
      step();
      check(`paso ${i + 1}`);
      // A mitad de partida: salir, comprobar el catálogo y continuar.
      if (i === 4 && !interrupted && !finished()) {
        interrupted = true;
        click('Volver al catálogo');
        expect(cardsInHtml()).toEqual([]);
        click('Continuar partida');
        if (humans.length > 1) {
          confirmed = null;
          expect(board() && !passButton() && turnText()!.includes('bot') ? 'tablero' : 'oculto').toBe('oculto');
        }
        check('al continuar');
        view.rerender(appOf([module]));
      }
    }
    expect(heading(/^(Ganó|Empate)/)).not.toBeNull();
    check('final');
    expect(checks).toBeGreaterThan(4);
    expect(shown).toBeGreaterThan(0);
    if (humans.length === 1) expect(passes).toBe(0);
    else expect(passes).toBeGreaterThanOrEqual(humans.length);
  });
});

it('el tablero recibe solo las props del contrato, sin estado ni semilla', () => {
  fixSeeds(7);
  const { module, probe } = cardsModule();
  render(appOf([module]));
  startGame([person('Ana'), person('Beto'), robot('Robo')]);
  for (let i = 0; !finished(); i++) {
    expect(i).toBeLessThan(100);
    step();
  }
  expect(probe.props.length).toBeGreaterThan(0);
  for (const props of probe.props) {
    expect(Object.keys(props).sort()).toEqual(['legalMoves', 'onMove', 'seats', 'view', 'viewer']);
    // La entrada pública `revealed` trae `choices` ya revelados: es la única que se aparta.
    const view = props.view as unknown as {
      log: { type: string; player?: string; card?: number | null }[];
    };
    const log = view.log.filter((entry) => entry.type !== 'revealed');
    const text = JSON.stringify({ ...props, view: { ...view, log } });
    expect(text).not.toMatch(/"(rng|seed|botRng|deck|hands|choices|state)"/);
    // Las elecciones ajenas sin revelar tampoco llegan dentro del registro.
    for (const entry of log) {
      if (entry.type === 'chose' && entry.player !== props.viewer) expect(entry.card).toBeNull();
    }
  }
});
