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

/** Medidas como las que da Catalog.module.css: `extra` es lo que el hueco crece sobre su mínimo. */
function layout(width: number, extra: number, gamesHeight: number): Measures {
  const plan = planFor(width);
  const { mode, cell } = plan;
  const content = Math.min(width, 1024) - 40;
  const right = (width + content) / 2;
  const left = mode === 'stack' ? right - content : right - 5 * cell;
  const bottom = SLOT_TOP + minCells(mode) * cell + extra;
  const top = bottom + GAP;
  return {
    width,
    plan,
    slot: { left, right, top: SLOT_TOP, bottom },
    games: { top, bottom: top + gamesHeight },
    upcoming: { top: top + gamesHeight },
  };
}

const cases = widths.flatMap((width) =>
  [0, 13.7, 75, 263, 600, 1400].flatMap((extra) =>
    [600, 777.5, 2400].map((height) => ({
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

  it('las contiguas están a un paso exacto en una sola dirección', () => {
    check(mode, ({ plan, games }, tiles) => {
      for (let i = 1; i < tiles.length; i++) {
        const a = tiles[i - 1]!;
        const b = tiles[i]!;
        if (b.jump || (a.y < games!.top && b.y > games!.top)) continue;
        const [small, large] = [Math.abs(b.x - a.x), Math.abs(b.y - a.y)].sort((x, y) => x - y);
        if (small! > EPS || Math.abs(large! - plan.cell) > EPS) {
          return `${i - 1} ${at(a)} -> ${i} ${at(b)}, paso ${plan.cell.toFixed(1)}`;
        }
      }
      return null;
    });
  });

  it('ninguna cruza ni toca un borde de sección', () => {
    check(mode, ({ plan, games }, tiles) => {
      const half = plan.cell * 0.46;
      const bad = tiles.find((t) => [games!.top, games!.bottom].some((edge) => Math.abs(t.y - edge) <= half + EPS));
      return bad ? `casilla ${at(bad)} sobre un borde (${games!.top.toFixed(1)} / ${games!.bottom.toFixed(1)})` : null;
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
          t.y < games!.top &&
          (t.y - half < slot.top - EPS || t.y + half > slot.bottom + EPS || t.x - half < slot.left - EPS || t.x + half > slot.right + EPS),
      );
      return bad ? `casilla ${at(bad)}, hueco desde y=${slot.top}, paso ${plan.cell.toFixed(1)}` : null;
    });
  });

  it('sale entera por la derecha y vuelve a entrar por la izquierda en "Próximamente"', () => {
    check(mode, ({ plan, width, upcoming }, tiles) => {
      const half = plan.cell / 2;
      const first = tiles.findIndex((t) => t.y > upcoming!.top);
      if (first < 1) return 'no hay casillas en "Próximamente"';
      const out = tiles[first - 1]!;
      const back = tiles[first]!;
      if (out.x - half < width - EPS) return `no sale entera: ${at(out)}`;
      if (back.x + half > EPS) return `no entra desde fuera: ${at(back)}`;
      if (!back.jump || tiles.filter((t) => t.jump).length !== 1) return 'el salto no está solo en la entrada';
      // Aparte de la salida, nada queda cortado por los lados.
      const exitRow = out.y;
      const cut = tiles.slice(0, first).find((t) => t.y !== exitRow && (t.x - half < -EPS || t.x + half > width + EPS));
      return cut ? `casilla fuera de la pantalla ${at(cut)}` : null;
    });
  });
});

describe('medidas nulas o sin secciones', () => {
  const full = (width: number) => layout(width, 0, 800);

  it.each([390, 900, 1600])('ancho %i: sin juegos, sin próximos o sin ninguno', (width) => {
    for (const games of [full(width).games, null]) {
      for (const upcoming of [full(width).upcoming, null]) {
        const tiles = buildRoute({ ...full(width), games, upcoming });
        expect(tiles.length).toBeGreaterThan(0);
        expect(tiles.every((t) => Number.isFinite(t.x) && Number.isFinite(t.y))).toBe(true);
      }
    }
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
      { ...base, games: zero, upcoming: { top: 0 } },
      { ...base, games: { top: 500, bottom: 500 } },
    ];
    for (const measures of variants) {
      const tiles = buildRoute(measures);
      expect(tiles.length).toBeLessThan(1000);
      expect(tiles.every((t) => Number.isFinite(t.x) && Number.isFinite(t.y))).toBe(true);
    }
  });
});
