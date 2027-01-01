// Los bots frente al contrato y docs/juegos/vitral.md. No se fijan jugadas concretas.
import { describe, expect, it, vi } from 'vitest';
import type { Bot } from '../../../engine';
import { deepFreeze } from '../../../engine/__tests__/helpers';
import { vitralGame } from '..';
import { vitralEasyBot, vitralNormalBot } from '../bot';
import type { VitralMove, VitralState, VitralView } from '../types';
import { makeState, move, NAMES, seeded } from './helpers';

type VitralBot = Bot<VitralView, VitralMove>;
const BOTS: [string, VitralBot][] = [
  ['normal', vitralNormalBot],
  ['fácil', vitralEasyBot],
];

function walk(players: number, seed: number, each: (s: VitralState, step: number) => void) {
  const random = seeded(seed);
  let state = vitralGame.setup(NAMES.slice(0, players), seed);
  for (let step = 0; !vitralGame.result(state); step++) {
    each(state, step);
    const player = state.current!;
    const legal = vitralGame.legalMoves(state, player);
    // Casi siempre a una fila, para que los ventanales se llenen.
    const rows = legal.filter((m) => m.row !== null);
    const pool = rows.length && random() < 0.8 ? rows : legal;
    state = vitralGame.applyMove(state, player, pool[Math.floor(random() * pool.length)]!);
  }
}

describe.each(BOTS)('bot %s', (_name, bot) => {
  it.each([2, 3, 4])(
    '%i jugadores: jugada legal, determinista, no modifica la vista y solo usa random',
    (players) => {
      const forbidden = vi.spyOn(Math, 'random').mockImplementation(() => {
        throw new Error('el bot usó Math.random');
      });
      try {
        for (let seed = 0; seed < 2; seed++) {
          walk(players, seed, (s, step) => {
            const p = s.current!;
            const context = `semilla ${seed}, ${players} jugadores, jugada ${step}`;
            const view = deepFreeze(vitralGame.viewFor(s, p));
            const legal = deepFreeze(vitralGame.legalMoves(s, p));
            const move = bot.chooseMove(view, legal, seeded(step));
            expect(legal, context).toContainEqual(move);
            expect(bot.chooseMove(view, legal, seeded(step)), context).toEqual(move);
            if (step % 7 === 0) {
              for (const value of [0, 0.999999999]) {
                expect(legal, context).toContainEqual(bot.chooseMove(view, legal, () => value));
              }
            }
          });
        }
      } finally {
        forbidden.mockRestore();
      }
    },
  );

  it('con una sola jugada, o solo el cajón, la devuelve', () => {
    const state = makeState({ center: 'A1', keyHolder: 'beto', boards: [{ rows: ['E1', 'M1', 'Q1', 'P1', 'E1'] }] });
    const legal = vitralGame.legalMoves(state, 'ana');
    expect(bot.chooseMove(vitralGame.viewFor(state, 'ana'), legal, seeded(1))).toEqual(move('center', 'A', null));
  });

  it('respeta la lista que recibe, aunque esté recortada a una jugada', () => {
    const state = vitralGame.setup(['ana', 'beto'], 3);
    const view = vitralGame.viewFor(state, 'ana');
    for (const only of vitralGame.legalMoves(state, 'ana')) {
      expect(bot.chooseMove(view, [only], seeded(1))).toEqual(only);
    }
  });

  // La mediana: un pico del sistema no es un fallo del bot.
  it('decide en menos de 300 ms (mediana)', () => {
    const times: number[] = [];
    for (const players of [2, 3, 4]) {
      walk(players, players, (s, step) => {
        if (step % 3 !== 0) return;
        const p = s.current!;
        const view = vitralGame.viewFor(s, p);
        const legal = vitralGame.legalMoves(s, p);
        const start = performance.now();
        bot.chooseMove(view, legal, seeded(step));
        times.push(performance.now() - start);
      });
    }
    expect(times.length).toBeGreaterThanOrEqual(40);
    const median = times.sort((a, b) => a - b)[Math.floor(times.length / 2)]!;
    expect(median, `mediana de ${times.length} jugadas: ${median.toFixed(1)} ms`).toBeLessThan(300);
  }, 30_000);
});

/**
 * Partidas repartidas en tramos cortos: `heroes` juega en un asiento rotatorio contra `rival`
 * (o al azar) y el empate se reparte.
 */
function strength(label: string, hero: VitralBot, rival: VitralBot | null, players: number, games: number, threshold: number) {
  describe(label, () => {
    const shares: number[] = [];
    const chunk = games / 10;
    it.each(Array.from({ length: 10 }, (_, i) => i * chunk))(
      'semillas desde %i',
      (first) => {
        for (let seed = first; seed < first + chunk; seed++) {
          const me = NAMES[seed % players]!;
          const random = seeded(seed, 11);
          let state = vitralGame.setup(NAMES.slice(0, players), seed);
          while (!vitralGame.result(state)) {
            const p = state.current!;
            const legal = vitralGame.legalMoves(state, p);
            const bot = p === me ? hero : rival;
            const move = bot
              ? bot.chooseMove(vitralGame.viewFor(state, p), legal, random)
              : legal[Math.floor(random() * legal.length)]!;
            state = vitralGame.applyMove(state, p, move);
          }
          const { winners } = vitralGame.result(state)!;
          shares.push(winners.includes(me) ? 1 / winners.length : 0);
        }
      },
      60_000,
    );
    it(`gana más de ${threshold} de ${games} partidas`, () => {
      expect(shares, 'no se jugaron todas las partidas').toHaveLength(games);
      const share = shares.reduce((a, b) => a + b) / games;
      expect(share, `semillas 0 a ${games - 1}: ganó ${share.toFixed(3)}`).toBeGreaterThan(threshold);
    });
  });
}

strength('normal contra fácil, 2 jugadores', vitralNormalBot, vitralEasyBot, 2, 200, 0.65);
strength('normal contra al azar, 2 jugadores', vitralNormalBot, null, 2, 100, 0.85);
strength('normal contra fácil, 4 jugadores', vitralNormalBot, vitralEasyBot, 4, 100, 0.35);
strength('fácil contra al azar, 2 jugadores', vitralEasyBot, null, 2, 100, 0.6);
