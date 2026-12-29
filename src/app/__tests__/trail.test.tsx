// Camino animado y entradas de la portada, con observadores y medidas simulados.
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { planFor } from '../trailRoute';
import { appOf, cardsModule, raceModule } from './toyUi';

const HEIGHT = 3000;
/** Cuatro fichas de siempre y dos más (puestos 4 y 5) que empiezan en la parte baja. */
const PIECES = 6;
/** Un golpe del reloj mueve una ficha; cada una se mueve cada 1,8 s. */
const TICK = 1800 / PIECES;

let width = 1440;
let gamesHeight = 1600;

/** Medidas como las de Catalog.module.css para `width`. */
function boxes() {
  const { mode, cell } = planFor(width);
  const content = Math.min(width, 1024) - 40;
  const right = (width + content) / 2;
  const left = mode === 'stack' ? right - content : right - 5 * cell;
  const bottom = 68 + (mode === 'stack' ? 3 : 7) * cell;
  const top = bottom + cell / 2;
  return { slot: [left, right, 68, bottom] as const, games: [0, width, top, top + gamesHeight] as const };
}

let scrollY = 0;
let hidden = false;
let reduced = false;
let motionListeners: (() => void)[] = [];
let resizers: { disconnected: boolean }[] = [];
let watchers: Watcher[] = [];

class Resizer {
  disconnected = false;
  constructor() {
    resizers.push(this);
  }
  observe() {}
  unobserve() {}
  disconnect() {
    this.disconnected = true;
  }
}

class Watcher {
  items = new Set<Element>();
  callback: IntersectionObserverCallback;
  constructor(callback: IntersectionObserverCallback) {
    this.callback = callback;
    watchers.push(this);
  }
  observe(item: Element) {
    this.items.add(item);
  }
  unobserve(item: Element) {
    this.items.delete(item);
  }
  disconnect() {
    this.items.clear();
  }
  see(targets: Element[], isIntersecting = true) {
    act(() => {
      this.callback(
        targets.map((target) => ({ target, isIntersecting }) as IntersectionObserverEntry),
        this as unknown as IntersectionObserver,
      );
    });
  }
}

const rect = (left: number, right: number, top: number, bottom: number) =>
  ({ left, right, top: top - scrollY, bottom: bottom - scrollY }) as DOMRect;

beforeEach(() => {
  scrollY = 0;
  hidden = false;
  reduced = false;
  motionListeners = [];
  resizers = [];
  watchers = [];
  width = 1440;
  gamesHeight = 1600;
  vi.useFakeTimers();
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockImplementation(() => width);
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(HEIGHT);
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    switch (this.getAttribute('data-trail')) {
      case 'slot':
        return rect(...boxes().slot);
      case 'games':
        return rect(...boxes().games);
      default:
        return rect(0, width, 0, HEIGHT);
    }
  });
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  delete (document as { hidden?: boolean }).hidden;
});

function observers() {
  vi.stubGlobal('ResizeObserver', Resizer);
  vi.stubGlobal('IntersectionObserver', Watcher);
  vi.stubGlobal('matchMedia', () => ({
    get matches() {
      return reduced;
    },
    addEventListener: (_type: string, listener: () => void) => motionListeners.push(listener),
    removeEventListener: () => {},
  }));
}

const list = () => [raceModule().module, cardsModule().module];
const tick = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
const trail = () => screen.getByRole('main').querySelector(':scope > div > svg')!;
const tiles = () => [...trail().querySelectorAll('rect')];
const pieces = () =>
  [...trail().querySelectorAll<SVGGElement>('[data-shape]')].map((piece) => `${piece.style.transform} ${piece.style.opacity}`);
const items = () => [...document.querySelectorAll<HTMLElement>('[data-deal-item]')];
const deals = () => items().map((item) => item.dataset.deal);
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const pauseButton = () => screen.queryByRole('button', { name: /(Pausar|Reanudar) animación/ });
const placing = () => tiles().filter((tile) => /placing/.test(tile.getAttribute('class')!)).length;

/** Cuántas fichas cambiaron de sitio en `ms`. */
function moved(ms: number) {
  const before = pieces();
  tick(ms);
  return pieces().filter((place, i) => place !== before[i]).length;
}

