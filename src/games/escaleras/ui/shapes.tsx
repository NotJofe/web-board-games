import type { Jump } from '..';
import { anchor, type Point } from './geometry';
import styles from './LaddersBoard.module.css';

/** Dos largueros rectos con peldaños. */
export function Ladder({ jump }: { jump: Readonly<Jump> }) {
  const a = anchor(jump.from);
  const b = anchor(jump.to);
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  const side = { x: (-(b.y - a.y) / length) * 20, y: ((b.x - a.x) / length) * 20 };
  const at = (t: number, sign: number) =>
    `${a.x + (b.x - a.x) * t + side.x * sign} ${a.y + (b.y - a.y) * t + side.y * sign}`;
  const rungs = Math.max(2, Math.round(length / 48));
  let d = `M${at(0, 1)}L${at(1, 1)}M${at(0, -1)}L${at(1, -1)}`;
  for (let i = 1; i < rungs; i++) d += `M${at(i / rungs, 1)}L${at(i / rungs, -1)}`;
  return (
    <g className={styles.ladder}>
      <path className={styles.ladderEdge} d={d} />
      <path className={styles.ladderWood} d={d} />
    </g>
  );
}

/** Cuerpo ondulado que se afina hacia la cola, con cabeza, ojos y lengua. */
export function Snake({ jump }: { jump: Readonly<Jump> }) {
  const head = anchor(jump.from);
  const tail = anchor(jump.to);
  const dx = tail.x - head.x;
  const dy = tail.y - head.y;
  const length = Math.hypot(dx, dy);
  const normal = { x: -dy / length, y: dx / length };
  const waves = Math.max(1, Math.round(length / 200));
  const SAMPLES = 48;
  const spine: Point[] = Array.from({ length: SAMPLES + 1 }, (_, i) => {
    const t = i / SAMPLES;
    const off = Math.sin(t * waves * 2 * Math.PI) * 30 * Math.sin(t * Math.PI) ** 0.5;
    return { x: head.x + dx * t + normal.x * off, y: head.y + dy * t + normal.y * off };
  });
  const edge = (sign: number) =>
    spine.map((point, i) => {
      const previous = spine[Math.max(0, i - 1)]!;
      const next = spine[Math.min(SAMPLES, i + 1)]!;
      const size = Math.hypot(next.x - previous.x, next.y - previous.y);
      const half = (20 * (1 - i / SAMPLES) + 2) * sign;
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
    <g className={styles.snake}>
      <path className={styles.snakeBody} d={body} />
      <path className={styles.snakeSpots} d={line} />
      <g transform={`translate(${head.x} ${head.y}) rotate(${angle})`}>
        <path className={styles.tongue} d="M26 0h18l10-9M44 0l10 9" />
        <ellipse className={styles.snakeBody} cx="6" cy="0" rx="30" ry="24" />
        <circle className={styles.eye} cx="14" cy="-10" r="7" />
        <circle className={styles.eye} cx="14" cy="10" r="7" />
        <circle className={styles.pupil} cx="16" cy="-10" r="3.5" />
        <circle className={styles.pupil} cx="16" cy="10" r="3.5" />
      </g>
    </g>
  );
}
