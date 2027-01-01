// Utilidades de las pruebas de Vitral. Salen de docs/juegos/vitral.md y de `types.ts`, no de rules.ts.
import { createRandom, nextInt, nextNumber, type PlayerId } from '../../../engine';
import { vitralGame } from '..';
import type { Board, Glass, GlassColor, VitralEvent, VitralMove, VitralState } from '../types';

/** R6: orden de los colores. */
export const ORDER: readonly GlassColor[] = ['amber', 'emerald', 'amethyst', 'quartz', 'pearl'];
export const NAMES = ['ana', 'beto', 'carla', 'dani'];
export const TRAYS: Record<number, number> = { 2: 5, 3: 7, 4: 9 };
export const PENALTY = [0, 1, 2, 4, 6, 8, 11, 14];
const HOLE = [1, 1, 2, 2, 2, 3, 3];

/** R9. */
export const colorAt = (row: number, col: number): GlassColor => ORDER[(col + 2 * row) % 5]!;
export const colOf = (row: number, color: GlassColor): number =>
  (((ORDER.indexOf(color) - 2 * row) % 5) + 5) % 5;

/** A ámbar, E esmeralda, M amatista, Q cuarzo, P perla, K llave. */
export const CODE: Record<string, GlassColor> = {
  A: 'amber',
  E: 'emerald',
  M: 'amethyst',
  Q: 'quartz',
  P: 'pearl',
};

export const noGlass = (): Glass => ({ amber: 0, emerald: 0, amethyst: 0, quartz: 0, pearl: 0 });
export const total = (g: Glass) => ORDER.reduce((sum, c) => sum + g[c], 0);
const addTo = (a: Glass, b: Glass) => ORDER.forEach((c) => (a[c] += b[c]));

/** "A2 E1" -> cantidades. */
export function glass(text = ''): Glass {
  const out = noGlass();
  for (const part of text.split(/\s+/).filter(Boolean)) {
    out[CODE[part[0]!]!] += Number(part.slice(1) || 1);
  }
  return out;
}

export interface BoardSetup {
  /** Filas 1 a 5 del banco: "M2" o "" (vacía). */
  rows?: string[];
  /** Casillas montadas: "F2C3 F1C1". */
  wall?: string;
  /** Cajón: letras en orden, K es la llave ("KAAE"). */
  broken?: string;
  score?: number;
}

export function board({ rows = [], wall = '', broken = '', score = 0 }: BoardSetup = {}): Board {
  const cells = Array.from({ length: 5 }, () => Array<boolean>(5).fill(false));
  for (const cell of wall.split(/\s+/).filter(Boolean)) {
    cells[Number(cell[1]) - 1]![Number(cell[3]) - 1] = true;
  }
  return {
    rows: Array.from({ length: 5 }, (_, i) => {
      const text = rows[i];
      return text ? { color: CODE[text[0]!]!, count: Number(text.slice(1)) } : null;
    }),
    wall: cells,
    broken: [...broken].map((c) => (c === 'K' ? 'key' : CODE[c]!)),
    score,
  };
}

export interface Setup {
  boards?: BoardSetup[];
  players?: number;
  trays?: string[];
  center?: string;
  keyHolder?: PlayerId | null;
  round?: number;
  starter?: PlayerId;
  current?: PlayerId;
  /** Si se da uno de los dos, el otro recibe el resto hasta 20 por color. Sin nada, todo al saco. */
  bag?: string;
  kiln?: string;
}

/** Vidrios de cada color que hay a la vista (bandejas, mesón, talleres). */
export function onTable(s: Pick<VitralState, 'trays' | 'center' | 'boards'>): Glass {
  const sum = noGlass();
  s.trays.forEach((tray) => addTo(sum, tray));
  addTo(sum, s.center);
  for (const b of Object.values(s.boards)) {
    for (const line of b.rows) if (line) sum[line.color] += line.count;
    b.wall.forEach((cells, r) => cells.forEach((lit, c) => lit && sum[colorAt(r, c)]++));
    for (const item of b.broken) if (item !== 'key') sum[item]++;
  }
  return sum;
}

