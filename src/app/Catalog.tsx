import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { Button } from '../components/Button';
import { loadMatch } from '../engine';
import type { AnyGameModule } from '../games/registry';
import { useLanguage } from '../i18n';
import appStyles from './app.module.css';
import styles from './Catalog.module.css';
import { useDealIn, useReducedMotion } from './homeMotion';
import { LanguageSwitch } from './LanguageSwitch';
import { ScreenTitle } from './ScreenTitle';
import { useTexts } from './texts';
import { Thumbnail } from './Thumbnail';
import { Trail } from './Trail';
import { UPCOMING } from './upcoming';

interface CatalogProps {
  games: readonly AnyGameModule[];
  /** Se vuelve de otra pantalla: se muestra directamente la lista de juegos. */
  returning: boolean;
  /** La persona detuvo el camino; se recuerda al ir a otra pantalla y volver. */
  paused: boolean;
  onTogglePause(): void;
  onNew(gameId: string): void;
  onContinue(gameId: string): void;
  onManual(gameId: string): void;
}

export function Catalog({
  games,
  returning,
  paused,
  onTogglePause,
  onNew,
  onContinue,
  onManual,
}: CatalogProps) {
  const [saved] = useState(
    () => new Set(games.filter((game) => loadMatch(game.entry)).map((g) => g.entry.definition.id)),
  );
  const upcoming = UPCOMING.filter(
    (next) => !games.some((game) => game.entry.definition.id === next.id),
  );

  const t = useTexts();
  const { language } = useLanguage();
  const still = useReducedMotion();
  // Se decide al montar: cambiar de idioma no repite las entradas.
  const [intro] = useState(!returning);
  // Sin `ResizeObserver` no hay camino que detener.
  const canAnimate = !still && typeof ResizeObserver !== 'undefined';

  const home = useRef<HTMLDivElement>(null);
  useDealIn(home, intro);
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
    <div ref={home} className={intro ? `${styles.home} ${styles.entering}` : styles.home}>
      <Trail moving={canAnimate && !paused} intro={intro && !still} />
      <header className={styles.hero}>
        <div className={styles.toolbar}>
          {canAnimate && (
            <button type="button" className={styles.pause} onClick={onTogglePause}>
              <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
                <path fill="currentColor" d={paused ? 'M4 2l10 6-10 6z' : 'M3 2h4v12H3zM9 2h4v12H9z'} />
              </svg>
              <span className={styles.pauseText}>
                {paused ? t.home.resumeAnimation : t.home.pauseAnimation}
              </span>
            </button>
          )}
          <LanguageSwitch />
        </div>
        <div className={styles.heroBody}>
          <div className={styles.intro}>
            <ScreenTitle className={styles.heroTitle} focusOnMount={!returning}>
              {t.home.title}
            </ScreenTitle>
            <p className={styles.lead}>{t.home.lead}</p>
            <a className={styles.jump} href="#juegos" onClick={goToGames}>
              {t.home.seeGames}
            </a>
          </div>
          <div className={styles.slot} data-trail="slot" aria-hidden="true" />
        </div>
      </header>

      <section
        ref={section}
        id="juegos"
        className={styles.games}
        aria-labelledby="games-title"
        data-trail="games"
      >
        <div className={styles.inner}>
          <h2 ref={heading} id="games-title" tabIndex={-1} className={styles.sectionTitle}>
            {t.home.available}
          </h2>
          {games.length === 0 ? (
            <p>{t.home.noGames}</p>
          ) : (
            <ul className={styles.cards}>
              {games.map((game) => {
                const { id, minPlayers, maxPlayers } = game.entry.definition;
                const titleId = `game-${id}`;
                const content = game.content[language];
                return (
                  <li key={id} className={styles.dealt} data-deal-item>
                    <article className={styles.card} aria-labelledby={titleId}>
                      <Thumbnail id={id} />
                      <div className={styles.cardBody}>
                        <h3 id={titleId} className={styles.cardTitle}>
                          {content.name}
                        </h3>
                        <p className={styles.players}>
                          {t.home.players(minPlayers, maxPlayers)}
                        </p>
                        <p>{content.description}</p>
                        <div className={`${appStyles.row} ${styles.actions}`}>
                          {saved.has(id) && (
                            <Button aria-describedby={titleId} onClick={() => onContinue(id)}>
                              {t.home.resume}
                            </Button>
                          )}
                          <Button
                            variant={saved.has(id) ? 'secondary' : 'primary'}
                            aria-describedby={titleId}
                            onClick={() => onNew(id)}
                          >
                            {t.home.newGame}
                          </Button>
                          <Button
                            variant="secondary"
                            aria-describedby={titleId}
                            onClick={() => onManual(id)}
                          >
                            {t.howToPlay}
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
        <section
          className={styles.upcoming}
          aria-labelledby="upcoming-title"
          data-trail="upcoming"
        >
          <div className={styles.inner}>
            <h2 id="upcoming-title" className={styles.sectionTitle}>
              {t.home.upcoming}
            </h2>
            <ul className={styles.soon}>
              {upcoming.map((next) => (
                <li key={next.id} className={styles.faded} data-deal-item>
                  <h3 className={styles.soonTitle}>{next.name[language]}</h3>
                  <p>{next.description[language]}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </div>
  );
}
