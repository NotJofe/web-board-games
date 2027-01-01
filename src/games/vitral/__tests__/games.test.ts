// Partidas simuladas contra el modelo de referencia de helpers.ts (escrito desde la
// especificación): en cada paso, jugadas legales (R19), estado y registro completos y 20
// vidrios por color. 200 semillas por número de jugadores.
import { describe, expect, it } from 'vitest';
import { vitralGame } from '..';
import type { VitralMove, VitralState } from '../types';
import { allGlass, expectedMoves, NAMES, ORDER, reference, seeded } from './helpers';

/** 0: al azar; 1: siempre a una fila si puede; 2: casi siempre al cajón. */
function choose(legal: VitralMove[], policy: number, random: () => number): VitralMove {
  const rows = legal.filter((m) => m.row !== null);
  const nulls = legal.filter((m) => m.row === null);
  const pool = policy === 1 && rows.length ? rows : policy === 2 && random() < 0.9 ? nulls : legal;
  return pool[Math.floor(random() * pool.length)]!;
}

const reasons = new Set<string>();
const TWENTY = ORDER.map(() => 20).join();

function playOne(players: number, seed: number) {
  const random = seeded(seed);
  let state: VitralState = vitralGame.setup(NAMES.slice(0, players), seed);
  let step = 0;
  const where = () => `semilla ${seed}, ${players} jugadores, jugada ${step}`;
  const same = (got: unknown, want: unknown, what: string) => {
    // `toEqual` en cada paso es caro: solo se usa para explicar el fallo.
    if (JSON.stringify(got) !== JSON.stringify(want)) expect(got, `${what}; ${where()}`).toEqual(want);
  };
  while (!vitralGame.result(state)) {
    if (step > 400) throw new Error(`no termina: ${where()}`);
    const player = state.current!;
    same(vitralGame.activePlayers(state), [player], 'activePlayers');
    const legal = vitralGame.legalMoves(state, player);
    same(legal, expectedMoves(state, player), 'legalMoves (R19)');
    const move = choose(legal, seed % 3, random);
    const next = vitralGame.applyMove(state, player, move);
    const want = reference(state, player, move);
    const { log, ...rest } = next;
    const { log: wantLog, ...wantRest } = want;
    // Al terminar, la especificación no fija quién abrió ni la llave.
    if (want.current === null) {
      wantRest.starter = rest.starter;
      wantRest.keyHolder = rest.keyHolder;
    }
    expect(rest, `estado; ${where()}; ${JSON.stringify(move)}`).toEqual(wantRest);
    same(log.length, wantLog.length, 'largo del registro');
    expect(log.slice(state.log.length), `registro; ${where()}`).toEqual(wantLog.slice(state.log.length));
    if (ORDER.map((c) => allGlass(next)[c]).join() !== TWENTY) {
      same(allGlass(next), TWENTY, '20 por color');
    }
    state = next;
    step++;
  }
  const end = state.log.at(-1)!;
  if (end.type === 'gameEnded') reasons.add(end.reason);
}

describe.each([2, 3, 4])('%i jugadores', (players) => {
  it.each(Array.from({ length: 10 }, (_, i) => i * 20))(
    'semillas desde %i: 20 partidas iguales al modelo',
    (first) => {
      for (let seed = first; seed < first + 20; seed++) playOne(players, seed);
    },
    60_000,
  );
});

it('las partidas simuladas recorren los finales por fila y por ronda 10', () => {
  expect([...reasons].sort()).toEqual(expect.arrayContaining(['roundLimit', 'row']));
});
