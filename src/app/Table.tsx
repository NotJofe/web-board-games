import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '../components/Button';
import { PlayerMarker } from '../components/PlayerMarker';
import {
  deleteMatch,
  getLegalMoves,
  getNextSeat,
  getResult,
  getUnseenLog,
  getView,
  markLogSeen,
  playBotMove,
  playMove,
  saveMatch,
  type GameResult,
  type Match,
  type PlayerId,
  type Seat,
} from '../engine';
import type { AnyGameModule } from '../games/registry';
import { useLanguage } from '../i18n';
import styles from './app.module.css';
import { botDelay } from './botDelay';
import { ErrorBoundary } from './ErrorBoundary';
import { ManualText } from './ManualText';
import { ScreenTitle } from './ScreenTitle';
import { useTexts } from './texts';

interface TableProps {
  game: AnyGameModule;
  initialMatch: Match;
  onRematch(seats: Seat[]): void;
  /** Descarta esta partida y abre la configuración. */
  onRestart(): void;
  onBack(): void;
}

export function Table(props: TableProps) {
  return (
    <ErrorBoundary fallback={<MatchError {...props} />}>
      <TableContent {...props} />
    </ErrorBoundary>
  );
}

function MatchError({ onRestart, onBack }: TableProps) {
  const t = useTexts();
  return (
    <div className={styles.panel} role="alert">
      <ScreenTitle>{t.errors.title}</ScreenTitle>
      <p>{t.errors.match}</p>
      <div className={styles.row}>
        <Button onClick={onRestart}>{t.errors.startAnother}</Button>
        <Button variant="secondary" onClick={onBack}>
          {t.backToCatalog}
        </Button>
      </div>
    </div>
  );
}

