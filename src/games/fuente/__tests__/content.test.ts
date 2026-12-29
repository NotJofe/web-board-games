// Textos de Pasa la fuente. Las citas (R#) son de docs/juegos/fuente.md.
import { describe, expect, it } from 'vitest';
import type { Seat } from '../../../engine';
import type { Language } from '../../../i18n';
import type { GameContent } from '../../registry';
import {
  DECK_COMPOSITION,
  HAND_SIZE_BY_COUNT,
  makiPieces,
  mochiPoints,
  scoreTables,
  type CardKind,
  type FuenteEvent,
} from '..';
import { cardTexts, describeFuenteEvent, fuenteContent } from '../content';

const NAMES = ['Ana', 'Beto', 'Caro', 'Dani', 'Eli'];
const seats: Seat[] = NAMES.map((name, i) => ({ id: `p${i + 1}`, name, kind: 'human' }));
const card = (kind: CardKind, id = 1) => ({ id, kind });
const say = (event: FuenteEvent, language: Language, table = seats) =>
  describeFuenteEvent(event, table, language);
const five = <T>(values: T[]) => Object.fromEntries(values.map((v, i) => [`p${i + 1}`, v]));

const kinds: CardKind[] = ['nigiri', 'maki2', 'shrimpTempura', 'pufferfish', 'mochi'];
const zero = { nigiri: 0, soySauce: 0, tempura: 0, maki: 0, ginger: 0, pufferfish: 0 };
const result = (roundPoints: number, total: number) => ({
  points: zero, roundPoints, makiPieces: 0, table: [], total,
});

const events: [string, FuenteEvent, string, string][] = [
  [
    'revealed, 5 jugadores',
    { type: 'revealed', cards: five(kinds.map((k, i) => card(k, i))) },
    'Ana: nigiri; Beto: maki de 2 piezas; Caro: tempura de langostino; Dani: pez globo; Eli: mochi.',
    'Ana: nigiri; Beto: 2-piece maki; Caro: shrimp tempura; Dani: pufferfish; Eli: mochi.',
  ],
  [
    'lastCards, 5 jugadores',
    { type: 'lastCards', cards: five((['soySauce', 'maki3', 'vegetableTempura', 'ginger', 'nigiri'] as const).map((k, i) => card(k, i))) },
    'Último plato: Ana, salsa de soja; Beto, maki de 3 piezas; Caro, tempura de verdura; Dani, jengibre; Eli, nigiri.',
    'Last dish: Ana, soy sauce; Beto, 3-piece maki; Caro, vegetable tempura; Dani, ginger; Eli, nigiri.',
  ],
  [
    'roundScored: plural, singular, 0 y negativos (R19)',
    { type: 'roundScored', round: 2, results: five([result(21, 30), result(1, 1), result(0, 0), result(-1, -1), result(-3, -2)]) },
    'Fin de la ronda 2: Ana sumó 21 puntos (total 30), Beto sumó 1 punto (total 1), Caro no sumó ni perdió puntos (total 0), Dani perdió 1 punto (total -1) y Eli perdió 3 puntos (total -2).',
    'Round 2 ends: Ana scored 21 points (total 30), Beto scored 1 point (total 1), Caro scored no points (total 0), Dani lost 1 point (total -1) and Eli lost 3 points (total -2).',
  ],
  [
    'dealt con 7',
    { type: 'dealt', round: 2, handSize: 7 },
    'Empieza la ronda 2: cada fuente tiene 7 cartas.',
    'Round 2 begins: each platter has 7 cards.',
  ],
  [
    'dealt con 1',
    { type: 'dealt', round: 3, handSize: 1 },
    'Empieza la ronda 3: cada fuente tiene 1 carta.',
    'Round 3 begins: each platter has 1 card.',
  ],
  [
    'gameScored: 0, 1 y varios mochis',
    {
      type: 'gameScored',
      results: five([
        { mochis: 0, mochiPoints: 0, total: -2 },
        { mochis: 1, mochiPoints: 1, total: 1 },
        { mochis: 2, mochiPoints: 2, total: 40 },
        { mochis: 5, mochiPoints: 11, total: 55 },
        { mochis: 0, mochiPoints: 0, total: 0 },
      ]),
    },
    'Mochis y total al final: Ana, 0 mochis (0 puntos por mochis), total -2; Beto, 1 mochi (1 punto por mochis), total 1; Caro, 2 mochis (2 puntos por mochis), total 40; Dani, 5 mochis (11 puntos por mochis), total 55; Eli, 0 mochis (0 puntos por mochis), total 0.',
    'Mochi and total at the end: Ana, 0 mochi (0 points from mochi), total -2; Beto, 1 mochi (1 point from mochi), total 1; Caro, 2 mochi (2 points from mochi), total 40; Dani, 5 mochi (11 points from mochi), total 55; Eli, 0 mochi (0 points from mochi), total 0.',
  ],
];

