import { memo, useEffect, useId, useRef, type KeyboardEvent } from 'react';
import { GOAL, LADDERS, SNAKES, type LaddersMove, type LaddersView } from '..';
import { Button } from '../../../components/Button';
import { Die } from '../../../components/Die';
import { Token } from '../../../components/Token';
import type { BoardProps } from '../../registry';
import { CELL, corner, SIZE, START_HEIGHT, tokenSpot } from './geometry';
import styles from './LaddersBoard.module.css';
import { Ladder, Snake } from './shapes';
import { useTurnAnimation } from './useTurnAnimation';

/** Tras lanzar, se ignoran pulsaciones este tiempo para que un doble toque no lance dos veces. */
const PRESS_LOCK_MS = 400;

const SQUARES = Array.from({ length: GOAL }, (_, index) => index + 1);

const list = (jumps: typeof LADDERS) =>
  jumps.map((jump) => `de la ${jump.from} a la ${jump.to}`).join(', ');

/** Fondo, escaleras, serpientes y números: no cambian nunca. */
const Scenery = memo(function Scenery() {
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
        Salida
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
  const descriptionId = useId();
  const frame = useTurnAnimation(view.log);

  const lock = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (lock.current !== null) clearTimeout(lock.current);
      lock.current = null;
    },
    [],
  );

  const move = legalMoves[0];
  const roll = () => {
    if (!move || lock.current !== null) return;
    lock.current = setTimeout(() => (lock.current = null), PRESS_LOCK_MS);
    onMove(move);
  };
  // Dejar Enter apretado no debe lanzar sin parar.
  const ignoreRepeat = (event: KeyboardEvent) => {
    if (event.repeat) event.preventDefault();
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
          aria-label={`Tablero de ${GOAL} casillas`}
          aria-describedby={descriptionId}
        >
          <Scenery />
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
            Posiciones:{' '}
            {view.players
              .map((player) => {
                const square = view.positions[player] ?? 0;
                return `${nameOf(player)} ${square === 0 ? 'en la salida' : `en la casilla ${square}`}`;
              })
              .join('; ')}
            .
          </p>
          <p>Escaleras: {list(LADDERS)}.</p>
          <p>Serpientes: {list(SNAKES)}.</p>
        </div>
      </div>

      <div className={styles.controls}>
        <Die
          key={rollIndex}
          value={lastRoll?.type === 'rolled' ? lastRoll.value : null}
          rolling={frame !== null}
        />
        <Button
          className={styles.roll}
          aria-disabled={!move}
          onClick={roll}
          onKeyDown={ignoreRepeat}
        >
          Lanzar
        </Button>
        <p className={styles.hint}>
          {view.current === null
            ? frame
              ? '\u00a0' // La ficha aún va hacia la meta.
              : 'Partida terminada'
            : move
              ? `Te toca, ${nameOf(view.current)}`
              : `Espera: juega ${nameOf(view.current)}`}
        </p>
      </div>
    </div>
  );
}
