import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  COLORS,
  MAX_ROUNDS,
  type Glass,
  type GlassColor,
  type GlassSource,
  type VitralEvent,
  type VitralMove,
  type VitralView,
} from '..';
import { Button } from '../../../components/Button';
import { PlayerMarker } from '../../../components/PlayerMarker';
import { prefersReducedMotion } from '../../../components/reducedMotion';
import { ignoreRepeat, usePressLock } from '../../../components/usePressLock';
import type { Seat } from '../../../engine';
import type { BoardProps } from '../../registry';
import { glassTotal, useNames } from './describe';
import { GlassPiece } from './GlassPiece';
import { MiniWorkshop } from './Others';
import { FinalSummary, lastRoundResult, RoundSummary } from './Summaries';
import { useVitralTexts } from './texts';
import styles from './VitralBoard.module.css';
import { Workshop, type Choice } from './Workshop';

type Took = Extract<VitralEvent, { type: 'took' }>;

interface Picked {
  source: GlassSource;
  color: GlassColor;
  /** Largo del registro al elegir: tras cualquier jugada la selección se descarta. */
  step: number;
}

/**
 * Rondas cuyo resumen ya se cerró, por partida (`seats` es la misma lista mientras dura).
 * Así no vuelve a salir si el tablero se monta de nuevo.
 */
const closedRounds = new WeakMap<readonly Seat[], number>();

