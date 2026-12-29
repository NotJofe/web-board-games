import {
  GOAL,
  HOME,
  LAST_COMMON_PROGRESS,
  capturesAt,
  destinationOf,
  type LudoMove,
  type LudoView,
} from '..';
import { isSafe } from './describe';
import type { LudoTexts } from './texts';

export interface Option {
  move: LudoMove;
  /** Ficha que se mueve, o `null` al pasar. */
  token: number | null;
  /** Progreso actual y de llegada de la ficha. */
  from: number | null;
  to: number | null;
  label: string;
}

export function optionsFor(
  view: LudoView,
  legalMoves: readonly LudoMove[],
  nameOf: (player: string) => string,
  texts: LudoTexts,
): Option[] {
  const { current, die } = view;
  return legalMoves.flatMap((move): Option[] => {
    if (move.type === 'roll' || current === null || die === null) return [];
    if (move.type === 'pass') {
      return [{ move, token: null, from: null, to: null, label: texts.pass }];
    }
    const from = view.tokens[current]![move.token]!;
    const to = destinationOf(from, die)!;
    const captures = capturesAt(view, current, to);
    let action = texts.moves(die);
    if (from === HOME) action = texts.leavesHome;
    else if (captures.length > 0) {
      const rivals = [...new Set(captures.map((capture) => capture.player))].map(nameOf);
      action = texts.captures(rivals, captures.length);
    } else if (to === GOAL) action = texts.reachesGoal;
    else if (from <= LAST_COMMON_PROGRESS && to > LAST_COMMON_PROGRESS) {
      action = texts.entersLane(die);
    }
    // Al entrar al pasillo ya se dice adónde va.
    const enters = from <= LAST_COMMON_PROGRESS && to > LAST_COMMON_PROGRESS;
    if (!enters && isSafe(view.colors[current]!, to)) action += texts.safe;
    return [{ move, token: move.token, from, to, label: texts.option(move.token + 1, action) }];
  });
}
