import type { ReactNode } from 'react';
import type { CardKind } from '..';
import styles from './DishIcon.module.css';

/** Pieza alargada y rebozada, en diagonal: es la misma en las dos tempuras, en espejo. */
const BATTER =
  'M8 42c-5-1-4-6 0-7-2-4 2-8 5-6-1-4 3-8 7-6-1-4 3-7 7-5-1-4 5-7 8-3 3-2 7 1 5 4 3 2 1 7-3 6 1 4-3 8-6 6 0 4-4 8-8 5-1 4-6 7-9 4-2 4-6 4-6 2z';
const MIRROR = 'matrix(-1 0 0 1 48 0)';

/** Maki visto un poco desde arriba: el costado de alga lo separa de unos ojos. */
const roll = (x: number, y: number, filling: string | undefined) => (
  <g>
    <path className={styles.nori} d={`M${x - 10} ${y}v5a10 8 0 0 0 20 0v-5z`} />
    <ellipse className={styles.nori} cx={x} cy={y} rx="10" ry="8" />
    <ellipse className={styles.rice} cx={x} cy={y} rx="6.5" ry="5" />
    <ellipse className={filling} cx={x} cy={y} rx="3" ry="2.5" />
  </g>
);

const DRAWINGS: Record<CardKind, () => ReactNode> = {
  nigiri: () => (
    <>
      <path className={styles.rice} d="M8 30c0-5 4-7 9-7h15c5 0 8 2 8 7 0 6-5 9-11 9H19c-7 0-11-3-11-9z" />
      <path className={styles.fish} d="M5 27c2-9 11-15 22-15 9 0 16 4 16 10 0 4-4 6-8 5-9-3-17-2-24 2-4 2-7 1-6-2z" />
      <path className={styles.stripe} d="M16 17l-4 9M25 14l-4 11M34 15l-3 10" />
    </>
  ),
  soySauce: () => (
    <>
      <path className={styles.cap} d="M18 4h12v8H18z" />
      <path className={styles.glass} d="M20 12h8v5c6 3 9 7 9 13v10c0 3-2 4-4 4H15c-2 0-4-1-4-4V30c0-6 3-10 9-13z" />
      <path className={styles.paper} d="M11 28h26v10H11z" />
      <path className={styles.sauce} d="M24 29c3 3 4 4 4 5.500a4 2.800 0 0 1-8 0c0-1.500 1-2.500 4-5.500z" />
    </>
  ),
  maki2: () => (
    <>
      {roll(15, 13, styles.fish)}
      {roll(32, 30, styles.green)}
    </>
  ),
  maki3: () => (
    <>
      {roll(24, 10, styles.green)}
      {roll(13, 29, styles.fish)}
      {roll(35, 29, styles.egg)}
    </>
  ),
  // Cada tempura lleva media rueda: el langostino a la derecha y la verdura a la izquierda.
  shrimpTempura: () => (
    <>
      <path className={styles.tail} d="M32 14l-1-11 6 6 8-5-3 9 5 4-10 2z" />
      <path className={styles.batter} d={BATTER} />
      <path className={styles.crumb} d="M13 36l3 2M20 29l3 2M27 22l3 2" />
      <path className={styles.half} d="M46 31a8 8 0 0 0 0 16z" />
    </>
  ),
  vegetableTempura: () => (
    <>
      <g transform={MIRROR}>
        <path className={styles.green} d="M30 18c0-9 5-14 14-15 1 9-3 15-10 18z" />
        <path className={styles.thin} d="M34 16l7-9" />
        <path className={styles.batter} d={BATTER} />
        <path className={styles.pepper} d="M13 37l5-4M22 29l5-4" />
      </g>
      <path className={styles.half} d="M2 31a8 8 0 0 1 0 16z" />
    </>
  ),
  ginger: () => (
    <>
      <path className={styles.green} d="M3 38c10-7 32-7 42 0-10 8-32 8-42 0z" />
      <path className={styles.gingerDark} d="M6 33c-2-7 3-13 9-12 3-5 11-4 12 2 4 7-2 14-9 13-4 2-10 1-12-3z" />
      <path className={styles.ginger} d="M20 36c-4-6-1-13 5-14 1-6 10-8 13-2 6 1 8 9 3 13-3 6-16 8-21 3z" />
      <path className={styles.gingerDark} d="M13 26c-3-8 1-16 8-16 4-5 12-3 12 3 3 5-1 11-7 10-4 4-10 5-13 3z" />
      <path className={styles.thin} d="M17 21c2-5 6-7 11-7M26 31c2-4 6-6 11-4M11 31c1-3 3-4 5-4" />
    </>
  ),
  pufferfish: () => (
    <>
      <path className={styles.tail} d="M33 24l12-8c-2 5-2 11 0 16z" />
      <path
        className={styles.puffer}
        d="M21 4l4 6 7-4v8l8 1-5 6 5 4-5 4 4 7-8 0 0 8-7-4-4 7-4-7-7 4 1-8-8-1 5-6-6-4 6-4-4-7 8 0v-8l6 4z"
      />
      <path className={styles.tail} d="M22 24c6-3 11-1 12 4-5 3-10 2-12-4z" />
      <path className={styles.thin} d="M12 19l3-2 1 3M22 15l3-2 1 3M13 29l3-2 1 3M20 34l3-2 1 3M28 19l3-2 1 3" />
    </>
  ),
  mochi: () => (
    <>
      <path className={styles.green} d="M3 37c10-6 32-6 42 0-10 8-32 8-42 0z" />
      <path className={styles.mochiGreen} d="M13 29c0-10 4-18 11-18s11 8 11 18z" />
      <path className={styles.rice} d="M25 37c0-8 3-14 9-14s10 6 10 14c-4 2-15 2-19 0z" />
      <path className={styles.ginger} d="M4 37c0-8 3-14 10-14s9 6 9 14c-4 2-15 2-19 0z" />
      <path className={styles.shine} d="M19 18c1-2 2-3 4-3M9 30c1-2 2-3 4-3M30 30c1-2 2-3 4-3" />
    </>
  ),
};

/** Dibujo decorativo de un plato: el nombre debe ir escrito al lado o en el control. */
export function DishIcon({
  kind,
  className,
  ...place
}: {
  kind: CardKind;
  className?: string;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
}) {
  const Drawing = DRAWINGS[kind];
  return (
    <svg
      {...place}
      className={[styles.icon, className].filter(Boolean).join(' ')}
      viewBox="0 0 48 48"
      aria-hidden="true"
      focusable="false"
      data-dish={kind}
    >
      <Drawing />
    </svg>
  );
}
