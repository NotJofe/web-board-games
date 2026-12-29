import type { PlayerId, Seat } from '../../engine';
import { joinNames, type Language, type Localized } from '../../i18n';
import type { GameContent } from '../registry';
import type { LudoEvent, LudoExtraTurnReason } from './types';

export const ludoContent: Localized<GameContent> = {
  es: {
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
  },
  en: {
    name: 'Ludo',
    description: 'Bring your tokens out of home, capture your opponents\' tokens and get three to the goal before anyone else.',
    goal: 'Get 3 of your 4 tokens to the goal first.',
    manual: [
      {
        title: 'Setup',
        paragraphs: [
          'Two to four people play. Each seat has its start and its home, marked on the board.',
          'Each person has 4 tokens. At the beginning, one is already on the start and the other three are at home.',
          'The first person at the table starts, and turns follow that order. Use a single six-sided die.',
        ],
      },
      {
        title: 'Your turn',
        paragraphs: [
          'When it is your turn, press "Roll" and check the number on the die.',
          'Then choose the token you want to move. Only the tokens that can advance with that number are offered.',
          'A token leaves home only with a 6, and goes to your start. The others advance exactly the number on the die.',
          'If two of your tokens are on the same square, it does not matter which one you move: only one option is offered.',
          'If no token can move, or there is only one option, the game goes on by itself after a short pause.',
          'If you do not roll again, the turn passes to the next person at the table.',
        ],
      },
      {
        title: 'Captures and safe squares',
        paragraphs: [
          'If your token ends on a common square where there are rival tokens, those tokens go back home. Only the square where your token ends counts: passing over does not capture.',
          'The safe squares are the starts and the stars. Nobody captures there, and tokens of any seat can share them. The home lanes and the goal are safe too.',
          'Leaving home does not capture either: if there are rivals on your start, you share the square.',
          'Your tokens can share a square, but they do not protect each other. If a rival lands there, on a common square that is not safe, all those tokens go home.',
        ],
      },
      {
        title: 'Rolling again',
        paragraphs: [
          'You roll again if any of these happens: you roll a 6, you capture one or more tokens, or one of your tokens reaches the goal.',
          'Even if several happen at once, you roll again only once. A 6 gives another roll even if you could not move.',
          'Three 6s in a row: the third one does not count. You do not move anything with it, and you lose the turn. What you did with the first two stays.',
        ],
      },
      {
        title: 'Reaching the goal',
        paragraphs: [
          'Each seat has a home lane that leads to the center, the goal. Only your own tokens enter your home lane, and nobody can capture you there.',
          'To reach the goal you need the exact number. If the number is larger, that token does not move, but your other tokens can.',
          'A token on the goal no longer moves. If one of your tokens is very close, you may wait several turns for the right number. That is normal.',
        ],
      },
      {
        title: 'The end',
        paragraphs: [
          'The first person to get 3 of their 4 tokens to the goal wins. The fourth can stay wherever it is. The game ends at that moment, even if you rolled a 6.',
          'There are no ties or second place, and no scores. Only the winner is decided.',
        ],
      },
    ],
  },
};

const reasonText: Record<LudoExtraTurnReason, string> = {
  six: 'por sacar un 6',
  capture: 'por capturar',
  goal: 'por llegar a la meta',
};

const reasonTextEn: Record<LudoExtraTurnReason, string> = {
  six: 'for rolling a 6',
  capture: 'for capturing',
  goal: 'for reaching the goal',
};

/** Oración en español para una entrada del registro. Sin colores ni casillas: el tablero no los muestra. */
function describeLudoEventEs(event: LudoEvent, seats: readonly Seat[]): string {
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
      return `Vuelve a lanzar ${joinNames('es', event.reasons.map((reason) => reasonText[reason]))}.`;
    }
  }
}

/** English sentence for a log entry. No colors or squares: the board does not show them. */
function describeLudoEventEn(event: LudoEvent, seats: readonly Seat[]): string {
  const seatName = (player: PlayerId): string | undefined =>
    seats.find((seat) => seat.id === player)?.name;
  const nameOf = (player: PlayerId): string => seatName(player) ?? 'Someone';

  switch (event.type) {
    case 'rolled':
      return `${nameOf(event.player)} rolled a ${event.value}.`;
    case 'threeSixes':
      return 'Third 6 in a row: the turn ends.';
    case 'noMoves':
      return "Can't move any token.";
    case 'moved': {
      if (event.from === -1) {
        return `${nameOf(event.player)} brought a token out of home.`;
      }
      const distance = event.to - event.from;
      const unit = distance === 1 ? 'square' : 'squares';
      return `${nameOf(event.player)} moved a token ${distance} ${unit}.`;
    }
    case 'captured':
      return `Captured one of ${seatName(event.player) ?? 'someone'}'s tokens.`;
    case 'finished':
      return 'The token reached the goal.';
    case 'won':
      return `${nameOf(event.player)} won the game.`;
    case 'passed':
      return `${nameOf(event.player)} passed.`;
    case 'extraTurn': {
      if (event.reasons.length === 0) return 'Rolls again.';
      return `Rolls again ${joinNames('en', event.reasons.map((reason) => reasonTextEn[reason]))}.`;
    }
  }
}

/** Oración en `language` para una entrada del registro. */
export function describeLudoEvent(
  event: LudoEvent,
  seats: readonly Seat[],
  language: Language = 'es',
): string {
  return language === 'en' ? describeLudoEventEn(event, seats) : describeLudoEventEs(event, seats);
}
