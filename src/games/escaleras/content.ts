import type { PlayerId, Seat } from '../../engine';
import type { Language, Localized } from '../../i18n';
import type { GameContent } from '../registry';
import type { LaddersEvent } from './types';

export const laddersContent: Localized<GameContent> = {
  es: {
    name: 'Escaleras y serpientes',
    description: 'Un juego de azar para 2 a 6 personas: sube por las escaleras, evita las serpientes y llega primero a la 100.',
    goal: 'Llegar primero a la casilla 100 con tu ficha.',
    manual: [
      {
        title: 'Preparación',
        paragraphs: [
          'Juegan de 2 a 6 personas. Cada una tiene una ficha, y todas empiezan fuera del tablero, en la Salida.',
          'El tablero tiene 100 casillas numeradas en zigzag. La 1 está abajo a la izquierda y la 100 arriba a la izquierda. En cada partida, cada extremo de una escalera o serpiente se mueve hasta 2 casillas dentro de su fila. Durante la partida no cambian.',
          'Empieza la primera persona de la lista y el turno sigue ese orden. Se usa un solo dado de 6 caras.',
        ],
      },
      {
        title: 'Tu turno',
        paragraphs: [
          'Cuando te toque, pulsa "Lanzar". Tu ficha avanza tantas casillas como indique el dado.',
          'Si sacas un 6, vuelves a lanzar. No hay límite de seises seguidos, y vuelves a lanzar aunque en esa tirada hayas subido, bajado o rebotado.',
          'Con cualquier otro número, el turno pasa a la siguiente persona de la lista. Después de la última vuelve la primera.',
        ],
      },
      {
        title: 'Escaleras y serpientes',
        paragraphs: [
          'Solo cuenta la casilla donde termina tu ficha. Pasar por encima de una escalera o de una serpiente no tiene efecto.',
          'Si caes en el inicio de una escalera, subes hasta la casilla donde termina. Si caes en la cabeza de una serpiente, bajas hasta su cola.',
          'Ejemplo: si una escalera va de la 4 a la 25 y sacas un 4 desde la Salida, caes en su inicio y subes a la 25.',
          'Ejemplo: si una serpiente va de la 23 a la 5 y estás en la 20 y sacas un 3, caes en su cabeza y bajas a la 5.',
          'Varias fichas pueden estar en la misma casilla. No se comen ni se empujan.',
        ],
      },
      {
        title: 'Llegar a la 100',
        paragraphs: [
          'Para ganar, tu ficha tiene que llegar exactamente a la 100. Si el dado te lleva más allá, la ficha rebota: llega a la 100 y retrocede lo que sobra.',
          'Ejemplo: estás en la 98 y sacas un 5. Llegarías a la 103, así que llegas a la 100 y retrocedes 3. Quedas en la 97.',
          'Si después del rebote caes en una casilla con efecto, también se aplica. Por ejemplo, si una serpiente va de la 97 a la 76 y rebotas en la 97, la serpiente te lleva a la 76.',
        ],
      },
      {
        title: 'Final',
        paragraphs: [
          'Gana quien primero llega a la casilla 100. La partida termina en ese momento, aunque hayas sacado un 6.',
          'No hay empates ni segundo puesto. Solo se decide quién gana: no hay puntajes ni desempates.',
        ],
      },
    ],
  },
  en: {
    name: 'Snakes and ladders',
    description: 'A game of chance for 2 to 6 people: climb the ladders, avoid the snakes and be the first to reach square 100.',
    goal: 'Be the first to reach square 100 with your token.',
    manual: [
      {
        title: 'Setup',
        paragraphs: [
          'Two to six people play. Each person has one token, and all tokens start off the board, at the Start.',
          'The board has 100 squares numbered in a zigzag. Square 1 is at the bottom left and square 100 is at the top left. In each game, each end of a ladder or snake moves up to 2 squares within its row. During the game they do not change.',
          'The first person in the list starts, and turns follow that order. Use a single six-sided die.',
        ],
      },
      {
        title: 'Your turn',
        paragraphs: [
          'When it is your turn, press "Roll". Your token moves as many squares as the die shows.',
          'If you roll a 6, you roll again. There is no limit on 6s in a row, and you roll again even if you climbed, slid or bounced on that roll.',
          'With any other number, the turn passes to the next person in the list. After the last person, the first one goes again.',
        ],
      },
      {
        title: 'Ladders and snakes',
        paragraphs: [
          'Only the square where your token ends counts. Passing over a ladder or a snake has no effect.',
          'If you land on the bottom of a ladder, you climb to the square at its top. If you land on a snake\'s head, you slide down to its tail.',
          'Example: if a ladder goes from square 4 to square 25, and you are on the Start and roll a 4, you land on its bottom and climb to square 25.',
          'Example: if a snake goes from square 23 to square 5, and you are on square 20 and roll a 3, you land on its head and slide down to square 5.',
          'Several tokens can be on the same square. They do not capture or push each other.',
        ],
      },
      {
        title: 'Reaching square 100',
        paragraphs: [
          'To win, your token must land exactly on square 100. If the die takes you past it, the token bounces: it reaches 100 and moves back what is left over.',
          'Example: you are on square 98 and roll a 5. You would reach 103, so you get to 100 and move back 3. You end on square 97.',
          'If you land on a square with an effect after bouncing, the effect applies too. For example, if a snake goes from 97 to 76 and you bounce onto 97, the snake takes you to 76.',
        ],
      },
      {
        title: 'The end',
        paragraphs: [
          'The first person to reach square 100 wins. The game ends at that moment, even if you rolled a 6.',
          'There are no ties and no second place. Only the winner is decided: there are no scores or tiebreakers.',
        ],
      },
    ],
  },
};

