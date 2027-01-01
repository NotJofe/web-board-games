// Textos de Vitral. Las citas (R#) son de docs/juegos/vitral.md.
import { describe, expect, it } from 'vitest';
import type { Seat } from '../../../engine';
import type { Language } from '../../../i18n';
import type { GameContent } from '../../registry';
import { vitralGame } from '..';
import { describeVitralEvent, glassTexts, partTexts, vitralContent } from '../content';
import type { VitralEvent } from '../types';
import { colOf, colorAt, glass, ORDER, PENALTY, seeded } from './helpers';

const seats: Seat[] = ['Ana', 'Beto', 'Caro', 'Dani'].map((name, i) => ({ id: `p${i + 1}`, name, kind: 'human' }));
const say = (event: VitralEvent, language: Language) => describeVitralEvent(event, seats, language);
const LANGUAGES = ['es', 'en'] as const;

const took = (over: Partial<Extract<VitralEvent, { type: 'took' }>>): VitralEvent => ({
  type: 'took', player: 'p1', source: 1, color: 'emerald', count: 3, row: 2, placed: 3,
  broken: 0, discarded: 0, key: false, leftovers: glass(), ...over,
});

const EVENTS: [string, VitralEvent, string[]][] = [
  ['took a una fila', took({}), ['Ana', '3']],
  ['took repartido', took({ count: 6, placed: 1, broken: 3, discarded: 2, row: 4 }), ['Ana', '6', '1', '3', '2', '5']],
  ['took del mesón con llave', took({ source: 'center', key: true }), ['Ana', '3']],
  ['took al cajón', took({ row: null, placed: 0, broken: 3 }), ['Ana', '3']],
  ['took directo al horno', took({ row: null, placed: 0, broken: 0, discarded: 3 }), ['Ana', '3']],
  ['tiled', { type: 'tiled', player: 'p2', row: 2, col: 3, color: 'amethyst', h: 2, v: 3, points: 5 }, ['Beto', '3', '4', '5']],
  ['roundScored', { type: 'roundScored', player: 'p3', round: 4, gained: 7, penalty: 2, score: 19 }, ['Caro', '4', '7', '2', '19']],
  ['roundScored sin nada', { type: 'roundScored', player: 'p3', round: 1, gained: 0, penalty: 0, score: 0 }, ['Caro', '1', '0']],
  ['roundStarted', { type: 'roundStarted', round: 3, starter: 'p4', trays: [], refilled: false }, ['Dani', '3']],
  ['roundStarted con horno', { type: 'roundStarted', round: 5, starter: 'p1', trays: [], refilled: true }, ['Ana', '5']],
  ['bonus', { type: 'bonus', player: 'p1', rows: 1, columns: 2, colors: 3, points: 46, score: 99 }, ['Ana', '1', '2', '3', '46', '99']],
  ['bonus sin nada', { type: 'bonus', player: 'p2', rows: 0, columns: 0, colors: 0, points: 0, score: 12 }, ['Beto', '12']],
  ['gameEnded row', { type: 'gameEnded', reason: 'row' }, []],
  ['gameEnded roundLimit', { type: 'gameEnded', reason: 'roundLimit' }, ['10']],
  ['gameEnded noGlass', { type: 'gameEnded', reason: 'noGlass' }, []],
];

describe('describeVitralEvent (R39)', () => {
  it.each(EVENTS)('%s: es y en, con sus datos, sin ids internos', (_name, event, parts) => {
    const texts = LANGUAGES.map((language) => say(event, language));
    expect(texts[0]).not.toBe(texts[1]);
    for (const text of texts) {
      expect(text).toMatch(/\.$/);
      expect(text).not.toMatch(/\bp\d\b|undefined|NaN|null|\[object/);
      const found: string[] = text.match(/[A-Za-z]+|\d+/g) ?? [];
      for (const part of parts) expect(found, `"${text}" sin ${part}`).toContain(part);
    }
  });

  it('distingue las tres causas del final', () => {
    for (const language of LANGUAGES) {
      expect(new Set(EVENTS.slice(-3).map(([, e]) => say(e, language))).size).toBe(3);
    }
  });

  it('todas las entradas de partidas reales se describen en los dos idiomas', () => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 6; seed++) {
      const random = seeded(seed);
      let state = vitralGame.setup(['p1', 'p2', 'p3', 'p4'].slice(0, 2 + (seed % 3)), seed);
      while (!vitralGame.result(state)) {
        const legal = vitralGame.legalMoves(state, state.current!);
        const rows = legal.filter((m) => m.row !== null);
        const pool = rows.length ? rows : legal;
        state = vitralGame.applyMove(state, state.current!, pool[Math.floor(random() * pool.length)]!);
      }
      for (const event of state.log) {
        seen.add(event.type);
        for (const language of LANGUAGES) {
          expect(say(event, language), JSON.stringify(event)).not.toMatch(/\bp\d\b|undefined|NaN|null/);
        }
      }
    }
    expect([...seen].sort()).toEqual(['bonus', 'gameEnded', 'roundScored', 'roundStarted', 'tiled', 'took']);
  });
});

