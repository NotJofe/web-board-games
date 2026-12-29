import { memo, useId } from 'react';
import { GOAL, LADDERS, SNAKES, type LaddersMove, type LaddersView } from '..';
import { Die } from '../../../components/Die';
import { Token } from '../../../components/Token';
import { TurnButton } from '../../../components/TurnButton';
import { ignoreRepeat, usePressLock } from '../../../components/usePressLock';
import type { BoardProps } from '../../registry';
import { CELL, corner, SIZE, START_HEIGHT, tokenSpot } from './geometry';
import styles from './LaddersBoard.module.css';
import { Ladder, Snake } from './shapes';
import { useLaddersTexts } from './texts';
import { useTurnAnimation } from './useTurnAnimation';

const SQUARES = Array.from({ length: GOAL }, (_, index) => index + 1);

/** Fondo, escaleras, serpientes y números: no cambian nunca. */
const Scenery = memo(function Scenery({ start }: { start: string }) {
  return (
    <g>
      {SQUARES.map((square) => {
        const { x, y } = corner(square);
        const dark = (x + y) / CELL;
        const tone = square === GOAL ? styles.goal : dark % 2 === 0 ? styles.even : styles.odd;
        return <rect key={square} className={tone} x={x} y={y} width={CELL} height={CELL} />;
      })}
      {LADDERS.map((jump) => (
        <Ladder key={jump.from} jump={jump} />
      ))}
      {SNAKES.map((jump) => (
        <Snake key={jump.from} jump={jump} />
      ))}
      {/* Los números van encima, con halo, para que nada los tape. */}
      {SQUARES.map((square) => {
        const { x, y } = corner(square);
        return (
          <text key={square} className={styles.number} x={x + 5} y={y + 35}>
            {square}
          </text>
        );
      })}
      <rect className={styles.start} x="0" y={SIZE} width={SIZE} height={START_HEIGHT} />
      <text className={styles.startLabel} x="24" y={SIZE + START_HEIGHT / 2}>
        {start}
      </text>
    </g>
  );
});

export function LaddersBoard({
  view,
  seats,
  legalMoves,
  onMove,
}: BoardProps<LaddersView, LaddersMove>) {
  const t = useLaddersTexts();
  const list = (jumps: typeof LADDERS) =>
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
      <div className={styles.boardBox}>
        <svg
          className={styles.svg}
          viewBox={`0 0 ${SIZE} ${SIZE + START_HEIGHT}`}
          role="img"
          aria-label={t.board(GOAL)}
          aria-describedby={descriptionId}
        >
          <Scenery start={t.start} />
          {tokens.map(({ player, square }) => {
            const sharing = tokens.filter((token) => token.square === square);
            const spot = tokenSpot(
              square,
              // En la salida cada puesto tiene su sitio fijo.
              square === 0
                ? view.players.indexOf(player)
                : sharing.findIndex((token) => token.player === player),
              sharing.length,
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
          <p>{t.ladders(list(LADDERS))}</p>
          <p>{t.snakes(list(SNAKES))}</p>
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
