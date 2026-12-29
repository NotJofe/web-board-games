import type { PlayerId, Seat } from '../../engine';
import type { GameContent } from '../registry';
import type { LaddersEvent } from './types';

export const laddersContent: GameContent = {
  name: 'Escaleras y serpientes',
  description: 'Un juego de azar para 2 a 6 personas: sube por las escaleras, evita las serpientes y llega primero a la 100.',
  goal: 'Llegar primero a la casilla 100 con tu ficha.',
  manual: [
    {
      title: 'Preparación',
      paragraphs: [
        'Juegan de 2 a 6 personas. Cada una tiene una ficha, y todas empiezan fuera del tablero, en la Salida.',
        'El tablero tiene 100 casillas numeradas en zigzag. La 1 está abajo a la izquierda y la 100 arriba a la izquierda. Las escaleras y las serpientes son siempre las mismas.',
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
        'Ejemplo: estás en la Salida y sacas un 4. Caes en la 4, que es el inicio de una escalera, así que subes a la 25.',
        'Ejemplo: estás en la 20 y sacas un 3. Caes en la 23, que es la cabeza de una serpiente, así que bajas a la 5.',
        'Varias fichas pueden estar en la misma casilla. No se comen ni se empujan.',
      ],
    },
    {
      title: 'Llegar a la 100',
      paragraphs: [
        'Para ganar, tu ficha tiene que llegar exactamente a la 100. Si el dado te lleva más allá, la ficha rebota: llega a la 100 y retrocede lo que sobra.',
        'Ejemplo: estás en la 98 y sacas un 5. Llegarías a la 103, así que llegas a la 100 y retrocedes 3. Quedas en la 97.',
        'Si después del rebote caes en una casilla con efecto, también se aplica. Por ejemplo, desde la 97 la serpiente te lleva a la 76.',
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
};

/** Oración en español para una entrada del registro. Sin género: no nombra a nadie salvo donde hace falta. */
export function describeLaddersEvent(event: LaddersEvent, seats: readonly Seat[]): string {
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