describe('describeFuenteEvent (R33)', () => {
  it.each(events)('%s', (_name, event, es, en) => {
    expect(say(event, 'es')).toBe(es);
    expect(say(event, 'en')).toBe(en);
    for (const text of [es, en]) expect(text).not.toMatch(/\bp\d\b|undefined|NaN/);
  });

  it('sigue el orden de la mesa, no el de las claves', () => {
    const event: FuenteEvent = { type: 'revealed', cards: { p2: card('mochi'), p1: card('nigiri') } };
    expect(say(event, 'es', seats.slice(0, 2))).toBe('Ana: nigiri; Beto: mochi.');
  });

  it('sin idioma, en español', () => {
    expect(describeFuenteEvent({ type: 'dealt', round: 2, handSize: 8 }, seats)).toBe(
      'Empieza la ronda 2: cada fuente tiene 8 cartas.',
    );
  });
});

const all = (content: GameContent) => [
  content.name, content.description, content.goal,
  ...content.manual.flatMap((s) => [
    s.title,
    ...s.paragraphs,
    ...(s.entries ?? []).flatMap((e) => [
      `${e.name}: ${e.text}`,
      ...(e.examples ?? []).map((x) => x.result),
    ]),
  ]),
];
const WORDS: Record<string, number> = {
  two: 2, three: 3, four: 4, five: 5, six: 6, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, both: 2,
};
const numbers = (text: string) =>
  [...text.toLowerCase().matchAll(/\d+|[a-z]+/g)]
    .map(([w]) => (/^\d/.test(w) ? Number(w) : WORDS[w]))
    .filter((n): n is number => n !== undefined)
    .sort((a, b) => a - b);

describe('manual', () => {
  const { es, en } = fuenteContent;

  it('mismas secciones y párrafos en los dos idiomas', () => {
    expect(en.manual.map((s) => s.paragraphs.length)).toEqual(es.manual.map((s) => s.paragraphs.length));
  });

  it('mismos números párrafo a párrafo (lista todas las diferencias)', () => {
    const b = all(en);
    const different = all(es).flatMap((text, i) =>
      String(numbers(text)) === String(numbers(b[i]!)) ? [] : [{ es: numbers(text), en: numbers(b[i]!), text }],
    );
    expect(different).toEqual([]);
  });

  it.each(['es', 'en'] as const)('%s: coincide con la especificación (R1, R3, R5, R9, R13 a R24)', (language) => {
    const text = all(fuenteContent[language]).join('\n');
    const must =
      language === 'es'
        ? [/de 2 a 5 personas/i, /3 rondas/, /112 cartas, de 7 tipos/, /8 cartas si son 2 o 3 personas, o de 7 si son 4 o 5/,
           /rondas 1 y 3 pasa a la siguiente.*en la 2, a la anterior/, /Cada nigiri vale 2/, /suma 2 puntos a cada uno/,
           /vale 8 puntos/, /más piezas gana 8 puntos.*quien sigue gana 4.*recibe 4 y no hay segundo.*recibe 2/,
           /hasta 6/, /Solo cuenta un jengibre/, /si tienes uno solo, vale 5.*cada uno resta 1/i,
           /cada mochi suma 1 punto/, /más mochis suma 6.*cada una suma 3.*nadie tiene mochis/s,
           /empate, gana quien tenga más mochis/]
        : [/Two to five people/i, /3 rounds/, /112 cards, which show 7 kinds/, /8 cards with 2 or 3 people, or 7 cards with 4 or 5/,
           /rounds 1 and 3 it passes to the next.*in round 2, to the previous/, /Each nigiri is worth 2/, /adds 2 points to each/,
           /worth 8 points/, /most pieces gets 8 points.*next one gets 4.*gets 4 and there is no second prize.*gets 2/,
           /up to 6/, /Only one ginger/, /only one, it is worth 5.*each one subtracts 1/i,
           /each mochi is worth 1 point/, /most mochi gets 6.*each gets 3.*nobody has mochi/s,
           /tie, the person with more mochi wins/];
    for (const pattern of must) expect(text).toMatch(pattern);
    expect(Object.values(HAND_SIZE_BY_COUNT)).toEqual([8, 8, 7, 7]);
    expect(Object.values(DECK_COMPOSITION).reduce((a, b) => a + b)).toBe(112);
  });

  it('sin nombres comerciales ni platos del juego de referencia', () => {
    const text = JSON.stringify([fuenteContent, cardTexts]);
    expect(text).not.toMatch(/sushi[\s-]*go|gamewright|sashimi|wasabi|dumpling|pudding|pud[ií]n|chopstick|palillos/i);
  });
});

