/** Pausa antes de cada turno de bot, para poder seguirlo. */
export function botDelay(): number {
  const reduced =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  return reduced ? 500 : 1100;
}
