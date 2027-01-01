// Rivales de Vitral. Deciden solo con la vista, que es pública y sin dueño: juegan por
// `view.current`. Las citas (R#) son de docs/juegos/vitral.md.
import type { Bot, PlayerId } from '../../engine';
import {
  BROKEN_PENALTIES,
  BROKEN_SIZE,
  COLORS,
  COLOR_BONUS,
  COLUMN_BONUS,
  MAX_ROUNDS,
  ROW_BONUS,
  WALL_SIZE,
  addToBoard,
  brokenPenalty,
  columnOf,
  completeRows,
  movesFor,
  placementPoints,
  resolveBoard,
  rowCapacity,
  wallBonus,
} from './rules';
import type { Board, Glass, GlassColor, VitralMove, VitralView } from './types';

const ROWS = Array.from({ length: WALL_SIZE }, (_, i) => i);

/**
 * Un rival justo, no el más fuerte posible. Para el fuerte: `plies` 800, `closeness` 1,
 * `explore` 0.35 y `priorSpread` 1.2.
 */
const TUNING = {
  /** Turnos simulados por decisión: limita el tiempo sin mirar el reloj. */
  plies: 150,
  /** Parte de las visitas de la favorita que necesita una jugada para poder elegirse. */
  closeness: 0.05,
  /** Cuánta probabilidad de ganar puede ceder esa jugada frente a la favorita. */
  slack: 0.1,
  /** Cuánto se exploran jugadas que de entrada no parecen las mejores. */
  explore: 6,
  /** Puntos de diferencia que hacen a una jugada claramente menos probable. */
  priorSpread: 1.6,
  /** Azar, en puntos, de las jugadas simuladas. */
  noise: 1,
  /** Probabilidad de montar en una ronda una casilla concreta de cada fila. */
  reach: [0.55, 0.5, 0.42, 0.34, 0.26],
  /** Filas que se montan por ronda, según su tamaño. */
  rate: [0.8, 0.75, 0.65, 0.5, 0.35],
  /** Parte del valor de una fila que se reconoce a medias: durante la ronda y al cerrarla. */
  progress: 0.8,
  carry: 0.6,
  /** Lo que vale abrir la ronda siguiente. */
  opening: 1.2,
};

// ---------------------------------------------------------------------------
// Valoración
// ---------------------------------------------------------------------------

type Wall = readonly (readonly boolean[])[];

/** Rondas que faltan, a ojo: las que necesita la fila más adelantada de la mesa (R29). */
function roundsAhead(walls: readonly Wall[], round: number): number {
  let missing = WALL_SIZE;
  for (const wall of walls) {
    for (const cells of wall) missing = Math.min(missing, cells.filter((cell) => !cell).length);
  }
  return Math.min(missing + 0.4, MAX_ROUNDS - round);
}

/** Puntos que promete un ventanal en las rondas que faltan, con las bonificaciones (R30). */
function potential(wall: Wall, rounds: number): number {
  const reach = TUNING.reach.map((chance) => 1 - (1 - chance) ** rounds);
  const columns = [1, 1, 1, 1, 1];
  const colors = [1, 1, 1, 1, 1];
  let value = 0;
  for (const row of ROWS) {
    const cells = wall[row] as readonly boolean[];
    let first = 0;
    let second = 0;
    for (const col of ROWS) {
      if (cells[col]) continue;
      (columns[col] as number) *= reach[row] as number;
      (colors[(col + 2 * row) % WALL_SIZE] as number) *= reach[row] as number;
      const { points } = placementPoints(wall, row, col);
      if (points > first) {
        second = first;
        first = points;
      } else if (points > second) second = points;
    }
    value += (TUNING.rate[row] as number) * rounds * ((first + second) / 2);
  }
  for (const i of ROWS) {
    value += COLUMN_BONUS * (columns[i] as number) + COLOR_BONUS * (colors[i] as number);
  }
  return value;
}

/** Lo que vale montar cada color en cada fila: puntos de ahora y lo que abre después. */
type Worth = Record<GlassColor, number>[];

