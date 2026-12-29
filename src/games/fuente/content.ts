import type { PlayerId, Seat } from '../../engine';
import { joinNames, type Language, type Localized } from '../../i18n';
import type { GameContent } from '../registry';
import type { Card, CardKind, FuenteEvent } from './types';

export const fuenteContent: Localized<GameContent> = {
  es: {
    name: 'Pasa la fuente',
    description: 'Elige platos de sushi mientras las fuentes pasan de persona en persona y junta más puntos.',
    goal: 'Juntar más puntos que las demás personas en 3 rondas.',
    manual: [
      {
        title: 'Preparación',
        paragraphs: [
          'Juegan de 2 a 5 personas, en el orden en que se anotaron. La partida dura 3 rondas.',
          'Se barajan las 112 cartas, de 7 tipos de plato. Cada persona recibe una fuente de 8 cartas si son 2 o 3 personas, o de 7 si son 4 o 5.',
          'La fuente es tu conjunto de cartas para elegir: solo tú la ves. La mesa son los platos que ya tomaste, boca arriba, frente a ti. Al empezar, la mesa está vacía.',
          'Las cartas que no se reparten quedan en el mazo y no se usan.',
        ],
      },
      {
        title: 'Tu turno',
        paragraphs: [
          'Todas las personas eligen a la vez, en secreto, una carta de su fuente. Una vez elegida, no se puede cambiar.',
          'Cuando la última persona elige, las cartas se muestran boca arriba y van a la mesa de cada una.',
          'Luego cada fuente, con lo que le queda, pasa a otra persona. En las rondas 1 y 3 pasa a la siguiente persona de la mesa; en la 2, a la anterior. Con 2 personas, las fuentes se intercambian.',
          'Después de pasar las fuentes, si a cada una le queda una sola carta, esa carta va directo a la mesa de quien acaba de recibirla. No se elige.',
          'La pantalla no muestra las fuentes que ya pasaron: tendrás que recordarlas. Si juegan en un solo dispositivo, la pantalla pide pasarlo a cada persona antes de mostrar su fuente.',
        ],
      },
      {
        title: 'Los platos',
        paragraphs: [
          'Nigiri: vale 2 puntos cada uno. Ejemplo: 3 nigiris valen 6 puntos.',
          'Salsa de soja: sola no vale nada. Cada salsa suma 2 puntos a cada uno de tus nigiris. Ejemplo: 2 salsas y 2 nigiris dan 4 por los nigiris y 8 por las salsas, en total 12.',
          'Tempura: hay de langostino y de verdura. Cada pareja, una de cada clase, vale 8 puntos; las sueltas valen 0. Ejemplo: 3 de langostino y 1 de verdura forman una pareja: 8 puntos.',
          'Maki: cuentan las piezas, no las cartas. Ejemplo: un maki de 3 piezas y otro de 2 suman 5 piezas.',
          'Premio de maki: quien tenga más piezas gana 8 puntos. Con 3 o más personas, quien sigue gana 4. Si empatan en el primero, cada empatado recibe 4 y no hay segundo premio. Si empatan en el segundo, cada uno recibe 2. Con 2 personas solo hay primer premio, y sin piezas no se gana nada. Ejemplo: con 7, 5 y 2 piezas, 8 puntos para el de 7 y 4 para el de 5.',
          'Jengibre: vale 1 punto por cada otro tipo de plato en tu mesa. Los tipos son nigiri, salsa, maki, tempura, pez globo y mochi, y suma como máximo 6. Un tipo cuenta aunque sus platos valgan 0: una salsa sin nigiri también cuenta.',
          'Solo cuenta un jengibre por ronda; los demás valen 0. Ejemplo: con nigiri, maki y mochi son 3 puntos, aunque tengas dos jengibres.',
          'Pez globo: con uno en tu mesa vale 5 puntos. Con dos o más, cada uno resta 1: con 2 restan 2 y con 3 restan 3.',
          'Mochi: no puntúa durante la ronda. Se guarda y cuenta al final de la partida. También cuenta como tipo para el jengibre de la ronda en que lo tomaste.',
        ],
      },
      {
        title: 'Fin de ronda',
        paragraphs: [
          'La ronda termina cuando las fuentes se quedan sin cartas. Entonces se puntúa cada mesa con todo lo que tiene. Importan los platos, no el orden en que los tomaste.',
          'Después la mesa se vacía, salvo los mochis, que se guardan. Las cartas usadas salen de la partida y no se vuelve a barajar.',
          'Al terminar la ronda 1 o 2, cada persona recibe una fuente nueva del mazo y empieza la siguiente ronda.',
          'Al terminar cada ronda, la pantalla muestra el resumen de las mesas y los puntos.',
        ],
      },
      {
        title: 'Mochis y final',
        paragraphs: [
          'Al terminar la ronda 3, cada mochi suma 1 punto.',
          'Quien tenga más mochis suma 6 puntos más. Si varias personas empatan en el máximo, cada una suma 3. Si nadie tiene mochis, no hay premio.',
          'Gana quien tenga más puntos en total, con los mochis incluidos. Si hay empate, gana quien tenga más mochis. Si sigue igual, comparten la victoria.',
        ],
      },
    ],
  },
  en: {
    name: 'Pass the platter',
    description: 'Pick sushi dishes while the platters pass from person to person, and score the most points.',
    goal: 'Score more points than the others in 3 rounds.',
    manual: [
      {
        title: 'Setup',
        paragraphs: [
          'Two to five people play, in the order they were added. The game lasts 3 rounds.',
          'Shuffle the 112 cards, which show 7 kinds of dish. Each person gets a platter of 8 cards with 2 or 3 people, or 7 cards with 4 or 5.',
          'Your platter is the set of cards you choose from: only you can see it. Your table is the dishes you have taken, face up in front of you. At the start, your table is empty.',
          'Cards that are not dealt stay in the deck and are not used.',
        ],
      },
      {
        title: 'Your turn',
        paragraphs: [
          'Everyone chooses one card from their platter at the same time, in secret. Once chosen, it cannot be changed.',
          'When the last person chooses, the cards are shown face up and go to the table of each person.',
          'Then each platter, with whatever is left on it, passes to another person. In rounds 1 and 3 it passes to the next person at the table; in round 2, to the previous one. With 2 people, the platters just swap.',
          'After the platters pass, if each one has only one card left, that card goes straight to the table of whoever just received it. You do not choose it.',
          'The screen does not show the platters that already passed: you will have to remember them. If you play on one device, the screen asks you to pass it to each person before showing their platter.',
        ],
      },
      {
        title: 'The dishes',
        paragraphs: [
          'Nigiri: worth 2 points each. Example: 3 nigiri are worth 6 points.',
          'Soy sauce: worth nothing on its own. Each soy sauce adds 2 points to each of your nigiri. Example: 2 soy sauces and 2 nigiri give 4 for the nigiri and 8 for the soy sauces, 12 in total.',
          'Tempura: shrimp or vegetable. Each pair, one of each, is worth 8 points; single ones are worth 0. Example: 3 shrimp and 1 vegetable make one pair: 8 points.',
          'Maki: count pieces, not cards. Example: a 3-piece maki and a 2-piece maki make 5 pieces.',
          'Maki prize: the most pieces wins 8 points. With 3 or more people, second place gets 4. A tie for first gives 4 to each tied person, and there is no second prize. A tie for second gives 2 to each. With 2 people there is only the first prize, and with no pieces nothing is won. Example: with 7, 5 and 2 pieces, 8 points for the 7 and 4 for the 5.',
          'Ginger: 1 point for each other kind of dish on your table. The kinds are nigiri, soy sauce, maki, tempura, pufferfish and mochi, and it scores at most 6. A kind counts even if its dishes are worth 0: a soy sauce without nigiri still counts.',
          'Only one ginger counts per round; the others are worth 0. Example: with nigiri, maki and mochi it is 3 points, even if you have two ginger.',
          'Pufferfish: with one on your table, it is worth 5 points. With two or more, each one costs 1 point: 2 cost 2 and 3 cost 3.',
          'Mochi: it does not score during the round. It is kept and counts at the end of the game. It also counts as a kind for your ginger in the round you took it.',
        ],
      },
      {
        title: 'End of a round',
        paragraphs: [
          'The round ends when the platters run out of cards. Then each table is scored with everything on it. The order you took the dishes in does not matter.',
          'Then the tables are cleared, except the mochi, which are kept. Used cards leave the game and the deck is not shuffled again.',
          'After round 1 or 2, each person gets a new platter from the deck and the next round begins.',
          'At the end of each round, the screen shows a summary of the tables and the points.',
        ],
      },
      {
        title: 'Mochi and the end',
        paragraphs: [
          'At the end of round 3, each mochi is worth 1 point.',
          'Whoever has the most mochi gets 6 more points. If several people tie for the most, each gets 3. If nobody has mochi, there is no prize.',
          'The winner has the most total points, mochi included. If there is a tie, the person with more mochi wins. If it is still tied, they share the victory.',
        ],
      },
    ],
  },
};

