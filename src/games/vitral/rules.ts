// Reglas de Vitral. Las citas (R#) son de docs/juegos/vitral.md.
import { createRandom, nextInt } from '../../engine';
import type { GameDefinition, GameResult, PlayerId, RandomState } from '../../engine';
import type {
  Board,
  EndReason,
  Glass,
  GlassColor,
  GlassSource,
  Tile,
  VitralEvent,
  VitralMove,
  VitralState,
  VitralView,
  WallBonus,
} from './types';

/** En el orden de R6. */
export const COLORS: readonly GlassColor[] = ['amber', 'emerald', 'amethyst', 'quartz', 'pearl'];
/** Filas del banco, y filas y columnas del ventanal. */
export const WALL_SIZE = 5;
export const GLASS_PER_COLOR = 20; // R6
export const TRAY_SIZE = 4;
/** Bandejas según cuántos jueguen (R3). */
export const TRAYS_BY_COUNT: Readonly<Record<number, number>> = { 2: 5, 3: 7, 4: 9 };
/** Lo que resta cada hueco del cajón, en orden (R10). */
export const BROKEN_PENALTIES: readonly number[] = [1, 1, 2, 2, 2, 3, 3];
export const BROKEN_SIZE = BROKEN_PENALTIES.length;
export const MAX_ROUNDS = 10; // R29
export const ROW_BONUS = 2; // R30
export const COLUMN_BONUS = 7;
export const COLOR_BONUS = 10;

const INDICES = [0, 1, 2, 3, 4] as const;

// ---------------------------------------------------------------------------
// Funciones puras para las reglas, la interfaz y los bots
// ---------------------------------------------------------------------------

/** Color de una casilla del ventanal (R9). */
export function colorAt(row: number, col: number): GlassColor {
  return COLORS[(col + 2 * row) % WALL_SIZE] as GlassColor;
}

/** Columna que ocupa un color en una fila del ventanal (R9). */
export function columnOf(row: number, color: GlassColor): number {
  return (((COLORS.indexOf(color) - 2 * row) % WALL_SIZE) + WALL_SIZE) % WALL_SIZE;
}

/** Cuántos vidrios admite una fila del banco (R8). */
export function rowCapacity(row: number): number {
  return row + 1;
}

/** Bandejas para esa cantidad de jugadores (R3). */
export function trayCount(players: number): number {
  const count = TRAYS_BY_COUNT[players];
  if (!count) throw new Error('Vitral es para 2 a 4 jugadores');
  return count;
}

/** Resta acumulada de los primeros `slots` huecos del cajón (R10). */
export function brokenPenalty(slots: number): number {
  let total = 0;
  for (let i = 0; i < slots && i < BROKEN_SIZE; i++) total += BROKEN_PENALTIES[i] as number;
  return total;
}

/** R15: si ese color puede ir a esa fila del banco. */
export function canPlace(board: Board, row: number, color: GlassColor): boolean {
  const line = board.rows[row];
  if (line === undefined) return false;
  if (line !== null && (line.color !== color || line.count >= rowCapacity(row))) return false;
  return !board.wall[row]?.[columnOf(row, color)];
}

/** Vidrios seguidos desde una casilla (sin contarla) en una dirección. */
function runLength(
  wall: readonly (readonly boolean[])[],
  row: number,
  col: number,
  dRow: number,
  dCol: number,
): number {
  let length = 0;
  while (wall[row + dRow * (length + 1)]?.[col + dCol * (length + 1)]) length++;
  return length;
}

/** R24: puntos de montar un vidrio en esa casilla, con el resto del ventanal como está. */
export function placementPoints(
  wall: readonly (readonly boolean[])[],
  row: number,
  col: number,
): { h: number; v: number; points: number } {
  const h = 1 + runLength(wall, row, col, 0, -1) + runLength(wall, row, col, 0, 1);
  const v = 1 + runLength(wall, row, col, -1, 0) + runLength(wall, row, col, 1, 0);
  const points = h === 1 && v === 1 ? 1 : (h > 1 ? h : 0) + (v > 1 ? v : 0);
  return { h, v, points };
}

