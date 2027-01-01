import type { PlayerId, Seat } from '../../engine';
import { joinNames, type Language, type Localized } from '../../i18n';
import type { GameContent } from '../registry';
import { MAX_ROUNDS } from './rules';
import type { GlassColor, VitralEvent } from './types';

/** Un color o la llave del taller. */
type GlassKey = GlassColor | 'key';
type PartKey = 'bag' | 'kiln' | 'tray' | 'center' | 'rows' | 'wall' | 'broken';
type TookEvent = Extract<VitralEvent, { type: 'took' }>;
type TiledEvent = Extract<VitralEvent, { type: 'tiled' }>;
type RoundScoredEvent = Extract<VitralEvent, { type: 'roundScored' }>;
type RoundStartedEvent = Extract<VitralEvent, { type: 'roundStarted' }>;
type BonusEvent = Extract<VitralEvent, { type: 'bonus' }>;
type GameEndedEvent = Extract<VitralEvent, { type: 'gameEnded' }>;

/** Nombres de los vidrios y de la llave, en minúsculas dentro de las oraciones. */
export const glassTexts: Localized<Record<GlassKey, { name: string; plural: string }>> = {
  es: {
    amber: { name: 'Ámbar', plural: 'Ámbares' },
    emerald: { name: 'Esmeralda', plural: 'Esmeraldas' },
    amethyst: { name: 'Amatista', plural: 'Amatistas' },
    quartz: { name: 'Cuarzo', plural: 'Cuarzos' },
    pearl: { name: 'Perla', plural: 'Perlas' },
    key: { name: 'Llave del taller', plural: 'Llaves del taller' },
  },
  en: {
    amber: { name: 'Amber', plural: 'Ambers' },
    emerald: { name: 'Emerald', plural: 'Emeralds' },
    amethyst: { name: 'Amethyst', plural: 'Amethysts' },
    quartz: { name: 'Quartz', plural: 'Quartz' },
    pearl: { name: 'Pearl', plural: 'Pearls' },
    key: { name: 'Workshop key', plural: 'Workshop keys' },
  },
};

/** Nombres de los lugares del taller. */
export const partTexts: Localized<Record<PartKey, string>> = {
  es: {
    bag: 'Saco',
    kiln: 'Horno',
    tray: 'Bandeja',
    center: 'Mesón',
    rows: 'Banco',
    wall: 'Ventanal',
    broken: 'Cajón de roturas',
  },
  en: {
    bag: 'Bag',
    kiln: 'Kiln',
    tray: 'Tray',
    center: 'Center table',
    rows: 'Bench',
    wall: 'Window',
    broken: 'Breakage box',
  },
};

