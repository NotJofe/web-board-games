import { prefersReducedMotion } from '../components/reducedMotion';

/** Pausa antes de cada turno de bot (y del resultado), para poder seguirlo. */
export function botDelay(): number {
  return prefersReducedMotion() ? 500 : 1100;
}
