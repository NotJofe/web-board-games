// Medidas del dibujo, en unidades del SVG. Cada celda mide `CELL`.
import { BOARD_SIZE, HOME, cellOf, type Cell, type LudoColor } from '..';

export const CELL = 100;
export const SIZE = BOARD_SIZE * CELL;

export const center = ({ column, row }: Cell) => ({
  x: (column + 0.5) * CELL,
  y: (row + 0.5) * CELL,
});

export interface Piece {
  player: string;
  token: number;
  color: LudoColor;
  progress: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface Placed extends Piece {
  x: number;
  y: number;
  size: number;
  /** Cuántas fichas del mismo jugador hay en ese sitio. */
  count: number;
  /** Dónde se escribe ese número: abajo, o hacia fuera si la celda se comparte. */
  label: Point;
}

/** Acerca al interior lo que, a `margin` del borde o más, quedaría cortado. */
const within = (value: number, margin: number) => Math.min(SIZE - margin, Math.max(margin, value));

/** Sitio de cada ficha. Las de un jugador en una celda se apilan; cada jugador tiene su lado. */
export function place(pieces: readonly Piece[]): Placed[] {
  const cells = pieces.map((piece) => {
    const cell = cellOf(piece.color, piece.progress, piece.token);
    return { piece, cell, key: `${cell.column},${cell.row}` };
  });
  return cells.map(({ piece, cell, key }) => {
    const here = cells.filter((other) => other.key === key).map((other) => other.piece.player);
    const players = [...new Set(here)];
    const index = players.indexOf(piece.player);
    const { x, y } = center(cell);
    const count = here.filter((player) => player === piece.player).length;
    if (players.length === 1) {
      const size = piece.progress === HOME ? 96 : 84;
      // Bajo el centro, para dejar libre la esquina del número de ficha.
      return { ...piece, x, y, size, count, label: { x, y: y + 26 } };
    }
    const column = index % 2 === 0 ? -1 : 1;
    const row = players.length === 2 ? 0 : index < 2 ? -1 : 1;
    // Las fichas de jugadores distintos sobresalen un poco de la celda para verse enteras.
    const at = { x: within(x + column * 40, 33), y: within(y + row * 40, 33) };
    return {
      ...piece,
      ...at,
      size: 66,
      count,
      label: {
        x: within(at.x + column * 20, 40),
        y: within(at.y + (row === 0 ? 42 : row * 30), 26),
      },
    };
  });
}

/** Radio del círculo con el número de ficha y medio tamaño de un "×2", en tablero estrecho. */
export const BADGE_RADIUS = 40;
export const COUNT_HALF = { x: 40, y: 24 };

/** Sitios probados para el número de ficha, del preferido al último: distancia y grados. */
const BADGE_OFFSETS = [57, 64, 72, 82, 90, 100, 110, 120, 135, 150].flatMap((distance) =>
  // Primero la esquina de arriba a la derecha; después, cada 15 grados alrededor.
  [-45, -135, -90, 45, 135, 90, 0, 180, ...Array.from({ length: 24 }, (_, i) => i * 15)].map(
    (degrees) => ({
      x: Math.round(distance * Math.cos((degrees * Math.PI) / 180)),
      y: Math.round(distance * Math.sin((degrees * Math.PI) / 180)),
    }),
  ),
);

const between = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** Distancia de un punto al rectángulo de un "×2"; 0 si está dentro. */
const toCount = (point: Point, label: Point) =>
  Math.hypot(
    Math.max(0, Math.abs(point.x - label.x) - COUNT_HALF.x),
    Math.max(0, Math.abs(point.y - label.y) - COUNT_HALF.y),
  );

/**
 * Dónde va el número de cada ficha ofrecida: un sitio que no tape otros números, los "×2" ni
 * otra ficha que se pueda mover. `movable` son todas las que se pueden tocar.
 */
export function badgeSpots(
  placed: readonly Placed[],
  movable: readonly Placed[],
  offered: readonly Placed[],
): Map<Placed, Point> {
  const counts = placed.filter((piece) => piece.count > 1).map((piece) => piece.label);
  // Cada número se busca sitio dados los anteriores, así que el orden importa: se prueban
  // los dos sentidos y gana el que menos estorba.
  const attempt = (order: readonly Placed[]) => {
    const spots = new Map<Placed, Point>();
    let total = 0;
    for (const piece of order) {
      const others = movable.filter((other) => other.x !== piece.x || other.y !== piece.y);
      const cost = (spot: Point) => {
        const own = between(spot, piece);
        return (
          1000 * [...spots.values()].filter((o) => between(spot, o) < 2 * BADGE_RADIUS + 4).length +
          100 * counts.filter((label) => toCount(spot, label) < BADGE_RADIUS).length +
          20 * others.filter((o) => between(spot, o) < BADGE_RADIUS + 10).length +
          others.filter((o) => between(spot, o) < own).length
        );
      };
      let best = piece as Point;
      let lowest = Infinity;
      for (const offset of BADGE_OFFSETS) {
        const spot = {
          x: within(piece.x + offset.x, BADGE_RADIUS + 3),
          y: within(piece.y + offset.y, BADGE_RADIUS + 3),
        };
        const value = cost(spot);
        if (value < lowest) [best, lowest] = [spot, value];
        if (value === 0) break;
      }
      spots.set(piece, best);
      total += lowest;
    }
    return { spots, total };
  };
  const forward = attempt(offered);
  if (forward.total === 0) return forward.spots;
  const backward = attempt([...offered].reverse());
  return backward.total < forward.total ? backward.spots : forward.spots;
}

/**
 * La ficha que se elige al apuntar ahí: si hay un número bajo el puntero, la de ese número (el
 * más cercano); si no, la ficha más cercana.
 */
export function pickPiece(
  point: Point,
  movable: readonly Placed[],
  badges: ReadonlyMap<Placed, Point>,
): Placed | undefined {
  const numbers = movable.flatMap((piece) => {
    const badge = badges.get(piece);
    return [
      ...(badge && between(point, badge) <= BADGE_RADIUS ? [{ piece, at: badge }] : []),
      ...(piece.count > 1 && toCount(point, piece.label) === 0
        ? [{ piece, at: piece.label }]
        : []),
    ];
  });
  if (numbers.length > 0) {
    return numbers.sort((a, b) => between(point, a.at) - between(point, b.at))[0]!.piece;
  }
  return [...movable].sort((a, b) => between(point, a) - between(point, b))[0];
}