export const vitralContent: Localized<GameContent> = {
  es: {
    name: 'Vitral',
    description:
      'Toma vidrios de colores, prepáralos en tu banco y móntalos en tu ventanal para sumar más puntos.',
    goal: 'Sumar más puntos que las demás personas al terminar la partida.',
    manual: [
      {
        title: 'Qué buscas',
        paragraphs: [
          'Eres aprendiz en un taller de vidrieras. Tomas vidrios de colores, los preparas en tu banco y los montas en tu ventanal.',
          'Juegan de 2 a 4 personas. Gana quien tenga más puntos al final de la partida.',
          'Al empezar, las bandejas se llenan con vidrios del saco: 5 con 2 personas, 7 con 3 y 9 con 4. Cada bandeja tiene hasta 4 vidrios. El mesón, en el centro, empieza vacío. La primera ronda la abre la primera persona de la mesa.',
        ],
      },
      {
        title: 'Tu turno',
        paragraphs: [
          'En tu turno haces una sola jugada: eliges de dónde tomas (una bandeja o el mesón), qué color tomas y en qué fila de tu banco lo pones.',
          'Tomas todos los vidrios de ese color que haya en ese lugar. Si tomas de una bandeja, los otros colores pasan al mesón. Si tomas del mesón, los demás se quedan allí.',
          'Tu banco tiene 5 filas. La fila 1 admite 1 vidrio; la 2, 2; y así hasta la 5, que admite 5. En una fila solo puede haber un color. Pones los que quepan, y el resto va al cajón de roturas.',
          'Solo puedes elegir una fila si está vacía o ya tiene ese color, si no está llena, y si tu ventanal todavía no tiene ese color en esa fila.',
          'También puedes mandar todo al cajón de roturas, aunque haya filas libres. Siempre hay una jugada: no existe pasar.',
          'Cuando ya no quedan vidrios en las bandejas ni en el mesón, termina la ronda.',
        ],
      },
      {
        title: 'La llave del taller',
        paragraphs: [
          'La primera persona de la ronda que toma del mesón recibe la llave. Es obligatorio. La llave ocupa un hueco del cajón de roturas, antes que los vidrios de esa jugada.',
          'Si tu cajón está lleno, recibes la llave igual, pero no ocupa hueco ni resta.',
          'Quien tiene la llave abre la ronda siguiente, y luego la llave vuelve al mesón. Si nadie tomó del mesón, abre quien abrió esta ronda.',
        ],
        entries: [
          {
            name: 'Llave del taller',
            icons: ['key'],
            text: 'La recibe quien toma primero del mesón. Abre la ronda siguiente.',
          },
        ],
      },
      {
        title: 'Fin de ronda y cómo se puntúa',
        paragraphs: [
          'Al final de la ronda se resuelven los bancos por turnos, en el orden de la mesa. En cada banco se miran las filas de la 1 a la 5.',
          'Después se llenan las bandejas para la ronda siguiente. Si el saco se vacía, los vidrios del horno vuelven a él.',
          'Solo puntúan las filas llenas. Una fila llena manda un vidrio a su casilla del ventanal, y los demás vidrios de la fila van al horno. Una fila sin llenar se queda para la ronda siguiente, sin puntos.',
          'Al montar un vidrio, cuenta los vidrios seguidos en su fila y en su columna, incluido el nuevo. Una tira de 2 o más suma su largo en cada dirección. Si no hay tiras, vale 1. Las diagonales no cuentan.',
        ],
        entries: [
          {
            name: 'Tira en la fila',
            icons: ['pearl'],
            text: 'El vidrio nuevo cierra la tira y suma 3.',
            examples: [{ icons: ['amethyst', 'quartz', 'pearl'], result: '3 puntos' }],
          },
          {
            name: 'Tira en la columna',
            icons: ['amber'],
            text: 'Igual, pero en la columna. El nuevo va debajo.',
            examples: [{ icons: ['quartz', 'amber'], result: '2 puntos' }],
          },
          {
            name: 'Fila y columna',
            icons: ['emerald'],
            text: 'La esmeralda nueva cuenta en las dos: 6 puntos en total.',
            examples: [
              { icons: ['pearl', 'amber', 'emerald'], result: '3 puntos en la fila' },
              { icons: ['amethyst', 'pearl', 'emerald'], result: '3 puntos en la columna' },
            ],
          },
        ],
      },
      {
        title: 'Roturas',
        paragraphs: [
          'El cajón de roturas tiene 7 huecos, que se llenan en orden. Los vidrios que no caben van al horno y no restan.',
          'Al final de la ronda restas lo que valen los huecos ocupados: el 1 y el 2 restan 1 cada uno; el 3, el 4 y el 5 restan 2; el 6 y el 7 restan 3. Con el cajón lleno, la resta es 14.',
          'Después de restar, el cajón se vacía. Tus puntos nunca bajan de 0 por esta resta.',
        ],
      },
      {
        title: 'Final y bonificaciones',
        paragraphs: [
          'La partida termina al final de una ronda si pasa una de estas cosas: alguien completó una fila horizontal de su ventanal, se jugó la ronda 10, o ya no hay vidrios para llenar las bandejas.',
          'Entonces cada persona suma una sola vez: 2 puntos por cada fila horizontal completa, 7 por cada columna completa y 10 por cada color con sus 5 vidrios montados.',
          'Gana quien tenga más puntos. Si hay empate, gana quien tenga más filas completas. Si sigue igual, comparten la victoria.',
        ],
      },
      {
        title: 'Consejos',
        paragraphs: [
          'Cada fila de tu ventanal recibe como mucho un vidrio por ronda. Las filas de abajo tardan más en llenarse: empieza pronto.',
          'Mandar vidrios al cajón mantiene tu banco limpio, pero cada hueco ocupado te cuesta puntos.',
          'Antes de elegir una fila, mira qué colores le faltan a esa fila de tu ventanal.',
        ],
      },
    ],
  },
  en: {
    name: 'Vitral',
    description:
      'Take colored glass, prepare it on your bench and set it in your window to score the most points.',
    goal: 'Score more points than the others by the end of the game.',
    manual: [
      {
        title: 'What you are after',
        paragraphs: [
          'You are an apprentice in a stained-glass workshop. You take colored glass, prepare it on your bench and set it in your window.',
          'Two to four people play. Whoever has the most points at the end of the game wins.',
          'At the start, the trays are filled from the bag: 5 trays with 2 people, 7 with 3 and 9 with 4. Each tray holds up to 4 pieces. The center table starts empty. The first round is opened by the first person at the table.',
        ],
      },
      {
        title: 'Your turn',
        paragraphs: [
          'On your turn you make one move: you choose where to take from (a tray or the center table), which color, and which row of your bench to put it in.',
          'You take all the pieces of that color from that place. If you take from a tray, the other colors go to the center table. If you take from the center table, the other colors stay there.',
          'Your bench has 5 rows. Row 1 holds 1 piece, row 2 holds 2, and so on up to row 5, which holds 5. A row can only hold one color. You put in as many as fit, and the rest go to the breakage box.',
          'You can only pick a row if it is empty or already has that color, it is not full, and your window does not have that color in that row yet.',
          'You can also send everything to the breakage box, even if other rows are free. There is no pass: you always have a move.',
          'When no pieces are left in the trays or on the center table, the round ends.',
        ],
      },
      {
        title: 'The workshop key',
        paragraphs: [
          'The first person in the round who takes from the center table gets the workshop key. This is mandatory. The key takes one slot in the breakage box, before the pieces from that move.',
          'If your breakage box is full, you still get the key, but it takes no slot and costs nothing.',
          'Whoever has the key opens the next round, and then the key goes back to the center table. If nobody took from the center table, the person who opened this round opens the next one.',
        ],
        entries: [
          {
            name: 'Workshop key',
            icons: ['key'],
            text: 'Goes to whoever takes from the center table first. It opens the next round.',
          },
        ],
      },
      {
        title: 'End of a round and scoring',
        paragraphs: [
          'At the end of the round, the benches are resolved in table order. On each bench, the rows go from 1 to 5.',
          'Then the trays are filled for the next round. If the bag runs out, the pieces in the kiln go back into it.',
          'Only full rows score. A full row sends one piece to its spot in your window, and scores. The other pieces in that row go to the kiln, and the row is empty again. A row that is not full waits for the next round, with no points.',
          'When you place a piece, count the pieces that touch it in a line: along its row and along its column, including the new one. A line of 2 or more adds its length in each direction. With no lines, the piece is worth 1. Diagonals do not count.',
        ],
        entries: [
          {
            name: 'Run along a row',
            icons: ['pearl'],
            text: 'The new piece ends the run and adds 3.',
            examples: [{ icons: ['amethyst', 'quartz', 'pearl'], result: '3 points' }],
          },
          {
            name: 'Run along a column',
            icons: ['amber'],
            text: 'The same, but in the column. The new piece goes below.',
            examples: [{ icons: ['quartz', 'amber'], result: '2 points' }],
          },
          {
            name: 'Row and column',
            icons: ['emerald'],
            text: 'The new emerald counts in both: 6 points in total.',
            examples: [
              { icons: ['pearl', 'amber', 'emerald'], result: '3 points in the row' },
              { icons: ['amethyst', 'pearl', 'emerald'], result: '3 points in the column' },
            ],
          },
        ],
      },
      {
        title: 'Breakage',
        paragraphs: [
          'The breakage box has 7 slots, filled in order. Pieces that do not fit go to the kiln and cost nothing.',
          'At the end of the round, subtract what the filled slots cost: slots 1 and 2 cost 1 each; slots 3, 4 and 5 cost 2 each; slots 6 and 7 cost 3 each. A full box costs 14.',
          'Then the box is emptied. Your points never go below 0 because of this.',
        ],
      },
      {
        title: 'Final and bonuses',
        paragraphs: [
          'The game ends at the end of a round if one of these happens: someone completed a horizontal row in their window, round 10 was played, or there are no pieces left to fill the trays.',
          'Then each person adds, once: 2 points for each complete horizontal row, 7 for each complete column, and 10 for each color with its 5 pieces placed.',
          'The winner has the most points. If there is a tie, the one with more complete rows wins. If it is still tied, they share the win.',
        ],
      },
      {
        title: 'Tips',
        paragraphs: [
          'Each row of your window gets at most one piece per round. Lower rows take longer to fill: start early.',
          'Sending pieces to the breakage box keeps your bench clean, but every filled slot costs you points.',
          'Before you choose a row, check which colors that row of your window still needs.',
        ],
      },
    ],
  },
};

