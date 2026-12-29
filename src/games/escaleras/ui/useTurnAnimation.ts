import { useEffect, useState } from 'react';
import type { LaddersEvent } from '..';
import { prefersReducedMotion } from '../../../components/reducedMotion';
import type { PlayerId } from '../../../engine';

/** Un paso de la animación: dónde se dibuja la ficha y cuánto dura. */
export interface Frame {
  player: PlayerId;
  square: number;
  ms: number;
  /** Lo que tarda la ficha en deslizarse hasta `square`. */
  glide: number;
}

// En total no pasa de unos 900 ms, menos que la pausa de los bots.
const DIE_MS = 220;
const STEP_MS = 70;
const JUMP_MS = 260;

function framesFor(events: readonly LaddersEvent[]): Frame[] {
  const frames: Frame[] = [];
  // Si llegaran varios lanzamientos juntos, solo se anima el último.
  const start = events.map((event) => event.type).lastIndexOf('rolled');
  for (const event of events.slice(Math.max(0, start))) {
    if (event.type === 'moved' || event.type === 'bounced') {
      if (event.type === 'moved') {
        frames.push({ player: event.player, square: event.from, ms: DIE_MS, glide: 0 });
      }
      const direction = Math.sign(event.to - event.from);
      for (let square = event.from; square !== event.to; ) {
        square += direction;
        frames.push({ player: event.player, square, ms: STEP_MS, glide: STEP_MS });
      }
    } else if (event.type === 'climbed' || event.type === 'slid') {
      frames.push({ player: event.player, square: event.to, ms: JUMP_MS, glide: JUMP_MS });
    }
  }
  return frames;
}

/**
 * Anima las entradas de `log` que llegan después de montar; el historial no se repite.
 * Devuelve el paso en curso, o `null` si hay que dibujar las posiciones de la vista.
 */
export function useTurnAnimation(log: readonly LaddersEvent[]): Frame | null {
  const [state, setState] = useState(() => ({
    seen: log.length,
    frames: [] as Frame[],
    index: 0,
  }));

  // Ajuste durante el render: así la posición final no se ve antes de empezar. Una jugada
  // nueva reemplaza la animación anterior, cuya ficha queda ya en su posición real.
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
