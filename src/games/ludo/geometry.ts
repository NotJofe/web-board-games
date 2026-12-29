// Tablero de Ludo: datos y funciones puras para reglas, tablero y bot.
// Las citas (R#) son de docs/juegos/ludo.md.
import type { LudoColor } from './types';

/** Celda de la cuadrícula; `(0, 0)` es la esquina de arriba a la izquierda (R6). */
export interface Cell {
  readonly column: number;
  readonly row: number;
}

export const BOARD_SIZE = 15;
/** Casillas del recorrido común (R7). */
export const TRACK_LENGTH = 52;
/** Progreso de una ficha en casa (R8). */
export const HOME = -1;
/** Último progreso en el recorrido común; del siguiente a `GOAL - 1` es el pasillo (R8). */
export const LAST_COMMON_PROGRESS = 50;
/** Progreso de una ficha en la meta (R8). */
export const GOAL = 56;

/** Casilla común de salida de cada color (R9). */
export const START_SQUARES: Readonly<Record<LudoColor, number>> = {
  red: 0,
  green: 13,
  yellow: 26,
  blue: 39,
};

/** R11. */
export const STAR_SQUARES: readonly number[] = [8, 21, 34, 47];
export const SAFE_SQUARES: readonly number[] = [0, 8, 13, 21, 26, 34, 39, 47];

const cell = (column: number, row: number): Cell => ({ column, row });

/** Un cuarto de vuelta en el sentido del reloj alrededor del centro. */
const turn = ({ column, row }: Cell): Cell => cell(BOARD_SIZE - 1 - row, column);

/** Casillas 0 a 12 (R7); los demás tramos son este mismo, girado. */
const RED_TRACK: readonly Cell[] = [
  cell(1, 6), cell(2, 6), cell(3, 6), cell(4, 6), cell(5, 6),
  cell(6, 5), cell(6, 4), cell(6, 3), cell(6, 2), cell(6, 1), cell(6, 0),
  cell(7, 0), cell(8, 0),
];
const GREEN_TRACK = RED_TRACK.map(turn);
const YELLOW_TRACK = GREEN_TRACK.map(turn);
const BLUE_TRACK = YELLOW_TRACK.map(turn);

/** Las 52 casillas comunes; la posición en la lista es el número de casilla (R7). */
export const TRACK_CELLS: readonly Cell[] = [
  ...RED_TRACK,
  ...GREEN_TRACK,
  ...YELLOW_TRACK,
  ...BLUE_TRACK,
];

const RED_LANE: readonly Cell[] = [cell(1, 7), cell(2, 7), cell(3, 7), cell(4, 7), cell(5, 7)];
const GREEN_LANE = RED_LANE.map(turn);
const YELLOW_LANE = GREEN_LANE.map(turn);
const BLUE_LANE = YELLOW_LANE.map(turn);

/** Pasillo de cada color, del progreso 51 al 55 (R10). */
export const LANE_CELLS: Readonly<Record<LudoColor, readonly Cell[]>> = {
  red: RED_LANE,
  green: GREEN_LANE,
  yellow: YELLOW_LANE,
  blue: BLUE_LANE,
};

/** Dónde se colocan en la meta las fichas de cada color (R10). */
export const GOAL_CELLS: Readonly<Record<LudoColor, Cell>> = {
  red: cell(6, 7),
  green: cell(7, 6),
  yellow: cell(8, 7),
  blue: cell(7, 8),
};

function homeCells(column: number, row: number): readonly Cell[] {
  return [cell(column, row), cell(column + 3, row), cell(column, row + 3), cell(column + 3, row + 3)];
}

/** Lugar en casa de las fichas 0 a 3 de cada color (R10). */
export const HOME_CELLS: Readonly<Record<LudoColor, readonly Cell[]>> = {
  red: homeCells(1, 1),
  green: homeCells(10, 1),
  yellow: homeCells(10, 10),
  blue: homeCells(1, 10),
};

/** Casilla común (0 a 51) de ese progreso; `null` en casa, pasillo o meta (R9). */
export function commonSquare(color: LudoColor, progress: number): number | null {
  if (progress < 0 || progress > LAST_COMMON_PROGRESS) return null;
  return (START_SQUARES[color] + progress) % TRACK_LENGTH;
}

/**
 * Celda donde se dibuja una ficha. `token` (0 a 3) solo importa en casa.
 * Lanza un error si el progreso o la ficha no existen.
 */
export function cellOf(color: LudoColor, progress: number, token: number): Cell {
  const square = commonSquare(color, progress);
  let found: Cell | undefined;
  if (progress === HOME) found = HOME_CELLS[color][token];
  else if (progress === GOAL) found = GOAL_CELLS[color];
  else if (square !== null) found = TRACK_CELLS[square];
  else found = LANE_CELLS[color][progress - LAST_COMMON_PROGRESS - 1];
  if (!found) throw new Error(`No hay celda para el progreso ${progress}, ficha ${token}`);
  return found;
}
