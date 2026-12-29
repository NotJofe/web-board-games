import type { ReactNode } from 'react';
import type { BaseView, GameEntry, PlayerId, Seat, Serializable } from '../engine';
import { laddersGame } from './escaleras';
import type { LaddersMove, LaddersState, LaddersView } from './escaleras';
import { laddersBot } from './escaleras/bot';
import { describeLaddersEvent, laddersContent } from './escaleras/content';
import { LaddersBoard } from './escaleras/ui/LaddersBoard';
import { ludoGame } from './ludo';
import type { LudoMove, LudoState, LudoView } from './ludo';
import { ludoEasyBot, ludoNormalBot } from './ludo/bot';
import { describeLudoEvent, ludoContent } from './ludo/content';
import { LudoBoard } from './ludo/ui/LudoBoard';

/** Textos comunes a todos los juegos. Los escribe cada `content.ts`. */
export interface GameContent {
  name: string;
  /** Una frase para el catálogo. */
  description: string;
  goal: string;
  manual: readonly { title: string; paragraphs: readonly string[] }[];
}

/** Lo único que recibe un tablero. Nunca la partida ni el estado completo. */
export interface BoardProps<View, Move> {
  view: View;
  /** Jugador cuya vista se muestra. */
  viewer: PlayerId;
  seats: readonly Seat[];
  /** Vacío cuando no puede jugar: los controles se desactivan. */
  legalMoves: readonly Move[];
  onMove(move: Move): void;
}

type LogEntry<View extends BaseView> = View['log'] extends readonly (infer Entry)[] ? Entry : never;

/**
 * Un juego completo para la web: reglas, bots, textos y tablero.
 * `Board` y `describeEvent` son métodos para que quepan juegos distintos sin `any`.
 */
export interface GameModule<
  State extends Serializable<State>,
  Move extends Serializable<Move>,
  View extends BaseView & Serializable<View>,
> {
  entry: GameEntry<State, Move, View>;
  content: GameContent;
  Board(props: BoardProps<View, Move>): ReactNode;
  /** Pausa antes de cada jugada de un bot, en ms. Si falta, la de la mesa. */
  botPauseMs?: number;
  /**
   * Oración completa en español, con punto final, para una entrada de `log` tal como la
   * ve `viewer`. La mesa une varias seguidas.
   */
  describeEvent(event: LogEntry<View>, seats: readonly Seat[], viewer: PlayerId): string;
}

export type AnyGameModule = GameModule<object, object, BaseView>;

const ladders: GameModule<LaddersState, LaddersMove, LaddersView> = {
  entry: { definition: laddersGame, bots: { normal: laddersBot } },
  content: laddersContent,
  Board: LaddersBoard,
  describeEvent: describeLaddersEvent,
};

const ludo: GameModule<LudoState, LudoMove, LudoView> = {
  entry: { definition: ludoGame, bots: { normal: ludoNormalBot, easy: ludoEasyBot } },
  content: ludoContent,
  Board: LudoBoard,
  // Cada turno son dos jugadas (lanzar y mover); en 800 ms cabe la animación más larga.
  botPauseMs: 800,
  describeEvent: describeLudoEvent,
};

/** Juegos disponibles, en el orden del catálogo. */
export const games: readonly AnyGameModule[] = [ladders, ludo];
