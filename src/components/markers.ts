/** Una forma por puesto (su color es `--color-player-N`), para no distinguir solo por color. */
export const MARKERS = [
  { shape: 'círculo', path: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18z' },
  { shape: 'triángulo', path: 'M12 3L22 21H2z' },
  { shape: 'cuadrado', path: 'M4 4h16v16H4z' },
  { shape: 'rombo', path: 'M12 2l10 10-10 10L2 12z' },
  { shape: 'estrella', path: 'M12 2l3 6.5 7 .8-5.2 4.8 1.4 7L12 17.6 5.8 21.1l1.4-7L2 9.3l7-.8z' },
  { shape: 'cruz', path: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z' },
] as const;

export function markerFor(seatIndex: number) {
  const index = Math.max(0, seatIndex) % MARKERS.length;
  return {
    ...MARKERS[index]!,
    color: `var(--color-player-${index + 1})`,
    onColor: `var(--color-on-player-${index + 1})`,
  };
}
