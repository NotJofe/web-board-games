// El tablero de Vitral, solo, con vistas sacadas de las reglas. Las citas (R#) son de
// docs/juegos/vitral.md. Lo que anuncia la pantalla se compara con lo que hace applyMove.
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Seat } from '../../../engine';
import { LanguageProvider } from '../../../i18n';
import { vitralGame } from '..';
import type { GlassColor, VitralMove, VitralState } from '../types';
import { VitralBoard } from '../ui/VitralBoard';
import { events, makeState, NAMES, ORDER, PENALTY, play, seeded } from './helpers';

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const wait = (ms = 450) => act(() => void vi.advanceTimersByTime(ms));
const seatsFor = (state: VitralState): Seat[] =>
  state.players.map((id) => ({ id, name: id[0]!.toUpperCase() + id.slice(1), kind: 'human' }));

interface HarnessProps {
  start: VitralState;
  seats: Seat[];
  onMove: (move: VitralMove, next: VitralState) => void;
  /** Jugador cuya vista se muestra; si falta, quien tiene el turno. */
  viewer?: string | undefined;
}
function Harness({ start, seats, onMove, viewer }: HarnessProps) {
  const [state, setState] = useState(start);
  const who = viewer ?? state.current ?? state.players[0]!;
  return (
    <VitralBoard
      view={vitralGame.viewFor(state, who)}
      viewer={who}
      seats={seats}
      legalMoves={vitralGame.legalMoves(state, who)}
      onMove={(move) => {
        const next = vitralGame.applyMove(state, who, move);
        onMove(move, next);
        setState(next);
      }}
    />
  );
}
function mount(state: VitralState, viewer?: string) {
  const onMove = vi.fn<HarnessProps['onMove']>();
  const seats = seatsFor(state);
  const ui = render(
    <LanguageProvider>
      <Harness start={state} seats={seats} onMove={onMove} viewer={viewer} />
    </LanguageProvider>,
  );
  return { ...ui, onMove, seats };
}

const q = <T extends Element = HTMLElement>(selector: string) => [...document.querySelectorAll<T & HTMLElement>(selector)];
const colorOf = (node: Element) => node.querySelector('[data-glass]')!.getAttribute('data-glass') as GlassColor;
/** Botones de vidrio: los de cada bandeja y los del mesón, con su fuente y color. */
function pickers() {
  const trays = q('[role="group"]').flatMap((group, source) =>
    [...group.querySelectorAll<HTMLElement>('button[aria-pressed]')].map((button) => ({
      source: source as number | 'center',
      color: colorOf(button),
      button,
    })),
  );
  const center = q('button[aria-pressed]')
    .filter((b) => !b.closest('[role="group"]'))
    .map((button) => ({ source: 'center' as const, color: colorOf(button), button }));
  return [...trays, ...center];
}
const picker = (source: number | 'center', color: GlassColor) => {
  const found = pickers().find((p) => p.source === source && p.color === color);
  if (!found) throw new Error(`no hay botón para ${color} en ${source}`);
  return found.button;
};
/** Las 5 filas y el cajón del taller propio. */
const workshop = () => q('section[aria-label^="Taller de "] button, section[aria-label$="\'s workshop"] button');
const rowButton = (row: number) => workshop()[row]!;
const drawer = () => workshop()[5]!;
const status = () => document.querySelector('[role="status"]')!.textContent;
const cancelButton = () => q('button').find((b) => /^(Cancelar|Cancel)$/.test(b.textContent!)) ?? null;
const label = (node: Element) => node.getAttribute('aria-label')!;

const sample = () => makeState({ trays: ['A2 E2', 'M4', 'Q1 P1 A1 E1'], boards: [{ rows: ['', 'E1'], wall: 'F3C2' }, {}] });

