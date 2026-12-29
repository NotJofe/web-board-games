// Cambio de idioma en la web: pantallas, partidas a medias y textos de los juegos.
import { fireEvent, render, renderHook, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createMatch,
  getLegalMoves,
  getView,
  playMove,
  type Match,
  type Seat,
} from '../../engine';
import { describeLaddersEvent, laddersContent } from '../../games/escaleras/content';
import type { LaddersEvent } from '../../games/escaleras';
import { useLaddersTexts } from '../../games/escaleras/ui/texts';
import {
  GOAL,
  HOME,
  SAFE_SQUARES,
  commonSquare,
  type LudoEvent,
  type LudoMove,
  type LudoView,
} from '../../games/ludo';
import { describeLudoEvent, ludoContent } from '../../games/ludo/content';
import { describeTokens } from '../../games/ludo/ui/describe';
import { optionsFor } from '../../games/ludo/ui/options';
import { useLudoTexts } from '../../games/ludo/ui/texts';
import { games, type AnyGameModule, type GameContent } from '../../games/registry';
import type { Language } from '../../i18n';
import { LanguageContext } from '../../i18n/LanguageContext';
import { App } from '../App';
import { UPCOMING } from '../upcoming';
import { appOf, cardsModule, fixSeeds, raceModule, tick } from './toyUi';

const KEY = 'web-juegos:language';

beforeEach(() => {
  vi.useFakeTimers();
  fixSeeds(100);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });
const press = (name: string) => fireEvent.click(button(name));
const switcher = () => screen.getByRole<HTMLButtonElement>('switch');
/** Como una persona: el foco queda en el interruptor. Cada llamada debe cambiar de idioma. */
const choose = (name: 'English' | 'Español') => {
  const target = switcher();
  expect(target.getAttribute('aria-checked'), `ya estaba en ${name}`).toBe(String(name !== 'English'));
  target.focus();
  fireEvent.click(target);
  return target;
};
const h1 = () => screen.getByRole('heading', { level: 1 }).textContent;
const checked = () => switcher().getAttribute('aria-checked');
const article = (name: string) => within(screen.getByRole('article', { name }));

/** Todo lo que se lee en la página (texto y nombres accesibles), sin el selector de idioma. */
function readable(): string {
  const body = document.body.cloneNode(true) as HTMLElement;
  body.querySelectorAll('[role="switch"]').forEach((node) => node.remove());
  const labels = [...body.querySelectorAll('[aria-label]')].map((n) => n.getAttribute('aria-label'));
  const text: string[] = [];
  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) text.push(node.textContent ?? '');
    node.childNodes.forEach(walk);
  };
  walk(body);
  return [...text, ...labels].join(' | ');
}
const SPANISH =
  /[áéíóúñ¿¡]|\b(Jugar|Nueva|Volver|Puesto|Turno|Jugador|Jugadores|Lanzar|Ficha|Tablero|Partida|Casilla|Meta|Salida|Dado|Opciones|Espera|juega|toca|Elige|Desde|Continuar|Empezar|Posiciones|Escaleras|serpientes)\b/i;
const expectNoSpanish = (where: string) =>
  expect(readable().match(SPANISH)?.[0], `${where}: queda español en: ${readable()}`).toBeUndefined();

