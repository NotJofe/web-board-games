import type { CSSProperties, ReactNode } from 'react';
import type { GlassColor } from '..';
import styles from './GlassPiece.module.css';

export type PieceId = GlassColor | 'key';

/** Cada color lleva un símbolo propio, para distinguirlo sin ver colores. */
const SYMBOLS: Readonly<Record<PieceId, ReactNode>> = {
  // Sol.
  amber: (
    <>
      <circle cx="20" cy="20" r="6" />
      <path
        className={styles.line}
        d="M20 8v3.5M20 28.5V32M8 20h3.5M28.5 20H32M11.5 11.5L14 14M26 26l2.500 2.5M28.500 11.500L26 14M14 26l-2.500 2.5"
      />
    </>
  ),
  // Hoja.
  emerald: (
    <>
      <path d="M31 9C17 9 10 16 12 27c12 3 20-4 19-18z" />
      <path className={styles.line} d="M8 32l6-6" />
    </>
  ),
  // Luna.
  amethyst: <path d="M23 8A12.5 12.500 0 1 0 32 27A10 10 0 0 1 23 8z" />,
  // Corazón.
  quartz: <path d="M20 32L10.500 22C5 15 13.500 6.500 20 14C26.500 6.500 35 15 29.500 22z" />,
  // Anillo.
  pearl: (
    <>
      <circle className={styles.ring} cx="20" cy="20" r="9.500" />
      <circle cx="20" cy="20" r="3" />
    </>
  ),
  key: (
    <>
      <circle className={styles.ring} cx="14" cy="20" r="6" />
      <path className={styles.ring} d="M20 20h14M28 20v7M33.500 20v5" />
    </>
  ),
};

interface GlassPieceProps {
  id: PieceId;
  /**
   * `lit`: vidrio; `dim`: casilla del ventanal sin montar; `ghost`: dónde caería.
   */
  look?: 'lit' | 'dim' | 'ghost';
  className?: string | undefined;
}

/** Un vidrio emplomado. Es decorativo: quien lo usa pone el nombre en texto. */
export function GlassPiece({ id, look = 'lit', className }: GlassPieceProps) {
  const style = {
    '--glass': id === 'key' ? 'var(--palette-sand)' : `var(--glass-${id})`,
    '--mark': id === 'emerald' || id === 'amethyst' ? 'white' : 'var(--palette-ink)',
  } as CSSProperties;
  return (
    <svg
      className={[styles.piece, styles[look], className].filter(Boolean).join(' ')}
      style={style}
      viewBox="0 0 40 40"
      aria-hidden="true"
      focusable="false"
      data-glass={id}
    >
      <path className={styles.body} d="M8 2h24l6 6v24l-6 6H8l-6-6V8z" />
      <path className={styles.shine} d="M5 9l4-4h15L5 24z" />
      <path className={styles.shade} d="M35 16v15l-4 4H16z" />
      <g className={styles.symbol}>{SYMBOLS[id]}</g>
    </svg>
  );
}
