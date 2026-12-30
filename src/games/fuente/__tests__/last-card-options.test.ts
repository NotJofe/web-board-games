// R32: en la última elección cada quien ve las dos cartas que le pueden llegar.
import { describe, expect, it } from 'vitest';
import { fuenteGame } from '..';
import { fuenteNormalBot } from '../bot';
import type { CardKind, FuenteState } from '../types';
import { HAND_SIZE, makeState, NAMES, pick, seeded } from './helpers';

/** Orden de la tabla de R5. */
const ORDER: CardKind[] = [
  'nigiri', 'soySauce', 'maki2', 'maki3', 'shrimpTempura', 'vegetableTempura', 'ginger', 'pufferfish', 'mochi',
];
const sorted = (kinds: CardKind[]) => [...kinds].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
const view = (s: FuenteState, p: string) => fuenteGame.viewFor(s, p);

describe.each([2, 3, 4, 5])('%i jugadores', (n) => {
  it('solo con 2 cartas, contiene la automática y coincide con la memoria perfecta (tres rondas)', () => {
    let checked = 0;
    for (let seed = 0; seed < 60; seed++) {
      const random = seeded(seed);
      let state = fuenteGame.setup(NAMES.slice(0, n), seed);
      const players = state.players;
      /** Fuente que cada quien vio en cada elección de la ronda. */
      const memory = new Map<string, CardKind[][]>();
      const promised = new Map<string, CardKind[]>();
      while (!fuenteGame.result(state)) {
        const round = state.round;
        const size = state.hands[players[0]!]!.length;
        const k = HAND_SIZE[n]! - size;
        const context = `semilla ${seed}, ${n} jugadores, ronda ${round}, fuente de ${size}`;
        const forward = round === 2 ? -1 : 1; // R9
        for (const [index, player] of players.entries()) {
          const seen = view(state, player);
          const history = memory.get(player) ?? [];
          history[k] = seen.hand.map((c) => c.kind);
          memory.set(player, history);
          if (size !== 2) {
            expect(seen.lastCardOptions, context).toBeNull();
            continue;
          }
          const giver = players[(index - forward + n) % n]!;
          expect(seen.lastCardOptions, context).toEqual(sorted(state.hands[giver]!.map((c) => c.kind)));
          for (const kind of seen.lastCardOptions!) expect(typeof kind).toBe('string');
          // Memoria perfecta: la fuente vista hace n−1 pases menos lo revelado desde entonces.
          const then = k - (n - 1);
          expect(then, context).toBeGreaterThanOrEqual(0);
          const remembered = [...history[then]!];
          const reveals = seen.log.filter((e) => e.type === 'revealed').slice(-(n - 1));
          reveals.forEach((reveal, i) => {
            const taker = players[(index + forward * i + n * n) % n]!;
            const at = remembered.indexOf(reveal.cards[taker]!.kind);
            expect(at, context).toBeGreaterThanOrEqual(0);
            remembered.splice(at, 1);
          });
          expect(seen.lastCardOptions, `${context}, ${player}: memoria`).toEqual(sorted(remembered));
          promised.set(player, seen.lastCardOptions!);
          checked++;
        }
        // Elige cada quien; mientras tanto las opciones de los demás no cambian.
        const before = state.log.length;
        while (state.log.length === before) {
          const player = fuenteGame.activePlayers(state)[0]!;
          const legal = fuenteGame.legalMoves(state, player);
          state = fuenteGame.applyMove(state, player, legal[Math.floor(random() * legal.length)]!);
          if (size === 2 && state.log.length === before) {
            for (const p of players) expect(view(state, p).lastCardOptions, context).toEqual(promised.get(p));
          }
        }
        if (size === 2) {
          const auto = state.log.slice(before).find((e) => e.type === 'lastCards');
          expect(auto, context).toBeDefined();
          if (auto?.type !== 'lastCards') return;
          for (const p of players) expect(promised.get(p), context).toContain(auto.cards[p]!.kind);
        }
      }
    }
    expect(checked).toBe(60 * 3 * n);
  });

  it('depende solo del par: ni el orden de la otra fuente ni cuál vaya a tomar', () => {
    for (const round of [1, 2, 3]) {
      // Quien pasa a la primera persona: la última de la mesa, o la segunda en la ronda 2.
      const giver = round === 2 ? 1 : n - 1;
      const hands = Array.from({ length: n }, () => 'N S');
      hands[giver] = 'G TL';
      const state = makeState({ hands, round });
      const swapped = structuredClone(state);
      swapped.hands[NAMES[giver]!]!.reverse();
      const me = NAMES[0]!;
      expect(view(state, me).lastCardOptions).toEqual(['shrimpTempura', 'pufferfish']);
      expect(view(swapped, me)).toEqual(view(state, me));
      for (const code of ['G', 'TL']) {
        expect(view(pick(state, NAMES[giver]!, code), me).lastCardOptions).toEqual(['shrimpTempura', 'pufferfish']);
      }
    }
  });

  it('el bot normal evita el pez globo si las dos cartas que llegan son peces globo', () => {
    // La primera recibe de la última: G G. Tomar G dejaría 2 (−2); tomar N, 2 + 5.
    const hands = ['G N', ...Array<string>(n - 2).fill('S S'), 'G G'];
    const state = makeState({ hands });
    const me = NAMES[0]!;
    for (let seed = 0; seed < 50; seed++) {
      const seen = view(state, me);
      expect(seen.lastCardOptions).toEqual(['pufferfish', 'pufferfish']);
      const move = fuenteNormalBot.chooseMove(seen, fuenteGame.legalMoves(state, me), seeded(seed));
      expect(state.hands[me]!.find((c) => c.id === move.card)!.kind, `semilla ${seed}`).toBe('nigiri');
    }
  });
});

it('las opciones son una copia', () => {
  const state = makeState({ hands: ['N S', 'G G'] });
  const before = JSON.stringify(state);
  view(state, NAMES[0]!).lastCardOptions!.push('mochi');
  expect(view(state, NAMES[0]!).lastCardOptions).toHaveLength(2);
  expect(JSON.stringify(state)).toBe(before);
});
