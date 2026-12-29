import type { ComponentProps } from 'react';
import { markerFor } from './markers';
import styles from './Token.module.css';

type TokenProps = ComponentProps<'g'> & {
  /** Posición del puesto en `seats`, desde 0. */
  seatIndex: number;
  /** Centro y lado de la ficha, en unidades del SVG que la contiene. */
  x: number;
  y: number;
  size: number;
};

/** Ficha para dibujar dentro de un SVG: misma forma y color que `PlayerMarker`. */
export function Token({ seatIndex, x, y, size, className, style, ...props }: TokenProps) {
  const marker = markerFor(seatIndex);
  return (
    <g
      {...props}
      className={[styles.token, className].filter(Boolean).join(' ')}
      style={{ ...style, transform: `translate(${x}px, ${y}px)` }}
      data-shape={marker.shape}
    >
      <g style={{ transform: `scale(${size / 24}) translate(-12px, -12px)` }}>
        <path className={styles.edge} d={marker.path} />
        <path className={styles.body} d={marker.path} style={{ fill: marker.color }} />
      </g>
    </g>
  );
}
