import { afterEach, describe, expect, it, vi } from 'vitest';
import { LANGUAGES, joinNames } from '..';
import { initialLanguage, saveLanguage } from '../language';

const KEY = 'web-juegos:language';
const browser = (value: string) =>
  vi.spyOn(navigator, 'language', 'get').mockReturnValue(value);
const broken = () => {
  throw new Error('sin almacenamiento');
};

afterEach(() => vi.restoreAllMocks());

describe('idioma inicial: guardado > navegador', () => {
  it.each([
    ['es', 'es'],
    ['es-MX', 'es'],
    ['es-ES', 'es'],
    ['ES-ar', 'es'],
    ['en', 'en'],
    ['en-US', 'en'],
    ['fr', 'en'],
    ['pt-BR', 'en'],
    ['', 'en'],
  ])('sin nada guardado, navegador "%s" -> %s', (locale, expected) => {
    browser(locale);
    expect(initialLanguage()).toBe(expected);
  });

  it.each([
    ['es', 'en-US'],
    ['en', 'es-MX'],
  ])('lo guardado (%s) gana al navegador (%s)', (saved, locale) => {
    browser(locale);
    localStorage.setItem(KEY, saved);
    expect(initialLanguage()).toBe(saved);
  });

  it.each(['fr', 'EN', 'en-US', '"en"', '', 'null'])(
    'un valor guardado inválido (%j) se ignora y vale el navegador',
    (saved) => {
      localStorage.setItem(KEY, saved);
      browser('es');
      expect(initialLanguage()).toBe('es');
      browser('fr');
      expect(initialLanguage()).toBe('en');
    },
  );

  it('si localStorage falla al leer, vale el navegador; al guardar, no lanza', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(broken);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(broken);
    browser('es-CL');
    expect(initialLanguage()).toBe('es');
    browser('de');
    expect(initialLanguage()).toBe('en');
    expect(() => saveLanguage('en')).not.toThrow();
  });

  it.each(LANGUAGES)('saveLanguage("%s") se recupera', (language) => {
    browser(language === 'es' ? 'en' : 'es');
    saveLanguage(language);
    expect(initialLanguage()).toBe(language);
  });
});

it.each([
  [['Ana'], 'Ana', 'Ana'],
  [['Ana', 'Beto'], 'Ana y Beto', 'Ana and Beto'],
  [['Ana', 'Beto', 'Caro'], 'Ana, Beto y Caro', 'Ana, Beto and Caro'],
])('joinNames(%j)', (names, es, en) => {
  expect(joinNames('es', names)).toBe(es);
  expect(joinNames('en', names)).toBe(en);
});
