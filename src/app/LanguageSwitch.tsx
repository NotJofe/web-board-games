import { LANGUAGES, useLanguage, type Localized } from '../i18n';
import styles from './LanguageSwitch.module.css';
import { useTexts } from './texts';

/** Cada idioma se ofrece con su propio nombre, se lea en el idioma que se lea. */
const NAMES: Localized<string> = { es: 'Español', en: 'English' };

/** Pensado para ir sobre el fondo oscuro de la página. */
export function LanguageSwitch({ className }: { className?: string | undefined }) {
  const { language, setLanguage } = useLanguage();
  const t = useTexts();
  return (
    <div
      className={[styles.switch, className].filter(Boolean).join(' ')}
      role="group"
      aria-label={t.languageLabel}
    >
      {LANGUAGES.map((option) => (
        <button
          key={option}
          type="button"
          lang={option}
          className={styles.option}
          aria-pressed={option === language}
          onClick={() => setLanguage(option)}
        >
          <span className={styles.check} aria-hidden="true">
            ✓
          </span>
          {NAMES[option]}
        </button>
      ))}
    </div>
  );
}
