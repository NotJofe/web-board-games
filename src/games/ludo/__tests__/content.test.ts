import { describe, expect, it } from 'vitest';
import type { Seat } from '../../../engine';
import { SIX, TOKENS_PER_PLAYER, TOKENS_TO_WIN, type LudoEvent } from '..';
import { describeLudoEvent, ludoContent } from '../content';

const seats: Seat[] = [
  { id: 'p1', name: 'Ana', kind: 'human' },
  { id: 'p2', name: 'Beto', kind: 'bot', level: 'normal' },
];
const say = (event: LudoEvent) => describeLudoEvent(event, seats);
const moved = (from: number, to: number): LudoEvent => ({
  type: 'moved', player: 'p1', token: 0, from, to,
});

// [caso, entrada, frase]: entre todos cubren los 9 tipos de R36.
const sentences: [string, LudoEvent, string][] = [
  ['rolled', { type: 'rolled', player: 'p2', value: 4 }, 'Beto sacó un 4.'],
  ['threeSixes', { type: 'threeSixes', player: 'p1' }, 'Es el tercer 6 seguido: pierde el turno.'],
  ['noMoves', { type: 'noMoves', player: 'p1' }, 'No puede mover ninguna ficha.'],
  ['moved: sale de casa', moved(-1, 0), 'Ana sacó una ficha de su casa.'],
  ['moved: singular', moved(10, 11), 'Ana movió una ficha 1 casilla.'],
  ['moved: plural', moved(10, 16), 'Ana movió una ficha 6 casillas.'],
  ['moved: a la meta', moved(53, 56), 'Ana movió una ficha 3 casillas.'],
  [
    'captured',
    { type: 'captured', player: 'p2', token: 0, from: 40, by: 'p1', square: 14 },
    'Capturó una ficha de Beto.',
  ],
  ['finished', { type: 'finished', player: 'p1', token: 0 }, 'La ficha llegó a la meta.'],
  ['won', { type: 'won', player: 'p1' }, 'Ana ganó la partida.'],
  ['passed', { type: 'passed', player: 'p1' }, 'Ana pasó.'],
  ['extraTurn: un motivo', { type: 'extraTurn', player: 'p1', reasons: ['six'] },
    'Vuelve a lanzar por sacar un 6.'],
  ['extraTurn: dos', { type: 'extraTurn', player: 'p1', reasons: ['six', 'capture'] },
    'Vuelve a lanzar por sacar un 6 y por capturar.'],
  ['extraTurn: tres', { type: 'extraTurn', player: 'p1', reasons: ['six', 'capture', 'goal'] },
    'Vuelve a lanzar por sacar un 6, por capturar y por llegar a la meta.'],
];

describe('describeLudoEvent (R36)', () => {
  it.each(sentences)('%s', (_name, event, text) => {
    expect(say(event)).toBe(text);
    expect(text).toMatch(/\.$/);
    expect(text).not.toMatch(/\b(rojo|roja|verde|amarillo|amarilla|azul)\b|casilla \d|p[12]\b|undefined|NaN/i);
  });

  it('R36: pasar con un 6 se cuenta con dos frases, el paso y el tiro extra', () => {
    const log: LudoEvent[] = [
      { type: 'passed', player: 'p1' },
      { type: 'extraTurn', player: 'p1', reasons: ['six'] },
    ];
    expect(log.map(say)).toEqual(['Ana pasó.', 'Vuelve a lanzar por sacar un 6.']);
  });

  it('dice "Alguien" o "alguien" si el puesto no existe', () => {
    for (const [name, event] of sentences) {
      const unknown = { ...event, player: 'p9' } as LudoEvent;
      const text = say(unknown);
      expect(text, name).not.toContain('p9');
      expect(text, name).not.toMatch(/Ana|Beto|undefined/);
    }
    expect(say({ type: 'rolled', player: 'p9', value: 2 })).toBe('Alguien sacó un 2.');
    expect(say({ type: 'won', player: 'p9' })).toBe('Alguien ganó la partida.');
    expect(say({ type: 'captured', player: 'p9', token: 0, from: 1, by: 'p1', square: 14 })).toBe(
      'Capturó una ficha de alguien.',
    );
  });
});

describe('manual', () => {
  const text = JSON.stringify(ludoContent.es);

  it('R23, R25, R13: coincide con las constantes (3 de 4 fichas, sale con 6)', () => {
    expect([TOKENS_TO_WIN, TOKENS_PER_PLAYER, SIX]).toEqual([3, 4, 6]);
    expect(ludoContent.es.goal).toContain(`${TOKENS_TO_WIN} de tus ${TOKENS_PER_PLAYER} fichas`);
    expect(text).toContain(`${TOKENS_TO_WIN} de sus ${TOKENS_PER_PLAYER} fichas`);
    expect(text).toContain(`sale de casa solo con un ${SIX}`);
    expect(text).toContain(`dado de ${SIX} caras`);
    expect(text).toContain(`Cada persona tiene ${TOKENS_PER_PLAYER} fichas`);
  });

  it('R1, R3, R22, R23: dice los jugadores, la ficha inicial y los tres seises', () => {
    expect(text).toContain('de 2 a 4');
    expect(text).toMatch(/una ya está en su salida y las otras tres están en casa/);
    expect(text).toMatch(/Tres 6 seguidos/);
    expect(text).toMatch(/solo vuelves a lanzar una vez/);
  });

  it('no nombra colores ni casillas por número', () => {
    expect(text).not.toMatch(/\b(rojo|roja|verde|amarillo|amarilla|azul)\b|casilla \d/i);
  });
});
