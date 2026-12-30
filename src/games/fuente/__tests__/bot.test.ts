// Los bots frente al contrato y docs/juegos/fuente.md. No se fijan jugadas concretas.
import { describe, expect, it, vi } from 'vitest';
import {
  createMatch,
  createRandom,
  getNextSeat,
  playBotMove,
  playMove,
  type Bot,
  type BotLevel,
  type Seat,
} from '../../../engine';
import { deepFreeze } from '../../../engine/__tests__/helpers';
import { fuenteGame } from '..';
import { fuenteEasyBot, fuenteNormalBot } from '../bot';
import type { FuenteMove, FuenteState, FuenteView } from '../types';
import { entry } from './entry';
import { alterHidden, kinds, makeState, NAMES, seeded } from './helpers';

type FuenteBot = Bot<FuenteView, FuenteMove>;
const BOTS: [string, FuenteBot][] = [
  ['normal', fuenteNormalBot],
  ['fácil', fuenteEasyBot],
];

function walk(players: number, seed: number, each: (s: FuenteState, step: number) => void) {
  const random = seeded(seed);
  let state = fuenteGame.setup(NAMES.slice(0, players), seed);
  for (let step = 0; !fuenteGame.result(state); step++) {
    each(state, step);
    const active = fuenteGame.activePlayers(state);
    const player = active[Math.floor(random() * active.length)]!;
    const legal = fuenteGame.legalMoves(state, player);
    state = fuenteGame.applyMove(state, player, legal[Math.floor(random() * legal.length)]!);
  }
}

describe.each(BOTS)('bot %s', (_name, bot) => {
  it.each([2, 3, 4, 5])(
    '%i jugadores: jugada válida, misma semilla igual jugada, solo usa random y no mira lo oculto',
    (players) => {
      const forbidden = vi.spyOn(Math, 'random').mockImplementation(() => {
        throw new Error('el bot usó Math.random');
      });
      try {
        for (let seed = 0; seed < 2; seed++) {
          walk(players, seed, (s, step) => {
            for (const p of fuenteGame.activePlayers(s)) {
              const context = `semilla ${seed}, ${players} jugadores, jugada ${step}, ${p}`;
              const view = deepFreeze(fuenteGame.viewFor(s, p));
              const legal = deepFreeze(fuenteGame.legalMoves(s, p));
              const move = bot.chooseMove(view, legal, seeded(step));
              expect(legal, context).toContainEqual(move);
              expect(bot.chooseMove(view, legal, seeded(step)), context).toEqual(move);
              const other = alterHidden(structuredClone(s), p);
              expect(
                bot.chooseMove(fuenteGame.viewFor(other, p), fuenteGame.legalMoves(other, p), seeded(step)),
                context,
              ).toEqual(move);
              // Valores extremos del azar.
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

  // La mediana: un pico del sistema no es un fallo del bot.
  it('decide en menos de 300 ms (mediana de las jugadas de una partida de cada tamaño)', () => {
    const times: number[] = [];
    for (const players of [2, 3, 4, 5]) {
      walk(players, players, (s, step) => {
        if (step % 5 !== 0) return;
        const p = fuenteGame.activePlayers(s)[0]!;
        const view = fuenteGame.viewFor(s, p);
        const legal = fuenteGame.legalMoves(s, p);
        const start = performance.now();
        bot.chooseMove(view, legal, seeded(step));
        times.push(performance.now() - start);
      });
    }
    expect(times.length).toBeGreaterThanOrEqual(30);
    const median = times.sort((a, b) => a - b)[Math.floor(times.length / 2)]!;
    expect(median, `mediana de ${times.length} jugadas: ${median.toFixed(1)} ms`).toBeLessThan(300);
  });
});

// Ana (persona) va antes en la mesa y aún no elige: el motor hace jugar primero a Beto (bot).
// Cada bot debe decidir con SU mesa, no con la de Ana. 3 jugadores, ronda 1: Beto pasa a Carla.
describe.each<BotLevel>(['normal', 'easy'])('bot %s con una persona pendiente antes', (level) => {
  it.each<[string, string, string, string, string]>([
    ['completa su pareja de tempura', 'S S S', 'TL', 'TV N', 'TV'],
    ['no toma un segundo pez globo propio', '', 'G', 'G TL', 'TL'],
    ['aprovecha sus salsas con un nigiri', 'TL', 'S S', 'N TV', 'N'],
  ])('%s', (_case, anaTable, betoTable, betoHand, expected) => {
    const seats: Seat[] = [
      { id: 'ana', name: 'Ana', kind: 'human' },
      { id: 'beto', name: 'Beto', kind: 'bot', level },
      { id: 'carla', name: 'Carla', kind: 'human' },
    ];
    const state = makeState({
      hands: ['Mo M2', betoHand, 'Mo M2'],
      tables: [anaTable, betoTable, ''],
    });
    const chosen = new Set<string>();
    for (let seed = 0; seed < 50; seed++) {
      const match = { ...createMatch(entry, seats, seed), state, botRng: createRandom(seed, 1) };
      expect(getNextSeat(entry, match)?.id).toBe('beto');
      const next = playBotMove(entry, match).state as FuenteState;
      chosen.add(next.hands.beto!.find((card) => card.id === next.choices.beto)!.kind);
    }
    expect([...chosen], 'semillas 0 a 49').toEqual(kinds(expected));
  });
});

/**
 * Proporción de partidas que gana el bot puesto en un asiento rotatorio; el empate se reparte.
 * Se juega con el motor, como en la web: el héroe es el bot y los rivales ocupan puestos de
 * persona (juegan con `rival`, o al azar), así que el héroe elige primero con ellos pendientes.
 */
function winShare(level: BotLevel, rival: FuenteBot | null, players: number, games: number): number {
  let share = 0;
  for (let seed = 0; seed < games; seed++) {
    const me = NAMES[seed % players]!;
    const seats = NAMES.slice(0, players).map<Seat>((id) =>
      id === me ? { id, name: id, kind: 'bot', level } : { id, name: id, kind: 'human' },
    );
    const random = seeded(seed, 11);
    let match = createMatch(entry, seats, seed);
    let seat: Seat | null;
    while ((seat = getNextSeat(entry, match))) {
      if (seat.kind === 'bot') {
        match = playBotMove(entry, match);
        continue;
      }
      const state = match.state as FuenteState;
      const legal = fuenteGame.legalMoves(state, seat.id);
      const move = rival
        ? rival.chooseMove(fuenteGame.viewFor(state, seat.id), legal, random)
        : legal[Math.floor(random() * legal.length)]!;
      match = playMove(entry, match, seat.id, move);
    }
    const { winners } = fuenteGame.result(match.state as FuenteState)!;
    if (winners.includes(me)) share += 1 / winners.length;
  }
  return share / games;
}

// Semillas 0 a 299. Jugando igual, se ganaría 1/2 con 2 jugadores y 1/4 con 4.
describe('fuerza del bot normal (orden de juego del motor)', () => {
  it.each<[string, number, FuenteBot | null, number]>([
    ['al azar', 2, null, 0.75],
    ['al fácil', 2, fuenteEasyBot, 0.6],
    ['al azar', 4, null, 0.5],
    ['al fácil', 4, fuenteEasyBot, 0.35],
  ])('gana claramente %s con %i jugadores', (_rival, players, rival, threshold) => {
    const share = winShare('normal', rival, players, 300);
    expect(share, `semillas 0 a 299: ganó ${share.toFixed(3)}`).toBeGreaterThan(threshold);
  }, 120_000);
});
