import { afterEach, describe, expect, it, vi } from 'vitest';
import { createRandom, newSeed, nextInt, nextNumber, shuffle } from '../index';
import type { RandomState } from '../index';
import { deepFreeze } from './helpers';

const SEEDS = [0, 1, -1, 42, -123456, 2 ** 31, 2 ** 32 - 1, 2 ** 40 + 7, Number.MAX_SAFE_INTEGER, -Number.MAX_SAFE_INTEGER];

function sequence(rng: RandomState, length: number): number[] {
  const values: number[] = [];
  let current = rng;
  for (let i = 0; i < length; i++) {
    const next = nextNumber(current);
    values.push(next.value);
    current = next.rng;
  }
  return values;
}

/** Estadístico chi cuadrado frente a un reparto uniforme. */
function chiSquare(counts: number[]): number {
  const expected = counts.reduce((a, b) => a + b, 0) / counts.length;
  return counts.reduce((sum, c) => sum + (c - expected) ** 2 / expected, 0);
}

afterEach(() => vi.restoreAllMocks());

describe('azar con semilla (CLAUDE.md regla 3)', () => {
  it.each(SEEDS)('semilla %d: misma secuencia, en [0,1) y posición guardable', (seed) => {
    expect(sequence(createRandom(seed), 200), `semilla ${seed}`).toEqual(sequence(createRandom(seed), 200));
    let rng = createRandom(seed);
    for (let i = 0; i < 2000; i++) {
      expect(Number.isSafeInteger(rng) && rng >= 0, `semilla ${seed}, paso ${i}, rng ${rng}`).toBe(true);
      const next = nextNumber(rng);
      expect(next.value >= 0 && next.value < 1, `semilla ${seed}, paso ${i}`).toBe(true);
      expect(nextNumber(JSON.parse(JSON.stringify(rng)) as number)).toEqual(next);
      rng = next.rng;
    }
  });

  it('semillas y corrientes distintas dan secuencias distintas', () => {
    for (const seed of [0, 1, -1, 2, 42, -42, 2 ** 31]) {
      expect(sequence(createRandom(seed), 10), `semilla ${seed}`).not.toEqual(sequence(createRandom(seed + 1000), 10));
      expect(sequence(createRandom(seed, 1), 10), `semilla ${seed}, stream 1`).not.toEqual(sequence(createRandom(seed), 10));
    }
  });

  it('no usa Math.random', () => {
    const spy = vi.spyOn(Math, 'random');
    const rng = createRandom(7);
    nextNumber(rng);
    nextInt(rng, 1, 6);
    shuffle(rng, [1, 2, 3]);
    newSeed();
    expect(spy).not.toHaveBeenCalled();
  });

  it('newSeed da enteros de 32 bits que createRandom acepta y que varían', () => {
    const seeds = Array.from({ length: 50 }, newSeed);
    for (const seed of seeds) expect(Number.isInteger(seed) && seed >= 0 && seed < 2 ** 32, `semilla ${seed}`).toBe(true);
    expect(new Set(seeds).size).toBeGreaterThan(45);
  });

  it('nextNumber reparte de forma uniforme (semilla 2024)', () => {
    const counts = new Array<number>(20).fill(0);
    for (const value of sequence(createRandom(2024), 100_000)) counts[Math.floor(value * 20)]! += 1;
    expect(chiSquare(counts), `semilla 2024: ${counts.join()}`).toBeLessThan(43.8);
  });
});

describe('nextInt', () => {
  it.each([
    [1, 6],
    [0, 1],
    [-3, 3],
    [-10, -8],
  ])('rango %d a %d: enteros dentro, con ambos extremos (semilla 5)', (min, max) => {
    const seen = new Set<number>();
    let rng = createRandom(5);
    for (let i = 0; i < 2000; i++) {
      const next = nextInt(rng, min, max);
      expect(Number.isInteger(next.value) && next.value >= min && next.value <= max, `semilla 5, paso ${i}: ${next.value}`).toBe(true);
      seen.add(next.value);
      rng = next.rng;
    }
    expect(seen.size, 'semilla 5').toBe(max - min + 1);
  });

  it('rango de un solo valor y rango máximo de 32 bits', () => {
    const rng = createRandom(9);
    expect(nextInt(rng, 4, 4).value).toBe(4);
    expect(nextInt(rng, 4, 4).rng).not.toBe(rng);
    const big = nextInt(rng, 0, 2 ** 32 - 1).value;
    expect(Number.isInteger(big) && big >= 0 && big < 2 ** 32).toBe(true);
  });

  it.each([
    [2, 1],
    [0.5, 2],
    [1, 2.5],
    [Number.NaN, 3],
    [0, Number.POSITIVE_INFINITY],
    [0, 2 ** 32],
  ])('rechaza el rango %d a %d', (min, max) => {
    expect(() => nextInt(createRandom(1), min, max)).toThrow();
  });

  it('un dado reparte de forma uniforme (semilla 99)', () => {
    const counts = new Array<number>(6).fill(0);
    let rng = createRandom(99);
    for (let i = 0; i < 60_000; i++) {
      const next = nextInt(rng, 1, 6);
      counts[next.value - 1]! += 1;
      rng = next.rng;
    }
    expect(chiSquare(counts), `semilla 99: ${counts.join()}`).toBeLessThan(20.5);
  });
});

describe('shuffle', () => {
  it.each(SEEDS)('semilla %d: no modifica la entrada, conserva elementos y se repite', (seed) => {
    const input = deepFreeze(['a', 'b', 'b', 'c', 'd', 'e', 'f', 'g']);
    const result = shuffle(createRandom(seed), input);
    expect(result.value).not.toBe(input);
    expect([...result.value].sort(), `semilla ${seed}`).toEqual([...input].sort());
    expect(shuffle(createRandom(seed), input), `semilla ${seed}`).toEqual(result);
    expect(input).toEqual(['a', 'b', 'b', 'c', 'd', 'e', 'f', 'g']);
  });

  it('lista vacía y de un elemento', () => {
    expect(shuffle(createRandom(1), []).value).toEqual([]);
    expect(shuffle(createRandom(1), ['x']).value).toEqual(['x']);
  });

  it('cada elemento cae en cada posición por igual (semilla 31337)', () => {
    const counts = Array.from({ length: 5 }, () => new Array<number>(5).fill(0));
    let rng = createRandom(31337);
    for (let i = 0; i < 20_000; i++) {
      const next = shuffle(rng, [0, 1, 2, 3, 4]);
      next.value.forEach((item, position) => (counts[item]![position]! += 1));
      rng = next.rng;
    }
    for (const row of counts) expect(chiSquare(row), `semilla 31337: ${row.join()}`).toBeLessThan(18.5);
  });
});
