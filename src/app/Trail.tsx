import { memo, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { Token } from '../components/Token';
import { buildRoute, GAP, planFor, type Tile } from './trailRoute';
import styles from './Trail.module.css';

/** La paleta en orden; cada color ocupa dos casillas. */
const COLORS = [
  'ink',
  'petrol',
  'teal',
  'mint',
  'sand',
  'amber',
  'caramel',
  'rust',
  'red',
  'wine',
] as const;

/**
 * Salida y puesto de cada ficha: cuatro en la portada y dos abajo, a una fracción del camino.
 * Van a la misma velocidad y salen separadas, así que nunca se alcanzan.
 */
const TOKENS = [
  { start: () => 2, seat: 0 },
  { start: () => 7, seat: 2 },
  { start: () => 12, seat: 3 },
  { start: () => 17, seat: 1 },
  { start: (count: number) => Math.round(count * 0.72), seat: 4 },
  { start: (count: number) => Math.round(count * 0.9), seat: 5 },
] as const;

/** Un solo reloj: en cada golpe avanza una ficha, así cada una se mueve cada 1,8 s. */
const TICK_MS = 300;
/** Golpes entre un corrimiento de color y el siguiente. */
const TICKS_PER_SHADE = 12;
const INTRO_MS = 1500;

interface Route {
  width: number;
  height: number;
  cell: number;
  tiles: Tile[];
}

/** Ajusta los huecos que reserva la portada y calcula el camino a partir de lo que mide. */
function useRoute() {
  const svg = useRef<SVGSVGElement>(null);
  const [route, setRoute] = useState<Route | null>(null);
  useLayoutEffect(() => {
    const home = svg.current?.parentElement;
    if (!home || typeof ResizeObserver === 'undefined') return;
    const part = (name: string) => home.querySelector<HTMLElement>(`[data-trail="${name}"]`);
    const measure = () => {
      const width = home.clientWidth;
      if (!width) return;
      const plan = planFor(width);
      home.dataset.mode = plan.mode;
      home.style.setProperty('--cell', `${plan.cell}px`);
      home.style.setProperty('--gap', `${GAP}px`);

      const origin = home.getBoundingClientRect();
      const box = (name: string) => {
        const rect = part(name)?.getBoundingClientRect();
        return rect
          ? {
              left: rect.left - origin.left,
              right: rect.right - origin.left,
              top: rect.top - origin.top,
              bottom: rect.bottom - origin.top,
            }
          : null;
      };
      const slot = box('slot');
      if (!slot) return;
      const next: Route = {
        width,
        height: home.clientHeight,
        cell: plan.cell,
        tiles: buildRoute({ width, plan, slot, games: box('games') }),
      };
      setRoute((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
    };
    measure();
    let frame = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    });
    for (const element of [home, part('slot'), part('games')]) {
      if (element) observer.observe(element);
    }
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);
  return [svg, route] as const;
}

/** `true` si la pestaña está visible y alguna casilla cae dentro de la ventana. */
function useInView(svg: React.RefObject<SVGSVGElement | null>, route: Route | null) {
  const [inView, setInView] = useState(true);
  useEffect(() => {
    if (!route) return;
    const check = () => {
      const top = svg.current?.getBoundingClientRect().top ?? 0;
      const half = route.cell / 2;
      setInView(
        !document.hidden &&
          route.tiles.some(
            (tile) => tile.y + top + half > 0 && tile.y + top - half < window.innerHeight,
          ),
      );
    };
    check();
    window.addEventListener('scroll', check, { passive: true });
    window.addEventListener('resize', check);
    document.addEventListener('visibilitychange', check);
    return () => {
      window.removeEventListener('scroll', check);
      window.removeEventListener('resize', check);
      document.removeEventListener('visibilitychange', check);
    };
  }, [svg, route]);
  return inView;
}

const Tiles = memo(function Tiles({
  route,
  shade,
  intro,
}: {
  route: Route;
  shade: number;
  intro: boolean;
}) {
  const { cell, tiles } = route;
  const cycle = COLORS.length * 2;
  return tiles.map(({ x, y }, index) => (
    <rect
      key={index}
      className={intro ? `${styles.tile} ${styles.placing}` : styles.tile}
      x={x - cell * 0.46}
      y={y - cell * 0.46}
      width={cell * 0.92}
      height={cell * 0.92}
      rx={cell * 0.14}
      strokeWidth={cell * 0.025}
      style={
        {
          // Al crecer `shade`, cada color pasa a la casilla siguiente.
          fill: `var(--palette-${COLORS[Math.floor((((index - shade) % cycle) + cycle) % cycle / 2)]})`,
          '--delay': `${Math.round((index / tiles.length) * 800)}ms`,
        } as CSSProperties
      }
    />
  ));
});

/** Adorno de la portada: un camino continuo con fichas que lo recorren. */
export function Trail({ moving, intro }: { moving: boolean; intro: boolean }) {
  const [svg, route] = useRoute();
  const inView = useInView(svg, route);
  const [tick, setTick] = useState(0);
  const [entering, setEntering] = useState(intro);
  const drawn = route !== null;

  useEffect(() => {
    if (!entering || !drawn) return;
    const timer = setTimeout(() => setEntering(false), INTRO_MS);
    return () => clearTimeout(timer);
  }, [entering, drawn]);

  const running = moving && inView && drawn && !entering;
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setTick((value) => value + 1), TICK_MS);
    return () => clearInterval(timer);
  }, [running]);

  const count = route?.tiles.length ?? 0;
  return (
    <svg
      ref={svg}
      className={styles.trail}
      width={route?.width ?? 0}
      height={route?.height ?? 0}
      aria-hidden="true"
      focusable="false"
    >
      {route && count > 0 && (
        <>
          <Tiles route={route} shade={Math.floor(tick / TICKS_PER_SHADE)} intro={entering} />
          {TOKENS.map(({ start, seat }, order) => {
            const moves = Math.floor((tick + TOKENS.length - 1 - order) / TOKENS.length);
            // La posición `count` es la salida: se desvanece en la última casilla.
            const position = ((start(count) % count) + moves) % (count + 1);
            const tile = route.tiles[Math.min(position, count - 1)]!;
            const jumps = position === 0 || tile.jump;
            return (
              <Token
                key={seat}
                className={[styles.piece, jumps && styles.jumps, entering && styles.arriving]
                  .filter(Boolean)
                  .join(' ')}
                style={{ opacity: position === count ? 0 : 1 }}
                seatIndex={seat}
                x={tile.x}
                y={tile.y}
                size={route.cell * 0.66}
              />
            );
          })}
        </>
      )}
    </svg>
  );
}