export function allGlass(s: VitralState): Glass {
  const sum = onTable(s);
  addTo(sum, s.bag);
  addTo(sum, s.kiln);
  return sum;
}

/** Un estado a mano; saco y horno completan los 20 por color. */
export function makeState(setup: Setup = {}): VitralState {
  const count = setup.players ?? Math.max(2, setup.boards?.length ?? 2);
  const players = NAMES.slice(0, count);
  const trays = Array.from({ length: TRAYS[count]! }, (_, i) => glass(setup.trays?.[i]));
  const state: VitralState = {
    rng: vitralGame.setup(players, 1).rng,
    players,
    round: setup.round ?? 1,
    starter: setup.starter ?? players[0]!,
    current: setup.current ?? players[0]!,
    trays,
    center: glass(setup.center),
    keyHolder: setup.keyHolder ?? null,
    boards: Object.fromEntries(players.map((p, i) => [p, board(setup.boards?.[i])])),
    bag: noGlass(),
    kiln: noGlass(),
    log: [],
  };
  const used = onTable(state);
  const rest = noGlass();
  for (const c of ORDER) {
    rest[c] = 20 - used[c] - glass(setup.bag)[c] - glass(setup.kiln)[c];
    if (rest[c] < 0) throw new Error(`estado imposible: sobran vidrios ${c}`);
  }
  if (setup.bag !== undefined) {
    state.bag = glass(setup.bag);
    state.kiln = glass(setup.kiln);
    addTo(state.kiln, rest);
  } else {
    state.kiln = glass(setup.kiln);
    state.bag = rest;
  }
  return state;
}

export const move = (
  source: number | 'center',
  code: string,
  row: number | null,
): VitralMove => ({ type: 'take', source, color: CODE[code]!, row });

export const play = (
  s: VitralState,
  source: number | 'center',
  code: string,
  row: number | null,
): VitralState => vitralGame.applyMove(s, s.current!, move(source, code, row));

export function events<T extends VitralEvent['type']>(
  log: readonly VitralEvent[],
  type: T,
): Extract<VitralEvent, { type: T }>[] {
  return log.filter((e): e is Extract<VitralEvent, { type: T }> => e.type === type);
}

export function seeded(seed: number, stream = 7): () => number {
  let rng = createRandom(seed, stream);
  return () => {
    const next = nextNumber(rng);
    rng = next.rng;
    return next.value;
  };
}

// ---------------------------------------------------------------------------------------------
// Modelo de referencia escrito desde la especificación, para comparar partidas enteras.

/** R15. */
export const allowed = (b: Board, row: number, color: GlassColor): boolean => {
  const line = b.rows[row];
  return (
    (!line || (line.color === color && line.count < row + 1)) && !b.wall[row]![colOf(row, color)]
  );
};

/** R19. */
export function expectedMoves(s: VitralState, player: PlayerId): VitralMove[] {
  if (s.current !== player) return [];
  const sources: [number | 'center', Glass][] = [
    ...s.trays.map((t, i): [number, Glass] => [i, t]),
    ['center', s.center],
  ];
  return sources.flatMap(([source, g]) =>
    ORDER.filter((c) => g[c] > 0).flatMap((color) =>
      [...[0, 1, 2, 3, 4].filter((r) => allowed(s.boards[player]!, r, color)), null].map(
        (row): VitralMove => ({ type: 'take', source, color, row }),
      ),
    ),
  );
}

function run(cells: readonly boolean[], at: number): number {
  let n = 1;
  for (let i = at - 1; i >= 0 && cells[i]; i--) n++;
  for (let i = at + 1; i < 5 && cells[i]; i++) n++;
  return n;
}

const fullRows = (b: Board) => b.wall.filter((cells) => cells.every(Boolean)).length;

/** R27, R28: llena las bandejas. Devuelve si el horno pasó al saco. */
export function refill(s: VitralState): boolean {
  let refilled = false;
  s.trays = s.trays.map(() => noGlass());
  for (const tray of s.trays) {
    for (let i = 0; i < 4; i++) {
      if (total(s.bag) === 0) {
        if (total(s.kiln) === 0) return refilled;
        s.bag = s.kiln;
        s.kiln = noGlass();
        refilled = true;
      }
      const roll = nextInt(s.rng, 1, total(s.bag));
      s.rng = roll.rng;
      let sum = 0;
      const color = ORDER.find((c) => (sum += s.bag[c]) >= roll.value)!;
      s.bag[color]--;
      tray[color]++;
    }
  }
  return refilled;
}

