import { useLayoutEffect, useState } from 'react';
import { Button } from '../components/Button';
import { createMatch, deleteMatch, loadMatch, newSeed, type Match, type Seat } from '../engine';
import { games as registeredGames, type AnyGameModule } from '../games/registry';
import { LanguageProvider, useLanguage, type Localized } from '../i18n';
import styles from './app.module.css';
import { Catalog } from './Catalog';
import { ErrorBoundary } from './ErrorBoundary';
import { Footer } from './Footer';
import { LanguageSwitch } from './LanguageSwitch';
import { ManualText } from './ManualText';
import { ScreenTitle } from './ScreenTitle';
import { Setup } from './Setup';
import { Table } from './Table';
import { useTexts } from './texts';
import './theme.css';

type Screen =
  | { name: 'catalog'; returning?: boolean }
  | { name: 'manual' | 'setup' | 'error'; gameId: string }
  | { name: 'table'; gameId: string; match: Match; key: number };

const DESCRIPTION: Localized<string> = {
  es: 'Juegos de mesa en el navegador: en la misma pantalla o contra la computadora.',
  en: 'Board games in your browser: on one screen or against the computer.',
};

export function App({ games = registeredGames }: { games?: readonly AnyGameModule[] }) {
  return (
    <LanguageProvider>
      <Screens games={games} />
    </LanguageProvider>
  );
}

function Screens({ games }: { games: readonly AnyGameModule[] }) {
  const { language } = useLanguage();
  const t = useTexts();
  const [screen, setScreen] = useState<Screen>({ name: 'catalog' });
  const [tableCount, setTableCount] = useState(0);
  const [paused, setPaused] = useState(false);

  const toCatalog = () => setScreen({ name: 'catalog', returning: true });
  const find = (gameId: string) => games.find((game) => game.entry.definition.id === gameId);
  const game = screen.name === 'catalog' ? undefined : find(screen.gameId);

  // Cada pantalla interior empieza arriba. La portada decide su propia posición.
  useLayoutEffect(() => {
    if (screen.name !== 'catalog') document.documentElement.scrollTop = 0;
  }, [screen]);

  const gameName = game?.content[language].name;
  useLayoutEffect(() => {
    document.title = gameName ? `${gameName} · ${t.pageTitle}` : t.pageTitle;
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute('content', DESCRIPTION[language]);
  }, [gameName, language, t]);

  const openTable = (gameId: string, match: Match) => {
    setTableCount(tableCount + 1);
    setScreen({ name: 'table', gameId, match, key: tableCount });
  };

  const start = (target: AnyGameModule, seats: Seat[]) => {
    const gameId = target.entry.definition.id;
    try {
      openTable(gameId, createMatch(target.entry, seats, newSeed()));
    } catch {
      setScreen({ name: 'error', gameId });
    }
  };

  const resume = (gameId: string) => {
    const target = find(gameId);
    const match = target && loadMatch(target.entry);
    if (match) openTable(gameId, match);
    else setScreen({ name: 'setup', gameId });
  };

  const onHome = screen.name === 'catalog' || !game;
  let content;
  if (screen.name === 'catalog' || !game) {
    content = (
      <Catalog
        games={games}
        returning={screen.name === 'catalog' && screen.returning === true}
        paused={paused}
        onTogglePause={() => setPaused((value) => !value)}
        onNew={(gameId) => setScreen({ name: 'setup', gameId })}
        onContinue={resume}
        onManual={(gameId) => setScreen({ name: 'manual', gameId })}
      />
    );
  } else if (screen.name === 'manual') {
    content = (
      <article className={styles.panel}>
        <ScreenTitle>{t.manual.title(game.content[language].name)}</ScreenTitle>
        <ManualText content={game.content[language]} />
        <Button onClick={toCatalog}>{t.backToCatalog}</Button>
      </article>
    );
  } else if (screen.name === 'setup') {
    content = <Setup game={game} onStart={(seats) => start(game, seats)} onBack={toCatalog} />;
  } else if (screen.name === 'table') {
    content = (
      <Table
        key={screen.key}
        game={game}
        initialMatch={screen.match}
        onRematch={(seats) => start(game, seats)}
        onRestart={() => {
          deleteMatch(screen.gameId);
          setScreen({ name: 'setup', gameId: screen.gameId });
        }}
        onBack={toCatalog}
      />
    );
  } else {
    content = (
      <div className={styles.panel} role="alert">
        <ScreenTitle>{t.errors.startTitle}</ScreenTitle>
        <p>{t.errors.start}</p>
        <div className={styles.row}>
          <Button onClick={() => setScreen({ name: 'setup', gameId: screen.gameId })}>
            {t.errors.startAnother}
          </Button>
          <Button variant="secondary" onClick={toCatalog}>
            {t.backToCatalog}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <>
      <main className={onHome ? undefined : styles.page}>
        <ErrorBoundary fallback={<PageError />}>{content}</ErrorBoundary>
        {/* La portada coloca el suyo. */}
        {!onHome && <LanguageSwitch className={styles.language} />}
      </main>
      {onHome && <Footer />}
    </>
  );
}

function PageError() {
  const t = useTexts();
  return (
    <div className={styles.panel} role="alert">
      <p>{t.errors.page}</p>
    </div>
  );
}
