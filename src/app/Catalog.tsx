import { useState } from 'react';
import { Button } from '../components/Button';
import { loadMatch } from '../engine';
import type { AnyGameModule } from '../games/registry';
import styles from './app.module.css';
import { ScreenTitle } from './ScreenTitle';

interface CatalogProps {
  games: readonly AnyGameModule[];
  onNew(gameId: string): void;
  onContinue(gameId: string): void;
  onManual(gameId: string): void;
}

export function Catalog({ games, onNew, onContinue, onManual }: CatalogProps) {
  const [saved] = useState(
    () => new Set(games.filter((game) => loadMatch(game.entry)).map((g) => g.entry.definition.id)),
  );

  return (
    <div className={styles.stack}>
      <header className={styles.panel}>
        <ScreenTitle>Juegos de mesa</ScreenTitle>
        <p>Juega contra bots o con otras personas en este mismo dispositivo.</p>
      </header>

      {games.length === 0 ? (
        <p className={styles.panel}>
          Todavía estamos preparando la mesa. Pronto habrá juegos para que elijas.
        </p>
      ) : (
        <ul className={styles.catalog}>
          {games.map((game) => {
            const { id, minPlayers, maxPlayers } = game.entry.definition;
            const titleId = `game-${id}`;
            return (
              <li key={id}>
                <article className={`${styles.panel} ${styles.card}`} aria-labelledby={titleId}>
                  <h2 id={titleId} className={styles.subtitle}>
                    {game.content.name}
                  </h2>
                  <p>{game.content.description}</p>
                  <p>
                    {minPlayers === maxPlayers
                      ? `${minPlayers} jugadores`
                      : `De ${minPlayers} a ${maxPlayers} jugadores`}
                  </p>
                  <div className={`${styles.row} ${styles.cardActions}`}>
                    {saved.has(id) && (
                      <Button aria-describedby={titleId} onClick={() => onContinue(id)}>
                        Continuar partida
                      </Button>
                    )}
                    <Button
                      variant={saved.has(id) ? 'secondary' : 'primary'}
                      aria-describedby={titleId}
                      onClick={() => onNew(id)}
                    >
                      Nueva partida
                    </Button>
                    <Button
                      variant="secondary"
                      aria-describedby={titleId}
                      onClick={() => onManual(id)}
                    >
                      Cómo se juega
                    </Button>
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
