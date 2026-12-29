import { useState, type FormEvent } from 'react';
import { Button } from '../components/Button';
import { PlayerMarker } from '../components/PlayerMarker';
import { findSeatsProblem, loadMatch, type BotLevel, type Seat } from '../engine';
import type { AnyGameModule } from '../games/registry';
import { useLanguage } from '../i18n';
import styles from './app.module.css';
import { ScreenTitle } from './ScreenTitle';
import { useTexts } from './texts';

interface Row {
  kind: Seat['kind'];
  /** `null` mientras no se escriba: se usa el nombre por defecto. */
  name: string | null;
  level: BotLevel;
}

interface SetupProps {
  game: AnyGameModule;
  onStart(seats: Seat[]): void;
  onBack(): void;
}

export function Setup({ game, onStart, onBack }: SetupProps) {
  const { language } = useLanguage();
  const t = useTexts();
  const { minPlayers, maxPlayers } = game.entry.definition;
  const [count, setCount] = useState(minPlayers);
  const [rows, setRows] = useState<Row[]>(() =>
    Array.from({ length: maxPlayers }, (_, index) => ({
      kind: index === 0 ? 'human' : 'bot',
      name: null,
      level: 'normal',
    })),
  );
  const [hasSaved] = useState(() => loadMatch(game.entry) !== null);
  const [startProblem, setStartProblem] = useState(false);

  const players = rows.slice(0, count).map((row, index) => ({
    ...row,
    shownName: row.name ?? t.setup.defaultName(row.kind, index + 1),
  }));
  const keys = players.map((player) => player.shownName.trim().toLocaleLowerCase('es'));
  const nameProblems = keys.map((key, index) => {
    if (key === '') return t.setup.missingName(index + 1);
    if (keys.indexOf(key) !== keys.lastIndexOf(key)) return t.setup.repeatedName(index + 1);
    return null;
  });
  const noHumans = players.every((player) => player.kind === 'bot');
  const invalid = noHumans || nameProblems.some(Boolean);

  const update = (index: number, change: Partial<Row>) =>
    setRows(rows.map((row, i) => (i === index ? { ...row, ...change } : row)));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (invalid) return;
    const seats = players.map<Seat>((player, index) => {
      const base = { id: `p${index + 1}`, name: player.shownName.trim() };
      return player.kind === 'human'
        ? { ...base, kind: 'human' }
        : { ...base, kind: 'bot', level: game.entry.bots.easy ? player.level : 'normal' };
    });
    // El motivo que da el motor es interno y solo está en español.
    if (findSeatsProblem(game.entry, seats)) setStartProblem(true);
    else onStart(seats);
  };

  return (
    <form className={styles.panel} onSubmit={submit} noValidate>
      <ScreenTitle>{t.setup.title(game.content[language].name)}</ScreenTitle>
      {hasSaved && (
        <p className={styles.notice}>{t.setup.replaces}</p>
      )}

      {minPlayers === maxPlayers ? (
        <p>{t.setup.fixedPlayers(minPlayers)}</p>
      ) : (
        <fieldset className={styles.fieldset}>
          <legend>{t.setup.playerCount}</legend>
          <div className={styles.row}>
            {Array.from({ length: maxPlayers - minPlayers + 1 }, (_, i) => minPlayers + i).map(
              (option) => (
                <label key={option} className={styles.choice}>
                  <input
                    type="radio"
                    name="player-count"
                    checked={count === option}
                    onChange={() => setCount(option)}
                  />
                  {option}
                </label>
              ),
            )}
          </div>
        </fieldset>
      )}

      {players.map((player, index) => (
        <fieldset key={index} className={styles.fieldset}>
          <legend>
            <PlayerMarker seatIndex={index} />
            {t.setup.seat(index + 1)}
          </legend>
          <div className={styles.row}>
            <label className={styles.field}>
              {t.setup.name}
              <input
                type="text"
                value={player.shownName}
                maxLength={20}
                autoComplete="off"
                aria-invalid={nameProblems[index] !== null}
                aria-describedby={nameProblems[index] ? `name-problem-${index}` : undefined}
                onChange={(event) => update(index, { name: event.target.value })}
              />
            </label>
            <div>
              {(['human', 'bot'] as const).map((kind) => (
                <label key={kind} className={styles.choice}>
                  <input
                    type="radio"
                    name={`kind-${index}`}
                    checked={player.kind === kind}
                    onChange={() => update(index, { kind })}
                  />
                  {kind === 'human' ? t.setup.human : t.bot}
                </label>
              ))}
            </div>
            {player.kind === 'bot' && game.entry.bots.easy && (
              <label className={styles.field}>
                {t.setup.level}
                <select
                  value={player.level}
                  onChange={(event) =>
                    update(index, { level: event.target.value === 'easy' ? 'easy' : 'normal' })
                  }
                >
                  <option value="easy">{t.setup.easy}</option>
                  <option value="normal">{t.setup.normal}</option>
                </select>
              </label>
            )}
          </div>
          {nameProblems[index] && (
            <p id={`name-problem-${index}`} className={styles.error} role="alert">
              {nameProblems[index]}
            </p>
          )}
        </fieldset>
      ))}

      {noHumans && (
        <p className={styles.error} role="alert">
          {t.setup.noHumans}
        </p>
      )}
      {startProblem && (
        <p className={styles.error} role="alert">
          {t.setup.invalidSeats}
        </p>
      )}

      <div className={styles.row}>
        <Button type="submit" disabled={invalid}>
          {t.setup.start}
        </Button>
        <Button variant="secondary" onClick={onBack}>
          {t.backToCatalog}
        </Button>
      </div>
    </form>
  );
}