describe('cambiar de idioma', () => {
  const toys = () => [raceModule().module, cardsModule().module];

  it('portada: textos, lang, título, descripción, aria-checked y se recuerda', () => {
    const meta = document.createElement('meta');
    meta.name = 'description';
    document.head.append(meta);
    const list = toys();
    const view = render(appOf(list));
    expect([document.documentElement.lang, document.title]).toEqual(['es', 'Juegos de mesa']);
    expect(checked()).toBe('false');
    const spanish = meta.content;
    expect(spanish).toContain('navegador');
    expect(readable(), 'el detector de español no detecta nada').toMatch(SPANISH);

    const english = choose('English');
    expect(document.activeElement).toBe(english);
    expect(h1()).toBe('Board games');
    expect(document.documentElement.lang).toBe('en');
    expect(document.title).toBe('Board games');
    expect(meta.content).not.toBe(spanish);
    expect(meta.content).toContain('browser');
    expect(checked()).toBe('true');
    expect(screen.getByRole('switch', { name: 'ES EN: English language' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'See the games' })).toBeTruthy();
    const section = within(screen.getByRole('region', { name: 'Games' }));
    for (const next of UPCOMING) {
      expect(section.getByRole('heading', { name: next.name.en })).toBeTruthy();
      expect(section.getByText(next.description.en)).toBeTruthy();
    }
    const card = article('Carrera de prueba (en)');
    expect(card.getByText('Description of Carrera de prueba')).toBeTruthy();
    expect(card.getByRole('button', { name: 'New game' })).toBeTruthy();
    expect(card.getByRole('button', { name: 'How to play' })).toBeTruthy();

    view.unmount();
    render(appOf(list));
    expect(h1()).toBe('Board games');
    expect(document.documentElement.lang).toBe('en');
    expect(checked()).toBe('true');
    meta.remove();
  });

  it('navegador en inglés sin nada guardado: empieza en inglés y no guarda nada', () => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
    render(appOf(toys()));
    expect(h1()).toBe('Board games');
    expect(document.documentElement.lang).toBe('en');
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it('con localStorage roto se puede cambiar de idioma', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('no');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('no');
    });
    render(appOf(toys()));
    choose('English');
    expect(h1()).toBe('Board games');
    choose('Español');
    expect(h1()).toBe('Juegos de mesa');
  });

  it('manual: cambia sin salir de la pantalla y el título de la página lo sigue', () => {
    render(appOf(toys()));
    fireEvent.click(article('Cartas de prueba').getByRole('button', { name: 'Cómo se juega' }));
    expect(document.title).toBe('Cartas de prueba · Juegos de mesa');
    const option = choose('English');
    expect(h1()).toBe('How to play: Cartas de prueba (en)');
    expect(document.title).toBe('Cartas de prueba (en) · Board games');
    for (const text of ['Goal of', 'Section of', 'Paragraph of']) {
      expect(screen.getByText(`${text} Cartas de prueba`)).toBeTruthy();
    }
    expect(screen.queryByText('Párrafo de Cartas de prueba')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Goal' })).toBeTruthy();
    expect(button('Back to all games')).toBeTruthy();
    expect(document.activeElement).toBe(option);
  });

  it.each(['escaleras', 'ludo'])(
    'portada, manual, configuración y mesa de %s en inglés no dejan español',
    (id) => {
      localStorage.setItem(KEY, 'en');
      const game = games.find((g) => g.entry.definition.id === id)!;
      render(<App />);
      expectNoSpanish('portada');
      expect(article('Snakes and ladders').getByText('2 to 6 players')).toBeTruthy();
      expect(article('Ludo').getByText('2 to 4 players')).toBeTruthy();
      const card = () => article(game.content.en.name);
      fireEvent.click(card().getByRole('button', { name: 'How to play' }));
      expectNoSpanish('manual');
      press('Back to all games');
      fireEvent.click(card().getByRole('button', { name: 'New game' }));
      expectNoSpanish('configuración');
      press('Start game');
      expectNoSpanish('mesa');
      expect(h1()).toBe(game.content.en.name);
      expect(screen.getByRole('status').textContent).toBe("Player 1's turn");
      expect(screen.getByRole('region', { name: 'Board' })).toBeTruthy();
      press('Roll');
      expectNoSpanish('mesa tras lanzar');
      tick(900);
      expectNoSpanish('mesa tras la jugada siguiente');
    },
  );

  it('relevo y resultado en inglés', () => {
    localStorage.setItem(KEY, 'en');
    const { module } = cardsModule();
    render(appOf([module]));
    press('New game');
    fireEvent.click(within(screen.getByRole('group', { name: 'Seat 2' })).getByRole('radio', { name: 'Person' }));
    press('Start game');
    expect(screen.getByRole('heading', { name: 'Pass the device to Player 1' })).toBeTruthy();
    expect(screen.getByText('Nobody else should look at the screen.')).toBeTruthy();
    choose('Español');
    expect(screen.getByRole('heading', { name: 'Pasa el dispositivo a Player 1' })).toBeTruthy();
    expect(document.querySelector('[data-testid="board"]'), 'cambiar de idioma saltó el relevo').toBeNull();
    choose('English');
    press("I'm Player 1, show my turn");
    expect(screen.getByRole('heading', { name: "Since Player 1's last turn" })).toBeTruthy();
  });

  it('partida terminada: ganador, revancha y aviso cambian de idioma', () => {
    const { module, probe } = raceModule();
    render(appOf([module]));
    press('Nueva partida');
    press('Empezar partida');
    const board = () => document.querySelector<HTMLElement>('[data-testid="board"]')!;
    for (let i = 0; !screen.queryByRole('button', { name: 'Revancha' }); i++) {
      expect(i, 'no terminó (semilla 100)').toBeLessThan(200);
      const move = board().querySelector('button');
      if (move) fireEvent.click(move);
      else tick();
    }
    const applied = probe.applied.length;
    const winner = screen.getByRole('heading', { name: /^Ganó / }).textContent!.slice('Ganó '.length);
    choose('English');
    expect(screen.getByRole('heading', { name: `${winner} won` })).toBeTruthy();
    expect(screen.getByText('The game is over, so it is no longer saved.')).toBeTruthy();
    expect(button('Rematch')).toBeTruthy();
    expect(screen.getByRole('status').textContent).toBe('Game over');
    tick(5000);
    expect(probe.applied).toHaveLength(applied);
    expect(localStorage.getItem('web-juegos:match:toy-race')).toBeNull();
  });

  it('las pantallas de error también cambian', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { module, probe } = raceModule();
    probe.breakBoard = true;
    render(appOf([module]));
    press('Nueva partida');
    press('Empezar partida');
    expect(h1()).toBe('Algo salió mal');
    choose('English');
    expect(h1()).toBe('Something went wrong');
    expect(button('Start another game')).toBeTruthy();
  });
});

