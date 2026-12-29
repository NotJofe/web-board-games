// Tocar el número que se ve debe mover esa ficha, también con fichas contiguas o apiladas.
import { describe, expect, it } from 'vitest';
import { START_SQUARES, TRACK_LENGTH, cellOf, commonSquare, type LudoColor } from '..';
import {
  BADGE_RADIUS,
  COUNT_HALF,
  badgeSpots,
  pickPiece,
  place,
  type Piece,
  type Placed,
  type Point,
} from '../ui/layout';

const COLORS: readonly LudoColor[] = ['red', 'green', 'yellow', 'blue'];
const PROGRESSES = Array.from({ length: 57 }, (_, index) => index - 1).filter((p) => p < 56);

/** Fichas de los rivales que caen en la misma casilla que una propia. */
function rivalsAt(color: LudoColor, progress: number, rivals: number, stack: number): Piece[] {
  const square = commonSquare(color, progress);
  if (square === null) return [];
  return COLORS.filter((other) => other !== color)
    .slice(0, rivals)
    .flatMap((other) => {
      const at = (square - START_SQUARES[other] + TRACK_LENGTH) % TRACK_LENGTH;
      // La casilla que ese color nunca pisa no puede tener fichas suyas.
      if (commonSquare(other, at) !== square || at > 50) return [];
      return Array.from({ length: stack }, (_, token) => ({
        player: other,
        token,
        color: other,
        progress: at,
      }));
    });
}

/** Solo las parejas cercanas pueden estorbarse. */
function near(color: LudoColor, a: number, b: number) {
  const first = cellOf(color, a, 0);
  const second = cellOf(color, b, 1);
  return Math.abs(first.column - second.column) <= 2 && Math.abs(first.row - second.row) <= 2;
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** Lo que falla en una posición con dos grupos propios que se pueden mover. */
function problems(pieces: Piece[], color: LudoColor): string[] {
  const placed = place(pieces);
  const movable = placed.filter((piece) => piece.player === color);
  const offered = movable.filter(
    (piece) => movable.find((other) => other.progress === piece.progress) === piece,
  );
  const badges = badgeSpots(placed, movable, offered);
  const found: string[] = [];
  const picks = (at: Point, piece: Placed, what: string) => {
    if (pickPiece(at, movable, badges)?.progress !== piece.progress) {
      found.push(`${what} de la ficha en ${piece.progress} elige otra`);
    }
  };
  const [first, second] = offered.map((piece) => badges.get(piece)!);
  if (distance(first!, second!) < 2 * BADGE_RADIUS) found.push('los dos números se enciman');
  for (const piece of offered) picks(badges.get(piece)!, piece, 'el número');
  for (const piece of movable.filter((own) => own.count > 1)) {
    picks(piece.label, piece, 'el "×"');
    for (const badge of badges.values()) {
      const gap = Math.hypot(
        Math.max(0, Math.abs(badge.x - piece.label.x) - COUNT_HALF.x),
        Math.max(0, Math.abs(badge.y - piece.label.y) - COUNT_HALF.y),
      );
      if (gap < BADGE_RADIUS) found.push(`un número tapa el "×" de la ficha en ${piece.progress}`);
    }
  }
  return found;
}

describe('números de las fichas que se pueden mover', () => {
  it.each(COLORS)('cada número visible elige su ficha (%s)', (color) => {
    const failures: string[] = [];
    let checked = 0;
    for (const a of PROGRESSES) {
      for (const b of PROGRESSES) {
        // En casa cada ficha tiene su sitio; el par (casa, casa) es la misma jugada.
        if (a >= b || !near(color, a, b)) continue;
        for (const stackA of a === -1 ? [1] : [1, 2]) {
          for (const stackB of [1, 2]) {
            for (const rivalsA of [0, 1, 2, 3]) {
              for (const rivalsB of [0, 1, 2, 3]) {
                for (const rivalStack of [1, 2]) {
                  const own = [...Array<number>(stackA).fill(a), ...Array<number>(stackB).fill(b)];
                  const pieces: Piece[] = [
                    ...own.map((progress, token) => ({ player: color, token, color, progress })),
                    ...rivalsAt(color, a, rivalsA, rivalStack),
                    ...rivalsAt(color, b, rivalsB, rivalStack),
                  ];
                  checked++;
                  const found = problems(pieces, color);
                  if (found.length > 0) {
                    failures.push(
                      `${a}x${stackA}/${b}x${stackB} rivales ${rivalsA},${rivalsB}x${rivalStack}: ${found.join('; ')}`,
                    );
                  }
                }
              }
            }
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(1000);
    expect(failures.length, failures.slice(0, 8).join('\n')).toBe(0);
  });

  it('número encimado: ficha sola junto a otra que comparte casilla con un rival', () => {
    const pieces: Piece[] = [
      { player: 'red', token: 0, color: 'red', progress: 21 },
      { player: 'red', token: 1, color: 'red', progress: 20 },
      ...rivalsAt('red', 21, 1, 1),
    ];
    expect(problems(pieces, 'red')).toEqual([]);
  });
});
