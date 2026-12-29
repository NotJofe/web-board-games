import styles from './PlayerMarker.module.css';

/** Una forma y un color por puesto, para no distinguir jugadores solo por el color. */
const MARKERS = [
  { shape: 'círculo', path: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18z' },
  { shape: 'triángulo', path: 'M12 3L22 21H2z' },
  { shape: 'cuadrado', path: 'M4 4h16v16H4z' },
  { shape: 'rombo', path: 'M12 2l10 10-10 10L2 12z' },
  { shape: 'estrella', path: 'M12 2l3 6.5 7 .8-5.2 4.8 1.4 7L12 17.6 5.8 21.1l1.4-7L2 9.3l7-.8z' },
  { shape: 'cruz', path: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z' },
] as const;

interface PlayerMarkerProps {
  /** Posición del puesto en `seats`, desde 0. */
  seatIndex: number;
}

/** Decorativo: el nombre del jugador debe ir siempre escrito al lado. */
export function PlayerMarker({ seatIndex }: PlayerMarkerProps) {
  const index = Math.max(0, seatIndex) % MARKERS.length;
  const marker = MARKERS[index]!;
  return (
    <svg
      className={styles.marker}
      style={{ fill: `var(--color-player-${index + 1})` }}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      data-shape={marker.shape}
    >
      <path d={marker.path} />
    </svg>
  );
}
