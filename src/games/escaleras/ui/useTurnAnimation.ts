import type { LaddersEvent } from '..';
import { useLogAnimation } from '../../../components/useLogAnimation';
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

export function useTurnAnimation(log: readonly LaddersEvent[]): Frame | null {
  return useLogAnimation(log, framesFor);
}