export interface PlacedGlass {
  board: Board;
  /** A la fila del banco. */
  placed: number;
  /** Al cajón de roturas. */
  broken: number;
  /** Al horno, por no caber en el cajón. */
  discarded: number;
}

/**
 * El taller tras recibir `count` vidrios en `row` (o en el cajón, con `null`) y, si toca, la
 * llave (R14, R16 a R18). No comprueba `canPlace`.
 */
export function addToBoard(
  board: Board,
  row: number | null,
  color: GlassColor,
  count: number,
  takesKey = false,
): PlacedGlass {
  let rows = board.rows;
  const broken = board.broken.slice();
  if (takesKey && broken.length < BROKEN_SIZE) broken.push('key'); // antes que los sobrantes
  let placed = 0;
  if (row !== null) {
    const held = rows[row]?.count ?? 0;
    placed = Math.min(count, rowCapacity(row) - held);
    if (placed > 0) {
      rows = rows.slice();
      rows[row] = { color, count: held + placed };
    }
  }
  const toBroken = Math.min(count - placed, BROKEN_SIZE - broken.length);
  for (let i = 0; i < toBroken; i++) broken.push(color);
  return {
    board: { rows, wall: board.wall, broken, score: board.score },
    placed,
    broken: toBroken,
    discarded: count - placed - toBroken,
  };
}

export interface BoardResolution {
  /** El taller tal como queda para la ronda siguiente. */
  board: Board;
  /** Vidrios montados, en el orden en que puntúan (R22). */
  tiles: Tile[];
  /** Puntos de montaje. */
  gained: number;
  /** Resta del cajón, sin aplicar el mínimo 0. */
  penalty: number;
  /** Vidrios que van al horno. */
  discarded: Glass;
}

/** Fin de ronda de un taller (R22 a R25). También sirve para saber cuánto daría ahora. */
export function resolveBoard(board: Board): BoardResolution {
  const rows = board.rows.slice();
  const wall = board.wall.slice();
  const tiles: Tile[] = [];
  const discarded = noGlass();
  let gained = 0;
  for (const row of INDICES) {
    const line = rows[row];
    if (!line || line.count < rowCapacity(row)) continue;
    const col = columnOf(row, line.color);
    const cells = (wall[row] as boolean[]).slice();
    cells[col] = true;
    wall[row] = cells;
    const score = placementPoints(wall, row, col);
    tiles.push({ row, col, color: line.color, ...score });
    gained += score.points;
    discarded[line.color] += rowCapacity(row) - 1;
    rows[row] = null;
  }
  for (const item of board.broken) if (item !== 'key') discarded[item] += 1;
  const penalty = brokenPenalty(board.broken.length);
  const score = Math.max(0, board.score + gained - penalty); // R25
  return { board: { rows, wall, broken: [], score }, tiles, gained, penalty, discarded };
}

/** Filas horizontales completas: deciden el final y el desempate (R29, R31). */
export function completeRows(wall: readonly (readonly boolean[])[]): number {
  return wall.filter((cells) => cells.every(Boolean)).length;
}

/** Bonificaciones finales de un ventanal (R30). */
export function wallBonus(wall: readonly (readonly boolean[])[]): WallBonus {
  const rows = completeRows(wall);
  const columns = INDICES.filter((col) => INDICES.every((row) => wall[row]?.[col])).length;
  const colors = COLORS.filter((color) =>
    INDICES.every((row) => wall[row]?.[columnOf(row, color)]),
  ).length;
  const points = rows * ROW_BONUS + columns * COLUMN_BONUS + colors * COLOR_BONUS;
  return { rows, columns, colors, points };
}

