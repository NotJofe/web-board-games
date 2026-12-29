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

/** Dibujo de la tarjeta según el juego; para un id sin dibujo, casillas sin más. */
export function Thumbnail({ id }: { id: string }) {
  return (
    <svg className={styles.thumbnail} viewBox="0 0 120 80" aria-hidden="true" focusable="false">
      {id === 'escaleras' ? <Ladders /> : id === 'ludo' ? <Ludo /> : <Grid columns={6} rows={4} />}
    </svg>
  );
}