export const cardTexts: Localized<Record<CardKind, { name: string; rule: string }>> = {
  es: {
    nigiri: { name: 'Nigiri', rule: 'Vale 2 puntos.' },
    soySauce: { name: 'Salsa de soja', rule: 'Suma 2 puntos a cada uno de tus nigiris.' },
    maki2: { name: 'Maki de 2 piezas', rule: 'Cuenta 2 piezas para el premio de maki.' },
    maki3: { name: 'Maki de 3 piezas', rule: 'Cuenta 3 piezas para el premio de maki.' },
    shrimpTempura: {
      name: 'Tempura de langostino',
      rule: 'Con una de verdura, cada pareja vale 8 puntos.',
    },
    vegetableTempura: {
      name: 'Tempura de verdura',
      rule: 'Con una de langostino, cada pareja vale 8 puntos.',
    },
    ginger: { name: 'Jengibre', rule: '1 punto por cada otro tipo; solo cuenta un jengibre por ronda.' },
    pufferfish: { name: 'Pez globo', rule: 'Uno vale 5 puntos; dos o más restan 1 cada uno.' },
    mochi: { name: 'Mochi', rule: 'Al final, 1 punto; quien tenga más suma 6.' },
  },
  en: {
    nigiri: { name: 'Nigiri', rule: 'Worth 2 points.' },
    soySauce: { name: 'Soy sauce', rule: 'Adds 2 points to each of your nigiri.' },
    maki2: { name: '2-piece maki', rule: 'Counts 2 pieces for the maki prize.' },
    maki3: { name: '3-piece maki', rule: 'Counts 3 pieces for the maki prize.' },
    shrimpTempura: {
      name: 'Shrimp tempura',
      rule: 'With a vegetable one, each pair is worth 8 points.',
    },
    vegetableTempura: {
      name: 'Vegetable tempura',
      rule: 'With a shrimp one, each pair is worth 8 points.',
    },
    ginger: { name: 'Ginger', rule: '1 point per other kind on table; one ginger counts per round.' },
    pufferfish: { name: 'Pufferfish', rule: 'One is worth 5 points; two or more cost 1 each.' },
    mochi: { name: 'Mochi', rule: 'At the end, 1 point; whoever has most adds 6.' },
  },
};

