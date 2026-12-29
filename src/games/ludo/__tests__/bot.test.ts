// Situaciones escritas a partir del apartado "Datos para el bot" de docs/juegos/ludo.md.
import { describe, expect, it, vi } from 'vitest';
import { createRandom, nextInt, nextNumber, type Bot } from '../../../engine';
import { deepFreeze } from '../../../engine/__tests__/helpers';
import { ludoGame, type LudoMove, type LudoState, type LudoView } from '..';
import { ludoEasyBot, ludoNormalBot } from '../bot';

// Margen para un equipo cargado.
vi.setConfig({ testTimeout: 200_000 });

type LudoBot = Bot<LudoView, LudoMove>;
const BOTS: [string, LudoBot][] = [
  ['normal', ludoNormalBot],
  ['fácil', ludoEasyBot],
];
const HOME4 = [-1, -1, -1, -1];

function seeded(seed: number): () => number {
  let rng = createRandom(seed, 5);
  return () => {
    const next = nextNumber(rng);
    rng = next.rng;
    return next.value;
  };
}

/** Ana (roja) con el dado `die` a la vista; Beto es amarillo. */
function situation(ana: number[], beto: number[], die: number) {
  const pad = (tokens: number[]) => HOME4.map((home, i) => tokens[i] ?? home);
  const state: LudoState = {
    ...ludoGame.setup(['ana', 'beto'], 1),
    tokens: { ana: pad(ana), beto: pad(beto) },
    die,
  };
  return {
    view: deepFreeze(ludoGame.viewFor(state, 'ana')),
    legal: deepFreeze(ludoGame.legalMoves(state, 'ana')),
  };
}

/** Las fichas que elige el bot con 50 azares distintos. */
function choices(bot: LudoBot, ana: number[], beto: number[], die: number): unknown[] {
  const { view, legal } = situation(ana, beto, die);
  expect(legal.length, 'la situación no ofrece elección').toBeGreaterThan(1);
  const chosen = Array.from({ length: 50 }, (_, seed) => bot.chooseMove(view, legal, seeded(seed)));
  return [...new Set(chosen.map((move) => (move.type === 'move' ? move.token : move.type)))];
}

describe.each(BOTS)('bot %s', (_name, bot) => {
  it('devuelve una jugada válida, es determinista y no modifica lo que recibe', () => {
    for (let seed = 0; seed < 30; seed++) {
      let state = ludoGame.setup(['a', 'b', 'c', 'd'].slice(0, 2 + (seed % 3)), seed);
      for (let step = 0; !ludoGame.result(state); step++) {
        const context = `semilla ${seed}, jugada ${step}`;
        expect(step, context).toBeLessThan(3000);
        // La vista y las jugadas congeladas: cualquier cambio lanza.
        const view = deepFreeze(ludoGame.viewFor(state, state.current));
        const legal = deepFreeze(ludoGame.legalMoves(state, state.current));
        const move = bot.chooseMove(view, legal, seeded(step));
        expect(legal, context).toContainEqual(move);
        if (legal.length > 1) {
          expect(bot.chooseMove(view, legal, seeded(step)), context).toEqual(move);
        }
        state = ludoGame.applyMove(state, state.current, move);
      }
    }
  });

  it.each<[string, number[], number[], number, number]>([
    ['frente a sacar ficha', [56, 56, 50], [], 6, 2],
    ['frente a capturar', [56, 56, 53, 11], [40], 3, 2],
    ['con la ganadora en último lugar', [11, 53, 56, 56], [40], 3, 1],
  ])('gana cuando puede: %s', (_case, ana, beto, die, token) => {
    expect(choices(bot, ana, beto, die)).toEqual([token]);
  });
});

describe('bot normal: situaciones claras', () => {
  // La casilla común de una amarilla es (26 + progreso) mod 52.
  it.each<[string, number[], number[], number, number]>([
    // La 14 (amarilla en 40) es común y no segura.
    ['captura con la ficha 0', [10, 20], [40], 4, 0],
    ['captura con la ficha 1', [20, 10], [40], 4, 1],
    // Una amarilla en progreso 1 (casilla 27) amenaza las casillas 28 a 33.
    ['huye a una estrella (30 a 34)', [30, 5], [1], 4, 0],
    // Con un 6, las otras dos en la meta: así sacar ficha no compite con huir.
    ['huye fuera del alcance (30 a 36)', [30, 5, 56, 56], [1], 6, 0],
    ['huye siendo la ficha 1', [5, 30, 56, 56], [1], 6, 1],
    // Una amarilla en progreso 19 (casilla 45) amenaza la 48.
    ['se refugia en el pasillo (48 a 52)', [48, 5], [19], 4, 0],
  ])('%s', (_case, ana, beto, die, token) => {
    expect(choices(ludoNormalBot, ana, beto, die)).toEqual([token]);
  });
});

const randomBot: LudoBot = {
  chooseMove: (_view, legal, random) => legal[Math.floor(random() * legal.length)]!,
};

/** Porcentaje de victorias de `bot` en duelos; el puesto se alterna y las semillas son fijas. */
function winRate(bot: LudoBot, rival: LudoBot, games: number): number {
  let wins = 0;
  for (let seed = 0; seed < games; seed++) {
    const hero = seed % 2 === 0 ? 'a' : 'b';
    let state = ludoGame.setup(['a', 'b'], seed);
    let chooser = createRandom(seed, 9);
    const random = () => {
      const next = nextNumber(chooser);
      chooser = next.rng;
      return next.value;
    };
    for (let step = 0; !ludoGame.result(state); step++) {
      if (step >= 3000) throw new Error(`semilla ${seed}: no termina`);
      const player = state.current;
      const move = (player === hero ? bot : rival).chooseMove(
        ludoGame.viewFor(state, player),
        ludoGame.legalMoves(state, player),
        random,
      );
      state = ludoGame.applyMove(state, player, move);
      // Avanza también cuando el bot no usa el azar.
      chooser = nextInt(chooser, 0, 1).rng;
    }
    if (ludoGame.result(state)!.winners[0] === hero) wins++;
  }
  return (100 * wins) / games;
}

describe('fuerza de los bots (semillas 0 a 299, puestos alternados)', () => {
  it('el normal gana al aleatorio más del 70 %', () => {
    const rate = winRate(ludoNormalBot, randomBot, 300);
    console.info(`normal contra aleatorio: ${rate.toFixed(1)} %`);
    expect(rate).toBeGreaterThan(70);
  });

  it('el normal gana al fácil más del 50 %', () => {
    const rate = winRate(ludoNormalBot, ludoEasyBot, 300);
    console.info(`normal contra fácil: ${rate.toFixed(1)} %`);
    expect(rate).toBeGreaterThan(50);
  });
});
