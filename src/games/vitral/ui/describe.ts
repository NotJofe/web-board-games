import type { Glass, GlassColor, GlassSource } from '..';
import { useLanguage } from '../../../i18n';
import { glassTexts, partTexts } from '../content';
import { useVitralTexts } from './texts';

/** Nombres de vidrios y lugares tal como se escriben en pantalla. */
export function useNames() {
  const { language } = useLanguage();
  const t = useVitralTexts();
  const glass = glassTexts[language];
  return {
    glass,
    parts: partTexts[language],
    /** "2 ámbares" / "2 amber pieces". */
    amount: (color: GlassColor, count: number) => {
      // En inglés el color no va solo: "2 amber pieces".
      const name =
        language === 'en'
          ? `${glass[color].name} ${count === 1 ? 'piece' : 'pieces'}`
          : count === 1
            ? glass[color].name
            : glass[color].plural;
      return `${count} ${name.toLocaleLowerCase(language)}`;
    },
    source: (source: GlassSource) =>
      source === 'center' ? t.fromCenter : t.fromTray(source + 1),
  };
}

export function glassTotal(glass: Glass): number {
  return Object.values(glass).reduce((sum, count) => sum + count, 0);
}