describe('interruptor de idioma', () => {
  it('un solo interruptor ES | EN: nombre, estado, foco y un clic alterna, en todas las pantallas', () => {
    render(appOf([raceModule().module]));
    const check = () => {
      expect(screen.getAllByRole('switch')).toHaveLength(1);
      for (const [name, state, lang] of [
        ['ES EN: English language', 'true', 'en'],
        ['ES EN: idioma en inglés', 'false', 'es'],
      ] as const) {
        const before = switcher();
        before.focus();
        fireEvent.click(before);
        expect(switcher(), 'se sustituyó el interruptor').toBe(before);
        expect(screen.getByRole('switch', { name })).toBe(before);
        expect(before.getAttribute('aria-checked')).toBe(state);
        expect(document.documentElement.lang).toBe(lang);
        expect(document.activeElement).toBe(before);
        expect(before.textContent).toBe('ESEN');
      }
      const flags = [...switcher().querySelectorAll('svg')];
      expect(flags).toHaveLength(2);
      expect(flags.map((flag) => [flag.getAttribute('aria-hidden'), flag.getAttribute('focusable')])).toEqual([
        ['true', 'false'],
        ['true', 'false'],
      ]);
    };
    check();
    press('Cómo se juega');
    check();
    press('Volver al catálogo');
    press('Nueva partida');
    check();
    press('Empezar partida');
    check();
  });
});