/** Las jugadas de quien tiene ese taller, en el orden de R19. */
export function movesFor(
  trays: readonly Glass[],
  center: Glass,
  board: Board,
): VitralMove[] {
  // Las filas permitidas solo dependen del color: se calculan una vez.
  const targets = COLORS.map((color) => {
    const rows: (number | null)[] = INDICES.filter((row) => canPlace(board, row, color));
    rows.push(null); // R17
    return rows;
  });
  const moves: VitralMove[] = [];
  const add = (source: GlassSource, glass: Glass) => {
    COLORS.forEach((color, i) => {
      if (glass[color] === 0) return;
      for (const row of targets[i] as (number | null)[]) {
        moves.push({ type: 'take', source, color, row });
      }
    });
  };
  trays.forEach((tray, i) => add(i, tray));
  add('center', center);
  return moves;
}

// ---------------------------------------------------------------------------
// Vidrios
// ---------------------------------------------------------------------------

function noGlass(): Glass {
  return { amber: 0, emerald: 0, amethyst: 0, quartz: 0, pearl: 0 };
}

function total(glass: Glass): number {
  return glass.amber + glass.emerald + glass.amethyst + glass.quartz + glass.pearl;
}

function addGlass(a: Glass, b: Glass): Glass {
  return {
    amber: a.amber + b.amber,
    emerald: a.emerald + b.emerald,
    amethyst: a.amethyst + b.amethyst,
    quartz: a.quartz + b.quartz,
    pearl: a.pearl + b.pearl,
  };
}

/** R27, R28: llena las bandejas sacando vidrios uno por uno. */
function fillTrays(count: number, start: RandomState, fromBag: Glass, fromKiln: Glass) {
  let rng = start;
  let bag = { ...fromBag };
  let kiln = { ...fromKiln };
  let left = total(bag);
  let refilled = false;
  const trays = Array.from({ length: count }, noGlass);
  for (const tray of trays) {
    for (let n = 0; n < TRAY_SIZE; n++) {
      if (left === 0) {
        left = total(kiln);
        if (left === 0) break;
        bag = kiln; // el saco está vacío: todo el horno pasa al saco
        kiln = noGlass();
        refilled = true;
      }
      const draw = nextInt(rng, 1, left);
      rng = draw.rng;
      let rest = draw.value;
      const color = COLORS.find((name) => (rest -= bag[name]) <= 0) as GlassColor;
      bag[color] -= 1;
      tray[color] += 1;
      left--;
    }
  }
  return { trays, rng, bag, kiln, refilled };
}

// ---------------------------------------------------------------------------
// Turno
// ---------------------------------------------------------------------------

function activePlayers(state: VitralState): PlayerId[] {
  return state.current === null ? [] : [state.current]; // R20
}

function legalMoves(state: VitralState, player: PlayerId): VitralMove[] {
  if (state.current !== player) return [];
  return movesFor(state.trays, state.center, state.boards[player] as Board);
}

/** R35: equivale a buscar la jugada en `legalMoves`, sin generar la lista. */
function isLegal(state: VitralState, player: PlayerId, move: VitralMove): boolean {
  if (state.current !== player || Object.keys(move).length !== 4 || move.type !== 'take') {
    return false;
  }
  const { source, color, row } = move;
  if (!COLORS.includes(color)) return false;
  const glass =
    source === 'center'
      ? state.center
      : Number.isInteger(source)
        ? state.trays[source]
        : undefined;
  if (!glass || glass[color] === 0) return false;
  if (row === null) return true;
  return Number.isInteger(row) && canPlace(state.boards[player] as Board, row, color);
}

