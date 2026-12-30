// El tablero de Pasa la fuente, solo, con vistas sacadas de las reglas. Las citas (R#) son de
// docs/juegos/fuente.md. Los puntos esperados se calculan aquí desde la especificación.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Seat } from '../../../engine';
import { LanguageProvider } from '../../../i18n';
import { DISH_TYPE, fuenteGame, scoreTables, type Card, type CardKind, type FuenteMove, type FuenteState } from '..';
import { cardTexts } from '../content';
import { FuenteBoard } from '../ui/FuenteBoard';
import { alterHidden, makeState, pickAll } from './helpers';

let reduced = false;
beforeEach(() => {
  vi.useFakeTimers();
  reduced = false;
  vi.stubGlobal('matchMedia', () => ({ matches: reduced }));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const SEED = 907;
const NAMES = ['Ana', 'Beto', 'Caro', 'Dani', 'Eli'];
const seatsFor = (n: number): Seat[] =>
  NAMES.slice(0, n).map((name, i) => ({ id: `p${i + 1}`, name, kind: 'human' }));
const names = cardTexts.es;
const wait = (ms = 400) => act(() => void vi.advanceTimersByTime(ms));

/** Todos los que faltan toman su primera carta. */
function cycle(state: FuenteState): FuenteState {
  const round = state.log.length;
  while (state.log.length === round && !fuenteGame.result(state)) {
    const player = fuenteGame.activePlayers(state)[0]!;
    state = fuenteGame.applyMove(state, player, fuenteGame.legalMoves(state, player)[0]!);
  }
  return state;
}
const start = (n: number, seed = SEED) => fuenteGame.setup(seatsFor(n).map((s) => s.id), seed);
function after(n: number, cycles: number, seed = SEED) {
  let state = start(n, seed);
  for (let i = 0; i < cycles; i++) state = cycle(state);
  return state;
}
const picksPerRound = (n: number) => (n <= 3 ? 7 : 6);

function board(state: FuenteState, seats: Seat[], viewer = 'p1', onMove = vi.fn(), legal = true) {
  return (
    <LanguageProvider>
      <FuenteBoard
        view={fuenteGame.viewFor(state, viewer)}
        viewer={viewer}
        seats={seats}
        legalMoves={legal ? fuenteGame.legalMoves(state, viewer) : []}
        onMove={onMove}
      />
    </LanguageProvider>
  );
}

const region = (name: string) => screen.getByRole('region', { name });
const hand = () => within(region('Tu fuente')).getAllByRole('button');
const takeButton = () => screen.getByRole('button', { name: /^Tomar / });
const has = (text: string | RegExp) => screen.queryByText(text) !== null;

/** Puntos de ronda de cada jugador según R13 a R19. */
function oracle(players: string[], tables: Record<string, Card[]>) {
  const pieces = players.map((p) =>
    tables[p]!.reduce((s, c) => s + (c.kind === 'maki2' ? 2 : c.kind === 'maki3' ? 3 : 0), 0),
  );
  const top = Math.max(...pieces);
  const firsts = pieces.filter((x) => x === top).length;
  const next = Math.max(0, ...pieces.filter((x) => x < top));
  return Object.fromEntries(
    players.map((p, i) => {
      const n = (kind: string) => tables[p]!.filter((c) => c.kind === kind).length;
      let maki = 0;
      if (top > 0 && pieces[i] === top) maki = firsts === 1 ? 8 : 4;
      else if (players.length >= 3 && firsts === 1 && next > 0 && pieces[i] === next)
        maki = pieces.filter((x) => x === next).length === 1 ? 4 : 2;
      const others = [n('nigiri'), n('soySauce'), n('maki2') + n('maki3'),
        n('shrimpTempura') + n('vegetableTempura'), n('pufferfish'), n('mochi')].filter(Boolean).length;
      const puffer = n('pufferfish') === 0 ? 0 : n('pufferfish') === 1 ? 5 : -n('pufferfish');
      return [p, {
        pieces: pieces[i]!,
        points: 2 * n('nigiri') + 2 * n('soySauce') * n('nigiri') +
          8 * Math.min(n('shrimpTempura'), n('vegetableTempura')) + maki +
          (n('ginger') ? others : 0) + puffer,
      }];
    }),
  );
}

describe('seleccionar y confirmar (R7)', () => {
  it('tocar un plato solo lo selecciona; "Tomar" envía la jugada con su id', () => {
    const state = start(3);
    const onMove = vi.fn();
    render(board(state, seatsFor(3), 'p1', onMove));
    const cards = state.hands.p1!;
    expect(hand().map((b) => b.textContent)).toEqual(cards.map((c) => names[c.kind].name));
    const idle = screen.getByRole('button', { name: 'Tomar plato' });
    expect(idle.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(idle);
    expect(onMove).not.toHaveBeenCalled();
    fireEvent.click(hand()[2]!);
    expect(hand().map((b) => b.getAttribute('aria-pressed'))).toEqual(cards.map((_, i) => String(i === 2)));
    expect(takeButton().textContent).toBe(`Tomar ${names[cards[2]!.kind].name}`);
    expect(region('Tu fuente').parentElement!.textContent).toContain(names[cards[2]!.kind].rule);
    fireEvent.click(hand()[3]!);
    expect(onMove).not.toHaveBeenCalled();
    fireEvent.click(takeButton());
    expect(onMove.mock.calls).toEqual([[{ type: 'pick', card: cards[3]!.id }]]);
  });

  it('seleccionar y tomar enseguida juega; la segunda pulsación justo después se ignora', () => {
    const onMove = vi.fn();
    render(board(start(2), seatsFor(2), 'p1', onMove));
    fireEvent.click(hand()[0]!);
    fireEvent.click(takeButton());
    expect(onMove).toHaveBeenCalledTimes(1);
    fireEvent.click(takeButton());
    fireEvent.click(hand()[1]!);
    fireEvent.click(takeButton());
    expect(onMove).toHaveBeenCalledTimes(1);
    expect(hand()[1]!.getAttribute('aria-pressed')).toBe('false');
  });

  it('sin jugadas (eligen los bots) deja mirar pero no tomar', () => {
    const onMove = vi.fn();
    render(board(start(3), seatsFor(3), 'p1', onMove, false));
    expect(has('Aún no puedes tomar: eligen primero los bots.')).toBe(true);
    fireEvent.click(hand()[0]!);
    expect(takeButton().getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(takeButton());
    expect(onMove).not.toHaveBeenCalled();
  });

  it('tras elegir: sin botón de tomar, marca y no se puede cambiar (R7)', () => {
    let state = start(3);
    const chosen = state.hands.p1![1]!;
    state = fuenteGame.applyMove(state, 'p1', { type: 'pick', card: chosen.id });
    render(board(state, seatsFor(3)));
    expect(screen.queryByRole('button', { name: /^Tomar/ })).toBeNull();
    expect(has(`Elegiste ${names[chosen.kind].name}.`)).toBe(true);
    expect(hand()[1]!.textContent).toContain('Elegido');
    expect(hand().map((b) => b.getAttribute('aria-disabled'))).toEqual(hand().map((_, i) => String(i !== 1)));
    fireEvent.click(hand()[0]!);
    expect(hand()[0]!.getAttribute('aria-pressed')).toBe('false');
    expect(hand()[1]!.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('status').textContent).toBe('Ya eligieron: Ana. Falta: Beto y Caro.');
  });
});

describe('puntos mostrados (R13 a R19)', () => {
  it.each([2, 3, 4, 5])('%i jugadores: impacto de cada plato y "Ronda" de cada mesa', (n) => {
    const seats = seatsFor(n);
    for (let seed = 1; seed <= 4; seed++) {
      let state = start(n, seed);
      for (let c = 0; c < picksPerRound(n); c++) {
        const view = render(board(state, seats));
        const context = `semilla ${seed}, ${n} jugadores, elección ${c + 1}`;
        const now = oracle(state.players, state.tables);
        for (const seat of seats) {
          const area = seat.id === 'p1' ? region('Tu mesa') : screen.getByRole('listitem', { name: `Mesa de ${seat.name}` });
          expect(area.textContent, context).toContain(`Ronda: ${now[seat.id]!.points}Maki: ${now[seat.id]!.pieces}`);
        }
        const cards = state.hands.p1!;
        cards.forEach((card, i) => {
          fireEvent.click(hand()[i]!);
          if (cards.length === 2) {
            // Última elección: en vez de "si terminara ahora", un total por cada carta posible.
            expect(document.body.textContent, context).not.toContain('Si la ronda terminara ahora');
            const giver = state.players[(state.round === 2 ? 1 : n - 1) % n]!;
            const incoming = [...new Map(state.hands[giver]!.map((c) => [c.kind, c])).values()];
            const rows = [...view.container.querySelectorAll('[class*="compare"] li')];
            const want = incoming.map((next) => {
              const tables = { ...state.tables, p1: [...state.tables.p1!, card, next] };
              const points = oracle(state.players, tables).p1!.points;
              expect(scoreTables(state.players, tables).p1!.roundPoints, context).toBe(points);
              const unit = Math.abs(points) === 1 ? 'punto' : 'puntos';
              return `Con ${names[next.kind].name}: ${points} ${unit}`;
            });
            expect(rows.map((row) => row.textContent).sort(), `${context}, ${card.kind}`).toEqual(want.sort());
            expect(document.body.textContent).toContain(`Si tomas ${names[card.kind].name}, la ronda queda en:`);
            return;
          }
          const then = oracle(state.players, { ...state.tables, p1: [...state.tables.p1!, card] }).p1!.points;
          const delta = then - now.p1!.points;
          const unit = Math.abs(then) === 1 ? 'punto' : 'puntos';
          expect(document.body.textContent, `${context}, ${card.kind}`).toContain(
            `Si la ronda terminara ahora: de ${now.p1!.points} a ${then} ${unit} (${delta > 0 ? '+' : ''}${delta}).`,
          );
        });
        view.unmount();
        state = cycle(state);
      }
    }
  });
});

describe('teclado', () => {
  it('las flechas recorren la fuente, también entre filas, sin salirse', () => {
    // jsdom no coloca nada: se simulan filas de 3.
    vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(function (this: HTMLElement) {
      const list = this.parentElement!;
      return Math.floor([...list.children].indexOf(this) / 3) * 100;
    });
    render(board(start(2), seatsFor(2)));
    const at = () => hand().indexOf(document.activeElement as HTMLElement);
    hand()[0]!.focus();
    for (const [key, index] of [['ArrowLeft', 0], ['ArrowRight', 1], ['ArrowDown', 4], ['ArrowDown', 7], ['ArrowDown', 7], ['ArrowUp', 4], ['ArrowLeft', 3], ['ArrowUp', 0]] as const) {
      fireEvent.keyDown(document.activeElement!, { key });
      expect(at(), `${key} hasta ${index}`).toBe(index);
    }
    expect(hand().every((b) => b.tagName === 'BUTTON')).toBe(true);
  });

  it('dejar Enter apretado no repite en los platos ni en "Tomar"', () => {
    render(board(start(2), seatsFor(2)));
    for (const button of [hand()[0]!, screen.getByRole('button', { name: 'Tomar plato' })]) {
      expect(fireEvent.keyDown(button, { key: 'Enter', repeat: true })).toBe(false);
      expect(fireEvent.keyDown(button, { key: 'Enter' })).toBe(true);
    }
  });

  it('tras tomar, el foco pasa a "Seguir" y, al cerrarlo, a la fuente nueva', () => {
    const seats = seatsFor(2);
    function Live() {
      const [state, setState] = useState(() => after(2, 6));
      const move = (pick: FuenteMove) => setState(cycle(fuenteGame.applyMove(state, 'p1', pick)));
      return board(state, seats, 'p1', vi.fn(move));
    }
    render(<Live />);
    fireEvent.click(hand()[0]!);
    takeButton().focus();
    fireEvent.click(takeButton());
    const proceed = screen.getByRole('button', { name: 'Seguir' });
    expect(document.activeElement, 'al resumen').toBe(proceed);
    wait();
    fireEvent.click(proceed);
    expect(document.activeElement, 'a la fuente nueva').toBe(hand()[0]);
  });
});

describe('mesas (R8, R31)', () => {
  it('propia con sus filas; ajenas en el orden en que siguen y sin fuentes', () => {
    const state = after(4, 3);
    const seats = seatsFor(4);
    render(board(state, seats, 'p3'));
    expect(within(region('Las otras mesas')).getAllByRole('listitem', { name: /^Mesa de/ }).map((li) => li.getAttribute('aria-label'))).toEqual([
      'Mesa de Dani', 'Mesa de Ana', 'Mesa de Beto',
    ]);
    for (const seat of seats.filter((s) => s.id !== 'p3')) {
      const area = screen.getByRole('listitem', { name: `Mesa de ${seat.name}` });
      const table = state.tables[seat.id]!;
      const titles = [...area.querySelectorAll('li[title]')].map((li) => li.textContent);
      const expected = [...new Set(table.map((c) => c.kind))].map((kind) => {
        const count = table.filter((c) => c.kind === kind).length;
        return `×${count}${names[kind].name} ×${count}`;
      });
      expect(titles.sort()).toEqual(expected.sort());
    }
    expect(region('Tu mesa').querySelectorAll('[data-dish]').length).toBeGreaterThan(0);
    expect(within(region('Tu fuente')).getAllByRole('button').map((b) => b.textContent)).toEqual(
      state.hands.p3!.map((c) => names[c.kind].name),
    );
  });

  it('al empezar la mesa propia dice que no hay platos', () => {
    render(board(start(2), seatsFor(2)));
    expect(region('Tu mesa').textContent).toContain('Sin platos todavía.');
    expect(region('Lo último que se tomó').textContent).toContain('—');
  });
});

describe('sentido del paso (R9, R10)', () => {
  it.each([2, 3, 4, 5])('%i jugadores: destinatario y origen en cada ronda', (n) => {
    const seats = seatsFor(n);
    for (let round = 1; round <= 3; round++) {
      const state = after(n, (round - 1) * picksPerRound(n));
      expect(state.round).toBe(round);
      const step = round === 2 ? -1 : 1;
      seats.forEach((seat, i) => {
        const view = render(board(state, seats, seat.id));
        const to = seats[(i + step + n) % n]!;
        const from = seats[(i - step + n) % n]!;
        expect(has(`Pasas a ${to.name}`), `ronda ${round}, ${seat.name}`).toBe(true);
        expect(has(`Recibes de ${from.name}`), `ronda ${round}, ${seat.name}`).toBe(true);
        expect(has(`Ronda ${round} de 3`)).toBe(true);
        expect(has(`Quedan ${picksPerRound(n)} elecciones`)).toBe(true);
        // Lo anunciado es lo que pasa de verdad.
        const kept = state.hands[seat.id]!.slice(1).map((c) => c.id);
        expect(cycle(state).hands[to.id]!.map((c) => c.id)).toEqual(kept);
        view.unmount();
      });
    }
    const almost = after(n, picksPerRound(n) - 1);
    render(board(almost, seats));
    expect(has('Queda 1 elección')).toBe(true);
  });
});

describe('resumen de ronda (R33)', () => {
  // El mismo título aparece en la consulta posterior: el resumen abierto es el que tiene "Seguir".
  const summary = () => screen.queryByRole('button', { name: 'Seguir' });
  const state = () => after(3, 7);

  it('sale antes de elegir en la ronda 2, con la mesa de cada quien, y "Seguir" lo cierra', () => {
    const s = state();
    render(board(s, seatsFor(3)));
    const event = s.log.find((e) => e.type === 'roundScored')!;
    if (event.type !== 'roundScored') throw new Error();
    const area = region('Fin de la ronda 1');
    for (const [i, name] of NAMES.slice(0, 3).entries()) {
      const r = event.results[`p${i + 1}`]!;
      expect(area.textContent).toContain(`${name}${r.roundPoints > 0 ? '+' : ''}${r.roundPoints} en la ronda, ${r.total} en total`);
    }
    expect(screen.queryByRole('region', { name: 'Tu fuente' })).toBeNull();
    expect(screen.queryByText('Puntos de rondas anteriores')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Seguir' }));
    expect(summary()).toBeNull();
    expect(hand()).toHaveLength(8);
    // La segunda pulsación justo después de cerrar no selecciona nada.
    fireEvent.click(hand()[0]!);
    expect(hand()[0]!.getAttribute('aria-pressed')).toBe('false');
    wait();
    fireEvent.click(hand()[0]!);
    expect(hand()[0]!.getAttribute('aria-pressed')).toBe('true');
    // Consulta posterior.
    const history = screen.getByText('Puntos de rondas anteriores').closest('details')!;
    expect(history.textContent).toContain('Fin de la ronda 1');
    expect(history.querySelectorAll('h4')).toHaveLength(3);
  });

  it('no vuelve al montar de nuevo; sí para otra persona y en otra partida', () => {
    const s = state();
    const seats = seatsFor(3);
    const first = render(board(s, seats));
    first.unmount();
    const again = render(board(s, seats));
    expect(summary(), 'sin pulsar Seguir sigue saliendo').not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Seguir' }));
    again.unmount();
    const third = render(board(s, seats));
    expect(summary()).toBeNull();
    third.unmount();
    const other = render(board(s, seats, 'p2'));
    expect(summary()).not.toBeNull();
    other.unmount();
    render(board(s, seatsFor(3)));
    expect(summary()).not.toBeNull();
  });

  it('a media ronda no sale', () => {
    render(board(after(3, 8), seatsFor(3)));
    expect(screen.queryByRole('button', { name: 'Seguir' })).toBeNull();
    expect(screen.getByText('Puntos de rondas anteriores')).toBeTruthy();
  });
});

describe('desglose final (R21, R23)', () => {
  it.each([2, 3, 4, 5])('%i jugadores: rondas, mochis y total cuadran', (n) => {
    const state = after(n, picksPerRound(n) * 3);
    expect(fuenteGame.result(state)).not.toBeNull();
    render(board(state, seatsFor(n)));
    const rows = within(within(region('Puntuación final')).getByRole('table')).getAllByRole('row');
    expect(rows[0]!.textContent).toBe('JugadorR1R2R3MochiTotal');
    expect(rows).toHaveLength(n + 1);
    rows.slice(1).forEach((row, i) => {
      const id = `p${i + 1}`;
      // La celda de mochi lleva debajo cuántos fueron: solo se lee el número principal.
      const cells = [...row.querySelectorAll('td')].map((td) => Number(td.firstChild!.textContent));
      expect(cells).toHaveLength(5);
      const [r1, r2, r3, mochi, total] = cells as [number, number, number, number, number];
      expect(r1 + r2 + r3 + mochi, `semilla ${SEED}, ${id}`).toBe(total);
      expect(total).toBe(fuenteGame.result(state)!.scores![id]);
      const count = state.mochis[id]!;
      expect(row.textContent).toContain(count === 1 ? '1 mochi' : `${count} mochis`);
    });
    for (const gone of ['Tu fuente', 'Tu mesa', 'Las otras mesas', 'Lo último que se tomó']) {
      expect(screen.queryByRole('region', { name: gone })).toBeNull();
    }
    expect(screen.queryByText(/^Pasas a/)).toBeNull();
    // La ronda 3 se ve entera y las anteriores se pueden consultar.
    expect(region('Puntuación final').textContent).toContain('Fin de la ronda 3');
    const history = screen.getByText('Puntos de rondas anteriores').closest('details')!;
    expect([...history.querySelectorAll('h3')].map((h) => h.textContent)).toEqual(['Fin de la ronda 1', 'Fin de la ronda 2']);
  });
});

describe('idioma', () => {
  const SPANISH = /fuente|mesa|ronda|tomar|plato|elec|falta|Pasas|Recibes|Seguir|puntos|jengibre|salsa|verdura|Elegi|Jugador/i;

  it.each([0, 3, 7, 21])('en inglés, tras %i elecciones no queda texto en español', (cycles) => {
    localStorage.setItem('web-juegos:language', 'en');
    const { container } = render(board(after(3, cycles), seatsFor(3)));
    const card = container.querySelector<HTMLElement>('button[aria-pressed]');
    if (card) fireEvent.click(card);
    expect(container.textContent).not.toMatch(SPANISH);
    expect(container.innerHTML.replace(/class="[^"]*"|id="[^"]*"|aria-labelledby="[^"]*"/g, '')).not.toMatch(SPANISH);
  });
});

describe('animación (900 ms)', () => {
  const animated = (container: HTMLElement) => container.querySelectorAll('[class*="pop"], [class*="from"]').length;

  it.each([false, true])('movimiento reducido: %s', (less) => {
    reduced = less;
    const seats = seatsFor(3);
    const view = render(board(start(3), seats));
    expect(animated(view.container)).toBe(0);
    view.rerender(board(after(3, 1), seats));
    if (less) expect(animated(view.container)).toBe(0);
    else expect(animated(view.container)).toBeGreaterThan(0);
    wait(900);
    expect(animated(view.container)).toBe(0);
  });

  it('no se repite al montar de nuevo', () => {
    const seats = seatsFor(3);
    const view = render(board(start(3), seats));
    view.rerender(board(after(3, 1), seats));
    view.unmount();
    const again = render(board(after(3, 1), seats));
    expect(animated(again.container)).toBe(0);
  });
});

describe('última carta automática (R11)', () => {
  const LABELS = {
    es: {
      pick: 'Última elección:',
      auto: 'Última carta, automática:',
      alone: '(1 carta llegó sola)',
      two: 'Última elección. Después te llegará sola una de estas dos:',
      one: 'Última elección. Después te llegará sola:',
      or: 'o',
      compare: (dish: string) => `Si tomas ${dish}, la ronda queda en:`,
      ifNow: 'Si la ronda terminara ahora',
    },
    en: {
      pick: 'Last pick:',
      auto: 'Automatic last card:',
      alone: '(1 card came on its own)',
      two: 'Last pick. After it, one of these two comes to you on its own:',
      one: 'Last pick. After it, this comes to you on its own:',
      or: 'or',
      compare: (dish: string) => `If you take ${dish}, your round would be:`,
      ifNow: 'If the round ended now',
    },
  };
  type Language = keyof typeof LABELS;

  /** Estado a mano con los ids p1, p2... de este archivo; con `codes`, cada quien ya tomó. */
  function lastPickState(hands: string[], codes?: string[]): FuenteState {
    const start = makeState({ hands });
    const state = codes ? pickAll(start, codes) : start;
    let text = JSON.stringify(state);
    state.players.forEach((id, i) => (text = text.replaceAll(`"${id}"`, `"p${i + 1}"`)));
    return JSON.parse(text) as FuenteState;
  }

  /** Las dos últimas cartas de cada ronda según el registro. */
  function lastTwo(state: FuenteState) {
    return state.log.flatMap((entry, i) => {
      if (entry.type !== 'lastCards') return [];
      const revealed = state.log[i - 1]!;
      if (revealed.type !== 'revealed') throw new Error('sin "revealed" antes de "lastCards"');
      return [{ picked: revealed.cards, auto: entry.cards }];
    });
  }

  /** La sección de cada persona en el desglose muestra SUS dos cartas y marca una sola fila. */
  function checkBreakdown(
    root: HTMLElement,
    state: FuenteState,
    round: number,
    context: string,
    language: Language = 'es',
  ) {
    const labels = LABELS[language];
    const cards = lastTwo(state)[round - 1]!;
    const sections = [...root.querySelectorAll('h4')].map((h) => h.closest('section')!);
    expect(sections, context).toHaveLength(state.players.length);
    state.players.forEach((player, i) => {
      const section = sections[i]!;
      const where = `${context}, ronda ${round}, ${NAMES[i]}`;
      expect(section.querySelector('h4')!.textContent, where).toContain(NAMES[i]);
      for (const [label, kind] of [
        [labels.pick, cards.picked[player]!.kind],
        [labels.auto, cards.auto[player]!.kind],
      ] as const) {
        const lines = [...section.querySelectorAll('p')].filter((p) =>
          p.textContent!.startsWith(label),
        );
        expect(lines, `${where}: ${label}`).toHaveLength(1);
        expect(lines[0]!.textContent, where).toBe(`${label}${cardTexts[language][kind].name}`);
        expect(lines[0]!.querySelector('[data-dish]')!.getAttribute('data-dish'), where).toBe(kind);
      }
      const marked = [...section.querySelectorAll('li')].filter((li) =>
        li.textContent!.includes(labels.alone),
      );
      expect(marked, `${where}: filas marcadas`).toHaveLength(1);
      const kinds = [...marked[0]!.querySelectorAll('[data-dish]')].map(
        (node) => node.getAttribute('data-dish') as CardKind,
      );
      expect(kinds, where).toContain(cards.auto[player]!.kind);
      for (const kind of kinds) {
        expect(DISH_TYPE[kind], where).toBe(DISH_TYPE[cards.auto[player]!.kind]);
      }
    });
  }

  const summaryOf = (round: number) => region(`Fin de la ronda ${round}`);
  const rowsWith = (root: Element, kind: CardKind) =>
    [...root.querySelectorAll('li')].filter((li) => li.querySelector(`[data-dish="${kind}"]`));
  const sectionOf = (root: HTMLElement, i: number) =>
    root.querySelectorAll('h4')[i]!.closest('section')!;

  it('pez globo en la última elección y otro que llega solo: ×2, con nota y −2 puntos (R11, R19)', () => {
    const state = lastPickState(['G N', 'N G'], ['G', 'N']);
    render(board(state, seatsFor(2)));
    const summary = summaryOf(1);
    checkBreakdown(summary, state, 1, 'dos peces globo');
    const ana = sectionOf(summary, 0);
    expect(ana.textContent).toContain('Última elección:Pez globo');
    expect(ana.textContent).toContain('Última carta, automática:Pez globo');
    const rows = rowsWith(ana, 'pufferfish').filter((li) => li.textContent!.includes('×2'));
    expect(rows).toHaveLength(1);
    expect(rows[0]!.textContent).toBe('Pez globo ×2 (1 carta llegó sola)-2 puntos');
    expect(ana.querySelector('h4')!.textContent).toContain('-2 en la ronda, -2 en total');
  });

  it.each([
    ['nigiri', 'N'],
    ['salsa', 'S'],
    ['maki de 2', 'M2'],
    ['maki de 3', 'M3'],
    ['tempura de langostino', 'TL'],
    ['tempura de verdura', 'TV'],
    ['jengibre', 'J'],
    ['mochi', 'Mo'],
  ])('llega solo %s: la nota va en su fila y no en la del pez globo', (_name, code) => {
    // Ana toma pez globo; Beto toma nigiri y le pasa a Ana la carta que queda.
    const state = lastPickState(['G N', `N ${code}`], ['G', 'N']);
    render(board(state, seatsFor(2)));
    const summary = summaryOf(1);
    checkBreakdown(summary, state, 1, code);
    const puffer = rowsWith(sectionOf(summary, 0), 'pufferfish');
    expect(puffer).toHaveLength(1);
    expect(puffer[0]!.textContent).toBe('Pez globo ×15 puntos');
  });

  it.each([
    ['tempura', 'TL', 'TV', 'shrimpTempura'],
    ['maki', 'M2', 'M3', 'maki3'],
  ] as const)('%s con las dos clases: una sola nota en la fila común', (_n, first, second, kind) => {
    const state = lastPickState([`${first} N`, `N ${second}`], [first, 'N']);
    render(board(state, seatsFor(2)));
    const rows = rowsWith(sectionOf(summaryOf(1), 0), kind);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.querySelectorAll('[data-dish]')).toHaveLength(2);
    expect(rows[0]!.textContent!.split('(1 carta llegó sola)')).toHaveLength(2);
  });

  it.each([2, 3, 4, 5])(
    '%i jugadores: resumen, final e historial usan las cartas de cada ronda y persona',
    (n) => {
      const picks = picksPerRound(n);
      for (let seed = 1; seed <= 3; seed++) {
        const context = `semilla ${seed}, ${n} jugadores`;
        const seats = seatsFor(n);
        for (const round of [1, 2]) {
          const state = after(n, round * picks, seed);
          const view = render(board(state, seats));
          checkBreakdown(summaryOf(round), state, round, `${context}, resumen`);
          // Al cerrarlo quedan en la consulta las rondas ya jugadas.
          fireEvent.click(screen.getByRole('button', { name: 'Seguir' }));
          const history = [...view.container.querySelectorAll<HTMLElement>('details > section')];
          expect(history, context).toHaveLength(round);
          history.forEach((section, i) =>
            checkBreakdown(section, state, i + 1, `${context}, historial`),
          );
          view.unmount();
        }
        const state = after(n, 3 * picks, seed);
        const view = render(board(state, seats));
        checkBreakdown(region('Puntuación final'), state, 3, `${context}, final`);
        const history = [...view.container.querySelectorAll<HTMLElement>('details > section')];
        expect(history, context).toHaveLength(2);
        history.forEach((section, i) =>
          checkBreakdown(section, state, i + 1, `${context}, historial final`),
        );
        view.unmount();
      }
    },
    120_000,
  );

  /** Aviso con las cartas posibles, comparación y descripción del botón: solo con 2 cartas. */
  function checkWarning(state: FuenteState, size: number, language: Language, context: string) {
    const labels = LABELS[language];
    const view = render(board(state, seatsFor(state.players.length)));
    const last = size === 2;
    const options = fuenteGame.viewFor(state, 'p1').lastCardOptions;
    const unique = [...new Set(options ?? [])];
    const title = unique.length === 1 ? labels.one : labels.two;
    const text = () => view.container.textContent!;
    const warning = () => {
      expect(text().includes(title), `${context}: aviso`).toBe(last);
      expect(text().includes(unique.length === 1 ? labels.two : labels.one), context).toBe(false);
      const box = view.container.querySelector('[class*="warning"]')!;
      expect(
        [...box.querySelectorAll('[data-dish]')].map((n) => n.getAttribute('data-dish')),
        context,
      ).toEqual(unique);
      const named = unique.map((kind) => cardTexts[language][kind].name);
      expect(box.textContent, context).toBe(last ? title + named.join(` ${labels.or} `) : '');
    };
    const cards = () => view.container.querySelectorAll<HTMLElement>('button[aria-pressed]');
    expect(cards(), context).toHaveLength(size);
    warning();
    expect(view.container.querySelector('[class*="compare"]'), context).toBeNull();
    cards().forEach((card) => {
      fireEvent.click(card);
      warning();
      expect(text().includes(labels.ifNow), `${context}: si terminara ahora`).toBe(!last);
      const compare = view.container.querySelector('[class*="compare"]');
      expect(compare !== null, context).toBe(last);
      if (compare) {
        const name = card.textContent!;
        expect(compare.querySelector('p')!.textContent).toBe(labels.compare(name));
        expect(compare.querySelectorAll('li')).toHaveLength(unique.length);
        expect(compare.closest('[aria-live]'), `${context}: fuera de regiones vivas`).toBeNull();
      }
    });
    const take = view.container.querySelector('button[data-take]')!;
    const ids = take.getAttribute('aria-describedby');
    if (last) {
      const described = ids!.split(' ').map((id) => document.getElementById(id)!.textContent);
      expect(described, context).toHaveLength(2);
      expect(described[0]).toContain(title);
    } else expect(ids, context).toBeNull();
    view.unmount();
  }

  const WARNING_CASES = (['es', 'en'] as const).flatMap((language) =>
    [2, 3, 4, 5].map((n) => [language, n] as const),
  );

  it.each(WARNING_CASES)(
    '%s, %i jugadores: el aviso sale solo en la última elección de cada ronda',
    (language, n) => {
      localStorage.setItem('web-juegos:language', language);
      const picks = picksPerRound(n);
      // En cada ronda: al empezar, tras una elección, con 3 cartas y con 2.
      const moments = [0, picks, 2 * picks].flatMap((r) => [r, r + 1, r + picks - 2, r + picks - 1]);
      for (const cycles of moments) {
        const state = after(n, cycles);
        // Al empezar las rondas 2 y 3 sale antes el resumen: se comprueba aparte.
        if (cycles > 0 && cycles % picks === 0) {
          const view = render(board(state, seatsFor(n)));
          expect(view.container.textContent).not.toContain(LABELS[language].two);
          expect(view.container.textContent).not.toContain(LABELS[language].one);
          view.unmount();
          continue;
        }
        checkWarning(state, state.hands.p1!.length, language, `${n} jugadores, ${cycles}`);
      }
      const view = render(board(after(n, 3 * picks), seatsFor(n)));
      expect(view.container.textContent).not.toContain(LABELS[language].two);
      view.unmount();
    },
  );

  it.each(['es', 'en'] as const)('%s: con dos cartas iguales se muestra un solo plato', (language) => {
    localStorage.setItem('web-juegos:language', language);
    checkWarning(lastPickState(['N S', 'G G']), 2, language, 'iguales');
  });

  const htmlOf = (state: FuenteState) => {
    const view = render(board(state, seatsFor(state.players.length)));
    const html = () => view.container.innerHTML.replace(/_r_\w+_|«r\w+»|:r\w+:/g, 'ID');
    const seen = [html()];
    const cards = view.container.querySelectorAll<HTMLElement>('button[aria-pressed]');
    cards.forEach((card) => {
      fireEvent.click(card);
      seen.push(html());
    });
    view.unmount();
    return seen;
  };

  it.each([2, 3, 4, 5])(
    '%i jugadores: el HTML de la última elección no depende de cuál carta va a llegar',
    (n) => {
      // La persona 1 recibe la fuente de la última de la mesa (R9, ronda 1).
      const build = (incoming: string) =>
        lastPickState(['G N', ...Array<string>(n - 2).fill('S J'), incoming]);
      for (const [one, other] of [['G N', 'N G'], ['Mo M3', 'M3 Mo'], ['TL TV', 'TV TL']]) {
        const reference = htmlOf(build(one!));
        expect(reference.at(-1)).toContain('Si tomas ');
        expect(htmlOf(build(other!)), other).toEqual(reference);
        // Ya eligió: cualquiera de las dos.
        const last = `p${n}`;
        for (const move of fuenteGame.legalMoves(build(one!), last)) {
          expect(htmlOf(fuenteGame.applyMove(build(one!), last, move))).toEqual(
            htmlOf(fuenteGame.applyMove(build(one!), last, fuenteGame.legalMoves(build(one!), last)[0]!)),
          );
        }
      }
      for (let seed = 1; seed <= 4; seed++) {
        const state = after(n, picksPerRound(n) - 1, seed);
        const altered = alterHidden(structuredClone(state), 'p1');
        expect(htmlOf(altered), `semilla ${seed}`).toEqual(htmlOf(state));
      }
    },
  );

  it('en inglés: resumen con la nota y las dos cartas', () => {
    localStorage.setItem('web-juegos:language', 'en');
    const state = lastPickState(['G N', 'N G'], ['G', 'N']);
    render(board(state, seatsFor(2)));
    const summary = region('End of round 1');
    checkBreakdown(summary, state, 1, 'inglés', 'en');
    expect(sectionOf(summary, 0).textContent).toContain('Pufferfish ×2 (1 card came on its own)-2 points');
  });
});