/** Elige el texto según el idioma. */
function pick(language: Language, es: string, en: string): string {
  return language === 'en' ? en : es;
}

/** Pares de nombre y valor, en el orden de la mesa. Quien no esté en `seats` no aparece. */
function byTable<T>(
  seats: readonly Seat[],
  record: Record<PlayerId, T>,
): { name: string; value: NonNullable<T> }[] {
  return seats.flatMap((seat) => {
    const value = record[seat.id];
    return value === undefined || value === null ? [] : [{ name: seat.name, value }];
  });
}

/** Nombre corto de la carta en minúsculas: "nigiri", "maki de 2 piezas" / "2-piece maki". */
function cardName(card: Card, language: Language): string {
  return cardTexts[language][card.kind].name.toLowerCase();
}

/** "sumó 21 puntos", "perdió 1 punto", "no sumó ni perdió puntos". */
function pointsPhrase(points: number, language: Language): string {
  if (points === 0) return pick(language, 'no sumó ni perdió puntos', 'scored no points');
  const amount = Math.abs(points);
  if (language === 'en') {
    const unit = amount === 1 ? 'point' : 'points';
    return points > 0 ? `scored ${amount} ${unit}` : `lost ${amount} ${unit}`;
  }
  const unit = amount === 1 ? 'punto' : 'puntos';
  return points > 0 ? `sumó ${amount} ${unit}` : `perdió ${amount} ${unit}`;
}

/** Oración completa, con punto final, para una entrada del registro. */
export function describeFuenteEvent(
  event: FuenteEvent,
  seats: readonly Seat[],
  language: Language = 'es',
): string {
  switch (event.type) {
    case 'revealed': {
      const parts = byTable(seats, event.cards).map(
        ({ name, value }) => `${name}: ${cardName(value, language)}`,
      );
      return `${parts.join('; ')}.`;
    }
    case 'lastCards': {
      const parts = byTable(seats, event.cards).map(
        ({ name, value }) => `${name}, ${cardName(value, language)}`,
      );
      const lead = pick(language, 'Último plato', 'Last dish');
      return `${lead}: ${parts.join('; ')}.`;
    }
    case 'roundScored': {
      const parts = byTable(seats, event.results).map(
        ({ name, value }) =>
          `${name} ${pointsPhrase(value.roundPoints, language)} (total ${value.total})`,
      );
      const lead = pick(language, `Fin de la ronda ${event.round}`, `Round ${event.round} ends`);
      return `${lead}: ${joinNames(language, parts)}.`;
    }
    case 'dealt': {
      const count = event.handSize;
      return pick(
        language,
        `Empieza la ronda ${event.round}: cada fuente tiene ${count} ${count === 1 ? 'carta' : 'cartas'}.`,
        `Round ${event.round} begins: each platter has ${count} ${count === 1 ? 'card' : 'cards'}.`,
      );
    }
    case 'gameScored': {
      const parts = byTable(seats, event.results).map(({ name, value }) => {
        const mochis = pick(
          language,
          `${value.mochis} ${value.mochis === 1 ? 'mochi' : 'mochis'}`,
          `${value.mochis} mochi`,
        );
        const points = value.mochiPoints;
        const pointsText = pick(
          language,
          `${points} ${points === 1 ? 'punto' : 'puntos'} por mochis`,
          `${points} ${points === 1 ? 'point' : 'points'} from mochi`,
        );
        return `${name}, ${mochis} (${pointsText}), total ${value.total}`;
      });
      const lead = pick(language, 'Mochis y total al final', 'Mochi and total at the end');
      return `${lead}: ${parts.join('; ')}.`;
    }
  }
}