/** R12 a R18 y R34: la toma, sin pasar el turno ni cerrar la ronda. */
function take(state: VitralState, player: PlayerId, move: VitralMove): VitralState {
  const { source, color, row } = move;
  const glass = source === 'center' ? state.center : (state.trays[source] as Glass);
  const count = glass[color];
  const rest = { ...glass, [color]: 0 };
  const leftovers = source === 'center' ? noGlass() : rest;
  const key = source === 'center' && state.keyHolder === null; // R14
  const added = addToBoard(state.boards[player] as Board, row, color, count, key);
  return {
    ...state,
    trays:
      source === 'center'
        ? state.trays
        : state.trays.map((tray, i) => (i === source ? noGlass() : tray)),
    center: source === 'center' ? rest : addGlass(state.center, leftovers),
    keyHolder: key ? player : state.keyHolder,
    boards: { ...state.boards, [player]: added.board },
    kiln: added.discarded
      ? { ...state.kiln, [color]: state.kiln[color] + added.discarded }
      : state.kiln,
    log: state.log.concat({
      type: 'took',
      player,
      source,
      color,
      count,
      row,
      placed: added.placed,
      broken: added.broken,
      discarded: added.discarded,
      key,
      leftovers,
    }),
  };
}

// ---------------------------------------------------------------------------
// Fin de ronda y de partida
// ---------------------------------------------------------------------------

/** R22 a R25: monta y resta en todos los talleres, y la llave vuelve al mesón (R26). */
function tileRound(state: VitralState): VitralState {
  const boards: Record<PlayerId, Board> = {};
  const events: VitralEvent[] = [];
  let kiln = state.kiln;
  for (const player of state.players) {
    const { board, tiles, gained, penalty, discarded } = resolveBoard(
      state.boards[player] as Board,
    );
    boards[player] = board;
    kiln = addGlass(kiln, discarded);
    for (const tile of tiles) events.push({ type: 'tiled', player, ...tile });
    events.push({
      type: 'roundScored',
      player,
      round: state.round,
      gained,
      penalty,
      score: board.score,
    });
  }
  return { ...state, boards, kiln, keyHolder: null, log: state.log.concat(events) };
}

/** R30: bonificaciones y final. */
function endGame(state: VitralState, reason: EndReason): VitralState {
  const boards: Record<PlayerId, Board> = {};
  const events: VitralEvent[] = [];
  for (const player of state.players) {
    const board = state.boards[player] as Board;
    const bonus = wallBonus(board.wall);
    const score = board.score + bonus.points;
    boards[player] = { ...board, score };
    events.push({ type: 'bonus', player, ...bonus, score });
  }
  events.push({ type: 'gameEnded', reason });
  return { ...state, boards, current: null, log: state.log.concat(events) };
}

/** R29: comprueba el final y, si no, abre la ronda siguiente. */
function finishRound(state: VitralState): VitralState {
  // `state.keyHolder` dice quién abre; `tiled` ya devuelve la llave al mesón (R26).
  const starter = state.keyHolder ?? state.starter;
  const tiled = tileRound(state);
  if (tiled.players.some((player) => completeRows((tiled.boards[player] as Board).wall) > 0)) {
    return endGame(tiled, 'row');
  }
  if (tiled.round >= MAX_ROUNDS) return endGame(tiled, 'roundLimit');
  const filled = fillTrays(tiled.trays.length, tiled.rng, tiled.bag, tiled.kiln);
  if (filled.trays.every((tray) => total(tray) === 0)) return endGame(tiled, 'noGlass');
  const round = tiled.round + 1;
  return {
    ...tiled,
    rng: filled.rng,
    round,
    starter,
    current: starter,
    trays: filled.trays,
    bag: filled.bag,
    kiln: filled.kiln,
    log: tiled.log.concat({
      type: 'roundStarted',
      round,
      starter,
      trays: filled.trays,
      refilled: filled.refilled,
    }),
  };
}

function applyMove(state: VitralState, player: PlayerId, move: VitralMove): VitralState {
  if (!isLegal(state, player, move)) throw new Error('Jugada no válida');
  const taken = take(state, player, move);
  // R21
  if (total(taken.center) === 0 && taken.trays.every((tray) => total(tray) === 0)) {
    return finishRound(taken);
  }
  const next = (taken.players.indexOf(player) + 1) % taken.players.length;
  return { ...taken, current: taken.players[next] as PlayerId };
}

