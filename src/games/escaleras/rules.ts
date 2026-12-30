// Reglas de Escaleras y serpientes. Las citas (R#) son de docs/juegos/escaleras.md.
import { createRandom, nextInt } from '../../engine';
import type { GameDefinition, GameResult, PlayerId } from '../../engine';
import type { RandomState } from '../../engine';
import type { Jump, LaddersEvent, LaddersMove, LaddersState, LaddersView } from './types';

/** Casilla de llegada (R6, R16). */
export const GOAL = 100;

/** Tablero original (R7). */
export const LADDERS: readonly Readonly<Jump>[] = [
  { from: 4, to: 25 },
  { from: 9, to: 31 },
  { from: 18, to: 39 },
  { from: 28, to: 55 },
  { from: 36, to: 52 },
  { from: 42, to: 63 },
  { from: 51, to: 72 },
  { from: 66, to: 87 },
  { from: 74, to: 92 },
];

/** Tablero original (R7). `from` es la cabeza y `to` la cola. */
export const SNAKES: readonly Readonly<Jump>[] = [
  { from: 23, to: 5 },
  { from: 34, to: 12 },
  { from: 47, to: 26 },
  { from: 57, to: 38 },
  { from: 64, to: 45 },
  { from: 69, to: 48 },
  { from: 83, to: 61 },
  { from: 90, to: 70 },
  { from: 97, to: 76 },
];

const pairs = (list: [number, number][]): Readonly<Jump>[] =>
  list.map(([from, to]) => ({ from, to }));

/**
 * Base del sorteo (R7): el tablero original retocado para que sus variantes no se enreden.
 * `LADDERS` y `SNAKES` siguen siendo el original, que usan las partidas guardadas antiguas.
 */
export const SETUP_LADDERS = pairs([
  [4, 24], [9, 33], [18, 39], [29, 51], [36, 54], [41, 63], [52, 72], [66, 87], [73, 92],
]);
export const SETUP_SNAKES = pairs([
  [25, 5], [31, 11], [47, 26], [58, 38], [64, 45], [68, 48], [83, 61], [90, 70], [97, 76],
]);

/** Cuánto puede moverse cada extremo respecto a la base del sorteo (R7). */
const MAX_SHIFT = 2;
/** Intentos de tablero y retoques por intento (R7). */
const MAX_ATTEMPTS = 12;
const REPAIR_STEPS = 150;

/**
 * Medidas del enredo, en casillas (R7). Se calculan con casillas cuadradas, el caso más
 * apretado; en escritorio son más anchas que altas y todo se separa.
 */
const COVER_DISTANCE = 0.57; // un extremo más cerca que esto de otro salto queda tapado
const NEAR_DISTANCE = 0.62; // dos saltos más cerca que esto van pegados
const NEAR_LENGTH = 0.98; // tramo pegado que se tolera
const AIR_DISTANCE = 0.85; // margen deseable, por las ondas de las serpientes
const WIDE_CELL = 1.3; // cuánto más anchas que altas pueden verse las casillas
const SAMPLE_STEP = 0.2;
/** Retoques que se hacen aunque el tablero ya esté limpio, para darle aire. */
const MIN_STEPS = 20;
const BAD = 100;

interface LaddersLayout {
  ladders: Jump[];
  snakes: Jump[];
}

/** Fila de una casilla, de 0 (abajo) a 9 (R6, R8). */
function rowOf(square: number): number {
  return Math.floor((square - 1) / 10);
}

/** Casillas a las que puede ir un extremo: a ±2, en su fila, sin la 1 ni la 100. */
function shiftsOf(square: number): number[] {
  return Array.from({ length: 2 * MAX_SHIFT + 1 }, (_, i) => square - MAX_SHIFT + i).filter(
    (other) => other > 1 && other < GOAL && rowOf(other) === rowOf(square),
  );
}

