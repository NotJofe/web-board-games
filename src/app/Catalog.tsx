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
          {games.length === 0 && <p>{t.home.noGames}</p>}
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
            {upcoming.map((next) => {
              const titleId = `game-${next.id}`;
              return (
                <li key={next.id} className={styles.dealt} data-deal-item>
                  <article
                    className={`${styles.card} ${styles.locked}`}
                    aria-labelledby={titleId}
                  >
                    <Thumbnail id={next.id} />
                    <div className={styles.cardBody}>
                      <h3 id={titleId} className={styles.cardTitle}>
                        {next.name[language]}
                      </h3>
                      <p className={styles.players}>
                        {t.home.players(next.minPlayers, next.maxPlayers)}
                      </p>
                      <p>{next.description[language]}</p>
                      <p className={styles.notice}>
                        <svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true" focusable="false">
                          <path fill="none" stroke="currentColor" strokeWidth="2" d="M5 7V5a3 3 0 0 1 6 0v2" />
                          <rect fill="currentColor" x="3" y="7" width="10" height="7.5" rx="1.5" />
                        </svg>
                        <span className={styles.hidden}>{t.home.locked} </span>
                        {t.home.upcoming}
                      </p>
                    </div>
                  </article>
                </li>
              );
            })}
          </ul>
        </div>
      </section>
    </div>
  );
}
