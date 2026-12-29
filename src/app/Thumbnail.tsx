import type { ReactNode } from 'react';
import styles from './Catalog.module.css';

const range = (length: number) => Array.from({ length }, (_, index) => index);

function Grid({ columns, rows }: { columns: number; rows: number }) {
  return range(columns * rows).map((index) => {
    const column = index % columns;
    const row = Math.floor(index / columns);
    return (
      <rect
        key={index}
        className={(column + row) % 2 === 0 ? styles.cellLight : styles.cellSand}
        x={column * 20}
        y={row * 20}
        width="20"
        height="20"
      />
    );
  });
}

function Ladders() {
  return (
    <>
      <Grid columns={6} rows={4} />
      <path className={styles.ladderEdge} d="M18 70L46 12M34 74L62 16M24 59l16 4M31 44l16 4M38 29l16 4" />
      <path className={styles.ladder} d="M18 70L46 12M34 74L62 16M24 59l16 4M31 44l16 4M38 29l16 4" />
      <path className={styles.snakeEdge} d="M98 16C62 22 112 48 74 66" />
      <path className={styles.snake} d="M98 16C62 22 112 48 74 66" />
      <circle className={styles.head} cx="98" cy="16" r="8" />
    </>
  );
}

function Ludo() {
  return (
    <>
      <rect className={styles.cellLight} x="20" width="80" height="80" />
      <rect className={styles.seat1} x="21" y="1" width="30" height="30" />
      <rect className={styles.seat2} x="69" y="1" width="30" height="30" />
      <rect className={styles.seat3} x="69" y="49" width="30" height="30" />
      <rect className={styles.seat4} x="21" y="49" width="30" height="30" />
      <path className={styles.lines} d="M51 8h18M51 16h18M51 24h18M51 56h18M51 64h18M51 72h18M28 31v18M36 31v18M44 31v18M76 31v18M84 31v18M92 31v18M60 0v31M60 49v31M20 40h31M69 40h31" />
      <path className={styles.center} d="M51 31h18v18H51z" />
    </>
  );
}

function Checkers() {
  const discs = [
    [30, 10, styles.seat1],
    [70, 10, styles.seat1],
    [50, 30, styles.seat1],
    [50, 50, styles.seat2],
    [30, 70, styles.seat2],
    [90, 70, styles.seat2],
  ] as const;
  return (
    <>
      <Grid columns={6} rows={4} />
      {discs.map(([x, y, seat]) => (
        <circle key={`${x}-${y}`} className={`${seat} ${styles.outline}`} cx={x} cy={y} r="7.5" />
      ))}
    </>
  );
}

function Pests() {
  return (
    <>
      <rect className={styles.cellSand} width="120" height="80" />
      <path className={styles.soil} d="M8 30h104M8 58h104" />
      <path className={styles.leaf} d="M22 29C10 27 10 16 12 14c10 1 13 8 10 15zM22 29c12-2 13-12 11-15-9 1-13 8-11 15zM54 29c-12-2-12-13-10-15 10 1 13 8 10 15zM54 29c12-2 13-12 11-15-9 1-13 8-11 15zM34 57c-12-2-12-13-10-15 10 1 13 8 10 15zM34 57c12-2 13-12 11-15-9 1-13 8-11 15z" />
      <path className={styles.legs} d="M78 40l-10-6M78 49H66M80 57l-10 8M100 40l10-6M100 49h12M98 57l10 8M84 29l-5-9M94 29l5-9" />
      <ellipse className={`${styles.seat1} ${styles.outline}`} cx="89" cy="49" rx="13" ry="16" />
      <circle className={styles.center} cx="89" cy="32" r="7" />
      <path className={styles.legs} d="M89 38v26" />
    </>
  );
}

function Dish() {
  return (
    <>
      <ellipse className={`${styles.cellSand} ${styles.outline}`} cx="60" cy="40" rx="55" ry="34" />
      <ellipse className={styles.cellLight} cx="60" cy="40" rx="45" ry="26" />
      <circle className={`${styles.seat2} ${styles.outline}`} cx="35" cy="40" r="13" />
      <circle className={`${styles.seat3} ${styles.outline}`} cx="60" cy="30" r="12" />
      <circle className={`${styles.seat1} ${styles.outline}`} cx="85" cy="41" r="13" />
      <circle className={`${styles.seat4} ${styles.outline}`} cx="60" cy="54" r="9" />
      <circle className={styles.cellLight} cx="35" cy="40" r="5" />
      <circle className={styles.cellLight} cx="85" cy="41" r="5" />
    </>
  );
}

function StainedGlass() {
  return (
    <g className={styles.glass}>
      <path className={styles.seat2} d="M34 34C34 16 46 5 60 3v31z" />
      <path className={styles.seat3} d="M86 34C86 16 74 5 60 3v31z" />
      <path className={styles.seat4} d="M34 34h26L34 56z" />
      <path className={styles.seat1} d="M60 34v22H34z" />
      <path className={styles.seat1} d="M86 34H60l26 22z" />
      <path className={styles.seat2} d="M60 34v22h26z" />
      <path className={styles.seat3} d="M34 56h26v21H34z" />
      <path className={styles.seat4} d="M60 56h26v21H60z" />
    </g>
  );
}

const DRAWINGS: Readonly<Record<string, () => ReactNode>> = {
  escaleras: Ladders,
  ludo: Ludo,
  damas: Checkers,
  plagas: Pests,
  fuente: Dish,
  vitral: StainedGlass,
};

/** Dibujo de la tarjeta según el juego; para un id sin dibujo, casillas sin más. */
export function Thumbnail({ id }: { id: string }) {
  const Drawing = DRAWINGS[id];
  return (
    <svg className={styles.thumbnail} viewBox="0 0 120 80" aria-hidden="true" focusable="false">
      {Drawing ? <Drawing /> : <Grid columns={6} rows={4} />}
    </svg>
  );
}