/** Oración en español para una entrada del registro. Sin género: no nombra a nadie salvo donde hace falta. */
function describeLaddersEventEs(event: LaddersEvent, seats: readonly Seat[]): string {
  const nameOf = (player: PlayerId): string =>
    seats.find((seat) => seat.id === player)?.name ?? 'Alguien';

  switch (event.type) {
    case 'rolled':
      return `${nameOf(event.player)} sacó un ${event.value}.`;
    case 'moved':
      return `Avanzó a la casilla ${event.to}.`;
    case 'bounced':
      return `Rebotó y quedó en la casilla ${event.to}.`;
    case 'climbed':
      return `Subió por una escalera hasta la ${event.to}.`;
    case 'slid':
      return `Bajó por una serpiente hasta la ${event.to}.`;
    case 'extraTurn':
      return 'Vuelve a lanzar por sacar un 6.';
    case 'won':
      return `${nameOf(event.player)} ganó la partida.`;
  }
}

/** English sentence for a log entry. No gender: nobody is named unless needed. */
function describeLaddersEventEn(event: LaddersEvent, seats: readonly Seat[]): string {
  const nameOf = (player: PlayerId): string =>
    seats.find((seat) => seat.id === player)?.name ?? 'Someone';

  switch (event.type) {
    case 'rolled':
      return `${nameOf(event.player)} rolled a ${event.value}.`;
    case 'moved':
      return `Moved to square ${event.to}.`;
    case 'bounced':
      return `Bounced back and landed on square ${event.to}.`;
    case 'climbed':
      return `Climbed a ladder to square ${event.to}.`;
    case 'slid':
      return `Slid down a snake to square ${event.to}.`;
    case 'extraTurn':
      return 'Rolls again for rolling a 6.';
    case 'won':
      return `${nameOf(event.player)} won the game.`;
  }
}

/** Oración en `language` para una entrada del registro. */
export function describeLaddersEvent(
  event: LaddersEvent,
  seats: readonly Seat[],
  language: Language = 'es',
): string {
  return language === 'en'
    ? describeLaddersEventEn(event, seats)
    : describeLaddersEventEs(event, seats);
}