/** Elige, al azar, una casilla libre y permitida para un extremo; `null` si no queda ninguna. */
function shiftSquare(rng: RandomState, square: number, allowed: (other: number) => boolean) {
  const options = shiftsOf(square).filter(allowed);
  if (options.length === 0) return { value: null, rng };
  const pick = nextInt(rng, 0, options.length - 1);
  return { value: options[pick.value] as number, rng: pick.rng };
}

type Point = Readonly<[number, number]>;

function distanceTo([x, y]: Point, [ax, ay]: Point, [bx, by]: Point): number {
  const [dx, dy] = [bx - ax, by - ay];
  const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
  // Math.sqrt da el mismo resultado en cualquier navegador; Math.hypot no lo garantiza.
  const [ex, ey] = [x - ax - t * dx, y - ay - t * dy];
  return Math.sqrt(ex * ex + ey * ey);
}

/** Lo que `a` estorba a `b`: extremos de `a` sobre `b` y tramo de `a` pegado a `b`. */
function crowding(a: Readonly<Jump>, b: Readonly<Jump>): number {
  const [p, q, r, s] = [centerOf(a.from), centerOf(a.to), centerOf(b.from), centerOf(b.to)];
  // Si ni los rectángulos que los encierran se acercan, no hay nada que medir.
  for (const axis of [0, 1] as const) {
    if (Math.max(p[axis], q[axis]) + AIR_DISTANCE < Math.min(r[axis], s[axis])) return 0;
    if (Math.max(r[axis], s[axis]) + AIR_DISTANCE < Math.min(p[axis], q[axis])) return 0;
  }
  const distances = [distanceTo(p, r, s), distanceTo(q, r, s)];
  // Dos segmentos que no se cruzan están más cerca en algún extremo: si todos quedan lejos,
  // no hace falta muestrear.
  if (
    Math.min(...distances, distanceTo(r, p, q), distanceTo(s, p, q)) >= AIR_DISTANCE &&
    !crosses(a, b)
  ) {
    return 0;
  }
  let cost = 0;
  for (const distance of distances) {
    if (distance < COVER_DISTANCE) cost += BAD;
    if (distance < AIR_DISTANCE) cost += (AIR_DISTANCE - distance) * 4;
  }
  const [dx, dy] = [q[0] - p[0], q[1] - p[1]];
  const samples = Math.ceil(Math.sqrt(dx * dx + dy * dy) / SAMPLE_STEP);
  let near = 0;
  let close = 0;
  for (let i = 0; i < samples; i++) {
    const t = (i + 0.5) / samples;
    const distance = distanceTo([p[0] + t * dx, p[1] + t * dy], r, s);
    if (distance < NEAR_DISTANCE) near++;
    if (distance < AIR_DISTANCE) close++;
  }
  const wide = Math.sqrt(WIDE_CELL * WIDE_CELL * dx * dx + dy * dy);
  if ((near * wide) / samples > NEAR_LENGTH) cost += BAD;
  return cost + close * SAMPLE_STEP * 0.5;
}

/** El enredo entre dos saltos. Desde `BAD`, un extremo tapado o un tramo pegado. */
function tangle(a: Readonly<Jump>, b: Readonly<Jump>): number {
  return crowding(a, b) + crowding(b, a);
}

/** Las escaleras van antes que las serpientes: los 9 primeros saltos suben. */
function isSnake(index: number): boolean {
  return index >= LADDERS.length;
}

/** R8.2 y R8.5: casilla libre y, si es una cabeza, ni en la 99 ni junto a otra. */
function isFree(jumps: readonly Jump[], index: number, end: keyof Jump, square: number): boolean {
  const taken = jumps.some((jump) => jump.from === square || jump.to === square);
  if (taken) return false;
  if (end === 'to' || !isSnake(index)) return true;
  return (
    square !== 99 &&
    !jumps.some(
      (jump, i) => i !== index && isSnake(i) && Math.abs(jump.from - square) === 1,
    )
  );
}

