/** Geometría del camino de la portada: funciones puras sobre medidas en píxeles de la portada. */

export type Mode = 'stack' | 'split' | 'margin';

export interface Plan {
  mode: Mode;
  /** Paso entre casillas. */
  cell: number;
}

/** Aire entre una casilla y el borde de su sección. */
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
    const columns = Math.max(7, Math.round(content / 64));
    return { mode: 'stack', cell: content / columns };
  }
  // Dos casillas y media a la derecha del contenido: la calle y un poco de aire.
  const side = (width - content) / 2;
  const beside = Math.min(83, side * 0.45);
  if (beside >= 56) return { mode: 'margin', cell: beside };
  return { mode: 'split', cell: Math.min(75, content * 0.085) };
}

export interface Measures {
  width: number;
  plan: Plan;
  /** Hueco reservado en la portada para el comienzo del camino. */
  slot: { left: number; right: number; top: number; bottom: number };
  games: { top: number; bottom: number } | null;
  upcoming: { top: number } | null;
}

export interface Tile {
  /** Centro de la casilla. */
  x: number;
  y: number;
  /** No es contigua a la anterior: las fichas aparecen en ella sin deslizarse. */
  jump?: boolean;
}

export function buildRoute({ width, plan, slot, games, upcoming }: Measures): Tile[] {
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
    // Cada tramo ocupa dos filas: se usan solo los que caben en el hueco.
    const runs = Math.min(mode === 'split' ? 4 : 3, Math.max(2, Math.floor(rows / 2)));
    // Tras el último tramo quedan dos filas: la bajada y el borde de la sección.
    const y = (row: number) => slot.bottom - half - (runs * 2 - 1 - row) * cell;
    serpentine(runs, y, true);
    add(x(0), y(runs * 2 - 1));
  }

  if (games) {
    const first = games.top + GAP + half;
    if (mode === 'margin') {
      const corner = x(columns - 1);
      add(corner, first);
      add(corner + cell, first);
      const lane = corner + 2 * cell;
      add(lane, first);
      // Paso exacto, como en el resto: lo que sobre queda como aire bajo la salida.
      const steps = Math.max(0, Math.floor((games.bottom - GAP - half - first) / cell));
      for (let i = 1; i <= steps; i++) add(lane, first + i * cell);
      exitRight(lane + cell, first + steps * cell);
    } else {
      exitRight(x(0), first);
    }
  }

  if (upcoming) {
    const y = upcoming.top + GAP + half;
    const contentLeft = width - slot.right;
    const end = mode === 'margin' ? contentLeft + 5 * cell : width * 0.6;
    const start = tiles.length;
    for (let at = -half; at + half <= end; at += cell) add(at, y);
    if (tiles[start]) tiles[start].jump = true;
  }

  return tiles;
}