const all = (content: GameContent) => [
  content.name, content.description, content.goal,
  ...content.manual.flatMap((s) => [
    s.title,
    ...s.paragraphs,
    ...(s.entries ?? []).flatMap((e) => [`${e.name}: ${e.text}`, ...(e.examples ?? []).map((x) => x.result)]),
  ]),
];

describe('manual', () => {
  const { es, en } = vitralContent;

  it('misma estructura en los dos idiomas', () => {
    const shape = (c: GameContent) =>
      c.manual.map((s) => [
        s.paragraphs.length,
        (s.entries ?? []).map((e) => [e.icons, (e.examples ?? []).map((x) => x.icons)]),
      ]);
    expect(shape(en)).toEqual(shape(es));
  });

  it('mismos números en cada texto', () => {
    const numbers = (t: string) => String((t.match(/\d+/g) ?? []).sort());
    const b = all(en);
    // "2 to 4" / "Two to five" pueden ir en letras en un solo idioma.
    const different = all(es).flatMap((t, i) => (numbers(t) === numbers(b[i]!) ? [] : [[t, b[i]]]));
    expect(different.filter(([a]) => !a!.startsWith('Juegan de'))).toEqual([]);
  });

  it.each(LANGUAGES)('%s: las cifras de las reglas (R1, R3, R8, R10, R29, R30)', (language) => {
    const text = all(vitralContent[language]).join('\n');
    const must =
      language === 'es'
        ? [/de 2 a 4 personas/i, /5 con 2 personas, 7 con 3 y 9 con 4/, /hasta 4 vidrios/, /5 filas/, /7 huecos/,
           /1 y el 2 restan 1.*3, el 4 y el 5 restan 2.*6 y el 7 restan 3.*14/, /ronda 10/,
           /2 puntos por cada fila.*7 por cada columna.*10 por cada color/, /más filas completas/]
        : [/two to four people/i, /5 trays with 2 people, 7 with 3 and 9 with 4/, /up to 4 pieces/, /5 rows/, /7 slots/,
           /1 and 2 cost 1.*3, 4 and 5 cost 2.*6 and 7 cost 3.*14/, /round 10/,
           /2 points for each complete horizontal row.*7 for each complete column.*10 for each color/, /more complete rows/];
    for (const pattern of must) expect(text).toMatch(pattern);
    expect(PENALTY[7]).toBe(14);
  });

  /** Puntos de la tira que forman los dibujos: seguidos en una fila o en una columna (R9, R24). */
  function run(icons: readonly string[]): number {
    const [first] = icons;
    for (let r = 0; r < 5; r++) {
      const c = colOf(r, first as (typeof ORDER)[number]);
      if (icons.every((id, i) => c + i < 5 && colorAt(r, c + i) === id)) return icons.length;
    }
    for (let c = 0; c < 5; c++) {
      for (let r = 0; r + icons.length <= 5; r++) {
        if (icons.every((id, i) => colorAt(r + i, c) === id)) return icons.length;
      }
    }
    throw new Error(`no hay tira ${icons.join(' ')} en el ventanal`);
  }

  it.each(LANGUAGES)('%s: cada ejemplo existe en el ventanal y da su cifra (R24)', (language) => {
    let examples = 0;
    for (const entry of vitralContent[language].manual.flatMap((s) => s.entries ?? [])) {
      for (const example of entry.examples ?? []) {
        examples++;
        expect(Number(example.result.match(/\d+/)![0]), `${entry.name} ${example.icons.join(' ')}`).toBe(run(example.icons));
      }
    }
    expect(examples).toBeGreaterThanOrEqual(4);
  });

  it.each(LANGUAGES)('%s: los iconos son vidrios o la llave, y hay nombres de todos', (language) => {
    const ids = [...ORDER, 'key'] as string[];
    const used = vitralContent[language].manual
      .flatMap((s) => s.entries ?? [])
      .flatMap((e) => [...e.icons, ...(e.examples ?? []).flatMap((x) => [...x.icons])]);
    expect(used.length).toBeGreaterThan(0);
    expect(used.filter((id) => !ids.includes(id))).toEqual([]);
    expect(Object.keys(glassTexts[language]).sort()).toEqual([...ids].sort());
    for (const { name, plural } of Object.values(glassTexts[language])) {
      expect(name.trim() && plural.trim()).toBeTruthy();
    }
    for (const name of Object.values(partTexts[language])) expect(name.trim()).not.toBe('');
  });
});

