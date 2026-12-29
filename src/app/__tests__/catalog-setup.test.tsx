import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  appOf,
  CARDS_KEY,
  cardsModule,
  click,
  configure,
  finished,
  fixSeeds,
  heading,
  person,
  playToEnd,
  RACE_KEY,
  raceModule,
  robot,
  startGame,
  step,
} from './toyUi';
import { UPCOMING } from '../upcoming';

beforeEach(() => {
  vi.useFakeTimers();
  fixSeeds(100);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const article = (name: string) => within(screen.getByRole('article', { name }));
const continueButton = () => screen.queryByRole('button', { name: 'Continuar partida' });
const startButton = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Empezar partida' });
const group = (n: number) => within(screen.getByRole('group', { name: `Puesto ${n}` }));
const type = (n: number, value: string) =>
  fireEvent.change(group(n).getByRole('textbox', { name: 'Nombre' }), { target: { value } });
const savedSeats = (key: string) =>
  (JSON.parse(localStorage.getItem(key)!) as { match: { seats: object[] } }).match.seats;

describe('catálogo', () => {
  const announced = UPCOMING.map((next) => next.name.es);
  const titles = () =>
    screen.getAllByRole('article').map((a) => within(a).getByRole('heading').textContent);

  it('vacío: muestra el título y solo los juegos bloqueados', () => {
    render(appOf([]));
    expect(heading('Juegos de mesa')).not.toBeNull();
    expect(titles()).toEqual(announced);
    // Sin juegos no hay nada que pulsar salvo el interruptor de idioma.
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(screen.getAllByRole('switch')).toHaveLength(1);
  });

  it('con juegos: un artículo por juego, en orden, antes de los bloqueados y sin "Continuar partida"', () => {
    render(appOf([raceModule().module, cardsModule().module]));
    expect(titles()).toEqual(['Carrera de prueba', 'Cartas de prueba', ...announced]);
    expect(article('Carrera de prueba').getByRole('button', { name: 'Nueva partida' })).toBeTruthy();
    expect(continueButton()).toBeNull();
  });

  it('"Cómo se juega" abre el manual del juego elegido y permite volver', () => {
    render(appOf([raceModule().module, cardsModule().module]));
    fireEvent.click(article('Cartas de prueba').getByRole('button', { name: 'Cómo se juega' }));
    expect(screen.getByText('Objetivo de Cartas de prueba')).toBeTruthy();
    expect(screen.getByText('Párrafo de Cartas de prueba')).toBeTruthy();
    expect(screen.queryByText('Párrafo de Carrera de prueba')).toBeNull();
    expect(document.activeElement).not.toBe(document.body);
    click('Volver al catálogo');
    expect(heading('Juegos de mesa')).not.toBeNull();
    expect(document.activeElement).not.toBe(document.body);
  });

  it('"Continuar partida" aparece solo en el juego con partida guardada', () => {
    render(appOf([raceModule().module, cardsModule().module]));
    fireEvent.click(article('Carrera de prueba').getByRole('button', { name: 'Nueva partida' }));
    click('Empezar partida');
    click('Volver al catálogo');
    expect(article('Carrera de prueba').queryByRole('button', { name: 'Continuar partida' })).not.toBeNull();
    expect(article('Cartas de prueba').queryByRole('button', { name: 'Continuar partida' })).toBeNull();
  });

  it.each([
    ['texto que no es JSON', () => '{basura'],
    ['otra forma', () => '{"format":1,"match":{"gameId":"toy-race"}}'],
    [
      'otra versión de estado',
      (good: string) => good.replace('"stateVersion":1', '"stateVersion":99'),
    ],
    ['estado que las reglas no leen', (good: string) => good.replace(/"state":.*\}\}$/, '"state":{}}}')],
  ])('no ofrece continuar con un guardado dañado: %s', (_label, damage) => {
    const games = [raceModule().module];
    const first = render(appOf(games));
    startGame([person('Ana'), robot('Robo')]);
    const good = localStorage.getItem(RACE_KEY)!;
    first.unmount();
    const bad = damage(good);
    expect(bad).not.toBe(good);
    localStorage.setItem(RACE_KEY, bad);
    render(appOf(games));
    expect(continueButton()).toBeNull();
    click('Nueva partida');
    expect(screen.queryByText(/Ya hay una partida guardada/)).toBeNull();
  });

  it('una partida terminada no se puede continuar', () => {
    render(appOf([raceModule().module]));
    startGame([person('Ana'), robot('Robo')]);
    playToEnd();
    click('Volver al catálogo');
    expect(continueButton()).toBeNull();
    expect(localStorage.getItem(RACE_KEY)).toBeNull();
  });
});