describe('configuración y nombres por defecto', () => {
  const seat = (name: string) => within(screen.getByRole('group', { name }));
  const textbox = (group: string) =>
    seat(group).getByRole<HTMLInputElement>('textbox');

  it('siguen el idioma hasta que se escriben, sin perder lo elegido', () => {
    render(<App />);
    fireEvent.click(article('Ludo').getByRole('button', { name: 'Nueva partida' }));
    fireEvent.click(within(screen.getByRole('group', { name: 'Número de jugadores' })).getByRole('radio', { name: '4' }));
    fireEvent.change(textbox('Puesto 3'), { target: { value: 'Caro' } });
    fireEvent.change(textbox('Puesto 4'), { target: { value: '' } });
    fireEvent.change(seat('Puesto 2').getByRole('combobox'), { target: { value: 'easy' } });
    expect([textbox('Puesto 1').value, textbox('Puesto 2').value]).toEqual(['Jugador 1', 'Bot 2']);
    expect(screen.getByRole('alert').textContent).toBe('Escribe un nombre para el puesto 4.');

    choose('English');
    expect(h1()).toBe('New game: Ludo');
    expect(screen.getByRole('group', { name: 'Number of players' })).toBeTruthy();
    expect([1, 2, 3, 4].map((n) => textbox(`Seat ${n}`).value)).toEqual(['Player 1', 'Bot 2', 'Caro', '']);
    expect(screen.getByRole('alert').textContent).toBe('Enter a name for seat 4.');
    const level = seat('Seat 2').getByRole<HTMLSelectElement>('combobox', { name: 'Difficulty' });
    expect(level.value).toBe('easy');
    expect([...level.options].map((o) => o.textContent)).toEqual(['Easy', 'Normal']);
    expect(seat('Seat 1').getByRole<HTMLInputElement>('radio', { name: 'Person' }).checked).toBe(true);

    fireEvent.change(textbox('Seat 4'), { target: { value: 'caro' } });
    expect(screen.getAllByRole('alert').map((a) => a.textContent)).toEqual([
      'The name for seat 3 is already taken.',
      'The name for seat 4 is already taken.',
    ]);
    fireEvent.change(textbox('Seat 4'), { target: { value: 'Dani' } });
    fireEvent.click(seat('Seat 1').getByRole('radio', { name: 'Bot' }));
    fireEvent.click(seat('Seat 3').getByRole('radio', { name: 'Bot' }));
    fireEvent.click(seat('Seat 4').getByRole('radio', { name: 'Bot' }));
    expect(screen.getByRole('alert').textContent).toBe('At least one seat must be a person.');
    expect(textbox('Seat 1').value).toBe('Bot 1');
    choose('Español');
    expect([1, 2, 3, 4].map((n) => textbox(`Puesto ${n}`).value)).toEqual(['Bot 1', 'Bot 2', 'Caro', 'Dani']);
  });

  it('el nombre por defecto se guarda en el idioma en que se empezó y ya no cambia', () => {
    render(<App />);
    choose('English');
    fireEvent.click(article('Ludo').getByRole('button', { name: 'New game' }));
    press('Start game');
    choose('Español');
    expect(screen.getByRole('status').textContent).toBe('Turno de Player 1');
    press('Volver al catálogo');
    choose('English');
    expect(article('Ludo').getByRole('button', { name: 'Continue game' })).toBeTruthy();
    choose('Español');
    fireEvent.click(article('Ludo').getByRole('button', { name: 'Nueva partida' }));
    expect(screen.getByText('Ya hay una partida guardada de este juego. Si empiezas otra, se reemplazará.')).toBeTruthy();
    choose('English');
    expect(screen.getByText('You already have a saved game. Starting a new one will replace it.')).toBeTruthy();
    expect(textbox('Seat 1').value).toBe('Player 1');
  });
});

