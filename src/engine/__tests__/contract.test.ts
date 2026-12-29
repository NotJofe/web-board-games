// Aplica la batería común a los juegos de juguete y demuestra que detecta errores.
import { describe, expect, it } from 'vitest';
import type { AnyGameEntry, PlayerId } from '../index';
import { checkContract, playContractGame, sameJson, testGameContract } from './contract';
import type { ContractOptions } from './contract';
import { canonical } from './helpers';
import { cards, cardsGame } from './toyCards';
import type { CardState } from './toyCards';
import { race, raceGame } from './toyRace';
import type { RaceState } from './toyRace';

/** Cambia manos ajenas, mazo, elecciones ajenas y lo secreto del log, sin tocar lo visible. */
function alterCards(state: CardState, me: PlayerId): CardState {
  const others = state.players.filter((player) => player !== me);
  const hidden = [...state.deck, ...others.flatMap((p) => state.hands[p] as number[])].reverse();
  const lastReveal = state.log.map((entry) => entry.type).lastIndexOf('revealed');
  for (const p of others) {
    state.hands[p] = hidden.splice(0, (state.hands[p] as number[]).length);
    if (state.choices[p] !== null) state.choices[p] = (state.hands[p] as number[])[0] as number;
  }
  state.log.forEach((entry, i) => {
    if (entry.type === 'revealed' || entry.player === me) return;
    if (entry.type === 'dealt') entry.cards = [-1, -2, -3, -4];
    else if (i > lastReveal) entry.card = state.choices[entry.player] as number;
  });
  state.deck = hidden;
  return state;
}

testGameContract(race);
testGameContract(cards, { alterHidden: alterCards });

type Loose = Record<string, unknown>;
type Definition = Record<string, (...args: never[]) => unknown> & Loose;

/** Copia de un juego de juguete con algunas funciones cambiadas. */
function broken(base: AnyGameEntry, change: Loose, bots?: Loose): AnyGameEntry {
  return {
    definition: { ...base.definition, ...change },
    bots: bots ?? base.bots,
  } as unknown as AnyGameEntry;
}

const race0 = raceGame as unknown as Definition;
const cards0 = cardsGame as unknown as Definition;
const call = <T>(game: Definition, name: string, ...args: unknown[]) =>
  (game[name] as (...a: unknown[]) => T)(...args);

const raceView = (state: RaceState) => call<Loose>(race0, 'viewFor', state, 'p1');
const raceApply = (state: RaceState, player: string, move: unknown) =>
  call<RaceState>(race0, 'applyMove', state, player, move);
const raceMoves = (state: RaceState, player: string) => call<object[]>(race0, 'legalMoves', state, player);
const raceActive = (state: RaceState) => call<string[]>(race0, 'activePlayers', state);
const raceResult = (state: RaceState) => call<{ winners: string[] } | null>(race0, 'result', state);

/** Cambia el estado que devuelve `applyMove`. */
const afterApply = (change: (next: RaceState, previous: RaceState) => unknown) => ({
  applyMove: (state: RaceState, player: string, move: unknown) => change(raceApply(state, player, move), state),
});

let calls = 0;

