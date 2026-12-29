import { makiPieces, ROUNDS, type FuenteEvent } from '..';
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

/** Filas de una mesa: platos de cada tipo, su cantidad y los puntos que da la vista. */
export function DishRows({
  table,
  points,
}: Pick<RoundScored['results'][string], 'table' | 'points'>) {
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
              {label}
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

export function RoundBreakdown({ event, players, seats }: Who & { event: RoundScored }) {
  const t = useFuenteTexts();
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
            <DishRows table={result.table} points={result.points} />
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
