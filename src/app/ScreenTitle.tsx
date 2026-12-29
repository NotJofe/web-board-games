import { useEffect, useRef, type ReactNode } from 'react';
import styles from './app.module.css';

/** Título de una pantalla. Recibe el foco al aparecer, para teclado y lectores de pantalla. */
export function ScreenTitle({
  children,
  className = styles.title,
  focusOnMount = true,
}: {
  children: ReactNode;
  className?: string | undefined;
  focusOnMount?: boolean;
}) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focusOnMount) ref.current?.focus();
  }, [focusOnMount]);
  return (
    <h1 ref={ref} tabIndex={-1} className={className}>
      {children}
    </h1>
  );
}
