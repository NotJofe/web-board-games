// Tipos de Pasa la fuente. Las citas (R#) son de docs/juegos/fuente.md.
import type { PlayerId, RandomState } from '../../engine';

/** Cada carta distinta de la baraja (R5). El número del maki son sus piezas. */
export type CardKind =
  | 'nigiri'
  | 'soySauce'
  | 'maki2'
  | 'maki3'
  | 'shrimpTempura'
  | 'vegetableTempura'
  | 'ginger'
  | 'pufferfish'
  | 'mochi';

/** Los 7 tipos de plato: las dos tempuras son un tipo, igual que los dos maki (R18). */
export type DishType =
  | 'nigiri'
  | 'soySauce'
  | 'maki'
  | 'tempura'
  | 'ginger'
  | 'pufferfish'
  | 'mochi';

export interface Card {
  /** Posición en el mazo ya barajado: no dice nada sobre la carta (R6). */
  id: number;
  kind: CardKind;
}

/** La única jugada: tomar una carta de la propia fuente (R7). `card` es su `id`. */
export type FuenteMove = { type: 'pick'; card: number };

/** Puntos de una ronda por tipo de plato (R13 a R19). El mochi puntúa al final (R20). */
export interface DishPoints {
  nigiri: number;
  soySauce: number;
  tempura: number;
  maki: number;
  ginger: number;
  pufferfish: number;
}

/** La mesa de un jugador, ya puntuada. */
export interface TableScore {
  points: DishPoints;
  /** Suma de `points`. Puede ser negativa (R19). */
  roundPoints: number;
  makiPieces: number;
}

export interface RoundResult extends TableScore {
  table: Card[];
  /** Acumulado de la partida tras esta ronda, todavía sin mochis. */
  total: number;
}

export interface FinalResult {
  /** Mochis juntados en las 3 rondas. */
  mochis: number;
  /** Puntos por mochis, incluido el premio (R23). */
  mochiPoints: number;
  /** Puntaje final. */
  total: number;
}

/** Entradas de `log` (R33). Son iguales para todos. */
export type FuenteEvent =
  | { type: 'revealed'; cards: Record<PlayerId, Card> }
  /** La carta que cada quien recibió y fue directa a su mesa (R11). */
  | { type: 'lastCards'; cards: Record<PlayerId, Card> }
  | { type: 'roundScored'; round: number; results: Record<PlayerId, RoundResult> }
  | { type: 'dealt'; round: number; handSize: number }
  | { type: 'gameScored'; results: Record<PlayerId, FinalResult> };

export interface FuenteState {
  rng: RandomState;
  /** En el orden de la mesa (R1). */
  players: PlayerId[];
  /** De 1 a 3. Al terminar se queda en 3. */
  round: number;
  /** La fuente de cada jugador. Todas vacías significa que la partida terminó. */
  hands: Record<PlayerId, Card[]>;
  /** `id` de la carta elegida y aún sin revelar, o `null` (R7). */
  choices: Record<PlayerId, number | null>;
  /** Platos de la ronda en curso. */
  tables: Record<PlayerId, Card[]>;
  /** Mochis de rondas ya puntuadas. */
  mochis: Record<PlayerId, number>;
  scores: Record<PlayerId, number>;
  deck: Card[];
  log: FuenteEvent[];
}

export interface FuenteView {
  /** De quién es la vista. */
  viewer: PlayerId;
  players: PlayerId[];
  round: number;
  /** La fuente propia. */
  hand: Card[];
  /** Cartas en cada fuente: todas tienen las mismas. 0 al terminar. */
  handSize: number;
  /** La carta propia elegida (sigue en `hand` hasta revelarse), o `null`. */
  choice: Card | null;
  /** Quién ya eligió. No dice qué. */
  chosen: Record<PlayerId, boolean>;
  tables: Record<PlayerId, Card[]>;
  mochis: Record<PlayerId, number>;
  scores: Record<PlayerId, number>;
  deckSize: number;
  /**
   * Solo en la última elección (`handSize` 2): las dos cartas entre las que estará la que
   * llegará sola a `viewer`, en el orden de DECK_COMPOSITION. En otro caso, `null` (R32).
   */
  lastCardOptions: CardKind[] | null;
  log: FuenteEvent[];
}
