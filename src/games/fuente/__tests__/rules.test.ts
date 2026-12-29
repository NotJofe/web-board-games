// Escritas desde docs/juegos/fuente.md. Cada nombre cita su regla.
import { describe, expect, it } from 'vitest';
import { fuenteGame } from '..';
import type { Card, FuenteMove, FuenteState } from '../types';
import {
  codesOf,
  event,
  finishRound,
  HAND_SIZE,
  kinds,
  makeState,
  NAMES,
  pick,
  pickAll,
} from './helpers';

const allCards = (s: FuenteState): Card[] => [...Object.values(s.hands).flat(), ...s.deck];
const count = (cards: readonly Card[]) =>
  cards.reduce<Record<string, number>>((acc, c) => ((acc[c.kind] = (acc[c.kind] ?? 0) + 1), acc), {});

describe('preparación', () => {
  it('R1: de 2 a 5 jugadores, en el orden en que se anotaron', () => {
    expect([fuenteGame.minPlayers, fuenteGame.maxPlayers]).toEqual([2, 5]);
    expect(fuenteGame.setup(['z', 'a', 'm'], 1).players).toEqual(['z', 'a', 'm']);
    expect(fuenteGame.activePlayers(fuenteGame.setup(['z', 'a', 'm'], 1))).toEqual(['z', 'a', 'm']);
    expect(() => fuenteGame.setup(['a'], 1)).toThrow();
    expect(() => fuenteGame.setup(['a', 'b', 'c', 'd', 'e', 'f'], 1)).toThrow();
  });

  it('R2: se baraja con la semilla', () => {
    const order = (seed: number) =>
      allCards(fuenteGame.setup(['a', 'b'], seed))
        .map((c) => c.kind)
        .join();
    for (let seed = 0; seed < 50; seed++) {
      expect(order(seed), `semilla ${seed}`).toBe(order(seed));
      expect(order(seed), `semillas ${seed} y ${seed + 1}`).not.toBe(order(seed + 1));
    }
  });

  it.each([
    [2, 8, 96],
    [3, 8, 88],
    [4, 7, 84],
    [5, 7, 77],
  ])('R3: con %i jugadores, fuentes de %i cartas y %i en el mazo', (players, size, deck) => {
    for (let seed = 0; seed < 20; seed++) {
      const s = fuenteGame.setup(NAMES.slice(0, players), seed);
      for (const p of s.players) expect(s.hands[p], `semilla ${seed}`).toHaveLength(size);
      expect(s.deck, `semilla ${seed}`).toHaveLength(deck);
    }
  });

  it('R4: puntos y mochis en 0, mesas vacías, ronda 1, registro vacío', () => {
    const s = fuenteGame.setup(['a', 'b', 'c'], 3);
    for (const p of s.players) {
      expect([s.scores[p], s.mochis[p], s.tables[p], s.choices[p]]).toEqual([0, 0, [], null]);
    }
    expect(s.round).toBe(1);
    expect(s.log).toEqual([]);
    expect(fuenteGame.result(s)).toBeNull();
  });

  it('R5: baraja exacta de 112 cartas', () => {
    for (let seed = 0; seed < 20; seed++) {
      const cards = allCards(fuenteGame.setup(['a', 'b'], seed));
      expect(cards).toHaveLength(112);
      expect(count(cards), `semilla ${seed}`).toEqual({
        nigiri: 24,
        soySauce: 10,
        maki2: 12,
        maki3: 8,
        shrimpTempura: 10,
        vegetableTempura: 10,
        ginger: 10,
        pufferfish: 12,
        mochi: 16,
      });
    }
  });

  it('R6: identificadores únicos que no delatan la carta', () => {
    const byId = new Map<number, Set<string>>();
    for (let seed = 0; seed < 200; seed++) {
      const cards = allCards(fuenteGame.setup(['a', 'b'], seed));
      expect(new Set(cards.map((c) => c.id)).size, `semilla ${seed}`).toBe(112);
      for (const c of cards) byId.set(c.id, (byId.get(c.id) ?? new Set()).add(c.kind));
    }
    // Con la asignación tras barajar, los mismos 112 ids salen siempre y cada uno es de todo.
    expect(byId.size).toBe(112);
    for (const [id, seen] of byId) expect(seen.size, `id ${id}`).toBeGreaterThanOrEqual(7);
  });
});