const pick = (language: Language, es: string, en: string): string =>
  language === 'en' ? en : es;

const plural = (count: number, one: string, many: string): string =>
  count === 1 ? one : many;

/** Puntos con su número: "1 punto", "6 puntos" / "1 point", "6 points". */
function points(count: number, language: Language): string {
  return `${count} ${pick(language, plural(count, 'punto', 'puntos'), plural(count, 'point', 'points'))}`;
}

/** Cantidad y color en minúsculas: "2 esmeraldas" / "2 emerald pieces". */
function glassPhrase(color: GlassColor, count: number, language: Language): string {
  if (language === 'en') {
    return `${count} ${glassTexts.en[color].name.toLowerCase()} ${plural(count, 'piece', 'pieces')}`;
  }
  const text = glassTexts.es[color];
  return `${count} ${plural(count, text.name, text.plural).toLowerCase()}`;
}

/** Artículo indefinido: "un ámbar", "una perla" / "an amber", "a pearl". */
function indefinite(color: GlassColor, language: Language): string {
  if (language === 'en') return color === 'quartz' || color === 'pearl' ? 'a' : 'an';
  return color === 'amber' || color === 'quartz' ? 'un' : 'una';
}

/** Nombre del jugador en la mesa; "Alguien" si ya no está. */
function nameOf(seats: readonly Seat[], player: PlayerId, language: Language): string {
  return seats.find((seat) => seat.id === player)?.name ?? pick(language, 'Alguien', 'Someone');
}

