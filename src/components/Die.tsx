import { useLanguage, type Localized } from '../i18n';
import styles from './Die.module.css';

const LABELS: Localized<(value: number | null) => string> = {
  es: (value) => (value === null ? 'Dado sin lanzar' : `Dado: ${value}`),
  en: (value) => (value === null ? 'Die not rolled yet' : `Die: ${value}`),
};

/** Puntos de cada cara sobre una rejilla de 3x3 (0 a 8). */
const PIPS: Record<number, readonly number[]> = {
  1: [4],
  2: [2, 6],
  3: [2, 4, 6],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

interface DieProps {
  /** De 1 a 6, o `null` si aún no se lanzó. */
  value: number | null;
  /** Gira al aparecer. Para repetir el giro, cambia la `key`. */
  rolling?: boolean;
}

export function Die({ value, rolling = false }: DieProps) {
  const { language } = useLanguage();
  return (
    <svg
      className={rolling ? `${styles.die} ${styles.rolling}` : styles.die}
      viewBox="0 0 48 48"
      role="img"
      aria-label={LABELS[language](value)}
    >
      <rect className={styles.face} x="2" y="2" width="44" height="44" rx="9" />
      {value === null ? (
        <path className={styles.blank} d="M16 24h16" />
      ) : (
        PIPS[value]?.map((cell) => (
          <circle
            key={cell}
            className={styles.pip}
            cx={12 + (cell % 3) * 12}
            cy={12 + Math.floor(cell / 3) * 12}
            r="4.5"
          />
        ))
      )}
    </svg>
  );
}
