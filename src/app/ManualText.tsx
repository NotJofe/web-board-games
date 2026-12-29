import type { GameContent } from '../games/registry';
import styles from './app.module.css';

export function ManualText({ content }: { content: GameContent }) {
  return (
    <>
      <h2 className={styles.subtitle}>Objetivo</h2>
      <p>{content.goal}</p>
      {content.manual.map((section) => (
        <section key={section.title}>
          <h2 className={styles.subtitle}>{section.title}</h2>
          {section.paragraphs.map((paragraph, index) => (
            <p key={index}>{paragraph}</p>
          ))}
        </section>
      ))}
    </>
  );
}
