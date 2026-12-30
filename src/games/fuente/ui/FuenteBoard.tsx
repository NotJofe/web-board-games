import { Fragment, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import {
  passDirection,
  ROUNDS,
  scoreTables,
  type Card,
  type CardKind,
  type FuenteEvent,
  type FuenteMove,
  type FuenteView,
} from '..';
import { Button } from '../../../components/Button';
import { useLogAnimation } from '../../../components/useLogAnimation';
import { ignoreRepeat, usePressLock } from '../../../components/usePressLock';
import type { Seat } from '../../../engine';
import { useLanguage } from '../../../i18n';
import type { BoardProps } from '../../registry';
import { cardTexts } from '../content';
import { DishIcon } from './DishIcon';
import { countKinds } from './dishes';
import styles from './FuenteBoard.module.css';
import {
  DishRows,
  FinalScores,
  PlayerName,
  RoundBreakdown,
  type GameScored,
  type RoundScored,
} from './Scores';
import { useFuenteTexts } from './texts';

const ANIMATION_MS = 900;

function framesFor(events: readonly FuenteEvent[]) {
  if (!events.some((event) => event.type === 'revealed')) return [];
  return [{ ms: ANIMATION_MS, passed: !events.some((event) => event.type === 'dealt') }];
}

/**
 * Resúmenes de ronda ya cerrados, por partida (`seats` es la misma lista mientras dura) y
 * persona. Así no vuelven a salir si el tablero se monta de nuevo antes de que elija.
 */
const closedSummaries = new WeakMap<readonly Seat[], Set<string>>();

/** Flechas: mueven el foco dentro de la fuente, también entre filas. */
function moveFocus(event: KeyboardEvent<HTMLUListElement>) {
  const buttons = [...event.currentTarget.querySelectorAll('button')];
  const index = buttons.indexOf(event.target as HTMLButtonElement);
  if (index < 0) return;
  const top = buttons[0]!.parentElement!.offsetTop;
  const columns =
    buttons.filter((button) => button.parentElement!.offsetTop === top).length || 1;
  const step = {
    ArrowLeft: -1,
    ArrowRight: 1,
    ArrowUp: -columns,
    ArrowDown: columns,
  }[event.key];
  if (step === undefined) return;
  event.preventDefault();
  buttons[index + step]?.focus();
}

export function FuenteBoard({
  view,
  viewer,
  seats,
  legalMoves,
  onMove,
}: BoardProps<FuenteView, FuenteMove>) {
  const t = useFuenteTexts();
  const { language } = useLanguage();
  const names = cardTexts[language];
  const frame = useLogAnimation(view.log, framesFor);

  const nameOf = (player: string) => seats.find((seat) => seat.id === player)?.name ?? player;

  const rounds = view.log.filter((event): event is RoundScored => event.type === 'roundScored');
  const final = view.log.find((event): event is GameScored => event.type === 'gameScored');

  // El resumen de la ronda anterior sale antes de la primera elección de la nueva.
  const lastRound = rounds.at(-1);
  const summaryKey = `${viewer}:${lastRound?.round}`;
  const firstPick = view.log.at(-1)?.type === 'dealt' && view.choice === null;
  const [, setClosedCount] = useState(0);
  const summary =
    !final && lastRound && firstPick && !closedSummaries.get(seats)?.has(summaryKey)
      ? lastRound
      : null;

  const [picked, setPicked] = useState<number | null>(null);
  const selected: Card | undefined =
    view.choice ?? view.hand.find((card) => card.id === picked);
  const move = legalMoves.find((option) => option.card === selected?.id);

  /** Tras tomar o cerrar el resumen: que un toque doble no haga nada más. */
  const acted = usePressLock();

  const root = useRef<HTMLDivElement>(null);
  /** El foco estaba en el tablero al pulsar: se le devuelve a lo siguiente. */
  const reclaim = useRef(false);
  const remember = () => {
    reclaim.current = !!root.current?.contains(document.activeElement);
  };

  const select = (card: Card) => {
    if (acted.locked() || view.choice) return;
    setPicked(card.id);
  };
  const confirm = () => {
    if (!move || acted.locked()) return;
    remember();
    acted.hold();
    onMove(move);
  };
  const closeSummary = () => {
    if (acted.locked()) return;
    remember();
    acted.hold();
    const closed = closedSummaries.get(seats) ?? new Set<string>();
    closedSummaries.set(seats, closed.add(summaryKey));
    setClosedCount((count) => count + 1);
  };

  const summaryOpen = summary !== null;
  useLayoutEffect(() => {
    const active = document.activeElement;
    // El botón de tomar sigue en pantalla: con la fuente nueva, el foco vuelve a los platos.
    const lost = active === document.body || active?.hasAttribute('data-take');
    if (!reclaim.current || !lost) return;
    reclaim.current = false;
    const target = root.current?.querySelector<HTMLElement>('[data-focus]');
    target?.focus({ preventScroll: true });
  }, [view.log.length, view.choice?.id, summaryOpen]);

  /** En la última elección, los platos que pueden llegar solos (R11); iguales, una vez. */
  const options = view.lastCardOptions && [...new Set(view.lastCardOptions)];
  const warningId = useId();
  const compareId = useId();

  // Lo que se ve de la ronda en curso. Los puntos salen de las reglas.
  const scored = scoreTables(view.players, view.tables);
  const mine = scored[viewer]!;
  const after =
    move && selected
      ? scoreTables(view.players, {
          ...view.tables,
          [viewer]: [...view.tables[viewer]!, selected],
        })[viewer]!.roundPoints
      : null;

  // Cómo quedaría la ronda con el plato elegido y cada carta que puede llegar.
  const outcomes =
    move && selected && options
      ? options.map((kind: CardKind) => ({
          kind,
          ...scoreTables(view.players, {
            ...view.tables,
            [viewer]: [...view.tables[viewer]!, selected, { id: -1, kind }],
          })[viewer]!,
        }))
      : null;

  const seatIndex = view.players.indexOf(viewer);
  const count = view.players.length;
  const direction = passDirection(view.round);
  const step = direction === 'next' ? 1 : -1;
  const to = view.players[(seatIndex + step + count) % count]!;
  const from = view.players[(seatIndex - step + count) % count]!;
  const others = view.players.map((_, i) => view.players[(seatIndex + 1 + i) % count]!).slice(0, -1);

  const revealedAt = view.log.map((event) => event.type).lastIndexOf('revealed');
  const revealed = view.log[revealedAt];
  const last = view.log[revealedAt + 1];
  const arriving = frame?.passed
    ? direction === 'next'
      ? styles.fromLeft
      : styles.fromRight
    : '';

  const ready = view.players.filter((player) => view.chosen[player]);
  const pending = view.players.filter((player) => !view.chosen[player]);
  const mochisOf = (player: string) =>
    view.mochis[player]! + view.tables[player]!.filter((card) => card.kind === 'mochi').length;

  const stats = (player: string) => (
    <p className={styles.stats}>
      <span>{t.roundNow(scored[player]!.roundPoints)}</span>
      <span>{t.maki(scored[player]!.makiPieces)}</span>
      <span>{t.mochis(mochisOf(player))}</span>
      <span>{t.total(view.scores[player]!)}</span>
    </p>
  );

  return (
    <div ref={root} className={styles.layout}>
      {!final && (
        <div className={styles.status}>
          <p>
            <strong>{t.round(view.round, ROUNDS)}</strong>
            <span>{t.picksLeft(Math.max(0, view.handSize - 1))}</span>
          </p>
          {/* Los lados siguen a la fuente: en la ronda 2 entra por la derecha y sale por la izquierda. */}
          {direction === 'next' ? (
            <p className={styles.route}>
              <span>
                {t.receiveFrom(nameOf(from))}
                <span aria-hidden="true"> →</span>
              </span>
              <span>
                <span aria-hidden="true">→ </span>
                {t.passTo(nameOf(to))}
              </span>
            </p>
          ) : (
            <p className={styles.route}>
              <span>
                <span aria-hidden="true">← </span>
                {t.passTo(nameOf(to))}
              </span>
              <span>
                <span aria-hidden="true">← </span>
                {t.receiveFrom(nameOf(from))}
              </span>
            </p>
          )}
        </div>
      )}

      {!final && !summary && (
        <section className={styles.reveal} aria-label={t.lastReveal}>
          <h3>{t.lastReveal}</h3>
          {revealed?.type === 'revealed' ? (
            <ul
              style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
              data-many={count > 3 || undefined}
            >
              {view.players.map((player) => (
                <li
                  key={`${revealedAt}-${player}`}
                  className={frame ? styles.pop : undefined}
                >
                  <PlayerName player={player} seats={seats} />
                  <span className={styles.takenIcons}>
                    <DishIcon kind={revealed.cards[player]!.kind} />
                    {last?.type === 'lastCards' && (
                      <DishIcon kind={last.cards[player]!.kind} className={styles.lastIcon} />
                    )}
                  </span>
                  <span className={styles.takenName}>
                    {names[revealed.cards[player]!.kind].name}
                    {last?.type === 'lastCards' &&
                      ` ${t.alsoGot(names[last.cards[player]!.kind].name)}`}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p>—</p>
          )}
        </section>
      )}

      {summary ? (
        <section className={styles.summary} aria-labelledby="fuente-summary">
          <h3 id="fuente-summary">{t.roundOver(summary.round)}</h3>
          <RoundBreakdown event={summary} log={view.log} players={view.players} seats={seats} />
          <Button data-focus onClick={closeSummary} onKeyDown={ignoreRepeat}>
            {t.proceed}
          </Button>
        </section>
      ) : final ? (
        <section className={styles.summary} aria-labelledby="fuente-final">
          <h3 id="fuente-final">{t.finalTitle}</h3>
          <FinalScores event={final} rounds={rounds} players={view.players} seats={seats} />
          {lastRound && (
            <>
              <h3>{t.roundOver(lastRound.round)}</h3>
              <RoundBreakdown event={lastRound} log={view.log} players={view.players} seats={seats} />
            </>
          )}
        </section>
      ) : (
        <>
          <section className={styles.tray} aria-label={t.hand}>
            <h3>{t.hand}</h3>
            <ul className={styles.hand} onKeyDown={moveFocus}>
              {view.hand.map((card, index) => (
                <li key={card.id} className={arriving}>
                  <button
                    type="button"
                    className={styles.card}
                    aria-pressed={selected?.id === card.id}
                    aria-disabled={view.choice !== null && view.choice.id !== card.id}
                    data-focus={index === 0 ? true : undefined}
                    onClick={() => select(card)}
                    onKeyDown={ignoreRepeat}
                  >
                    <DishIcon kind={card.kind} className={styles.cardIcon} />
                    <span>{names[card.kind].name}</span>
                    {view.choice?.id === card.id && (
                      <span className={styles.mark}>{t.chosenMark}</span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <div className={styles.detail}>
            {/* Todo el texto va junto, arriba; el botón, abajo. */}
            <div>
              {/* Aparte del detalle: se anuncia al aparecer y no en cada toque. */}
              <div id={warningId} className={styles.warning} aria-live="polite">
                {options && (
                  <>
                    <p>{options.length > 1 ? t.lastPickWarning : t.lastPickSame}</p>
                    <p className={styles.options}>
                      {options.map((kind, index) => (
                        <Fragment key={kind}>
                          {index > 0 && <span> {t.or} </span>}
                          <span className={styles.option}>
                            <DishIcon kind={kind} className={styles.smallIcon} />
                            {names[kind].name}
                          </span>
                        </Fragment>
                      ))}
                    </p>
                  </>
                )}
              </div>
              <div aria-live="polite">
                {selected ? (
                  <>
                    <p>
                      <strong>
                        {view.choice ? t.chosen(names[selected.kind].name) : names[selected.kind].name}
                      </strong>{' '}
                      {names[selected.kind].rule}
                    </p>
                    {after !== null && !options && <p>{t.change(mine.roundPoints, after)}</p>}
                  </>
                ) : (
                  <p>{t.touchHint}</p>
                )}
                {legalMoves.length === 0 && !view.choice && <p>{t.notYet}</p>}
              </div>
              {/* Fuera de las regiones vivas; el botón de tomar lo lee como descripción. */}
              {outcomes && (
                <div id={compareId} className={styles.compare}>
                  <p>{t.compareTitle(names[selected!.kind].name)}</p>
                  <ul>
                    {outcomes.map((outcome) => (
                      <li key={outcome.kind}>
                        <DishIcon kind={outcome.kind} className={styles.smallIcon} />
                        <span>{t.withCard(names[outcome.kind].name)}: </span>
                        <strong>{t.points(outcome.roundPoints)}</strong>
                      </li>
                    ))}
                  </ul>
                  {outcomes.some((outcome) => outcome.makiPieces > 0) && <p>{t.makiNote}</p>}
                </div>
              )}
            </div>
            {!view.choice && (
              <Button
                className={styles.take}
                data-take
                aria-describedby={
                  options ? [warningId, outcomes && compareId].filter(Boolean).join(' ') : undefined
                }
                aria-disabled={!move}
                onClick={confirm}
                onKeyDown={ignoreRepeat}
              >
                {selected ? t.take(names[selected.kind].name) : t.takeNone}
              </Button>
            )}
          </div>

          <p className={styles.who} role="status">
            {ready.length > 0 && `${t.ready(ready.map(nameOf))} `}
            {t.pending(pending.map(nameOf))}
          </p>
        </>
      )}

      {/* Al terminar las mesas ya están vacías: todo está en la puntuación final. */}
      {!final && (
        <>
          <section className={styles.mine} aria-label={t.yourTable}>
            <h3>{t.yourTable}</h3>
            {stats(viewer)}
            {view.tables[viewer]!.length === 0 ? (
              <p className={styles.empty}>{t.emptyTable}</p>
            ) : (
              <DishRows table={view.tables[viewer]!} points={mine.points} />
            )}
          </section>

          <section className={styles.others} aria-label={t.otherTables}>
            <h3>{t.otherTables}</h3>
            <ul>
              {others.map((player) => (
                <li key={player} aria-label={t.tableOf(nameOf(player))}>
                  <p className={styles.rivalHead}>
                    <PlayerName player={player} seats={seats} />
                    <span className={view.chosen[player] ? styles.done : styles.pendingBadge}>
                      <span aria-hidden="true">{view.chosen[player] ? '✓ ' : '… '}</span>
                      {view.chosen[player] ? t.done : t.waiting}
                    </span>
                  </p>
                  {stats(player)}
                  {view.tables[player]!.length > 0 && (
                    <ul className={styles.miniDishes}>
                      {countKinds(view.tables[player]!).map(({ kind, count: amount }) => (
                        <li key={kind} title={names[kind].name}>
                          <DishIcon kind={kind} className={styles.smallIcon} />
                          <span aria-hidden="true">×{amount}</span>
                          <span className={styles.srOnly}>
                            {names[kind].name} ×{amount}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
            <p className={styles.statsHint}>{t.statsHint}</p>
          </section>
        </>
      )}

      {rounds.length > 0 && !summary && (
        <details className={styles.history}>
          <summary>{t.history}</summary>
          {(final ? rounds.slice(0, -1) : rounds).map((round) => (
            <section key={round.round}>
              <h3>{t.roundOver(round.round)}</h3>
              <RoundBreakdown event={round} log={view.log} players={view.players} seats={seats} />
            </section>
          ))}
        </details>
      )}
    </div>
  );
}
