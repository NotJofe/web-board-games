import styles from './Footer.module.css';
import { useTexts } from './texts';

const AUTHOR = 'NotJofe';

/** Firma de la web: el autor y el año. */
export function Footer() {
  const t = useTexts();
  return (
    <footer className={styles.footer}>
      <p>
        © 2026{' '}
        <a href={`https://github.com/${AUTHOR}`} aria-label={`${AUTHOR}, ${t.home.profile}`}>
          {AUTHOR}
        </a>
      </p>
    </footer>
  );
}
