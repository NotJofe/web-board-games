// Módulos de juego de prueba (sobre los juguetes del motor) y utilidades para manejar la App.
import { act, fireEvent, screen, within } from '@testing-library/react';
import { StrictMode } from 'react';
import { expect, vi } from 'vitest';
import type { BoardProps, GameContent, AnyGameModule } from '../../games/registry';
import type { Seat } from '../../engine';
import type { Language, Localized } from '../../i18n';
import { cards, type CardLog, type CardState } from '../../engine/__tests__/toyCards';
import { race, raceGame, type RaceLog, type RaceState } from '../../engine/__tests__/toyRace';
import { App } from '../App';

export const RACE_KEY = 'web-juegos:match:toy-race';
export const CARDS_KEY = 'web-juegos:match:toy-cards';

export interface Probe {
  /** Último estado producido por las reglas. */
  state: unknown;
  /** Jugadas aplicadas, en orden. */
  applied: { player: string; move: object }[];
  /** Todas las props que recibió el tablero. */
  props: BoardProps<never, never>[];
  breakSetup: boolean;
  breakApply: boolean;
  breakBot: boolean;
  invalidBot: boolean;
  breakBoard: boolean;
  breakDescribe: boolean;
}

/** Reglas y estado de la última partida creada o jugada con los módulos de prueba. */
let latest: { result(state: object): unknown; state: object } | null = null;
export const gameOver = () => latest !== null && latest.result(latest.state) !== null;

const newProbe = (): Probe => ({
  state: null,
  applied: [],
  props: [],
  breakSetup: false,
  breakApply: false,
  breakBot: false,
  invalidBot: false,
  breakBoard: false,
  breakDescribe: false,
});

const content = (name: string): Localized<GameContent> => ({
  es: {
    name,
    description: `Descripción de ${name}`,
    goal: `Objetivo de ${name}`,
    manual: [{ title: `Sección de ${name}`, paragraphs: [`Párrafo de ${name}`] }],
  },
  en: {
    name: `${name} (en)`,
    description: `Description of ${name}`,
    goal: `Goal of ${name}`,
    manual: [{ title: `Section of ${name}`, paragraphs: [`Paragraph of ${name}`] }],
  },
});

const nameOf = (seats: readonly Seat[], id: string) => seats.find((s) => s.id === id)?.name ?? id;

function spied(module: AnyGameModule, probe: Probe): AnyGameModule {
  const { definition, bots } = module.entry;
  const bot = (inner: typeof bots.normal): typeof bots.normal => ({
    chooseMove(view, moves, random) {
      if (probe.breakBot) throw new Error('bot roto');
      if (probe.invalidBot) return { type: 'nada' };
      return inner.chooseMove(view, moves, random);
    },
  });
  return {
    ...module,
    entry: {
      definition: {
        ...definition,
        setup(players, seed) {
          if (probe.breakSetup) throw new Error('setup roto');
          const state = definition.setup(players, seed);
          probe.state = state;
          latest = { result: (s) => definition.result(s), state };
          return state;
        },
        applyMove(state, player, move) {
          if (probe.breakApply) throw new Error('applyMove roto');
          const next = definition.applyMove(state, player, move);
          probe.state = next;
          latest = { result: (s) => definition.result(s), state: next };
          probe.applied.push({ player, move });
          return next;
        },
      },
      bots: { normal: bot(bots.normal), ...(bots.easy && { easy: bot(bots.easy) }) },
    },
    Board(props) {
      if (probe.breakBoard) throw new Error('tablero roto');
      probe.props.push(props as unknown as BoardProps<never, never>);
      return module.Board(props);
    },
    describeEvent(event, seats, viewer, language) {
      if (probe.breakDescribe) throw new Error('describeEvent roto');
      return module.describeEvent(event, seats, viewer, language);
    },
  };
}

function label(move: object): string {
  const m = move as { type: string; card?: number };
  return m.card === undefined ? m.type : `elegir CARTA[${m.card}]`;
}

function ToyBoard({ view, viewer, legalMoves, onMove }: BoardProps<unknown, object>) {
  const { hand } = view as { hand?: number[] };
  return (
    <div data-testid="board" data-viewer={viewer}>
      {hand?.map((card) => <span key={card}>CARTA[{card}]</span>)}
      {legalMoves.map((move) => (
        <button key={JSON.stringify(move)} type="button" onClick={() => onMove(move)}>
          {label(move)}
        </button>
      ))}
    </div>
  );
}

export function raceModule(
  probe = newProbe(),
  limits?: { min: number; max: number },
  /** Declara información oculta: un juego por turnos donde un bot puede hacer la última jugada. */
  hidden = false,
) {
  const module: AnyGameModule = {
    entry: {
      ...race,
      definition: {
        ...raceGame,
        hasHiddenInfo: hidden,
        ...(limits && { minPlayers: limits.min, maxPlayers: limits.max }),
      },
    },
    content: content('Carrera de prueba'),
    Board: ToyBoard,
    describeEvent(event: object, seats: readonly Seat[], _viewer: string, language: Language) {
      const e = event as RaceLog;
      const verb = language === 'en' ? 'advanced' : 'avanzó';
      return `${nameOf(seats, e.player)} ${verb} ${e.steps}.`;
    },
  };
  return { module: spied(module, probe), probe };
}

