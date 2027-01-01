import {
  addToBoard,
  brokenPenalty,
  BROKEN_PENALTIES,
  canPlace,
  colorAt,
  columnOf,
  rowCapacity,
  WALL_SIZE,
  type Board,
  type GlassColor,
} from '..';
import { ignoreRepeat } from '../../../components/usePressLock';
import { useNames } from './describe';
import { GlassPiece } from './GlassPiece';
import styles from './VitralBoard.module.css';
import { useVitralTexts } from './texts';

const LINES = Array.from({ length: WALL_SIZE }, (_, index) => index);

export interface Choice {
  color: GlassColor;
  count: number;
  /** Quien toma recibiría la llave. */
  takesKey: boolean;
  /** Filas que permiten las jugadas legales. */
  rows: ReadonlySet<number>;
}

interface WorkshopProps {
  board: Board;
  /** El vidrio elegido, o `null` si todavía no hay selección. */
  choice: Choice | null;
  /** Fila (o cajón, con `null`) que cambió con la última toma de esta persona. */
  changed: { row: number | null; placed: number; broken: number; key: boolean; step: number } | null;
  /** Casillas montadas en la ronda recién cerrada, como "fila-columna". */
  fresh: ReadonlySet<string>;
  canPlay: boolean;
  onPlace(row: number | null): void;
  onRefuse(reason: string): void;
}