describe('turno', () => {
  it('R7: una jugada por carta, en el orden de la fuente, también con cartas iguales', () => {
    const s = makeState({ hands: ['N N TL', 'S J G'] });
    expect(fuenteGame.legalMoves(s, 'ana')).toEqual(
      s.hands.ana?.map((c) => ({ type: 'pick', card: c.id })),
    );
    expect(fuenteGame.legalMoves(s, 'ana')).toHaveLength(3);
  });

  it('R7: quien ya eligió no tiene jugadas ni está activo, y no puede cambiar', () => {
    const s = pick(makeState({ hands: ['N TL S', 'S J G', 'M2 M3 G'] }), 'beto', 'J');
    expect(fuenteGame.legalMoves(s, 'beto')).toEqual([]);
    expect(fuenteGame.activePlayers(s)).toEqual(['ana', 'carla']);
    expect(() => pick(s, 'beto', 'S')).toThrow();
    // Elegir no mueve ninguna carta ni escribe en el registro (R8, R33).
    expect(s.log).toEqual([]);
    expect(codesOf(s.hands.beto ?? [])).toEqual(kinds('S J G').sort());
    expect(s.tables.beto).toEqual([]);
  });

  it('R8: al elegir la última persona, todas las cartas pasan a la vez a las mesas', () => {
    let s = makeState({ hands: ['N TL S', 'J G S', 'M2 M3 G'] });
    s = pick(pick(s, 'carla', 'M3'), 'ana', 'N');
    expect(Object.values(s.tables).flat()).toEqual([]);
    s = pick(s, 'beto', 'G');
    expect(s.tables.ana?.map((c) => c.kind)).toEqual(['nigiri']);
    expect(s.tables.beto?.map((c) => c.kind)).toEqual(['pufferfish']);
    expect(s.tables.carla?.map((c) => c.kind)).toEqual(['maki3']);
    expect(Object.values(s.choices)).toEqual([null, null, null]);
  });

  // Fuentes que quedan tras elegir la primera carta: [N S], [J G], [Mo TV], [M2 M3], [TL N].
  const hands = ['N N S', 'S J G', 'J Mo TV', 'G M2 M3', 'Mo TL N'];
  const rest = ['N S', 'J G', 'Mo TV', 'M2 M3', 'TL N'];
  for (const players of [2, 3, 4, 5]) {
    for (const round of [1, 2, 3]) {
      it(`R9/R10: ${players} jugadores, ronda ${round}, el resto pasa entero en su sentido`, () => {
        const s = pickAll(makeState({ hands: hands.slice(0, players), round }));
        const step = round === 2 ? -1 : 1;
        s.players.forEach((player, i) => {
          const receiver = s.players[(i + step + players) % players] as string;
          expect(codesOf(s.hands[receiver] ?? []), `de ${player} a ${receiver}`).toEqual(
            kinds(rest[i] as string).sort(),
          );
        });
      });
    }
  }

  it('R11/R12: la última carta va sola a la mesa de quien la recibe, en el mismo applyMove', () => {
    const start = makeState({ hands: ['N TL', 'S J', 'G Mo'], round: 3 });
    const s = pickAll(start, ['N', 'S', 'G']);
    const last = event(s.log, 'lastCards');
    // Ronda 3: ana -> beto -> carla -> ana.
    expect(last.cards.beto?.kind).toBe('shrimpTempura');
    expect(last.cards.carla?.kind).toBe('ginger');
    expect(last.cards.ana?.kind).toBe('mochi');
    const scored = event(s.log, 'roundScored');
    expect(codesOf(scored.results.ana?.table ?? [])).toEqual(kinds('N Mo').sort());
    expect(Object.values(s.hands).flat()).toEqual([]);
    expect(fuenteGame.activePlayers(s)).toEqual([]);
  });

  it('R12: con 3 cartas en la fuente, tras elegir quedan 2 y no hay última carta ni puntuación', () => {
    const s = pickAll(makeState({ hands: ['N TL S', 'S J G'] }));
    expect(s.log.map((e) => e.type)).toEqual(['revealed']);
    expect(s.round).toBe(1);
  });

  it.each([1, 2])('R12/R21: al acabar la ronda %i se vacían las mesas y se reparte del mazo', (round) => {
    const { state } = finishRound(['N Mo', 'G Mo'], { round });
    expect(state.round).toBe(round + 1);
    expect(state.log.map((e) => e.type)).toEqual(['revealed', 'lastCards', 'roundScored', 'dealt']);
    expect(state.tables).toEqual({ ana: [], beto: [] });
    expect(state.hands.ana).toHaveLength(8);
    expect(state.hands.beto).toHaveLength(8);
    expect(state.deck).toHaveLength(60 - 16);
    expect(event(state.log, 'dealt')).toEqual({ type: 'dealt', round: round + 1, handSize: 8 });
    expect(state.mochis).toEqual({ ana: 1, beto: 1 });
  });
});

