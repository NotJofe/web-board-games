// Manual con fichas ilustradas: en "Cómo se juega" y en el desplegable de la mesa.
import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cardTexts, fuenteContent } from '../../games/fuente/content';
import type { CardKind } from '../../games/fuente';
import type { Language } from '../../i18n';
import { App } from '../App';
import { click, configure, fixSeeds, person, robot } from './toyUi';

beforeEach(() => {
  vi.useFakeTimers();
  fixSeeds(2024);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const UI = {
  es: { manual: 'Cómo se juega', start: 'Nueva partida', example: 'Ejemplo' },
  en: { manual: 'How to play', start: 'New game', example: 'Example' },
};

const card = (name: string) => within(screen.getByRole('article', { name }));
const dishes = (root: Element) =>
  [...root.querySelectorAll('[data-dish]')].map((n) => n.getAttribute('data-dish'));

/** Cada ficha: dibujos junto a su h3, ejemplos en orden y con su frase para lector de pantalla. */
function checkEntries(root: Element, language: Language) {
  const entries = fuenteContent[language].manual.flatMap((s) => s.entries ?? []);
  expect(entries.length).toBeGreaterThan(0);
  const items = [...root.querySelectorAll('li')].filter((li) => li.querySelector('h3'));
  expect(items.map((li) => li.querySelector('h3')!.textContent)).toEqual(entries.map((e) => e.name));

  entries.forEach((entry, i) => {
    const item = items[i]!;
    const head = item.querySelector('h3')!.parentElement!;
    expect(dishes(head), `${language} ${entry.name}: dibujos del nombre`).toEqual([...entry.icons]);
    for (const svg of head.querySelectorAll('svg')) {
      expect(svg.closest('[aria-hidden="true"]')).not.toBeNull();
    }
    expect(within(item).getByText(entry.text)).toBeTruthy();

    const examples = [...item.querySelectorAll(':scope > p')].filter((p) =>
      p.querySelector('[data-dish]'),
    );
    expect(examples).toHaveLength(entry.examples?.length ?? 0);
    entry.examples?.forEach((example, j) => {
      const paragraph = examples[j]!;
      expect(dishes(paragraph), `${language} ${entry.name} ejemplo ${j}`).toEqual([
        ...example.icons,
      ]);
      // Lo que oye un lector de pantalla: el texto fuera de lo marcado como oculto.
      const heard = paragraph.cloneNode(true) as Element;
      heard.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove());
      const counts = new Map<string, number>();
      for (const id of example.icons) counts.set(id, (counts.get(id) ?? 0) + 1);
      const pieces = [...counts]
        .map(([id, n]) => `${n} ${cardTexts[language][id as CardKind].name}`)
        .join(' + ');
      expect(heard.textContent).toBe(`${UI[language].example}: ${pieces} = ${example.result}`);
      // Lo que se ve termina en el resultado.
      expect(paragraph.querySelector('[aria-hidden="true"]')!.textContent).toBe(
        `= ${example.result}`,
      );
    });
  });
}

describe.each(['es', 'en'] as const)('manual de fuente en %s', (language) => {
  beforeEach(() => localStorage.setItem('web-juegos:language', language));
  const name = fuenteContent[language].name;

  it('pantalla "Cómo se juega": fichas, dibujos y ejemplos', () => {
    render(<App />);
    fireEvent.click(card(name).getByRole('button', { name: UI[language].manual }));
    checkEntries(document.querySelector('article')!, language);
  });

  it('desplegable de la mesa: las mismas fichas', () => {
    render(<App />);
    fireEvent.click(card(name).getByRole('button', { name: UI[language].start }));
    if (language === 'es') {
      configure([person('Ana'), robot('Robo')]);
      click('Empezar partida');
    } else {
      click('Start game');
    }
    const summary = [...document.querySelectorAll('summary')].find(
      (s) => s.textContent === UI[language].manual,
    )!;
    checkEntries(summary.parentElement!, language);
  });
});

it('el ejemplo de tempura se lee con los nombres de carta', () => {
  render(<App />);
  fireEvent.click(card('Pasa la fuente').getByRole('button', { name: 'Cómo se juega' }));
  expect(
    screen.getByText(
      'Ejemplo: 3 Tempura de langostino + 1 Tempura de verdura = 8 puntos en total',
      { normalizer: (t) => t.toLowerCase().trim(), exact: false, ignore: 'script' },
    ),
  ).toBeTruthy();
});

it.each(['Escaleras y serpientes', 'Ludo'])('%s: manual completo y sin fichas', (name) => {
  render(<App />);
  fireEvent.click(card(name).getByRole('button', { name: 'Cómo se juega' }));
  const article = document.querySelector('article')!;
  expect(article.querySelectorAll('h2').length).toBeGreaterThan(1);
  expect(article.querySelectorAll('p').length).toBeGreaterThan(1);
  expect(article.querySelector('h3, [data-dish], ul svg')).toBeNull();
});