describe('cambiar de idioma a mitad de partida', () => {
  const seats: Seat[] = [
    { id: 'p1', name: 'Ana', kind: 'human' },
    { id: 'p2', name: 'Beto', kind: 'bot', level: 'normal' },
  ];
  const moduleOf = (id: string) => games.find((g) => g.entry.definition.id === id)!;
  const rolled = (match: Match) =>
    (getView(moduleOf(match.gameId).entry, match, 'p1').log as { type: string; value?: number }[]).find(
      (event) => event.type === 'rolled',
    )!.value!;
  /** Primera semilla cuya primera tirada cumple `test`. */
  const seedFor = (id: string, test: (die: number) => boolean) => {
    const { entry } = moduleOf(id);
    for (let seed = 1; seed < 500; seed++) {
      const match = playMove(entry, createMatch(entry, seats, seed), 'p1', { type: 'roll' });
      if (test(rolled(match))) return seed;
    }
    throw new Error('sin semilla');
  };
  const saved = (id: string) => localStorage.getItem(`web-juegos:match:${id}`)!;
  const logLength = (id: string) =>
    (JSON.parse(saved(id)) as { match: { state: { log: unknown[] } } }).match.state.log.length;

  function start(id: string, seed: number) {
    fixSeeds(seed);
    render(<App />);
    fireEvent.click(article(moduleOf(id).content.es.name).getByRole('button', { name: 'Nueva partida' }));
    fireEvent.change(within(screen.getByRole('group', { name: 'Puesto 1' })).getByRole('textbox'), {
      target: { value: 'Ana' },
    });
    fireEvent.change(within(screen.getByRole('group', { name: 'Puesto 2' })).getByRole('textbox'), {
      target: { value: 'Beto' },
    });
    press('Empezar partida');
    press('Lanzar');
  }

  /** Cambia a inglés y comprueba que solo cambian los textos y que no se escribe la partida. */
  function switchOnly(id: string, to: 'English' | 'Español' = 'English') {
    const before = saved(id);
    const writes = vi.spyOn(Storage.prototype, 'setItem');
    const removals = vi.spyOn(Storage.prototype, 'removeItem');
    const option = choose(to);
    expect(saved(id)).toBe(before);
    expect(writes.mock.calls.map((call) => call[0])).toEqual([KEY]);
    expect(removals).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(option);
    writes.mockRestore();
    removals.mockRestore();
    return option;
  }

  const optionTokens = (name: string) =>
    within(screen.getByRole('group', { name }))
      .queryAllByRole('button')
      .map((b) => b.getAttribute('data-token'));
  const optionLabels = (name: string) =>
    within(screen.getByRole('group', { name }))
      .queryAllByRole('button')
      .map((b) => b.textContent);

  it('ludo, con un 6 a la vista: mismas opciones y misma partida', () => {
    const seed = seedFor('ludo', (die) => die === 6);
    start('ludo', seed);
    const tokens = optionTokens('Opciones de jugada');
    expect(tokens.length, `semilla ${seed}`).toBe(2);
    expect(optionLabels('Opciones de jugada').join()).toMatch(/Ficha 1: avanza 6.*Ficha 2: sale de casa/);
    switchOnly('ludo');
    expect(optionTokens('Move options')).toEqual(tokens);
    expect(optionLabels('Move options').join()).toMatch(/Token 1: moves 6.*Token 2: leaves home \(safe\)/);
    expect(screen.getByText('Choose a token, Ana')).toBeTruthy();
    expect(screen.getByText(/^Last move: Ana rolled a 6\.$/)).toBeTruthy();
    expect(screen.getByRole('heading', { name: "Since Ana's last turn" })).toBeTruthy();
    const length = logLength('ludo');
    tick(10_000);
    expect(logLength('ludo'), 'se jugó solo habiendo dos opciones').toBe(length);
    switchOnly('ludo', 'Español');
    expect(optionTokens('Opciones de jugada')).toEqual(tokens);
  });

  it('ludo: no adelanta ni repite la jugada automática ni la del bot', () => {
    const seed = seedFor('ludo', (die) => die !== 6);
    const { entry } = moduleOf('ludo');
    let expected = playMove(entry, createMatch(entry, seats, seed), 'p1', { type: 'roll' });
    start('ludo', seed);
    const rolledLength = logLength('ludo');

    tick(600);
    const option = switchOnly('ludo');
    expect(logLength('ludo')).toBe(rolledLength);
    tick(299);
    expect(logLength('ludo'), `automática adelantada (semilla ${seed})`).toBe(rolledLength);
    tick(1);
    expected = playMove(entry, expected, 'p1', getLegalMoves(entry, expected, 'p1')[0] as LudoMove);
    const stateOf = () => (JSON.parse(saved('ludo')) as { match: { state: object } }).match.state;
    expect(stateOf(), `la automática se retrasó o no es la única (semilla ${seed})`).toEqual(expected.state);
    expect(document.activeElement).toBe(option);

    // Turno del bot: 800 ms por jugada.
    const afterAuto = logLength('ludo');
    tick(400);
    switchOnly('ludo', 'Español');
    tick(399);
    expect(logLength('ludo'), `bot adelantado (semilla ${seed})`).toBe(afterAuto);
    tick(1);
    const afterBot = logLength('ludo');
    expect(afterBot, `bot retrasado (semilla ${seed})`).toBeGreaterThan(afterAuto);
    switchOnly('ludo');
    expect(logLength('ludo'), 'el bot repitió jugada').toBe(afterBot);
  });

  it('escaleras: no adelanta ni repite la jugada del bot', () => {
    const seed = seedFor('escaleras', (die) => die !== 6);
    start('escaleras', seed);
    const rolledLength = logLength('escaleras');
    tick(600);
    const option = switchOnly('escaleras');
    expect(screen.getByRole('status').textContent).toBe("Beto's turn (bot)");
    tick(499);
    expect(logLength('escaleras'), `bot adelantado (semilla ${seed})`).toBe(rolledLength);
    tick(1);
    const afterBot = logLength('escaleras');
    expect(afterBot, `bot retrasado (semilla ${seed})`).toBeGreaterThan(rolledLength);
    expect(document.activeElement).toBe(option);
    switchOnly('escaleras', 'Español');
    expect(logLength('escaleras')).toBe(afterBot);
    expect(screen.getByText(/^Última jugada: Beto sacó un \d\./)).toBeTruthy();
  });
});