interface Target {
  /** Cuántos vidrios van a ese lugar. */
  count: number;
  /** Para una lista: "a la fila 3", "al horno" / "to row 3", "to the kiln". */
  text: string;
  /** Si todos los vidrios van ahí: "para la fila 3", "al horno" / "for row 3", "to the kiln". */
  single: string;
}

/**
 * Oración para `took`. Dice de dónde tomó, dónde fue cada vidrio y la llave. Lo que pasa al
 * mesón no se dice: se ve en pantalla.
 */
function describeTook(event: TookEvent, name: string, language: Language): string {
  const { source, color, count, row, placed, broken, discarded, key } = event;
  const part = partTexts[language];
  const from =
    source === 'center'
      ? pick(language, 'del mesón', 'from the center table')
      : pick(language, `de la bandeja ${source + 1}`, `from tray ${source + 1}`);
  let text = `${name} ${pick(language, 'tomó', 'took')} ${glassPhrase(color, count, language)} ${from}`;

  const targets: Target[] = [];
  if (row !== null && placed > 0) {
    targets.push({
      count: placed,
      text: pick(language, `a la fila ${row + 1}`, `to row ${row + 1}`),
      single: pick(language, `para la fila ${row + 1}`, `for row ${row + 1}`),
    });
  }
  if (broken > 0) {
    const place = part.broken.toLowerCase();
    targets.push({
      count: broken,
      text: pick(language, `al ${place}`, `to the ${place}`),
      single: pick(language, `al ${place}`, `to the ${place}`),
    });
  }
  if (discarded > 0) {
    const place = part.kiln.toLowerCase();
    targets.push({
      count: discarded,
      text: pick(language, `al ${place}`, `to the ${place}`),
      single: pick(language, `al ${place}`, `to the ${place}`),
    });
  }

  const only = targets.length === 1 ? targets[0] : undefined;
  if (only && only.count === count) {
    text += ` ${only.single}`;
  } else {
    const list = targets.map((target) => `${target.count} ${target.text}`);
    text += `: ${joinNames(language, list)}`;
  }

  if (key) {
    const keyName = glassTexts[language].key.name.toLowerCase();
    text += pick(language, `, con la ${keyName}`, `, with the ${keyName}`);
  }
  return `${text}.`;
}

/** Oración para `tiled`: un vidrio montado y sus puntos. */
function describeTiled(event: TiledEvent, name: string, language: Language): string {
  const glass = pick(
    language,
    glassTexts.es[event.color].name.toLowerCase(),
    `${glassTexts.en[event.color].name.toLowerCase()} piece`,
  );
  const place = pick(
    language,
    `en la fila ${event.row + 1}, columna ${event.col + 1}`,
    `in row ${event.row + 1}, column ${event.col + 1}`,
  );
  return pick(
    language,
    `${name} montó ${indefinite(event.color, language)} ${glass} ${place} y sumó ${points(event.points, language)}.`,
    `${name} placed ${indefinite(event.color, language)} ${glass} ${place} and scored ${points(event.points, language)}.`,
  );
}

