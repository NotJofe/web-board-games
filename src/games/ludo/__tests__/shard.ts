// La batería común, con las semillas de un número de jugadores repartidas entre varios archivos
// para que Vitest los ejecute en paralelo. Mismas semillas (0 a 199) y mismas comprobaciones que
// `testGameContract`: `playContractGame` decide por la semilla qué partidas llevan las caras.
import { describe, expect, it } from 'vitest';
import { DEFAULTS, playContractGame, shardOf } from '../../../engine/__tests__/contract';
import { entry } from './entry';

export function testContractShard(count: number, part: number, shards: number): void {
  const seeds = Array.from({ length: DEFAULTS.games }, (_, seed) => seed).filter(
    (seed) => shardOf(seed, shards) === part,
  );
  describe(`contrato común: ludo, ${count} jugadores, parte ${part + 1} de ${shards}`, () => {
    // En pruebas de unas 10 partidas, repartidas salteadas para que las caras no caigan juntas.
    const total = Math.ceil(seeds.length / 10);
    const blocks = Array.from({ length: total }, (_, block) =>
      seeds.filter((_seed, i) => i % total === block),
    );
    it('reparte las semillas que le tocan', () => {
      expect(seeds.length).toBe(DEFAULTS.games / shards);
      expect(blocks.flat().sort((a, b) => a - b)).toEqual(seeds);
    });
    it.each(blocks.map((block) => [block.length, block[0]!, block] as const))(
      '%i partidas desde la semilla %i cumplen el contrato',
      (_length, _first, block) => {
        expect(() => {
          for (const seed of block) playContractGame(entry, count, seed, { maxMoves: 3000 });
        }).not.toThrow();
      },
      // Con el equipo cargado tardan hasta siete veces más que solas.
      300_000,
    );
  });
}