describe('configuración', () => {
  const open = (game = raceModule()) => {
    render(appOf([game.module]));
    click('Nueva partida');
    return game;
  };

  it('pone el foco fuera de body al abrir', () => {
    open();
    expect(document.activeElement).not.toBe(document.body);
  });

  it.each(['', '   '])('no permite un nombre vacío (%j)', (value) => {
    const { probe } = open();
    type(1, value);
    expect(startButton().disabled).toBe(true);
    expect(screen.getByRole('alert').textContent).toContain('puesto 1');
    fireEvent.submit(startButton().closest('form')!);
    expect(probe.state).toBeNull();
  });

  it.each([
    ['Ana', 'Ana'],
    ['Ana', ' ana '],
    ['ÑANDÚ', 'ñandú'],
    ['Bot 2', 'Bot 2'],
  ])('no permite nombres repetidos: %j y %j', (first, second) => {
    const { probe } = open();
    type(1, first);
    type(2, second);
    expect(startButton().disabled).toBe(true);
    fireEvent.submit(startButton().closest('form')!);
    expect(probe.state).toBeNull();
  });

  it('exige al menos una persona', () => {
    const { probe } = open();
    configure([robot('A'), robot('B')]);
    expect(startButton().disabled).toBe(true);
    expect(screen.getByRole('alert').textContent).toContain('persona');
    fireEvent.submit(startButton().closest('form')!);
    expect(probe.state).toBeNull();
  });

  it.each([
    ['toy-race', 2, 4, raceModule, RACE_KEY],
    ['toy-cards', 2, 5, cardsModule, CARDS_KEY],
  ])('%s: ofrece de %i a %i jugadores y crea esa cantidad', (_id, min, max, make, key) => {
    open(make());
    const radios = within(screen.getByRole('group', { name: 'Número de jugadores' })).getAllByRole('radio');
    expect(radios).toHaveLength(max - min + 1);
    for (let n = max; n >= min; n--) {
      fireEvent.click(radios[n - min]!);
      expect(screen.getAllByRole('group', { name: /^Puesto/ })).toHaveLength(n);
    }
    fireEvent.click(radios.at(-1)!);
    click('Empezar partida');
    expect(savedSeats(key)).toHaveLength(max);
    expect(new Set((savedSeats(key) as { id: string }[]).map((s) => s.id)).size).toBe(max);
  });

  it('un puesto que se quita no bloquea por nombre repetido', () => {
    open();
    configure([person('Ana'), robot('B'), robot('Ana')]);
    expect(startButton().disabled).toBe(true);
    fireEvent.click(
      within(screen.getByRole('group', { name: 'Número de jugadores' })).getByRole('radio', { name: '2' }),
    );
    expect(startButton().disabled).toBe(false);
  });

  it('con un número fijo de jugadores no pide elegirlo', () => {
    open(raceModule(undefined, { min: 2, max: 2 }));
    expect(screen.queryByRole('group', { name: 'Número de jugadores' })).toBeNull();
    expect(screen.getAllByRole('group', { name: /^Puesto/ })).toHaveLength(2);
  });

  it('sin bot fácil no muestra dificultad y guarda nivel normal', () => {
    open(cardsModule());
    expect(screen.queryByRole('combobox')).toBeNull();
    click('Empezar partida');
    expect(savedSeats(CARDS_KEY)[1]).toMatchObject({ kind: 'bot', level: 'normal' });
  });

  it('con bot fácil permite elegirlo, solo en los puestos de bot', () => {
    open();
    expect(group(1).queryByRole('combobox')).toBeNull();
    configure([person('Ana'), robot('Robo', 'easy')]);
    click('Empezar partida');
    expect(savedSeats(RACE_KEY)).toEqual([
      { id: 'p1', name: 'Ana', kind: 'human' },
      { id: 'p2', name: 'Robo', kind: 'bot', level: 'easy' },
    ]);
  });

  it('avisa que se reemplazará la partida guardada y volver no la borra', () => {
    render(appOf([raceModule().module]));
    click('Nueva partida');
    expect(screen.queryByText(/se reemplazará/)).toBeNull();
    click('Empezar partida');
    step();
    const saved = localStorage.getItem(RACE_KEY);
    click('Volver al catálogo');
    click('Nueva partida');
    expect(screen.getByText(/se reemplazará/)).toBeTruthy();
    click('Volver al catálogo');
    expect(localStorage.getItem(RACE_KEY)).toBe(saved);
    startGame([person('Zoe'), robot('Robo')]);
    expect(savedSeats(RACE_KEY)[0]).toMatchObject({ name: 'Zoe' });
    expect(finished()).toBe(false);
  });
});