/** Coloca los extremos de uno en uno al azar; `null` si alguno se queda sin casilla. */
function placeJumps(rng: RandomState): { jumps: Jump[] | null; rng: RandomState } {
  let current = rng;
  // Los extremos sin colocar valen -1, que no estorba a ninguna casilla.
  const jumps = [...SETUP_LADDERS, ...SETUP_SNAKES].map(() => ({ from: -1, to: -1 }));
  for (const [i, base] of [...SETUP_LADDERS, ...SETUP_SNAKES].entries()) {
    for (const end of ['from', 'to'] as const) {
      const picked = shiftSquare(current, base[end], (square) => isFree(jumps, i, end, square));
      current = picked.rng;
      if (picked.value === null) return { jumps: null, rng: current };
      (jumps[i] as Jump)[end] = picked.value;
    }
  }
  return { jumps, rng: current };
}

/**
 * Desenreda un tablero moviendo un extremo cada vez, de preferencia de un salto que estorba,
 * y deshaciendo el cambio si empeora. Modifica `jumps` y devuelve el enredo final.
 */
function untangle(rng: RandomState, jumps: Jump[]) {
  let current = rng;
  const bases = [...SETUP_LADDERS, ...SETUP_SNAKES];
  const costs = jumps.map((a, i) => jumps.map((b, k) => (i === k ? 0 : tangle(a, b))));
  const isBad = (row: number[]) => row.some((cost) => cost >= BAD);
  const draw = (max: number) => {
    const picked = nextInt(current, 0, max - 1);
    current = picked.rng;
    return picked.value;
  };
  for (let step = 0; step < REPAIR_STEPS; step++) {
    const bad = jumps.map((_, i) => i).filter((i) => isBad(costs[i] as number[]));
    if (bad.length === 0 && step >= MIN_STEPS) break;
    const i = bad.length > 0 && step % 4 !== 3 ? (bad[draw(bad.length)] as number) : draw(18);
    const end = draw(2) === 0 ? 'from' : 'to';
    const picked = shiftSquare(current, (bases[i] as Jump)[end], (square) =>
      isFree(jumps, i, end, square),
    );
    current = picked.rng;
    if (picked.value === null) continue;
    const moved = { ...(jumps[i] as Jump), [end]: picked.value };
    // En cuanto el enredo nuevo supera al viejo, el retoque se descarta sin medir más.
    const before = (costs[i] as number[]).reduce((sum, cost) => sum + cost, 0);
    const row: number[] = [];
    let after = 0;
    for (let k = 0; k < jumps.length && after <= before; k++) {
      row.push(i === k ? 0 : tangle(moved, jumps[k] as Jump));
      after += row[k] as number;
    }
    if (after > before) continue;
    jumps[i] = moved;
    costs[i] = row;
    row.forEach((cost, k) => ((costs[k] as number[])[i] = cost));
  }
  const total = costs.reduce((sum, row) => sum + row.reduce((a, b) => a + b, 0), 0) / 2;
  return { total, clean: !costs.some(isBad), rng: current };
}

/** R8.6: desde toda casilla a la que se puede llegar, se puede alcanzar la 100. */
function canAlwaysFinish({ ladders, snakes }: LaddersLayout): boolean {
  const jumps = new Map([...ladders, ...snakes].map((jump) => [jump.from, jump.to]));
  const next = (square: number) =>
    [1, 2, 3, 4, 5, 6].map((die) => {
      const target = square + die;
      const landed = target > GOAL ? 2 * GOAL - target : target;
      return jumps.get(landed) ?? landed;
    });
  const reachable = [0];
  for (let i = 0; i < reachable.length; i++) {
    const square = reachable[i] as number;
    if (square === GOAL) continue;
    for (const other of next(square)) if (!reachable.includes(other)) reachable.push(other);
  }
  const finishing = new Set([GOAL]);
  let size = 0;
  while (size !== finishing.size) {
    size = finishing.size;
    for (const square of reachable) {
      if (next(square).some((other) => finishing.has(other))) finishing.add(square);
    }
  }
  return reachable.every((square) => finishing.has(square));
}

