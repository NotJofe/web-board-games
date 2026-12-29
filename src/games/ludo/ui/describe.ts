import { GOAL, HOME, LAST_COMMON_PROGRESS, SAFE_SQUARES, commonSquare, type LudoColor } from '..';

/** Ahí nadie captura: casilla segura o pasillo. No vale para casa ni meta. */
export function isSafe(color: LudoColor, progress: number): boolean {
  if (progress === HOME || progress === GOAL) return false;
  const square = commonSquare(color, progress);
  return progress > LAST_COMMON_PROGRESS || (square !== null && SAFE_SQUARES.includes(square));
}

/** Dónde está cada ficha en juego o en el pasillo; las que van juntas, en una sola frase. */
export function describeTokens(color: LudoColor, progresses: readonly number[]): string {
  const onBoard = progresses.filter((progress) => progress !== HOME && progress !== GOAL);
  return [...new Set(onBoard)]
    .map((progress) => {
      const tokens = progresses.flatMap((p, token) => (p === progress ? [token + 1] : []));
      const who = `${tokens.length > 1 ? 'Fichas' : 'Ficha'} ${new Intl.ListFormat('es').format(tokens.map(String))}`;
      const left = GOAL - progress;
      const safe = isSafe(color, progress) ? ', en casilla segura' : '';
      return `${who}: a ${left} ${left === 1 ? 'paso' : 'pasos'} de la meta${safe}.`;
    })
    .join(' ');
}
