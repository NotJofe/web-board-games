// Medidas del dibujo, en unidades del SVG. Cada casilla mide `CELL`.
export const CELL = 100;
export const SIZE = 10 * CELL;
/** Franja bajo el tablero donde esperan las fichas en la casilla 0. */
export const START_HEIGHT = 90;

export interface Point {
  x: number;
  y: number;
}

/** Esquina superior izquierda de una casilla, numerada en zigzag desde abajo a la izquierda. */
export function corner(square: number): Point {
  const row = Math.floor((square - 1) / 10);
  const step = (square - 1) % 10;
  const column = row % 2 === 0 ? step : 9 - step;
  return { x: column * CELL, y: (9 - row) * CELL };
}

/** Punto donde se apoyan escaleras y serpientes: algo bajo el centro, lejos del número. */
export function anchor(square: number): Point {
  const { x, y } = corner(square);
  return { x: x + CELL / 2, y: y + CELL * 0.62 };
}

/** Sitio y tamaño de la ficha `index` de las `count` que comparten casilla. */
export function tokenSpot(square: number, index: number, count: number) {
  if (square === 0) return { x: 240 + index * 90, y: SIZE + START_HEIGHT / 2, size: 58 };
  const { x, y } = corner(square);
  if (count <= 1) return { x: x + 50, y: y + 66, size: 56 };
  if (count === 2) return { x: x + 27 + index * 46, y: y + 66, size: 42 };
  const columns = count <= 4 ? 2 : 3;
  const width = CELL / columns;
  return {
    x: x + width * ((index % columns) + 0.5),
    y: y + 53 + Math.floor(index / columns) * 31,
    size: columns === 2 ? 34 : 30,
  };
}
