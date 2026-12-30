import type { Jump } from '..';
import { anchor, type Point } from './geometry';
import styles from './LaddersBoard.module.css';

/** Dos largueros rectos con peldaños. */
export function Ladder({ jump, width }: { jump: Readonly<Jump>; width: number }) {
  const a = anchor(jump.from, width);
  const b = anchor(jump.to, width);
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  const side = { x: (-(b.y - a.y) / length) * 13, y: ((b.x - a.x) / length) * 13 };
  const at = (t: number, sign: number) =>
    `${a.x + (b.x - a.x) * t + side.x * sign} ${a.y + (b.y - a.y) * t + side.y * sign}`;
  const rungs = Math.max(2, Math.round(length / 44));
  let d = `M${at(0, 1)}L${at(1, 1)}M${at(0, -1)}L${at(1, -1)}`;
  for (let i = 1; i < rungs; i++) d += `M${at(i / rungs, 1)}L${at(i / rungs, -1)}`;
  return (
    <g className={styles.ladder}>
      {/* El borde blanco la separa de lo que cruce por debajo. */}
      <path className={styles.ladderHalo} d={d} />
      <path className={styles.ladderEdge} d={d} />
      <path className={styles.ladderWood} d={d} />
    </g>
  );
}

/** Cuerpo ondulado que se afina hacia la cola, con cabeza, ojos y lengua. */
export function Snake({ jump, width }: { jump: Readonly<Jump>; width: number }) {
  const head = anchor(jump.from, width);
  const tail = anchor(jump.to, width);
  const dx = tail.x - head.x;
  const dy = tail.y - head.y;
  const length = Math.hypot(dx, dy);
  const normal = { x: -dy / length, y: dx / length };
  const waves = Math.max(1, Math.round(length / 200));
  const SAMPLES = 48;
  const spine: Point[] = Array.from({ length: SAMPLES + 1 }, (_, i) => {
    const t = i / SAMPLES;
    const off = Math.sin(t * waves * 2 * Math.PI) * 16 * Math.sin(t * Math.PI) ** 0.5;
    return { x: head.x + dx * t + normal.x * off, y: head.y + dy * t + normal.y * off };
  });
  const edge = (sign: number) =>
    spine.map((point, i) => {
      const previous = spine[Math.max(0, i - 1)]!;
      const next = spine[Math.min(SAMPLES, i + 1)]!;
      const size = Math.hypot(next.x - previous.x, next.y - previous.y);
      const half = (13 * (1 - i / SAMPLES) + 2) * sign;
      return `${point.x - ((next.y - previous.y) / size) * half} ${
        point.y + ((next.x - previous.x) / size) * half
      }`;
    });
  const body = `M${[...edge(1), ...edge(-1).reverse()].join('L')}Z`;
  const line = `M${spine
    .slice(2, -6)
    .map((p) => `${p.x} ${p.y}`)
    .join('L')}`;
  const neck = spine[2]!;
  const angle = (Math.atan2(head.y - neck.y, head.x - neck.x) * 180) / Math.PI;
  return (
    <g>
      <path className={styles.snakeHalo} d={body} />
      <path className={styles.snakeBody} d={body} />
      <path className={styles.snakeSpots} d={line} />
      {/* La punta de la cola: dónde termina la bajada. */}
      <circle className={styles.snakeBody} cx={tail.x} cy={tail.y} r="7.5" />
      <g transform={`translate(${head.x} ${head.y}) rotate(${angle})`}>
        <path className={styles.tongue} d="M18 0h12l7-6M30 0l7 6" />
        <ellipse className={styles.snakeHalo} cx="3.5" cy="0" rx="20.5" ry="15.5" />
        <ellipse className={styles.snakeBody} cx="3.5" cy="0" rx="20.5" ry="15.5" />
        <circle className={styles.eye} cx="9.5" cy="-6.5" r="5.4" />
        <circle className={styles.eye} cx="9.5" cy="6.5" r="5.4" />
        <circle className={styles.pupil} cx="11" cy="-6.5" r="2.8" />
        <circle className={styles.pupil} cx="11" cy="6.5" r="2.8" />
      </g>
    </g>
  );
}