/** Banco, ventanal y cajón de la persona que mira. */
export function Workshop({
  board,
  choice,
  changed,
  fresh,
  canPlay,
  onPlace,
  onRefuse,
}: WorkshopProps) {
  const t = useVitralTexts();
  const names = useNames();
  const penaltyNow = brokenPenalty(board.broken.length);

  const preview = (row: number | null) => {
    if (!choice) return null;
    const result = addToBoard(board, row, choice.color, choice.count, choice.takesKey);
    return {
      ...result,
      cost: brokenPenalty(result.board.broken.length) - penaltyNow,
    };
  };

  const consequence = (row: number | null) => {
    const result = preview(row)!;
    const { placed, broken, discarded, cost } = result;
    const parts: string[] = [];
    if (row !== null) {
      parts.push(placed > 0 ? t.fits(placed) : t.none);
      if (result.board.rows[row]!.count === rowCapacity(row)) parts.push(t.fills);
    }
    if (broken > 0) parts.push(t.breaks(broken));
    if (discarded > 0) parts.push(t.toKiln(discarded));
    if (choice!.takesKey) parts.push(t.keyComes);
    if (cost > 0) parts.push(t.costs(cost));
    return { text: parts.join(' · '), cost };
  };

  /** Lo mismo que `consequence`, para que quepa en un renglón. */
  const brief = (row: number | null) => {
    const result = preview(row)!;
    const parts: string[] = [];
    if (row !== null) {
      parts.push(t.shortFits(result.placed));
      const full = result.board.rows[row]!.count === rowCapacity(row);
      if (full && result.broken === 0) parts.push(t.shortFills);
    }
    if (result.broken > 0) parts.push(t.shortBreaks(result.broken));
    const text = parts.join(', ');
    return (
      <>
        {text}
        {result.cost > 0 && ` (−${result.cost})`}
        {choice!.takesKey && (
          <span className={styles.captionKey}>
            <GlassPiece id="key" />
          </span>
        )}
      </>
    );
  };

  const shortReason = (row: number) => {
    const line = board.rows[row];
    if (board.wall[row]![columnOf(row, choice!.color)]) return t.shortWall;
    if (line && line.color !== choice!.color)
      return t.shortColor(names.glass[line.color].name.toLocaleLowerCase());
    return t.shortFull;
  };

  const blockedReason = (row: number) => {
    if (!choice || canPlace(board, row, choice.color)) return null;
    const line = board.rows[row];
    if (board.wall[row]![columnOf(row, choice.color)]) return t.blockedWall;
    if (line && line.color !== choice.color)
      return t.blockedColor(names.glass[line.color].name.toLocaleLowerCase());
    return t.blockedFull;
  };

  const press = (row: number | null) => {
    if (!canPlay) return;
    if (!choice) return onRefuse(t.first);
    if (row !== null && !choice.rows.has(row)) return onRefuse(blockedReason(row) ?? '');
    onPlace(row);
  };

  /** Primer hueco ocupado por la última toma. La llave entra antes que los sobrantes. */
  let firstNew = board.broken.length - (changed?.broken ?? 0);
  if (changed?.key && board.broken[firstNew - 1] === 'key') firstNew -= 1;

  const drawerGhost = preview(null);
  const drawerText = choice ? consequence(null) : null;
  const anyRow = !!choice && choice.rows.size > 0;

  return (
    <>
      <div className={styles.lineHead} aria-hidden="true">
        <span>{names.parts.rows}</span>
        <span>{names.parts.wall}</span>
      </div>
      <ol className={styles.lines}>
        {LINES.map((row) => {
          const line = board.rows[row];
          const capacity = rowCapacity(row);
          const held = line?.count ?? 0;
          const allowed = !!choice && choice.rows.has(row);
          const reason = choice && !allowed ? blockedReason(row) : null;
          const result = allowed ? consequence(row) : null;
          const coming = allowed ? preview(row)!.placed : 0;
          const mine = changed?.row === row ? changed : null;
          const mounted = LINES.filter((col) => board.wall[row]![col]).map((col) =>
            names.glass[colorAt(row, col)].name.toLocaleLowerCase(),
          );
          const label = [
            `${t.rowName(row + 1)}: ` +
              (line ? t.rowHolds(names.glass[line.color].name, held, capacity) : t.rowEmpty(capacity)),
            t.wallRow(mounted),
            result?.text ?? reason,
          ]
            .filter(Boolean)
            .join('. ');
          return (
            <li key={row}>
              <button
                type="button"
                className={styles.line}
                data-target={allowed || undefined}
                data-blocked={(choice && !allowed) || undefined}
                data-destination={allowed ? true : undefined}
                aria-disabled={!allowed}
                aria-label={label}
                onClick={() => press(row)}
                onKeyDown={ignoreRepeat}
              >
                <span className={styles.bench}>
                  {Array.from({ length: capacity }, (_, index) => {
                    // La fila se llena desde la derecha, hacia el ventanal.
                    const at = capacity - 1 - index;
                    const isNew = mine && at < held && at >= held - mine.placed;
                    return (
                      <span key={index} className={styles.slot}>
                        {at < held ? (
                          <GlassPiece
                            key={isNew ? mine.step : 0}
                            id={line!.color}
                            className={isNew ? styles.pop : undefined}
                          />
                        ) : (
                          at < held + coming && <GlassPiece id={choice!.color} look="ghost" />
                        )}
                      </span>
                    );
                  })}
                </span>
                <span className={styles.window}>
                  {LINES.map((col) => {
                    const lit = board.wall[row]![col];
                    return (
                      <span
                        key={col}
                        className={styles.pane}
                        data-lit={lit || undefined}
                        data-fresh={fresh.has(`${row}-${col}`) || undefined}
                        data-aim={
                          (allowed && columnOf(row, choice.color) === col) || undefined
                        }
                      >
                        <GlassPiece id={colorAt(row, col)} look={lit ? 'lit' : 'dim'} />
                      </span>
                    );
                  })}
                </span>
                <span className={styles.caption} data-cost={(result?.cost ?? 0) > 0 || undefined}>
                  {allowed ? brief(row) : reason ? shortReason(row) : line && `${held}/${capacity}`}
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      <button
        type="button"
        className={styles.drawer}
        data-target={!!choice || undefined}
        data-warn={anyRow || undefined}
        data-destination={choice ? true : undefined}
        aria-disabled={!choice}
        aria-label={[
          names.parts.broken,
          t.drawerNow(penaltyNow),
          ...board.broken.map((item, index) =>
            t.slot(
              index + 1,
              BROKEN_PENALTIES[index]!,
              item === 'key' ? t.key : names.glass[item].name,
            ),
          ),
          choice && t.drawerAll(names.amount(choice.color, choice.count)),
          drawerText?.text,
          choice && (anyRow ? t.drawerWarning : t.drawerOnly),
        ]
          .filter(Boolean)
          .join('. ')}
        onClick={() => press(null)}
        onKeyDown={ignoreRepeat}
      >
        <span className={styles.drawerHead}>
          <strong>{names.parts.broken}</strong>
          <span>{t.drawerNow(penaltyNow)}</span>
        </span>
        <span className={styles.holes}>
          {BROKEN_PENALTIES.map((penalty, index) => {
            const item = board.broken[index];
            const coming = drawerGhost?.board.broken[index];
            const isNew = changed && index >= firstNew && index < board.broken.length;
            return (
              <span key={index} className={styles.hole}>
                <span className={styles.slot}>
                  {item ? (
                    <GlassPiece
                      key={isNew ? changed.step : 0}
                      id={item}
                      className={isNew ? styles.pop : undefined}
                    />
                  ) : (
                    coming && <GlassPiece id={coming} look="ghost" />
                  )}
                </span>
                <span>−{penalty}</span>
              </span>
            );
          })}
        </span>
        {/* Siempre ocupa sus dos renglones: elegir no mueve nada. */}
        <span className={styles.drawerNote}>
          {choice && (
            <>
              <span>
                {t.shortDrawer}: {brief(null)}
              </span>
              <strong>{anyRow ? t.drawerWarning : t.drawerOnly}</strong>
            </>
          )}
        </span>
      </button>
    </>
  );
}
