// "Última jugada", final con información oculta y recuperación del foco.
import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PlayerId } from '../../engine';
import { cardsGame } from '../../engine/__tests__/toyCards';
import {
  appOf,
  board,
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
  raceModule,
  raceState,
  robot,
  startGame,
  step,
  tick,
  type SeatSetup,
} from './toyUi';

const SEED = 17;

beforeEach(() => {
  vi.useFakeTimers();
  fixSeeds(SEED);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const lastMoveLine = () => screen.queryByText(/^Última jugada/)?.textContent ?? null;
const viewerId = () => board()?.querySelector('[data-viewer]')?.getAttribute('data-viewer') ?? null;

describe('"Última jugada"', () => {
  it.each<[string, SeatSetup[]]>([
    ['una persona contra dos bots', [person('Ana'), robot('R1'), robot('R2')]],
    ['dos personas', [person('Ana'), person('Beto')]],
    ['dos personas y un bot', [person('Ana'), robot('R1'), person('Beto')]],
  ])(`muestra todas las entradas de la última jugada: %s (semilla ${SEED})`, (_label, seats) => {
    const { module, probe } = cardsModule();
    render(appOf([module]));
    startGame(seats);
    const match = seats.map((seat, i) => ({ id: `p${i + 1}`, name: seat.name, kind: 'human' as const }));
    let from = 0;
    let doubles = 0;
    for (let i = 0; !finished(); i++) {
      expect(i).toBeLessThan(100);
      const played = probe.applied.length;
      const length = probe.state ? cardState(probe).log.length : 0;
      step();
      if (probe.applied.length > played) from = length;
      const viewer = viewerId();
      if (probe.applied.length === 0 || finished()) continue;
      const freshFor = (id: string) => cardsGame.viewFor(cardState(probe), id).log.slice(from);
      const describeFor = (id: string) => (event: ReturnType<typeof freshFor>[number]) =>
        module.describeEvent(event, match, id as PlayerId, 'es');
      if (!viewer) {
        // Aviso de relevo: nada. Espera de un bot: solo lo que todos ven igual.
        if (passButton()) {
          expect(lastMoveLine(), `paso ${i}, relevo`).toBeNull();
          continue;
        }
        const [first, ...others] = match.map((seat) => freshFor(seat.id));
        const shared = first!.filter((event, n) =>
          others.every((log) => JSON.stringify(log[n]) === JSON.stringify(event)),
        );
        expect(lastMoveLine(), `paso ${i}, espera`).toBe(
          shared.length ? `Última jugada: ${shared.map(describeFor('p1')).join(' ')}` : null,
        );
        if (first!.length > 1 && shared.length > 0) doubles++;
        continue;
      }
      const fresh = freshFor(viewer).map(describeFor(viewer));
      expect(lastMoveLine(), `paso ${i}`).toBe(`Última jugada: ${fresh.join(' ')}`);
      if (fresh.length > 1) doubles++;
    }
    expect(doubles, 'ninguna jugada con varias entradas quedó a la vista').toBeGreaterThan(0);
  });

  it(`en la espera de un bot no aparece ninguna entrada que difiera entre puestos (semilla ${SEED})`, () => {
    const { module, probe } = cardsModule();
    render(appOf([module]));
    startGame([person('Ana'), person('Beto'), robot('R1')]);
    const match = ['Ana', 'Beto', 'R1'].map((name, i) => ({ id: `p${i + 1}`, name, kind: 'human' as const }));
    let checked = 0;
    for (let i = 0; !finished(); i++) {
      expect(i).toBeLessThan(100);
      step();
      if (finished() || passButton() || board()) continue;
      const logs = match.map((seat) => cardsGame.viewFor(cardState(probe), seat.id).log);
      const line = lastMoveLine() ?? '';
      logs[0]!.forEach((_, n) => {
        if (new Set(logs.map((log) => JSON.stringify(log[n]))).size === 1) return;
        for (const [s, seat] of match.entries()) {
          const text = module.describeEvent(logs[s]![n]!, match, seat.id, 'es');
          expect(line, `paso ${i}, entrada ${n} vista por ${seat.name}`).not.toContain(text);
        }
        checked++;
      });
      expect(document.documentElement.outerHTML, `paso ${i}`).not.toContain('CARTA[');
    }
    expect(checked, 'no hubo esperas con entradas privadas').toBeGreaterThan(0);
  });

  it.each([
    ['toy-race', raceModule],
    ['toy-cards', cardsModule],
  ])('%s: tras recargar se omite hasta la siguiente jugada', (_id, make) => {
    const { module } = make();
    const view = render(appOf([module]));
    startGame([person('Ana'), robot('R1')]);
    expect(lastMoveLine(), 'al empezar').toBeNull();
    step();
    step();
    step();
    expect(lastMoveLine()).not.toBeNull();
    view.unmount();
    render(appOf([module]));
    click('Continuar partida');
    expect(board()).not.toBeNull();
    expect(lastMoveLine()).toBeNull();
    step();
    expect(lastMoveLine()).not.toBeNull();
  });
});

describe('final con información oculta y varias personas', () => {
  const cardsTurns = () => cardsModule();
  const hiddenRace = () => raceModule(undefined, undefined, true);
  const viewOf = (probe: ReturnType<typeof cardsModule>['probe'], id: string, id_: string) =>
    id_ === 'toy-cards' ? cardsGame.viewFor(cardState(probe), id) : { positions: raceState(probe).positions };

  it.each<[string, string, typeof cardsTurns, SeatSetup[], 'human' | 'bot']>([
    ['toy-cards, 2 personas', 'toy-cards', cardsTurns, [person('Ana'), person('Beto')], 'human'],
    ['toy-cards, 3 personas', 'toy-cards', cardsTurns, [person('Ana'), person('Beto'), person('Caro')], 'human'],
    ['toy-cards, 2 personas y un bot', 'toy-cards', cardsTurns, [person('Ana'), robot('Robo'), person('Beto')], 'human'],
    ['termina una persona', 'toy-race', hiddenRace, [person('Ana'), robot('Robo'), person('Beto')], 'human'],
    ['termina un bot', 'toy-race', hiddenRace, [person('Ana'), person('Beto'), robot('Robo')], 'bot'],
  ])('%s: solo el resultado; cada persona abre su propia vista sin controles', (_label, gameId, make, seats, last) => {
    const { module, probe } = make();
    render(appOf([module]));
    startGame(seats);
    let rendersBeforeLastMove = 0;
    let applied = 0;
    while (!finished()) {
      expect(applied).toBeLessThan(100);
      const renders = probe.props.length;
      step();
      if (finished()) rendersBeforeLastMove = renders;
      applied = probe.applied.length;
    }
    const finisher = Number(probe.applied.at(-1)!.player.slice(1)) - 1;
    expect(seats[finisher]!.kind, `semilla ${SEED}: quién hace la última jugada`).toBe(last);

    const nothingPrivate = () => {
      expect(heading(/^(Ganó|Empate)/)).not.toBeNull();
      expect(board()).toBeNull();
      expect(heading(/^Desde el último turno de /)).toBeNull();
      expect(heading(/^Pasa el dispositivo a /)).toBeNull();
      expect(lastMoveLine()).toBeNull();
      expect(document.documentElement.outerHTML).not.toContain('CARTA[');
    };
    nothingPrivate();
    expect(
      probe.props.slice(rendersBeforeLastMove).filter((p) => p.legalMoves.length === 0 && (p.view as { log: unknown[] }).log.length === (probe.state as { log: unknown[] }).log.length),
      'el tablero se dibujó con la partida ya terminada',
    ).toEqual([]);

    const humans = seats.filter((s) => s.kind === 'human');
    const group = within(screen.getByRole('group', { name: 'Tableros finales' }));
    const buttons = group.getAllByRole('button', { name: /^Ver el tablero final como / });
    expect(buttons.map((b) => b.textContent)).toEqual(humans.map((s) => `Ver el tablero final como ${s.name}`));

    for (const human of humans) {
      const id = `p${seats.indexOf(human) + 1}`;
      const before = probe.props.length;
      click(`Ver el tablero final como ${human.name}`);
      expect(viewerId()).toBe(id);
      expect(group.getByRole('button', { name: `Ocultar el tablero de ${human.name}` })).toBeTruthy();
      expect(moveButtons()).toHaveLength(0);
      const shown = probe.props.slice(before);
      expect(shown.length).toBeGreaterThan(0);
      for (const props of shown) {
        expect(props.viewer).toBe(id);
        expect(props.legalMoves).toEqual([]);
        expect(props.view).toMatchObject(viewOf(probe, id, gameId));
      }
      // Llamar a onMove desde el tablero final no cambia nada.
      (shown.at(-1)!.onMove as (move: object) => void)({ type: 'walk' });
      expect(probe.applied).toHaveLength(applied);
      expect(document.activeElement).not.toBe(document.body);
    }
    // Volver a ocultar la última vista deja otra vez solo el resultado.
    click(`Ocultar el tablero de ${humans.at(-1)!.name}`);
    nothingPrivate();
  });

  it('con una sola persona el final muestra su tablero sin botones de relevo', () => {
    const { module } = cardsModule();
    render(appOf([module]));
    startGame([person('Ana'), robot('Robo')]);
    playToEnd();
    expect(viewerId()).toBe('p1');
    expect(screen.queryByRole('button', { name: /tablero final/ })).toBeNull();
  });
});

describe('foco perdido', () => {
  it.each(['persona', 'bot'])('se recupera sin desplazar la página (tras jugar: %s)', (who) => {
    const { module } = raceModule();
    render(appOf([module]));
    startGame([person('Ana'), robot('Robo')]);
    const focus = vi.spyOn(HTMLElement.prototype, 'focus');
    const status = screen.getByRole('status');
    if (who === 'persona') {
      // El botón pulsado desaparece: la pantalla sigue siendo la misma.
      const button = moveButtons()[0]!;
      button.focus();
      focus.mockClear();
      fireEvent.click(button);
    } else {
      step();
      (document.activeElement as HTMLElement).blur();
      expect(document.activeElement).toBe(document.body);
      focus.mockClear();
      tick();
    }
    expect(document.activeElement).toBe(status);
    expect(focus.mock.contexts).toContain(status);
    expect(focus.mock.calls).toEqual([[{ preventScroll: true }]]);
  });
});
