import { fireEvent, render, screen, within } from '@testing-library/react';
// @ts-expect-error El proyecto no incluye los tipos de Node; Vitest sí corre sobre Node.
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { AnyGameModule } from '../../games/registry';
import { UPCOMING } from '../upcoming';
import { appOf, cardsModule, click, configure, heading, person, raceModule, robot } from './toyUi';

/** Elementos a los que se desplazó la página, con las opciones usadas. */
let scrolls: { target: Element; options: unknown }[];
const original = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollIntoView');

beforeEach(() => {
  scrolls = [];
  Element.prototype.scrollIntoView = function (this: Element, options?: unknown) {
    scrolls.push({ target: this, options });
  };
});
afterEach(() => {
  if (original) Object.defineProperty(Element.prototype, 'scrollIntoView', original);
  else delete (Element.prototype as Partial<Element>).scrollIntoView;
});

const games = () => [raceModule().module, cardsModule().module];
const h1 = () => screen.getByRole('heading', { level: 1, name: 'Juegos de mesa' });
const h2 = (name: string) => screen.getByRole('heading', { level: 2, name });
const jump = () => screen.getByRole('link', { name: 'Ver los juegos' });
const soon = () => screen.getByRole('region', { name: 'Próximamente' });
const withId = (id: string): AnyGameModule => {
  const { module } = raceModule();
  return { ...module, entry: { ...module.entry, definition: { ...module.entry.definition, id } } };
};

