import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
} from 'react';
import {
  GOAL,
  HOME,
  HOME_CELLS,
  LAST_COMMON_PROGRESS,
  TOKENS_TO_WIN,
  cellOf,
  type LudoColor,
  type LudoMove,
  type LudoView,
} from '..';
import { Button } from '../../../components/Button';
import { Die } from '../../../components/Die';
import { prefersReducedMotion } from '../../../components/reducedMotion';
import { Token } from '../../../components/Token';
import { TurnButton } from '../../../components/TurnButton';
import { useLogAnimation } from '../../../components/useLogAnimation';
import { ignoreRepeat, usePressLock } from '../../../components/usePressLock';
import type { BoardProps } from '../../registry';
import { framesFor, tokenKey } from './animation';
import { badgeSpots, CELL, center, pickPiece, place, SIZE, type Placed } from './layout';
import styles from './LudoBoard.module.css';
import { describeTokens } from './describe';
import { optionsFor } from './options';
import { useLudoTexts } from './texts';
import { Scenery, type SeatByColor } from './Scenery';

/** Pausa antes de jugar sola la única opción, o de pasar. */
const AUTO_MS = 900;
const AUTO_REDUCED_MS = 500;
/** Radio del área táctil de una ficha que se puede mover: más de dos celdas de diámetro. */
const HIT_RADIUS = 120;
const NAME_LENGTH = 10;

const short = (name: string) =>
  name.length > NAME_LENGTH ? `${name.slice(0, NAME_LENGTH - 1)}…` : name;

