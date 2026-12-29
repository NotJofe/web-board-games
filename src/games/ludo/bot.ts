// Rivales de Ludo. Deciden solo con la vista y las jugadas ofrecidas.
// Las citas (R#) son de docs/juegos/ludo.md.
import type { Bot, PlayerId } from '../../engine';
import {
  GOAL,
  HOME,
  LAST_COMMON_PROGRESS,
  SAFE_SQUARES,
  TRACK_LENGTH,
  commonSquare,
} from './geometry';
import { SIX, TOKENS_TO_WIN, capturesAt, destinationOf } from './rules';
import type { LudoColor, LudoMove, LudoView } from './types';

const WEIGHTS = {
  win: 10_000,
  goal: 60,
  capture: 40,
  /** Extra por cada casilla que había avanzado la ficha comida. */
  capturedProgress: 1,
  exit: 30,
  /** Entrar al pasillo, de donde ya nadie la saca. */
  lane: 12,
  safeSquare: 6,
  progress: 1,
  /** Lo que cuesta volver a casa, además del avance perdido (hay que sacar un 6). */
  homeCost: 20,
  /** La ficha más atrasada sobra: solo hacen falta tres en la meta (R25). */
  spareToken: 0.3,
};

/** Lo que el bot fácil a veces no mira, y cuánto duda entre jugadas parecidas. */
interface Attention {
  captures: boolean;
  danger: boolean;
  noise: number;
}

const FULL_ATTENTION: Attention = { captures: true, danger: true, noise: 0 };
const EASY_SEES_CAPTURE = 0.9;
const EASY_SEES_DANGER = 0.9;
const EASY_NOISE = 14;

type Tokens = LudoView['tokens'];

/** Probabilidad aproximada de que un rival caiga en la ficha con su próximo tiro. */
function threat(view: LudoView, tokens: Tokens, player: PlayerId, progress: number): number {
  const square = commonSquare(view.colors[player] as LudoColor, progress);
  if (square === null || SAFE_SQUARES.includes(square)) return 0;
  const dice = new Set<number>();
  for (const rival of view.players) {
    if (rival === player) continue;
    const start = commonSquare(view.colors[rival] as LudoColor, 0) as number;
    const target = (square - start + TRACK_LENGTH) % TRACK_LENGTH;
    if (target > LAST_COMMON_PROGRESS) continue;
    for (const from of tokens[rival] as number[]) {
      const distance = target - from;
      if (from !== HOME && distance >= 1 && distance <= SIX) dice.add(distance);
    }
  }
  return dice.size / SIX;
}

/** Pérdida esperada del jugador si los rivales tiran ahora. */
function risk(view: LudoView, tokens: Tokens, player: PlayerId): number {
  const own = tokens[player] as number[];
  const spare = own.indexOf(Math.min(...own));
  return own.reduce((total, progress, token) => {
    const weight = token === spare ? WEIGHTS.spareToken : 1;
    return total + weight * threat(view, tokens, player, progress) * (progress + WEIGHTS.homeCost);
  }, 0);
}

function score(view: LudoView, player: PlayerId, token: number, attention: Attention): number {
  const own = view.tokens[player] as number[];
  const from = own[token] as number;
  const to = destinationOf(from, view.die as number) as number;
  const finished = own.filter((progress) => progress === GOAL).length;
  if (to === GOAL && finished + 1 >= TOKENS_TO_WIN) return WEIGHTS.win;

  const captures = capturesAt(view, player, to);
  const after: Tokens = { ...view.tokens };
  after[player] = own.map((progress, i) => (i === token ? to : progress));
  for (const capture of captures) {
    after[capture.player] = (after[capture.player] as number[]).map((progress, i) =>
      i === capture.token ? HOME : progress,
    );
  }

  let total = from === HOME ? WEIGHTS.exit : (to - from) * WEIGHTS.progress;
  if (to === GOAL) total += WEIGHTS.goal;
  else if (from <= LAST_COMMON_PROGRESS && to > LAST_COMMON_PROGRESS) total += WEIGHTS.lane;
  const square = commonSquare(view.colors[player] as LudoColor, to);
  if (square !== null && SAFE_SQUARES.includes(square)) total += WEIGHTS.safeSquare;
  if (attention.captures) {
    for (const capture of captures) {
      total += WEIGHTS.capture + capture.from * WEIGHTS.capturedProgress;
    }
  }
  if (attention.danger) total += risk(view, view.tokens, player) - risk(view, after, player);
  return total;
}

function choose(
  view: LudoView,
  legalMoves: LudoMove[],
  random: () => number,
  attention: Attention,
): LudoMove {
  let best: LudoMove[] = [];
  let bestScore = -Infinity;
  // Lanzar y pasar siempre llegan solos: no hay nada que comparar.
  if (legalMoves.length > 1) {
    const player = view.current as PlayerId;
    for (const move of legalMoves) {
      if (move.type !== 'move') continue;
      const value =
        score(view, player, move.token, attention) +
        (attention.noise > 0 ? random() * attention.noise : 0);
      if (value > bestScore) {
        best = [move];
        bestScore = value;
      } else if (value === bestScore) best.push(move);
    }
  }
  const options = best.length > 0 ? best : legalMoves;
  const move = options[options.length > 1 ? Math.floor(random() * options.length) : 0];
  if (!move) throw new Error('El bot de Ludo no recibió ninguna jugada válida');
  return move;
}

export const ludoNormalBot: Bot<LudoView, LudoMove> = {
  chooseMove: (view, legalMoves, random) => choose(view, legalMoves, random, FULL_ATTENTION),
};

export const ludoEasyBot: Bot<LudoView, LudoMove> = {
  chooseMove(view, legalMoves, random) {
    if (legalMoves.length < 2) return choose(view, legalMoves, random, FULL_ATTENTION);
    return choose(view, legalMoves, random, {
      captures: random() < EASY_SEES_CAPTURE,
      danger: random() < EASY_SEES_DANGER,
      noise: EASY_NOISE,
    });
  },
};
