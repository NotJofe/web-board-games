import type { RandomState } from './types';

/** Un valor al azar y la posición del generador que hay que guardar para el siguiente. */
export interface RandomResult<T> {
  value: T;
  rng: RandomState;
}

const RANGE = 2 ** 32;

/** Mezcla los bits de un entero de 32 bits. */
function mix(value: number): number {
  let x = value;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return (x ^ (x >>> 16)) >>> 0;
}

/**
 * Crea un generador. Con la misma semilla, cada `stream` da una secuencia distinta.
 * La semilla se reduce a 32 bits: dos semillas separadas por un múltiplo de 2^32 dan la
 * misma partida.
 */
export function createRandom(seed: number, stream = 0): RandomState {
  return mix(mix(seed) + stream);
}

/** Semilla nueva para una partida. Es la única función del motor que no se puede repetir. */
export function newSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
}

/** Número en [0, 1). Algoritmo mulberry32. */
export function nextNumber(rng: RandomState): RandomResult<number> {
  const next = (rng + 0x6d2b79f5) >>> 0;
  let x = Math.imul(next ^ (next >>> 15), next | 1);
  x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
  return { value: ((x ^ (x >>> 14)) >>> 0) / RANGE, rng: next };
}

/** Entero entre `min` y `max`, ambos incluidos. Un dado es `nextInt(rng, 1, 6)`. */
export function nextInt(rng: RandomState, min: number, max: number): RandomResult<number> {
  if (!Number.isInteger(min) || !Number.isInteger(max) || max < min || max - min >= RANGE) {
    throw new Error(`Rango no válido: ${min} a ${max}`);
  }
  const next = nextNumber(rng);
  return { value: min + Math.floor(next.value * (max - min + 1)), rng: next.rng };
}

/** Copia barajada de la lista (Fisher-Yates). No modifica la original. */
export function shuffle<T>(rng: RandomState, items: readonly T[]): RandomResult<T[]> {
  const value = [...items];
  let current = rng;
  for (let i = value.length - 1; i > 0; i--) {
    const pick = nextInt(current, 0, i);
    current = pick.rng;
    // Ambos índices están dentro de la lista.
    [value[i], value[pick.value]] = [value[pick.value] as T, value[i] as T];
  }
  return { value, rng: current };
}
