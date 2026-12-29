import { useEffect, useRef, type ReactNode } from 'react';
import styles from './app.module.css';

/** Título de una pantalla. Recibe el foco al aparecer, para teclado y lectores de pantalla. */
export function ScreenTitle({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <h1 ref={ref} tabIndex={-1} className={styles.title}>
      {children}
    </h1>
  );
}
