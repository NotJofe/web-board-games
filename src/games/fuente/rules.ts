// Reglas de Pasa la fuente. Las citas (R#) son de docs/juegos/fuente.md.
import { createRandom, shuffle } from '../../engine';
import type { GameDefinition, GameResult, PlayerId } from '../../engine';
import type {
  Card,
  CardKind,
  DishPoints,
  DishType,
  FinalResult,
  FuenteEvent,
  FuenteMove,
  FuenteState,
  FuenteView,
  RoundResult,
  TableScore,
} from './types';

export const ROUNDS = 3;

/** Cuántas cartas hay de cada una: 112 en total (R5). */
export const DECK_COMPOSITION: Readonly<Record<CardKind, number>> = {
  nigiri: 24,
  soySauce: 10,
  maki2: 12,
  maki3: 8,
  shrimpTempura: 10,
  vegetableTempura: 10,
  ginger: 10,
  pufferfish: 12,
  mochi: 16,
};

export const DISH_TYPE: Readonly<Record<CardKind, DishType>> = {
  nigiri: 'nigiri',
  soySauce: 'soySauce',
  maki2: 'maki',
  maki3: 'maki',
  shrimpTempura: 'tempura',
  vegetableTempura: 'tempura',
  ginger: 'ginger',
  pufferfish: 'pufferfish',
  mochi: 'mochi',
};

/** Cartas por fuente según cuántos juegan (R3). */
export const HAND_SIZE_BY_COUNT: Readonly<Record<number, number>> = { 2: 8, 3: 8, 4: 7, 5: 7 };

export const MAKI_PIECES: Readonly<Partial<Record<CardKind, number>>> = { maki2: 2, maki3: 3 };

const NIGIRI_POINTS = 2; // R13
const SOY_SAUCE_POINTS = 2; // R14
const TEMPURA_PAIR_POINTS = 8; // R15
const SINGLE_PUFFERFISH_POINTS = 5; // R19
const MAKI_FIRST = { alone: 8, tied: 4 }; // R17
const MAKI_SECOND = { alone: 4, tied: 2 };
const MAKI_SECOND_MIN_PLAYERS = 3;
const MOCHI_POINTS = 1; // R23
const MOCHI_PRIZE = { alone: 6, tied: 3 };

/** Sentido en que pasan las fuentes en esa ronda (R9). */
export function passDirection(round: number): 'next' | 'previous' {
  return round === 2 ? 'previous' : 'next';
}

function countKind(table: readonly Card[], kind: CardKind): number {
  return table.filter((card) => card.kind === kind).length;
}

export function makiPieces(table: readonly Card[]): number {
  return table.reduce((sum, card) => sum + (MAKI_PIECES[card.kind] ?? 0), 0); // R16
}

/** R18: un solo jengibre, un punto por cada otro tipo presente. */
function gingerPoints(table: readonly Card[]): number {
  const types = new Set(table.map((card) => DISH_TYPE[card.kind]));
  return types.delete('ginger') ? types.size : 0;
}

/** R19. */
function pufferfishPoints(count: number): number {
  if (count === 0) return 0;
  return count === 1 ? SINGLE_PUFFERFISH_POINTS : -count;
}

/** Todo lo que una mesa puntúa por sí sola. El maki depende de las demás (R17). */
function dishPoints(table: readonly Card[], maki: number): DishPoints {
  const nigiri = countKind(table, 'nigiri');
  const pairs = Math.min(
    countKind(table, 'shrimpTempura'),
    countKind(table, 'vegetableTempura'),
  );
  return {
    nigiri: nigiri * NIGIRI_POINTS,
    soySauce: countKind(table, 'soySauce') * nigiri * SOY_SAUCE_POINTS,
    tempura: pairs * TEMPURA_PAIR_POINTS,
    maki,
    ginger: gingerPoints(table),
    pufferfish: pufferfishPoints(countKind(table, 'pufferfish')),
  };
}