export function LudoBoard({ view, seats, legalMoves, onMove }: BoardProps<LudoView, LudoMove>) {
  const t = useLudoTexts();
  const descriptionId = useId();
  const frame = useLogAnimation(view.log, framesFor);

  const seatOf = (player: string) => seats.findIndex((seat) => seat.id === player);
  const nameOf = (player: string) => seats[seatOf(player)]?.name ?? player;
  const colorKey = view.players.map((p) => `${view.colors[p]}:${seatOf(p)}`).join();
  const seatByColor = useMemo<SeatByColor>(
    () =>
      Object.fromEntries(
        colorKey.split(',').map((pair) => {
          const [color, seat] = pair.split(':');
          return [color as LudoColor, Number(seat)];
        }),
      ),
    [colorKey],
  );

  const options = optionsFor(view, legalMoves, nameOf, t);
  const rollMove = legalMoves.find((move) => move.type === 'roll');
  const auto = options.length === 1 ? options[0]!.move : null;

  const controls = useRef<HTMLDivElement>(null);
  const rollButton = useRef<HTMLButtonElement>(null);
  const firstOption = useRef<HTMLButtonElement>(null);
  /** El foco estaba en el juego (o en ningún sitio) al hacer la última jugada. */
  const reclaim = useRef(false);
  const lock = usePressLock();

  const send = (move: LudoMove) => {
    const active = document.activeElement;
    reclaim.current = active === document.body || !!controls.current?.contains(active);
    lock.hold();
    onMove(move);
  };
  const press = (move: LudoMove | undefined) => {
    if (move && !lock.locked()) send(move);
  };

  const sendRef = useRef(send);
  useLayoutEffect(() => {
    sendRef.current = send;
  });
  // Cada jugada alarga el registro, así que identifica el momento de la partida.
  const autoAt = auto ? view.log.length : null;
  const autoRef = useRef(auto);
  useLayoutEffect(() => {
    autoRef.current = auto;
  });
  useEffect(() => {
    if (autoAt === null) return;
    const timer = setTimeout(
      () => {
        if (autoRef.current) sendRef.current(autoRef.current);
      },
      prefersReducedMotion() ? AUTO_REDUCED_MS : AUTO_MS,
    );
    return () => clearTimeout(timer);
  }, [autoAt]);

  // El foco sigue a lo que se puede hacer, sin quitárselo a quien está en otra parte.
  useLayoutEffect(() => {
    const active = document.activeElement;
    const lost = active === document.body && reclaim.current;
    if (!lost && !controls.current?.contains(active)) return;
    const target = firstOption.current ?? rollButton.current;
    if (target !== active) target?.focus({ preventScroll: lost });
  }, [view.log.length, options.length]);

  /** Opción señalada con el ratón o el foco; vale solo para este momento. */
  const [preview, setPreview] = useState<{ at: number; token: number } | null>(null);
  const previewed =
    preview?.at === view.log.length
      ? options.find((option) => option.token === preview.token)
      : undefined;
  const point = (token: number | null) =>
    setPreview((old) => {
      if (token === null) return null;
      const at = view.log.length;
      return old?.at === at && old.token === token ? old : { at, token };
    });

  const pieces = view.players.flatMap((player) =>
    view.tokens[player]!.map((progress, token) => ({
      player,
      token,
      color: view.colors[player]!,
      progress: frame?.at[tokenKey(player, token)] ?? progress,
    })),
  );
  const placed = place(pieces);

  /** La opción que corresponde a una ficha: las del mismo progreso valen igual (R14). */
  const optionOf = (piece: Placed) =>
    piece.player === view.current
      ? options.find((option) => option.from === view.tokens[piece.player]![piece.token])
      : undefined;
  const movable = placed.flatMap((piece) => {
    const option = optionOf(piece);
    return option ? [{ piece, option }] : [];
  });

  const badges = badgeSpots(
    placed,
    movable.map(({ piece }) => piece),
    movable.flatMap(({ piece, option }) => (piece.token === option.token ? [piece] : [])),
  );

  /**
   * La ficha que se elegiría en ese punto del tablero, o `null` fuera de las áreas táctiles.
   * Las áreas se superponen: gana el número bajo el puntero o, si no, la ficha más cercana. Sirve para señalar y para
   * jugar, así que siempre coinciden.
   */
  const tokenAt = (event: MouseEvent<SVGSVGElement>): number | null => {
    const hit = (event.target as Element).closest('[data-option]');
    if (!hit) return null;
    const box = event.currentTarget.getBoundingClientRect();
    // Sin medidas o sin coordenadas, vale la ficha del área.
    if (box.width === 0 || (event.clientX === 0 && event.clientY === 0)) {
      return Number(hit.getAttribute('data-option'));
    }
    const x = ((event.clientX - box.left - event.currentTarget.clientLeft) / box.width) * SIZE;
    const y = ((event.clientY - box.top - event.currentTarget.clientTop) / box.height) * SIZE;
    const found = pickPiece({ x, y }, movable.map(({ piece }) => piece), badges);
    return movable.find(({ piece }) => piece === found)?.option.token ?? null;
  };
  const tap = (event: MouseEvent<SVGSVGElement>) => {
    const token = tokenAt(event);
    if (token !== null) press(options.find((option) => option.token === token)?.move);
  };

  const rollIndex = view.log.map((event) => event.type).lastIndexOf('rolled');
  const target =
    previewed && view.current !== null && previewed.to !== null
      ? center(cellOf(view.colors[view.current]!, previewed.to, previewed.token!))
      : null;

  let hint: string;
  if (view.current === null) hint = frame ? '\u00a0' : t.over;
  else if (legalMoves.length === 0) hint = t.waitFor(nameOf(view.current));
  else if (rollMove) hint = t.yourTurn(nameOf(view.current));
  else if (auto?.type === 'pass') {
    hint = view.sixes === 3 ? t.threeSixes : t.noMoves;
  } else if (auto) hint = t.onlyOption;
  else hint = t.chooseToken(nameOf(view.current));

  return (
    <div className={styles.layout}>
      <div className={styles.boardBox}>
        <svg
          className={styles.svg}
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          role="img"
          aria-label={t.board}
          aria-describedby={descriptionId}
          onClick={tap}
          onMouseMove={(event) => point(tokenAt(event))}
          onMouseLeave={() => point(null)}
        >
          <Scenery seats={seatByColor} />

          {view.players.map((player) => {
            const first = HOME_CELLS[view.colors[player]!][0]!;
            const x = (first.column + 2) * CELL;
            const y = (first.row + 2) * CELL;
            const done = view.tokens[player]!.filter((progress) => progress === GOAL).length;
            return (
              <g key={player} className={styles.owner} data-owner={player}>
                <text x={x} y={y - 42}>
                  {short(nameOf(player))}
                </text>
                <text className={styles.score} x={x} y={y + 48}>
                  {t.goalCount(done, TOKENS_TO_WIN)}
                </text>
              </g>
            );
          })}

          {movable.map(({ piece }) => (
            <g key={tokenKey(piece.player, piece.token)}>
              <circle className={styles.ringEdge} cx={piece.x} cy={piece.y} r={piece.size / 2 + 8} />
              <circle className={styles.ring} cx={piece.x} cy={piece.y} r={piece.size / 2 + 8} />
            </g>
          ))}

          {placed.map((piece) => {
            const key = tokenKey(piece.player, piece.token);
            return (
              <Token
                key={key}
                seatIndex={seatOf(piece.player)}
                x={piece.x}
                y={piece.y}
                size={piece.size}
                style={{ transitionDuration: `${frame?.glide[key] ?? 120}ms` }}
                data-player={piece.player}
                data-token={piece.token}
                data-progress={piece.progress}
                data-movable={optionOf(piece) ? 'true' : undefined}
              />
            );
          })}

          {placed.map((piece, index) =>
            // Un solo número por montón.
            piece.count > 1 &&
            placed.findIndex((other) => other.x === piece.x && other.y === piece.y) === index ? (
              <text
                key={tokenKey(piece.player, piece.token)}
                className={styles.count}
                x={piece.label.x}
                y={piece.label.y + 2}
                data-count={piece.count}
              >
                ×{piece.count}
              </text>
            ) : null,
          )}

          {target && (
            <g className={styles.target} data-testid="ludo-destination">
              <circle className={styles.ringEdge} cx={target.x} cy={target.y} r="68" />
              <circle className={styles.targetRing} cx={target.x} cy={target.y} r="68" />
            </g>
          )}

          {movable.map(({ piece, option }) => {
            const chosen = previewed === option;
            const badge = badges.get(piece);
            return (
              <g
                key={tokenKey(piece.player, piece.token)}
                className={styles.hit}
                data-option={option.token}
                data-hit={tokenKey(piece.player, piece.token)}
              >
                <circle cx={piece.x} cy={piece.y} r={HIT_RADIUS} />
                {badge && (
                  <g className={chosen ? styles.chosenBadge : styles.badge}>
                    <circle cx={badge.x} cy={badge.y} r="30" />
                    <text x={badge.x} y={badge.y + 2}>
                      {piece.token + 1}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </svg>
        <div id={descriptionId} className={styles.srOnly}>
          {view.players.map((player) => {
            const color = view.colors[player]!;
            const progresses = view.tokens[player]!;
            const count = (test: (progress: number) => boolean) => progresses.filter(test).length;
            return (
              <p key={player}>
                {t.summary(
                  nameOf(player),
                  count((p) => p === HOME),
                  count((p) => p > HOME && p <= LAST_COMMON_PROGRESS),
                  count((p) => p > LAST_COMMON_PROGRESS && p < GOAL),
                  count((p) => p === GOAL),
                )}{' '}
                {describeTokens(color, progresses, t)}
              </p>
            );
          })}
        </div>
      </div>

      <div ref={controls} className={styles.controls}>
        <div className={styles.rollRow}>
          <Die
            key={rollIndex}
            value={view.lastRoll?.value ?? null}
            rolling={frame?.rolling === true}
          />
          <TurnButton
            ref={rollButton}
            seatIndex={view.current === null ? null : seatOf(view.current)}
            className={styles.roll}
            aria-disabled={!rollMove}
            onClick={() => press(rollMove)}
            onKeyDown={ignoreRepeat}
          >
            {t.roll}
          </TurnButton>
          <p className={styles.hint} aria-live="polite">
            {hint}
          </p>
        </div>
        <div className={styles.options} role="group" aria-label={t.options}>
          {options.map((option, index) => (
            <Button
              key={`${view.log.length}-${option.token}`}
              ref={index === 0 ? firstOption : undefined}
              variant="secondary"
              className={styles.option}
              onClick={() => press(option.move)}
              onKeyDown={ignoreRepeat}
              onFocus={() => point(option.token)}
              onBlur={() => point(null)}
              onMouseEnter={() => point(option.token)}
              onMouseLeave={() => point(null)}
              data-token={option.token ?? undefined}
            >
              {option.label}
            </Button>
          ))}
        </div>
      </div>
    </div>
  );
}
