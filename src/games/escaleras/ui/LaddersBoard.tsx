import { memo, useId, type CSSProperties } from 'react';
import { GOAL, type Jump, type LaddersMove, type LaddersView } from '..';
import { Die } from '../../../components/Die';
import { Token } from '../../../components/Token';
import { TurnButton } from '../../../components/TurnButton';
import { ignoreRepeat, usePressLock } from '../../../components/usePressLock';
import type { BoardProps } from '../../registry';
import { CELL, corner, SIZE, START_HEIGHT, tokenSpot, WIDE_CELL } from './geometry';
import styles from './LaddersBoard.module.css';
import { Ladder, Snake } from './shapes';
import { useLaddersTexts } from './texts';
import { useTurnAnimation } from './useTurnAnimation';
import { useWideCells } from './useWideCells';

const SQUARES = Array.from({ length: GOAL }, (_, index) => index + 1);

interface SceneryProps {
  ladders: readonly Jump[];
  snakes: readonly Jump[];
  /** Ancho de casilla. */
  width: number;
  start: string;
}

const sameJumps = (a: readonly Jump[], b: readonly Jump[]) =>
  a.length === b.length && a.every((jump, i) => jump.from === b[i]!.from && jump.to === b[i]!.to);

/**
 * Fondo, escaleras, serpientes y números: no cambian en toda la partida. Cada vista trae copias
 * nuevas de las listas, así que se comparan por contenido.
 */
const Scenery = memo(
  function Scenery({ ladders, snakes, width, start }: SceneryProps) {
    return (
      <g>
        {SQUARES.map((square) => {
          const { x, y } = corner(square, width);
          const dark = x / width + y / CELL;
          const tone = square === GOAL ? styles.goal : dark % 2 === 0 ? styles.even : styles.odd;
          return (
            <rect
              key={square}
              className={`${styles.cell} ${tone}`}
              x={x}
              y={y}
              width={width}
              height={CELL}
            />
          );
        })}
        {ladders.map((jump) => (
          <Ladder key={jump.from} jump={jump} width={width} />
        ))}
        {snakes.map((jump) => (
          <Snake key={jump.from} jump={jump} width={width} />
        ))}
        {/* Dónde empieza cada salto: punta hacia arriba si sube, hacia abajo si baja. */}
        {[...ladders, ...snakes].map(({ from, to }) => {
          const { x, y } = corner(from, width);
          return (
            <path
              key={from}
              className={styles.jumpMark}
              d={to > from ? 'M0 16L10 0l10 16z' : 'M0 0h20L10 16z'}
              transform={`translate(${x + width - 26} ${y + 8})`}
            />
          );
        })}
        {/* Los números van encima, con halo, para que nada los tape. */}
        {SQUARES.map((square) => {
          const { x, y } = corner(square, width);
          return (
            <text key={square} className={styles.number} x={x + 5} y={y + 35}>
              {square}
            </text>
          );
        })}
        <rect className={styles.start} x="0" y={SIZE} width={10 * width} height={START_HEIGHT} />
        <text className={styles.startLabel} x="24" y={SIZE + START_HEIGHT / 2}>
          {start}
        </text>
      </g>
    );
  },
  (a, b) =>
    a.width === b.width &&
    a.start === b.start &&
    sameJumps(a.ladders, b.ladders) &&
    sameJumps(a.snakes, b.snakes),
);

export function LaddersBoard({
  view,
  seats,
  legalMoves,
  onMove,
}: BoardProps<LaddersView, LaddersMove>) {
  const t = useLaddersTexts();
  const width = useWideCells() ? WIDE_CELL : CELL;
  const list = (jumps: readonly Jump[]) =>
    jumps.map((jump) => t.jump(jump.from, jump.to)).join(', ');
  const descriptionId = useId();
  const frame = useTurnAnimation(view.log);

  const lock = usePressLock();

  const move = legalMoves[0];
  const roll = () => {
    if (!move || lock.locked()) return;
    lock.hold();
    onMove(move);
  };

  const rollIndex = view.log.map((event) => event.type).lastIndexOf('rolled');
  const lastRoll = view.log[rollIndex];
  const nameOf = (id: string) => seats.find((seat) => seat.id === id)?.name ?? id;

  const tokens = view.players.map((player) => ({
    player,
    square: frame?.player === player ? frame.square : (view.positions[player] ?? 0),
  }));

  return (
    <div className={styles.layout}>
      <div
        className={styles.boardBox}
        style={{ '--ratio': (10 * width) / (SIZE + START_HEIGHT) } as CSSProperties}
      >
        <svg
          className={styles.svg}
          viewBox={`0 0 ${10 * width} ${SIZE + START_HEIGHT}`}
          role="img"
          aria-label={t.board(GOAL)}
          aria-describedby={descriptionId}
        >
          <Scenery
            ladders={view.ladders}
            snakes={view.snakes}
            width={width}
            start={t.start}
          />
          {tokens.map(({ player, square }) => {
            const sharing = tokens.filter((token) => token.square === square);
            const spot = tokenSpot(
              square,
              // En la salida cada puesto tiene su sitio fijo.
              square === 0
                ? view.players.indexOf(player)
                : sharing.findIndex((token) => token.player === player),
              sharing.length,
              width,
            );
            return (
              <Token
                key={player}
                seatIndex={seats.findIndex((seat) => seat.id === player)}
                {...spot}
                style={{
                  transitionDuration: `${frame?.player === player ? frame.glide : 120}ms`,
                }}
                data-player={player}
                data-square={square}
              />
            );
          })}
        </svg>
        <div id={descriptionId} className={styles.srOnly}>
          <p>
            {t.positions(
              view.players
                .map((player) => t.position(nameOf(player), view.positions[player] ?? 0))
                .join('; '),
            )}
          </p>
          <p>{t.ladders(list(view.ladders))}</p>
          <p>{t.snakes(list(view.snakes))}</p>
        </div>
      </div>

      <div className={styles.controls}>
        <Die
          key={rollIndex}
          value={lastRoll?.type === 'rolled' ? lastRoll.value : null}
          rolling={frame !== null}
        />
        <TurnButton
          seatIndex={view.current === null ? null : seats.findIndex((s) => s.id === view.current)}
          className={styles.roll}
          aria-disabled={!move}
          onClick={roll}
          onKeyDown={ignoreRepeat}
        >
          {t.roll}
        </TurnButton>
        <p className={styles.hint}>
          {view.current === null
            ? frame
              ? '\u00a0' // La ficha aún va hacia la meta.
              : t.over
            : move
              ? t.yourTurn(nameOf(view.current))
              : t.waitFor(nameOf(view.current))}
        </p>
      </div>
    </div>
  );
}