/** Oración para `roundScored`: cómo cerró la ronda su taller. */
function describeRoundScored(event: RoundScoredEvent, name: string, language: Language): string {
  const pieces: string[] = [];
  if (event.gained > 0) {
    pieces.push(
      pick(
        language,
        `sumar ${points(event.gained, language)} por montaje`,
        `scoring ${points(event.gained, language)} from placed pieces`,
      ),
    );
  }
  if (event.penalty > 0) {
    pieces.push(
      pick(
        language,
        `restar ${points(event.penalty, language)} por roturas`,
        `losing ${points(event.penalty, language)} to breakage`,
      ),
    );
  }
  const tail =
    pieces.length === 0
      ? ''
      : pick(language, `, tras ${joinNames(language, pieces)}`, `, after ${joinNames(language, pieces)}`);
  const lead = pick(
    language,
    `${name} cierra la ronda ${event.round} con ${points(event.score, language)}`,
    `${name} closes round ${event.round} with ${points(event.score, language)}`,
  );
  return `${lead}${tail}.`;
}

/** Oración para `roundStarted`: la ronda nueva y quién la abre. */
function describeRoundStarted(event: RoundStartedEvent, seats: readonly Seat[], language: Language): string {
  const starter = nameOf(seats, event.starter, language);
  const lead = pick(
    language,
    `Empieza la ronda ${event.round}, la abre ${starter}`,
    `Round ${event.round} begins, opened by ${starter}`,
  );
  const refill = event.refilled
    ? pick(language, '; el horno volvió al saco', '; the kiln went back into the bag')
    : '';
  return `${lead}${refill}.`;
}

/** Oración para `bonus`: las bonificaciones finales de una persona. */
function describeBonus(event: BonusEvent, name: string, language: Language): string {
  const parts: string[] = [];
  if (event.rows > 0) {
    parts.push(
      `${event.rows} ${pick(
        language,
        plural(event.rows, 'fila completa', 'filas completas'),
        plural(event.rows, 'complete row', 'complete rows'),
      )}`,
    );
  }
  if (event.columns > 0) {
    parts.push(
      `${event.columns} ${pick(
        language,
        plural(event.columns, 'columna completa', 'columnas completas'),
        plural(event.columns, 'complete column', 'complete columns'),
      )}`,
    );
  }
  if (event.colors > 0) {
    parts.push(
      `${event.colors} ${pick(
        language,
        plural(event.colors, 'color completo', 'colores completos'),
        plural(event.colors, 'complete color', 'complete colors'),
      )}`,
    );
  }
  if (parts.length === 0) {
    return pick(
      language,
      `${name} termina con ${points(event.score, language)}, sin bonificaciones.`,
      `${name} finishes with ${points(event.score, language)}, with no bonus.`,
    );
  }
  const list = joinNames(language, parts);
  return pick(
    language,
    `${name} termina con ${points(event.score, language)}, tras sumar ${points(event.points, language)} por ${list}.`,
    `${name} finishes with ${points(event.score, language)}, after adding ${points(event.points, language)} for ${list}.`,
  );
}

/** Oración para `gameEnded`: por qué terminó la partida. */
function describeGameEnded(event: GameEndedEvent, language: Language): string {
  switch (event.reason) {
    case 'row':
      return pick(
        language,
        'La partida termina porque alguien completó una fila.',
        'The game ends because someone completed a row.',
      );
    case 'roundLimit':
      return pick(
        language,
        `La partida termina porque se llegó a la ronda ${MAX_ROUNDS}.`,
        `The game ends after round ${MAX_ROUNDS}.`,
      );
    case 'noGlass':
      return pick(
        language,
        'La partida termina porque no queda ningún vidrio para la siguiente ronda.',
        'The game ends because no pieces are left for the next round.',
      );
  }
}

/** Oración en `language` para una entrada del registro de Vitral, con punto final. */
export function describeVitralEvent(
  event: VitralEvent,
  seats: readonly Seat[],
  language: Language,
): string {
  switch (event.type) {
    case 'took':
      return describeTook(event, nameOf(seats, event.player, language), language);
    case 'tiled':
      return describeTiled(event, nameOf(seats, event.player, language), language);
    case 'roundScored':
      return describeRoundScored(event, nameOf(seats, event.player, language), language);
    case 'roundStarted':
      return describeRoundStarted(event, seats, language);
    case 'bonus':
      return describeBonus(event, nameOf(seats, event.player, language), language);
    case 'gameEnded':
      return describeGameEnded(event, language);
  }
}