describe('camino animado', () => {
  beforeEach(observers);

  it('dibuja casillas y seis fichas, que avanzan de una en una tras la entrada', () => {
    render(appOf(list()));
    expect(tiles().length).toBeGreaterThan(20);
    expect(pieces()).toHaveLength(PIECES);
    expect(trail().getAttribute('aria-hidden')).toBe('true');
    expect(placing()).toBe(tiles().length);
    expect(moved(1499), 'se movieron durante la entrada').toBe(0);
    tick(1);
    expect(placing()).toBe(0);
    expect(moved(TICK - 1)).toBe(0);
    expect(moved(1)).toBe(1);
    expect(moved(1800 - TICK)).toBe(PIECES - 1);
  });

  it('pausar las detiene y reanudar las mueve', () => {
    render(appOf(list()));
    tick(1500);
    tick(900);
    click('Pausar animación');
    expect(moved(10_000)).toBe(0);
    click('Reanudar animación');
    expect(moved(1800)).toBe(PIECES);
  });

  it('se detienen con la pestaña oculta y al salir de la ventana', () => {
    render(appOf(list()));
    tick(1500);
    for (const [away, back] of [
      [() => (hidden = true), () => (hidden = false)],
      [() => (scrollY = 50_000), () => (scrollY = 0)],
    ] as const) {
      const notify = () =>
        act(() => {
          document.dispatchEvent(new Event('visibilitychange'));
          window.dispatchEvent(new Event('scroll'));
        });
      away();
      notify();
      expect(moved(10_000)).toBe(0);
      back();
      notify();
      expect(moved(1800)).toBe(PIECES);
    }
  });

  it('con movimiento reducido no hay botón, ni avance, ni entradas', () => {
    reduced = true;
    render(appOf(list()));
    expect(pieces()).toHaveLength(PIECES);
    expect(pauseButton()).toBeNull();
    expect(placing()).toBe(0);
    expect(moved(20_000)).toBe(0);
    expect(deals().every((deal) => deal === undefined)).toBe(true);
    expect(watchers).toHaveLength(0);
  });

  it('pedir menos movimiento con la web abierta detiene las fichas y quita el botón', () => {
    render(appOf(list()));
    tick(1500);
    reduced = true;
    act(() => motionListeners.forEach((listener) => listener()));
    expect(pauseButton()).toBeNull();
    expect(moved(10_000)).toBe(0);
  });

  it('al salir de la portada no quedan temporizadores ni observadores', () => {
    const view = render(appOf(list()));
    tick(3000);
    view.unmount();
    expect(vi.getTimerCount()).toBe(0);
    expect(resizers.length).toBeGreaterThan(0);
    expect(resizers.every((r) => r.disconnected)).toBe(true);
  });
});

describe('seis fichas', () => {
  beforeEach(observers);

  const visible = () =>
    [...trail().querySelectorAll<SVGGElement>('[data-shape]')]
      .filter((piece) => piece.style.opacity !== '0')
      .map((piece) => piece.style.transform);
  const y = (transform: string) => Number(/,\s*([\d.-]+)px/.exec(transform)![1]);
  const cases = [320, 390, 768, 832, 1024, 1232, 1440, 2560].flatMap((w) =>
    [900, 1600, 4000].map((h) => [w, h] as const),
  );

  it.each(cases)('ancho %i, juegos %i: alguna arranca en la sección y nunca comparten casilla', (w, h) => {
    width = w;
    gamesHeight = h;
    render(appOf(list()));
    expect(pieces()).toHaveLength(PIECES);
    const top = boxes().games[2];
    expect(visible().filter((place) => y(place) > top).length, 'ninguna en la sección de juegos').toBeGreaterThan(0);
    expect(new Set(pieces().map((p) => p)).size).toBe(PIECES);
    tick(1500);
    // Una vuelta completa: cada ficha recorre las casillas más la salida.
    const steps = (tiles().length + 1) * PIECES;
    for (let step = 0; step <= steps; step++) {
      const now = visible();
      expect(new Set(now).size, `paso ${step}: dos fichas en ${now.join(' | ')}`).toBe(now.length);
      tick(TICK);
    }
  });
});

