import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMatch, deleteMatch, getResult, loadMatch, markLogSeen, playMove, saveMatch } from '../index';
import type { AnyGameEntry, Match, MatchStorage } from '../index';
import { bot, createPlayer, human, memoryStorage } from './helpers';
import { cards, cardsGame } from './toyCards';
import { race, raceGame } from './toyRace';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const sample = (): Match => {
  let match = createMatch(race, [human('a'), human('b'), bot('c', 'easy')], -5);
  match = playMove(race, match, 'a', { type: 'roll' });
  return markLogSeen(race, match, 'a');
};

type Json = Record<string, unknown>;
interface Saved {
  format: unknown;
  match: Json & { seats: Json[]; seen: Json; state: Json };
}

/** Guarda `sample()`, altera el texto y devuelve lo que carga el motor. */
function loadTampered(change: (saved: Saved) => unknown, game: AnyGameEntry = race) {
  const { data, storage } = memoryStorage();
  saveMatch(sample(), storage);
  const [key, text] = [...data][0]!;
  const saved = JSON.parse(text) as Saved;
  const replaced = change(saved);
  data.set(key, typeof replaced === 'string' ? replaced : JSON.stringify(saved));
  return { loaded: loadMatch(game, storage), left: data.size };
}

describe('guardado: ida y vuelta', () => {
  it('recupera la partida igual, con lo visto y el azar de bots', () => {
    const { storage } = memoryStorage();
    const match = sample();
    expect(saveMatch(match, storage)).toBe(true);
    expect(loadMatch(race, storage)).toEqual(match);
    expect(loadMatch(race, storage)).toEqual(match);
  });

  it('funciona con localStorage por defecto', () => {
    const match = sample();
    expect(saveMatch(match)).toBe(true);
    expect(loadMatch(race)).toEqual(match);
    deleteMatch(match.gameId);
    expect(loadMatch(race)).toBeNull();
  });

  it('una partida terminada se puede recuperar (semilla 9)', () => {
    const { storage } = memoryStorage();
    const step = createPlayer(cards, 9);
    let match = createMatch(cards, [human('a'), bot('b')], 9);
    while (!getResult(cards, match)) match = step(match).match;
    saveMatch(match, storage);
    expect(loadMatch(cards, storage)).toEqual(match);
  });

  it('una partida por juego: se sobrescribe, no se mezclan y borrar afecta solo a una', () => {
    const { data, storage } = memoryStorage();
    const other = createMatch(cards, [human('a'), human('b')], 2);
    saveMatch(createMatch(race, [human('a'), human('b')], 1), storage);
    saveMatch(sample(), storage);
    saveMatch(other, storage);
    expect(data.size).toBe(2);
    expect(loadMatch(race, storage)).toEqual(sample());
    deleteMatch('toy-race', storage);
    expect(loadMatch(race, storage)).toBeNull();
    expect(loadMatch(cards, storage)).toEqual(other);
  });

  it('sin partida guardada devuelve null y borrar no falla', () => {
    const { storage } = memoryStorage();
    expect(loadMatch(race, storage)).toBeNull();
    expect(() => deleteMatch('toy-race', storage)).not.toThrow();
  });
});

