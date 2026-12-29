// La batería común, con las semillas de un número de jugadores repartidas entre varios archivos
// para que Vitest los ejecute en paralelo. Mismas semillas (0 a 199) y mismas comprobaciones que
// `testGameContract`: `playContractGame` decide por la semilla qué partidas llevan las caras.
import { describe, expect, it } from 'vitest';
import { DEFAULTS, playContractGame } from '../../../engine/__tests__/contract';
import { entry } from './entry';

/** Se suma `seed / 4` para que cada parte mezcle los cuatro tipos de control (`seed % 4`). */
export const shardOf = (seed: number, shards: number) => (seed + Math.floor(seed / 4)) % shards;

export function testContractShard(count: number, part: number, shards: number): void {
  const seeds = Array.from({ length: DEFAULTS.games }, (_, seed) => seed).filter(
    (seed) => shardOf(seed, shards) === part,
  );
  describe(`contrato común: ludo, ${count} jugadores, parte ${part + 1} de ${shards}`, () => {
    it(
      `${seeds.length} partidas cumplen el contrato`,
      () => {
        expect(seeds.length).toBe(DEFAULTS.games / shards);
        expect(() => {
          for (const seed of seeds) playContractGame(entry, count, seed, { maxMoves: 3000 });
        }).not.toThrow();
      },
      // Con el equipo cargado tardan hasta siete veces más que solas.
      300_000,
    );
  });
}
