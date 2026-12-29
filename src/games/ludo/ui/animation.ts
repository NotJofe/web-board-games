import { HOME, type LudoEvent } from '..';

/** Clave de una ficha en el dibujo. */
export const tokenKey = (player: string, token: number) => `${player}:${token}`;

export interface LudoFrame {
  ms: number;
  /** El dado gira. */
  rolling?: boolean;
  /** Progreso que se dibuja en lugar del de la vista, por ficha. */
  at: Readonly<Record<string, number>>;
  /** Lo que tarda en deslizarse cada ficha que cambia en este paso. */
  glide: Readonly<Record<string, number>>;
}

// Lo más largo es avanzar 6 y capturar: 710 ms, menos que la pausa de los bots.
const DIE_MS = 220;
const STEP_MS = 75;
const EXIT_MS = 260;
const RETURN_MS = 260;

export function framesFor(events: readonly LudoEvent[]): LudoFrame[] {
  // Si llegaran varias jugadas juntas, solo se anima la última.
  const types = events.map((event) => event.type);
  const start = Math.max(0, types.lastIndexOf('rolled'), types.lastIndexOf('moved'));
  const recent = events.slice(start);
  if (recent[0]?.type === 'rolled') return [{ ms: DIE_MS, rolling: true, at: {}, glide: {} }];

  const moved = recent[0];
  if (moved?.type !== 'moved') return [];
  const captured = recent.flatMap((event) => (event.type === 'captured' ? [event] : []));
  // Las comidas esperan en su casilla hasta que la otra ficha llega.
  const waiting = Object.fromEntries(
    captured.map((event) => [tokenKey(event.player, event.token), event.from]),
  );
  const key = tokenKey(moved.player, moved.token);
  const step = (progress: number, ms: number): LudoFrame => ({
    ms,
    at: { ...waiting, [key]: progress },
    glide: { [key]: ms },
  });

  const frames: LudoFrame[] = [];
  if (moved.from === HOME) frames.push(step(moved.to, EXIT_MS));
  else {
    for (let progress = moved.from + 1; progress <= moved.to; progress++) {
      frames.push(step(progress, STEP_MS));
    }
  }
  if (captured.length > 0) {
    frames.push({
      ms: RETURN_MS,
      at: {},
      glide: Object.fromEntries(Object.keys(waiting).map((token) => [token, RETURN_MS])),
    });
  }
  return frames;
}
