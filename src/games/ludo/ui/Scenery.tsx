import { memo } from 'react';
import {
  GOAL_CELLS,
  HOME_CELLS,
  LANE_CELLS,
  START_SQUARES,
  STAR_SQUARES,
  TRACK_CELLS,
  TRACK_LENGTH,
  type Cell,
  type LudoColor,
} from '..';
import { markerFor } from '../../../components/markers';
import { CELL, center, SIZE } from './layout';
import styles from './LudoBoard.module.css';

const COLORS = Object.keys(HOME_CELLS) as LudoColor[];
const STAR = markerFor(4).path;

/** Puesto de cada color; sin entrada si esa esquina no tiene jugador. */
export type SeatByColor = Partial<Record<LudoColor, number>>;

const tint = (seat: number | undefined) =>
  seat === undefined ? undefined : { ['--seat' as string]: markerFor(seat).color };

function Icon({ path, cell, size, className }: IconProps) {
  const { x, y } = center(cell);
  return (
    <path
      className={className}
      d={path}
      transform={`translate(${x} ${y}) scale(${size / 24}) translate(-12 -12)`}
    />
  );
}

interface IconProps {
  path: string;
  cell: Cell;
  size: number;
  className: string | undefined;
}

function Square({ cell, className }: { cell: Cell; className: string | undefined }) {
  return (
    <rect
      className={className}
      x={cell.column * CELL}
      y={cell.row * CELL}
      width={CELL}
      height={CELL}
    />
  );
}

/** Casas, recorrido, pasillos y meta: solo cambian con los puestos. */
export const Scenery = memo(function Scenery({ seats }: { seats: SeatByColor }) {
  return (
    <g>
      <rect className={styles.background} width={SIZE} height={SIZE} />
      {COLORS.map((color) => {
        const seat = seats[color];
        const first = HOME_CELLS[color][0]!;
        const x = (first.column - 1) * CELL;
        const y = (first.row - 1) * CELL;
        return (
          <g key={color} style={tint(seat)} className={seat === undefined ? styles.unused : ''}>
            <rect className={styles.corner} x={x} y={y} width={6 * CELL} height={6 * CELL} />
            <rect className={styles.yard} x={x + 40} y={y + 40} width={520} height={520} rx="60" />
            {HOME_CELLS[color].map((cell) => (
              <circle
                key={`${cell.column},${cell.row}`}
                className={styles.slot}
                cx={center(cell).x}
                cy={center(cell).y}
                r="58"
              />
            ))}
          </g>
        );
      })}
      {TRACK_CELLS.map((cell, square) => (
        <Square key={square} cell={cell} className={styles.track} />
      ))}
      {STAR_SQUARES.map((square) => (
        <Icon
          key={square}
          path={STAR}
          cell={TRACK_CELLS[square]!}
          size={82}
          className={styles.star}
        />
      ))}
      {COLORS.map((color) => {
        const seat = seats[color];
        const shape = seat === undefined ? null : markerFor(seat).path;
        const startSquare = START_SQUARES[color];
        const start = TRACK_CELLS[startSquare]!;
        const next = TRACK_CELLS[(startSquare + 1) % TRACK_LENGTH]!;
        const angle =
          (Math.atan2(next.row - start.row, next.column - start.column) * 180) / Math.PI;
        // El triángulo de la meta mira hacia el pasillo de su color.
        const goal = GOAL_CELLS[color];
        const middle = SIZE / 2;
        const dx = goal.column * CELL + CELL / 2 - middle;
        const dy = goal.row * CELL + CELL / 2 - middle;
        const side = 1.5 * CELL;
        const edge = middle + Math.sign(dx || dy) * side;
        const corners = dx
          ? [`${edge},${middle - side}`, `${edge},${middle + side}`]
          : [`${middle - side},${edge}`, `${middle + side},${edge}`];
        return (
          <g key={color} style={tint(seat)} className={seat === undefined ? styles.unused : ''}>
            <Square cell={start} className={styles.startCell} />
            <path
              className={styles.arrow}
              d="M-30-12H4V-30L36 0 4 30V12h-34z"
              transform={`translate(${center(start).x} ${center(start).y}) rotate(${angle})`}
            />
            {LANE_CELLS[color].map((cell) => (
              <g key={`${cell.column},${cell.row}`}>
                <Square cell={cell} className={styles.lane} />
                {shape && <Icon path={shape} cell={cell} size={44} className={styles.watermark} />}
              </g>
            ))}
            <path className={styles.goal} d={`M${middle},${middle}L${corners.join('L')}Z`} />
            {shape && <Icon path={shape} cell={goal} size={60} className={styles.watermark} />}
          </g>
        );
      })}
    </g>
  );
});
