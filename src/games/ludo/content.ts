import type { PlayerId, Seat } from '../../engine';
import type { GameContent } from '../registry';
import type { LudoEvent, LudoExtraTurnReason } from './types';

export const ludoContent: GameContent = {
  name: 'Ludo',
  description: 'Saca tus fichas de casa, captura las rivales y lleva tres a la meta antes que nadie.',
  goal: 'Llevar primero 3 de tus 4 fichas a la meta.',
  manual: [
    {
      title: 'Preparación',
      paragraphs: [
        'Juegan de 2 a 4 personas. Cada puesto tiene su salida y su casa, marcadas en el tablero.',
        'Cada persona tiene 4 fichas. Al empezar, una ya está en su salida y las otras tres están en casa.',
        'Empieza la primera persona de la mesa y el turno sigue ese orden. Se usa un solo dado de 6 caras.',
      ],
    },
    {
      title: 'Tu turno',
      paragraphs: [
        'Cuando te toque, pulsa "Lanzar" y mira el número del dado.',
        'Después eliges la ficha que quieres mover. Solo se ofrecen las fichas que pueden avanzar con ese número.',
        'Una ficha sale de casa solo con un 6, y llega a tu salida. Las demás avanzan exactamente lo que marca el dado.',
        'Si tienes dos fichas en la misma casilla, da lo mismo cuál mueves: se ofrece una sola opción.',
        'Si ninguna ficha puede moverse, o solo hay una opción, el juego sigue solo tras una breve pausa.',
        'Si no vuelves a lanzar, le toca a la siguiente persona de la mesa.',
      ],
    },
    {
      title: 'Capturas y casillas seguras',
      paragraphs: [
        'Si tu ficha termina en una casilla común donde hay fichas rivales, esas fichas vuelven a su casa. Solo cuenta la casilla donde termina: pasar por encima no captura.',
        'Las casillas seguras son las salidas y las estrellas. Ahí nadie captura, y pueden convivir fichas de cualquier puesto. Los pasillos y la meta también son seguros.',
        'Salir de casa tampoco captura: si hay rivales en tu salida, conviven.',
        'Tus fichas pueden compartir casilla, pero no se protegen. Si un rival cae allí, en una casilla común y no segura, todas esas fichas vuelven a casa.',
      ],
    },
    {
      title: 'Volver a lanzar',
      paragraphs: [
        'Vuelves a lanzar si pasa alguna de estas cosas: sacas un 6, capturas una o más fichas, o una de tus fichas llega a la meta.',
        'Aunque se den varias a la vez, solo vuelves a lanzar una vez. El 6 da otro tiro aunque no hayas podido mover.',
        'Tres 6 seguidos: el tercero no vale. No mueves nada con él y pierdes el turno. Lo que hiciste con los dos primeros se queda.',
      ],
    },
    {
      title: 'Llegar a la meta',
      paragraphs: [
        'Cada puesto tiene un pasillo que lleva al centro, la meta. Solo entran a tu pasillo tus fichas, y ahí nadie te captura.',
        'Para llegar a la meta necesitas el número exacto. Si el número es mayor, esa ficha no se mueve, pero tus otras fichas sí pueden moverse.',
        'Una ficha en la meta ya no se mueve. Si te queda una ficha muy cerca, puedes esperar varios turnos a que salga el número justo. Es normal.',
      ],
    },
    {
      title: 'Final',
      paragraphs: [
        'Gana quien primero lleva 3 de sus 4 fichas a la meta. La cuarta puede quedar donde esté. La partida termina en ese momento, aunque hayas sacado un 6.',
        'No hay empates ni segundo puesto, y no hay puntajes. Solo se decide quién gana.',
      ],
    },
  ],
};

/** Une frases en español: "a", "a y b", "a, b y c". */
function joinSpanish(items: readonly string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} y ${items[items.length - 1]}`;
}

const reasonText: Record<LudoExtraTurnReason, string> = {
  six: 'por sacar un 6',
  capture: 'por capturar',
  goal: 'por llegar a la meta',
};

/** Oración en español para una entrada del registro. Sin colores ni casillas: el tablero no los muestra. */
export function describeLudoEvent(event: LudoEvent, seats: readonly Seat[]): string {
  const seatName = (player: PlayerId): string | undefined =>
    seats.find((seat) => seat.id === player)?.name;
  const nameOf = (player: PlayerId): string => seatName(player) ?? 'Alguien';

  switch (event.type) {
    case 'rolled':
      return `${nameOf(event.player)} sacó un ${event.value}.`;
    case 'threeSixes':
      return 'Es el tercer 6 seguido: pierde el turno.';
    case 'noMoves':
      return 'No puede mover ninguna ficha.';
    case 'moved': {
      if (event.from === -1) {
        return `${nameOf(event.player)} sacó una ficha de su casa.`;
      }
      const distance = event.to - event.from;
      const unit = distance === 1 ? 'casilla' : 'casillas';
      return `${nameOf(event.player)} movió una ficha ${distance} ${unit}.`;
    }
    case 'captured':
      return `Capturó una ficha de ${seatName(event.player) ?? 'alguien'}.`;
    case 'finished':
      return 'La ficha llegó a la meta.';
    case 'won':
      return `${nameOf(event.player)} ganó la partida.`;
    case 'passed':
      return `${nameOf(event.player)} pasó.`;
    case 'extraTurn': {
      if (event.reasons.length === 0) return 'Vuelve a lanzar.';
      return `Vuelve a lanzar ${joinSpanish(event.reasons.map((reason) => reasonText[reason]))}.`;
    }
  }
}