describe('puntuación de los platos', () => {
  const one = (table: string) => finishRound([table, 'TL TL']).results[0]!;

  it.each([
    ['N TL', 2],
    ['N N', 4],
    ['N N N', 6],
  ])('R13: nigiri, mesa %s vale %i', (table, points) => {
    expect(one(table).points.nigiri).toBe(points);
    expect(one(table).roundPoints).toBe(points);
  });

  it.each([
    ['S TL', 0, 0],
    ['S S', 0, 0],
    ['S N N N', 6, 6],
    ['S S N N', 4, 8],
    ['N S', 2, 2],
  ])('R14: salsa, mesa %s: nigiri %i y salsa %i', (table, nigiri, sauce) => {
    const r = one(table);
    expect([r.points.nigiri, r.points.soySauce, r.roundPoints]).toEqual([nigiri, sauce, nigiri + sauce]);
  });

  it.each([
    ['TL TL', 0],
    ['TV TV', 0],
    ['TL TV', 8],
    ['TL TL TL TV', 8],
    ['TV TL TV', 8],
    ['TL TV TL TV', 16],
  ])('R15: tempura, mesa %s vale %i', (table, points) => {
    expect(one(table).points.tempura).toBe(points);
    expect(one(table).roundPoints).toBe(points);
  });

  it('R16: se suman piezas y no cartas', () => {
    const { results } = finishRound(['M3 M2', 'M2 M2', 'M3 M3']);
    expect(results.map((r) => r.makiPieces)).toEqual([5, 4, 6]);
    expect(results.map((r) => r.points.maki)).toEqual([4, 0, 8]);
  });

  // Piezas -> cartas (siempre 2 o más). 0 = sin maki.
  const MAKI: Record<number, string> = {
    0: 'TL TL',
    2: 'M2 TL',
    3: 'M3 TL',
    5: 'M3 M2',
    7: 'M3 M2 M2',
  };
  it.each<[number[], number[]]>([
    [[7, 5, 2, 0], [8, 4, 0, 0]],
    [[7, 5, 5, 0], [8, 2, 2, 0]],
    [[5, 5, 5, 3], [4, 4, 4, 0]],
    [[3, 0, 0, 0], [8, 0, 0, 0]],
    [[0, 0, 0, 0], [0, 0, 0, 0]],
    [[5, 5, 5, 5], [4, 4, 4, 4]],
    [[2, 3, 5, 7], [0, 0, 4, 8]],
    [[7, 5, 5, 5, 3], [8, 2, 2, 2, 0]],
    [[5, 5, 5, 5, 5], [4, 4, 4, 4, 4]],
    [[5, 5, 3], [4, 4, 0]],
    [[5, 3, 3], [8, 2, 2]],
    [[5, 3, 0], [8, 4, 0]],
    [[0, 0, 2], [0, 0, 8]],
    [[5, 3], [8, 0]],
    [[3, 3], [4, 4]],
    [[2, 0], [8, 0]],
    [[0, 0], [0, 0]],
  ])('R17/R10: piezas %j dan %j', (pieces, prizes) => {
    for (const round of [1, 2, 3]) {
      const { results } = finishRound(
        pieces.map((n) => MAKI[n] as string),
        { round },
      );
      expect(results.map((r) => r.makiPieces), `ronda ${round}`).toEqual(pieces);
      expect(results.map((r) => r.points.maki), `ronda ${round}`).toEqual(prizes);
    }
  });

  it.each([
    ['J J', 0],
    ['J N', 1],
    ['J TL TV', 1],
    ['J M2 M3', 1],
    ['J S', 1],
    ['J TL', 1],
    ['J Mo', 1],
    ['J G', 1],
    ['J J N M2 Mo', 3],
    ['J N S M2 TL G Mo', 6],
    ['J J J N S M2 M3 TL TV G G Mo Mo', 6],
  ])('R18/R20: jengibre, mesa %s vale %i', (table, points) => {
    expect(one(table).points.ginger).toBe(points);
  });

  it('R18: un maki sin premio también cuenta', () => {
    const { results } = finishRound(['J M2', 'M3 M3']);
    expect(results[0]!.points).toMatchObject({ ginger: 1, maki: 0 });
  });

  it.each([
    ['G TL', 5],
    ['G G', -2],
    ['G G G', -3],
    ['G G G G', -4],
    ['TL TL', 0],
  ])('R19: pez globo, mesa %s vale %i', (table, points) => {
    expect(one(table).points.pufferfish).toBe(points);
    expect(one(table).roundPoints).toBe(points);
  });

  it('R19: la ronda y el total pueden ser negativos', () => {
    const { state, results } = finishRound(['G G G', 'TL TL']);
    expect(results[0]).toMatchObject({ roundPoints: -3, total: -3 });
    expect(state.scores.ana).toBe(-3);
    const end = finishRound(['G G', 'G G'], { round: 3 }).state;
    expect(fuenteGame.result(end)?.scores).toEqual({ ana: -2, beto: -2 });
  });

  it('R20: el mochi no puntúa en la ronda', () => {
    const { results } = finishRound(['Mo Mo Mo', 'TL TL']);
    expect(results[0]).toMatchObject({ roundPoints: 0, total: 0 });
  });

  it('R21/R28: cada tipo se cuenta por separado y se suma al total anterior', () => {
    const { state, results } = finishRound(['N S TL TV M3 J G Mo', 'TL TL'], {
      scores: [10, 3],
      mochis: [2, 1],
    });
    expect(results[0]!.points).toEqual({
      nigiri: 2,
      soySauce: 2,
      tempura: 8,
      maki: 8,
      ginger: 6,
      pufferfish: 5,
    });
    expect(results[0]).toMatchObject({ roundPoints: 31, total: 41 });
    expect(state.scores).toEqual({ ana: 41, beto: 3 });
    expect(state.mochis).toEqual({ ana: 3, beto: 1 });
  });
});

