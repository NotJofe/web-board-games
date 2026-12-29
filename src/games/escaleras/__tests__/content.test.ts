import { describe, expect, it } from 'vitest';
import type { Seat } from '../../../engine';
import type { LaddersEvent } from '..';
import { describeLaddersEvent, laddersContent } from '../content';

const seats: Seat[] = [
  { id: 'p1', name: 'Ana', kind: 'human' },
  { id: 'p2', name: 'Beto', kind: 'bot', level: 'normal' },
];

// [tipo, entrada, datos que la frase debe decir]
const events: [string, LaddersEvent, (string | RegExp)[]][] = [
  ['rolled', { type: 'rolled', player: 'p2', value: 4 }, ['Beto', /\b4\b/]],
  ['moved', { type: 'moved', player: 'p1', from: 7, to: 12 }, [/\b12\b/]],
  ['bounced', { type: 'bounced', player: 'p1', from: 100, to: 97 }, [/\b97\b/]],
  ['climbed', { type: 'climbed', player: 'p1', from: 36, to: 52 }, [/\b52\b/, /escalera/]],
  ['slid', { type: 'slid', player: 'p1', from: 97, to: 76 }, [/\b76\b/, /serpiente/]],
  ['extraTurn', { type: 'extraTurn', player: 'p1' }, [/\b6\b/, /vuelve a lanzar/i]],
  ['won', { type: 'won', player: 'p1' }, ['Ana', /ganó/]],
];

it('el manual llama "Salida" al punto de partida, no "casilla 0" (R2)', () => {
  const text = JSON.stringify(laddersContent.es);
  expect(text).toContain('Salida');
  expect(text).not.toMatch(/casilla 0\b/i);
});

describe('describeLaddersEvent (R26)', () => {
  it.each(events)('%s: una oración con punto final y sus datos', (_type, event, data) => {
    const text = describeLaddersEvent(event, seats);
    expect(text).toMatch(/^[A-ZÁÉÍÓÚÑ].*[^.]\.$/);
    expect(text.slice(0, -1)).not.toMatch(/\. /);
    expect(text).not.toMatch(/undefined|null|NaN|p[12]\b/);
    for (const piece of data) expect(text).toMatch(piece);
  });

  it.each(events.filter(([type]) => type === 'rolled' || type === 'won'))(
    "%s: dice 'Alguien' si el puesto no existe",
    (_type, event) => {
      const text = describeLaddersEvent({ ...event, player: 'p9' } as LaddersEvent, seats);
      expect(text).toMatch(/^Alguien .*\.$/);
      expect(text).not.toContain('p9');
    },
  );
});
