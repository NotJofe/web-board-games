import { act, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cards, cardsGame } from '../../engine/__tests__/toyCards';
import {
  appOf,
  board,
  CARDS_KEY,
  cardsModule,
  cardState,
  click,
  finished,
  fixSeeds,
  heading,
  moveButtons,
  passButton,
  person,
  playToEnd,
  RACE_KEY,
  raceModule,
  raceState,
  robot,
  startGame,
  step,
  summaryItems,
  tick,
  turnText,
} from './toyUi';

const SEED = 4321;

beforeEach(() => {
  vi.useFakeTimers();
  fixSeeds(SEED);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const scores = () =>
  within(screen.getByRole('list', { name: 'Puntajes' }))
    .getAllByRole('listitem')
    .map((li) => li.textContent);

const expectFocus = (where: string) =>
  expect(document.activeElement, `foco en body: ${where}`).not.toBe(document.body);

describe.each([false, true])('partida contra bots (StrictMode: %s)', (strict) => {
  it.each([
    ['toy-race', raceModule, 4],
    ['toy-cards', cardsModule, 5],
  ])(`%s termina sin turnos dobles (semilla ${SEED})`, (id, make, size) => {
    const { module, probe } = make();
    render(appOf([module], strict));
    const seats = [person('Ana'), ...Array.from({ length: size - 1 }, (_, i) => robot(`Bot${i}`))];
    startGame(seats);
    let expected = 0;
    playToEnd(() => {
      expected += 1;
      // Cada paso (jugada o pausa) aplica exactamente una jugada.
      expect(probe.applied, `semilla ${SEED}, paso ${expected}`).toHaveLength(expected);
      expectFocus(`${id}, paso ${expected}`);
    });
    expect(passButton()).toBeNull();
    expect(turnText()).toBe('Partida terminada');
    expect(heading(/^(Ganó|Empate entre) /)).not.toBeNull();
    expect(moveButtons()).toHaveLength(0);
    const played = probe.applied.length;
    tick(10_000);
    expect(probe.applied).toHaveLength(played);
  });
});

it(`StrictMode da la misma partida que sin él (semilla ${SEED})`, () => {
  const finals = [false, true].map((strict) => {
    vi.restoreAllMocks();
    fixSeeds(SEED);
    const { module, probe } = cardsModule();
    const view = render(appOf([module], strict));
    startGame([person('Ana'), robot('B1'), robot('B2')]);
    playToEnd();
    view.unmount();
    return probe.state;
  });
  expect(finals[1]).toEqual(finals[0]);
});

describe('turno de bot', () => {
  it('los controles no permiten jugar, ni llamando a onMove', () => {
    const { module, probe } = raceModule();
    render(appOf([module]));
    startGame([robot('Robo'), person('Ana')]);
    expect(turnText()).toContain('Robo');
    expect(moveButtons()).toHaveLength(0);
    const last = probe.props.at(-1)!;
    expect(last.legalMoves).toEqual([]);
    act(() => (last.onMove as (m: object) => void)({ type: 'walk' }));
    expect(probe.applied).toHaveLength(0);
    expect(heading('Algo salió mal')).toBeNull();
  });

  it.each([
    [false, 1100],
    [true, 500],
  ])('movimiento reducido %s: el bot juega a los %i ms', (reduced, ms) => {
    vi.stubGlobal('matchMedia', () => ({ matches: reduced }));
    const { module, probe } = raceModule();
    render(appOf([module]));
    startGame([robot('Robo'), person('Ana')]);
    tick(ms - 1);
    expect(probe.applied).toHaveLength(0);
    tick(1);
    expect(probe.applied).toHaveLength(1);
  });

  it.each(['desmontar', 'volver al catálogo'])('%s no deja temporizadores que jueguen', (how) => {
    const { module, probe } = raceModule();
    const view = render(appOf([module], true));
    startGame([robot('Robo'), person('Ana')]);
    tick(500);
    if (how === 'desmontar') view.unmount();
    else click('Volver al catálogo');
    const saved = localStorage.getItem(RACE_KEY);
    const played = probe.applied.length;
    tick(10_000);
    expect(probe.applied).toHaveLength(played);
    tick(10_000);
    expect(probe.applied).toHaveLength(0);
    expect(localStorage.getItem(RACE_KEY)).toBe(saved);
  });
});

describe('entre personas', () => {
  it.each([2, 3, 4])('toy-race con %i personas: empate, puntajes y revancha', (n) => {
    const names = ['Ana', 'Beto', 'Caro', 'Dani'].slice(0, n);
    const { module, probe } = raceModule();
    render(appOf([module]));
    startGame(names.map(person));
    // Todos caminan (+2): a las 6 rondas todos llegan a 12 a la vez.
    let turns = 0;
    while (!finished()) {
      expect(turns).toBeLessThan(100);
      expect(turnText()).toContain(names[turns % n]);
      expect(passButton()).toBeNull();
      step((buttons) => buttons.find((b) => b.textContent === 'walk')!);
      turns++;
      expectFocus(`turno ${turns}`);
    }
    expect(turns).toBe(6 * n);
    const list = new Intl.ListFormat('es').format(names);
    expect(heading(`Empate entre ${list}`)).not.toBeNull();
    expect(scores()).toEqual(names.map((name) => `${name}: 12 puntos`));
    click('Revancha');
    expect(finished()).toBe(false);
    expect(turnText()).toContain('Ana');
    expect(Object.values(raceState(probe).positions)).toEqual(Array(n).fill(0));
    expect(moveButtons()).toHaveLength(2);
    expect(localStorage.getItem(RACE_KEY)).toContain('Beto');
    expectFocus('revancha');
  });

  it('toy-race: un ganador único con sus puntajes', () => {
    const { module, probe } = raceModule();
    render(appOf([module]));
    startGame([person('Ana'), person('Beto')]);
    while (!finished()) {
      const roller = turnText()!.includes('Ana') ? 'roll' : 'walk';
      step((buttons) => buttons.find((b) => b.textContent === roller)!);
    }
    const { p1, p2 } = raceState(probe).positions as { p1: number; p2: number };
    expect(p1, `semilla ${SEED} debe dar un ganador único`).not.toBe(p2);
    expect(heading(`Ganó ${p1 > p2 ? 'Ana' : 'Beto'}`)).not.toBeNull();
    expect(scores()).toEqual([`Ana: ${p1} puntos`, `Beto: ${p2} puntos`]);
  });

  /** Primera semilla en la que, eligiendo siempre la primera carta, hay (o no) empate. */
  const findSeed = (tie: boolean) => {
    for (let seed = 1; seed < 500; seed++) {
      let state = cardsGame.setup(['p1', 'p2'], seed);
      while (!cards.definition.result(state)) {
        const player = cardsGame.activePlayers(state)[0]!;
        state = cardsGame.applyMove(state, player, cardsGame.legalMoves(state, player)[0]!);
      }
      const result = cardsGame.result(state)!;
      if (result.winners.length > 1 === tie) return { seed, result };
    }
    throw new Error('no hay semilla');
  };

  it.each([true, false])('toy-cards entre dos personas (empate: %s) y revancha con relevo', (tie) => {
    const { seed, result } = findSeed(tie);
    vi.restoreAllMocks();
    fixSeeds(seed);
    const { module, probe } = cardsModule();
    render(appOf([module]));
    startGame([person('Ana'), person('Beto')]);
    playToEnd(() => expectFocus(`semilla ${seed}`));
    const title = tie ? 'Empate entre Ana y Beto' : `Ganó ${result.winners[0] === 'p1' ? 'Ana' : 'Beto'}`;
    expect(heading(title), `semilla ${seed}`).not.toBeNull();
    expect(scores()).toEqual([`Ana: ${result.scores!.p1} puntos`, `Beto: ${result.scores!.p2} puntos`]);
    expect(localStorage.getItem(CARDS_KEY)).toBeNull();
    click('Revancha');
    expect(cardState(probe).round).toBe(0);
    expect(heading('Pasa el dispositivo a Ana')).not.toBeNull();
    expect(board()).toBeNull();
    expectFocus('revancha');
  });

  it('el aviso aparece al empezar y entre personas', () => {
    const { module } = cardsModule();
    render(appOf([module]));
    startGame([person('Ana'), person('Beto')]);
    expect(heading('Pasa el dispositivo a Ana')).not.toBeNull();
    expect(board()).toBeNull();
    click('Soy Ana, mostrar mi turno');
    expectFocus('tras confirmar');
    step();
    expect(heading('Pasa el dispositivo a Beto')).not.toBeNull();
    expect(board()).toBeNull();
    expectFocus('aviso a Beto');
  });
});

describe('resumen desde el último turno', () => {
  const walk = (b: HTMLElement[]) => b.find((x) => x.textContent === 'walk')!;

  it('una persona contra tres bots: cada rival una vez, sin repetir turnos anteriores', () => {
    const { module } = raceModule();
    render(appOf([module]));
    startGame([person('Ana'), robot('R1'), robot('R2'), robot('R3')]);
    for (let round = 0; round < 3; round++) {
      step(walk);
      step();
      step();
      step();
      const items = summaryItems();
      for (const rival of ['R1', 'R2', 'R3']) {
        expect(items.filter((i) => i?.startsWith(rival)), `ronda ${round}`).toHaveLength(1);
      }
      expect(items.filter((i) => i?.startsWith('Ana')).length).toBeLessThanOrEqual(1);
    }
  });

  it.each([
    ['persona, bot, persona', [person('Ana'), robot('Robo'), person('Beto')]],
    ['tres personas', [person('Ana'), person('Beto'), person('Caro')]],
    ['dos personas y dos bots', [person('Ana'), robot('R1'), person('Beto'), robot('R2')]],
  ])('sin información oculta, %s: incluye a todos los rivales desde su turno', (_label, seats) => {
    const { module } = raceModule();
    render(appOf([module]));
    startGame(seats);
    for (let turn = 0; turn < seats.length * 3; turn++) {
      const current = seats[turn % seats.length]!;
      if (turn >= seats.length && current.kind === 'human') {
        const items = summaryItems();
        for (const rival of seats.filter((s) => s !== current)) {
          expect(
            items.filter((i) => i?.startsWith(rival.name)),
            `turno ${turn + 1} de ${current.name}, falta o sobra ${rival.name}: ${items.join(' / ')}`,
          ).toHaveLength(1);
        }
      }
      step(walk);
    }
  });

  it.each([
    ['dos personas', [person('Ana'), person('Beto')]],
    ['dos personas y un bot', [person('Ana'), person('Beto'), robot('Robo')]],
    ['persona, bot, persona', [person('Ana'), robot('Robo'), person('Beto')]],
    ['tres personas', [person('Ana'), person('Beto'), person('Caro')]],
  ])('con información oculta, %s: el resumen trae lo de cada rival y no se repite', (_l, seats) => {
    const { module, probe } = cardsModule();
    render(appOf([module]));
    startGame(seats);
    const seen: Record<string, number> = {};
    // Jugadas aplicadas al empezar el último turno revisado.
    let checked = -1;
    let turns = 0;
    playToEnd(() => {
      const viewer = board()?.querySelector('[data-viewer]')?.getAttribute('data-viewer');
      if (!viewer || moveButtons().length === 0 || probe.applied.length === checked) return;
      checked = probe.applied.length;
      turns++;
      const log = cardState(probe).log;
      // Lo nuevo empieza en la jugada anterior de esta persona.
      const from = seen[viewer] ?? 0;
      const fresh = log.slice(from);
      expect(summaryItems(), `semilla ${SEED}, jugador ${viewer}`).toHaveLength(fresh.length);
      seen[viewer] = log.length;
    });
    expect(turns).toBeGreaterThan(4);
  });
});
