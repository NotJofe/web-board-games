// Tipos de Escaleras y serpientes. Reglas en docs/juegos/escaleras.md.
import type { PlayerId, RandomState } from '../../engine';

/** Única jugada del juego (R9). */
export type LaddersMove = { type: 'roll' };

/** Una escalera (`to` mayor que `from`) o una serpiente (`to` menor que `from`). */
export interface Jump {
  from: number;
  to: number;
}

/** Entradas de `log` (R26). */
export type LaddersEvent =
  | { type: 'rolled'; player: PlayerId; value: number }
  | { type: 'moved'; player: PlayerId; from: number; to: number }
  | { type: 'bounced'; player: PlayerId; from: number; to: number }
  | { type: 'climbed'; player: PlayerId; from: number; to: number }
  | { type: 'slid'; player: PlayerId; from: number; to: number }
  | { type: 'extraTurn'; player: PlayerId }
  | { type: 'won'; player: PlayerId };

export interface LaddersState {
  rng: RandomState;
  /** En orden de turno (R3). */
  players: PlayerId[];
  /** Casilla de cada jugador; 0 es fuera del tablero (R2). */
  positions: Record<PlayerId, number>;
  /** A quién le toca. Al terminar la partida se queda en el ganador. */
  current: PlayerId;
  /**
   * El tablero de esta partida (R7). Faltan en las partidas guardadas antes de que variara:
   * esas usan el tablero original.
   */
  ladders?: Jump[];
  snakes?: Jump[];
  log: LaddersEvent[];
}

/** Igual para todos, porque no hay información oculta (R24). */
export interface LaddersView {
  players: PlayerId[];
  positions: Record<PlayerId, number>;
  /** `null` si la partida terminó. */
  current: PlayerId | null;
  /** El tablero de esta partida (R7), siempre presente. */
  ladders: Jump[];
  snakes: Jump[];
  log: LaddersEvent[];
}
