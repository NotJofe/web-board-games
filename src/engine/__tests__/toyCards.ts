// Juego de juguete con manos ocultas y elección simultánea. Solo para pruebas.
// Cuatro rondas: todos eligen una carta a la vez y la más alta se lleva el punto.
import { createRandom, shuffle } from '../index';
import { canonical } from './helpers';
import type { Bot, GameDefinition, GameEntry, PlayerId, RandomState } from '../index';

export const HAND_SIZE = 4;
export const DECK_SIZE = 30;

export interface CardMove {
  type: 'choose';
  card: number;
}

export type CardLog =
  | { type: 'dealt'; player: PlayerId; cards: number[] | null }
  | { type: 'chose'; player: PlayerId; card: number | null }
  | { type: 'revealed'; choices: Record<PlayerId, number> };

export interface CardState {
  rng: RandomState;
  players: PlayerId[];
  hands: Record<PlayerId, number[]>;
  deck: number[];
  discard: number[];
  choices: Record<PlayerId, number | null>;
  scores: Record<PlayerId, number>;
  round: number;
  log: CardLog[];
}

export interface CardView {
  hand: number[];
  myChoice: number | null;
  ready: PlayerId[];
  handSizes: Record<PlayerId, number>;
  deckSize: number;
  discard: number[];
  scores: Record<PlayerId, number>;
  round: number;
  log: CardLog[];
}

const finished = (state: CardState) => state.round >= HAND_SIZE;

/** El orden rota en cada ronda, para que no coincida siempre con el de los puestos. */
function pending(state: CardState): PlayerId[] {
  if (finished(state)) return [];
  const start = state.round % state.players.length;
  const rotated = [...state.players.slice(start), ...state.players.slice(0, start)];
  return rotated.filter((player) => state.choices[player] === null);
}

function visibleTo(entry: CardLog, player: PlayerId): CardLog {
  if (entry.type === 'revealed') return { type: 'revealed', choices: { ...entry.choices } };
  const own = entry.player === player;
  if (entry.type === 'dealt') {
    return { type: 'dealt', player: entry.player, cards: own && entry.cards ? [...entry.cards] : null };
  }
  return { type: 'chose', player: entry.player, card: own ? entry.card : null };
}

export const cardsGame: GameDefinition<CardState, CardMove, CardView> = {
  id: 'toy-cards',
  stateVersion: 3,
  minPlayers: 2,
  maxPlayers: 5,
  hasHiddenInfo: true,
  setup(players, seed) {
    const all = Array.from({ length: DECK_SIZE }, (_, i) => i + 1);
    const mixed = shuffle(createRandom(seed), all);
    const state: CardState = {
      rng: mixed.rng,
      players: [...players],
      hands: {},
      deck: mixed.value,
      discard: [],
      choices: {},
      scores: {},
      round: 0,
      log: [],
    };
    for (const player of players) {
      const cards = state.deck.splice(0, HAND_SIZE);
      state.hands[player] = cards;
      state.choices[player] = null;
      state.scores[player] = 0;
      state.log.push({ type: 'dealt', player, cards: [...cards] });
    }
    return state;
  },
  activePlayers: pending,
  legalMoves(state, player) {
    if (!pending(state).includes(player)) return [];
    return (state.hands[player] as number[]).map((card) => ({ type: 'choose', card }));
  },
  applyMove(state, player, move) {
    const legal = cardsGame.legalMoves(state, player).map(canonical);
    if (!legal.includes(canonical(move))) throw new Error('Jugada no válida');
    const choices = { ...state.choices, [player]: move.card };
    const log: CardLog[] = [...state.log, { type: 'chose', player, card: move.card }];
    if (state.players.some((p) => choices[p] === null)) return { ...state, choices, log };

    const played: Record<PlayerId, number> = {};
    for (const p of state.players) played[p] = choices[p] as number;
    const best = Math.max(...Object.values(played));
    const hands: Record<PlayerId, number[]> = {};
    const scores = { ...state.scores };
    const cleared: Record<PlayerId, number | null> = {};
    for (const p of state.players) {
      hands[p] = (state.hands[p] as number[]).filter((card) => card !== played[p]);
      // Puntúa quien supere la mitad de la carta más alta: así son posibles los empates.
      if ((played[p] as number) * 2 > best) scores[p] = (scores[p] as number) + 1;
      cleared[p] = null;
    }
    return {
      ...state,
      hands,
      scores,
      choices: cleared,
      discard: [...state.discard, ...Object.values(played)],
      round: state.round + 1,
      log: [...log, { type: 'revealed', choices: played }],
    };
  },
  viewFor(state, player) {
    const handSizes: Record<PlayerId, number> = {};
    for (const p of state.players) handSizes[p] = (state.hands[p] as number[]).length;
    return {
      hand: [...(state.hands[player] as number[])],
      myChoice: state.choices[player] ?? null,
      ready: state.players.filter((p) => state.choices[p] !== null),
      handSizes,
      deckSize: state.deck.length,
      discard: [...state.discard],
      scores: { ...state.scores },
      round: state.round,
      log: state.log.map((entry) => visibleTo(entry, player)),
    };
  },
  result(state) {
    if (!finished(state)) return null;
    const best = Math.max(...Object.values(state.scores));
    return { winners: state.players.filter((p) => state.scores[p] === best), scores: { ...state.scores } };
  },
};

export const cardRandomBot: Bot<CardView, CardMove> = {
  chooseMove(_view, legalMoves, random) {
    return legalMoves[Math.floor(random() * legalMoves.length)] as CardMove;
  },
};

/** Sin bot `easy`, como un juego que no lo define. */
export const cards: GameEntry<CardState, CardMove, CardView> = {
  definition: cardsGame,
  bots: { normal: cardRandomBot },
};
