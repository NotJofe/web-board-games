// Agrupa los platos de una mesa para dibujarlos. No calcula puntos.
import type { Card, CardKind, DishType } from '..';
import { DISH_TYPE } from '..';

const KIND_ORDER: readonly CardKind[] = [
  'nigiri',
  'soySauce',
  'maki3',
  'maki2',
  'shrimpTempura',
  'vegetableTempura',
  'ginger',
  'pufferfish',
  'mochi',
];

export interface KindCount {
  kind: CardKind;
  count: number;
}

export function countKinds(table: readonly Card[]): KindCount[] {
  return KIND_ORDER.map((kind) => ({
    kind,
    count: table.filter((card) => card.kind === kind).length,
  })).filter((group) => group.count > 0);
}

export function byType(table: readonly Card[]): { type: DishType; kinds: KindCount[] }[] {
  const groups: { type: DishType; kinds: KindCount[] }[] = [];
  for (const group of countKinds(table)) {
    const type = DISH_TYPE[group.kind];
    const last = groups.at(-1);
    if (last?.type === type) last.kinds.push(group);
    else groups.push({ type, kinds: [group] });
  }
  return groups;
}