export function VitralBoard({
  view,
  viewer,
  seats,
  legalMoves,
  onMove,
}: BoardProps<VitralView, VitralMove>) {
  const t = useVitralTexts();
  const names = useNames();
  const root = useRef<HTMLDivElement>(null);
  const pressed = usePressLock();

  const step = view.log.length;
  const final = view.current === null;
  const canPlay = legalMoves.length > 0;
  const board = view.boards[viewer]!;
  const nameOf = (player: string) => seats.find((seat) => seat.id === player)?.name ?? player;

  const [picked, setPicked] = useState<Picked | null>(null);
  const [notice, setNotice] = useState<{ text: string; step: number } | null>(null);
  const options =
    picked?.step === step
      ? legalMoves.filter((move) => move.source === picked.source && move.color === picked.color)
      : [];
  const selected = options.length > 0 ? picked : null;
  const glassAt = (source: GlassSource) =>
    source === 'center' ? view.center : view.trays[source]!;
  const choice: Choice | null = selected && {
    color: selected.color,
    count: glassAt(selected.source)[selected.color],
    takesKey: selected.source === 'center' && view.keyHolder === null,
    rows: new Set(options.flatMap((move) => (move.row === null ? [] : [move.row]))),
  };

  /** Botón de vidrio desde el que se eligió, para devolverle el foco al cancelar. */
  const origin = useRef<HTMLElement | null>(null);
  /** Dónde mandar el foco tras el próximo dibujo. */
  const wanted = useRef<'destination' | 'origin' | null>(null);
  /** Jugó con el foco en el tablero: al volver su turno se le lleva a los vidrios. */
  const reclaim = useRef(false);

  const cancel = () => {
    if (root.current?.contains(document.activeElement)) wanted.current = 'origin';
    setPicked(null);
    setNotice(null);
  };

  /** `keyboard`: el botón se activó sin puntero. `button`: el que representa ese color. */
  const select = (
    source: GlassSource,
    color: GlassColor,
    keyboard: boolean,
    button: HTMLElement | null,
  ) => {
    if (!canPlay || pressed.locked()) return;
    setNotice(null);
    if (selected?.source === source && selected.color === color) return setPicked(null);
    origin.current = button;
    // Con teclado el foco pasa al primer destino.
    if (keyboard) wanted.current = 'destination';
    setPicked({ source, color, step });
  };

  const play = (row: number | null) => {
    const move = options.find((option) => option.row === row);
    if (!move || pressed.locked()) return;
    pressed.hold();
    reclaim.current = !!root.current?.contains(document.activeElement);
    if (result) close();
    setPicked(null);
    onMove(move);
  };

  const result = lastRoundResult(view.log);
  const [, setClosed] = useState(0);
  const summary = !final && result && closedRounds.get(seats) !== result.round ? result : null;
  const close = () => {
    closedRounds.set(seats, result!.round);
    setClosed(result!.round);
  };

  /** El botón de cerrar desaparece: antes, el foco pasa a lo que se puede hacer. */
  const proceed = () => {
    if (root.current?.contains(document.activeElement)) {
      root.current.querySelector<HTMLElement>('[data-pick], [data-destination]')?.focus();
    }
    close();
  };

  const hasSelection = selected !== null;
  useEffect(() => {
    if (!hasSelection) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') cancel();
    };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  });

  // En pantallas angostas, al elegir se acerca el banco si no se ve entero.
  const workshopRef = useRef<HTMLElement>(null);
  const selectionKey = selected && `${selected.source}-${selected.color}`;
  useLayoutEffect(() => {
    if (!selectionKey) return;
    workshopRef.current?.scrollIntoView?.({
      block: 'nearest',
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
  }, [selectionKey]);

  useLayoutEffect(() => {
    const want = wanted.current;
    wanted.current = null;
    if (want === 'destination') {
      root.current
        ?.querySelector<HTMLElement>('[data-destination]')
        ?.focus({ preventScroll: true });
    } else if (want === 'origin') origin.current?.focus();
  }, [selectionKey]);

  useLayoutEffect(() => {
    if (!reclaim.current || !canPlay) return;
    reclaim.current = false;
    const active = document.activeElement;
    // Solo si la persona no se fue a otra parte de la página.
    if (active === document.body || root.current?.contains(active)) {
      root.current?.querySelector<HTMLElement>('[data-pick]')?.focus({ preventScroll: true });
    }
  }, [step, canPlay]);

  const tookAt = view.log.map((event) => event.type).lastIndexOf('took');
  const took = tookAt < 0 ? null : (view.log[tookAt] as Took);
  const newRound = view.log.slice(tookAt + 1).some((event) => event.type === 'roundStarted');
  /** Adónde fue todo lo tomado, incluido lo que se rompió. */
  const destination = (event: Took) =>
    [
      event.row === null ? t.toDrawer : t.toRow(event.row + 1),
      event.row !== null && event.broken > 0 ? t.broke1(event.broken) : '',
      event.discarded > 0 ? t.kilned(event.discarded) : '',
      event.key ? t.withKey : '',
    ]
      .filter(Boolean)
      .join(', ');
  const lastOf = (player: string) =>
    view.log.findLast((event): event is Took => event.type === 'took' && event.player === player);

  const mineChanged =
    took && !newRound && took.player === viewer
      ? { row: took.row, placed: took.placed, broken: took.broken, key: took.key, step }
      : null;
  const fresh = new Set(
    summary?.players
      .find((entry) => entry.player === viewer)
      ?.tiles.map((tile) => `${tile.row}-${tile.col}`),
  );

  /** Aviso corto del cierre de ronda; la mesa no narra los puntos. */
  const announced = final ? result : summary;
  const announcement =
    announced &&
    t.announce(
      announced.round,
      announced.players
        .map((entry) => `${nameOf(entry.player)} ${t.points(entry.score)}`)
        .join(', '),
    );

  const picking = (source: GlassSource, color: GlassColor) =>
    selected?.source === source && selected.color === color;
  const pickLabel = (source: GlassSource, color: GlassColor) =>
    t.pick(names.amount(color, glassAt(source)[color]), names.source(source));

  /** Los 4 vidrios de una bandeja: el primero de cada color es el botón de todos ellos. */
  const trayPieces = (tray: Glass, index: number) =>
    COLORS.flatMap((color) =>
      Array.from({ length: tray[color] }, (_, copy) => {
        const shared = {
          className: styles.glass,
          'data-picked': picking(index, color) || undefined,
        };
        const piece = <GlassPiece id={color} />;
        // Los demás del mismo color se pueden tocar, pero no repiten el botón.
        return copy === 0 ? (
          <span key={`${color}-${copy}`} data-group={color}>
            <button
              type="button"
              {...shared}
              data-pick={canPlay || undefined}
              aria-pressed={picking(index, color)}
              aria-disabled={!canPlay}
              aria-label={pickLabel(index, color)}
              onClick={(event) => select(index, color, event.detail === 0, event.currentTarget)}
              onKeyDown={ignoreRepeat}
            >
              {piece}
            </button>
          </span>
        ) : (
          <span
            key={`${color}-${copy}`}
            {...shared}
            aria-hidden="true"
            onClick={(event) => {
              const first = event.currentTarget.parentElement?.querySelector<HTMLElement>(
                `[data-group="${color}"] button`,
              );
              if (!first) return;
              first.focus({ preventScroll: true });
              select(index, color, false, first);
            }}
          >
            {piece}
          </span>
        );
      }),
    );

  const prompt = !canPlay
    ? ''
    : notice?.step === step
      ? notice.text
      : selected
        ? t.step2(names.amount(selected.color, choice!.count), names.source(selected.source))
        : t.step1;

  const others = view.players
    .map((_, i) => view.players[(view.players.indexOf(viewer) + 1 + i) % view.players.length]!)
    .slice(0, -1);
  const keyLine = view.keyHolder === null ? t.keyHere : t.keyWith(nameOf(view.keyHolder));
  const centerColors = COLORS.filter((color) => view.center[color] > 0);

  return (
    <div ref={root} className={styles.layout} data-selecting={hasSelection || undefined}>
      <p className={styles.srOnly} aria-live="polite" aria-atomic="true">
        {announcement}
      </p>
      <p className={styles.round}>
        <strong>{t.round(view.round, MAX_ROUNDS)}</strong>
      </p>

      {summary && (
        <RoundSummary result={summary} players={view.players} seats={seats} onClose={proceed} />
      )}
      {final && (
        <>
          <FinalSummary log={view.log} players={view.players} seats={seats} />
          {result && <RoundSummary result={result} players={view.players} seats={seats} />}
        </>
      )}

      <div className={styles.table} data-final={final || undefined}>
        {!final && (
          <div className={styles.supply}>
            <div className={styles.promptSpace}>
              <div className={styles.prompt} data-active={hasSelection || undefined}>
                <p role="status">{prompt}</p>
                {/* El turno ajeno ya lo anuncia la mesa: aquí solo se ve. */}
                {!canPlay && view.current && (
                  <p aria-hidden="true">{t.watching(nameOf(view.current))}</p>
                )}
                {hasSelection && (
                  <Button variant="secondary" onClick={cancel}>
                    {t.cancel}
                  </Button>
                )}
              </div>
            </div>
            <ul className={styles.trays}>
              {view.trays.map((tray, index) => {
                const emptied =
                  !newRound && took?.source === index && glassTotal(tray) === 0 ? took : null;
                return (
                  <li
                    key={`${view.round}-${index}`}
                    className={styles.tray}
                    data-empty={glassTotal(tray) === 0 || undefined}
                    data-last={emptied ? true : undefined}
                  >
                    <div role="group" aria-label={t.trayName(index + 1)}>
                      {glassTotal(tray) > 0 ? (
                        <div className={styles.pieces}>{trayPieces(tray, index)}</div>
                      ) : emptied ? (
                        <p>
                          <PlayerMarker seatIndex={view.players.indexOf(emptied.player)} />
                          <span className={styles.srOnly}>
                            {t.takenBy(nameOf(emptied.player))}
                          </span>
                        </p>
                      ) : (
                        <p>{t.empty}</p>
                      )}
                    </div>
                    <span className={styles.trayNumber} aria-hidden="true">
                      {index + 1}
                    </span>
                  </li>
                );
              })}
            </ul>
            <section className={styles.center} aria-label={names.parts.center}>
              <h3>{names.parts.center}</h3>
              <div className={styles.centerPieces}>
                {view.keyHolder === null && (
                  <span className={styles.keyPiece} title={keyLine}>
                    <GlassPiece id="key" />
                  </span>
                )}
                {centerColors.map((color) => (
                  <span key={color} data-group={color}>
                    <button
                      type="button"
                      className={styles.pile}
                      data-picked={picking('center', color) || undefined}
                      data-pick={canPlay || undefined}
                      aria-pressed={picking('center', color)}
                      aria-disabled={!canPlay}
                      aria-label={pickLabel('center', color)}
                      onClick={(event) =>
                        select('center', color, event.detail === 0, event.currentTarget)
                      }
                      onKeyDown={ignoreRepeat}
                    >
                      <span className={styles.glass}>
                        <GlassPiece id={color} />
                      </span>
                      <span aria-hidden="true">×{view.center[color]}</span>
                    </button>
                  </span>
                ))}
                {centerColors.length === 0 && <span>{t.centerEmpty}</span>}
              </div>
              <p>{keyLine}</p>
            </section>
          </div>
        )}

        <section ref={workshopRef} className={styles.mine} aria-label={t.yours(nameOf(viewer))}>
          <h3 className={styles.mineHead}>
            <span className={styles.name}>
              <PlayerMarker seatIndex={view.players.indexOf(viewer)} />
              <span>{t.yours(nameOf(viewer))}</span>
            </span>
            <span className={styles.score}>{t.points(board.score)}</span>
          </h3>
          <Workshop
            board={board}
            choice={choice}
            changed={mineChanged}
            fresh={fresh}
            canPlay={canPlay}
            onPlace={play}
            onRefuse={(text) => setNotice({ text, step })}
          />
        </section>

        <section className={styles.others} aria-label={t.others}>
          <h3>{t.others}</h3>
          <ul>
            {others.map((player) => {
              const last = lastOf(player);
              return (
                <li key={player} data-turn={view.current === player || undefined}>
                  <p className={styles.rivalHead}>
                    <span className={styles.name}>
                      <PlayerMarker seatIndex={view.players.indexOf(player)} />
                      <span>{nameOf(player)}</span>
                    </span>
                    <strong>{t.points(view.boards[player]!.score)}</strong>
                  </p>
                  {view.current === player && <p className={styles.badge}>{t.turn}</p>}
                  {view.keyHolder === player && <p>{t.hasKey}</p>}
                  <MiniWorkshop board={view.boards[player]!} />
                  {last && !final && (
                    <p className={styles.rivalLast}>
                      {names.amount(last.color, last.count)} ({names.source(last.source)}){' '}
                      {destination(last)}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <details className={styles.supplies}>
        <summary>{t.supplies}</summary>
        {(['bag', 'kiln'] as const).map((place) => (
          <div key={place}>
            <h3>{names.parts[place]}</h3>
            <ul>
              {COLORS.map((color) => (
                <li key={color}>
                  <span className={styles.tileIcon}>
                    <GlassPiece id={color} />
                  </span>
                  {names.amount(color, view[place][color])}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </details>
    </div>
  );
}