function worthTable(wall: Wall, rounds: number, ahead: boolean): Worth {
  const base = potential(wall, rounds);
  return ROWS.map((row) => {
    const values = {} as Record<GlassColor, number>;
    for (const color of COLORS) {
      const col = columnOf(row, color);
      if (wall[row]?.[col]) {
        values[color] = 0;
        continue;
      }
      const next = wall.map((cells, i) =>
        i === row ? cells.map((cell, j) => cell || j === col) : cells,
      );
      let value = placementPoints(wall, row, col).points + potential(next, rounds) - base;
      // Completar la fila acaba la partida: atrae a quien va ganando.
      if (next[row]?.every(Boolean)) value += ROW_BONUS + (ahead ? 3 : -3);
      values[color] = Math.max(0.3, value);
    }
    return values;
  });
}

/** Resta de agregar `extra` huecos a un cajón con `used` ocupados. */
function brokenCost(used: number, extra: number): number {
  let cost = 0;
  const end = Math.min(BROKEN_SIZE, used + extra);
  for (let i = used; i < end; i++) cost += BROKEN_PENALTIES[i] as number;
  return cost;
}

/** Valor inmediato de una jugada para quien la hace. */
function quickValue(board: Board, worth: Worth, move: VitralMove, count: number, key: boolean) {
  const used = board.broken.length + (key ? 1 : 0);
  let value = key ? TUNING.opening - brokenCost(board.broken.length, 1) : 0;
  if (move.row === null) return value - brokenCost(used, count);
  const capacity = rowCapacity(move.row);
  const held = board.rows[move.row]?.count ?? 0;
  const filled = Math.min(capacity, held + count);
  const done = (glass: number) =>
    glass === capacity ? 1 : TUNING.progress * (glass / capacity) ** 1.3;
  value += (worth[move.row] as Worth[number])[move.color] * (done(filled) - done(held));
  return value - brokenCost(used, held + count - filled);
}

// ---------------------------------------------------------------------------
// Simulación de la ronda: no hay azar hasta que se acaban los vidrios
// ---------------------------------------------------------------------------

interface Table {
  trays: Glass[];
  center: Glass;
  boards: Board[];
  /** Índice de quien tiene la llave, o -1. */
  key: number;
  current: number;
}

interface Context {
  round: number;
  starter: number;
  worth: Worth[];
  random: () => number;
}

function isEmpty(glass: Glass): boolean {
  return COLORS.every((color) => glass[color] === 0);
}

/** La mesa tras una jugada, sin las bandejas vacías. No modifica la recibida. */
function play(table: Table, move: VitralMove): Table {
  const { source, color, row } = move;
  const { current } = table;
  let { trays, center, key } = table;
  let count: number;
  let takesKey = false;
  if (source === 'center') {
    count = center[color];
    center = { ...center, [color]: 0 };
    takesKey = key < 0;
    if (takesKey) key = current;
  } else {
    const tray = trays[source] as Glass;
    count = tray[color];
    center = { ...center };
    for (const other of COLORS) if (other !== color) center[other] += tray[other];
    trays = trays.slice();
    trays.splice(source, 1);
  }
  const boards = table.boards.slice();
  boards[current] = addToBoard(boards[current] as Board, row, color, count, takesKey).board;
  return { trays, center, boards, key, current: (current + 1) % boards.length };
}

function isOver(table: Table): boolean {
  return table.trays.length === 0 && isEmpty(table.center);
}

/** Jugadas de la mesa sin repetir bandejas iguales. */
function options(table: Table): VitralMove[] {
  const moves = movesFor(table.trays, table.center, table.boards[table.current] as Board);
  const repeated = table.trays.map((tray, i) =>
    table.trays.some((other, j) => j < i && COLORS.every((color) => other[color] === tray[color])),
  );
  return repeated.includes(true)
    ? moves.filter((move) => move.source === 'center' || !repeated[move.source])
    : moves;
}

function rate(context: Context, table: Table, move: VitralMove): number {
  const { current } = table;
  const fromCenter = move.source === 'center';
  const glass = move.source === 'center' ? table.center : (table.trays[move.source] as Glass);
  return quickValue(
    table.boards[current] as Board,
    context.worth[current] as Worth,
    move,
    glass[move.color],
    fromCenter && table.key < 0,
  );
}

function sigmoid(value: number): number {
  return 1 / (1 + Math.exp(-value));
}