const NUMBER_WORDS: Record<string, number> = {
  two: 2, three: 3, four: 4, five: 5, six: 6,
  dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, seises: 6, both: 2,
};
/** Cifras y números escritos, ordenados. "uno/una/one" se omite: suele ser artículo. */
const numbers = (text: string) =>
  [...text.toLowerCase().matchAll(/\d+|[a-z]+/g)]
    .map(([word]) => (/^\d/.test(word) ? Number(word) : NUMBER_WORDS[word]))
    .filter((n) => n !== undefined)
    .sort((a, b) => a - b);

const texts = (content: GameContent) => [
  content.name,
  content.description,
  content.goal,
  ...content.manual.flatMap((section) => [
    section.title,
    ...section.paragraphs,
    ...(section.entries ?? []).flatMap((entry) => [
      entry.name,
      entry.text,
      ...(entry.examples ?? []).map((example) => example.result),
    ]),
  ]),
];

describe.each(games.map((game): [string, AnyGameModule] => [game.entry.definition.id, game]))(
  'textos de %s en los dos idiomas',
  (_id, game) => {
    const { es, en } = game.content;

    it('mismas secciones y párrafos', () => {
      const shape = (content: GameContent) =>
        content.manual.map((s) => ({
          paragraphs: s.paragraphs.length,
          entries: (s.entries ?? []).map((e) => ({
            icons: e.icons,
            examples: (e.examples ?? []).map((x) => x.icons),
          })),
        }));
      expect(shape(en)).toEqual(shape(es));
    });

    it('ningún texto vacío ni repetido entre secciones', () => {
      for (const content of [es, en]) {
        for (const text of texts(content)) expect(text.trim()).not.toBe('');
        const titles = content.manual.map((s) => s.title);
        expect(new Set(titles).size).toBe(titles.length);
      }
      expect(JSON.stringify(en)).not.toMatch(SPANISH);
    });

    it('los números coinciden párrafo a párrafo', () => {
      const a = texts(es);
      texts(en).forEach((text, i) => {
        expect(numbers(text), `"${a[i]}" / "${text}"`).toEqual(numbers(a[i]!));
      });
    });
  },
);

const seats: Seat[] = [
  { id: 'p1', name: 'Ana', kind: 'human' },
  { id: 'p2', name: 'Beto', kind: 'bot', level: 'normal' },
];