/** Centro de cada casilla (índices 1 a 100), con las filas en zigzag (R6). */
const CENTERS: readonly Readonly<[number, number]>[] = Array.from({ length: GOAL + 1 }, (_, n) => {
  const row = rowOf(n);
  const step = (n - 1) % 10;
  return [row % 2 === 0 ? step : 9 - step, row];
});

function centerOf(square: number): Readonly<[number, number]> {
  return CENTERS[square] as Readonly<[number, number]>;
}

/** Si dos segmentos entre centros de casilla se cruzan o se tocan. */
function crosses(a: Readonly<Jump>, b: Readonly<Jump>): boolean {
  const [p, q, r, s] = [centerOf(a.from), centerOf(a.to), centerOf(b.from), centerOf(b.to)];
  const side = (o: Point, u: Point, v: Point) =>
    Math.sign((u[0]! - o[0]!) * (v[1]! - o[1]!) - (u[1]! - o[1]!) * (v[0]! - o[0]!));
  const [d1, d2, d3, d4] = [side(p, q, r), side(p, q, s), side(r, s, p), side(r, s, q)];
  if (d1 === 0 && d2 === 0) {
    // En la misma recta: se tocan solo si sus tramos se solapan.
    return [0, 1].every(
      (i) =>
        Math.max(p[i]!, q[i]!) >= Math.min(r[i]!, s[i]!) &&
        Math.max(r[i]!, s[i]!) >= Math.min(p[i]!, q[i]!),
    );
  }
  return d1 * d2 <= 0 && d3 * d4 <= 0;
}

function baseLayout(): LaddersLayout {
  return {
    ladders: SETUP_LADDERS.map((jump) => ({ ...jump })),
    snakes: SETUP_SNAKES.map((jump) => ({ ...jump })),
  };
}

/**
 * El tablero de una partida (R7): el primer intento sin extremos tapados ni saltos pegados;
 * si ninguno queda limpio, el menos enredado, y si no sale ninguno válido, la base del sorteo.
 * Devuelve también la nueva posición del azar.
 */
function createBoard(rng: RandomState): LaddersLayout & { rng: RandomState } {
  let current = rng;
  let best: { layout: LaddersLayout; total: number } | null = null;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const placed = placeJumps(current);
    current = placed.rng;
    if (placed.jumps === null) continue;
    const { total, clean, rng: next } = untangle(current, placed.jumps);
    current = next;
    const layout = {
      ladders: placed.jumps.slice(0, LADDERS.length),
      snakes: placed.jumps.slice(LADDERS.length),
    };
    if (!canAlwaysFinish(layout)) continue;
    if (best === null || total < best.total) best = { layout, total };
    if (clean) break;
  }
  return { ...(best?.layout ?? baseLayout()), rng: current };
}

/** Un salto entre dos casillas enteras, ni la 1 ni la 100 (R8). */
function isJump(jump: Jump | null): boolean {
  return [jump?.from, jump?.to].every(
    (square) => Number.isInteger(square) && (square as number) > 1 && (square as number) < GOAL,
  );
}

/**
 * El tablero de la partida; el original si se guardó antes de que variara, sin ninguna de
 * las dos listas (R7). Un tablero a medias o roto es un error, y así se descarta al cargar.
 */
function boardOf(state: LaddersState): {
  ladders: readonly Readonly<Jump>[];
  snakes: readonly Readonly<Jump>[];
} {
  const { ladders, snakes } = state;
  if (ladders === undefined && snakes === undefined) return { ladders: LADDERS, snakes: SNAKES };
  if (!ladders?.every(isJump) || !snakes?.every(isJump)) throw new Error('Tablero no válido');
  return { ladders, snakes };
}

function winnerOf(state: LaddersState): PlayerId | undefined {
  return state.players.find((player) => state.positions[player] === GOAL);
}

