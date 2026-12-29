// Tablero de docs/juegos/ludo.md (R6 a R11). Las tablas están copiadas a mano.
import { describe, expect, it } from 'vitest';
import {
  BOARD_SIZE, GOAL, GOAL_CELLS, HOME, HOME_CELLS, LANE_CELLS, LAST_COMMON_PROGRESS, SAFE_SQUARES,
  STAR_SQUARES, START_SQUARES, TRACK_CELLS, TRACK_LENGTH, cellOf, commonSquare,
  type Cell, type LudoColor,
} from '..';

const COLORS: LudoColor[] = ['red', 'green', 'yellow', 'blue'];
type Pair = [number, number];
const parse = (text: string): Pair[] =>
  text.split(' ').map((p) => p.split(',').map(Number) as Pair);
const pair = (c: Cell): Pair => [c.column, c.row];
const key = (c: Cell) => `${c.column},${c.row}`;

const TRACK = parse(
  '1,6 2,6 3,6 4,6 5,6 6,5 6,4 6,3 6,2 6,1 6,0 7,0 8,0 ' +
    '8,1 8,2 8,3 8,4 8,5 9,6 10,6 11,6 12,6 13,6 14,6 14,7 14,8 ' +
    '13,8 12,8 11,8 10,8 9,8 8,9 8,10 8,11 8,12 8,13 8,14 7,14 6,14 ' +
    '6,13 6,12 6,11 6,10 6,9 5,8 4,8 3,8 2,8 1,8 0,8 0,7 0,6',
);
const LANES: Record<LudoColor, Pair[]> = {
  red: parse('1,7 2,7 3,7 4,7 5,7'),
  green: parse('7,1 7,2 7,3 7,4 7,5'),
  yellow: parse('13,7 12,7 11,7 10,7 9,7'),
  blue: parse('7,13 7,12 7,11 7,10 7,9'),
};
const GOALS: Record<LudoColor, Pair> = { red: [6, 7], green: [7, 6], yellow: [8, 7], blue: [7, 8] };
const HOMES: Record<LudoColor, Pair[]> = {
  red: parse('1,1 4,1 1,4 4,4'),
  green: parse('10,1 13,1 10,4 13,4'),
  yellow: parse('10,10 13,10 10,13 13,13'),
  blue: parse('1,10 4,10 1,13 4,13'),
};
/** Un cuarto de vuelta en el sentido del reloj (la fila crece hacia abajo). */
const turn = ([column, row]: Pair): Pair => [14 - row, column];
const STARTS = { red: 0, green: 13, yellow: 26, blue: 39 };