const cases: [string, AnyGameEntry, RegExp][] = [
  [
    'la vista filtra rng',
    broken(race, { viewFor: (s: RaceState) => ({ ...raceView(s), extra: [{ rng: s.rng }] }) }),
    /contiene rng en vista\.extra\.0\.rng/,
  ],
  [
    'la vista depende de rng',
    broken(race, { viewFor: (s: RaceState) => ({ ...raceView(s), next: s.rng % 1000 }) }),
    /la vista de p1 depende de rng/,
  ],
  [
    'las jugadas dependen de rng',
    broken(race, {
      legalMoves: (s: RaceState, p: string) => raceMoves(s, p).map((m) => ({ ...m, hint: s.rng % 1000 })),
    }),
    /jugadas de p1 dependen de rng/,
  ],
  [
    'applyMove muta el estado',
    broken(race, {
      applyMove: (s: RaceState, p: string, m: unknown) => {
        const next = raceApply(s, p, m);
        s.positions[p] = next.positions[p] as number;
        return next;
      },
    }),
    /read only/,
  ],
  [
    'viewFor muta el estado',
    broken(race, {
      viewFor: (s: RaceState) => {
        s.log.reverse();
        s.players.push('x');
        return raceView(s);
      },
    }),
    /not extensible|read only/,
  ],
  [
    'legalMoves muta el estado',
    broken(race, {
      legalMoves: (s: RaceState, p: string) => {
        if (s.turn > 0) s.turn += 0;
        return raceMoves(s, p);
      },
    }),
    /read only/,
  ],
  [
    'el bot muta lo que recibe (referencias al estado)',
    broken(
      race,
      { viewFor: (s: RaceState) => ({ positions: s.positions, current: null, log: [] }) },
      {
        normal: {
          chooseMove: (view: RaceState, moves: object[]) => {
            view.positions.p1 = 99;
            return moves[0];
          },
        },
      },
    ),
    /read only/,
  ],
  ['el log encoge', broken(race, { viewFor: (s: RaceState) => ({ ...raceView(s), log: s.log.slice(-1) }) }), /el log de p1 (encogió|cambió)/],
  [
    'el log cambia una entrada ya mostrada',
    broken(race, {
      viewFor: (s: RaceState) => ({ ...raceView(s), log: s.log.map((e) => ({ ...e, age: s.turn })) }),
    }),
    /el log de p1 cambió la entrada 0/,
  ],
  [
    'un activo sin jugadas',
    broken(race, { legalMoves: (s: RaceState, p: string) => (s.turn >= 3 ? [] : raceMoves(s, p)) }),
    /está activo y no tiene ninguna jugada/,
  ],
  [
    'nadie activo y la partida sigue',
    broken(race, { activePlayers: (s: RaceState) => (s.turn >= 3 ? [] : raceActive(s)) }),
    /nadie está activo/,
  ],
  [
    'un no activo con jugadas',
    broken(race, { legalMoves: () => [{ type: 'walk' }] }),
    /no está activo, pero tiene 1 jugadas/,
  ],
  [
    'sigue habiendo activos al terminar',
    broken(race, { activePlayers: (s: RaceState) => [s.players[s.turn % s.players.length]] }),
    /terminada, pero activePlayers/,
  ],
  ['no termina nunca', broken(race, { result: () => null, activePlayers: (s: RaceState) => [s.players[s.turn % s.players.length]], legalMoves: (s: RaceState, p: string) => (s.players[s.turn % s.players.length] === p ? [{ type: 'walk' }] : []), applyMove: (s: RaceState, p: string, m: { type: string }) => { if (m.type !== 'walk' || Object.keys(m).length !== 1 || s.players[s.turn % s.players.length] !== p) throw new Error('no'); return { ...s, turn: s.turn + 1 }; } }, { normal: { chooseMove: (_v: unknown, moves: object[]) => moves[0] } }), /no termina en 1000 jugadas/],
  [
    'winners vacío',
    broken(race, { result: (s: RaceState) => raceResult(s) && { winners: [] } }),
    /winners está vacío/,
  ],
  [
    'ganador que no juega',
    broken(race, { result: (s: RaceState) => raceResult(s) && { winners: ['p9'] } }),
    /ganador desconocido: p9/,
  ],
  [
    'scores sin todos los jugadores',
    broken(race, { result: (s: RaceState) => raceResult(s) && { winners: ['p1'], scores: { p1: 1 } } }),
    /scores no trae exactamente a todos/,
  ],
  [
    'applyMove acepta una jugada fuera de legalMoves',
    broken(race, {
      applyMove: (s: RaceState, p: string, m: { type: string }) =>
        raceMoves(s, p).some((l) => (l as { type: string }).type === m.type) ? raceApply(s, p, { type: m.type }) : s,
    }),
    /aceptó una jugada no válida/,
  ],
  [
    'el estado tiene NaN',
    broken(race, afterApply((next) => ({ ...next, score: Number.NaN }))),
    /estado\.score es NaN/,
  ],
  [
    'el estado tiene un Set',
    broken(race, afterApply((next) => ({ ...next, seen: new Set([1]) }))),
    /estado\.seen no es un objeto simple/,
  ],
  [
    'azar que no sale de la semilla',
    broken(race, afterApply((next) => ({ ...next, noise: calls++ }))),
    /da otro resultado/,
  ],
  [
    'hasHiddenInfo false con vistas distintas',
    broken(race, { viewFor: (s: RaceState, p: string) => ({ ...raceView(s), me: p }) }),
    /hasHiddenInfo es false, pero la vista de p2 difiere/,
  ],
  [
    'el bot devuelve una jugada no válida',
    broken(race, {}, { normal: { chooseMove: () => ({ type: 'fly' }) } }),
    /bot normal de p\d devolvió una jugada no válida/,
  ],
  [
    'el bot no usa el azar recibido',
    broken(race, {}, { normal: { chooseMove: (_v: unknown, moves: object[]) => moves[calls++ % 2] } }),
    /no decide igual/,
  ],
];