describe('entradas', () => {
  beforeEach(observers);

  it('las tarjetas esperan y entran en orden al verse', () => {
    render(appOf(list()));
    const all = items();
    expect(all.length).toBeGreaterThan(2);
    expect(deals()).toEqual(all.map(() => 'waiting'));
    const watcher = watchers.at(-1)!;
    watcher.see([all[0]!], false);
    expect(all[0]!.dataset.deal).toBe('waiting');
    watcher.see([all[0]!, all[1]!]);
    expect(deals().slice(0, 3)).toEqual(['in', 'in', 'waiting']);
    expect([all[0], all[1]].map((item) => item!.style.getPropertyValue('--order'))).toEqual(['0', '1']);
    expect(watcher.items.has(all[0]!)).toBe(false);
  });

  it('una tarjeta que ya entró no repite la entrada al recibir y perder el foco', () => {
    render(appOf(list()));
    const [first, second] = items();
    const watcher = watchers.at(-1)!;
    watcher.see([first!, second!]);
    const button = within(first!).getByRole('button', { name: 'Nueva partida' });
    act(() => button.focus());
    expect(first!.dataset.deal, 'focusin no quita la marca: al salir el foco se repetiría').toBeUndefined();
    act(() => button.blur());
    expect(first!.dataset.deal).toBeUndefined();
    fireEvent.animationEnd(second!);
    expect(second!.dataset.deal, 'animationend no quita la marca').toBeUndefined();
  });

  it('una tarjeta que aún espera se muestra al recibir foco y no vuelve a esconderse', () => {
    render(appOf(list()));
    const card = items()[0]!;
    const watcher = watchers.at(-1)!;
    expect(card.dataset.deal).toBe('waiting');
    const button = within(card).getByRole('button', { name: 'Nueva partida' });
    act(() => button.focus());
    expect(card.dataset.deal).toBeUndefined();
    act(() => button.blur());
    if (watcher.items.has(card)) watcher.see([card]);
    expect(card.dataset.deal, 'entra después de haberse mostrado').toBeUndefined();
  });

  it.each<[string, string[]]>([
    ['un manual', ['Cómo se juega', 'Volver al catálogo']],
    ['la configuración', ['Nueva partida', 'Volver al catálogo']],
    ['un juego', ['Nueva partida', 'Empezar partida', 'Volver al catálogo']],
  ])('la animación pausada sigue en pausa al abrir %s y volver', (_name, steps) => {
    render(appOf(list()));
    tick(1500);
    click('Pausar animación');
    for (const name of steps) fireEvent.click(screen.getAllByRole('button', { name })[0]!);
    expect(screen.queryByRole('button', { name: 'Pausar animación' }), 'la pausa se perdió').toBeNull();
    expect(screen.getByRole('button', { name: 'Reanudar animación' })).toBeTruthy();
    expect(moved(10_000)).toBe(0);
    click('Reanudar animación');
    expect(moved(1800)).toBe(PIECES);
  });

  it('cambiar de idioma no repite entradas ni reinicia las fichas', () => {
    render(appOf(list()));
    const all = items();
    const watcher = watchers.at(-1)!;
    watcher.see([all[0]!]);
    tick(1500);
    tick(4500);
    const before = { pieces: pieces(), tiles: tiles(), watchers: watchers.length, deals: deals() };
    const h1 = screen.getByRole('heading', { level: 1 });
    fireEvent.click(screen.getByRole('switch'));
    expect(pieces()).toEqual(before.pieces);
    expect(tiles()).toEqual(before.tiles);
    expect(tiles()[0]).toBe(before.tiles[0]);
    expect(placing()).toBe(0);
    expect(watchers).toHaveLength(before.watchers);
    expect(items()).toEqual(all);
    expect(items()[0]).toBe(all[0]);
    expect(deals()).toEqual(before.deals);
    expect(screen.getByRole('heading', { level: 1 })).toBe(h1);
    expect(moved(TICK), 'el reloj no sigue').toBe(1);
    click('Pause animation');
    fireEvent.click(screen.getByRole('switch'));
    expect(screen.getByRole('button', { name: 'Reanudar animación' })).toBeTruthy();
    expect(moved(5000)).toBe(0);
  });

  it.each([false, true])('al volver de otra pantalla no hay entradas (StrictMode %s)', (strict) => {
    render(appOf(list(), strict));
    const card = within(screen.getByRole('article', { name: 'Carrera de prueba' }));
    fireEvent.click(card.getByRole('button', { name: 'Cómo se juega' }));
    click('Volver al catálogo');
    expect(deals().every((deal) => deal === undefined)).toBe(true);
    expect(placing()).toBe(0);
    expect(screen.getByRole('main').firstElementChild!.getAttribute('class')).not.toMatch(/entering/);
    expect(moved(1800), 'las fichas esperan una entrada que no hay').toBe(PIECES);
  });
});

it('sin observadores todo queda visible: sin camino, botón ni tarjetas en espera', () => {
  render(appOf(list()));
  tick(5000);
  expect(items().length).toBeGreaterThan(2);
  expect(deals().every((deal) => deal === undefined)).toBe(true);
  expect(tiles()).toHaveLength(0);
  expect(pauseButton()).toBeNull();
  expect(screen.getByRole('link', { name: 'Ver los juegos' })).toBeTruthy();
});