describe('geometría del tablero', () => {
  it('R6, R7, R8: tamaños y constantes', () => {
    expect([BOARD_SIZE, TRACK_LENGTH, HOME, LAST_COMMON_PROGRESS, GOAL]).toEqual([15, 52, -1, 50, 56]);
  });

  it('R7: las 52 casillas son las de la tabla y no se repiten', () => {
    expect(TRACK_CELLS.map(pair)).toEqual(TRACK);
    expect(new Set(TRACK_CELLS.map(key)).size).toBe(52);
  });

  it('R7: cada tramo es el anterior girado 90 grados', () => {
    for (let i = 0; i < 52; i++) {
      expect(pair(TRACK_CELLS[(i + 13) % 52]!), `casilla ${i}`).toEqual(turn(pair(TRACK_CELLS[i]!)));
    }
  });

  it.each([1, 2, 3])('R6, R10: pasillos, meta y casas girados %i cuartos de vuelta', (quarter) => {
    const color = COLORS[quarter]!;
    const previous = COLORS[quarter - 1]!;
    expect(LANE_CELLS[color].map(pair)).toEqual(LANE_CELLS[previous].map((c) => turn(pair(c))));
    expect(pair(GOAL_CELLS[color])).toEqual(turn(pair(GOAL_CELLS[previous])));
    // Los lugares de casa giran como conjunto; la numeración se lee siempre igual.
    expect(HOME_CELLS[color].map(pair).sort()).toEqual(
      HOME_CELLS[previous].map((c) => turn(pair(c))).sort(),
    );
  });

  it('R7: casillas contiguas, salvo las 4 diagonales previstas', () => {
    const diagonals: number[] = [];
    for (let i = 0; i < 52; i++) {
      const a = TRACK_CELLS[i]!;
      const b = TRACK_CELLS[(i + 1) % 52]!;
      const dx = Math.abs(a.column - b.column);
      const dy = Math.abs(a.row - b.row);
      if (dx === 1 && dy === 1) diagonals.push(i);
      else expect(dx + dy, `de ${i} a ${(i + 1) % 52}`).toBe(1);
    }
    expect(diagonals).toEqual([4, 17, 30, 43]);
  });

  it('R10: pasillo, meta y casas de cada color', () => {
    for (const color of COLORS) {
      expect(LANE_CELLS[color].map(pair), color).toEqual(LANES[color]);
      expect(pair(GOAL_CELLS[color]), color).toEqual(GOALS[color]);
      expect(HOME_CELLS[color].map(pair), color).toEqual(HOMES[color]);
    }
  });

  it('R6, R10: recorrido, pasillos, metas y casas no se solapan y caben en el tablero', () => {
    const all = [
      ...TRACK_CELLS,
      ...COLORS.flatMap((c) => [...LANE_CELLS[c], GOAL_CELLS[c], ...HOME_CELLS[c]]),
    ];
    expect(all).toHaveLength(52 + 4 * (5 + 1 + 4));
    expect(new Set(all.map(key)).size).toBe(all.length);
    expect(all.map(key)).not.toContain('7,7');
    for (const { column, row } of all) {
      for (const value of [column, row]) {
        expect(Number.isInteger(value) && value >= 0 && value <= 14, `${column},${row}`).toBe(true);
      }
    }
  });

  it('R9, R11: salidas, estrellas y seguras', () => {
    expect(START_SQUARES).toEqual(STARTS);
    expect([...STAR_SQUARES]).toEqual([8, 21, 34, 47]);
    expect([...SAFE_SQUARES].sort((a, b) => a - b)).toEqual([0, 8, 13, 21, 26, 34, 39, 47]);
  });

  it.each([
    ['red', 0, 50, 51], ['green', 13, 11, 12], ['yellow', 26, 24, 25], ['blue', 39, 37, 38],
  ] as const)('R9: commonSquare de %s en sus límites', (color, start, last, never) => {
    expect(commonSquare(color, -1)).toBeNull();
    expect(commonSquare(color, 0)).toBe(start);
    expect(commonSquare(color, 50)).toBe(last);
    for (const progress of [51, 55, 56]) expect(commonSquare(color, progress), `${progress}`).toBeNull();
    const visited = Array.from({ length: 51 }, (_, p) => commonSquare(color, p));
    expect(new Set(visited).size).toBe(51);
    expect(visited).not.toContain(never);
  });

  it('R9: el paso de la casilla 51 a la 0', () => {
    expect([commonSquare('green', 38), commonSquare('green', 39)]).toEqual([51, 0]);
    expect([commonSquare('yellow', 25), commonSquare('yellow', 26)]).toEqual([51, 0]);
    expect([commonSquare('blue', 12), commonSquare('blue', 13)]).toEqual([51, 0]);
  });

  it('R8, R9, R10: cellOf en los límites de cada tramo', () => {
    for (const color of COLORS) {
      const start = STARTS[color];
      for (let token = 0; token < 4; token++) {
        expect(pair(cellOf(color, -1, token)), `${color} casa ${token}`).toEqual(HOMES[color][token]);
      }
      expect(pair(cellOf(color, 0, 0))).toEqual(TRACK[start]);
      expect(pair(cellOf(color, 50, 1))).toEqual(TRACK[(start + 50) % 52]);
      expect(pair(cellOf(color, 51, 2))).toEqual(LANES[color][0]);
      expect(pair(cellOf(color, 55, 3))).toEqual(LANES[color][4]);
      expect(pair(cellOf(color, 56, 0))).toEqual(GOALS[color]);
    }
  });
});