describe('fichas del manual', () => {
  const entriesOf = (language: Language) =>
    fuenteContent[language].manual.flatMap((s) => s.entries ?? []);
  const KINDS = Object.keys(DECK_COMPOSITION).sort();

  it.each(['es', 'en'] as const)('%s: las 9 cartas tienen dibujo y no hay ids ajenos (R5)', (language) => {
    const entries = entriesOf(language);
    expect([...new Set(entries.flatMap((e) => e.icons))].sort()).toEqual(KINDS);
    const used = entries.flatMap((e) => [
      ...e.icons,
      ...(e.examples ?? []).flatMap((x) => [...x.icons]),
    ]);
    expect(used.filter((id) => !KINDS.includes(id))).toEqual([]);
  });

  it('mismos dibujos, ejemplos y números en los dos idiomas', () => {
    const shape = (language: Language) =>
      entriesOf(language).map((e) => ({
        icons: e.icons,
        numbers: numbers(e.text),
        examples: (e.examples ?? []).map((x) => ({
          icons: x.icons,
          numbers: numbers(x.result.replace('−', '-')),
        })),
      }));
    expect(shape('en')).toEqual(shape('es'));
  });

  /** Lo que dan las reglas para las cartas dibujadas, según la ficha en la que están. */
  function compute(first: CardKind, icons: readonly string[]): number | number[] {
    const table = icons.map((kind, id) => ({ id, kind: kind as CardKind }));
    const score = scoreTables(['a', 'b'], { a: table, b: [] }).a!;
    if (first === 'nigiri') return score.points.nigiri;
    if (first === 'maki2') return makiPieces(table);
    if (first === 'ginger') return score.points.ginger;
    // R23: los dos casos, sin premio (otra persona tiene más) y con él (más que nadie).
    if (first === 'mochi') {
      const n = icons.length;
      return [mochiPoints([n, n + 1])[0]!, mochiPoints([n, 0])[0]!];
    }
    return score.roundPoints;
  }

  it.each(['es', 'en'] as const)('%s: cada ejemplo da lo que dicen las reglas (R13 a R23)', (language) => {
    const got: string[] = [];
    const want: string[] = [];
    for (const entry of entriesOf(language)) {
      for (const example of entry.examples ?? []) {
        const label = `${entry.name} [${example.icons.join(' ')}]`;
        got.push(`${label} = ${example.result.replace('−', '-').match(/-?\d+/g)?.join()}`);
        want.push(`${label} = ${compute(entry.icons[0] as CardKind, example.icons)}`);
      }
    }
    expect(got.length).toBeGreaterThan(0);
    expect(got).toEqual(want);
  });
});

describe('cardTexts', () => {
  it.each(['es', 'en'] as const)('%s: las 9 cartas, con nombre y regla de menos de 65 caracteres', (language) => {
    const texts = cardTexts[language];
    expect(Object.keys(texts).sort()).toEqual(Object.keys(DECK_COMPOSITION).sort());
    for (const [kind, { name, rule }] of Object.entries(texts)) {
      expect(name.trim(), kind).not.toBe('');
      expect(rule, kind).toMatch(/\.$/);
      expect(rule.length, `${kind}: "${rule}"`).toBeLessThan(65);
    }
    expect(new Set(Object.values(texts).map((t) => t.name)).size).toBe(9);
  });

  it('los números de cada regla coinciden en los dos idiomas', () => {
    for (const kind of Object.keys(DECK_COMPOSITION) as CardKind[]) {
      expect(numbers(cardTexts.en[kind].rule), kind).toEqual(numbers(cardTexts.es[kind].rule));
    }
  });
});