function TableContent({ game, initialMatch, onRematch, onBack }: TableProps) {
  const { entry, Board } = game;
  const { language } = useLanguage();
  const t = useTexts();
  const content = game.content[language];
  /** `previous` es la partida antes de la última jugada; `null` al empezar o recargar. */
  const [{ match, previous }, setStep] = useState<{ match: Match; previous: Match | null }>({
    match: initialMatch,
    previous: null,
  });
  /** Última persona que confirmó tener el dispositivo o que jugó. */
  const [holder, setHolder] = useState<PlayerId | null>(null);
  /** Al terminar con vistas privadas: de quién se pidió ver el tablero. */
  const [peek, setPeek] = useState<PlayerId | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const [failure, setFailure] = useState<{ error: unknown } | null>(null);
  /** Partida terminada cuyo resultado ya se puede mostrar. */
  const [revealed, setRevealed] = useState<Match | null>(null);
  // Los errores de eventos y temporizadores se relanzan para que los capture el límite.
  if (failure) throw failure.error;

  const { seats } = match;
  const humans = seats.filter((seat) => seat.kind === 'human');
  const { hasHiddenInfo } = entry.definition;
  const needsPass = hasHiddenInfo && humans.length > 1;
  const result = getResult(entry, match);
  const next = getNextSeat(entry, match);
  const botTurn = next?.kind === 'bot';
  // Si la partida termina con el tablero a la vista, el resultado espera a que se vea la
  // última jugada. Con vistas privadas no hay tablero que mirar: es inmediato.
  const ending = result !== null && !needsPass && previous !== null && revealed !== match;
  const shownResult = ending ? null : result;
  /** Mientras se espera, se sigue mostrando de quién era la última jugada. */
  const turn = ending ? getNextSeat(entry, previous) : next;

  /** De quién es la vista en pantalla. `null`: no se muestra la de nadie. */
  let viewer: PlayerId | null;
  let passTo: Seat | null = null;
  if (!needsPass) {
    viewer = next?.kind === 'human' ? next.id : (holder ?? humans[0]?.id ?? seats[0]!.id);
  } else if (!next) {
    viewer = peek;
  } else if (next.kind === 'human') {
    viewer = holder === next.id ? holder : null;
    if (viewer === null) passTo = next;
  } else {
    // Mientras juega un bot nadie ha confirmado tener el dispositivo: ninguna vista privada.
    viewer = null;
  }

  /**
   * Con elecciones a la vez, una jugada puede no escribir nada en el registro: entonces la
   * «última jugada» sigue siendo la anterior.
   */
  const advance = useCallback(
    (after: Match, before: Match) => {
      const length = (of: Match) => getView(entry, of, of.seats[0]!.id).log.length;
      const silent = entry.definition.hasHiddenInfo && length(after) === length(before);
      setStep((old) => ({ match: after, previous: silent ? old.previous : before }));
    },
    [entry],
  );

  useEffect(() => {
    try {
      // Una partida terminada no se puede continuar, así que se borra.
      if (getResult(entry, match)) deleteMatch(entry.definition.id);
      else setSaveFailed(!saveMatch(match));
    } catch (error) {
      setFailure({ error });
    }
  }, [entry, match]);

  useEffect(() => {
    if (!botTurn) return;
    const timer = setTimeout(() => {
      try {
        advance(playBotMove(entry, match), match);
      } catch (error) {
        setFailure({ error });
      }
    }, botDelay(game.botPauseMs));
    return () => clearTimeout(timer);
  }, [entry, match, botTurn, game.botPauseMs, advance]);

  useEffect(() => {
    if (!ending) return;
    const timer = setTimeout(() => setRevealed(match), botDelay());
    return () => clearTimeout(timer);
  }, [ending, match]);

  // Al cambiar de pantalla dentro de la mesa, o si el foco se perdió, vuelve al turno.
  const turnRef = useRef<HTMLParagraphElement>(null);
  const screen = shownResult ? 'end' : passTo ? `pass-${passTo.id}` : viewer ? 'board' : 'wait';
  const shownScreen = useRef(screen);
  useEffect(() => {
    if (shownScreen.current !== screen) turnRef.current?.focus();
    else if (document.activeElement === document.body) {
      // Recupera el foco sin mover la página de donde la persona la dejó.
      turnRef.current?.focus({ preventScroll: true });
    }
    shownScreen.current = screen;
  }, [screen, match]);

  const legalMoves =
    viewer !== null && next?.kind === 'human' && next.id === viewer
      ? getLegalMoves(entry, match, viewer)
      : [];

  const play = (move: object) => {
    if (viewer === null || legalMoves.length === 0) return;
    try {
      // Antes de jugar ya vio todo: el resumen de su próximo turno empieza aquí.
      const seen = markLogSeen(entry, match, viewer);
      advance(playMove(entry, seen, viewer, move), match);
      setHolder(viewer);
    } catch (error) {
      setFailure({ error });
    }
  };

  const view = viewer === null ? null : getView(entry, match, viewer);
  // Sin vista en pantalla solo se describe lo público, así que da igual el puesto.
  const describe = (event: object) =>
    game.describeEvent(event, seats, viewer ?? next!.id, language);
  /** Las que el tablero explica con su propio resumen, la mesa no las repite. */
  const told = (event: object) => game.isToldByTable?.(event) ?? true;
  const added = (player: PlayerId, before: Match) =>
    getView(entry, match, player).log.slice(getView(entry, before, player).log.length);
  // Una jugada puede escribir varias entradas: se muestran todas.
  let lastEvents: readonly object[] = [];
  if (previous && viewer !== null) lastEvents = added(viewer, previous);
  else if (previous && needsPass && botTurn) {
    // En la espera la miran todos: solo las entradas que cada puesto ve exactamente igual.
    const [first, ...others] = seats.map((seat) =>
      added(seat.id, previous).map((event) => JSON.stringify(event)),
    );
    lastEvents = first!
      .filter((event, index) => others.every((log) => log[index] === event))
      .map((event) => JSON.parse(event) as object);
  }
  lastEvents = lastEvents.filter(told);
  const unseen = viewer === null ? [] : getUnseenLog(entry, match, viewer).filter(told);
  const viewerName = seats.find((seat) => seat.id === viewer)?.name;

  return (
    <div className={styles.stack}>
      <header className={`${styles.panel} ${styles.header}`}>
        <ScreenTitle>{content.name}</ScreenTitle>
        <p ref={turnRef} tabIndex={-1} className={styles.turn} role="status" aria-live="polite">
          {turn ? (
            <>
              <PlayerMarker seatIndex={seats.findIndex((seat) => seat.id === turn.id)} />
              <span>
                {t.table.turnOf(turn.name)}
                {turn.kind === 'bot' && t.table.botSuffix}
              </span>
            </>
          ) : (
            t.table.over
          )}
        </p>
        <p
          className={hasHiddenInfo ? `${styles.lastMove} ${styles.brief}` : styles.lastMove}
          aria-live="polite"
        >
          {lastEvents.length > 0 && t.table.lastMove(lastEvents.map(describe).join(' '))}
        </p>
        <ul className={styles.players} aria-label={t.table.players}>
          {seats.map((seat, index) => (
            <li key={seat.id}>
              <PlayerMarker seatIndex={index} />
              {seat.name}
              {seat.kind === 'bot' && t.table.botSuffix}
            </li>
          ))}
        </ul>
      </header>

      {saveFailed && !shownResult && (
        <p className={styles.notice} role="alert">
          {t.errors.notSaved}
        </p>
      )}

      {shownResult && <Results result={shownResult} seats={seats} />}

      {shownResult && needsPass && (
        <div
          className={`${styles.panel} ${styles.row}`}
          role="group"
          aria-label={t.table.finalBoards}
        >
          {humans.map((seat) => (
            <Button
              key={seat.id}
              variant="secondary"
              onClick={() => setPeek(peek === seat.id ? null : seat.id)}
            >
              {peek === seat.id ? t.table.hideBoard(seat.name) : t.table.showBoard(seat.name)}
            </Button>
          ))}
        </div>
      )}

      {passTo && (
        <section className={`${styles.panel} ${styles.center}`} aria-labelledby="pass-title">
          <h2 id="pass-title" className={styles.title}>
            {t.table.passTo(passTo.name)}
          </h2>
          <p>{t.table.keepSecret}</p>
          {/* El segundo toque de un doble toque no muestra las cartas de nadie. */}
          <Button onClick={(event) => event.detail < 2 && setHolder(passTo.id)}>
            {t.table.confirmTurn(passTo.name)}
          </Button>
        </section>
      )}

      {screen === 'wait' && (
        <p className={`${styles.panel} ${styles.center}`}>{next && t.table.playing(next.name)}</p>
      )}

      {view && viewer !== null && (
        <>
          <section className={`${styles.panel} ${styles.board}`} aria-label={t.table.board}>
            <Board
              key={hasHiddenInfo ? viewer : 'shared'}
              view={view}
              viewer={viewer}
              seats={seats}
              legalMoves={legalMoves}
              onMove={play}
            />
          </section>
          <section className={styles.quiet} aria-labelledby="summary-title">
            <h2 id="summary-title" className={styles.subtitle}>
              {t.table.sinceLastTurn(viewerName ?? '')}
            </h2>
            {unseen.length === 0 ? (
              <p>{t.table.nothingNew}</p>
            ) : (
              <ol className={styles.events}>
                {unseen.map((event, index) => (
                  <li key={index}>{describe(event)}</li>
                ))}
              </ol>
            )}
          </section>
        </>
      )}

      <div className={styles.row}>
        {shownResult && (
          <Button onClick={() => onRematch(seats)}>{t.table.rematch}</Button>
        )}
        <Button variant="secondary" onClick={onBack}>
          {t.backToCatalog}
        </Button>
      </div>

      <details className={`${styles.quiet} ${styles.manual}`}>
        <summary>{t.howToPlay}</summary>
        <ManualText game={game} />
      </details>
    </div>
  );
}

function Results({ result, seats }: { result: GameResult; seats: readonly Seat[] }) {
  const t = useTexts();
  const names = seats.filter((seat) => result.winners.includes(seat.id)).map((seat) => seat.name);
  const { scores } = result;
  return (
    <section
      className={`${styles.panel} ${styles.highlight} ${styles.center}`}
      aria-labelledby="result-title"
    >
      <h2 id="result-title" className={styles.title}>
        {t.table.won(names)}
      </h2>
      {scores && (
        <ul className={`${styles.players} ${styles.row}`} aria-label={t.table.scores}>
          {seats.map((seat, index) => (
            <li key={seat.id}>
              <PlayerMarker seatIndex={index} />
              {t.table.score(seat.name, scores[seat.id]!)}
            </li>
          ))}
        </ul>
      )}
      <p>{t.table.notKept}</p>
    </section>
  );
}
