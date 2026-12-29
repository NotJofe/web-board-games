import { useCallback, useEffect, useMemo, useRef, type KeyboardEvent } from 'react';

/** Tras una pulsación, se ignoran otras este tiempo para que un doble toque no juegue dos. */
const PRESS_LOCK_MS = 400;

/** Para `onKeyDown`: dejar Enter apretado no debe jugar sin parar. */
export const ignoreRepeat = (event: KeyboardEvent) => {
  if (event.repeat) event.preventDefault();
};

/** `hold` cierra el paso durante un momento; `locked` dice si sigue cerrado. */
export function usePressLock() {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current);
      timer.current = null;
    },
    [],
  );
  const locked = useCallback(() => timer.current !== null, []);
  const hold = useCallback(() => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = setTimeout(() => (timer.current = null), PRESS_LOCK_MS);
  }, []);
  return useMemo(() => ({ locked, hold }), [locked, hold]);
}
