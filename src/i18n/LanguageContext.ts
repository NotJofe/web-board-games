import { createContext, useContext } from 'react';
import type { Language } from './language';

export interface LanguageSetting {
  language: Language;
  setLanguage(language: Language): void;
}

/** Sin proveedor (por ejemplo, un tablero suelto en una prueba) se usa el español. */
export const LanguageContext = createContext<LanguageSetting>({
  language: 'es',
  setLanguage: () => {},
});

export const useLanguage = () => useContext(LanguageContext);