/** Premio de maki de cada jugador, en el mismo orden que sus piezas (R17). */
export function makiPrizes(pieces: readonly number[]): number[] {
  const most = Math.max(0, ...pieces);
  const leaders = pieces.filter((value) => value === most).length;
  const second = Math.max(0, ...pieces.filter((value) => value < most));
  const seconds = pieces.filter((value) => value === second).length;
  const hasSecond = pieces.length >= MAKI_SECOND_MIN_PLAYERS && leaders === 1 && second > 0;
  return pieces.map((value) => {
    if (most > 0 && value === most) return leaders === 1 ? MAKI_FIRST.alone : MAKI_FIRST.tied;
    if (hasSecond && value === second) {
      return seconds === 1 ? MAKI_SECOND.alone : MAKI_SECOND.tied;
    }
    return 0;
  });
}

/**
 * Puntúa las mesas de todos. Sirve al final de la ronda y también a mitad, como estimación
 * de "si la ronda terminara ahora" (con `view.players` y `view.tables`).
 */
export function scoreTables(
  players: readonly PlayerId[],
  tables: Readonly<Record<PlayerId, readonly Card[]>>,
): Record<PlayerId, TableScore> {
  const pieces = players.map((player) => makiPieces(tables[player] as Card[]));
  const prizes = makiPrizes(pieces);
  return Object.fromEntries(
    players.map((player, i) => {
      const points = dishPoints(tables[player] as Card[], prizes[i] as number);
      const roundPoints = Object.values(points).reduce((sum, value) => sum + value, 0);
      return [player, { points, roundPoints, makiPieces: pieces[i] as number }];
    }),
  );
}

/** Puntos de los mochis de cada jugador, en el mismo orden que sus cantidades (R23). */
export function mochiPoints(mochis: readonly number[]): number[] {
  const most = Math.max(0, ...mochis);
  const leaders = mochis.filter((value) => value === most).length;
  const prize = leaders === 1 ? MOCHI_PRIZE.alone : MOCHI_PRIZE.tied;
  return mochis.map(
    (value) => value * MOCHI_POINTS + (most > 0 && value === most ? prize : 0),
  );
}

/** Un registro con un valor por jugador, en el orden de la mesa. */
function byPlayer<T>(
  players: readonly PlayerId[],
  value: (player: PlayerId, index: number) => T,
): Record<PlayerId, T> {
  return Object.fromEntries(players.map((player, i) => [player, value(player, i)]));
}

/** La partida termina cuando se vacían las fuentes y no se reparten otras (R25). */
function isOver(state: FuenteState): boolean {
  return state.players.every((player) => (state.hands[player] as Card[]).length === 0);
}

function activePlayers(state: FuenteState): PlayerId[] {
  if (isOver(state)) return [];
  return state.players.filter((player) => state.choices[player] === null); // R7
}

function legalMoves(state: FuenteState, player: PlayerId): FuenteMove[] {
  if (!activePlayers(state).includes(player)) return [];
  return (state.hands[player] as Card[]).map((card) => ({ type: 'pick', card: card.id }));
}

/** R29: se compara el contenido; no se admiten campos de más. */
function isSameMove(move: FuenteMove, option: FuenteMove): boolean {
  return Object.keys(move).length === 2 && move.type === option.type && move.card === option.card;
}

/** Reparte una fuente a cada jugador desde arriba del mazo (R3). */
function deal(players: readonly PlayerId[], deck: readonly Card[]) {
  const size = HAND_SIZE_BY_COUNT[players.length] as number;
  return {
    hands: byPlayer(players, (_, i) => deck.slice(i * size, (i + 1) * size)),
    deck: deck.slice(players.length * size),
    size,
  };
}

/** R8: las cartas elegidas salen de las fuentes y van a las mesas. */
function reveal(state: FuenteState): FuenteState {
  const cards = byPlayer(
    state.players,
    (player) =>
      (state.hands[player] as Card[]).find((card) => card.id === state.choices[player]) as Card,
  );
  return {
    ...state,
    hands: byPlayer(state.players, (player) =>
      (state.hands[player] as Card[]).filter((card) => card.id !== state.choices[player]),
    ),
    choices: byPlayer(state.players, () => null),
    tables: byPlayer(state.players, (player) =>
      (state.tables[player] as Card[]).concat(cards[player] as Card),
    ),
    log: state.log.concat({ type: 'revealed', cards }),
  };
}

