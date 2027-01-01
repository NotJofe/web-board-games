import type { ReactNode } from 'react';
import type { BaseView, GameEntry, PlayerId, Seat, Serializable } from '../engine';
import type { Language, Localized } from '../i18n';
import { laddersGame } from './escaleras';
import type { LaddersMove, LaddersState, LaddersView } from './escaleras';
import { laddersBot } from './escaleras/bot';
import { describeLaddersEvent, laddersContent } from './escaleras/content';
import { LaddersBoard } from './escaleras/ui/LaddersBoard';
import { fuenteGame } from './fuente';
import type { CardKind, FuenteMove, FuenteState, FuenteView } from './fuente';
import { fuenteEasyBot, fuenteNormalBot } from './fuente/bot';
import { cardTexts, describeFuenteEvent, fuenteContent } from './fuente/content';
import { FuenteBoard } from './fuente/ui/FuenteBoard';
import { FuenteManualIcon } from './fuente/ui/ManualIcon';
import { ludoGame } from './ludo';
import type { LudoMove, LudoState, LudoView } from './ludo';
import { ludoEasyBot, ludoNormalBot } from './ludo/bot';
import { describeLudoEvent, ludoContent } from './ludo/content';
import { LudoBoard } from './ludo/ui/LudoBoard';
import { vitralGame } from './vitral';
import type { GlassColor, VitralMove, VitralState, VitralView } from './vitral';
import { vitralEasyBot, vitralNormalBot } from './vitral/bot';
import { describeVitralEvent, glassTexts, vitralContent } from './vitral/content';
import { VitralManualIcon } from './vitral/ui/ManualIcon';
import { VitralBoard } from './vitral/ui/VitralBoard';

/** Ficha del manual para una pieza o carta: se ve con su dibujo junto al nombre. */
export interface ManualEntry {
  name: string;
  /** Dibujos que acompañan al nombre: ids que entiende `ManualIcon` del juego. */
  icons: readonly string[];
  text: string;
  /** Ejemplos dibujados: estas piezas dan este resultado. */
  examples?: readonly { icons: readonly string[]; result: string }[];
}

export interface ManualSection {
  title: string;
  paragraphs: readonly string[];
  /** Van después de los párrafos. */
  entries?: readonly ManualEntry[];
}

/** Textos comunes a todos los juegos, en un idioma. Los escribe cada `content.ts`. */
export interface GameContent {
  name: string;
  /** Una frase para el catálogo. */
  description: string;
  goal: string;
  manual: readonly ManualSection[];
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
  content: Localized<GameContent>;
  Board(props: BoardProps<View, Move>): ReactNode;
  /** Dibujo decorativo para las fichas del manual. Hace falta si `manual` usa `entries`. */
  ManualIcon?(props: { id: string }): ReactNode;
  /** Nombre de ese dibujo, para quien usa lector de pantalla. */
  manualIconName?(id: string, language: Language): string;
  /** Pausa antes de cada jugada de un bot, en ms. Si falta, la de la mesa. */
  botPauseMs?: number;
  /**
   * Oración completa en `language`, con punto final, para una entrada de `log` tal como la
   * ve `viewer`. La mesa une varias seguidas.
   */
  describeEvent(
    event: LogEntry<View>,
    seats: readonly Seat[],
    viewer: PlayerId,
    language: Language,
  ): string;
  /**
   * Si la mesa cuenta esta entrada en su texto. Si falta, las cuenta todas. Sirve para las que
   * el tablero ya explica con su propio resumen.
   */
  isToldByTable?(event: LogEntry<View>): boolean;
}

export type AnyGameModule = GameModule<object, object, BaseView>;

const ladders: GameModule<LaddersState, LaddersMove, LaddersView> = {
  entry: { definition: laddersGame, bots: { normal: laddersBot } },
  content: laddersContent,
  Board: LaddersBoard,
  describeEvent: (event, seats, _viewer, language) =>
    describeLaddersEvent(event, seats, language),
};

const ludo: GameModule<LudoState, LudoMove, LudoView> = {
  entry: { definition: ludoGame, bots: { normal: ludoNormalBot, easy: ludoEasyBot } },
  content: ludoContent,
  Board: LudoBoard,
  // Cada turno son dos jugadas (lanzar y mover); en 800 ms cabe la animación más larga.
  botPauseMs: 800,
  describeEvent: (event, seats, _viewer, language) => describeLudoEvent(event, seats, language),
};

const fuente: GameModule<FuenteState, FuenteMove, FuenteView> = {
  entry: { definition: fuenteGame, bots: { normal: fuenteNormalBot, easy: fuenteEasyBot } },
  content: fuenteContent,
  Board: FuenteBoard,
  ManualIcon: FuenteManualIcon,
  manualIconName: (id, language) => cardTexts[language][id as CardKind].name,
  // Todos los bots eligen en cada vuelta: con 4 son 1,8 s de espera por elección.
  botPauseMs: 450,
  describeEvent: (event, seats, _viewer, language) => describeFuenteEvent(event, seats, language),
};

const vitral: GameModule<VitralState, VitralMove, VitralView> = {
  entry: { definition: vitralGame, bots: { normal: vitralNormalBot, easy: vitralEasyBot } },
  content: vitralContent,
  Board: VitralBoard,
  ManualIcon: VitralManualIcon,
  manualIconName: (id, language) => glassTexts[language][id as GlassColor | 'key'].name,
  describeEvent: (event, seats, _viewer, language) => describeVitralEvent(event, seats, language),
  // Los puntos de cada ronda y las bonificaciones salen en los resúmenes del tablero.
  isToldByTable: ({ type }) => type === 'took' || type === 'roundStarted' || type === 'gameEnded',
};

/** Juegos disponibles, en el orden del catálogo. */
export const games: readonly AnyGameModule[] = [ladders, ludo, fuente, vitral];
