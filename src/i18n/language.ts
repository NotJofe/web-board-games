/** Idiomas de la web. Agregar uno obliga a completar todos los textos. */
export const LANGUAGES = ['es', 'en'] as const;
export type Language = (typeof LANGUAGES)[number];
export type Localized<T> = Readonly<Record<Language, T>>;

const KEY = 'web-juegos:language';

const isLanguage = (value: unknown): value is Language =>
  (LANGUAGES as readonly unknown[]).includes(value);

/** El que eligió la persona o, si no eligió, el del navegador: español o, para el resto, inglés. */
export function initialLanguage(): Language {
  try {
    const saved = localStorage.getItem(KEY);
    if (isLanguage(saved)) return saved;
  } catch {
    // Sin almacenamiento disponible se usa el del navegador.
  }
  return navigator.language.toLowerCase().startsWith('es') ? 'es' : 'en';
}

export function saveLanguage(language: Language): void {
  try {
    localStorage.setItem(KEY, language);
  } catch {
    // Se mantiene hasta cerrar la página.
  }
}

/** "Ana, Beto y Caro" / "Ana, Beto and Caro". */
export function joinNames(language: Language, names: readonly string[]): string {
  // `en-GB` no pone coma antes de "and".
  return new Intl.ListFormat(language === 'en' ? 'en-GB' : 'es').format(names);
}