/** R9, R10. */
function passHands(state: FuenteState): FuenteState {
  const count = state.players.length;
  const step = passDirection(state.round) === 'next' ? -1 : 1; // de quién se recibe
  return {
    ...state,
    hands: byPlayer(
      state.players,
      (_, i) => state.hands[state.players[(i + step + count) % count] as PlayerId] as Card[],
    ),
  };
}

/** R11: si a cada quien le queda una sola carta, va a su mesa sin elegirla. */
function placeLastCards(state: FuenteState): FuenteState {
  if (state.players.some((player) => (state.hands[player] as Card[]).length !== 1)) return state;
  const cards = byPlayer(state.players, (player) => (state.hands[player] as Card[])[0] as Card);
  return {
    ...state,
    hands: byPlayer(state.players, () => []),
    tables: byPlayer(state.players, (player) =>
      (state.tables[player] as Card[]).concat(cards[player] as Card),
    ),
    log: state.log.concat({ type: 'lastCards', cards }),
  };
}

/** R21: puntúa la ronda, guarda los mochis y vacía las mesas. */
function scoreRound(state: FuenteState): FuenteState {
  const scored = scoreTables(state.players, state.tables);
  const results = byPlayer(state.players, (player): RoundResult => {
    const score = scored[player] as TableScore;
    return {
      ...score,
      table: state.tables[player] as Card[],
      total: (state.scores[player] as number) + score.roundPoints,
    };
  });
  return {
    ...state,
    scores: byPlayer(state.players, (player) => (results[player] as RoundResult).total),
    mochis: byPlayer(
      state.players,
      (player) =>
        (state.mochis[player] as number) + countKind(state.tables[player] as Card[], 'mochi'),
    ),
    tables: byPlayer(state.players, () => []),
    log: state.log.concat({ type: 'roundScored', round: state.round, results }),
  };
}

function startNextRound(state: FuenteState): FuenteState {
  const round = state.round + 1;
  const { hands, deck, size } = deal(state.players, state.deck);
  return {
    ...state,
    round,
    hands,
    deck,
    log: state.log.concat({ type: 'dealt', round, handSize: size }),
  };
}

/** R23: los mochis puntúan al terminar la última ronda. */
function scoreMochis(state: FuenteState): FuenteState {
  const points = mochiPoints(state.players.map((player) => state.mochis[player] as number));
  const results = byPlayer(state.players, (player, i): FinalResult => ({
    mochis: state.mochis[player] as number,
    mochiPoints: points[i] as number,
    total: (state.scores[player] as number) + (points[i] as number),
  }));
  return {
    ...state,
    scores: byPlayer(state.players, (player) => (results[player] as FinalResult).total),
    log: state.log.concat({ type: 'gameScored', results }),
  };
}

/** R12: todo lo que pasa cuando elige la última persona. */
function resolvePicks(state: FuenteState): FuenteState {
  const passed = placeLastCards(passHands(reveal(state)));
  if (!isOver(passed)) return passed;
  const scored = scoreRound(passed);
  return scored.round < ROUNDS ? startNextRound(scored) : scoreMochis(scored);
}

function applyMove(state: FuenteState, player: PlayerId, move: FuenteMove): FuenteState {
  if (!legalMoves(state, player).some((option) => isSameMove(move, option))) {
    throw new Error('Jugada no válida');
  }
  const chosen = { ...state, choices: { ...state.choices, [player]: move.card } };
  return activePlayers(chosen).length > 0 ? chosen : resolvePicks(chosen);
}

