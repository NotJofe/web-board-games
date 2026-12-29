import type { CardKind } from '..';
import { DishIcon } from './DishIcon';

/** Dibujo de un plato para las fichas del manual. */
export function FuenteManualIcon({ id }: { id: string }) {
  return <DishIcon kind={id as CardKind} />;
}