function result(state: LaddersState): GameResult | null {
  const winner = winnerOf(state);
  return winner === undefined ? null : { winners: [winner] }; // R17, R18
}

function activePlayers(state: LaddersState): PlayerId[] {
  return winnerOf(state) === undefined ? [state.current] : [];
}

function legalMoves(state: LaddersState, player: PlayerId): LaddersMove[] {
  return activePlayers(state).includes(player) ? [{ type: 'roll' }] : []; // R9, R19
}

/** R23: se compara el contenido; no se admiten campos de más. */
function isRoll(move: LaddersMove): boolean {
  return Object.keys(move).length === 1 && move.type === 'roll';
}

interface Walk {
  square: number;
  events: LaddersEvent[];
}

/** Avance con rebote en la meta (R10, R13). */
function advance(player: PlayerId, from: number, die: number): Walk {
  const target = from + die;
  const reached = Math.min(target, GOAL);
  const events: LaddersEvent[] = [{ type: 'moved', player, from, to: reached }];
  if (target <= GOAL) return { square: target, events };
  const square = 2 * GOAL - target;
  events.push({ type: 'bounced', player, from: GOAL, to: square });
  return { square, events };
}

/** Escalera o serpiente donde termina el movimiento, como máximo una (R11, R21). */
function applyJump(state: LaddersState, player: PlayerId, from: number): Walk {
  const { ladders, snakes } = boardOf(state);
  const ladder = ladders.find((jump) => jump.from === from);
  const jump = ladder ?? snakes.find((snake) => snake.from === from);
  if (!jump) return { square: from, events: [] };
  const type = ladder ? 'climbed' : 'slid';
  return { square: jump.to, events: [{ type, player, from, to: jump.to }] };
}

function nextPlayer(players: readonly PlayerId[], player: PlayerId): PlayerId {
  return players[(players.indexOf(player) + 1) % players.length] as PlayerId;
}

function applyMove(state: LaddersState, player: PlayerId, move: LaddersMove): LaddersState {
  if (legalMoves(state, player).length === 0 || !isRoll(move)) {
    throw new Error('Jugada no válida');
  }
  const die = nextInt(state.rng, 1, 6); // R25
  const walk = advance(player, state.positions[player] as number, die.value);
  const jump = applyJump(state, player, walk.square);
  const won = jump.square === GOAL; // R16
  const again = !won && die.value === 6; // R15

  const events: LaddersEvent[] = [
    { type: 'rolled', player, value: die.value },
    ...walk.events,
    ...jump.events,
  ];
  if (again) events.push({ type: 'extraTurn', player });
  if (won) events.push({ type: 'won', player });

  return {
    ...state, // conserva el tablero, o su ausencia en partidas antiguas
    rng: die.rng,
    players: [...state.players],
    positions: { ...state.positions, [player]: jump.square },
    current: won || again ? player : nextPlayer(state.players, player),
    log: [...state.log, ...events],
  };
}

export const laddersGame: GameDefinition<LaddersState, LaddersMove, LaddersView> = {
  id: 'escaleras',
  stateVersion: 1,
  minPlayers: 2, // R1
  maxPlayers: 6,
  hasHiddenInfo: false, // R24
  setup(players, seed) {
    // El tablero gasta azar antes del primer dado (R25).
    const { ladders, snakes, rng } = createBoard(createRandom(seed));
    return {
      rng,
      ladders,
      snakes,
      players: [...players],
      positions: Object.fromEntries(players.map((player) => [player, 0])), // R2
      current: players[0] as PlayerId, // R3
      log: [],
    };
  },
  activePlayers,
  legalMoves,
  applyMove,
  viewFor(state) {
    const { ladders, snakes } = boardOf(state);
    return {
      players: [...state.players],
      positions: { ...state.positions },
      current: activePlayers(state)[0] ?? null,
      ladders: ladders.map((jump) => ({ ...jump })),
      snakes: snakes.map((jump) => ({ ...jump })),
      log: state.log.map((event) => ({ ...event })),
    };
  },
  result,
};