/** R24: mayor total; si empatan, más mochis; si persiste, comparten. */
function result(state: FuenteState): GameResult | null {
  if (!isOver(state)) return null; // R25
  const scores = byPlayer(state.players, (player) => state.scores[player] as number);
  const best = Math.max(...Object.values(scores));
  const tied = state.players.filter((player) => scores[player] === best);
  const mochis = Math.max(...tied.map((player) => state.mochis[player] as number));
  return { winners: tied.filter((player) => state.mochis[player] === mochis), scores };
}

function copyCard(card: Card): Card {
  return { id: card.id, kind: card.kind };
}

function copyCards(cards: readonly Card[]): Card[] {
  return cards.map(copyCard);
}

/** Copia una entrada sin compartir nada con el estado. Todo el registro es público (R33). */
function copyEvent(event: FuenteEvent): FuenteEvent {
  return JSON.parse(JSON.stringify(event)) as FuenteEvent;
}

/**
 * R32: en la última elección se muestran los dos tipos que tiene quien le pasa la fuente a
 * `player`. Se ordenan para no delatar cuál tomará; no salen ids.
 */
function lastCardOptions(state: FuenteState, player: PlayerId): CardKind[] | null {
  const index = state.players.indexOf(player);
  if (index < 0 || (state.hands[player] as Card[]).length !== 2) return null;
  const step = passDirection(state.round) === 'next' ? -1 : 1; // R9
  const count = state.players.length;
  const giver = state.players[(index + step + count) % count] as PlayerId;
  const kinds = (state.hands[giver] as Card[]).map((card) => card.kind);
  const order = Object.keys(DECK_COMPOSITION);
  return kinds.sort((a, b) => order.indexOf(a) - order.indexOf(b));
}

/** R31, R32: se construye campo por campo; de las fuentes ajenas solo sale R32. */
function viewFor(state: FuenteState, player: PlayerId): FuenteView {
  const hand = state.hands[player] ?? [];
  const choice = hand.find((card) => card.id === state.choices[player]);
  const first = state.players[0] as PlayerId;
  return {
    viewer: player,
    players: [...state.players],
    round: state.round,
    hand: copyCards(hand),
    handSize: (state.hands[first] as Card[]).length,
    choice: choice ? copyCard(choice) : null,
    chosen: byPlayer(state.players, (other) => state.choices[other] !== null),
    tables: byPlayer(state.players, (other) => copyCards(state.tables[other] as Card[])),
    mochis: byPlayer(state.players, (other) => state.mochis[other] as number),
    scores: byPlayer(state.players, (other) => state.scores[other] as number),
    deckSize: state.deck.length,
    lastCardOptions: lastCardOptions(state, player),
    log: state.log.map(copyEvent),
  };
}

/** Las 112 cartas barajadas; el `id` se pone después de barajar (R2, R6). */
function newDeck(seed: number) {
  const kinds = (Object.keys(DECK_COMPOSITION) as CardKind[]).flatMap((kind) =>
    Array<CardKind>(DECK_COMPOSITION[kind]).fill(kind),
  );
  const shuffled = shuffle(createRandom(seed), kinds);
  return { deck: shuffled.value.map((kind, i) => ({ id: i + 1, kind })), rng: shuffled.rng };
}

export const fuenteGame: GameDefinition<FuenteState, FuenteMove, FuenteView> = {
  id: 'fuente',
  stateVersion: 1,
  minPlayers: 2, // R1
  maxPlayers: 5,
  hasHiddenInfo: true, // R31
  setup(players, seed) {
    if (!HAND_SIZE_BY_COUNT[players.length]) {
      throw new Error('Pasa la fuente es para 2 a 5 jugadores');
    }
    const shuffled = newDeck(seed);
    const { hands, deck } = deal(players, shuffled.deck);
    // R4
    return {
      rng: shuffled.rng,
      players: [...players],
      round: 1,
      hands,
      choices: byPlayer(players, () => null),
      tables: byPlayer(players, () => []),
      mochis: byPlayer(players, () => 0),
      scores: byPlayer(players, () => 0),
      deck,
      log: [],
    };
  },
  activePlayers,
  legalMoves,
  applyMove,
  viewFor,
  result,
};
