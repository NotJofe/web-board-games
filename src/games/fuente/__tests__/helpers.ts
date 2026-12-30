// Utilidades de las pruebas de Pasa la fuente. Solo dependen de la especificación y de `types.ts`.
import { expect } from 'vitest';
import { createRandom, nextNumber, type PlayerId } from '../../../engine';
import { fuenteGame } from '..';
import type { Card, CardKind, FuenteEvent, FuenteState } from '../types';

/** Abreviaturas del apartado 8 de docs/juegos/fuente.md. */
export const CODES = {
  N: 'nigiri',
  S: 'soySauce',
  M2: 'maki2',
  M3: 'maki3',
  TL: 'shrimpTempura',
  TV: 'vegetableTempura',
  J: 'ginger',
  G: 'pufferfish',
  Mo: 'mochi',
} as const satisfies Record<string, CardKind>;

export const NAMES = ['ana', 'beto', 'carla', 'dani', 'eva'];
export const HAND_SIZE: Record<number, number> = { 2: 8, 3: 8, 4: 7, 5: 7 };

/** "N TL M3" -> tipos. */
export const kinds = (text: string): CardKind[] =>
  text
    .split(/[\s,]+/)
    .filter(Boolean)
    .map((code) => {
      const kind = (CODES as Record<string, CardKind>)[code];
      if (!kind) throw new Error(`código desconocido: ${code}`);
      return kind;
    });

export const codesOf = (cards: readonly Card[]): string[] => cards.map((card) => card.kind).sort();

export interface Setup {
  hands: string[];
  tables?: string[];
  round?: number;
  mochis?: number[];
  scores?: number[];
}

/** Un estado a mano. El mazo lleva cartas de sobra para repartir otra ronda. */
export function makeState({ hands, tables, round = 1, mochis, scores }: Setup): FuenteState {
  const players = NAMES.slice(0, hands.length);
  let id = 0;
  const cards = (text: string): Card[] => kinds(text).map((kind) => ({ id: id++, kind }));
  const by = <T>(value: (i: number) => T): Record<PlayerId, T> =>
    Object.fromEntries(players.map((player, i) => [player, value(i)]));
  return {
    rng: fuenteGame.setup(players, 1).rng,
    players,
    round,
    hands: by((i) => cards(hands[i] as string)),
    choices: by(() => null),
    tables: by((i) => cards(tables?.[i] ?? '')),
    mochis: by((i) => mochis?.[i] ?? 0),
    scores: by((i) => scores?.[i] ?? 0),
    deck: Array.from({ length: 60 }, () => ({ id: id++, kind: 'nigiri' as const })),
    log: [],
  };
}

/** Elige la primera carta de ese tipo de la fuente del jugador. */
export function pick(state: FuenteState, player: PlayerId, code: string): FuenteState {
  const [kind] = kinds(code);
  const card = state.hands[player]?.find((c) => c.kind === kind);
  if (!card) throw new Error(`${player} no tiene ${code}: ${JSON.stringify(state.hands[player])}`);
  return fuenteGame.applyMove(state, player, { type: 'pick', card: card.id });
}

/** Todos eligen, en el orden de la mesa, la carta indicada o la primera de su fuente. */
export function pickAll(state: FuenteState, codes?: string[]): FuenteState {
  return state.players.reduce((next, player, i) => {
    const code = codes?.[i];
    if (code) return pick(next, player, code);
    const card = next.hands[player]?.[0] as Card;
    return fuenteGame.applyMove(next, player, { type: 'pick', card: card.id });
  }, state);
}

export function event<T extends FuenteEvent['type']>(
  log: readonly FuenteEvent[],
  type: T,
): Extract<FuenteEvent, { type: T }> {
  const found = [...log].reverse().find((e) => e.type === type);
  expect(found, `falta la entrada ${type}`).toBeDefined();
  return found as Extract<FuenteEvent, { type: T }>;
}

/**
 * Puntúa una ronda en la que las mesas quedan exactamente como se pide (2 cartas o más cada
 * una): la penúltima la elige cada quien y la última le llega de la fuente que le pasan (R9, R11).
 */
export function finishRound(tables: string[], options: Omit<Setup, 'hands' | 'tables'> = {}) {
  const lists = tables.map((t) => t.split(/[\s,]+/).filter(Boolean));
  const n = lists.length;
  const round = options.round ?? 1;
  const step = round === 2 ? -1 : 1;
  const hands = lists.map((list, i) => {
    const receiver = lists[(i + step + n) % n] as string[];
    return `${list[list.length - 2]} ${receiver[receiver.length - 1]}`;
  });
  const start = makeState({
    ...options,
    hands,
    tables: lists.map((list) => list.slice(0, -2).join(' ')),
  });
  const state = pickAll(
    start,
    lists.map((list) => list[list.length - 2] as string),
  );
  const scored = event(state.log, 'roundScored');
  const results = state.players.map((p) => scored.results[p] as NonNullable<(typeof scored.results)[string]>);
  results.forEach((r, i) =>
    expect(codesOf(r.table), `mesa de ${state.players[i]}`).toEqual(kinds(tables[i] as string).sort()),
  );
  return { state, results };
}

export function seeded(seed: number, stream = 7): () => number {
  let rng = createRandom(seed, stream);
  return () => {
    const next = nextNumber(rng);
    rng = next.rng;
    return next.value;
  };
}

/**
 * Cambia solo lo que `player` no puede ver: fuentes ajenas, mazo y elecciones ajenas. En la
 * última elección las clases de la fuente que le van a pasar sí se ven (R32): se conservan,
 * pero cambia su orden y cuál de las dos está elegida.
 */
export function alterHidden(state: FuenteState, player: PlayerId): FuenteState {
  const count = state.players.length;
  const step = state.round === 2 ? 1 : -1; // de quién recibe (R9)
  const giver = state.players[(state.players.indexOf(player) + step + count) % count]!;
  const kept = state.hands[player]?.length === 2 ? giver : null;
  if (kept) {
    const hand = state.hands[kept] as Card[];
    hand.reverse();
    if (state.choices[kept] !== null) {
      state.choices[kept] = hand.find((card) => card.id !== state.choices[kept])!.id;
    }
  }
  const others = state.players.filter((other) => other !== player && other !== kept);
  const pool = [...others.flatMap((other) => state.hands[other] as Card[]), ...state.deck].reverse();
  for (const other of others) {
    const size = (state.hands[other] as Card[]).length;
    state.hands[other] = pool.splice(0, size);
    const chosen = state.choices[other];
    if (chosen !== null && chosen !== undefined) {
      const hand = state.hands[other] as Card[];
      const next = hand.find((card) => card.id !== chosen) ?? (hand[0] as Card);
      state.choices[other] = next.id;
    }
  }
  state.deck = pool;
  return state;
}