describe('portada', () => {
  it('el h1 y el párrafo introductorio están en el mismo bloque', () => {
    render(appOf(games()));
    const block = h1().parentElement!;
    const lead = block.querySelector('p');
    expect(lead?.textContent).toContain('Elige un juego');
    expect(within(block).getByRole('link', { name: 'Ver los juegos' })).toBeTruthy();
  });

  it('"Ver los juegos" desplaza a la sección, mueve el foco y no deja el ancla', () => {
    render(appOf(games()));
    const section = screen.getByRole('region', { name: 'Para jugar ahora' });
    expect(jump().getAttribute('href')).toBe(`#${section.id}`);
    const notPrevented = fireEvent.click(jump());
    expect(notPrevented).toBe(false);
    expect(document.activeElement).toBe(h2('Para jugar ahora'));
    expect(scrolls.map((s) => s.target)).toEqual([section]);
    // Sin `behavior`: el suave lo pone el CSS, que respeta "menos movimiento".
    expect(scrolls[0]!.options).toBeUndefined();
    expect(window.location.hash).toBe('');
  });

  it('orden: portada, disponibles, próximos', () => {
    render(appOf(games()));
    const parts = [
      h1(),
      screen.getByRole('region', { name: 'Para jugar ahora' }),
      soon(),
    ];
    for (let i = 1; i < parts.length; i++) {
      expect(parts[i - 1]!.compareDocumentPosition(parts[i]!)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    }
  });

  it('"Próximamente" lista todos los anunciados, sin artículos ni controles', () => {
    render(appOf(games()));
    expect(within(soon()).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(
      UPCOMING.map((next) => next.name.es),
    );
    for (const next of UPCOMING) expect(within(soon()).getByText(next.description.es)).toBeTruthy();
    expect(within(soon()).queryAllByRole('article')).toHaveLength(0);
    expect(within(soon()).queryAllByRole('button')).toHaveLength(0);
    expect(within(soon()).queryAllByRole('link')).toHaveLength(0);
  });

  it.each(UPCOMING.map((next) => [next.id, next.name.es]))(
    'el juego registrado "%s" deja de anunciarse',
    (id, name) => {
      render(appOf([withId(id)]));
      expect(within(soon()).queryByRole('heading', { name })).toBeNull();
      expect(within(soon()).getAllByRole('listitem')).toHaveLength(UPCOMING.length - 1);
    },
  );

  it('con todos los anunciados ya registrados no hay sección "Próximamente"', () => {
    render(appOf(UPCOMING.map((next) => withId(next.id))));
    expect(heading('Próximamente')).toBeNull();
  });
});

describe('foco al entrar en la portada', () => {
  it.each([false, true])('primera carga: en el título y sin desplazar (StrictMode %s)', (strict) => {
    render(appOf(games(), strict));
    expect(document.activeElement).toBe(h1());
    expect(scrolls).toHaveLength(0);
  });

  const expectAtGames = () => {
    expect(document.activeElement).toBe(h2('Para jugar ahora'));
    expect(scrolls.at(-1)?.target).toBe(screen.getByRole('region', { name: 'Para jugar ahora' }));
    expect(scrolls.at(-1)?.options).toEqual({ behavior: 'instant' });
  };
  const first = (name: string) => fireEvent.click(screen.getAllByRole('button', { name })[0]!);

  it.each([false, true])('al volver de la configuración (StrictMode %s)', (strict) => {
    render(appOf(games(), strict));
    first('Nueva partida');
    click('Volver al catálogo');
    expectAtGames();
  });

  it.each([false, true])('al volver del manual (StrictMode %s)', (strict) => {
    render(appOf(games(), strict));
    first('Cómo se juega');
    click('Volver al catálogo');
    expectAtGames();
  });

  it.each([false, true])(
    'al volver de la mesa, con "Continuar partida" que sigue tras recargar (StrictMode %s)',
    (strict) => {
      const list = games();
      const view = render(appOf(list, strict));
      first('Nueva partida');
      configure([person('Ana'), robot('Robo')]);
      click('Empezar partida');
      click('Volver al catálogo');
      expectAtGames();
      expect(screen.getAllByRole('button', { name: 'Continuar partida' })).toHaveLength(1);
      view.unmount();
      scrolls = [];
      render(appOf(list, strict));
      expect(document.activeElement).toBe(h1());
      expect(scrolls).toHaveLength(0);
      click('Continuar partida');
      click('Volver al catálogo');
      expectAtGames();
    },
  );
});

/** Resuelve un color de theme.css: hex, white, var() y color-mix() en sRGB. */
function themeColors() {
  const css = String(readFileSync('src/app/theme.css', 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '');
  const vars = new Map(
    [...css.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1]!, m[2]!.trim()]),
  );
  const resolve = (value: string): number[] => {
    if (value === 'white') return [255, 255, 255];
    const hex = /^#([0-9a-f]{6})$/i.exec(value);
    if (hex) return [0, 2, 4].map((i) => parseInt(hex[1]!.slice(i, i + 2), 16));
    const ref = /^var\((--[\w-]+)\)$/.exec(value);
    if (ref) return color(ref[1]!);
    const mix = /^color-mix\(in srgb,\s*(.+?)\s+([\d.]+)%,\s*(.+)\)$/.exec(value);
    if (mix) {
      const weight = Number(mix[2]) / 100;
      const other = resolve(mix[3]!.trim());
      return resolve(mix[1]!).map((c, i) => c * weight + other[i]! * (1 - weight));
    }
    throw new Error(`color no reconocido: ${value}`);
  };
  const color = (name: string): number[] => {
    if (name === 'white') return resolve(name);
    const value = vars.get(name);
    if (!value) throw new Error(`falta ${name} en theme.css`);
    return resolve(value);
  };
  return color;
}

const luminance = (rgb: number[]) => {
  const [r, g, b] = rgb.map((c) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};

describe('colores de theme.css', () => {
  const color = themeColors();

  it.each([
    ['--color-on-page', '--color-page'], // portada y avisos sobre el fondo
    ['--color-line-soft', '--color-page'], // párrafo introductorio
    ['--color-on-action', '--color-action'], // enlace y botón principal
    ['--color-ink', '--color-surface'],
    ['--color-ink', '--color-surface-alt'],
    ['--color-ink', '--color-highlight'],
    ['--color-ink', 'white'], // tarjetas y campos
    ['--color-ink-soft', 'white'], // número de jugadores
    ['--color-ink-soft', '--color-surface'], // etiquetas de campos
    ['white', '--color-strong'], // "Próximamente"
    ['--color-strong', '--color-surface'], // botón secundario
    ['--color-danger', '--color-surface'], // errores
  ])('%s sobre %s: contraste de 4.5 o más', (text, background) => {
    const [dark, light] = [luminance(color(text)), luminance(color(background))].sort((a, b) => a - b);
    expect((light! + 0.05) / (dark! + 0.05)).toBeGreaterThanOrEqual(4.5);
  });

  it('los seis colores de jugador son distintos', () => {
    const players = [1, 2, 3, 4, 5, 6].map((n) => color(`--color-player-${n}`).join(','));
    expect(new Set(players).size).toBe(6);
  });
});