/** Cómo queda cada quien al cerrar la ronda: de 0 (pierde seguro) a 1 (gana seguro). */
function outcome(context: Context, table: Table): number[] {
  const boards = table.boards.map((board) => resolveBoard(board).board);
  const walls = boards.map((board) => board.wall);
  const ended = context.round >= MAX_ROUNDS || walls.some((wall) => completeRows(wall) > 0);
  const rounds = ended ? 0 : roundsAhead(walls, context.round);
  const opener = table.key < 0 ? context.starter : table.key;
  const totals = boards.map((board, i) => {
    if (ended) return board.score + wallBonus(board.wall).points + completeRows(board.wall) / 100;
    let value = board.score + potential(board.wall, rounds);
    board.rows.forEach((line, row) => {
      if (!line) return;
      const worth = ((context.worth[i] as Worth)[row] as Worth[number])[line.color];
      value += TUNING.carry * worth * (line.count / rowCapacity(row));
    });
    return i === opener ? value + TUNING.opening : value;
  });
  return totals.map((total, i) => {
    let best = -Infinity;
    totals.forEach((other, j) => {
      if (j !== i) best = Math.max(best, other);
    });
    const lead = total - best;
    // Al terminar solo importa ganar; un resto premia perder por menos.
    return ended
      ? 0.9 * sigmoid(lead * 2) + 0.1 * sigmoid(lead / 15)
      : sigmoid(lead / (7 + 2 * rounds));
  });
}

// ---------------------------------------------------------------------------
// Búsqueda: un árbol que crece por las jugadas prometedoras, y el resto de la ronda a ojo
// ---------------------------------------------------------------------------

interface Node {
  table: Table;
  /** Resultado exacto si la ronda acaba aquí. */
  final: number[] | null;
  moves: VitralMove[];
  priors: number[];
  children: (Node | null)[];
  visits: number[];
  sums: number[];
  total: number;
}

function createNode(context: Context, table: Table): Node {
  const final = isOver(table) ? outcome(context, table) : null;
  const moves = final ? [] : options(table);
  const values = moves.map((move) => rate(context, table, move));
  const top = Math.max(...values);
  const weights = values.map((value) => Math.exp((value - top) / TUNING.priorSpread));
  const sum = weights.reduce((a, b) => a + b, 0);
  return {
    table,
    final,
    moves,
    priors: weights.map((weight) => weight / sum),
    children: moves.map(() => null),
    visits: moves.map(() => 0),
    sums: moves.map(() => 0),
    total: 0,
  };
}

/** Índice de la jugada que conviene mirar ahora. */
function select(node: Node, fallback: number): number {
  const spread = TUNING.explore * Math.sqrt(node.total + 1);
  let best = 0;
  let bestScore = -Infinity;
  for (let i = 0; i < node.moves.length; i++) {
    const visits = node.visits[i] as number;
    const mean = visits > 0 ? (node.sums[i] as number) / visits : fallback;
    const score = mean + (spread * (node.priors[i] as number)) / (1 + visits);
    if (score > bestScore) {
      best = i;
      bestScore = score;
    }
  }
  return best;
}

function search(context: Context, root: Node): void {
  let plies = 0;
  while (plies < TUNING.plies) {
    const path: { node: Node; index: number }[] = [];
    let node = root;
    let fresh = false;
    while (!node.final && !fresh) {
      const seen = node.sums.reduce((a, b) => a + b, 0);
      const index = select(node, node.total > 0 ? seen / node.total : 0.5);
      path.push({ node, index });
      let child = node.children[index] as Node | null;
      if (!child) {
        child = createNode(context, play(node.table, node.moves[index] as VitralMove));
        node.children[index] = child;
        fresh = true;
        plies++;
      }
      node = child;
    }
    let { table } = node;
    while (!node.final && !isOver(table)) {
      let best: VitralMove | null = null;
      let bestValue = -Infinity;
      for (const move of movesFor(
        table.trays,
        table.center,
        table.boards[table.current] as Board,
      )) {
        const value = rate(context, table, move) + context.random() * TUNING.noise;
        if (value > bestValue) {
          best = move;
          bestValue = value;
        }
      }
      table = play(table, best as VitralMove);
      plies++;
    }
    const values = node.final ?? outcome(context, table);
    plies++;
    for (const { node: step, index } of path) {
      (step.visits[index] as number) += 1;
      (step.sums[index] as number) += values[step.table.current] as number;
      step.total += 1;
    }
  }
}

