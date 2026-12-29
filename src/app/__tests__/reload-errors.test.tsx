import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  appOf,
  board,
  cardsModule,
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
  robot,
  startGame,
  step,
  summaryItems,
  tick,
  turnText,
  type Probe,
} from './toyUi';

const SEED = 99;

beforeEach(() => {
  vi.useFakeTimers();
  fixSeeds(SEED);
  // React escribe en consola los errores que capturan los límites.
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const reload = (view: ReturnType<typeof render>, games: Parameters<typeof appOf>[0]) => {
  view.unmount();
  tick(10_000);
  const next = render(appOf(games));
  click('Continuar partida');
  return next;
};

describe('recarga', () => {
  it.each([
    ['toy-race contra bots', raceModule, [person('Ana'), robot('R1'), robot('R2')]],
    ['toy-cards contra bots', cardsModule, [person('Ana'), robot('R1'), robot('R2')]],
    ['toy-race entre personas', raceModule, [person('Ana'), person('Beto')]],
    ['toy-cards entre personas', cardsModule, [person('Ana'), person('Beto'), robot('R1')]],
  ])(`%s: recargar en cada paso termina igual (semilla ${SEED})`, (_label, make, seats) => {
    const straight = make();
    const first = render(appOf([straight.module]));
    startGame(seats);
    playToEnd();
    const title = heading(/^(Ganó|Empate)/)!.textContent;
    first.unmount();

    vi.restoreAllMocks();
    fixSeeds(SEED);
    const reloaded = make();
    let view = render(appOf([reloaded.module]));
    startGame(seats);
    for (let i = 0; !finished(); i++) {
      expect(i).toBeLessThan(300);
      view = reload(view, [reloaded.module]);
      if (passButton()) step();
      step();
    }
    expect(reloaded.probe.state).toEqual(straight.probe.state);
    expect(reloaded.probe.applied).toEqual(straight.probe.applied);
    expect(heading(/^(Ganó|Empate)/)!.textContent).toBe(title);
  });

  it('en el turno de un bot, el bot sigue jugando tras continuar', () => {
    const { module, probe } = raceModule();
    let view = render(appOf([module]));
    startGame([person('Ana'), robot('Robo')]);
    step();
    tick(600);
    view = reload(view, [module]);
    expect(turnText()).toContain('Robo');
    expect(probe.applied).toHaveLength(1);
    tick();
    expect(probe.applied).toHaveLength(2);
    expect(turnText()).toContain('Ana');
    view.unmount();
  });

  it('conserva el resumen de novedades', () => {
    const { module } = raceModule();
    const view = render(appOf([module]));
    startGame([person('Ana'), robot('R1'), robot('R2')]);
    step();
    step();
    step();
    const before = summaryItems();
    expect(before.length).toBeGreaterThanOrEqual(2);
    reload(view, [module]);
    expect(summaryItems()).toEqual(before);
  });

  it('con información oculta y dos personas, al continuar pide pasar el dispositivo', () => {
    const { module } = cardsModule();
    const view = render(appOf([module]));
    startGame([person('Ana'), person('Beto')]);
    step();
    step();
    reload(view, [module]);
    expect(heading(/^Pasa el dispositivo a /)).not.toBeNull();
    expect(board()).toBeNull();
    expect(document.documentElement.outerHTML).not.toContain('CARTA[');
    expect(document.activeElement).not.toBe(document.body);
  });
});

describe('guardado que falla', () => {
  it.each(['desde el inicio', 'a mitad de partida'])('%s: avisa y se puede terminar', (when) => {
    const { module } = raceModule();
    render(appOf([module]));
    const fail = () =>
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new DOMException('lleno', 'QuotaExceededError');
      });
    if (when === 'desde el inicio') fail();
    startGame([person('Ana'), robot('Robo')]);
    if (when !== 'desde el inicio') {
      expect(screen.queryByText(/No pudimos guardar/)).toBeNull();
      fail();
      step();
    }
    expect(screen.getByRole('alert').textContent).toContain('No pudimos guardar');
    const notice = () => screen.queryByText(/No pudimos guardar/);
    playToEnd(() => {
      // El aviso se mantiene mientras la partida sigue.
      if (!finished()) expect(notice()).not.toBeNull();
    });
    expect(heading(/^(Ganó|Empate)/)).not.toBeNull();
    // Terminada la partida ya no hay nada que guardar ni que perder.
    expect(notice()).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    // La revancha sigue sin poder guardarse: el aviso vuelve.
    click('Revancha');
    expect(notice()).not.toBeNull();
  });
});

describe('errores del juego', () => {
  const cases: [string, keyof Probe, 'persona' | 'bot'][] = [
    ['dibujar el tablero', 'breakBoard', 'persona'],
    ['describir un evento', 'breakDescribe', 'persona'],
    ['aplicar la jugada de una persona', 'breakApply', 'persona'],
    ['aplicar la jugada de un bot', 'breakApply', 'bot'],
    ['elegir jugada del bot', 'breakBot', 'bot'],
    ['jugada no válida del bot', 'invalidBot', 'bot'],
  ];

  const provoke = (flag: keyof Probe, who: 'persona' | 'bot') => {
    const game = raceModule();
    render(appOf([game.module]));
    startGame([person('Ana'), robot('Robo')]);
    if (who === 'bot') step();
    Object.assign(game.probe, { [flag]: true });
    if (who === 'bot') tick();
    else step();
    return game;
  };

  it.each(cases)('al %s: muestra el error y "Empezar otra partida" funciona (%s, %s)', (_l, flag, who) => {
    const { probe } = provoke(flag, who);
    expect(heading('Algo salió mal')).not.toBeNull();
    expect(document.activeElement).not.toBe(document.body);
    const played = probe.applied.length;
    tick(10_000);
    expect(probe.applied).toHaveLength(played);
    Object.assign(probe, { [flag]: false });
    click('Empezar otra partida');
    expect(localStorage.getItem(RACE_KEY)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Empezar partida' })).not.toBeNull();
    click('Empezar partida');
    expect(moveButtons()).toHaveLength(2);
    playToEnd();
  });

  it.each(cases)('al %s: "Volver al catálogo" funciona (%s, %s)', (_l, flag, who) => {
    provoke(flag, who);
    click('Volver al catálogo');
    expect(heading('Juegos de mesa')).not.toBeNull();
  });

  it('al crear la partida: mensaje, reintento y vuelta al catálogo', () => {
    const { module, probe } = raceModule();
    render(appOf([module]));
    probe.breakSetup = true;
    startGame([person('Ana'), robot('Robo')]);
    expect(heading('No pudimos empezar la partida')).not.toBeNull();
    expect(document.activeElement).not.toBe(document.body);
    click('Volver al catálogo');
    expect(heading('Juegos de mesa')).not.toBeNull();
    startGame([person('Ana'), robot('Robo')]);
    probe.breakSetup = false;
    click('Empezar otra partida');
    click('Empezar partida');
    expect(moveButtons()).toHaveLength(2);
  });
});
