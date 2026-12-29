import { useState, type FormEvent } from 'react';
import { Button } from '../components/Button';
import { PlayerMarker } from '../components/PlayerMarker';
import { findSeatsProblem, loadMatch, type BotLevel, type Seat } from '../engine';
import type { AnyGameModule } from '../games/registry';
import styles from './app.module.css';
import { ScreenTitle } from './ScreenTitle';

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
  const [startProblem, setStartProblem] = useState<string | null>(null);

  const players = rows.slice(0, count).map((row, index) => ({
    ...row,
    shownName: row.name ?? `${row.kind === 'human' ? 'Jugador' : 'Bot'} ${index + 1}`,
  }));
  const keys = players.map((player) => player.shownName.trim().toLocaleLowerCase('es'));
  const nameProblems = keys.map((key, index) => {
    if (key === '') return `Escribe un nombre para el puesto ${index + 1}.`;
    if (keys.indexOf(key) !== keys.lastIndexOf(key)) {
      return `El nombre del puesto ${index + 1} está repetido.`;
    }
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
    const problem = findSeatsProblem(game.entry, seats);
    if (problem) setStartProblem(problem);
    else onStart(seats);
  };

  return (
    <form className={styles.panel} onSubmit={submit} noValidate>
      <ScreenTitle>Nueva partida: {game.content.name}</ScreenTitle>
      {hasSaved && (
        <p className={styles.notice}>
          Ya hay una partida guardada de este juego. Si empiezas otra, se reemplazará.
        </p>
      )}

      {minPlayers === maxPlayers ? (
        <p>Este juego es para {minPlayers} jugadores.</p>
      ) : (
        <fieldset className={styles.fieldset}>
          <legend>Número de jugadores</legend>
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
            Puesto {index + 1}
          </legend>
          <div className={styles.row}>
            <label className={styles.field}>
              Nombre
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
                  {kind === 'human' ? 'Persona' : 'Bot'}
                </label>
              ))}
            </div>
            {player.kind === 'bot' && game.entry.bots.easy && (
              <label className={styles.field}>
                Dificultad
                <select
                  value={player.level}
                  onChange={(event) =>
                    update(index, { level: event.target.value === 'easy' ? 'easy' : 'normal' })
                  }
                >
                  <option value="easy">Fácil</option>
                  <option value="normal">Normal</option>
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
          Al menos un puesto debe ser de una persona.
        </p>
      )}
      {startProblem && (
        <p className={styles.error} role="alert">
          {startProblem}
        </p>
      )}

      <div className={styles.row}>
        <Button type="submit" disabled={invalid}>
          Empezar partida
        </Button>
        <Button variant="secondary" onClick={onBack}>
          Volver al catálogo
        </Button>
      </div>
    </form>
  );
}
