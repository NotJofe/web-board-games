import { brokenPenalty, colorAt, rowCapacity, WALL_SIZE, type Board } from '..';
import { useNames } from './describe';
import { GlassPiece } from './GlassPiece';
import { useVitralTexts } from './texts';
import styles from './VitralBoard.module.css';

const LINES = Array.from({ length: WALL_SIZE }, (_, index) => index);

/** Banco y ventanal en pequeño. El dibujo es decorativo y va acompañado de su texto. */
export function MiniWorkshop({ board }: { board: Board }) {
  const t = useVitralTexts();
  const names = useNames();
  const bench = board.rows.flatMap((line, row) =>
    line
      ? [
          `${t.rowName(row + 1)}, ${t.rowHolds(names.glass[line.color].name, line.count, rowCapacity(row))}`,
        ]
      : [],
  );
  const wall = board.wall.flatMap((cells, row) => {
    const mounted = LINES.filter((col) => cells[col]).map(
      (col) => names.glass[colorAt(row, col)].name,
    );
    return mounted.length ? [`${t.rowName(row + 1)}: ${mounted.join(', ')}`] : [];
  });
  return (
    <>
      <p className={styles.srOnly}>
        {t.bench}: {bench.join('; ') || t.nothing}. {t.wall}: {wall.join('; ') || t.nothing}.
      </p>
      <div className={styles.mini} aria-hidden="true">
        {LINES.map((row) => (
          <div key={row} className={styles.miniLine}>
            <span className={styles.miniBench}>
              {Array.from({ length: rowCapacity(row) }, (_, index) => {
                const line = board.rows[row];
                return (
                  <span key={index} className={styles.miniSlot}>
                    {line && rowCapacity(row) - 1 - index < line.count && (
                      <GlassPiece id={line.color} />
                    )}
                  </span>
                );
              })}
            </span>
            <span className={styles.miniWindow}>
              {LINES.map((col) => (
                <span key={col} className={styles.miniSlot}>
                  <GlassPiece id={colorAt(row, col)} look={board.wall[row]![col] ? 'lit' : 'dim'} />
                </span>
              ))}
            </span>
          </div>
        ))}
      </div>
      <p aria-hidden={board.broken.length === 0}>
        {t.drawerShort(board.broken.length, brokenPenalty(board.broken.length))}
      </p>
    </>
  );
}
