// @ts-expect-error El proyecto no incluye los tipos de Node; Vitest sí corre sobre Node.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildRoute, GAP, planFor, type Measures, type Mode, type Tile } from '../trailRoute';

const EPS = 1e-6;
/** Barra de idioma (44 px) más el relleno superior de la portada: ahí empieza el hueco. */
const SLOT_TOP = 68;

const widths = [...new Set([...Array.from({ length: 141 }, (_, i) => 320 + i * 16), 831, 832, 1231, 1232, 2560])]
  .sort((a, b) => a - b);

/** Alto mínimo del hueco en casillas, leído de la hoja de estilos: es lo que garantiza el CSS. */
const CSS = String(readFileSync('src/app/Catalog.module.css', 'utf8'));
function minCells(mode: Mode): number {
  for (const [, selectors, body] of CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const found = /min-height:\s*calc\(var\(--cell\)\s*\*\s*([\d.]+)\)/.exec(body as string);
    if (found && (selectors as string).includes(`[data-mode='${mode}'] .slot`)) return Number(found[1]);
  }
  throw new Error(`sin alto mínimo del hueco para el modo ${mode}`);
}

/**
 * Medidas como las que da Catalog.module.css: `extra` es lo que el hueco crece sobre su mínimo y
 * `content` el alto del título y las tarjetas. La portada deja media casilla bajo el hueco.
 */
function layout(width: number, extra: number, content: number): Measures {
  const plan = planFor(width);
  const { mode, cell } = plan;
  const wide = Math.min(width, 1024) - 40;
  const right = (width + wide) / 2;
  const left = mode === 'stack' ? right - wide : right - 5 * cell;
  const bottom = SLOT_TOP + minCells(mode) * cell + extra;
  const top = bottom + cell / 2;
  const { above, below } = padding(width);
  return {
    width,
    plan,
    slot: { left, right, top: SLOT_TOP, bottom },
    games: { top, bottom: top + above + content + below },
  };
}

/** Relleno de `.games .inner`, arriba y abajo de las tarjetas. */
function padding(width: number) {
  const { mode, cell } = planFor(width);
  const air = Math.min(112, Math.max(64, width * 0.1));
  return {
    above: Math.max(air, cell * 1.5 + GAP * (mode === 'margin' ? 1.5 : 2.5)),
    below: Math.max(air, cell * 2 + GAP * 3),
  };
}

const cases = widths.flatMap((width) =>
  [0, 13.7, 75, 263, 600, 1400].flatMap((extra) =>
    [600, 777.5, 2400, 5200].map((height) => ({
      id: `ancho ${width}, extra ${extra}, juegos ${height}`,
      measures: layout(width, extra, height),
    })),
  ),
);

function check(mode: Mode, problem: (m: Measures, tiles: Tile[]) => string | null) {
  const failures: string[] = [];
  let seen = 0;
  for (const { id, measures } of cases) {
    if (measures.plan.mode !== mode) continue;
    seen++;
    const found = problem(measures, buildRoute(measures));
    if (found) failures.push(`${id}: ${found}`);
  }
  expect(seen).toBeGreaterThan(0);
  expect(failures.slice(0, 3), `${failures.length} de ${seen} casos`).toEqual([]);
}

const at = (t: Tile) => `(${t.x.toFixed(1)}, ${t.y.toFixed(1)})`;

