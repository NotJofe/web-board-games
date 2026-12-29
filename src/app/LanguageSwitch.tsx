import { useLanguage } from '../i18n';
import styles from './LanguageSwitch.module.css';
import { useTexts } from './texts';

function SpanishFlag() {
  return (
    <svg className={styles.flag} viewBox="0 0 30 20" aria-hidden="true" focusable="false">
      <path className={styles.red} d="M0 0h30v20H0z" />
      <path className={styles.yellow} d="M0 5h30v10H0z" />
      <path className={styles.red} d="M7 7.5h5v3a2.5 2.5 0 0 1-5 0z" />
    </svg>
  );
}

function BritishFlag() {
  return (
    <svg className={styles.flag} viewBox="0 0 30 20" aria-hidden="true" focusable="false">
      <path className={styles.blue} d="M0 0h30v20H0z" />
      <path className={styles.whiteLine} strokeWidth="4.5" d="M0 0l30 20M30 0L0 20" />
      <path className={styles.redLine} strokeWidth="1.8" d="M0 0l30 20M30 0L0 20" />
      <path className={styles.whiteLine} strokeWidth="6.5" d="M15 0v20M0 10h30" />
      <path className={styles.redLine} strokeWidth="4" d="M15 0v20M0 10h30" />
    </svg>
  );
}

/** Interruptor ES | EN: activado es inglés. Pensado para el fondo oscuro de la página. */
export function LanguageSwitch({ className }: { className?: string | undefined }) {
  const { language, setLanguage } = useLanguage();
  const t = useTexts();
  const english = language === 'en';
  return (
    <button
      type="button"
      role="switch"
      aria-checked={english}
      aria-label={t.languageSwitch}
      className={[styles.switch, className].filter(Boolean).join(' ')}
      onClick={() => setLanguage(english ? 'es' : 'en')}
    >
      <span className={styles.thumb} aria-hidden="true" />
      <span className={styles.side} data-active={!english}>
        <SpanishFlag />
        ES
      </span>
      <span className={styles.side} data-active={english}>
        <BritishFlag />
        EN
      </span>
    </button>
  );
}
