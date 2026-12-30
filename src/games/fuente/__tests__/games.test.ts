// Partidas completas desde `setup`: conservación de cartas, paso, registro e información oculta.
import { describe, expect, it } from 'vitest';
import { fuenteGame } from '..';
import type { Card, FuenteState } from '../types';
import { alterHidden, HAND_SIZE, NAMES, seeded } from './helpers';

const VIEW_KEYS = [
  'choice',
  'chosen',
  'deckSize',
  'hand',
  'handSize',
  'lastCardOptions',
  'log',
  'mochis',
  'players',
  'round',
  'scores',
  'tables',
  'viewer',
];

/** Todos los objetos `{id, kind}` que haya en cualquier parte del valor. */
function cardsIn(value: unknown, found: Card[] = []): Card[] {
  if (typeof value !== 'object' || value === null) return found;
  if ('id' in value && 'kind' in value) found.push(value as Card);
  else for (const child of Object.values(value)) cardsIn(child, found);
  return found;
}

const ids = (cards: readonly Card[]) => cards.map((c) => c.id).sort((a, b) => a - b);

function play(players: number, seed: number, each: (s: FuenteState) => void) {
  const random = seeded(seed);
  let state = fuenteGame.setup(NAMES.slice(0, players), seed);
  let moves = 0;
  while (!fuenteGame.result(state)) {
    each(state);
    const active = fuenteGame.activePlayers(state);
    // El orden de elección es al azar.
    const player = active[Math.floor(random() * active.length)]!;
    const legal = fuenteGame.legalMoves(state, player);
    const move = legal[Math.floor(random() * legal.length)]!;
    const before = state;
    const frozen = JSON.stringify(before);
    state = fuenteGame.applyMove(state, player, move);
    expect(JSON.stringify(before)).toBe(frozen);
    moves++;
    expect(moves).toBeLessThanOrEqual(90);
  }
  each(state);
  return { state, moves };
}

