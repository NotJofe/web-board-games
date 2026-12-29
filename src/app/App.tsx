import { useLayoutEffect, useState } from 'react';
import { Button } from '../components/Button';
import { createMatch, deleteMatch, loadMatch, newSeed, type Match, type Seat } from '../engine';
import { games as registeredGames, type AnyGameModule } from '../games/registry';
import styles from './app.module.css';
import { Catalog } from './Catalog';
import { ErrorBoundary } from './ErrorBoundary';
import { ManualText } from './ManualText';
import { ScreenTitle } from './ScreenTitle';
import { Setup } from './Setup';
import { Table } from './Table';
import './theme.css';

type Screen =
  | { name: 'catalog'; returning?: boolean }
  | { name: 'manual' | 'setup' | 'error'; gameId: string }
  | { name: 'table'; gameId: string; match: Match; key: number };

export function App({ games = registeredGames }: { games?: readonly AnyGameModule[] }) {
  const [screen, setScreen] = useState<Screen>({ name: 'catalog' });
  const [tableCount, setTableCount] = useState(0);

  const toCatalog = () => setScreen({ name: 'catalog', returning: true });
  const find = (gameId: string) => games.find((game) => game.entry.definition.id === gameId);
  const game = screen.name === 'catalog' ? undefined : find(screen.gameId);

  // Cada pantalla interior empieza arriba. La portada decide su propia posición.
  useLayoutEffect(() => {
    if (screen.name !== 'catalog') document.documentElement.scrollTop = 0;
  }, [screen]);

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
        onNew={(gameId) => setScreen({ name: 'setup', gameId })}
        onContinue={resume}
        onManual={(gameId) => setScreen({ name: 'manual', gameId })}
      />
    );
  } else if (screen.name === 'manual') {
    content = (
      <article className={styles.panel}>
        <ScreenTitle>Cómo se juega: {game.content.name}</ScreenTitle>
        <ManualText content={game.content} />
        <Button onClick={toCatalog}>Volver al catálogo</Button>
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
        <ScreenTitle>No pudimos empezar la partida</ScreenTitle>
        <p>El juego tuvo un error. Puedes intentarlo de nuevo o elegir otro.</p>
        <div className={styles.row}>
          <Button onClick={() => setScreen({ name: 'setup', gameId: screen.gameId })}>
            Empezar otra partida
          </Button>
          <Button variant="secondary" onClick={toCatalog}>
            Volver al catálogo
          </Button>
        </div>
      </div>
    );
  }

  return (
    <main className={onHome ? undefined : styles.page}>
      <ErrorBoundary
        fallback={
          <div className={styles.panel} role="alert">
            <p>Algo salió mal. Recarga la página para volver a empezar.</p>
          </div>
        }
      >
        {content}
      </ErrorBoundary>
    </main>
  );
}