describe.each<Mode>(['stack', 'split', 'margin'])('camino en modo %s', (mode) => {
  it('todas las coordenadas son finitas', () => {
    check(mode, (_m, tiles) =>
      tiles.length > 0 && tiles.every((t) => Number.isFinite(t.x) && Number.isFinite(t.y)) ? null : 'vacío o no finito',
    );
  });

  it('ninguna casilla se monta sobre otra', () => {
    check(mode, ({ plan }, tiles) => {
      for (let i = 0; i < tiles.length; i++) {
        for (let j = i + 1; j < tiles.length; j++) {
          const a = tiles[i]!;
          const b = tiles[j]!;
          if (Math.abs(a.x - b.x) < plan.cell - EPS && Math.abs(a.y - b.y) < plan.cell - EPS) {
            return `${i} ${at(a)} y ${j} ${at(b)}, paso ${plan.cell.toFixed(1)}`;
          }
        }
      }
      return null;
    });
  });

  it('paso exacto en una sola dirección en todo el camino, salvo la casilla del salto', () => {
    check(mode, ({ plan }, tiles) => {
      for (let i = 1; i < tiles.length; i++) {
        const a = tiles[i - 1]!;
        const b = tiles[i]!;
        if (b.jump) continue;
        const [small, large] = [Math.abs(b.x - a.x), Math.abs(b.y - a.y)].sort((x, y) => x - y);
        if (small! > EPS || Math.abs(large! - plan.cell) > EPS) {
          return `${i - 1} ${at(a)} -> ${i} ${at(b)}, paso ${plan.cell.toFixed(1)}`;
        }
      }
      return null;
    });
  });

  it('solo la casilla del cruce pisa el borde de la sección, y queda centrada', () => {
    check(mode, ({ plan, games }, tiles) => {
      const half = plan.cell * 0.46;
      const on = tiles.filter((t) => Math.abs(t.y - games!.top) <= half + EPS);
      if (on.length !== 1) return `${on.length} casillas sobre el borde: ${on.map(at).join(' ')}`;
      return Math.abs(on[0]!.y - games!.top) > EPS ? `descentrada ${at(on[0]!)} / ${games!.top}` : null;
    });
  });

  it('no entra en la zona de las tarjetas ni en el pie', () => {
    check(mode, ({ plan, width, slot, games }, tiles) => {
      const half = plan.cell * 0.46;
      const { above, below } = padding(width);
      const cards = { left: width - slot.right, right: slot.right, top: games!.top + above, bottom: games!.bottom - below };
      for (const t of tiles) {
        if (t.y + half > games!.bottom + EPS) return `en el pie: ${at(t)}, la sección acaba en ${games!.bottom.toFixed(1)}`;
        if (t.x + half > cards.left + EPS && t.x - half < cards.right - EPS && t.y + half > cards.top + EPS && t.y - half < cards.bottom - EPS) {
          return `sobre las tarjetas: ${at(t)}, tarjetas y ${cards.top.toFixed(1)}-${cards.bottom.toFixed(1)}`;
        }
      }
      return null;
    });
  });

  it('con el alto mínimo de hueco del CSS ninguna casilla queda por encima de slot.top', () => {
    const failures = widths
      .filter((width) => planFor(width).mode === mode)
      .flatMap((width) => {
        const measures = layout(width, 0, 800);
        const { cell } = measures.plan;
        const top = Math.min(...buildRoute(measures).map((t) => t.y - cell * 0.46));
        return top < measures.slot.top - EPS
          ? [`ancho ${width}: sube ${(measures.slot.top - top).toFixed(1)} px (paso ${cell.toFixed(1)}, hueco ${minCells(mode)} casillas)`]
          : [];
      });
    expect(failures.slice(0, 3), `${failures.length} anchos`).toEqual([]);
  });

  it('las casillas de la portada caben en el hueco reservado (no tapan la barra superior)', () => {
    check(mode, ({ plan, slot, games }, tiles) => {
      const half = plan.cell * 0.46;
      const bad = tiles.find(
        (t) =>
          t.y < games!.top - EPS &&
          (t.y - half < slot.top - EPS || t.y + half > slot.bottom + EPS || t.x - half < slot.left - EPS || t.x + half > slot.right + EPS),
      );
      return bad ? `casilla ${at(bad)}, hueco desde y=${slot.top}, paso ${plan.cell.toFixed(1)}` : null;
    });
  });

  it('sale y entra totalmente fuera de la pantalla, y ese es el único salto', () => {
    check(mode, ({ plan, width }, tiles) => {
      const half = plan.cell / 2;
      const jumps = tiles.flatMap((t, i) => (t.jump ? [i] : []));
      if (jumps.length !== 1) return `${jumps.length} saltos`;
      const out = tiles[jumps[0]! - 1]!;
      const back = tiles[jumps[0]!]!;
      if (out.x - half < width - EPS) return `no sale entera: ${at(out)}`;
      if (back.x + half > EPS) return `no entra desde fuera: ${at(back)}`;
      // Aparte de esas dos filas, nada queda cortado por los lados.
      const cut = tiles.find((t) => t.y !== out.y && t.y !== back.y && (t.x - half < -EPS || t.x + half > width + EPS));
      return cut ? `casilla fuera de la pantalla ${at(cut)}` : null;
    });
  });

  it(
    mode === 'margin'
      ? 'sale y entra a la misma altura'
      : 'sale por la franja sobre las tarjetas y entra por la franja bajo ellas',
    () => {
      check(mode, ({ plan, width, games }, tiles) => {
        const half = plan.cell * 0.46;
        const first = tiles.findIndex((t) => t.jump);
        const out = tiles[first - 1]!;
        const back = tiles[first]!;
        if (mode === 'margin') {
          return Math.abs(out.y - back.y) > EPS ? `sale en ${at(out)} y entra en ${at(back)}` : null;
        }
        const { above, below } = padding(width);
        if (out.y - half < games!.top - EPS || out.y + half > games!.top + above + EPS) {
          return `no sale por la franja superior: ${at(out)}`;
        }
        if (back.y - half < games!.bottom - below - EPS || back.y + half > games!.bottom + EPS) {
          return `no entra por la franja inferior: ${at(back)}`;
        }
        return null;
      });
    },
  );
});

describe('medidas nulas o sin secciones', () => {
  const full = (width: number) => layout(width, 0, 800);
  const finite = (tiles: Tile[]) => tiles.every((t) => Number.isFinite(t.x) && Number.isFinite(t.y));

  it.each([390, 900, 1600])('ancho %i: sin la sección de juegos queda el tramo de la portada', (width) => {
    const tiles = buildRoute({ ...full(width), games: null });
    expect(tiles.length).toBeGreaterThan(0);
    expect(finite(tiles)).toBe(true);
    expect(tiles.some((t) => t.jump)).toBe(false);
  });

  it.each([390, 900, 1600])('ancho %i: ancho, paso, hueco o secciones a cero', (width) => {
    const base = full(width);
    const zero = { top: 0, bottom: 0 };
    const variants: Measures[] = [
      { ...base, width: 0 },
      { ...base, width: -1 },
      { ...base, plan: { ...base.plan, cell: 0 } },
      { ...base, plan: planFor(0) },
      { ...base, slot: { left: 0, right: 0, ...zero } },
      { ...base, slot: { ...base.slot, bottom: base.slot.top } },
      { ...base, games: zero },
      { ...base, games: { top: 500, bottom: 500 } },
    ];
    for (const measures of variants) {
      const tiles = buildRoute(measures);
      expect(tiles.length).toBeLessThan(1000);
      expect(tiles.every((t) => Number.isFinite(t.x) && Number.isFinite(t.y))).toBe(true);
    }
  });
});