/**
 * Sortea entre la favorita y las jugadas parecidas, según cuánto se exploraron. Ninguna
 * empeora mucho el resultado ni rompe más vidrios que la favorita.
 */
function pickClose(root: Node, random: () => number): number {
  const top = Math.max(...root.visits);
  const favorite = root.visits.indexOf(top);
  const mean = (i: number) => (root.sums[i] as number) / (root.visits[i] as number);
  const broken = (i: number) =>
    root.children[i]?.table.boards[root.table.current]?.broken.length ?? BROKEN_SIZE;
  const weights = root.visits.map((visits, i) =>
    i === favorite ||
    (visits >= top * TUNING.closeness &&
      mean(i) >= mean(favorite) - TUNING.slack &&
      broken(i) <= broken(favorite))
      ? visits
      : 0,
  );
  let rest = random() * weights.reduce((a, b) => a + b, 0);
  const index = weights.findIndex((weight) => (rest -= weight) < 0);
  return index < 0 ? favorite : index;
}

function chooseNormal(
  view: VitralView,
  legalMoves: VitralMove[],
  random: () => number,
): VitralMove {
  const boards = view.players.map((player) => view.boards[player] as Board);
  const walls = boards.map((board) => board.wall);
  const rounds = Math.max(0, roundsAhead(walls, view.round) - 1);
  const context: Context = {
    round: view.round,
    starter: view.players.indexOf(view.starter),
    worth: boards.map((board, i) => {
      const rivals = boards.filter((_, j) => j !== i).map((other) => other.score);
      return worthTable(board.wall, rounds, board.score > Math.max(...rivals));
    }),
    random,
  };
  // La simulación quita las bandejas vacías: se recuerda el número real de cada una.
  const numbers = view.trays.flatMap((tray, i) => (isEmpty(tray) ? [] : [i]));
  const root = createNode(context, {
    trays: numbers.map((i) => view.trays[i] as Glass),
    center: view.center,
    boards,
    key: view.keyHolder === null ? -1 : view.players.indexOf(view.keyHolder),
    current: view.players.indexOf(view.current as PlayerId),
  });
  if (root.moves.length > 1) search(context, root);
  const best = pickClose(root, random);
  const { source, color, row } = root.moves[best] as VitralMove;
  const real = source === 'center' ? source : (numbers[source] as number);
  return legalMoves.find(
    (move) => move.source === real && move.color === color && move.row === row,
  ) as VitralMove;
}

// ---------------------------------------------------------------------------
// Fácil
// ---------------------------------------------------------------------------

/** Cuánto se deja llevar por una corazonada, en puntos. */
const EASY_NOISE = 5;

/**
 * Mira solo su taller y esta ronda: llenar filas, los puntos que dan y no romper. No ve
 * bonificaciones, ni lo que deja a los demás, ni que conviene acabar la partida.
 */
function chooseEasy(
  view: VitralView,
  legalMoves: VitralMove[],
  random: () => number,
): VitralMove {
  const board = view.boards[view.current as PlayerId] as Board;
  let best = legalMoves[0] as VitralMove;
  let bestValue = -Infinity;
  for (const move of legalMoves) {
    const { source, color, row } = move;
    const glass = source === 'center' ? view.center : (view.trays[source] as Glass);
    const key = source === 'center' && view.keyHolder === null;
    const after = addToBoard(board, row, color, glass[color], key);
    let value = brokenPenalty(board.broken.length) - brokenPenalty(after.board.broken.length);
    value -= after.discarded;
    if (row !== null) {
      const filled = (after.board.rows[row]?.count ?? 0) / rowCapacity(row);
      const { points } = placementPoints(board.wall, row, columnOf(row, color));
      value += filled === 1 ? 2 + points : 2 * filled;
      value += random() * EASY_NOISE;
    }
    if (value > bestValue) {
      best = move;
      bestValue = value;
    }
  }
  return best;
}

export const vitralNormalBot: Bot<VitralView, VitralMove> = {
  chooseMove: (view, legalMoves, random) =>
    legalMoves.length < 2
      ? (legalMoves[0] as VitralMove)
      : chooseNormal(view, legalMoves, random),
};

export const vitralEasyBot: Bot<VitralView, VitralMove> = {
  chooseMove: (view, legalMoves, random) => chooseEasy(view, legalMoves, random),
};