export function cardsModule(probe = newProbe()) {
  const module: AnyGameModule = {
    entry: cards,
    content: content('Cartas de prueba'),
    Board: ToyBoard,
    describeEvent(event: object, seats: readonly Seat[], _viewer: string, language: Language) {
      const e = event as CardLog;
      const en = language === 'en';
      if (e.type === 'revealed') {
        return `${en ? 'Revealed' : 'Revelado'} ${Object.entries(e.choices)
          .map(([id, card]) => `${nameOf(seats, id)}=${card}`)
          .join(' ')}.`;
      }
      if (e.type === 'dealt') {
        const dealt = e.cards?.map((c) => `CARTA[${c}]`).join(' ') ?? (en ? 'cards' : 'cartas');
        return `${nameOf(seats, e.player)} ${en ? 'received' : 'recibió'} ${dealt}.`;
      }
      const chosen = e.card === null ? (en ? 'a card' : 'una carta') : `CARTA[${e.card}]`;
      return `${nameOf(seats, e.player)} ${en ? 'chose' : 'eligió'} ${chosen}.`;
    },
  };
  return { module: spied(module, probe), probe };
}

export const raceState = (probe: Probe) => probe.state as RaceState;
export const cardState = (probe: Probe) => probe.state as CardState;

/** Fija las semillas que dará `newSeed()`: `seed`, `seed + 1`, ... */
export function fixSeeds(seed: number) {
  let next = seed;
  vi.spyOn(globalThis.crypto, 'getRandomValues').mockImplementation((array) => {
    (array as Uint32Array)[0] = next++;
    return array;
  });
}

export const appOf = (games: readonly AnyGameModule[], strict = false) =>
  strict ? (
    <StrictMode>
      <App games={games} />
    </StrictMode>
  ) : (
    <App games={games} />
  );

export const click = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole('button', { name }));

export const tick = (ms = 1100) => act(() => void vi.advanceTimersByTime(ms));

export const heading = (name: string | RegExp) => screen.queryByRole('heading', { name });
// Las consultas de cada paso van directas al DOM: `*ByRole` recorre y calcula la
// accesibilidad de todo el documento, y en las partidas completas era lo más caro.
const buttonsIn = (root: ParentNode | null) => [...(root?.querySelectorAll('button') ?? [])];
const buttonByText = (text: RegExp) =>
  buttonsIn(document).find((button) => text.test(button.textContent ?? '')) ?? null;
export const turnText = () => document.querySelector('[role="status"]')!.textContent;
export const board = () => document.querySelector<HTMLElement>('section[aria-label="Tablero"]');
export const moveButtons = (): HTMLElement[] => buttonsIn(board());
export const passButton = () => buttonByText(/^Soy .*, mostrar mi turno$/);
export const finished = () => buttonByText(/^Revancha$/) !== null;
export const summaryItems = () => {
  const title = screen.getByRole('heading', { name: /^Desde el último turno de / });
  return within(title.parentElement!)
    .queryAllByRole('listitem')
    .map((li) => li.textContent);
};

export interface SeatSetup {
  name: string;
  kind: 'human' | 'bot';
  level?: 'easy' | 'normal';
}
export const person = (name: string): SeatSetup => ({ name, kind: 'human' });
export const robot = (name: string, level?: 'easy' | 'normal'): SeatSetup => ({
  name,
  kind: 'bot',
  level,
});

export function configure(seats: SeatSetup[]) {
  const count = screen.queryByRole('group', { name: 'Número de jugadores' });
  if (count) fireEvent.click(within(count).getByRole('radio', { name: String(seats.length) }));
  seats.forEach((seat, index) => {
    const group = within(screen.getByRole('group', { name: `Puesto ${index + 1}` }));
    fireEvent.click(group.getByRole('radio', { name: seat.kind === 'human' ? 'Persona' : 'Bot' }));
    fireEvent.change(group.getByRole('textbox', { name: 'Nombre' }), {
      target: { value: seat.name },
    });
    if (seat.level) {
      fireEvent.change(group.getByRole('combobox', { name: 'Dificultad' }), {
        target: { value: seat.level },
      });
    }
  });
}

export function startGame(seats: SeatSetup[]) {
  click('Nueva partida');
  configure(seats);
  click('Empezar partida');
}

/** Una acción: confirmar el relevo, jugar el primer control o esperar al bot. */
export function actOnce(pick: (buttons: HTMLElement[]) => HTMLElement = (b) => b[0]!) {
  const pass = passButton();
  if (pass) fireEvent.click(pass);
  else if (moveButtons().length > 0) fireEvent.click(pick(moveButtons()));
  else tick();
}

/**
 * Una acción y, si con ella terminó la partida con el tablero a la vista, la pausa antes del
 * resultado (table-ending.test.tsx la comprueba al detalle). No aplica ninguna jugada más.
 */
export function step(pick?: (buttons: HTMLElement[]) => HTMLElement) {
  actOnce(pick);
  if (gameOver() && !finished()) {
    tick();
    expect(finished(), 'el resultado no apareció tras la pausa').toBe(true);
  }
}

export function playToEnd(afterStep: () => void = () => {}, limit = 300) {
  for (let i = 0; !finished(); i++) {
    expect(i, 'la partida no terminó en la interfaz').toBeLessThan(limit);
    step();
    afterStep();
  }
}
