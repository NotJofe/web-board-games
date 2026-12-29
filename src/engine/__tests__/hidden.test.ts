import { describe, expect, it, vi } from 'vitest';
import { createMatch, getLegalMoves, getResult, getUnseenLog, getView, playBotMove } from '../index';
import type { Match } from '../index';
import { bot, createPlayer, human } from './helpers';
import { cards } from './toyCards';
import type { CardState } from './toyCards';

/** Cambia todo lo que `me` no puede ver, sin tocar lo visible. */
function scramble(match: Match, me: string): Match {
  const state = structuredClone(match.state) as CardState;
  const hidden = [...state.deck];
  for (const p of state.players) if (p !== me) hidden.push(...state.hands[p]!);
  hidden.reverse();
  for (const p of state.players) {
    if (p === me) continue;
    state.hands[p] = hidden.splice(0, state.hands[p]!.length);
    if (state.choices[p] !== null) state.choices[p] = state.hands[p]![0]!;
    for (const entry of state.log) {
      if (entry.type === 'dealt' && entry.player === p) entry.cards = [-1, -2, -3, -4];
    }
  }
  // La elección de la ronda en curso en el log también es secreta.
  const lastReveal = state.log.map((e) => e.type).lastIndexOf('revealed');
  state.log.forEach((entry, i) => {
    if (i > lastReveal && entry.type === 'chose' && entry.player !== me) entry.card = state.choices[entry.player]!;
  });
  state.deck = hidden;
  state.rng = (state.rng + 12345) >>> 0;
  return { ...match, state, seed: match.seed + 1, botRng: (match.botRng + 1) >>> 0 };
}

function keys(value: unknown): string[] {
  if (typeof value !== 'object' || value === null) return [];
  return Object.entries(value).flatMap(([key, child]) => [key, ...keys(child)]);
}

describe('información oculta (CLAUDE.md reglas 5 y 6)', () => {
  it('viewFor, legalMoves y log no visto no dependen de datos ocultos (semillas 0 a 49)', () => {
    for (let seed = 0; seed < 50; seed++) {
      const seats = [human('a'), bot('b'), human('c')];
      const step = createPlayer(cards, seed);
      let match = createMatch(cards, seats, seed);
      while (!getResult(cards, match)) {
        for (const { id } of seats) {
          const other = scramble(match, id);
          const where = `semilla ${seed}, jugador ${id}`;
          expect(other.state).not.toEqual(match.state);
          expect(getView(cards, other, id), where).toEqual(getView(cards, match, id));
          expect(getLegalMoves(cards, other, id), where).toEqual(getLegalMoves(cards, match, id));
          expect(getUnseenLog(cards, other, id), where).toEqual(getUnseenLog(cards, match, id));
          const found = keys(getView(cards, match, id));
          for (const secret of ['rng', 'botRng', 'seed', 'deck', 'hands']) expect(found, where).not.toContain(secret);
        }
        match = step(match).match;
      }
    }
  });

  it('el bot decide igual si solo cambia lo oculto para él', () => {
    const match = createMatch(cards, [bot('b'), human('a')], 23);
    const spy = vi.spyOn(cards.bots.normal, 'chooseMove');
    const other = { ...scramble(match, 'b'), botRng: match.botRng };
    const first = playBotMove(cards, match).state as CardState;
    const second = playBotMove(cards, other).state as CardState;
    expect(second.choices.b, 'semilla 23').toBe(first.choices.b);
    expect(spy.mock.calls[1]!.slice(0, 2)).toEqual(spy.mock.calls[0]!.slice(0, 2));
    spy.mockRestore();
  });
});