describe('final', () => {
  const end = (tables: string[], mochis: number[], scores: number[]) => {
    const { state } = finishRound(tables, { round: 3, mochis, scores });
    return { state, final: event(state.log, 'gameScored').results, result: fuenteGame.result(state)! };
  };

  it('R23: cada mochi 1 punto y 6 para quien más tenga, contando la ronda 3', () => {
    const { final, result } = end(['Mo Mo', 'Mo TL', 'TL TL'], [2, 1, 0], [10, 10, 10]);
    expect(final).toEqual({
      ana: { mochis: 4, mochiPoints: 10, total: 20 },
      beto: { mochis: 2, mochiPoints: 2, total: 12 },
      carla: { mochis: 0, mochiPoints: 0, total: 10 },
    });
    expect(result).toEqual({ winners: ['ana'], scores: { ana: 20, beto: 12, carla: 10 } });
  });

  it('R23: con empate en el máximo, 3 para cada uno', () => {
    const { final } = end(['TL TL', 'TL TL', 'TL TL', 'TL TL'], [3, 3, 3, 1], [0, 0, 0, 0]);
    expect(Object.values(final).map((r) => r.mochiPoints)).toEqual([6, 6, 6, 1]);
  });

  it('R23: si nadie tiene mochis, no hay premio', () => {
    const { final } = end(['TL TL', 'TL TL'], [0, 0], [5, 4]);
    expect(Object.values(final).map((r) => r.mochiPoints)).toEqual([0, 0]);
  });

  it('R24: gana el mayor total aunque tenga menos mochis', () => {
    const { result } = end(['TL TL', 'TL TL'], [0, 2], [30, 10]);
    expect(result.winners).toEqual(['ana']);
  });

  it('R24: con empate de total, gana quien tenga más mochis', () => {
    // ana 20 + 1 = 21; beto 13 + 2 + 6 = 21.
    const { result } = end(['TL TL', 'TL TL'], [1, 2], [20, 13]);
    expect(result.scores).toEqual({ ana: 21, beto: 21 });
    expect(result.winners).toEqual(['beto']);
  });

  it('R24: si persiste el empate, comparten la victoria solo los empatados', () => {
    const { result } = end(['TL TL', 'TL TL', 'TL TL'], [2, 2, 0], [10, 10, 3]);
    expect([...result.winners].sort()).toEqual(['ana', 'beto']);
  });

  it('R25/R29: result es null hasta la ronda 3; después no hay jugadas', () => {
    for (const round of [1, 2]) {
      expect(fuenteGame.result(finishRound(['N N', 'N N'], { round }).state)).toBeNull();
    }
    const { state } = end(['TL TL', 'TL TL'], [0, 0], [1, 2]);
    expect(state.round).toBe(3);
    expect(fuenteGame.activePlayers(state)).toEqual([]);
    for (const p of state.players) expect(fuenteGame.legalMoves(state, p)).toEqual([]);
    expect(() => fuenteGame.applyMove(state, 'ana', { type: 'pick', card: 0 })).toThrow();
    expect(state.log.map((e) => e.type)).toEqual(['revealed', 'lastCards', 'roundScored', 'gameScored']);
  });
});

