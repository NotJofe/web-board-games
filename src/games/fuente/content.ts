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
          'Después de pasar las fuentes, si a cada una le queda una sola carta, esa carta va directo a la mesa de quien acaba de recibirla. No se elige. En la última elección, la pantalla muestra las dos cartas de la fuente que vas a recibir: una te llegará sola, según cuál tome la otra persona.',
          'La pantalla no muestra las fuentes que ya pasaron: tendrás que recordarlas. La única excepción son las dos cartas de la última elección. Si juegan en un solo dispositivo, la pantalla pide pasarlo a cada persona antes de mostrar su fuente.',
        ],
      },
      {
        title: 'Los platos',
        paragraphs: ['Estos son los platos y lo que valen. Los dibujos muestran cada carta.'],
        entries: [
          {
            name: 'Nigiri',
            icons: ['nigiri'],
            text: 'Cada nigiri vale 2 puntos.',
            examples: [{ icons: ['nigiri', 'nigiri', 'nigiri'], result: '6 puntos' }],
          },
          {
            name: 'Salsa de soja',
            icons: ['soySauce'],
            text: 'Sola no vale nada. Cada salsa suma 2 puntos a cada uno de tus nigiris.',
            examples: [
              { icons: ['soySauce'], result: '0 puntos' },
              {
                icons: ['nigiri', 'nigiri', 'soySauce', 'soySauce'],
                result: '12 puntos en total',
              },
            ],
          },
          {
            name: 'Tempura',
            icons: ['shrimpTempura', 'vegetableTempura'],
            text: 'Cada pareja, una de langostino y una de verdura, vale 8 puntos. Las sueltas valen 0.',
            examples: [
              { icons: ['shrimpTempura', 'vegetableTempura'], result: '8 puntos' },
              {
                icons: ['shrimpTempura', 'shrimpTempura', 'shrimpTempura', 'vegetableTempura'],
                result: '8 puntos en total',
              },
            ],
          },
          {
            name: 'Maki',
            icons: ['maki2', 'maki3'],
            text: 'Cuentan las piezas, no las cartas. Quien tenga más piezas gana 8 puntos, y con 3 o más personas quien sigue gana 4. Si empatan en el primero, cada uno recibe 4 y no hay segundo premio; si empatan en el segundo, cada uno recibe 2. Con 2 personas solo hay primer premio, y sin piezas no se gana nada.',
            examples: [{ icons: ['maki3', 'maki2'], result: '5 piezas' }],
          },
          {
            name: 'Jengibre',
            icons: ['ginger'],
            text: 'Vale 1 punto por cada otro tipo de plato en tu mesa, hasta 6: nigiri, salsa, maki, tempura, pez globo y mochi. Cada tipo cuenta aunque sus platos valgan 0, y las dos clases de tempura cuentan como un solo tipo, igual que las dos de maki. Solo cuenta un jengibre por ronda; los demás valen 0.',
            examples: [
              {
                icons: ['ginger', 'nigiri', 'maki2', 'mochi'],
                result: '3 puntos por el jengibre',
              },
              {
                icons: ['ginger', 'ginger', 'nigiri', 'maki2', 'mochi'],
                result: '3 puntos por los dos jengibres',
              },
            ],
          },
          {
            name: 'Pez globo',
            icons: ['pufferfish'],
            text: 'Si tienes uno solo, vale 5 puntos. Si tienes dos o más, cada uno resta 1, así que el total puede ser negativo.',
            examples: [
              { icons: ['pufferfish'], result: '5 puntos' },
              { icons: ['pufferfish', 'pufferfish'], result: '−2 puntos' },
            ],
          },
          {
            name: 'Mochi',
            icons: ['mochi'],
            text: 'No puntúa durante la ronda. Al final de la partida, cada uno vale 1 punto, y quien tenga más suma 6 (3 para cada empatado). También cuenta como tipo para el jengibre de la ronda en que lo tomaste.',
            examples: [
              {
                icons: ['mochi', 'mochi', 'mochi'],
                result: '3 puntos, o 9 si tienes más que nadie',
              },
            ],
          },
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
          'After the platters pass, if each one has only one card left, that card goes straight to the table of whoever just received it. You do not choose it. In the last choice, the screen shows the two cards of the platter you are going to receive: one will come to you on its own, depending on which one the other person takes.',
          'The screen does not show the platters that already passed: you will have to remember them. The only exception is the two cards of the last choice. If you play on one device, the screen asks you to pass it to each person before showing their platter.',
        ],
      },
      {
        title: 'The dishes',
        paragraphs: ['These are the dishes and what they are worth. The drawings show each card.'],
        entries: [
          {
            name: 'Nigiri',
            icons: ['nigiri'],
            text: 'Each nigiri is worth 2 points.',
            examples: [{ icons: ['nigiri', 'nigiri', 'nigiri'], result: '6 points' }],
          },
          {
            name: 'Soy sauce',
            icons: ['soySauce'],
            text: 'Alone, it is worth nothing. Each soy sauce adds 2 points to each of your nigiri.',
            examples: [
              { icons: ['soySauce'], result: '0 points' },
              {
                icons: ['nigiri', 'nigiri', 'soySauce', 'soySauce'],
                result: '12 points in total',
              },
            ],
          },
          {
            name: 'Tempura',
            icons: ['shrimpTempura', 'vegetableTempura'],
            text: 'Each pair, one shrimp and one vegetable, is worth 8 points. Single ones are worth 0.',
            examples: [
              { icons: ['shrimpTempura', 'vegetableTempura'], result: '8 points' },
              {
                icons: ['shrimpTempura', 'shrimpTempura', 'shrimpTempura', 'vegetableTempura'],
                result: '8 points in total',
              },
            ],
          },
          {
            name: 'Maki',
            icons: ['maki2', 'maki3'],
            text: 'Count pieces, not cards. The player with the most pieces gets 8 points, and with 3 or more people the next one gets 4. If there is a tie for first, each tied player gets 4 and there is no second prize; if there is a tie for second, each gets 2. With 2 people there is only the first prize, and with no pieces nothing is won.',
            examples: [{ icons: ['maki3', 'maki2'], result: '5 pieces' }],
          },
          {
            name: 'Ginger',
            icons: ['ginger'],
            text: 'It is worth 1 point for each other kind of dish on your table, up to 6: nigiri, soy sauce, maki, tempura, pufferfish and mochi. Every one of them counts even if its dishes are worth 0, and the two tempura varieties count as one, just like the two maki sizes. Only one ginger counts per round; the others are worth 0.',
            examples: [
              {
                icons: ['ginger', 'nigiri', 'maki2', 'mochi'],
                result: '3 points from the ginger',
              },
              {
                icons: ['ginger', 'ginger', 'nigiri', 'maki2', 'mochi'],
                result: '3 points from both ginger',
              },
            ],
          },
          {
            name: 'Pufferfish',
            icons: ['pufferfish'],
            text: 'If you have only one, it is worth 5 points. If you have two or more, each one subtracts 1, so the total can be negative.',
            examples: [
              { icons: ['pufferfish'], result: '5 points' },
              { icons: ['pufferfish', 'pufferfish'], result: '−2 points' },
            ],
          },
          {
            name: 'Mochi',
            icons: ['mochi'],
            text: 'It does not score during the round. At the end of the game, each one is worth 1 point, and whoever has the most adds 6 (3 each if tied). It also counts as a kind for the ginger in the round you took it.',
            examples: [
              {
                icons: ['mochi', 'mochi', 'mochi'],
                result: '3 points, or 9 if you have more than anyone else',
              },
            ],
          },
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
