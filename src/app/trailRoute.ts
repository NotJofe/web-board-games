/** Geometría del camino de la portada: funciones puras sobre medidas en píxeles de la portada. */

export type Mode = 'stack' | 'split' | 'margin';

export interface Plan {
  mode: Mode;
  /** Paso entre casillas. */
  cell: number;
}

/** Aire mínimo entre una casilla y el pie de la sección de juegos. */
export const GAP = 22;

/** Ancho máximo y relleno lateral de `.inner` en Catalog.module.css. */
const CONTENT = 1024;
const PADDING = 20;

/**
 * - `margin`: cabe una calle de casillas en el margen derecho.
 * - `split`: texto y camino en dos columnas, sin margen libre.
 * - `stack`: camino debajo del texto.
 */
export function planFor(width: number): Plan {
  const content = Math.min(width, CONTENT) - 2 * PADDING;
  if (width < 832) {
    const columns = Math.max(8, Math.round(content / 55));
    return { mode: 'stack', cell: content / columns };
  }
  // Dos casillas y media a la derecha del contenido: la calle y un poco de aire.
  const side = (width - content) / 2;
  if (side >= 124) return { mode: 'margin', cell: Math.min(70, side * 0.38) };
  return { mode: 'split', cell: Math.min(64, content * 0.072) };
}

export interface Measures {
  width: number;
  plan: Plan;
  /** Hueco reservado en la portada para el comienzo del camino. */
  slot: { left: number; right: number; top: number; bottom: number };
  games: { top: number; bottom: number } | null;
}

export interface Tile {
  /** Centro de la casilla. */
  x: number;
  y: number;
  /** No es contigua a la anterior: las fichas aparecen en ella sin deslizarse. */
  jump?: boolean;
}

/**
 * El paso es siempre `cell`. La portada deja media casilla bajo el hueco, así la que cruza
 * a la sección de juegos queda centrada sobre el borde.
 */
export function buildRoute({ width, plan, slot, games }: Measures): Tile[] {
  const { mode, cell } = plan;
  if (width <= 0 || cell <= 0 || slot.right <= slot.left) return [];
  const half = cell / 2;
  const tiles: Tile[] = [];
  const add = (x: number, y: number) => tiles.push({ x, y });
  /** Avanza hacia la derecha hasta que una casilla queda entera fuera de la pantalla. */
  const exitRight = (from: number, y: number) => {
    for (let x = from; ; x += cell) {
      add(x, y);
      if (x - half >= width) return;
    }
  };

  const columns = Math.max(2, Math.round((slot.right - slot.left) / cell));
  const x = (column: number) => slot.left + half + column * cell;
  const rows = Math.floor((slot.bottom - slot.top) / cell + 0.01);
  /** Tramos horizontales separados por una casilla que baja. */
  const serpentine = (runs: number, firstRow: (row: number) => number, endsLeft: boolean) => {
    for (let run = 0; run < runs; run++) {
      const leftward = (runs - 1 - run) % 2 === (endsLeft ? 0 : 1);
      for (let i = 0; i < columns; i++) add(x(leftward ? columns - 1 - i : i), firstRow(run * 2));
      // La bajada tras el último tramo la decide quien llama.
      if (run < runs - 1) add(x(leftward ? 0 : columns - 1), firstRow(run * 2 + 1));
    }
  };

  if (mode === 'margin') {
    const runs = rows > 9 ? 5 : 3;
    const total = Math.max(rows, runs * 2 - 1);
    const y = (row: number) => slot.bottom - half - (total - 1 - row) * cell;
    serpentine(runs, y, false);
    for (let row = runs * 2 - 1; row < total; row++) add(x(columns - 1), y(row));
  } else {
    // `n` tramos ocupan `2n - 1` filas: se usan solo los que caben en el hueco.
    const runs = Math.min(mode === 'split' ? 4 : 3, Math.max(2, Math.floor((rows + 1) / 2)));
    const y = (row: number) => slot.bottom - half - (runs * 2 - 2 - row) * cell;
    serpentine(runs, y, true);
  }
  if (!games) return tiles;

  /** Fila `n` de la sección de juegos; la 0 es la que pisa el borde. */
  const row = (n: number) => games.top + n * cell;
  /** La última que cabe sobre el pie: es la franja bajo las tarjetas. */
  const last = Math.max(2, Math.floor((games.bottom - GAP - half - games.top) / cell));
  const contentLeft = width - slot.right;
  /** Entra por la izquierda desde fuera de la pantalla hasta `to`. */
  const enterLeft = (to: number, y: number) => {
    const xs = [to];
    while (xs[0]! + half > 0) xs.unshift(xs[0]! - cell);
    const start = tiles.length;
    for (const at of xs) add(at, y);
    tiles[start]!.jump = true;
  };
  /** Cruza al pie y termina junto al borde derecho del contenido. */
  const finish = (from: number) => {
    for (let at = from; at + half <= slot.right + 0.01; at += cell) add(at, row(last));
  };

  if (mode === 'margin') {
    const corner = x(columns - 1);
    add(corner, row(0));
    add(corner, row(1));
    add(corner + cell, row(1));
    const lane = corner + 2 * cell;
    // Sale y vuelve a entrar a media altura: un margen arriba y el otro abajo.
    const turn = Math.max(1, Math.round(last / 2));
    for (let n = 1; n <= turn; n++) add(lane, row(n));
    exitRight(lane + cell, row(turn));
    const mirror = width - lane;
    enterLeft(mirror, row(turn));
    for (let n = turn + 1; n <= last; n++) add(mirror, row(n));
    finish(mirror + cell);
  } else {
    add(x(0), row(0));
    exitRight(x(0), row(1));
    enterLeft(contentLeft + half, row(last));
    finish(contentLeft + half + cell);
  }

  return tiles;
}
