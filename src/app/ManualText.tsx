import type { AnyGameModule, ManualEntry } from '../games/registry';
import { useLanguage } from '../i18n';
import styles from './app.module.css';
import manual from './ManualText.module.css';
import { useTexts } from './texts';

export function ManualText({ game }: { game: AnyGameModule }) {
  const { language } = useLanguage();
  const t = useTexts();
  const content = game.content[language];
  return (
    <>
      <h2 className={styles.subtitle}>{t.manual.goal}</h2>
      <p>{content.goal}</p>
      {content.manual.map((section) => (
        <section key={section.title}>
          <h2 className={styles.subtitle}>{section.title}</h2>
          {section.paragraphs.map((paragraph, index) => (
            <p key={index}>{paragraph}</p>
          ))}
          {section.entries && (
            <Entries entries={section.entries} game={game} />
          )}
        </section>
      ))}
    </>
  );
}

/** Fichas ilustradas: dibujo junto al nombre, texto y ejemplos dibujados como una cuenta. */
function Entries({
  entries,
  game,
}: {
  entries: readonly ManualEntry[];
  game: AnyGameModule;
}) {
  const t = useTexts();
  const { language } = useLanguage();
  const Icon = game.ManualIcon;
  /** Nombre de cada dibujo, para leer los ejemplos en voz alta. */
  const nameOf = (id: string) => game.manualIconName?.(id, language) ?? id;
  /** "2 Nigiri + 1 Salsa de soja". */
  const spoken = (icons: readonly string[]) => {
    const counts = new Map<string, number>();
    for (const id of icons) counts.set(nameOf(id), (counts.get(nameOf(id)) ?? 0) + 1);
    return [...counts].map(([name, count]) => `${count} ${name}`).join(' + ');
  };
  const drawings = (icons: readonly string[], className: string | undefined) =>
    Icon &&
    icons.map((id, index) => (
      <span key={index} className={className}>
        <Icon id={id} />
      </span>
    ));

  return (
    <ul className={manual.entries}>
      {entries.map((entry) => (
        <li key={entry.name} className={manual.entry}>
          <div className={manual.head}>
            <span className={manual.plates} aria-hidden="true">
              {drawings(entry.icons, manual.plate)}
            </span>
            <h3 className={manual.name}>{entry.name}</h3>
          </div>
          <p className={manual.text}>{entry.text}</p>
          {entry.examples?.map((example, index) => (
            <p key={index} className={manual.tray}>
              <span className={manual.srOnly}>
                {t.manual.example(spoken(example.icons), example.result)}
              </span>
              <span className={manual.sum} aria-hidden="true">
                {drawings(example.icons, manual.small)}
                <span className={manual.equals}>
                  = <strong className={manual.result}>{example.result}</strong>
                </span>
              </span>
            </p>
          ))}
        </li>
      ))}
    </ul>
  );
}