describe('eventos en inglés', () => {
  const ladders: [LaddersEvent, string][] = [
    [{ type: 'rolled', player: 'p2', value: 4 }, 'Beto rolled a 4.'],
    [{ type: 'moved', player: 'p1', from: 7, to: 12 }, 'Moved to square 12.'],
    [{ type: 'bounced', player: 'p1', from: 100, to: 97 }, 'Bounced back and landed on square 97.'],
    [{ type: 'climbed', player: 'p1', from: 36, to: 52 }, 'Climbed a ladder to square 52.'],
    [{ type: 'slid', player: 'p1', from: 97, to: 76 }, 'Slid down a snake to square 76.'],
    [{ type: 'extraTurn', player: 'p1' }, 'Rolls again for rolling a 6.'],
    [{ type: 'won', player: 'p1' }, 'Ana won the game.'],
  ];
  const moved = (from: number, to: number): LudoEvent => ({
    type: 'moved', player: 'p1', token: 0, from, to,
  });
  const ludo: [LudoEvent, string][] = [
    [{ type: 'rolled', player: 'p2', value: 4 }, 'Beto rolled a 4.'],
    [{ type: 'threeSixes', player: 'p1' }, 'Third 6 in a row: the turn ends.'],
    [{ type: 'noMoves', player: 'p1' }, "Can't move any token."],
    [moved(-1, 0), 'Ana brought a token out of home.'],
    [moved(10, 11), 'Ana moved a token 1 square.'],
    [moved(10, 16), 'Ana moved a token 6 squares.'],
    [{ type: 'captured', player: 'p2', token: 0, from: 40, by: 'p1', square: 14 }, "Captured one of Beto's tokens."],
    [{ type: 'finished', player: 'p1', token: 0 }, 'The token reached the goal.'],
    [{ type: 'won', player: 'p1' }, 'Ana won the game.'],
    [{ type: 'passed', player: 'p1' }, 'Ana passed.'],
    [{ type: 'extraTurn', player: 'p1', reasons: ['six'] }, 'Rolls again for rolling a 6.'],
    [{ type: 'extraTurn', player: 'p1', reasons: ['six', 'capture'] }, 'Rolls again for rolling a 6 and for capturing.'],
    [
      { type: 'extraTurn', player: 'p1', reasons: ['six', 'capture', 'goal'] },
      'Rolls again for rolling a 6, for capturing and for reaching the goal.',
    ],
  ];

  it('cubren los 7 y 9 tipos', () => {
    expect(new Set(ladders.map(([e]) => e.type)).size).toBe(7);
    expect(new Set(ludo.map(([e]) => e.type)).size).toBe(9);
  });

  it.each(ladders)('escaleras %j', (event, sentence) => {
    expect(sentence).toMatch(/\.$/);
    expect(describeLaddersEvent(event, seats, 'en')).toBe(sentence);
  });

  it.each(ludo)('ludo %j', (event, sentence) => {
    expect(sentence).toMatch(/\.$/);
    expect(describeLudoEvent(event, seats, 'en')).toBe(sentence);
  });

  it('puesto desconocido: "Someone"', () => {
    expect(describeLaddersEvent({ type: 'won', player: 'p9' }, seats, 'en')).toBe('Someone won the game.');
    expect(describeLudoEvent({ type: 'rolled', player: 'p9', value: 2 }, seats, 'en')).toBe('Someone rolled a 2.');
    expect(
      describeLudoEvent({ type: 'captured', player: 'p9', token: 0, from: 1, by: 'p1', square: 14 }, seats, 'en'),
    ).toBe("Captured one of someone's tokens.");
  });

  it('el contenido exportado existe en los dos idiomas', () => {
    expect(laddersContent.en.name).toBe('Snakes and ladders');
    expect(ludoContent.en.goal).toContain('3 of your 4 tokens');
  });
});

const inEnglish = <T,>(hook: () => T): T =>
  renderHook(hook, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <LanguageContext value={{ language: 'en' as Language, setLanguage: () => {} }}>{children}</LanguageContext>
    ),
  }).result.current;

