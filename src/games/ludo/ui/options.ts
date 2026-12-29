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
): Option[] {
  const { current, die } = view;
  return legalMoves.flatMap((move): Option[] => {
    if (move.type === 'roll' || current === null || die === null) return [];
    if (move.type === 'pass') {
      return [{ move, token: null, from: null, to: null, label: 'Pasar' }];
    }
    const from = view.tokens[current]![move.token]!;
    const to = destinationOf(from, die)!;
    const captures = capturesAt(view, current, to);
    let action = `avanza ${die}`;
    if (from === HOME) action = 'sale de casa';
    else if (captures.length > 0) {
      const rivals = [...new Set(captures.map((capture) => capture.player))].map(nameOf);
      action = `captura a ${new Intl.ListFormat('es').format(rivals)}`;
      if (captures.length > 1) action += ` (${captures.length} fichas)`;
    } else if (to === GOAL) action = 'llega a la meta';
    else if (from <= LAST_COMMON_PROGRESS && to > LAST_COMMON_PROGRESS) {
      action = `avanza ${die} y entra al pasillo`;
    }
    // Al entrar al pasillo ya se dice adónde va.
    const enters = from <= LAST_COMMON_PROGRESS && to > LAST_COMMON_PROGRESS;
    if (!enters && isSafe(view.colors[current]!, to)) action += ' (segura)';
    return [{ move, token: move.token, from, to, label: `Ficha ${move.token + 1}: ${action}` }];
  });
}
