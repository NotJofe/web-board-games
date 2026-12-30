import { DISH_TYPE, makiPieces, ROUNDS, type CardKind, type FuenteEvent } from '..';
import { PlayerMarker } from '../../../components/PlayerMarker';
import type { Seat } from '../../../engine';
import { useLanguage } from '../../../i18n';
import { cardTexts } from '../content';
import { DishIcon } from './DishIcon';
import { byType } from './dishes';
import styles from './FuenteBoard.module.css';
import { useFuenteTexts } from './texts';

export type RoundScored = Extract<FuenteEvent, { type: 'roundScored' }>;
export type GameScored = Extract<FuenteEvent, { type: 'gameScored' }>;

interface Who {
  players: readonly string[];
  seats: readonly Seat[];
}

export function PlayerName({ player, seats }: { player: string; seats: readonly Seat[] }) {
  const index = seats.findIndex((seat) => seat.id === player);
  return (
    <span className={styles.name}>
      <PlayerMarker seatIndex={index} />
      <span>{seats[index]?.name ?? player}</span>
    </span>
  );
}

/**
 * Las dos últimas cartas de una ronda: la elegida y la que llegó sola (R11). Son las entradas
 * del registro justo antes del resumen de ESA ronda.
 */
function lastCardsOf(log: readonly FuenteEvent[], round: number) {
  const end = log.findIndex((event) => event.type === 'roundScored' && event.round === round);
  const before = log[end - 1];
  const auto = before?.type === 'lastCards' ? before : null;
  const revealed = log[end - (auto ? 2 : 1)];
  return { picked: revealed?.type === 'revealed' ? revealed : null, auto };
}

/** Filas de una mesa: platos de cada tipo, su cantidad y los puntos que da la vista. */
export function DishRows({
  table,
  points,
  auto,
}: Pick<RoundScored['results'][string], 'table' | 'points'> & {
  /** Plato que llegó solo, para marcar su fila en el resumen. */
  auto?: CardKind;
}) {
  const t = useFuenteTexts();
  const { language } = useLanguage();
  const names = cardTexts[language];
  return (
    <ul className={styles.rows}>
      {byType(table).map(({ type, kinds }) => {
        const count = kinds.reduce((sum, group) => sum + group.count, 0);
        let label: string;
        if (type === 'tempura') {
          const pairs =
            kinds.length === 2 ? Math.min(...kinds.map((group) => group.count)) : 0;
          label = `${t.tempura}, ${t.pairs(pairs)}`;
        } else if (type === 'maki') {
          label = `${t.makiName}, ${t.pieces(makiPieces(table))}`;
        } else {
          label = `${names[kinds[0]!.kind].name} ×${count}`;
        }
        // "Nigiri ×2" no se parte; la nota sí puede bajar de línea.
        const whole = type !== 'tempura' && type !== 'maki';
        return (
          <li key={type} className={styles.row}>
            <span className={styles.rowIcons}>
              {kinds.map((group) => (
                <span key={group.kind} className={styles.stackIcon}>
                  <DishIcon kind={group.kind} className={styles.smallIcon} />
                  {kinds.length > 1 && <span aria-hidden="true">×{group.count}</span>}
                </span>
              ))}
            </span>
            <span className={styles.rowLabel}>
              <span className={whole ? styles.whole : undefined}>{label}</span>
              {auto && DISH_TYPE[auto] === type && (
                <>
                  {' '}
                  <span className={styles.alone}>({t.cameAlone})</span>
                </>
              )}
              {kinds.length > 1 && (
                <span className={styles.srOnly}>
                  {kinds.map((group) => `, ${names[group.kind].name} ×${group.count}`)}
                </span>
              )}
            </span>
            <span className={styles.rowPoints}>
              {type === 'mochi' ? t.kept : t.points(points[type])}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export function RoundBreakdown({
  event,
  log,
  players,
  seats,
}: Who & { event: RoundScored; log: readonly FuenteEvent[] }) {
  const t = useFuenteTexts();
  const { language } = useLanguage();
  const names = cardTexts[language];
  const { picked, auto } = lastCardsOf(log, event.round);
  const taken = (label: string, kind: CardKind, className: string | undefined) => (
    <p className={className}>
      <span>{label}:</span>
      <DishIcon kind={kind} className={styles.smallIcon} />
      <strong>{names[kind].name}</strong>
    </p>
  );
  return (
    <div className={styles.breakdown}>
      {players.map((player) => {
        const result = event.results[player]!;
        return (
          <section key={player} className={styles.breakdownPlayer}>
            <h4>
              <PlayerName player={player} seats={seats} />
              <span>{t.roundLine(result.roundPoints, result.total)}</span>
            </h4>
            {picked && (
              <div className={styles.lastTwo}>
                {taken(t.finalPick, picked.cards[player]!.kind, styles.pickedCard)}
                {auto && taken(t.autoCard, auto.cards[player]!.kind, styles.autoCard)}
              </div>
            )}
            <DishRows
              table={result.table}
              points={result.points}
              auto={auto?.cards[player]!.kind}
            />
          </section>
        );
      })}
    </div>
  );
}

export function FinalScores({
  event,
  rounds,
  players,
  seats,
}: Who & { event: GameScored; rounds: readonly RoundScored[] }) {
  const t = useFuenteTexts();
  return (
    <table className={styles.final}>
      <thead>
        <tr>
          <th scope="col">{t.player}</th>
          {Array.from({ length: ROUNDS }, (_, index) => (
            <th key={index} scope="col">
              {t.shortRound(index + 1)}
            </th>
          ))}
          <th scope="col">{t.mochiColumn}</th>
          <th scope="col">{t.totalColumn}</th>
        </tr>
      </thead>
      <tbody>
        {players.map((player) => {
          const result = event.results[player]!;
          return (
            <tr key={player}>
                <th scope="row">
                  <PlayerName player={player} seats={seats} />
                </th>
                {rounds.map((round) => (
                  <td key={round.round}>{round.results[player]!.roundPoints}</td>
                ))}
                <td>
                  {result.mochiPoints}
                  <small>{t.mochiDetail(result.mochis)}</small>
                </td>
                <td>
                  <strong>{result.total}</strong>
                </td>
              </tr>
          );
        })}
      </tbody>
    </table>
  );
}