/** R31: más puntos; si empatan, más filas completas; si persiste, comparten. */
function result(state: VitralState): GameResult | null {
  if (state.current !== null) return null; // R32
  const boards = state.players.map((player) => state.boards[player] as Board);
  const best = Math.max(...boards.map((board) => board.score));
  const rows = Math.max(
    ...boards.filter((board) => board.score === best).map((board) => completeRows(board.wall)),
  );
  return {
    winners: state.players.filter((_, i) => {
      const board = boards[i] as Board;
      return board.score === best && completeRows(board.wall) === rows;
    }),
    scores: Object.fromEntries(
      state.players.map((player, i) => [player, (boards[i] as Board).score]),
    ),
  };
}

// ---------------------------------------------------------------------------
// Vista
// ---------------------------------------------------------------------------

function ensure(condition: unknown, what: string): asserts condition {
  if (!condition) throw new Error(`Partida de Vitral dañada: ${what}`);
}

function isWhole(value: unknown, max: number): value is number {
  return Number.isInteger(value) && (value as number) >= 0 && (value as number) <= max;
}

/** Comprueba las cantidades de un grupo de vidrios y las suma a `seen`. */
function checkGlass(glass: Glass | undefined, seen: Glass, what: string): void {
  ensure(glass, what);
  ensure(Object.keys(glass).length === COLORS.length, `colores de más o de menos en ${what}`);
  for (const color of COLORS) {
    ensure(isWhole(glass[color], GLASS_PER_COLOR), `cantidad no válida en ${what}`);
    seen[color] += glass[color];
  }
}

function checkBoard(board: Board | undefined, seen: Glass, hasKey: boolean): void {
  ensure(board, 'falta un taller');
  const { rows, wall, broken, score } = board;
  ensure(isWhole(score, Number.MAX_SAFE_INTEGER), 'puntos no válidos');
  ensure(Array.isArray(rows) && rows.length === WALL_SIZE, 'filas del banco');
  ensure(Array.isArray(wall) && wall.length === WALL_SIZE, 'ventanal');
  ensure(Array.isArray(broken) && broken.length <= BROKEN_SIZE, 'cajón de roturas');
  for (const row of INDICES) {
    const cells = wall[row];
    ensure(Array.isArray(cells) && cells.length === WALL_SIZE, 'fila del ventanal');
    for (const col of INDICES) {
      ensure(typeof cells[col] === 'boolean', 'casilla del ventanal');
      if (cells[col]) seen[colorAt(row, col)] += 1;
    }
    const line = rows[row];
    if (line === null) continue;
    ensure(line && COLORS.includes(line.color), 'color en el banco');
    ensure(isWhole(line.count, rowCapacity(row)) && line.count > 0, 'cantidad en el banco');
    ensure(!cells[columnOf(row, line.color)], 'color repetido entre banco y ventanal');
    seen[line.color] += line.count;
  }
  let keys = 0;
  for (const item of broken) {
    if (item === 'key') keys++;
    else {
      ensure(COLORS.includes(item), 'color en el cajón');
      seen[item] += 1;
    }
  }
  ensure(keys === 0 || (keys === 1 && hasKey), 'llave repetida o en otro taller');
}

/**
 * Rechaza un estado que las reglas no podrían haber producido, para que el motor descarte
 * una partida guardada dañada. No recorre el registro.
 */
