// Tipos de Vitral. Las citas (R#) son de docs/juegos/vitral.md.
import type { PlayerId, RandomState } from '../../engine';

/** Los 5 colores, en el orden de R6: ámbar, esmeralda, amatista, cuarzo y perla. */
export type GlassColor = 'amber' | 'emerald' | 'amethyst' | 'quartz' | 'pearl';

/** Cantidad de vidrios de cada color. Saco, horno, bandejas y mesón no tienen orden. */
export type Glass = Record<GlassColor, number>;

export type GlassSource = number | 'center';

/**
 * La única jugada (R11). `source` es la bandeja (desde 0) o el mesón; `row`, la fila del
 * banco (0 a 4) o `null` para mandar todo al cajón de roturas.
 */
export type VitralMove = {
  type: 'take';
  source: GlassSource;
  color: GlassColor;
  row: number | null;
};

/** Una fila del banco con vidrios (R8). */
export interface BenchRow {
  color: GlassColor;
  count: number;
}

/** El taller de un jugador. */
export interface Board {
  /** Las 5 filas del banco; `null` es una fila vacía. La fila `i` admite `i + 1`. */
  rows: (BenchRow | null)[];
  /** Ventanal de 5 x 5: `true` si hay vidrio montado. El color lo da la posición (R9). */
  wall: boolean[][];
  /** Huecos ocupados del cajón de roturas, en orden (R10). */
  broken: (GlassColor | 'key')[];
  score: number;
}

/** Un vidrio montado al final de la ronda (R23, R24). */
export interface Tile {
  row: number;
  col: number;
  color: GlassColor;
  /** Vidrios seguidos en su fila, contando este. */
  h: number;
  /** Vidrios seguidos en su columna, contando este. */
  v: number;
  points: number;
}

/** Bonificaciones finales de un ventanal (R30): cuántas de cada una y los puntos. */
export interface WallBonus {
  rows: number;
  columns: number;
  colors: number;
  points: number;
}

/** `'row'`: fila completa; `'roundLimit'`: ronda 10; `'noGlass'`: no quedan vidrios (R29). */
export type EndReason = 'row' | 'roundLimit' | 'noGlass';

/** Entradas de `log` (R39). Son iguales para todos. */
export type VitralEvent =
  | {
      type: 'took';
      player: PlayerId;
      source: GlassSource;
      color: GlassColor;
      /** Vidrios tomados: `placed + broken + discarded`. */
      count: number;
      row: number | null;
      /** A la fila del banco. */
      placed: number;
      /** Al cajón de roturas (sin contar la llave). */
      broken: number;
      /** Directos al horno por no caber en el cajón (R18). */
      discarded: number;
      /** Recibió la llave en esta jugada (R14). */
      key: boolean;
      /** Lo que pasó de la bandeja al mesón (R13). Todo en 0 si tomó del mesón. */
      leftovers: Glass;
    }
  | ({ type: 'tiled'; player: PlayerId } & Tile)
  | {
      type: 'roundScored';
      player: PlayerId;
      round: number;
      /** Puntos de montaje. */
      gained: number;
      /** Suma de los huecos ocupados, aunque el mínimo 0 reste menos (R25). */
      penalty: number;
      score: number;
    }
  | { type: 'roundStarted'; round: number; starter: PlayerId; trays: Glass[]; refilled: boolean }
  | ({ type: 'bonus'; player: PlayerId; score: number } & WallBonus)
  | { type: 'gameEnded'; reason: EndReason };

export interface VitralState {
  rng: RandomState;
  /** En el orden de la mesa (R1). */
  players: PlayerId[];
  /** De 1 a 10. Al terminar se queda en la última. */
  round: number;
  /** Quién abrió la ronda (R26). */
  starter: PlayerId;
  /** Quién tiene el turno; `null` si la partida terminó. */
  current: PlayerId | null;
  trays: Glass[];
  center: Glass;
  /** Quién tiene la llave en esta ronda; `null` si está en el mesón. */
  keyHolder: PlayerId | null;
  boards: Record<PlayerId, Board>;
  bag: Glass;
  kiln: Glass;
  log: VitralEvent[];
}

/** Todo el taller es público (R36): es el estado sin `rng`, igual para todos. */
export interface VitralView {
  players: PlayerId[];
  round: number;
  starter: PlayerId;
  current: PlayerId | null;
  trays: Glass[];
  center: Glass;
  keyHolder: PlayerId | null;
  boards: Record<PlayerId, Board>;
  bag: Glass;
  kiln: Glass;
  log: VitralEvent[];
}