describe('casos límite', () => {
  it('R29: rechaza jugadas que no están en legalMoves', () => {
    const s = fuenteGame.setup(['ana', 'beto'], 5);
    const own = s.hands.ana![0]!.id;
    const bad: unknown[] = [
      { type: 'pick', card: s.hands.beto![0]!.id },
      { type: 'pick', card: s.deck[0]!.id },
      { type: 'pick', card: 9999 },
      { type: 'pick', card: String(own) },
      { type: 'pick', card: own, extra: 1 },
      { type: 'pass' },
      { type: 'pick' },
      {},
    ];
    for (const move of bad) {
      expect(() => fuenteGame.applyMove(s, 'ana', move as FuenteMove), JSON.stringify(move)).toThrow();
    }
    expect(() => fuenteGame.applyMove(s, 'intruso', { type: 'pick', card: own })).toThrow();
    const after = fuenteGame.applyMove(s, 'ana', { type: 'pick', card: own });
    expect(() => fuenteGame.applyMove(after, 'ana', { type: 'pick', card: own })).toThrow();
  });

  it('R30: las elecciones a medias se conservan al guardar y recargar', () => {
    const s = pick(makeState({ hands: ['N TL', 'S J'] }), 'ana', 'TL');
    const loaded = JSON.parse(JSON.stringify(s)) as FuenteState;
    expect(loaded).toEqual(s);
    expect(fuenteGame.viewFor(loaded, 'ana').choice?.kind).toBe('shrimpTempura');
    expect(fuenteGame.activePlayers(loaded)).toEqual(['beto']);
    expect(pick(loaded, 'beto', 'J')).toEqual(pick(s, 'beto', 'J'));
  });
});

describe('apartado 8: ronda 1 de Ana y Beto', () => {
  const rows: [string, string, string, string][] = [
    ['N TL M3 G S J Mo N', 'TL', 'TV M2 N G TL Mo M2 S', 'M2'],
    ['TV N G TL Mo M2 S', 'TV', 'N M3 G S J Mo N', 'M3'],
    ['N G S J Mo N', 'G', 'N G TL Mo M2 S', 'G'],
    ['N TL Mo M2 S', 'S', 'N S J Mo N', 'J'],
    ['N S Mo N', 'N', 'N TL Mo M2', 'M2'],
    ['N TL Mo', 'N', 'S Mo N', 'N'],
    ['S Mo', 'Mo', 'TL Mo', 'Mo'],
  ];

  it.each([1, 3])('R9 a R23: sale 21 y 22 (ronda %i)', (round) => {
    // En la ronda 1 o 3 el sentido es el mismo.
    let s = makeState({ hands: [rows[0]![0], rows[0]![2]], round });
    rows.forEach(([anaHand, ana, betoHand, beto], i) => {
      expect(codesOf(s.hands.ana!), `elección ${i + 1}, fuente de Ana`).toEqual(kinds(anaHand).sort());
      expect(codesOf(s.hands.beto!), `elección ${i + 1}, fuente de Beto`).toEqual(kinds(betoHand).sort());
      s = pick(pick(s, 'ana', ana), 'beto', beto);
    });
    const last = event(s.log, 'lastCards').cards;
    expect([last.ana?.kind, last.beto?.kind]).toEqual(['shrimpTempura', 'soySauce']);
    const { results } = event(s.log, 'roundScored');
    expect(codesOf(results.ana!.table)).toEqual(kinds('TL TV G S N N Mo TL').sort());
    expect(codesOf(results.beto!.table)).toEqual(kinds('M2 M3 G J M2 N Mo S').sort());
    expect(results.ana!.points).toEqual({
      nigiri: 4,
      soySauce: 4,
      tempura: 8,
      maki: 0,
      ginger: 0,
      pufferfish: 5,
    });
    expect(results.beto!.points).toEqual({
      nigiri: 2,
      soySauce: 2,
      tempura: 0,
      maki: 8,
      ginger: 5,
      pufferfish: 5,
    });
    expect([results.ana!.roundPoints, results.beto!.roundPoints]).toEqual([21, 22]);
    expect([results.ana!.makiPieces, results.beto!.makiPieces]).toEqual([0, 7]);
    if (round === 3) {
      expect(fuenteGame.result(s)).toEqual({ winners: ['beto'], scores: { ana: 25, beto: 26 } });
    } else {
      expect(s.mochis).toEqual({ ana: 1, beto: 1 });
      expect(s.hands.ana).toHaveLength(HAND_SIZE[2]!);
    }
  });
});