describe('textos de tablero en inglés', () => {
  const view = (die: number, mine: number[], rivals: Record<string, number[]> = {}): LudoView => {
    const players = ['p1', ...Object.keys(rivals)];
    return {
      players,
      colors: { p1: 'red', p2: 'yellow', p3: 'blue' },
      tokens: { p1: mine, ...rivals },
      current: 'p1',
      phase: 'move',
      die,
    } as unknown as LudoView;
  };
  const names: Record<string, string> = { p2: 'Beto', p3: 'Caro' };
  const labels = (v: LudoView, moves: LudoMove[]) => {
    const t = inEnglish(useLudoTexts);
    return optionsFor(v, moves, (p) => names[p] ?? p, t).map((o) => o.label);
  };
  const move: LudoMove = { type: 'move', token: 0 };

  it('opciones: pasar, salir, avanzar, pasillo y meta', () => {
    const rest = [HOME, HOME, HOME];
    expect(labels(view(6, [HOME, ...rest]), [{ type: 'pass' }, move])).toEqual(['Pass', 'Token 1: leaves home (safe)']);
    expect(labels(view(1, [1, ...rest]), [move])[0]).toMatch(/^Token 1: moves 1( \(safe\))?$/);
    expect(labels(view(1, [GOAL - 1, ...rest]), [move])).toEqual(['Token 1: reaches the goal']);
    expect(labels(view(3, [49, ...rest]), [move])[0]).toMatch(/^Token 1: moves 3( into the home lane| \(safe\))?$/);
  });

  it('opciones: capturar a una o dos fichas y a dos rivales', () => {
    // Un destino común no seguro para el rojo, y el progreso de cada rival en esa casilla.
    const to = Array.from({ length: 40 }, (_, i) => i + 3).find(
      (p) => !SAFE_SQUARES.includes(commonSquare('red', p)!),
    )!;
    const same = (color: 'yellow' | 'blue') =>
      Array.from({ length: 56 }, (_, p) => p).find((p) => commonSquare(color, p) === commonSquare('red', to))!;
    const y = same('yellow');
    const b = same('blue');
    const mine = [to - 2, HOME, HOME, HOME];
    expect(labels(view(2, mine, { p2: [y, HOME, HOME, HOME] }), [move])).toEqual(['Token 1: captures Beto']);
    expect(labels(view(2, mine, { p2: [y, y, HOME, HOME] }), [move])).toEqual(['Token 1: captures Beto (2 tokens)']);
    expect(labels(view(2, mine, { p2: [y, HOME, HOME, HOME], p3: [b, HOME, HOME, HOME] }), [move])).toEqual([
      'Token 1: captures Beto and Caro (2 tokens)',
    ]);
  });

  it('descripciones de ludo: resumen, singular y plural', () => {
    const t = inEnglish(useLudoTexts);
    expect(t.summary('Ana', 1, 2, 0, 1)).toBe('Ana: 1 at home, 2 in play, 0 in the home lane, 1 in the goal.');
    expect(describeTokens('red', [GOAL - 1, HOME, HOME, GOAL], t)).toBe(
      'Token 1: 1 step from the goal, on a safe square.',
    );
    expect(describeTokens('red', [0, 0, HOME, HOME], t)).toBe(
      `Tokens 1 and 2: ${GOAL} steps from the goal, on a safe square.`,
    );
    expect([t.goalCount(1, 3), t.chooseToken('Ana'), t.threeSixes, t.noMoves, t.onlyOption]).toEqual([
      'Goal 1/3',
      'Choose a token, Ana',
      "Three 6s in a row: this roll doesn't count",
      "You can't move",
      'Only option',
    ]);
  });

  it('descripciones de escaleras', () => {
    const t = inEnglish(useLaddersTexts);
    expect(t.board(100)).toBe('Board with 100 squares');
    expect(t.position('Ana', 0)).toBe('Ana at the start');
    expect(t.position('Ana', 7)).toBe('Ana on square 7');
    expect(t.jump(4, 25)).toBe('from 4 to 25');
  });
});
