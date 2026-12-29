import type { CSSProperties } from 'react';
import { Token } from '../components/Token';
import styles from './Catalog.module.css';

const CELL = 100;
/** La paleta en orden; cada color ocupa dos casillas. */
const COLORS = [
  'ink',
  'petrol',
  'teal',
  'mint',
  'sand',
  'amber',
  'caramel',
  'rust',
  'red',
  'wine',
] as const;

/** Casillas `[columna, fila]` en el orden en que se recorren. */
type Route = readonly (readonly [number, number])[];

const WIDE: Route = [
  [0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [4, 1], [4, 2], [3, 2], [2, 2], [1, 2],
  [0, 2], [0, 3], [0, 4], [1, 4], [2, 4], [3, 4], [4, 4], [4, 5], [4, 6], [3, 6],
];

const NARROW: Route = [
  [0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [5, 0], [6, 0], [6, 1], [6, 2], [5, 2],
  [4, 2], [3, 2], [2, 2], [1, 2], [0, 2], [0, 3], [0, 4], [1, 4], [2, 4], [3, 4],
];

/** Casilla y puesto de cada ficha apoyada en el camino. */
const TOKENS = [
  { at: 2, seat: 0 },
  { at: 7, seat: 2 },
  { at: 12, seat: 3 },
  { at: 17, seat: 1 },
] as const;

function Path({ route, className }: { route: Route; className: string | undefined }) {
  const columns = Math.max(...route.map(([column]) => column)) + 1;
  const rows = Math.max(...route.map(([, row]) => row)) + 1;
  return (
    <svg className={className} viewBox={`0 0 ${columns * CELL} ${rows * CELL}`}>
      {route.map(([column, row], index) => (
        <rect
          key={index}
          className={styles.tile}
          x={column * CELL + 4}
          y={row * CELL + 4}
          width={CELL - 8}
          height={CELL - 8}
          rx="14"
          style={
            {
              fill: `var(--palette-${COLORS[Math.floor(index / 2)]})`,
              '--step': index,
            } as CSSProperties
          }
        />
      ))}
      {TOKENS.map(({ at, seat }) => {
        const [column, row] = route[at]!;
        return (
          <Token
            key={at}
            className={styles.piece}
            seatIndex={seat}
            x={column * CELL + CELL / 2}
            y={row * CELL + CELL / 2}
            size={66}
          />
        );
      })}
    </svg>
  );
}

/** Adorno de la portada: un recorrido para pantallas anchas y otro para celular. */
export function HeroPath() {
  return (
    <div className={styles.path} aria-hidden="true">
      <Path route={WIDE} className={styles.wide} />
      <Path route={NARROW} className={styles.narrow} />
    </div>
  );
}
