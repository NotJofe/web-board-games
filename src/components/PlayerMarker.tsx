import { markerFor } from './markers';
import styles from './PlayerMarker.module.css';

interface PlayerMarkerProps {
  /** Posición del puesto en `seats`, desde 0. */
  seatIndex: number;
}

/** Decorativo: el nombre del jugador debe ir siempre escrito al lado. */
export function PlayerMarker({ seatIndex }: PlayerMarkerProps) {
  const marker = markerFor(seatIndex);
  return (
    <svg
      className={styles.marker}
      style={{ fill: marker.color }}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      data-shape={marker.shape}
    >
      <path d={marker.path} />
    </svg>
  );
}