describe('la batería detecta juegos rotos (2 jugadores, semillas 0 a 3)', () => {
  const run = (entry: AnyGameEntry, options?: ContractOptions) => {
    for (let seed = 0; seed < 4; seed++) playContractGame(entry, 2, seed, options);
  };

  it('control: los juegos sin romper pasan', () => {
    expect(() => run(race)).not.toThrow();
    expect(() => run(cards, { alterHidden: alterCards as ContractOptions['alterHidden'] })).not.toThrow();
  });

  it.each(cases)('%s', (_name, entry, message) => {
    expect(() => run(entry)).toThrow(message);
  });

  it('información oculta: la vista muestra una carta ajena (solo con alterHidden)', () => {
    const peek = broken(cards, {
      viewFor: (s: CardState, p: string) => ({
        ...call<Loose>(cards0, 'viewFor', s, p),
        peek: s.hands[s.players.find((other) => other !== p) as string],
      }),
    });
    expect(() => run(peek)).not.toThrow();
    expect(() => run(peek, { alterHidden: alterCards as ContractOptions['alterHidden'] })).toThrow(
      /la vista de p1 depende de datos ocultos/,
    );
  });

  it('un alterHidden que no cambia nada se rechaza', () => {
    expect(() => checkContract(cards, 2, { alterHidden: (state) => state })).toThrow(/nunca cambió nada/);
  });

  it('con información oculta, sin alterHidden la batería falla', () => {
    expect(() => checkContract(cards, 2)).toThrow('[toy-cards] tiene información oculta: falta pasar alterHidden');
  });

  it('deepGames: 0 sigue comprobando al menos una partida', () => {
    const entry = broken(race, { viewFor: (s: RaceState) => ({ ...raceView(s), next: s.rng % 1000 }) });
    expect(() => playContractGame(entry, 2, 0, { deepGames: 0 })).toThrow(/depende de rng/);
  });

  it('detecta una jugada de legalMoves que applyMove rechaza, aunque nadie la elija', () => {
    // La jugada sobrante va al final y el bot siempre elige la primera (semilla 1: bot normal).
    const entry = broken(
      race,
      {
        legalMoves: (s: RaceState, p: string) => {
          const moves = raceMoves(s, p);
          return moves.length ? [...moves, { type: 'fly' }] : moves;
        },
      },
      { normal: { chooseMove: (_v: unknown, moves: object[]) => moves[0] } },
    );
    expect(() => playContractGame(entry, 2, 1)).toThrow(
      /applyMove rechazó una jugada de legalMoves de p1: \{"type":"fly"\}/,
    );
  });

  it('detecta que se cambie una entrada del log ya mostrada reutilizando el mismo objeto', () => {
    const cache: { type: string; player: string; steps: number }[] = [];
    const entry = broken(race, {
      viewFor: (s: RaceState) => {
        if (cache[0]) cache[0].steps = 100 + s.turn;
        return { ...raceView(s), log: s.log.map((event, i) => (cache[i] ??= { ...event })) };
      },
    });
    expect(() => playContractGame(entry, 2, 0)).toThrow(/el log de p\d cambió la entrada 0/);
  });

  it('sameJson compara como el JSON con las claves ordenadas', () => {
    const values: unknown[] = [
      null, 0, -0, 1, '1', true, false, Number.NaN, Infinity, [], {}, [0], [null], [undefined],
      [1, 2], [2, 1], { a: 1 }, { a: '1' }, { a: 1, b: undefined }, { b: 2, a: 1 }, { a: 1, b: 2 },
      { b: 1 }, { a: null }, { a: Number.NaN }, { a: undefined }, { a: [{ b: 1 }] },
      { a: [{ b: 2 }] }, new Date(0), new Date(1), { length: 0 }, { f: () => 1 },
    ];
    for (const a of values) {
      for (const b of values) {
        expect(sameJson(a, b), `${canonical(a)} y ${canonical(b)}`).toBe(canonical(a) === canonical(b));
      }
    }
  });

  it('el mensaje trae semilla, jugadores y paso', () => {
    const entry = broken(race, { activePlayers: (s: RaceState) => (s.turn >= 3 ? [] : raceActive(s)) });
    expect(() => playContractGame(entry, 3, 7)).toThrow('[toy-race] semilla 7, 3 jugadores, paso 3:');
  });
});