function checkState(state: VitralState): void {
  const { players, round, starter, current, keyHolder, trays, boards } = state;
  ensure(Array.isArray(players) && TRAYS_BY_COUNT[players.length], 'jugadores');
  ensure(isWhole(state.rng, 0xffffffff), 'azar');
  ensure(isWhole(round, MAX_ROUNDS) && round > 0, 'ronda');
  ensure(players.includes(starter), 'quién abre la ronda');
  ensure(current === null || players.includes(current), 'turno');
  ensure(keyHolder === null || players.includes(keyHolder), 'llave');
  ensure(Array.isArray(trays) && trays.length === trayCount(players.length), 'bandejas');
  ensure(boards, 'talleres');
  ensure(Array.isArray(state.log), 'registro');
  const seen = noGlass();
  for (const tray of trays) {
    checkGlass(tray, seen, 'una bandeja');
    ensure(total(tray) <= TRAY_SIZE, 'bandeja con demasiados vidrios');
  }
  checkGlass(state.center, seen, 'el mesón');
  // Una ronda solo se cierra, y la partida solo termina, sin vidrios por tomar (R21, R29).
  const empty = [...trays, state.center].every((glass) => total(glass) === 0);
  ensure((current === null) === empty, 'el turno no concuerda con los vidrios por tomar');
  checkGlass(state.bag, seen, 'el saco');
  checkGlass(state.kiln, seen, 'el horno');
  for (const player of players) checkBoard(boards[player], seen, player === keyHolder);
  ensure(
    COLORS.every((color) => seen[color] === GLASS_PER_COLOR),
    'no hay 20 vidrios de cada color',
  );
}

function copyGlass(glass: Glass): Glass {
  return { ...glass };
}

function copyBoard(board: Board): Board {
  return {
    rows: board.rows.map((line) => (line ? { color: line.color, count: line.count } : null)),
    wall: board.wall.map((cells) => cells.slice()),
    broken: board.broken.slice(),
    score: board.score,
  };
}

/** Copia una entrada sin compartir nada con el estado. Todo el registro es público (R39). */
function copyEvent(event: VitralEvent): VitralEvent {
  if (event.type === 'took') return { ...event, leftovers: copyGlass(event.leftovers) };
  if (event.type === 'roundStarted') return { ...event, trays: event.trays.map(copyGlass) };
  return { ...event };
}

/** R36 a R38: campo por campo, sin `rng`; igual para todos. */
function viewFor(state: VitralState): VitralView {
  checkState(state);
  return {
    players: [...state.players],
    round: state.round,
    starter: state.starter,
    current: state.current,
    trays: state.trays.map(copyGlass),
    center: copyGlass(state.center),
    keyHolder: state.keyHolder,
    boards: Object.fromEntries(
      state.players.map((player) => [player, copyBoard(state.boards[player] as Board)]),
    ),
    bag: copyGlass(state.bag),
    kiln: copyGlass(state.kiln),
    log: state.log.map(copyEvent),
  };
}

function emptyBoard(): Board {
  return {
    rows: INDICES.map(() => null),
    wall: INDICES.map(() => INDICES.map(() => false)),
    broken: [],
    score: 0,
  };
}

export const vitralGame: GameDefinition<VitralState, VitralMove, VitralView> = {
  id: 'vitral',
  stateVersion: 1,
  minPlayers: 2, // R1
  maxPlayers: 4,
  hasHiddenInfo: false, // R36
  setup(players, seed) {
    const count = trayCount(players.length);
    // R2, R3
    const bag = noGlass();
    for (const color of COLORS) bag[color] = GLASS_PER_COLOR;
    const filled = fillTrays(count, createRandom(seed), bag, noGlass());
    const first = players[0] as PlayerId; // R5
    return {
      rng: filled.rng,
      players: [...players],
      round: 1,
      starter: first,
      current: first,
      trays: filled.trays,
      center: noGlass(),
      keyHolder: null,
      boards: Object.fromEntries(players.map((player) => [player, emptyBoard()])), // R4
      bag: filled.bag,
      kiln: filled.kiln,
      log: [],
    };
  },
  activePlayers,
  legalMoves,
  applyMove,
  viewFor,
  result,
};
