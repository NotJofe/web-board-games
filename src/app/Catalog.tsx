import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { Button } from '../components/Button';
import { loadMatch } from '../engine';
import type { AnyGameModule } from '../games/registry';
import appStyles from './app.module.css';
import styles from './Catalog.module.css';
import { HeroPath } from './HeroPath';
import { ScreenTitle } from './ScreenTitle';
import { Thumbnail } from './Thumbnail';
import { UPCOMING } from './upcoming';

interface CatalogProps {
  games: readonly AnyGameModule[];
  /** Se vuelve de otra pantalla: se muestra directamente la lista de juegos. */
  returning: boolean;
  onNew(gameId: string): void;
  onContinue(gameId: string): void;
  onManual(gameId: string): void;
}

export function Catalog({ games, returning, onNew, onContinue, onManual }: CatalogProps) {
  const [saved] = useState(
    () => new Set(games.filter((game) => loadMatch(game.entry)).map((g) => g.entry.definition.id)),
  );
  const upcoming = UPCOMING.filter(
    (next) => !games.some((game) => game.entry.definition.id === next.id),
  );

  const section = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!returning) return;
    heading.current?.focus({ preventScroll: true });
    // `instant`: cambiar de pantalla no debe verse como un desplazamiento.
    section.current?.scrollIntoView?.({ behavior: 'instant' });
  }, [returning]);

  /** Baja sin dejar el ancla en la dirección, para que al recargar se empiece arriba. */
  const goToGames = (event: MouseEvent) => {
    event.preventDefault();
    heading.current?.focus({ preventScroll: true });
    section.current?.scrollIntoView?.();
  };

  return (
    <div className={styles.home}>
      <header className={styles.hero}>
        <div className={styles.intro}>
          <ScreenTitle className={styles.heroTitle} focusOnMount={!returning}>
            Juegos de mesa
          </ScreenTitle>
          <p className={styles.lead}>
            Reúne a quien tengas cerca o juega contra la computadora. Elige un juego, decide
            quiénes participan y empieza: la partida se guarda sola en este navegador.
          </p>
          <a className={styles.jump} href="#juegos" onClick={goToGames}>
            Ver los juegos
          </a>
        </div>
        <HeroPath />
      </header>

      <section ref={section} id="juegos" className={styles.games} aria-labelledby="games-title">
        <div className={styles.inner}>
          <h2 ref={heading} id="games-title" tabIndex={-1} className={styles.sectionTitle}>
            Para jugar ahora
          </h2>
          {games.length === 0 ? (
            <p>Todavía estamos preparando la mesa. Pronto habrá juegos para que elijas.</p>
          ) : (
            <ul className={styles.cards}>
              {games.map((game) => {
                const { id, minPlayers, maxPlayers } = game.entry.definition;
                const titleId = `game-${id}`;
                return (
                  <li key={id}>
                    <article className={styles.card} aria-labelledby={titleId}>
                      <Thumbnail id={id} />
                      <div className={styles.cardBody}>
                        <h3 id={titleId} className={styles.cardTitle}>
                          {game.content.name}
                        </h3>
                        <p className={styles.players}>
                          {minPlayers === maxPlayers
                            ? `${minPlayers} jugadores`
                            : `De ${minPlayers} a ${maxPlayers} jugadores`}
                        </p>
                        <p>{game.content.description}</p>
                        <div className={`${appStyles.row} ${styles.actions}`}>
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
                      </div>
                    </article>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      {upcoming.length > 0 && (
        <section className={styles.upcoming} aria-labelledby="upcoming-title">
          <div className={styles.inner}>
            <h2 id="upcoming-title" className={styles.sectionTitle}>
              Próximamente
            </h2>
            <ul className={styles.soon}>
              {upcoming.map((next) => (
                <li key={next.id}>
                  <h3 className={styles.soonTitle}>{next.name}</h3>
                  <p>{next.description}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </div>
  );
}
