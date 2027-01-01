import { GlassPiece, type PieceId } from './GlassPiece';

/** Dibujo de un vidrio o de la llave para las fichas del manual. */
export function VitralManualIcon({ id }: { id: string }) {
  return <GlassPiece id={id as PieceId} />;
}
