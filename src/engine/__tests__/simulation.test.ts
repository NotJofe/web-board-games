import { describe, expect, it } from 'vitest';
import { createMatch, getResult, getView, loadMatch, saveMatch } from '../index';
import type { AnyGameEntry, Match, Seat } from '../index';
import { bot, createPlayer, human, memoryStorage, roundTrip } from './helpers';
import { cards, DECK_SIZE } from './toyCards';
import type { CardState } from './toyCards';
import { race } from './toyRace';

const GAMES_PER_SIZE = 200;
const MAX_STEPS = 200;

/** Mezcla de personas y bots que cambia con la semilla (incluye solo bots y solo personas). */
function seatsFor(count: number, seed: number): Seat[] {
  return Array.from({ length: count }, (_, i) => {
    const id = `p${i + 1}`;
    if (seed % 5 === 0) return human(id);
    if (seed % 5 === 1) return bot(id);
    return (seed >> i) & 1 ? human(id) : bot(id, i % 2 ? 'easy' : 'normal');
  });
}

function checkCards(match: Match, where: string) {
  const state = match.state as CardState;
  const all = [...state.deck, ...state.discard, ...Object.values(state.hands).flat()];
  expect(new Set(all).size === DECK_SIZE && all.length === DECK_SIZE, `${where}: cartas perdidas o repetidas`).toBe(true);
}

/** Juega hasta el final. Con `reload`, guarda y recarga en ese paso. */
function simulate(game: AnyGameEntry, seats: Seat[], seed: number, reload = -1) {
  const where = `${game.definition.id}, ${seats.length} jugadores, semilla ${seed}`;
  const step = createPlayer(game, seed);
  const { storage } = memoryStorage();
  let match = createMatch(game, seats, seed);
  const moves: { player: string; move: object }[] = [];
  for (let i = 0; !getResult(game, match); i++) {
    if (i >= MAX_STEPS) throw new Error(`${where}: no termina en ${MAX_STEPS} jugadas`);
    if (i === reload) {
      if (!saveMatch(match, storage)) throw new Error(`${where}: no se pudo guardar`);
      const loaded = loadMatch(game, storage);
      expect(loaded, `${where}: recarga en el paso ${i}`).toEqual(match);
      match = loaded as Match;
    }
    const before = getView(game, match, 'p1').log;
    const next = step(match);
    moves.push({ player: next.player, move: next.move });
    match = next.match;
    const after = getView(game, match, 'p1').log;
    if (JSON.stringify(after.slice(0, before.length)) !== JSON.stringify(before)) {
      throw new Error(`${where}, paso ${i}: el log cambió una entrada ya mostrada`);
    }
  }
  return { match, moves, where };
}

describe.each([
  ['toy-race', race, [2, 3, 4]],
  ['toy-cards', cards, [2, 3, 4, 5]],
] as const)('partidas simuladas de %s', (_name, game: AnyGameEntry, sizes) => {
  it.each([...sizes])(`%i jugadores: ${GAMES_PER_SIZE} partidas (semillas 0 a 199)`, (count) => {
    for (let seed = 0; seed < GAMES_PER_SIZE; seed++) {
      const seats = seatsFor(count, seed);
      const first = simulate(game, seats, seed);
      const { where, match, moves } = first;

      const result = getResult(game, match);
      expect(result?.winners.length, where).toBeGreaterThan(0);
      expect(roundTrip(match), `${where}: ida y vuelta por JSON`).toEqual(match);
      if (game === (cards as AnyGameEntry)) checkCards(match, where);

      // Misma semilla y mismas jugadas, recargando a mitad: mismo final.
      const again = simulate(game, seats, seed, Math.floor(moves.length / 2));
      expect(again.match, `${where}: repetición con recarga`).toEqual(match);
      expect(again.moves, where).toEqual(moves);

      // Las jugadas bastan para repetir la partida sin bots.
      let state = game.definition.setup(seats.map((s) => s.id), seed);
      for (const { player, move } of moves) state = game.definition.applyMove(roundTrip(state), player, move);
      expect(state, `${where}: repetición sin bots`).toEqual(match.state);
    }
  });
});
