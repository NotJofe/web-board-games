import { useEffect, useState } from 'react';
import { prefersReducedMotion } from './reducedMotion';

/**
 * Anima las entradas de `log` que llegan después de montar; el historial no se repite.
 * `framesFor` convierte las entradas nuevas en pasos y debe ser siempre la misma función.
 * Devuelve el paso en curso, o `null` si hay que dibujar lo que dice la vista.
 */
export function useLogAnimation<Entry, Frame extends { ms: number }>(
  log: readonly Entry[],
  framesFor: (events: readonly Entry[]) => Frame[],
): Frame | null {
  const [state, setState] = useState(() => ({
    seen: log.length,
    frames: [] as Frame[],
    index: 0,
  }));

  // Ajuste durante el render: así la posición final no se ve antes de empezar. Una jugada
  // nueva reemplaza la animación anterior, que queda ya en su posición real.
  if (log.length !== state.seen) {
    const frames = prefersReducedMotion() ? [] : framesFor(log.slice(state.seen));
    setState({ seen: log.length, frames, index: 0 });
  }

  const frame = state.frames[state.index] ?? null;

  useEffect(() => {
    if (!frame) return;
    const timer = setTimeout(
      () => setState((current) => ({ ...current, index: current.index + 1 })),
      frame.ms,
    );
    return () => clearTimeout(timer);
  }, [frame]);

  return frame;
}