describe('elegir color y fila', () => {
  it('hay un botón por cada fuente y color de las jugadas legales (R11, R19)', () => {
    const state = makeState({ trays: ['A2 E2', '', 'M4'], center: 'Q2 P1' });
    mount(state);
    expect(pickers().map((p) => `${p.source}:${p.color}`)).toEqual([
      '0:amber', '0:emerald', '2:amethyst', 'center:quartz', 'center:pearl',
    ]);
    for (const { button } of pickers()) expect(label(button)).toBeTruthy();
    expect(label(picker(0, 'amber'))).toMatch(/2 .*bandeja 1/i);
    expect(label(picker('center', 'quartz'))).toMatch(/2 .*mesón/i);
  });

  it('dos toques juegan justo la jugada elegida', () => {
    const { onMove } = mount(sample());
    fireEvent.click(picker(0, 'emerald'), { detail: 1 });
    expect(picker(0, 'emerald').getAttribute('aria-pressed')).toBe('true');
    expect(onMove).not.toHaveBeenCalled();
    fireEvent.click(rowButton(1), { detail: 1 });
    expect(onMove.mock.calls.map((c) => c[0])).toEqual([{ type: 'take', source: 0, color: 'emerald', row: 1 }]);
  });

  it('tocar cualquier vidrio de un color en la bandeja elige todos los de ese color (R12)', () => {
    const { onMove } = mount(sample());
    const copies = q('[role="group"]')[1]!.querySelectorAll('[data-glass="amethyst"]');
    expect(copies).toHaveLength(4);
    fireEvent.click(copies[3]!);
    expect(picker(1, 'amethyst').getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(rowButton(3));
    expect(onMove.mock.calls[0]![0]).toEqual({ type: 'take', source: 1, color: 'amethyst', row: 3 });
  });

  it('con ratón, tocar la 2.ª copia de un color no mueve el foco al destino; con teclado sí', () => {
    mount(sample());
    const copy = q('[role="group"]')[1]!.querySelectorAll('[data-glass="amethyst"]')[1]!;
    fireEvent.click(copy, { detail: 1 });
    expect(picker(1, 'amethyst').getAttribute('aria-pressed')).toBe('true');
    expect(document.activeElement).toBe(picker(1, 'amethyst'));
    expect(workshop()).not.toContain(document.activeElement);
    fireEvent.click(picker(1, 'amethyst'), { detail: 1 }); // quita la selección
    // Con teclado (Enter o espacio llegan como clic sin puntero).
    fireEvent.click(picker(1, 'amethyst'), { detail: 0 });
    expect(workshop()).toContain(document.activeElement);
    expect(document.activeElement!.getAttribute('aria-disabled')).toBe('false');
  });

  it('el cajón se puede elegir aunque haya filas (R17)', () => {
    const { onMove } = mount(sample());
    fireEvent.click(picker(1, 'amethyst'), { detail: 1 });
    fireEvent.click(drawer(), { detail: 1 });
    expect(onMove.mock.calls[0]![0]).toEqual({ type: 'take', source: 1, color: 'amethyst', row: null });
  });

  it('sin elegir vidrio, tocar una fila no juega y lo dice', () => {
    const { onMove } = mount(sample());
    const before = status();
    fireEvent.click(rowButton(0));
    fireEvent.click(drawer());
    expect(onMove).not.toHaveBeenCalled();
    expect(status()).not.toBe(before);
  });

  it('las filas no permitidas se anuncian con su motivo y no juegan (R15)', () => {
    const state = makeState({ trays: ['A2'], boards: [{ rows: ['A1', '', 'E1'], wall: 'F4C5' }] });
    const { onMove } = mount(state);
    fireEvent.click(picker(0, 'amber'));
    const reasons: [number, RegExp][] = [
      [0, /llena/],
      [2, /esmeralda/],
      [3, /ventanal/],
    ];
    for (const [row, reason] of reasons) {
      expect(rowButton(row).getAttribute('aria-disabled'), `fila ${row + 1}`).toBe('true');
      expect(label(rowButton(row)).split('. ').at(-1), `fila ${row + 1}`).toMatch(reason);
      fireEvent.click(rowButton(row));
      expect(status(), `fila ${row + 1}`).toMatch(reason);
    }
    expect(onMove).not.toHaveBeenCalled();
  });

  it('un segundo toque inmediato no hace la jugada siguiente', () => {
    const { onMove } = mount(sample());
    fireEvent.click(picker(0, 'emerald'));
    fireEvent.click(rowButton(1));
    fireEvent.click(picker(1, 'amethyst'));
    fireEvent.click(drawer());
    expect(onMove).toHaveBeenCalledTimes(1);
    wait();
    fireEvent.click(picker(1, 'amethyst'));
    fireEvent.click(drawer());
    expect(onMove).toHaveBeenCalledTimes(2);
  });
});

/** Lo que dice una consecuencia escrita en español. */
function read(text: string) {
  const number = (pattern: RegExp) => Number(text.match(pattern)?.[1] ?? 0);
  return {
    placed: number(/Entran? (\d+)/),
    broken: number(/se rompen? (\d+)/),
    discarded: number(/(\d+) van? al horno/),
    key: /llave/.test(text),
    cost: number(/resta (\d+)/),
  };
}

describe('consecuencias anunciadas iguales a las de applyMove (R14, R16, R18, R25)', () => {
  function check(state: VitralState, context: string) {
    mount(state);
    const player = state.current!;
    const board = state.boards[player]!;
    const legal = vitralGame.legalMoves(state, player);
    for (const { source, color } of pickers()) {
      fireEvent.click(picker(source, color));
      const options = legal.filter((m) => m.source === source && m.color === color);
      for (const row of [0, 1, 2, 3, 4, null]) {
        const where = `${context}, ${color} de ${source}, fila ${row}`;
        const button = row === null ? drawer() : rowButton(row);
        const move = options.find((m) => m.row === row);
        expect(button.getAttribute('aria-disabled'), where).toBe(String(!move));
        if (!move) continue;
        const took = events(vitralGame.applyMove(state, player, move).log, 'took').at(-1)!;
        const slots = took.broken + (took.key && board.broken.length < 7 ? 1 : 0);
        // La consecuencia es la única parte de la etiqueta separada con "·" (o una sola).
        const parts = label(button).split('. ');
        const text = parts.find((p) => /^(Entran? |No entra|se rompen? |\d+ van? al horno)/.test(p))!;
        expect(text, `${where}: ${label(button)}`).toBeDefined();
        expect(read(text), `${where}: ${text}`).toEqual({
          placed: took.placed,
          broken: took.broken,
          discarded: took.discarded,
          key: took.key,
          cost: PENALTY[board.broken.length + slots]! - PENALTY[board.broken.length]!,
        });
      }
      fireEvent.click(picker(source, color));
    }
    cleanup();
  }

  it('cajón casi lleno, llave, fila a medias y desborde', () => {
    for (const broken of ['', 'AAAAA', 'AAAAAA', 'AAAAAAA']) {
      check(
        makeState({ trays: ['A1'], center: 'E4 M3', boards: [{ rows: ['', 'E1', '', 'M2'], broken }] }),
        `cajón ${broken.length}`,
      );
    }
  });

  it.each([2, 3, 4])(
    '%i jugadores: posiciones de una partida (semilla 11)',
    (players) => {
      const random = seeded(11);
      let state = vitralGame.setup(NAMES.slice(0, players), 11);
      for (let step = 0; step < 40; step++) {
        if (step % 9 === 4) check(state, `semilla 11, ${players} jugadores, jugada ${step}`);
        const legal = vitralGame.legalMoves(state, state.current!);
        state = vitralGame.applyMove(state, state.current!, legal[Math.floor(random() * legal.length)]!);
      }
    },
    20_000,
  );
});

describe('cancelar, teclado y foco', () => {
  const cancels: [string, () => void][] = [
    ['con el botón', () => fireEvent.click(cancelButton()!)],
    ['repitiendo el toque', () => fireEvent.click(picker(0, 'emerald'))],
    ['con Escape', () => fireEvent.keyDown(window, { key: 'Escape' })],
  ];
  it.each(cancels)('cancela %s sin jugar', (_how, cancel) => {
    const { onMove } = mount(sample());
    const before = status();
    fireEvent.click(picker(0, 'emerald'));
    expect(status()).not.toBe(before);
    cancel();
    expect(q('[aria-pressed="true"]')).toHaveLength(0);
    expect(cancelButton()).toBeNull();
    expect(status()).toBe(before);
    expect(rowButton(1).getAttribute('aria-disabled')).toBe('true');
    expect(onMove).not.toHaveBeenCalled();
  });

  it('todos los controles del tablero son botones que se pueden enfocar', () => {
    mount(sample());
    for (const button of [...pickers().map((p) => p.button), ...workshop()]) {
      expect(button.tagName).toBe('BUTTON');
      expect(button.getAttribute('tabindex')).not.toBe('-1');
      expect(button.hasAttribute('disabled')).toBe(false);
    }
  });

  it('con teclado el foco va a un destino, y al cancelar vuelve al vidrio', () => {
    mount(sample());
    picker(0, 'emerald').focus();
    fireEvent.click(picker(0, 'emerald'), { detail: 0 });
    expect(workshop()).toContain(document.activeElement);
    expect(document.activeElement!.getAttribute('aria-disabled')).toBe('false');
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(document.activeElement).toBe(picker(0, 'emerald'));
  });

  it('tras jugar con teclado, el foco vuelve a los vidrios y no al body', () => {
    mount(sample());
    picker(0, 'emerald').focus();
    fireEvent.click(picker(0, 'emerald'), { detail: 0 });
    fireEvent.click(document.activeElement!, { detail: 0 });
    expect(document.activeElement).not.toBe(document.body);
    expect(pickers().map((p) => p.button)).toContain(document.activeElement);
  });

  it('Enter mantenido no repite', () => {
    mount(sample());
    expect(fireEvent.keyDown(picker(0, 'emerald'), { key: 'Enter', repeat: true })).toBe(false);
    expect(fireEvent.keyDown(rowButton(0), { key: 'Enter', repeat: true })).toBe(false);
    expect(fireEvent.keyDown(drawer(), { key: 'Enter', repeat: true })).toBe(false);
    expect(fireEvent.keyDown(picker(0, 'emerald'), { key: 'Enter' })).toBe(true);
  });
});

describe('fuera de turno', () => {
  it('no se puede elegir ni colocar cuando juega otra persona (R35)', () => {
    const { onMove } = mount(sample(), 'beto');
    expect(status()).toBe('');
    for (const { button } of pickers()) {
      expect(button.getAttribute('aria-disabled')).toBe('true');
      fireEvent.click(button);
    }
    expect(q('[aria-pressed="true"]')).toHaveLength(0);
    for (const button of workshop()) fireEvent.click(button);
    expect(onMove).not.toHaveBeenCalled();
  });
});

const summaryRoot = () => q('section[aria-labelledby]');
function closing() {
  return play(
    makeState({ trays: ['Q1'], boards: [{ rows: ['M1', 'P2', 'E3'], score: 4, broken: 'KAAA' }, { rows: ['A1'] }] }),
    0,
    'Q',
    4,
  );
}

describe('resumen de ronda y final', () => {
  it('muestra vidrios montados, puntos, roturas y total de cada persona, y se cierra', () => {
    const state = closing();
    const { rerender, seats } = mount(state);
    const [summary] = summaryRoot();
    const text = summary!.textContent!;
    for (const entry of events(state.log, 'roundScored')) {
      expect(text).toContain(`Total ${entry.score}`);
      // Los ceros se escriben sin signo.
      expect(text).toMatch(entry.gained ? new RegExp(`Montaje \\+${entry.gained}`) : /Montaje 0/);
      expect(text).toMatch(entry.penalty ? new RegExp(`Roturas −${entry.penalty}`) : /Sin roturas/);
    }
    for (const tile of events(state.log, 'tiled')) {
      expect(text).toContain(`en la fila ${tile.row + 1}: +${tile.points}`);
    }
    const proceed = summary!.querySelector('button')!;
    proceed.focus();
    fireEvent.click(proceed);
    expect(summaryRoot()).toHaveLength(0);
    expect(document.activeElement).not.toBe(document.body);
    // Volver a montar el tablero de la misma partida no lo repite.
    rerender(<div />);
    rerender(
      <LanguageProvider>
        <Harness start={state} seats={seats} onMove={() => {}} />
      </LanguageProvider>,
    );
    expect(summaryRoot()).toHaveLength(0);
  });

  it('jugar con el resumen abierto también lo cierra', () => {
    const { onMove } = mount(closing());
    expect(summaryRoot()).toHaveLength(1);
    const { source, color } = pickers()[0]!;
    fireEvent.click(picker(source, color));
    fireEvent.click(drawer());
    expect(onMove).toHaveBeenCalledTimes(1);
    expect(summaryRoot()).toHaveLength(0);
  });

  it.each([
    ['row', { boards: [{ wall: 'F1C2 F1C3 F1C4 F1C5 F2C1 F3C1 F4C1 F5C1', rows: ['A1'] }, {}] }, /fila/],
    ['roundLimit', { boards: [{ rows: ['A1'] }, {}], round: 10 }, /ronda 10/],
  ])('final por %s: causa y bonificaciones de cada persona (R29, R30)', (_reason, setup, reason) => {
    const state = play(makeState({ ...setup, trays: ['Q1'] }), 0, 'Q', 3);
    expect(vitralGame.result(state)).not.toBeNull();
    const { seats } = mount(state);
    expect(document.body.textContent).toMatch(reason);
    const rows = q('table tbody tr');
    const bonuses = events(state.log, 'bonus');
    expect(rows).toHaveLength(bonuses.length);
    rows.forEach((row, i) => {
      const bonus = bonuses[i]!;
      expect(row.querySelector('th')!.textContent).toContain(seats[i]!.name);
      expect([...row.querySelectorAll('td')].map((td) => td.textContent)).toEqual(
        [bonus.rows, bonus.columns, bonus.colors, bonus.points > 0 ? `+${bonus.points}` : 0, bonus.score].map(String),
      );
    });
    // Los encabezados dicen cuánto vale cada bonificación.
    expect(q('table thead th').map((th) => th.textContent!.match(/\d+/)?.[0]).filter(Boolean)).toEqual(['2', '7', '10']);
    // Ya no queda nada que jugar.
    expect(pickers()).toHaveLength(0);
    expect(cancelButton()).toBeNull();
  });
});

describe('la tarjeta del rival', () => {
  const others = () => document.querySelector('section[aria-label="Los otros talleres"]')!.textContent!;

  it.each<[string, Parameters<typeof makeState>[0], number | null, RegExp[]]>([
    ['una fila con sobrante', { trays: ['A3', 'E1'] }, 1, [/a la fila 2/, /1 rota(?!s)/]],
    ['varios rotos', { trays: ['A4', 'E1'] }, 0, [/a la fila 1/, /3 rotas/]],
    ['todo al cajón', { trays: ['A3', 'E1'] }, null, [/3 ámbar/, /al cajón/]],
    ['desborde al horno', { trays: ['A4', 'E1'], boards: [{}, { broken: 'QQQQQQ' }] }, 0, [/1 rota(?!s)/, /2 .*horno/]],
  ])('dice lo que se rompió: %s', (_name, setup, row, expected) => {
    const state = play(makeState({ ...setup, current: 'beto' }), 0, 'A', row);
    mount(state, 'ana');
    for (const pattern of expected) expect(others()).toMatch(pattern);
    if (row !== null && !setup!.boards) expect(others()).not.toMatch(/horno/);
  });

  it('sin roturas no las menciona', () => {
    mount(play(makeState({ trays: ['A2', 'E1'], current: 'beto' }), 0, 'A', 1), 'ana');
    expect(others()).toMatch(/a la fila 2/);
    expect(others()).not.toMatch(/rota|horno/);
  });
});

describe('información pública e idioma', () => {
  it('el saco y el horno muestran las cantidades de cada color (R37)', () => {
    const state = makeState({ trays: ['A4'], kiln: 'E3 P2' });
    mount(state);
    const lists = q('details ul');
    expect(lists).toHaveLength(2);
    [state.bag, state.kiln].forEach((glass, i) => {
      expect([...lists[i]!.querySelectorAll('li')].map((li) => Number(li.textContent!.match(/\d+/)![0]))).toEqual(
        ORDER.map((c) => glass[c]),
      );
    });
  });

  it('en inglés no queda texto en español, tampoco en etiquetas ni en el final', () => {
    localStorage.setItem('web-juegos:language', 'en');
    const spanish = /Bandeja|Mesón|Taller|Banco|Ventanal|Cajón|Elegir|Fila|Seguir|Ronda|Puntos|horno|llave|Vacía|vidrio|Ámbar|Esmeralda|Amatista|Cuarzo|Perla/i;
    const html = () =>
      (document.body.textContent ?? '') + q('[aria-label], [title]').map((n) => `${label(n) ?? ''} ${n.getAttribute('title') ?? ''}`).join(' ');
    mount(makeState({ trays: ['A2 E2'], center: 'M3', boards: [{ rows: ['', 'E1'], broken: 'KQ' }], keyHolder: 'ana' }));
    fireEvent.click(picker(0, 'emerald'));
    expect(html()).not.toMatch(spanish);
    cleanup();
    mount(closing());
    expect(html()).not.toMatch(spanish);
    cleanup();
    mount(play(makeState({ trays: ['Q1'], round: 10 }), 0, 'Q', 4));
    expect(html()).not.toMatch(spanish);
  });
});
