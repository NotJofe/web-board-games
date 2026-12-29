import { prefersReducedMotion } from '../components/reducedMotion';

/**
 * Pausa antes de cada jugada de bot (y del resultado), para poder seguirla. Cada juego puede
 * acortar la de sus bots con `botPauseMs`.
 */
export function botDelay(pauseMs = 1100): number {
  return prefersReducedMotion() ? Math.min(500, pauseMs) : pauseMs;
}