describe.each([2, 3, 4, 5])('%i jugadores', (players) => {
  const size = HAND_SIZE[players]!;
  const elections = size - 1;

  it('R3/R9/R12/R22/R26/R27/R33: 200 partidas conservan las cartas, pasan bien y registran en orden', () => {
    for (let seed = 0; seed < 200; seed++) {
      const context = `semilla ${seed}, ${players} jugadores`;
      let previous: FuenteState | null = null;
      const gone: number[] = [];
      const { state, moves } = play(players, seed, (s) => {
        const tables = Object.values(s.tables).flat();
        const held = [...Object.values(s.hands).flat(), ...s.deck, ...tables];
        if (previous) {
          const added = s.log.slice(previous.log.length);
          expect(s.log.slice(0, previous.log.length), context).toEqual(previous.log);
          if (added.length) {
            const types = added.map((e) => e.type);
            const roundEnd = types.includes('roundScored');
            expect(types, context).toEqual(
              roundEnd
                ? ['revealed', 'lastCards', 'roundScored', previous.round < 3 ? 'dealt' : 'gameScored']
                : ['revealed'],
            );
            if (roundEnd) {
              const scored = added[2] as Extract<(typeof added)[number], { type: 'roundScored' }>;
              expect(scored.round, context).toBe(previous.round);
              gone.push(...Object.values(scored.results).flatMap((r) => r.table.map((c) => c.id)));
              for (const p of s.players) {
                const r = scored.results[p]!;
                expect(r.table, context).toHaveLength(size);
                expect(r.total, context).toBe(previous.scores[p]! + r.roundPoints);
                // Tras la ronda 3, `scores` ya incluye los mochis (se comprueba al final).
                if (previous.round < 3) expect(s.scores[p], context).toBe(r.total);
                const sum = Object.values(r.points).reduce((a, b) => a + b, 0);
                expect(r.roundPoints, context).toBe(sum);
                const mochis = r.table.filter((c) => c.kind === 'mochi').length;
                expect(s.mochis[p], context).toBe(previous.mochis[p]! + mochis);
              }
              if (previous.round < 3) {
                expect(s.round, context).toBe(previous.round + 1);
                expect(added[3], context).toEqual({ type: 'dealt', round: s.round, handSize: size });
              }
            } else {
              // Paso: cada fuente es la de su emisor sin la carta revelada.
              const revealed = added[0] as Extract<(typeof added)[number], { type: 'revealed' }>;
              const step = previous.round === 2 ? -1 : 1;
              previous.players.forEach((p, i) => {
                const to = previous!.players[(i + step + players) % players]!;
                const taken = revealed.cards[p]!.id;
                expect(ids(s.hands[to]!), `${context}, ronda ${previous!.round}`).toEqual(
                  ids(previous!.hands[p]!.filter((c) => c.id !== taken)),
                );
                expect(s.tables[p]!.at(-1)!.id, context).toBe(taken);
              });
            }
          }
        }
        expect(new Set([...held.map((c) => c.id), ...gone]).size, context).toBe(112);
        expect(held.length + gone.length, context).toBe(112);
        if (!fuenteGame.result(s)) {
          const active = fuenteGame.activePlayers(s);
          expect(active.length, context).toBeGreaterThan(0);
          expect(active, context).toEqual(s.players.filter((p) => s.choices[p] === null));
          for (const p of active) expect(s.hands[p]!.length, context).toBeGreaterThanOrEqual(2);
        }
        previous = s;
      });
      expect(moves, context).toBe(players * elections * 3);
      expect(state.deck, context).toHaveLength(112 - players * size * 3);
      const types = state.log.map((e) => e.type);
      const round = (last: string) => [
        ...Array.from({ length: elections }, () => 'revealed'),
        'lastCards',
        'roundScored',
        last,
      ];
      expect(types, context).toEqual([...round('dealt'), ...round('dealt'), ...round('gameScored')]);
      const final = state.log.at(-1) as Extract<FuenteState['log'][number], { type: 'gameScored' }>;
      const scores = fuenteGame.result(state)!.scores!;
      const max = Math.max(...state.players.map((p) => final.results[p]!.mochis));
      const tied = state.players.filter((p) => final.results[p]!.mochis === max).length;
      for (const p of state.players) {
        const { mochis, mochiPoints, total } = final.results[p]!;
        const prize = max > 0 && mochis === max ? (tied > 1 ? 3 : 6) : 0;
        expect([mochiPoints, total], context).toEqual([mochis + prize, state.scores[p]!]);
        expect(scores[p], context).toBe(total);
      }
      const best = Math.max(...Object.values(scores));
      const top = state.players.filter((p) => scores[p] === best);
      const most = Math.max(...top.map((p) => final.results[p]!.mochis));
      expect([...fuenteGame.result(state)!.winners].sort(), context).toEqual(
        top.filter((p) => final.results[p]!.mochis === most).sort(),
      );
    }
  });

  it('R31/R32/R33: ni vista ni jugadas ni registro revelan nada ajeno, también con otros ya elegidos', () => {
    let withOthersChosen = 0;
    for (let seed = 0; seed < 6; seed++) {
      play(players, seed, (s) => {
        const logs = new Set<string>();
        for (const p of s.players) {
          const context = `semilla ${seed}, ${players} jugadores, ronda ${s.round}, ${p}`;
          const view = fuenteGame.viewFor(s, p);
          expect(Object.keys(view).sort(), context).toEqual(VIEW_KEYS);
          expect(view.viewer, context).toBe(p);
          expect(view.hand, context).toEqual(s.hands[p]);
          expect(view.choice?.id ?? null, context).toBe(s.choices[p]);
          expect(view.deckSize, context).toBe(s.deck.length);
          expect(view.handSize, context).toBe(s.hands[p]!.length);
          for (const other of s.players) expect(view.chosen[other], context).toBe(s.choices[other] !== null);
          // Toda carta de la vista es pública: la fuente propia, una mesa o el registro.
          const visible = new Set(
            [...cardsIn(s.hands[p]), ...cardsIn(s.tables), ...cardsIn(s.log)].map((c) => c.id),
          );
          for (const card of cardsIn(view)) expect(visible.has(card.id), `${context}, carta ${card.id}`).toBe(true);
          logs.add(JSON.stringify(view.log));

          if (s.players.some((o) => o !== p && s.choices[o] !== null)) withOthersChosen++;
          const other = alterHidden(structuredClone(s), p);
          expect(fuenteGame.viewFor(other, p), context).toEqual(view);
          expect(fuenteGame.legalMoves(other, p), context).toEqual(fuenteGame.legalMoves(s, p));
        }
        expect(logs.size).toBe(1);
      });
    }
    expect(withOthersChosen).toBeGreaterThan(0);
  });
});