describe('guardado: datos que no sirven (se borran y devuelve null)', () => {
  it('el control sin alterar sí carga', () => {
    expect(loadTampered(() => undefined).loaded).toEqual(sample());
  });

  const cases: [string, (s: Saved) => unknown][] = [
    ['JSON cortado', () => '{"format":1,"match":{'],
    ['texto vacío', () => ''],
    ['null', () => 'null'],
    ['un número', () => '7'],
    ['una lista', () => '[]'],
    ['objeto vacío', () => '{}'],
    ['formato futuro', (s) => (s.format = 999)],
    ['formato ausente', (s) => delete s.format],
    ['formato como texto', (s) => (s.format = String(s.format))],
    ['match ausente', (s) => delete (s as Partial<Saved>).match],
    ['match null', () => '{"format":1,"match":null}'],
    ['gameId ausente', (s) => delete s.match.gameId],
    ['gameId de otro juego', (s) => (s.match.gameId = 'toy-cards')],
    ['gameId numérico', (s) => (s.match.gameId = 3)],
    ['stateVersion distinto', (s) => (s.match.stateVersion = 2)],
    ['stateVersion como texto', (s) => (s.match.stateVersion = '1')],
    ['stateVersion ausente', (s) => delete s.match.stateVersion],
    ['seats ausente', (s) => delete (s.match as Json).seats],
    ['seats no es lista', (s) => ((s.match as Json).seats = {})],
    ['seats vacío', (s) => (s.match.seats = [])],
    ['un solo puesto', (s) => s.match.seats.splice(1)],
    ['demasiados puestos', (s) => s.match.seats.push({ ...s.match.seats[0], id: 'd' }, { ...s.match.seats[0], id: 'e' })],
    ['puesto null', (s) => ((s.match.seats as unknown[])[1] = null)],
    ['puesto sin id', (s) => delete s.match.seats[0]!.id],
    ['id numérico', (s) => (s.match.seats[0]!.id = 1)],
    ['id vacío', (s) => (s.match.seats[0]!.id = '')],
    ['id repetido', (s) => (s.match.seats[1]!.id = 'a')],
    ['puesto sin nombre', (s) => delete s.match.seats[0]!.name],
    ['nombre numérico', (s) => (s.match.seats[0]!.name = 4)],
    ['puesto sin kind', (s) => delete s.match.seats[0]!.kind],
    ['kind desconocido', (s) => (s.match.seats[0]!.kind = 'alien')],
    ['bot sin nivel', (s) => delete s.match.seats[2]!.level],
    ['nivel desconocido', (s) => (s.match.seats[2]!.level = 'hard')],
    ['seed ausente', (s) => delete s.match.seed],
    ['seed decimal', (s) => (s.match.seed = 1.5)],
    ['seed como texto', (s) => (s.match.seed = '1')],
    ['seed null (NaN guardado)', (s) => (s.match.seed = null)],
    ['seed fuera de rango', (s) => (s.match.seed = 2 ** 60)],
    ['botRng ausente', (s) => delete s.match.botRng],
    ['botRng negativo', (s) => (s.match.botRng = -1)],
    ['botRng decimal', (s) => (s.match.botRng = 0.5)],
    ['botRng como texto', (s) => (s.match.botRng = '5')],
    ['seen ausente', (s) => delete (s.match as Json).seen],
    ['seen lista', (s) => ((s.match as Json).seen = [])],
    ['seen sin un jugador', (s) => delete s.match.seen.b],
    ['seen negativo', (s) => (s.match.seen.a = -1)],
    ['seen decimal', (s) => (s.match.seen.a = 0.5)],
    ['seen como texto', (s) => (s.match.seen.a = '1')],
    ['seen mayor que el log', (s) => (s.match.seen.a = 2)],
    ['falta un puesto que sigue en seen', (s) => s.match.seats.splice(2, 1)],
    ['falta el primer puesto, que sigue en seen', (s) => s.match.seats.splice(0, 1)],
    ['sobra un puesto que no está en seen', (s) => s.match.seats.push({ id: 'd', name: 'Extra', kind: 'human' })],
    ['state ausente', (s) => delete (s.match as Json).state],
    ['state null', (s) => ((s.match as Json).state = null)],
    ['state lista', (s) => ((s.match as Json).state = [])],
    ['state texto', (s) => ((s.match as Json).state = 'x')],
    ['state vacío', (s) => (s.match.state = {})],
    ['state sin log', (s) => delete s.match.state.log],
    ['state con log que no es lista', (s) => (s.match.state.log = 'abc')],
    ['state sin jugadores', (s) => delete s.match.state.players],
  ];

  it.each(cases)('%s', (_name, change) => {
    const { loaded, left } = loadTampered(change);
    expect(loaded).toBeNull();
    expect(left, 'debe borrarse').toBe(0);
  });

  it('partida atascada: sigue pero el jugador activo no tiene jugadas (CLAUDE.md regla 7)', () => {
    const stuck = { ...race, definition: { ...raceGame, legalMoves: () => [] } } as AnyGameEntry;
    expect(loadTampered(() => undefined, stuck).loaded).toBeNull();
  });

  it('otra versión de las reglas descarta solo las partidas de ese juego (contrato.md stateVersion)', () => {
    const { data, storage } = memoryStorage();
    saveMatch(createMatch(race, [human('a'), human('b')], 1), storage);
    saveMatch(createMatch(cards, [human('a'), human('b')], 1), storage);
    const newer = { ...cards, definition: { ...cardsGame, stateVersion: 4 } } as AnyGameEntry;
    expect(loadMatch(newer, storage)).toBeNull();
    expect(data.size).toBe(1);
    expect(loadMatch(race, storage)).not.toBeNull();
  });

  it('partida de otro juego bajo la clave de este', () => {
    const { data, storage } = memoryStorage();
    saveMatch(createMatch(cards, [human('a'), human('b')], 1), storage);
    const [cardsKey] = [...data.keys()];
    saveMatch(sample(), storage);
    const raceText = [...data].find(([key]) => key !== cardsKey)![1];
    data.set(cardsKey!, raceText);
    expect(loadMatch(cards, storage)).toBeNull();
    expect(data.has(cardsKey!)).toBe(false);
  });
});

describe('guardado: almacenamiento que falla', () => {
  const boom = () => {
    throw new DOMException('lleno', 'QuotaExceededError');
  };

  it('lleno: saveMatch devuelve false y conserva lo anterior', () => {
    const { storage } = memoryStorage();
    saveMatch(sample(), storage);
    expect(saveMatch(createMatch(race, [human('a'), human('b')], 1), { ...storage, setItem: boom })).toBe(false);
    expect(loadMatch(race, storage)).toEqual(sample());
  });

  it('lanza en todo: no se propaga el error', () => {
    const broken: MatchStorage = { getItem: boom, setItem: boom, removeItem: boom };
    expect(saveMatch(sample(), broken)).toBe(false);
    expect(loadMatch(race, broken)).toBeNull();
    expect(() => deleteMatch('toy-race', broken)).not.toThrow();
  });

  it('datos rotos y no se pueden borrar: devuelve null sin lanzar', () => {
    const storage: MatchStorage = { getItem: () => '{', setItem: boom, removeItem: boom };
    expect(loadMatch(race, storage)).toBeNull();
  });

  const checkUnavailable = () => {
    expect(saveMatch(sample())).toBe(false);
    expect(loadMatch(race)).toBeNull();
    expect(() => deleteMatch('toy-race')).not.toThrow();
  };

  it('sin localStorage', () => {
    vi.stubGlobal('localStorage', undefined);
    checkUnavailable();
  });

  it('el navegador bloquea el acceso a localStorage', () => {
    const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')!;
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, get: boom });
    try {
      checkUnavailable();
    } finally {
      Object.defineProperty(globalThis, 'localStorage', original);
    }
  });

  it('partida que no se puede convertir a texto: false', () => {
    const { storage } = memoryStorage();
    expect(saveMatch({ ...sample(), state: { big: 1n } }, storage)).toBe(false);
  });
});
