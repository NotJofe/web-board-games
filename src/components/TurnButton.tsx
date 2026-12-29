import type { ComponentProps, CSSProperties } from 'react';
import { Button } from './Button';
import { markerFor } from './markers';
import styles from './TurnButton.module.css';

type TurnButtonProps = Omit<ComponentProps<typeof Button>, 'variant'> & {
  /** Puesto (posición en `seats`) de quien tiene el turno; `null` si no hay turno. */
  seatIndex: number | null;
};

/**
 * Botón con el color y la forma del puesto en turno. Elevado si se puede pulsar y hundido si
 * no, sin perder el color.
 */
export function TurnButton({ seatIndex, className, style, children, ...props }: TurnButtonProps) {
  const marker = seatIndex === null ? null : markerFor(seatIndex);
  return (
    <Button
      {...props}
      className={[marker && styles.turn, className].filter(Boolean).join(' ')}
      style={
        marker
          ? ({ '--seat': marker.color, '--on-seat': marker.onColor, ...style } as CSSProperties)
          : style
      }
      data-seat={seatIndex ?? undefined}
    >
      {marker && (
        <svg className={styles.shape} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d={marker.path} />
        </svg>
      )}
      {children}
    </Button>
  );
}
