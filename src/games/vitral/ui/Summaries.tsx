import {
  COLOR_BONUS,
  COLUMN_BONUS,
  ROW_BONUS,
  type Tile,
  type VitralEvent,
} from '..';
import { Button } from '../../../components/Button';
import { PlayerMarker } from '../../../components/PlayerMarker';
import { ignoreRepeat } from '../../../components/usePressLock';
import type { PlayerId, Seat } from '../../../engine';
import { useNames } from './describe';
import { GlassPiece } from './GlassPiece';
import { useVitralTexts } from './texts';
import styles from './VitralBoard.module.css';

type Scored = Extract<VitralEvent, { type: 'roundScored' }>;

export interface RoundResult {
  round: number;
  players: (Scored & { tiles: Tile[] })[];
}

/** La última ronda cerrada según el registro, o `null`. */
export function lastRoundResult(log: readonly VitralEvent[]): RoundResult | null {
  let result = null as RoundResult | null;
  let tiles: Tile[] = [];
  for (const event of log) {
    if (event.type === 'tiled') tiles.push(event);
    else if (event.type === 'roundScored') {
      if (result?.round !== event.round) result = { round: event.round, players: [] };
      result.players.push({ ...event, tiles });
      tiles = [];
    }
  }
  return result;
}

interface PlayersProps {
  players: readonly PlayerId[];
  seats: readonly Seat[];
}

function Name({ player, players, seats }: PlayersProps & { player: PlayerId }) {
  return (
    <span className={styles.name}>
      <PlayerMarker seatIndex={players.indexOf(player)} />
      <span>{seats.find((seat) => seat.id === player)?.name ?? player}</span>
    </span>
  );
}

export function RoundSummary({
  result,
  onClose,
  ...who
}: PlayersProps & { result: RoundResult; onClose?: (() => void) | undefined }) {
  const t = useVitralTexts();
  const names = useNames();
  return (
    <section
      className={styles.summary}
      data-open={onClose ? true : undefined}
      aria-labelledby="vitral-round"
    >
      <div className={styles.summaryHead}>
        <h3 id="vitral-round">{t.roundOver(result.round)}</h3>
        {onClose && (
          <Button onClick={onClose} onKeyDown={ignoreRepeat}>
            {t.proceed}
          </Button>
        )}
      </div>
      <ul className={styles.results}>
        {result.players.map((entry) => (
          <li key={entry.player}>
            <p className={styles.resultHead}>
              <Name player={entry.player} {...who} />
              <strong>{t.total(entry.score)}</strong>
            </p>
            {entry.tiles.length === 0 ? (
              <p>{t.mountedNothing}</p>
            ) : (
              <ul className={styles.tiles}>
                {entry.tiles.map((tile) => (
                  <li key={tile.row}>
                    <span className={styles.tileIcon}>
                      <GlassPiece id={tile.color} />
                    </span>
                    <span aria-hidden="true">{t.chip(tile.row + 1, tile.points)}</span>
                    <span className={styles.srOnly}>
                      {t.tile(names.glass[tile.color].name, tile.row + 1, tile.points)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <p className={styles.sum}>
              {t.gained(entry.gained)} · {t.broke(entry.penalty)}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function FinalSummary({ log, ...who }: PlayersProps & { log: readonly VitralEvent[] }) {
  const t = useVitralTexts();
  const bonuses = log.filter(
    (event): event is Extract<VitralEvent, { type: 'bonus' }> => event.type === 'bonus',
  );
  const ended = log.find((event) => event.type === 'gameEnded');
  const columns = [t.fullRows(ROW_BONUS), t.fullColumns(COLUMN_BONUS), t.fullColors(COLOR_BONUS)];
  return (
    <section className={styles.summary} aria-labelledby="vitral-final">
      <h3 id="vitral-final">{t.finalTitle}</h3>
      {ended?.type === 'gameEnded' && <p>{t.reason[ended.reason]}</p>}
      <table className={styles.bonus}>
        <thead>
          <tr>
            <th scope="col">{t.player}</th>
            {columns.map((column) => (
              <th key={column} scope="col">
                {column}
              </th>
            ))}
            <th scope="col">{t.bonus}</th>
            <th scope="col">{t.finalScore}</th>
          </tr>
        </thead>
        <tbody>
          {bonuses.map((entry) => (
            <tr key={entry.player}>
              <th scope="row">
                <Name player={entry.player} {...who} />
              </th>
              <td>{entry.rows}</td>
              <td>{entry.columns}</td>
              <td>{entry.colors}</td>
              <td>{entry.points > 0 ? `+${entry.points}` : 0}</td>
              <td>
                <strong>{entry.score}</strong>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
