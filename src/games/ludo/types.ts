// Tipos de Ludo. Las citas (R#) son de docs/juegos/ludo.md.
import type { PlayerId, RandomState } from '../../engine';

export type LudoColor = 'red' | 'green' | 'yellow' | 'blue';

/** Antes de lanzar (`roll`) o con el dado a la vista (`move`: mover o pasar) (R12). */
export type LudoPhase = 'roll' | 'move';

/** `token` es el número de ficha, de 0 a 3 (R5, R14). */
export type LudoMove = { type: 'roll' } | { type: 'move'; token: number } | { type: 'pass' };

/** Motivos del tiro extra, siempre en este orden (R22). */
export type LudoExtraTurnReason = 'six' | 'capture' | 'goal';

/** Entradas de `log` (R36). `from` y `to` son progresos (R8). */
export type LudoEvent =
  | { type: 'rolled'; player: PlayerId; value: number }
  | { type: 'threeSixes'; player: PlayerId }
  | { type: 'noMoves'; player: PlayerId }
  | { type: 'moved'; player: PlayerId; token: number; from: number; to: number }
  /** `player` es el dueño de la ficha comida; `by`, quien la come; `square`, la casilla común. */
  | { type: 'captured'; player: PlayerId; token: number; from: number; by: PlayerId; square: number }
  | { type: 'finished'; player: PlayerId; token: number }
  | { type: 'won'; player: PlayerId }
  | { type: 'passed'; player: PlayerId }
  | { type: 'extraTurn'; player: PlayerId; reasons: LudoExtraTurnReason[] };

export interface LudoRoll {
  player: PlayerId;
  value: number;
}

export interface LudoState {
  rng: RandomState;
  /** En orden de turno (R4). */
  players: PlayerId[];
  colors: Record<PlayerId, LudoColor>;
  /** Progreso de las 4 fichas de cada jugador (R8). */
  tokens: Record<PlayerId, number[]>;
  /** A quién le toca. Al terminar la partida se queda en el ganador. */
  current: PlayerId;
  /** El número en juego; `null` antes de lanzar. */
  die: number | null;
  lastRoll: LudoRoll | null;
  /** Seises seguidos del turno actual (R23). */
  sixes: number;
  log: LudoEvent[];
}

/** Igual para todos, porque no hay información oculta (R34). */
export interface LudoView {
  players: PlayerId[];
  colors: Record<PlayerId, LudoColor>;
  tokens: Record<PlayerId, number[]>;
  /** `null` si la partida terminó. */
  current: PlayerId | null;
  phase: LudoPhase;
  die: number | null;
  /** Sigue a la vista después de cambiar el turno. */
  lastRoll: LudoRoll | null;
  sixes: number;
  log: LudoEvent[];
}