/** El estado que deben dejar las reglas tras `m` (R11 a R34, R39). No valida la jugada. */
export function reference(state: VitralState, player: PlayerId, m: VitralMove): VitralState {
  const s = structuredClone(state);
  const b = s.boards[player]!;
  const from = m.source === 'center' ? s.center : s.trays[m.source]!;
  const count = from[m.color];
  from[m.color] = 0;
  const leftovers = noGlass();
  if (m.source !== 'center') {
    addTo(leftovers, from);
    addTo(s.center, from);
    s.trays[m.source] = noGlass();
  }
  const key = m.source === 'center' && s.keyHolder === null;
  if (key) {
    s.keyHolder = player;
    if (b.broken.length < 7) b.broken.push('key');
  }
  let placed = 0;
  if (m.row !== null) {
    const held = b.rows[m.row]?.count ?? 0;
    placed = Math.min(count, m.row + 1 - held);
    b.rows[m.row] = { color: m.color, count: held + placed };
  }
  const broken = Math.min(count - placed, 7 - b.broken.length);
  for (let i = 0; i < broken; i++) b.broken.push(m.color);
  const discarded = count - placed - broken;
  s.kiln[m.color] += discarded;
  s.log.push({
    type: 'took',
    player,
    source: m.source,
    color: m.color,
    count,
    row: m.row,
    placed,
    broken,
    discarded,
    key,
    leftovers,
  });

  if (total(s.center) + s.trays.reduce((n, t) => n + total(t), 0) > 0) {
    s.current = s.players[(s.players.indexOf(player) + 1) % s.players.length]!;
    return s;
  }

  for (const id of s.players) {
    const own = s.boards[id]!;
    let gained = 0;
    for (let row = 0; row < 5; row++) {
      const line = own.rows[row];
      if (!line || line.count < row + 1) continue;
      const col = colOf(row, line.color);
      own.wall[row]![col] = true;
      const h = run(own.wall[row]!, col);
      const v = run(own.wall.map((cells) => cells[col]!), row);
      const points = h > 1 && v > 1 ? h + v : Math.max(h, v);
      gained += points;
      s.kiln[line.color] += row;
      own.rows[row] = null;
      s.log.push({ type: 'tiled', player: id, row, col, color: line.color, h, v, points });
    }
    const penalty = own.broken.reduce((sum, _, i) => sum + HOLE[i]!, 0);
    own.score = Math.max(0, own.score + gained - penalty);
    for (const item of own.broken) if (item !== 'key') s.kiln[item]++;
    own.broken = [];
    s.log.push({ type: 'roundScored', player: id, round: s.round, gained, penalty, score: own.score });
  }
  s.starter = s.keyHolder ?? s.starter;
  s.keyHolder = null;

  const reason = s.players.some((id) => fullRows(s.boards[id]!) > 0)
    ? 'row'
    : s.round >= 10
      ? 'roundLimit'
      : total(s.bag) + total(s.kiln) === 0
        ? 'noGlass'
        : null;
  if (!reason) {
    s.round++;
    s.current = s.starter;
    const refilled = refill(s);
    s.log.push({
      type: 'roundStarted',
      round: s.round,
      starter: s.starter,
      trays: structuredClone(s.trays),
      refilled,
    });
    return s;
  }
  s.current = null;
  for (const id of s.players) {
    const own = s.boards[id]!;
    const rows = fullRows(own);
    const columns = [0, 1, 2, 3, 4].filter((c) => own.wall.every((cells) => cells[c])).length;
    const colors = ORDER.filter((color) =>
      [0, 1, 2, 3, 4].every((r) => own.wall[r]![colOf(r, color)]),
    ).length;
    const points = 2 * rows + 7 * columns + 10 * colors;
    own.score += points;
    s.log.push({ type: 'bonus', player: id, rows, columns, colors, points, score: own.score });
  }
  s.log.push({ type: 'gameEnded', reason });
  return s;
}
